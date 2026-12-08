import {formatReminder} from '../Web/message-templates.js';
import { readFile } from 'node:fs/promises';

const endpoint='https://api.dingtalk.com/v1.0/';
const failure=(message,statusCode=502)=>Object.assign(new Error(message),{statusCode});
const identifier=value=>typeof value==='string'&&/^[A-Za-z0-9_.@:-]{1,180}$/.test(value);

export function createDingTalkAPI({clientId,clientSecret,staffId},fetcher=fetch){
  if(!identifier(clientId)||!identifier(staffId)||typeof clientSecret!=='string'||!clientSecret.trim())throw failure('钉钉应用凭据或接收人配置不完整。',503);
  let cached, pending;
  async function request(path,data,headers={},method='POST'){
    let res;
    try {
      res=await fetcher(endpoint+path,{method,headers:{'content-type':'application/json',...headers},
        body:JSON.stringify(data),redirect:'error',signal:AbortSignal.timeout(8000)});
      return {status:res.status,ok:res.ok,data:await res.json().catch(()=>null)};
    } catch {
      throw failure('连接钉钉失败或超时，投递结果待核对。');
    }
  }
  async function accessToken(){
    if(cached?.expires>Date.now())return cached.value;
    if(!pending)pending=(async()=>{
      const result=await request('oauth2/accessToken',{appKey:clientId,appSecret:clientSecret});
      if(!result.ok||!result.data?.accessToken)throw failure('钉钉应用凭据验证失败（HTTP '+result.status+'）。');
      const value=result.data.accessToken;
      cached={value,expires:Date.now()+Math.max(0,Number(result.data.expireIn||0)-180)*1000};
      return value;
    })().finally(()=>{pending=null;});
    return pending;
  }
  return async (path,data,{method='POST'}={})=>{
    let result=await request(path,data,{'x-acs-dingtalk-access-token':await accessToken()},method);
    if(result.status===401){
      cached=null;
      result=await request(path,data,{'x-acs-dingtalk-access-token':await accessToken()},method);
    }
    if(!result.ok) {
      const code=result.data?.code;
      const label=typeof code==='string'&&/^[a-zA-Z0-9_.-]{1,80}$/.test(code)?' · '+code:'';
      throw failure('钉钉拒绝主动单聊通知（HTTP '+result.status+label+'）。');
    }
    return result.data;
  };
}

export function createDingTalkSender(config,fetcher=fetch){
  const call=createDingTalkAPI(config,fetcher);
  return async content=>{
    const rich=typeof content!=='string';
    const result=await call('robot/oToMessages/batchSend',{
      robotCode:config.clientId,userIds:[config.staffId],msgKey:rich?'sampleMarkdown':'sampleText',
      msgParam:JSON.stringify(rich?{title:content.title,text:content.markdown}:{content}),
    });
    if(result?.invalidStaffIdList?.length||result?.flowControlledStaffIdList?.length)throw failure('钉钉未接受该接收人的通知，请核对组织可见范围及发送额度。');
    if(!result?.processQueryKey)throw failure('钉钉未返回投递回执，结果待核对。');
    return result.processQueryKey;
  };
}

export async function loadDingTalkNotifications(path,integrations,fetcher){
  if(!path)return null;
  let binding;
  try{binding=JSON.parse(await readFile(path,'utf8'));}
  catch(error){if(error.code==='ENOENT')return null;throw error;}
  if(!identifier(binding.owner)||!identifier(binding.connection))throw failure('钉钉提醒未绑定 ERP 连接。',503);
  const send=createDingTalkSender(binding,fetcher);
  async function verify(owner){
    if(owner!==binding.owner)throw failure('当前账号未配置钉钉私聊通知。',403);
    const user=await integrations.owner(owner);
    const token=(await integrations.list(user)).find(row=>row.id===binding.connection);
    if(token?.channel!=='dingtalk'||token.senderId!==binding.staffId||token.pausedAt||token.invalidReason||!(Date.parse(token.expiresAt)>Date.now()))
      throw failure('钉钉接收绑定已失效，请检查机器人授权。',409);
  }
  return {
    owner:binding.owner,verify,
    async send(owner,events,message){
      await verify(owner);
      return send(message||formatReminder(events));
    },
  };
}

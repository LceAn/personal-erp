import {reminderBatch} from '../Web/message-templates.js';
import {reminderEvents} from '../Web/alerts.js';
export {reminderEvents};
import {createHash,createHmac} from 'node:crypto';
import {dataPrompts,creditCardSnapshots,logDisplayAmount,formatMoney} from '../Web/model.js';
import {financeDay,addFinanceDays,pendingOccurrences} from '../Web/recurrence.js';
import {REMINDER_TYPES,CHANNEL_TYPES,inferChannelType,notificationChannels} from '../Web/reminder-options.js';
export {REMINDER_TYPES,CHANNEL_TYPES,inferChannelType,notificationChannels};
const fail=message=>{throw Object.assign(new Error(message),{statusCode:422});};
export function validateChannels(value){
 if(!Array.isArray(value)||value.length>8)fail('最多配置 8 个通知渠道');const seen=new Set();
 return value.map(row=>{
  if(!row||!Object.hasOwn(CHANNEL_TYPES,row.type))fail('请选择有效通知渠道');
  const id=String(row.id||'');if(!/^[A-Za-z0-9_-]{1,64}$/.test(id)||seen.has(id))fail('渠道标识无效或重复');seen.add(id);
  const eventTypes=(Array.isArray(row.eventTypes)?row.eventTypes:Object.keys(REMINDER_TYPES)).filter(t=>Object.hasOwn(REMINDER_TYPES,t));
  if(!eventTypes.length)fail('每个渠道至少选择一种提醒');
  const base={id,type:row.type,name:String(row.name||CHANNEL_TYPES[row.type]).trim().slice(0,64),enabled:row.enabled!==false,eventTypes:[...new Set(eventTypes)]};
  if(row.type==='dingtalk-direct'){
   if(value.filter(item=>item?.type==='dingtalk-direct').length>1)fail('同一账本只能使用一个钉钉私聊渠道');
   return base;
  }
  let url;try{url=new URL(row.url);}catch(_){fail('请填写有效的通知地址');}
  if(!['https:','http:'].includes(url.protocol)||url.username||url.password||url.hash)fail('通知地址必须为 http(s)，且不能包含用户名或密码');
  if(/^(localhost|127\.|0\.|169\.254\.|\[::1\])/.test(url.hostname))fail('通知地址不能指向本机或链路本地地址');
  const hosts={dingtalk:['oapi.dingtalk.com'],wecom:['qyapi.weixin.qq.com'],feishu:['open.feishu.cn','open.larksuite.com']};
  if(hosts[row.type]&&(!hosts[row.type].includes(url.hostname)||url.protocol!=='https:'))fail('请选择该平台官方的 HTTPS 机器人地址');
  const secret=String(row.secret||'').trim();if(secret.length>256||String(row.url).length>1000)fail('地址或签名密钥过长');
  return {...base,url:url.toString(),secret,keyword:String(row.keyword||'Personal ERP').trim().slice(0,50)};
 });
}
export function channelRequest(channel,events,now=Date.now(),message){
 const url=new URL(channel.url),title=message?.title||(channel.keyword||'Personal ERP')+' '+(events[0]?.digestTitle||'财务提醒');
 const text=message?.text||title+'\n'+events.map(e=>e.title+'\n'+e.note).join('\n\n');let payload;
 if(channel.type==='dingtalk'){
  payload=message?{msgtype:'markdown',markdown:{title,text:message.markdown}}:{msgtype:'text',text:{content:text}};
  if(channel.secret){const timestamp=String(now);url.searchParams.set('timestamp',timestamp);url.searchParams.set('sign',createHmac('sha256',channel.secret).update(timestamp+'\n'+channel.secret).digest('base64'));}
 }else if(channel.type==='wecom')payload={msgtype:'text',text:{content:text}};
 else if(channel.type==='feishu'){
  payload={msg_type:'text',content:{text}};if(channel.secret){const timestamp=String(Math.floor(now/1000));payload.timestamp=timestamp;payload.sign=createHmac('sha256',timestamp+'\n'+channel.secret).update('').digest('base64');}
 }else if(channel.type==='bark'){
  const key=url.pathname.split('/').filter(Boolean)[0];if(!key)fail('Bark 地址需包含设备 Key');url.pathname='/push';payload={device_key:decodeURIComponent(key),title,body:message?.body||text,group:'Personal ERP'};
 }else if(channel.type==='ntfy'){
  const topic=url.pathname.split('/').filter(Boolean)[0];if(!topic)fail('ntfy 地址需包含频道名');url.pathname='/';payload={topic,title,message:message?.body||text};
 }else payload={title,prompts:events.map(e=>({id:e.id,title:e.title,note:e.note,type:e.eventType}))};
 return {url:url.toString(),payload};
}
export async function sendChannel(channel,events,{fetchImpl=fetch,now=Date.now(),message}={}){
 const request=channelRequest(channel,events,now,message);let response;
 try{response=await fetchImpl(request.url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(request.payload),redirect:'error',signal:AbortSignal.timeout(8000)});}catch(_){throw new Error('连接失败或超时，请检查地址与网络');}
 if(!response.ok)throw new Error('通知服务返回 HTTP '+response.status);
 let result={};try{result=await response.json();}catch(_){if(channel.type!=='webhook')throw new Error('通知服务应答格式无效');}
 const code=['dingtalk','wecom'].includes(channel.type)?result.errcode:channel.type==='feishu'?(result.code??result.StatusCode):channel.type==='bark'?result.code:undefined;
 if(code!==undefined&&Number(code)!==0&&!(channel.type==='bark'&&Number(code)===200))throw new Error('平台拒绝通知（错误码 '+String(code).slice(0,16)+'），请检查关键词、签名或白名单');
 if(['dingtalk','wecom','feishu','bark'].includes(channel.type)&&code===undefined)throw new Error('通知服务没有返回成功标识');
 return true;
}
export async function dispatchReminders(runtime,userID,state,{reference=new Date(),fetchImpl=fetch,dingtalk}={}){
 const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Shanghai',hour:'2-digit',hourCycle:'h23'}).format(reference));
 if(hour<Number(state.notificationSettings?.digestHour??9))return [];
 // 免打扰时段：跨夜区间（如 22→7）与同日区间都支持；起止都设置才生效。
 const quietStart=state.notificationSettings?.quietStart,quietEnd=state.notificationSettings?.quietEnd;
 if(Number.isInteger(quietStart)&&Number.isInteger(quietEnd)&&quietStart!==quietEnd){
  const inQuiet=quietStart<quietEnd?(hour>=quietStart&&hour<quietEnd):(hour>=quietStart||hour<quietEnd);
  if(inQuiet)return [];
 }
 const day=financeDay(reference),events=reminderEvents(state,reference),reports=[];
 for(const channel of notificationChannels(state.notificationSettings).filter(c=>c.enabled)){
  const chosen=events.filter(e=>(channel.eventTypes||Object.keys(REMINDER_TYPES)).includes(e.eventType));
  const key=e=>channel.id+':'+createHash('sha256').update(e.id).digest('hex').slice(0,32);
  const fresh=await runtime.filterUnsentPush(userID,chosen.map(key),day),batch=[];let bytes=0;for(const e of chosen.filter(e=>fresh.includes(key(e)))){const size=Buffer.byteLength(e.title+e.note,'utf8');if(batch.length&&(bytes+size>1300||batch.length>=12))break;batch.push(e);bytes+=size;}if(!batch.length)continue;
  const report={channelID:channel.id,channelName:channel.name,at:reference.toISOString(),count:batch.length};
  const content=reminderBatch(batch,{today:day,saved:state.notificationSettings?.messageTemplates,keyword:channel.type==='dingtalk'?channel.keyword||'Personal ERP':''});
  if(channel.type!=='webhook'){batch.length=content.rows.length;report.messageTitle=content.message.title;}
  report.count=batch.length;
  try{await deliverChannel(channel,batch,{fetchImpl,now:reference.getTime(),dingtalk,userID,message:channel.type==='webhook'?undefined:content.message});await runtime.markPushSent(userID,batch.map(key),day);reports.push({...report,status:'success'});}
  catch(e){reports.push({...report,status:'failed',error:e.message});}
 }
 return reports;
}

export function deliverChannel(channel,events,{dingtalk,userID,...options}={}){
 if(channel.type!=='dingtalk-direct')return sendChannel(channel,events,options);
 if(!dingtalk)throw Object.assign(new Error('服务器尚未绑定钉钉私聊通知。'),{statusCode:503});
 return dingtalk.send(userID,events,options.message);
}

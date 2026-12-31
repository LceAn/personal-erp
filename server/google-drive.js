import {createHash,randomBytes} from 'node:crypto';

const scopes={backup:'drive.file',calendar:'calendar.events.readonly',pull:'drive.readonly'};
const api='https://www.googleapis.com/';
const secret=()=>randomBytes(32).toString('base64url');
const error=(message)=>{throw Object.assign(Error(message),{statusCode:422});};
const form=params=>({method:'POST',body:new URLSearchParams(params)});
const id=value=>/^[\w-]{8,180}$/.test(value||'');

function validClient(id,secret){
  return typeof id==='string'&&/^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(id)
    &&typeof secret==='string'&&!!secret.trim()&&secret.length<=300;
}
export function googleConfigured(env){
  return validClient(env.ERP_GOOGLE_CLIENT_ID,env.ERP_GOOGLE_CLIENT_SECRET);
}

export class GoogleDrive {
  constructor(fetcher=fetch){this.fetch=fetcher;this.pending=new Map();}
  async request(url,options={},token){
    let res;
    try{
      res=await this.fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(20000),
        headers:{...options.headers,...(token?{authorization:'Bearer '+token}:{})}});
    }catch{error('无法连接 Google，请检查服务器网络。');}
    if(!res.ok)error(res.status===400||res.status===401?'Google 授权无效，请重新连接并确认回调地址。':
      res.status===403?'Google 权限不足，请检查已启用的 API 和授权范围。':
      res.status===404?'找不到 Google 云端文件夹，请检查目录与访问权限。':'Google 服务暂不可用，请稍后重试。');
    return res;
  }
  // User-initiated only. Discovery requires no client ID and sends no ledger data.
  async check(credentials,expectedEmail){
    const result=await this.request('https://accounts.google.com/.well-known/openid-configuration');
    const meta=await result.json().catch(()=>null);
    if(meta?.issuer!=='https://accounts.google.com'||
      meta.authorization_endpoint!=='https://accounts.google.com/o/oauth2/v2/auth'||
      meta.token_endpoint!=='https://oauth2.googleapis.com/token'||
      meta.userinfo_endpoint!=='https://openidconnect.googleapis.com/v1/userinfo'||
      !meta.code_challenge_methods_supported?.includes('S256'))error('Google 登录服务的响应异常，请检查服务器网络。');
    if(!credentials)return {reachable:true,verified:false};
    const token=await this.token(credentials);
    const info=await (await this.request('https://openidconnect.googleapis.com/v1/userinfo',{},token)).json();
    if(!expectedEmail||!info.email_verified||info.email!==expectedEmail)error('Google 账号无法核对，请重新授权。');
    return {reachable:true,verified:true};
  }
  begin(owner,session,origin,input,env){
    if(!/^https:\/\/[^/]+$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))error('请从 HTTPS 域名或本机 localhost 打开设置。');
    const configured=googleConfigured(env);
    const client_id=configured?env.ERP_GOOGLE_CLIENT_ID:input.clientID;
    const client_secret=configured?env.ERP_GOOGLE_CLIENT_SECRET:input.clientSecret;
    if(!validClient(client_id,client_secret))error('请填写 Web 应用的 OAuth 客户端 ID 和密钥。');
    const features=Object.keys(scopes).filter(k=>input[k]===true);
    if(!features.length)error('至少选择一项 Google 服务。');
    const state=secret(),code_verifier=secret(),redirect_uri=origin+'/api/cloud/callback';
    for(const [k,v] of this.pending)if(v.until<Date.now()||v.owner===owner)this.pending.delete(k);
    this.pending.set(state,{owner,session,until:Date.now()+600000,features,client_id,client_secret,redirect_uri,code_verifier});
    const grants=new Set(features.map(k=>api+'auth/'+scopes[k]));
    if(features.includes('pull'))grants.add(api+'auth/drive.file');
    const params=new URLSearchParams({state,redirect_uri,client_id,access_type:'offline',prompt:'consent select_account',
      response_type:'code',scope:['openid','email',...grants].join(' '),
      code_challenge_method:'S256',code_challenge:createHash('sha256').update(code_verifier).digest('base64url')});
    return 'https://accounts.google.com/o/oauth2/v2/auth?'+params;
  }
  cancel(owner){for(const [k,v] of this.pending)if(v.owner===owner)this.pending.delete(k);}
  async finish(owner,session,query){
    const state=query.get('state'),pending=this.pending.get(state);
    if(!pending||pending.owner!==owner||pending.session!==session||pending.until<Date.now())error('授权已过期，请重新连接。');
    this.pending.delete(state);
    const {client_id,client_secret,features,redirect_uri,code_verifier}=pending;
    const code=query.get('code');
    if(!code)error('已取消 Google 授权。');
    const credentials={client_id,client_secret};
    const tokens=await (await this.request('https://oauth2.googleapis.com/token',form({...credentials,
      redirect_uri,code_verifier,code,grant_type:'authorization_code'}))).json();
    if(!tokens.refresh_token||!tokens.access_token||!features.every(k=>tokens.scope?.split(' ').includes(api+'auth/'+scopes[k])))error('未获所选权限，请重新选择服务后授权。');
    if(features.includes('pull')&&tokens.scope.split(' ').includes(api+'auth/drive.file'))features.push('provision');
    const info=await (await this.request('https://openidconnect.googleapis.com/v1/userinfo',{},tokens.access_token)).json();
    if(!info.email||!info.email_verified)error('无法确认 Google 账号。');
    return {email:info.email,features,credentials:{...credentials,refresh_token:tokens.refresh_token}};
  }
  async token(credentials){
    const res=await this.request('https://oauth2.googleapis.com/token',form({...credentials,grant_type:'refresh_token'}));
    const {access_token}=await res.json();
    if(!access_token)error('请重新连接 Google。');
    return access_token;
  }
  async revoke(credentials){
    await this.request('https://oauth2.googleapis.com/revoke',form({token:credentials.refresh_token}));
  }
  async events(token){
    const start=Date.now();
    const params=new URLSearchParams({timeMin:new Date(start).toISOString(),timeMax:new Date(start+30*86400000).toISOString(),
      singleEvents:'true',orderBy:'startTime',maxResults:30,fields:'items(summary,start)'});
    const result=await (await this.request(api+'calendar/v3/calendars/primary/events?'+params,{},token)).json();
    return (result.items||[]).map(r=>({name:(r.summary||'未命名日程').slice(0,120),time:r.start?.dateTime||r.start?.date}));
  }
  async backup(token,name,content){
    const boundary='erp-'+secret();
    const meta=JSON.stringify({name,mimeType:'application/json'});
    const body='--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+meta+
      '\r\n--'+boundary+'\r\nContent-Type: application/json\r\n\r\n'+content+'\r\n--'+boundary+'--\r\n';
    const res=await this.request(api+'upload/drive/v3/files?uploadType=multipart&fields=id,size',{
      method:'POST',headers:{'content-type':'multipart/related; boundary='+boundary},body},token);
    const result=await res.json();
    if(!result.id||Number(result.size)!==Buffer.byteLength(content))error('Google Drive 未确认文件大小，请核对后重试。');
    return result.id;
  }
  async inbox(token,tag){
    // Do not adopt a same-named user folder. appProperties also survive renames.
    if(!/^[a-f0-9]{8}$/.test(tag))error('目录标识无效。');
    const path=api+'drive/v3/files',mimeType='application/vnd.google-apps.folder';
    const params=new URLSearchParams({q:"trashed=false and mimeType='"+mimeType+"' and appProperties has { key='jiadiceInbox' and value='"+tag+"' }",
      fields:'files(id,name),nextPageToken',pageSize:'2'});
    const list=await (await this.request(path+'?'+params,{},token)).json();
    if(list.nextPageToken||list.files?.length>1)error('找到多个应用目录，请在高级设置选定其中一个。');
    const item=list.files?.[0]||await (await this.request(path+'?fields=id,name',{method:'POST',
      headers:{'content-type':'application/json'},body:JSON.stringify({name:'家底册-'+tag+' · 账单收件箱',mimeType,appProperties:{jiadiceInbox:tag}})},token)).json();
    if(!id(item.id))error('未收到 Google Drive 的建目录回执。');
    return item;
  }
  async verifyFolder(token,folder){
    if(!id(folder))error('请输入 Google Drive 文件夹 ID。');
    const meta=await (await this.request(api+'drive/v3/files/'+folder+'?fields=mimeType,trashed,name',{},token)).json();
    if(meta.trashed||meta.mimeType!=='application/vnd.google-apps.folder')error('请选择有效的云端文件夹。');
    return meta;
  }
  async scan(token,folder,receive){
    await this.verifyFolder(token,folder);
    const path=api+'drive/v3/files';
    let pageToken='',count=0;
    for(let page=0;page<10;page++){
      const params=new URLSearchParams({q:"'"+folder+"' in parents and trashed=false",fields:'nextPageToken,files(id,name,size,md5Checksum)',
        orderBy:'modifiedTime desc',pageSize:'100',...(pageToken?{pageToken}:{})});
      const data=await (await this.request(path+'?'+params,{},token)).json();
      for(const file of data.files||[]){
        if(!id(file.id)||!/\.(csv|xlsx)$/i.test(file.name)||!file.md5Checksum)continue;
        const handled=await receive(file,async()=>{
          if(!Number(file.size)||Number(file.size)>12*1024*1024)error('云端文件为空或超过 12 MB，请移出后分批导入。');
          const res=await this.request(path+'/'+file.id+'?alt=media',{},token);
          const parts=[];let len=0;
          for await(const part of res.body){
            len+=part.length;
            if(len>Number(file.size))error('云端文件发生变化，下次重新读取。');
            parts.push(part);
          }
          const bytes=Buffer.concat(parts);
          if(len!==Number(file.size)||createHash('md5').update(bytes).digest('hex')!==file.md5Checksum)error('云端文件发生变化，下次重新读取。');
          return bytes;
        });
        if(handled&&++count>=5)return;
      }
      pageToken=data.nextPageToken;
      if(!pageToken)return;
    }
    error('专用目录超过 1000 个文件，请归档旧文件。');
  }
}

import { ModelJournal, modelOperation } from './model-journal.js';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

const error=(message,statusCode=422)=>Object.assign(new Error(message),{statusCode});
const modelPattern=/^[A-Za-z0-9_.:/-]{1,150}$/;
const probeSchema={type:'object',required:['ready'],additionalProperties:false,properties:{ready:{type:'boolean'}}};
const missing=cause=>cause.code==='ENOENT';
const providerHeaders=(provider,key)=>provider==='ollama'?{}:provider==='anthropic'?{'x-api-key':key,'anthropic-version':'2023-06-01'}:{authorization:'Bearer '+key};
function submittedKey(input){
  const key=typeof input?.key==='string'?input.key.trim():'';
  if(key&&!/^[\x21-\x7e]{8,500}$/.test(key))throw error('API 密钥格式无效。');
  return key;
}

export function ollamaEndpoint(env){
  const url=new URL(env.ERP_CHAT_OLLAMA_URL||'http://127.0.0.1:11434');
  if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.pathname!=='/'||url.search||url.hash)
    throw Error('ERP_CHAT_OLLAMA_URL 需为 Ollama 的 HTTP 或 HTTPS 服务地址');
  return url;
}

export function createModelRunner({provider,base,model,key,journal,owner,keepAlive},fetcher=fetch){
  let running=0;
  return async ({system,text,schema,timeout=18000,tokens=256,context=3072,stage='capture',images,think})=>{
    if(running>=2)throw error('模型正在处理其他请求，请稍后重试',429);
    running++;
    let finish,http=null,raw='',failure='';
    try{
      const local=provider==='ollama';
      const anthropic=provider==='anthropic';
      if(images?.length&&!local)throw error('截图仅支持本地 Ollama。');
      const url=new URL(local?'/api/chat':anthropic?'messages':'chat/completions',base);
      const instruction=local?system:system+'\n只输出符合下列结构的 JSON 对象：'+JSON.stringify(schema);
      const messages=[{role:'system',content:instruction},{role:'user',content:text,...(images?.length?{images}: {})}];
      const body=local?{model,stream:false,format:schema,...(keepAlive===undefined?{}:{keep_alive:keepAlive}),...(think===undefined?{}:{think}),options:{temperature:0,num_predict:tokens,num_ctx:context},messages}
        :anthropic?{model,max_tokens:tokens,system:instruction,messages:messages.slice(1)}
        :{model,stream:false,response_format:{type:'json_object'},...(provider==='openai'?{max_completion_tokens:Math.max(1200,tokens)}:{max_tokens:tokens}),
          ...(provider==='deepseek'?{thinking:{type:'disabled'}}:{}),messages};
      const wireBody=JSON.stringify(body);
      const loggedBody=images?.length?JSON.stringify({...body,messages:[messages[0],{...messages[1],images:images.map(()=> '[截图已单独留存]')}]}):wireBody;
      finish=journal?.begin(owner,{provider,model,stage,text,body:loggedBody,key,endpoint:'POST '+url.pathname});
      const response=await fetcher(url,{method:'POST',headers:{'content-type':'application/json',...providerHeaders(provider,key)},
        redirect:'error',signal:AbortSignal.timeout(timeout),body:wireBody});
      http=response.status;
      raw=await response.text();
      if(!response.ok)throw error(response.status===401||response.status===403?'模型服务拒绝了密钥，请核对权限。':
        response.status===429?'模型服务限流或额度不足。':`模型服务返回 HTTP ${response.status}，请核对模型标识和服务配置。`,502);
      let data;
      try{data=JSON.parse(raw);}catch{throw error('模型服务返回的响应体不是有效 JSON。',502);}
      const content=local?data.message?.content:anthropic?data.content?.filter(block=>block.type==='text').map(block=>block.text).join(''):data.choices?.[0]?.message?.content;
      if(typeof content!=='string'||!content.trim())throw error('模型未返回有效内容，请选择支持 JSON 输出的模型。',502);
      try{ return JSON.parse(anthropic?(content.trim().match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)?.[1]||content):content); }
      catch{ throw error('模型未返回有效 JSON，请切换模型后重试。',502); }
    }catch(cause){
      failure=cause.statusCode?cause.message:cause.name==='TimeoutError'?'模型请求超时。':'无法连接模型服务。';
      throw cause.statusCode?cause:error(failure,502);
    }finally{
      running--;
      // A vision response can contain stray text from a receipt (full card
      // numbers, a phone number or a delivery address), even on a parse error.
      finish?.(http,images?.length&&raw?'[图片识别原文不写入调用日志]':raw,failure);
    }
  };
}

export class AIModels {
  constructor(runtime,env,fetcher=fetch){
    this.directory=join(runtime.directory||dirname(resolve(env.ERP_DATA_FILE||'data/state.json')),'model-connections');
    this.journal=new ModelJournal(dirname(this.directory));
    this.fetcher=fetcher;
    this.local={label:'Ollama',base:ollamaEndpoint(env),cloud:false,protocol:'Ollama API'};
    this.defaultModel=env.ERP_CHAT_OLLAMA_MODEL?.trim()||'';
    this.providers={
      ollama:this.local,
      openai:{label:'OpenAI',base:new URL('https://api.openai.com/v1/'),cloud:true},
      anthropic:{label:'Anthropic',base:new URL('https://api.anthropic.com/v1/'),cloud:true,protocol:'Anthropic Messages'},
      deepseek:{label:'DeepSeek',base:new URL('https://api.deepseek.com/'),cloud:true},
      openrouter:{label:'OpenRouter',base:new URL('https://openrouter.ai/api/v1/'),cloud:true},
    };
    if(env.ERP_AI_COMPAT_BASE_URL){
      const base=new URL(env.ERP_AI_COMPAT_BASE_URL);
      if(base.protocol!=='https:'||base.username||base.password||base.search||base.hash)throw Error('ERP_AI_COMPAT_BASE_URL 需为管理员设置的 HTTPS API 地址');
      if(!base.pathname.endsWith('/'))base.pathname+='/';
      this.providers.compat={label:'OpenAI 兼容服务',base,cloud:true};
    }
    this.configKey=env.ERP_AI_MASTER_KEY;
    if(this.configKey&&!/^[a-f0-9]{64}$/i.test(this.configKey))throw Error('ERP_AI_MASTER_KEY 需要 64 位十六进制字符');
    this.queue=Promise.resolve();
    this.runners=new Map();
    this.backupRunning=false;
  }
  path(id){return join(this.directory,createHash('sha256').update(id).digest('hex')+'.json');}
  async read(id){
    try{return JSON.parse(await readFile(this.path(id),'utf8'));}
    catch(cause){if(missing(cause))return {active:'default',profiles:{}};throw cause;}
  }
  async key(){
    if(this.configKey)return Buffer.from(this.configKey,'hex');
    if(!this.master)this.master=(async()=>{
      await mkdir(this.directory,{recursive:true,mode:0o700});
      const file=join(this.directory,'.key');
      try{await writeFile(file,randomBytes(32),{flag:'wx',mode:0o600});}
      catch(cause){if(cause.code!=='EEXIST')throw cause;}
      const key=await readFile(file);
      if(key.length!==32)throw Error('AI 密钥存储无效');
      return key;
    })().catch(cause=>{this.master=null;throw cause;});
    return this.master;
  }
  async encrypt(value,id,provider){
    const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',await this.key(),iv);
    cipher.setAAD(Buffer.from(JSON.stringify([id,provider])));
    const encrypted=Buffer.concat([cipher.update(value,'utf8'),cipher.final()]);
    return [iv,encrypted,cipher.getAuthTag()].map(part=>part.toString('base64'));
  }
  async decrypt(parts,id,provider){
    const [iv,encrypted,tag]=parts.map(value=>Buffer.from(value,'base64'));
    const cipher=createDecipheriv('aes-256-gcm',await this.key(),iv);
    cipher.setAAD(Buffer.from(JSON.stringify([id,provider])));
    cipher.setAuthTag(tag);
    return Buffer.concat([cipher.update(encrypted),cipher.final()]).toString('utf8');
  }
  describe(config){
    const profile=config.profiles[config.active];
    const provider=this.providers[config.active];
    return {active:config.active,model:config.active==='default'?this.defaultModel:profile?.model||'',cloud:provider?.cloud===true,
      fallback:{model:config.fallback?.model||'',enabled:config.fallback?.enabled===true,vision:config.fallback?.vision===true,visionModel:config.fallback?.visionModel||''},localDefault:this.defaultModel,providers:Object.entries(this.providers).map(([id,row])=>({id,label:row.label,cloud:row.cloud,
        endpoint:row.base.href,protocol:row.protocol||'OpenAI Chat Completions'})),
      profiles:Object.fromEntries(Object.entries(config.profiles).filter(([id])=>Object.hasOwn(this.providers,id))
        .map(([id,row])=>[id,{model:row.model,hasKey:Boolean(row.secret)}]))};
  }
  async get(id){return this.describe(await this.read(id));}
  async save(id,input){
    if(!input||typeof input!=='object')throw error('请选择模型服务');
    const {provider}=input;
    const inherited=['default','off'].includes(provider);
    if(typeof provider!=='string'||(!inherited&&!Object.hasOwn(this.providers,provider)))throw error('请选择支持的模型服务');
    const task=this.queue.then(async()=>{
      const config=await this.read(id);
      const {clearKey}=input;
      if(!inherited){
        const known=this.providers[provider];
        const previous=config.profiles[provider];
        const model=typeof input.model==='string'?input.model.trim():'';
        const key=submittedKey(input);
        if(clearKey===true&&known.cloud){
          delete config.profiles[provider];
          if(config.active===provider)config.active='default';
        }else{
          if(!modelPattern.test(model))throw error('请填写服务上的实际模型标识。');
          if(known.cloud&&!key&&!previous?.secret)throw error('请填写该服务的 API 密钥。');
          config.profiles[provider]={model,...(known.cloud?{secret:key?await this.encrypt(key,id,provider):previous.secret}:{})};
          if(input.activate!==false)config.active=provider;
        }
      }else config.active=provider;
      await this.writeConfig(id,config);
      return this.describe(config);
    });
    this.queue=task.catch(()=>{});
    return task;
  }
  async writeConfig(id,config){
    await mkdir(this.directory,{recursive:true,mode:0o700});
    const file=this.path(id),temp=file+'.'+randomBytes(6).toString('hex')+'.tmp';
    try{await writeFile(temp,JSON.stringify(config),{flag:'wx',mode:0o600});await rename(temp,file);}
    finally{await unlink(temp).catch(()=>{});}
    this.runners.delete(id);
  }
  async saveFallback(id,input){
    const model=typeof input?.model==='string'?input.model.trim():'';
    const visionModel=typeof input?.visionModel==='string'?input.visionModel.trim():'';
    const enabled=input?.enabled===true,vision=input?.vision===true;
    if((model||enabled||vision&&!visionModel)&&!modelPattern.test(model))throw error('请填写 Ollama 中的备用模型标识。');
    if(visionModel&&!modelPattern.test(visionModel))throw error('请填写 Ollama 中的视觉备用模型标识。');
    const task=this.queue.then(async()=>{
      const config=await this.read(id);
      config.fallback={model,enabled,vision,...(visionModel?{visionModel}:{})};
      await this.writeConfig(id,config);
      return this.describe(config);
    });
    this.queue=task.catch(()=>{});
    return task;
  }
  async backup(id,{vision=false}={}){
    const config=await this.read(id),settings=config.fallback;
    // 视觉备用可以单独指定：文本备用用小模型求快，视觉备用才需要多模态模型。
    const model=vision?(settings?.visionModel||settings?.model):settings?.model;
    if(!model||!(vision?settings.vision:settings.enabled&&config.active!=='off'))return null;
    if(!vision&&(config.active==='ollama'&&config.profiles.ollama?.model===model||config.active==='default'&&this.defaultModel===model))return null;
    // keepAlive 不再用 0：每次卸载都要重新加载模型，冷启动本身就会吃掉几十秒。
    const runner=createModelRunner({provider:'ollama',base:this.local.base,model,owner:id,journal:this.journal,keepAlive:'5m'},this.fetcher);
    return {provider:'ollama',model,label:this.local.label,cloud:false,backup:true,run:async request=>{
      if(this.backupRunning)throw error('本地备用模型正在处理另一条消息。',429);
      this.backupRunning=true;
      try{return await runner({...request,stage:vision?'vision':'fallback',timeout:vision?60000:Math.min(request.timeout||30000,30000),context:vision?4096:8192,
        ...(vision?{think:false}:{}),tokens:Math.max(request.tokens||0,vision?320:650)});}
      finally{this.backupRunning=false;}
    }};
  }
  async tryModels(id,work,accept,{primary}={}){
    let client=primary,value,error;
    if(!client)try{client=await this.resolve(id);}catch(cause){error=cause;}
    const backup=await this.backup(id).catch(()=>null);
    if(client){
      try{
        const first=backup?{...client,run:request=>client.run({...request,timeout:Math.min(request.timeout||18000,35000)})}:client;
        value=await work(first);
        if(accept(value))return {value,client};
      }catch(cause){error=cause;}
    }
    if(backup){
      try{
        const candidate=await work(backup);
        if(accept(candidate))return {value:candidate,client:backup};
        if(value===undefined){value=candidate;client=backup;}
      }catch(cause){error ||= cause;}
    }
    return {value,client,error};
  }
  async resolve(id){
    const config=await this.read(id),provider=config.active==='default'?'ollama':config.active;
    const profile=config.profiles[provider];
    const model=config.active==='default'?this.defaultModel:profile?.model;
    const connection=this.providers[provider];
    if(!model)return null;
    if(!connection)throw error('当前模型连接不可用，请在模型设置中切换。',409);
    const version=JSON.stringify([provider,model,profile?.secret]);
    const cached=this.runners.get(id);
    if(cached?.version===version)return cached.client;
    if(this.runners.size>=1000)this.runners.delete(this.runners.keys().next().value);
    const key=profile?.secret?await this.decrypt(profile.secret,id,provider):undefined;
    const client={provider,model,label:connection.label,cloud:connection.cloud,run:createModelRunner({provider,base:connection.base,model,key,journal:this.journal,owner:id},this.fetcher)};
    this.runners.set(id,{version,client});
    return client;
  }
  async selected(id,input,needsModel){
    const provider=input?.provider;
    const connection=Object.hasOwn(this.providers,provider)?this.providers[provider]:null;
    if(!connection)throw error('请选择支持的模型服务');
    const model=typeof input.model==='string'?input.model.trim():'';
    if(needsModel&&!modelPattern.test(model))throw error('请填写服务上的实际模型标识。');
    const profile=connection.cloud?(await this.read(id)).profiles[provider]:null;
    const key=connection.cloud?(submittedKey(input)||(profile?.secret?await this.decrypt(profile.secret,id,provider):'')):'';
    if(connection.cloud&&!key)throw error('请填写该服务的 API 密钥。');
    return {provider,model,key,base:connection.base};
  }
  async test(id,input){
    const draft=input?.provider&&input.provider!=='default'&&input.provider!=='off'?await this.selected(id,input,true):null;
    if(input?.provider==='off')throw error('规则解析无需测试模型。');
    const client=draft?{...draft,run:createModelRunner({...draft,journal:this.journal,owner:id},this.fetcher)}:
      input?.provider==='default'&&this.defaultModel?{provider:'ollama',model:this.defaultModel,run:createModelRunner({provider:'ollama',base:this.local.base,model:this.defaultModel,journal:this.journal,owner:id},this.fetcher)}:
      input?.provider==='default'?null:await this.resolve(id);
    if(!client)throw error('先选择模型并保存。');
    return modelOperation({userID:id,channel:'settings'},{},async()=>{
      const result=await client.run({stage:'test',system:'请只返回包含 ready 布尔字段的 JSON。',text:'这是固定的连接测试，请返回 ready 为 true。',schema:probeSchema,timeout:15000,tokens:200});
      if(result?.ready!==true)throw error('已收到回复，但所选模型没有通过 JSON 测试。',502);
      return {ok:true,model:client.model,provider:client.provider};
    });
  }
  async listAvailable(id,input){
    const {provider,base,key}=await this.selected(id,input,false);
    if(provider==='ollama')return this.listLocal();
    const url=new URL('models',base);
    if(provider==='anthropic')url.searchParams.set('limit','100');
    try{
      const response=await this.fetcher(url,{headers:providerHeaders(provider,key),redirect:'error',signal:AbortSignal.timeout(7000)});
      if(response.status===401||response.status===403)throw error('服务商拒绝了密钥，请核对权限。',502);
      if(!response.ok)throw error(`模型列表返回 HTTP ${response.status}，可手动填写模型标识。`,502);
      const {data}=await response.json();
      if(!Array.isArray(data))throw Error();
      return {models:[...new Set(data.map(row=>row?.id).filter(name=>typeof name==='string'&&modelPattern.test(name)))].slice(0,350)};
    }catch(cause){throw cause.statusCode?cause:error('无法读取服务商的模型列表，可手动填写模型标识。',502);}
  }
  async listLocal(){
    try{
      const response=await this.fetcher(new URL('/api/tags',this.local.base),{redirect:'error',signal:AbortSignal.timeout(5000)});
      if(!response.ok)throw Error();
      const {models}=await response.json();
      return {models:(models||[]).map(row=>String(row.name||row.model||'')).filter(name=>modelPattern.test(name)).slice(0,100)};
    }catch{throw error('NAS 无法读取 Ollama 模型列表。',502);}
  }
}

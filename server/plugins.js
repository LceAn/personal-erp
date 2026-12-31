import {createHash,randomUUID} from 'node:crypto';
import {mkdir,readFile,rename,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {defaultPackage,examples,validatePackage,newer,makeReport} from './plugin-packages.js';
import {botListRequest} from './bot-list.js';
import {pluginError,pluginJSON,pluginURL,trustedOrigins} from './plugin-http.js';

const BOT = 'bot-list';
const icons = ['globe','server','home','chart','box','calendar','chip','cloud','book','device'];
function text(value, max, optional = false) {
  const s = typeof value === 'string' ? value.trim() : '';
  if ((!optional && !s) || s.length > max || /[\x00-\x1f]/.test(s)) throw pluginError('请检查文字内容，长度上限为 '+max+' 个字符。');
  return s;
}
function dashboard(data) {
  if (!Array.isArray(data?.metrics) || !data.metrics.length || data.metrics.length > 12)
    throw pluginError('看板需提供包含 1 至 12 个指标的 metrics 数组。');
  const metrics = data.metrics.map(item => ({
    label:text(item?.label,32), value:text(typeof item?.value === 'number' ? String(item.value) : item?.value,64),
    unit:text(item?.unit,16,true),
  }));
  return {metrics, note:text(data.note,160,true)};
}
function publicRow({secret, auth, previousPackage, ...row}) {
  return {...row,previousVersion:previousPackage?.version, hasToken:Boolean(secret || auth === 'environment'), tokenSource:secret ? 'custom' : auth || 'none'};
}
function locate(state, id) {
  if (id === BOT) return state.bot;
  const row = state.apps.find(item => item.id === id);
  if (!row) throw pluginError('找不到插件，请刷新列表。',404);
  return row;
}

// Per-admin connection metadata lives outside financial data and backups
// exported to other users. Tokens reuse the existing encrypted service vault.
export class PluginRegistry {
  constructor({directory,env,vault}) {
    this.directory = join(directory,'plugin-connections');
    this.env = env;
    this.vault = vault;
    this.queues = new Map();
  }
  path(owner) {
    return join(this.directory,createHash('sha256').update(owner).digest('hex')+'.json');
  }
  get defaultURL() {
    return URL.parse(this.env.ERP_BOTLIST_URL || '')?.origin || 'http://127.0.0.1:8000';
  }
  defaultBot() {
    return {id:BOT,kind:BOT,installed:true,package:defaultPackage,name:'元器件库存',url:this.defaultURL,enabled:!!this.env.ERP_BOTLIST_URL && this.env.ERP_BOTLIST_URL !== 'off',
      readOnly:false,defaultConnection:true,auth:this.env.ERP_BOTLIST_TOKEN ? 'environment' : 'none'};
  }
  async read(owner) {
    let state;
    try { state = JSON.parse(await readFile(this.path(owner),'utf8')); }
    catch (e) {
      if (e.code !== 'ENOENT') throw pluginError('插件配置读取失败，请检查服务端存储。',503);
      state = {revision:0,apps:[]};
    }
    if (!Array.isArray(state?.apps) || !Number.isSafeInteger(state.revision)) throw pluginError('插件配置异常，保留原文件。',503);
    if (!state.bot) state.bot = this.defaultBot();
    if (state.bot.defaultConnection) {
      state.bot = {...this.defaultBot(),...state.bot,url:this.defaultURL,auth:this.defaultBot().auth};
    }
    if (state.bot.installed!==false && !state.bot.package) {
      state.bot.package=defaultPackage;
      state.bot.installed=true;
    }
    if (this.env.ERP_BOTLIST_URL === 'off') state.bot.enabled = false;
    return state;
  }
  describe(state) {
    return {revision:state.revision,bot:publicRow(state.bot),apps:state.apps.map(publicRow),
      defaultURL:this.defaultURL,locked:this.env.ERP_BOTLIST_URL === 'off'};
  }
  async write(owner,state) {
    state.revision++;
    const target = this.path(owner);
    const temp = target+'.tmp-'+randomUUID();
    try {
      await mkdir(this.directory,{recursive:true,mode:0o700});
      await writeFile(temp,JSON.stringify(state),{mode:0o600,flag:'wx'});
      await rename(temp,target);
    } catch {
      await rm(temp,{force:true}).catch(()=>{});
      throw pluginError('无法保存插件设置，原配置已保留。',503);
    }
  }
  serial(owner,task) {
    const prior = this.queues.get(owner) || Promise.resolve();
    const run = prior.catch(()=>{}).then(task);
    this.queues.set(owner,run);
    return run.finally(()=>{ if (this.queues.get(owner) === run) this.queues.delete(owner); });
  }
  async secret(owner,row) {
    if (row.auth === 'environment' && row.id === BOT && row.url === this.defaultURL) return this.env.ERP_BOTLIST_TOKEN;
    if (!row.secret) return '';
    try { return await this.vault.decrypt(row.secret,owner,'plugin:'+row.id+':'+row.url); }
    catch { throw pluginError('插件凭据无法读取，请重新输入令牌。',503); }
  }
  async draft(owner, input, previous, pkg=previous?.package) {
    const kind = previous?.kind || input.kind;
    if (!['web','dashboard',BOT].includes(kind) || kind === BOT && !previous) throw pluginError('请选择网页应用或数据看板。');
    const id = previous?.id || randomUUID();
    const url = pkg?.source===BOT ? '' : pluginURL(input.url,kind);
    const row = {id,kind,url,package:pkg,previousPackage:previous?.previousPackage,enabled:previous?.enabled ?? true};
    if (kind === BOT) {
      row.name = '元器件库存';
      row.readOnly = input.readOnly === true;
      row.connection = randomUUID();
    } else {
      row.name = text(input.name,32);
      row.description = text(input.description,160,true);
      row.icon = icons.includes(input.icon) ? input.icon : 'globe';
      row.pinned = input.pinned !== false;
      if (kind==='dashboard' && pkg?.source!==BOT) {
        const appURL=input.appURL ?? previous?.appURL;
        if (appURL) row.appURL=pluginURL(appURL,'web');
      }
    }
    if (kind === 'web' || pkg?.source===BOT) return row;
    const newToken = input.token || '';
    if (newToken) {
      if (typeof newToken !== 'string' || !/^[!-~]{1,2048}$/.test(newToken)) throw pluginError('令牌格式无效，请检查是否含空格。');
      row.secret = await this.vault.encrypt(newToken,owner,'plugin:'+id+':'+url);
    } else if (!input.clearToken && previous) {
      if (previous.url !== url && (previous.secret || previous.auth === 'environment'))
        throw pluginError('地址已变化，请填写新令牌或明确选择不使用令牌。');
      if (previous.url === url) {
        row.secret = previous.secret;
        row.auth = previous.auth;
        row.defaultConnection = previous.defaultConnection;
      }
    }
    return row;
  }
  async botConfig(owner,bot) {
    return {enabled:bot.enabled,readOnly:bot.readOnly,connection:bot.connection,
      ...(!bot.defaultConnection ? {url:bot.url,token:await this.secret(owner,bot)} : {})};
  }
  async check(request,user,row) {
    if (row.kind === 'web') throw pluginError('网页应用请在浏览器中打开验证。');
    if (row.kind === 'dashboard') {
      if (row.package?.source===BOT) {
        const active=(await this.read(user.id)).bot;
        const config=await this.botConfig(user.id,active);
        const data=await botListRequest({method:'GET',socket:request.socket,headers:request.headers},user,this.env,null,config);
        return {...makeReport(row.package.report,data),degraded:data.degraded};
      }
      const token = await this.secret(user.id,row);
      const data=await pluginJSON(row.url,{trusted:trustedOrigins(this.env),token,dashboard:true});
      return row.package?.report ? makeReport(row.package.report,data) : dashboard(data);
    }
    const config = await this.botConfig(user.id,row);
    const data = await botListRequest({method:'GET',socket:request.socket,headers:request.headers},user,this.env,null,{...config,enabled:true});
    if (row.package?.report) makeReport(row.package.report,data);
    return {revision:data.revision,inventory:data.inventory.length,projects:data.projects.length,
      parts:data.projects.reduce((n,p)=>n+p.bom.length,0),degraded:data.degraded};
  }
  plan(state,input) {
    const pkg=validatePackage(input.package);
    const current=pkg.kind===BOT ? (state.bot.installed===false?null:state.bot) : state.apps.find(r=>r.package?.id===pkg.id);
    if (input.id && current?.id!==input.id) throw pluginError('插件 ID 不匹配，请选择同一插件的新版本。');
    if (pkg.kind===BOT && this.env.ERP_BOTLIST_URL==='off') throw pluginError('服务器已禁用 BOT_list。',403);
    if (current) {
      if (current.kind!==pkg.kind || current.package.source!==pkg.source) throw pluginError('更新不能更改插件类型或数据来源。');
      if (!newer(pkg.version,current.package.version)) throw pluginError('当前已安装 v'+current.package.version+'，请上传更高版本。',409);
    } else if (pkg.kind!==BOT && state.apps.length>=40) throw pluginError('当前账号最多添加 40 个外置插件。');
    return {pkg,current};
  }
  async install(request,user,input,state) {
    const owner=user.id;
    const rollback=input.action==='rollback';
    let pkg,current;
    if (rollback) {
      current=locate(state,input.id);
      if (!current.previousPackage) throw pluginError('暂无可回退的版本。');
      pkg=validatePackage(current.previousPackage);
    } else {
      ({pkg,current}=this.plan(state,input));
      if (input.action==='inspect') return {package:pkg,id:current?.id,version:current?.package.version};
      if (input.reviewedVersion!==(current?.package.version || '')) throw pluginError('请先确认安装方式和当前版本。',409);
    }
    let row;
    if (current) {
      // A new version can change presentation only. Never apply uploaded
      // addresses, credentials, pinning, write modes or activation flags.
      row={...current,package:pkg,previousPackage:rollback?undefined:current.package};
      if (row.kind===BOT) row.connection=randomUUID();
      else {
        if (row.name===current.package.name) row.name=pkg.name;
        if (row.description===(current.package.description||'')) row.description=pkg.description||'';
        if (row.icon===current.package.icon) row.icon=pkg.icon;
      }
    } else if (pkg.kind===BOT) {
      row=await this.draft(owner,{...input,url:input.url||this.defaultURL,readOnly:input.readOnly!==false},this.defaultBot());
      row.enabled=true;
      row.package=pkg;
    } else {
      row=await this.draft(owner,{kind:pkg.kind,name:input.name||pkg.name,icon:pkg.icon,description:pkg.description,
        url:input.url,appURL:input.appURL,token:input.token,pinned:input.pinned},null,pkg);
    }
    if (row.kind!==BOT && state.apps.some(app=>app.id!==row.id && app.name===row.name)) throw pluginError('已有同名插件，请修改显示名称。');
    let result;
    if (row.kind!=='web' && row.enabled) {
      result=await this.check(request,user,row);
      if (result.degraded) throw pluginError('库存正在使用回退数据，请稍后再试。');
    }
    if (row.kind===BOT) state.bot=row;
    else if (current) state.apps[state.apps.indexOf(current)]=row;
    else state.apps.push(row);
    await this.write(owner,state);
    return {...this.describe(state),result,affected:row.id};
  }
  async manage(request,user,input) {
    const origin = request.headers.origin;
    if (input.token && origin && !/^https:\/\/|^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin))
      throw pluginError('请通过 HTTPS 或本机 localhost 设置插件令牌。',403);
    const owner = user.id;
    const state = await this.read(owner);
    if (input.revision !== state.revision) throw pluginError('插件设置已在别处修改，请刷新列表后重试。',409);
    if (['inspect','install','rollback'].includes(input.action)) return this.install(request,user,input,state);
    const previous = input.id ? locate(state,input.id) : null;
    const isBot = previous?.id === BOT;
    if (isBot && previous.installed===false) throw pluginError('请先安装 BOT_list。',403);
    if (isBot && this.env.ERP_BOTLIST_URL === 'off') throw pluginError('服务器已停用 BOT_list。',403);
    let result;
    if (input.action === 'test') {
      const row = input.draft || !previous ? await this.draft(owner,input,previous) : previous;
      return {result:await this.check(request,user,row)};
    }
    if (input.action === 'save') {
      const row = await this.draft(owner,input,previous);
      if (!previous && state.apps.length >= 40) throw pluginError('当前账号最多添加 40 个插件。');
      if (!isBot && state.apps.some(app=>app.id!==row.id && app.name===row.name)) throw pluginError('已有同名插件。');
      if (row.kind !== 'web') {
        result = await this.check(request,user,row);
        if (result.degraded) throw pluginError('目标服务正在使用回退数据，原连接已保留。');
      }
      if (isBot) state.bot = row;
      else if (!previous) state.apps.push(row);
      else state.apps[state.apps.indexOf(previous)] = row;
    } else if (input.action === 'reset' && isBot) {
      state.bot = {...this.defaultBot(),package:previous.package,previousPackage:previous.previousPackage,connection:randomUUID(),enabled:previous.enabled,readOnly:previous.readOnly};
      result = await this.check(request,user,state.bot);
      if (result.degraded) throw pluginError('默认服务正在使用回退数据，原连接已保留。');
    } else if (input.action === 'toggle' && previous && typeof input.enabled === 'boolean') {
      previous.enabled = input.enabled;
      if (isBot) previous.connection=randomUUID();
    } else if (input.action==='uninstall' && isBot) {
      state.bot={id:BOT,kind:BOT,name:'元器件库存',installed:false,enabled:false,connection:randomUUID()};
    } else if (input.action === 'remove' && previous && !isBot) {
      state.apps = state.apps.filter(row=>row!==previous);
    } else throw pluginError('不支持的插件操作。');
    await this.write(owner,state);
    return {...this.describe(state),result};
  }
  async route(request,user,path,parse) {
    if (user.role !== 'admin') throw pluginError('仅管理员可以管理扩展插件。',403);
    const owner = user.id;
    const method = request.method;
    if (method === 'POST' && user.sharedRole === 'read') throw pluginError('共享账本只读权限。',403);
    if (request.headers['sec-fetch-site']==='cross-site') throw pluginError('请从家底册内操作。',403);
    if (path==='/api/plugins/examples' && method==='GET') return {examples};
    if (path === '/api/plugins/bot-list') {
      const command = method==='POST' ? await parse(request,16*1024) : null;
      const run = async () => {
        const bot=(await this.read(owner)).bot;
        const config=await this.botConfig(owner,bot);
        const data=await botListRequest(request,user,this.env,async()=>command,config);
        if (bot.package?.report) {
          try { data.report=makeReport(bot.package.report,data); }
          catch { data.reportError=true; }
        }
        if (bot.package?.pageSize!==40) data.pageSize=bot.package.pageSize;
        return data;
      };
      return method==='POST' ? this.serial(owner,run) : run();
    }
    if (path === '/api/plugins') {
      if (method==='GET') return this.describe(await this.read(owner));
      if (method==='POST') {
        const input = await parse(request,48*1024);
        if (!input || typeof input !== 'object') throw pluginError('插件参数无效。');
        return this.serial(owner,()=>this.manage(request,user,input));
      }
    }
    if (method==='GET' && path.startsWith('/api/plugins/dashboard/')) {
      const row = locate(await this.read(owner),path.slice('/api/plugins/dashboard/'.length));
      if (row.kind !== 'dashboard' || !row.enabled) throw pluginError('看板已停用。',403);
      return this.check(request,user,row);
    }
    throw pluginError('找不到插件操作。',404);
  }
}

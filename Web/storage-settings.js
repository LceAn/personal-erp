import {fileSize} from './backup.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';

const labels={json:'服务器 JSON',mysql:'MySQL'};
const statusNames={
  missing:'数据库还未创建。',empty:'空库，可以初始化表结构。',ready:'数据库已就绪。',replica:'已识别当前副本，写入前会核验内容。',
  occupied:'目标库已有其他数据。请改用专用的空数据库。'
};
const metrics={users:'用户',ledgers:'账本',logs:'流水',accounts:'账户',assets:'实物资产',snapshots:'净值快照',connections:'连接授权',attachments:'附件'};
const kinds={setup:'首次同步',scheduled:'定时同步',manual:'手动同步',return:'迁回 JSON'};
const date=value=>value?new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(value)):'—';
const number=n=>Number(n||0).toLocaleString('zh-CN');
const usable=connection=>['ready','replica'].includes(connection?.databaseState);

export function createStorageSettings({downloadReplica,root,getUser,isOnline,getPending,syncDevice,confirm,notify,onExpired}){
  const el=id=>root.querySelector('#storage-'+id);
  const form=el('mysql-form'),field=name=>form.elements.namedItem(name);
  const options=[...root.querySelectorAll('[data-storage-mode]')];
  const daily=el('daily'),time=el('time');
  for(const node of root.querySelectorAll('[data-disk-icon]'))node.innerHTML=uiIcon(node.dataset.diskIcon);
  let owner,info,connection,plan,busy='',loadTask,mode='',editing=false;
  const active=()=>info?.backend==='mysql'?'mysql':info?.sync?.enabled?'sync':'json';
  const linked=()=>Boolean(info?.sync?.configured);
  const primary=()=>info?.backend==='mysql';
  const show=(id,visible)=>{el(id).hidden=!visible;};
  const put=(id,text)=>{el(id).textContent=text;};
  const msg=(id,text='',tone='')=>{put(id,text);show(id,Boolean(text));el(id).dataset.tone=tone;};
  const child=(parent,tag,content)=>{const node=document.createElement(tag);node.textContent=content;parent.append(node);return node;};
  const credentials=()=>({
    backend:primary()?'json':'mysql',operation:mode==='sync'?'sync':'switch',daily:daily.checked,time:time.value,
    mysql:{host:field('host').value.trim(),port:Number(field('port').value),user:field('user').value.trim(),
      password:field('password').value,database:field('database').value.trim()},
    useStoredPassword:field('useStoredPassword').checked
  });
  const endpoint=()=>info.mysql.host+':'+info.mysql.port+' / '+info.mysql.database;
  async function request(action='',input){
    const init={cache:'no-store',headers:{accept:'application/json'}};
    if(input){init.method='POST';init.headers['content-type']='application/json';init.body=JSON.stringify(input);}
    const response=await fetch('/api/admin/storage'+(action?'/'+action:''),init);
    const body=await response.json().catch(()=>({}));
    if(response.status===401)onExpired();
    if(!response.ok)throw new Error(body.error||'存储操作未完成，请刷新后重试。');
    return body;
  }
  function reset(){
    form.reset();editing=false;connection=null;plan=null;
    field('password').type='password';
    const toggle=form.querySelector('[data-toggle-pwd]');
    toggle.classList.remove('is-visible');toggle.setAttribute('aria-label','显示密码');toggle.setAttribute('aria-pressed','false');
    if(info?.mysql)for(const name of ['host','port','user','database'])field(name).value=info.mysql[name];
    show('use-saved',info?.mysql?.hasPassword);
    field('useStoredPassword').checked=Boolean(info?.mysql?.hasPassword);
    daily.checked=linked()?info.sync.enabled:true;time.value=info?.sync?.time||'03:00';
    msg('test-result');msg('note');
  }
  function stats(){
    const states=info.counts.states;
    const box=el('data-stats');box.replaceChildren();
    for(const [value,label] of [[states.length,'本账本'],[states.reduce((n,s)=>n+s.logs,0),'笔流水'],[states.reduce((n,s)=>n+s.accounts,0),'个账户']]){
      const part=child(box,'span','');child(part,'b',number(value));part.append(label);
    }
    const a=info.attachments,sync=info.sync;
    show('coverage',true);
    put('file-summary',a?'本地附件 '+number(a.count)+' 份 · '+fileSize(a.bytes):'本地附件清单读取失败');
    put('file-verified',info.fileError?'附件写入失败，等待重试':primary()?'附件原件存入 MySQL，本机保留访问副本。':
      !linked()?'凭证、流水图片、购物截图和待核对账单随账本同步。':
      sync.verifiedFiles==null?'旧副本尚未校验附件，下次成功同步时将一并写入。':
      'MySQL 上次校验 '+number(sync.verifiedFiles)+' 份 · '+fileSize(sync.verifiedBytes)+' · '+date(sync.lastSuccessAt));
    el('coverage').dataset.pending=String(!!info.fileError||!!sync?.lastError||!a||linked()&&sync.verifiedFiles==null);
    show('download',!primary()&&linked()&&sync.verifiedFiles!=null);
    el('download').disabled=!!busy||!!getPending()||!isOnline()||sync?.running;
    const history=info.sync?.history||[];
    show('history',history.length);
    el('jobs').replaceChildren();
    for(const item of history){
      const row=child(el('jobs'),'div','');
      child(row,'time',date(item.finishedAt));
      child(row,'strong',kinds[item.kind]||'同步');
      child(row,'span',item.ok?(item.unchanged?'内容一致':number(item.counts.logs)+' 笔流水')+
        (item.counts.attachments!=null?' · '+number(item.counts.attachments)+' 份附件':' · 旧版账本'):item.message);
      child(row,'b',item.ok?'已校验':'未完成').dataset.tone=item.ok?'success':'error';
    }
    const m=info.migration;
    show('receipt',m);
    if(m)put('receipt',date(m.finishedAt)+' 已切换到 '+labels[m.to]+'，校验 '+number(m.counts.logs)+' 笔流水。源数据备份位于 '+m.backup);
  }
  function render(){
    const queued=getPending(),offline=!isOnline();
    const ready=Boolean(info)&&!offline&&getUser()?.role==='admin'&&!busy&&!info.sync?.running;
    el('sync-now').disabled=!queued||Boolean(busy);
    show('sync-now',queued||busy==='device');
    put('sync-now',busy==='device'?'正在上传…':'上传 '+queued+' 条操作');
    put('device-stats',offline?'服务器离线':queued?queued+' 条操作待上传':'本机已上传');
    el('refresh').disabled=Boolean(busy||loadTask||offline);
    for(const btn of options){
      btn.disabled=!ready||(primary()&&btn.dataset.storageMode==='sync');
      btn.setAttribute('aria-pressed',String(mode===btn.dataset.storageMode));
      btn.dataset.active=String(Boolean(info)&&active()===btn.dataset.storageMode);
    }
    for(const id of ['replica','mysql-flow','schedule','migration-step','context'])show(id,false);
    if(!info){show('coverage',false);put('title','账本存储');put('current-badge','等待连接');el('data-stats').replaceChildren();show('history',false);show('receipt',false);return;}
    const sync=info.sync||{},isSync=mode==='sync',isLocal=mode==='json',switchBack=primary()&&isLocal;
    const configured=linked()&&!editing;
    const connect=!primary()&&!isLocal&&(!configured||(mode==='mysql'&&info.sync.pending));
    const switching=(!primary()&&mode==='mysql')||switchBack;
    const schedule=isSync&&!primary();
    const clockChanged=daily.checked!==sync.enabled||time.value!==sync.time;
    const action=mode==='mysql'?' MySQL':'服务器 JSON';
    put('current-badge',primary()?'MySQL 主存储':sync.pending&&sync.enabled?'等待首次同步':sync.enabled?'定时同步已开启':'JSON 主存储');
    put('title',primary()?'MySQL 数据库':sync.enabled&&!sync.pending?'JSON → MySQL':'服务器 JSON');
    el('current-badge').dataset.error=String(Boolean(sync.lastError));
    show('context',(!switching&&!isSync)||switchBack);
    if(primary()){
      put('context-title',switchBack?'迁回服务器 JSON':'正在直接读写 MySQL');
      put('context-copy',switchBack?'迁回后可再开启定时同步。数据库原表会保留。':(info.mysql?.host?endpoint()+' · ':'')+'数据库离线时平台无法读写。');
      put('context-action',switchBack?'取消':'迁回 JSON');
    }else if(isLocal){
      put('context-title',sync.enabled?'暂停定时同步':linked()?'MySQL 副本已暂停':'账本保存在服务器上');
      put('context-copy',sync.enabled?'暂停后，服务器继续读写 JSON，已有 MySQL 副本会保留。':linked()?sync.pending?'尚未完成首次同步。开启计划后会重试。':'最近一次校验 '+date(sync.lastSuccessAt)+' · 开启计划后可自动更新。':'无需外部数据库。可以设置每天复制到另一台设备。');
      put('context-action',sync.enabled?'确认暂停':linked()?'管理副本':'设置定时同步');
    }
    el('context-action').disabled=!ready;
    show('replica',configured&&!isLocal&&!primary()&&!connect);
    if(configured){
      put('replica-name',sync.pending?'MySQL · 待首次校验':sync.enabled?'MySQL 副本':'MySQL 副本 · 定时已暂停');
      put('endpoint',endpoint());
      put('last-success',sync.lastSuccessAt?date(sync.lastSuccessAt):'尚未同步');
      put('next-label',sync.lastError?'下次重试':'下次同步');
      put('next',sync.enabled?date(sync.nextAt):'仅手动');
      msg('last-error',sync.lastError||'','error');
      el('run').disabled=!ready||Boolean(queued);
      put('run',busy==='sync'||sync.running?'正在同步…':sync.pending?'立即重试':'立即同步');
      for(const id of ['modify','check-saved'])el(id).disabled=!ready;
    }
    show('mysql-flow',connect);show('cancel-edit',editing);
    for(const item of form.elements)item.disabled=!ready||(item.name==='password'&&field('useStoredPassword').checked);
    show('create-btn',['missing','empty'].includes(connection?.databaseState));
    put('create-btn',connection?.databaseState==='empty'?'初始化表结构':'创建并初始化数据库');
    put('test-btn',busy==='test'?'连接中…':'测试连接');
    show('schedule',schedule);daily.disabled=!ready;time.disabled=!ready||!daily.checked;
    show('save-time',configured);
    el('save-time').disabled=!ready||!clockChanged||(daily.checked&&!time.value);
    put('schedule-hint',daily.checked?'错过计划会自动补同步。连接失败后，首次重试间隔为 15 分钟。':'保留 MySQL 副本，需要时可手动同步。');
    show('migration-step',switching||(isSync&&!configured));
    put('plan-title',isSync?'首次复制到 MySQL':'切换至'+action);
    put('plan-help',queued?'请先上传本机待同步的操作。':isSync?'单向复制用户、账本、附件、净值快照和连接授权。JSON 继续提供读写，副本请勿独立修改。':
      '源数据将先备份，校验通过后重启并重新登录。'+(switchBack?'原有 JSON 文件会被替换。':'请确保数据库持续在线。'));
    el('preview-btn').disabled=!ready||Boolean(queued)||(!switchBack&&connect&&!usable(connection))||(isSync&&daily.checked&&!time.value);
    put('preview-btn',busy==='preview'?'正在核对…':plan?'重新核对':'核对数据');
    el('switch-btn').disabled=!ready||Boolean(queued)||!plan;
    show('switch-btn',plan);
    put('switch-btn',busy==='apply'?'正在写入…':isSync?(daily.checked?'同步并开启计划':'仅同步一次'):'迁移并切换');
    show('plan-counts',plan);
  }

  let poll;
  async function load(){
    const user=getUser(),id=user?.id;
    if(id!==owner){
      owner=id;info=undefined;loadTask=null;mode='';reset();msg('load-message');
      for(const key of ['jobs','receipt','endpoint','last-error','plan-counts','context-copy'])put(key,'');
    }
    render();
    if(user?.role!=='admin'||!isOnline()||loadTask||busy)return;
    const pending=request();loadTask=pending;
    try{
      const next=await pending;
      if(owner!==id)return;
      if(!Array.isArray(next?.counts?.states)||(next.sync?.configured&&!next.mysql?.host)){
        throw Error('存储信息不完整，请刷新后重试。');
      }
      const changed=!info||info.sync?.pending!==next.sync?.pending||info.backend!==next.backend||info.sync?.configured!==next.sync?.configured||
        JSON.stringify(info.mysql)!==JSON.stringify(next.mysql);
      info=next;
      if(changed){mode=active();reset();}
      stats();msg('load-message');
      clearTimeout(poll);
      if(info.sync?.running)poll=setTimeout(load,2500);
    }catch(error){if(owner===id)msg('load-message',error.message,'error');}
    finally{if(loadTask===pending){loadTask=null;render();}}
  }
  async function run(action,message,fn,node='note'){
    if(busy)return;
    busy=action;const id=owner;
    msg(node,message);render();
    try{await fn();}
    catch(e){
      if(owner===id){
        if(action==='apply')plan=null;
        msg(node,e.message,'error');
      }
    }finally{
      busy='';render();
      if(['schedule','sync','apply','device'].includes(action)&&owner===id)await load();
    }
  }
  function select(value){
    mode=value;reset();render();
  }
  options.forEach(btn=>btn.addEventListener('click',()=>{
    if(btn.dataset.storageMode!==mode)select(btn.dataset.storageMode);
  }));
  el('refresh').addEventListener('click',async()=>{await load();if(info)select(active());});
  el('modify').addEventListener('click',()=>{reset();editing=true;render();field('host').focus();});
  el('cancel-edit').addEventListener('click',()=>select(mode));
  function invalidate(){plan=null;msg('note');render();}
  form.addEventListener('input',event=>{
    if(['host','port','user','database'].includes(event.target.name)&&field('useStoredPassword').checked)field('useStoredPassword').checked=false;
    if(field('useStoredPassword').checked)field('password').value='';
    connection=null;msg('test-result');invalidate();
  });
  time.addEventListener('input',invalidate);daily.addEventListener('change',invalidate);
  function test(prepare=false,saved=false){
    const payload=credentials(),node=saved?'note':'test-result';
    plan=null;connection=null;
    return run(prepare?'prepare':'test',prepare?'正在初始化表结构…':'正在从服务器连接 MySQL…',async()=>{
      connection=await request(prepare?'prepare':'test',payload);
      const state=connection.databaseState;
      msg(node,'MySQL '+connection.version+' · '+statusNames[state],state==='occupied'?'error':'success');
    },node);
  }
  form.addEventListener('submit',event=>{event.preventDefault();test();});
  el('check-saved').addEventListener('click',()=>test(false,true));
  el('create-btn').addEventListener('click',()=>test(true));
  el('preview-btn').addEventListener('click',()=>{
    const payload=credentials();plan=null;
    run('preview','正在核对账本…',async()=>{
      if(getPending())throw new Error('请先上传本机待同步的操作。');
      plan=await request('preview',payload);
      const box=el('plan-counts');box.replaceChildren();
      for(const [name,label] of Object.entries(metrics)){
        const item=child(box,'div','');
        child(item,'small',label);child(item,'strong',number(plan.counts[name]));
      }
      msg('note','已核对，预览有效期 10 分钟。','success');
    });
  });
  el('sync-now').addEventListener('click',()=>run('device','正在上传本机操作…',async()=>{
    await syncDevice();
    if(getPending())throw new Error('本机仍有待上传的操作，请检查网络。');
    notify('本机操作已上传');
  },'load-message'));
  async function saveTime(enabled){
    const payload={enabled,time:time.value||info.sync.time};
    return run('schedule','正在更新计划…',async()=>{
      const result=await request('schedule',payload);
      info.sync=result.sync;select(enabled?'sync':'json');
      notify(enabled?'已更新每日同步计划':'定时同步已暂停');
    });
  }
  el('context-action').addEventListener('click',()=>{
    if(primary())return select(mode==='mysql'?'json':'mysql');
    if(info.sync?.enabled)return saveTime(false);
    select('sync');
  });
  el('save-time').addEventListener('click',()=>saveTime(daily.checked));
  el('download').addEventListener('click',()=>downloadReplica());
  el('run').addEventListener('click',()=>run('sync','正在复制并核对副本…',async()=>{
    const result=await request('sync',{});
    msg('note',result.unchanged?'副本与源账本一致，无需重复写入。':'已同步并校验 '+number(result.counts.logs)+' 笔流水、'+number(result.counts.attachments)+' 份附件。','success');
  }));
  el('switch-btn').addEventListener('click',async()=>{
    if(!plan||getPending()||busy)return;
    const current=plan,copy=plan.operation==='sync',payload={...credentials(),planId:plan.planId};
    const ok=await confirm({title:copy?'确认同步到 MySQL':'确认迁移到 '+labels[current.to],
      text:'共 '+current.counts.ledgers+' 本账本、'+number(current.counts.logs)+' 笔流水、'+number(current.counts.attachments)+' 份附件（'+fileSize(current.counts.attachmentBytes)+'）。'+
        (copy?'将写入 '+payload.mysql.host+' / '+current.database+'，连接配置保存在服务器。'+
          (payload.daily?'每天北京时间 '+payload.time+' 自动同步。':'仅执行本次同步。')+' 服务器继续使用 JSON。':
          '将先备份源数据。校验通过后服务会重启，请重新登录。'),
      confirmLabel:copy?'确认同步':'开始迁移'});
    if(!ok||busy||current!==plan||getPending())return;
    run('apply','正在复制并核对数据…',async()=>{
      const result=await request(copy?'replicate':'switch',payload);
      plan=null;field('password').value='';
      if(copy){
        info=await request();select('sync');stats();notify('MySQL 副本已校验');return;
      }
      msg('note','校验已通过，等待 '+labels[result.backend]+' 服务启动。','success');
      if(!result.restarting){
        msg('note','校验已通过，请重启服务以启用 '+labels[result.backend]+'。','success');return;
      }
      for(let i=0;i<35;i++){
        await new Promise(resolve=>setTimeout(resolve,1800));
        try{
          const health=await fetch('/api/health',{cache:'no-store',signal:AbortSignal.timeout(2500)}).then(response=>response.json());
          if(health.ok&&!health.migrating&&health.storage===result.backend){location.reload();return;}
        }catch{ /* Service is restarting. */ }
      }
      throw new Error('等待服务启动超时，请检查容器状态。');
    });
  });
  return {load};
}

const labels={json:'服务器 JSON',mysql:'MySQL'};
const statusNames={
  missing:'目标数据库尚未创建。',
  empty:'数据库已存在，可以初始化表结构。',
  ready:'数据库和表结构已就绪，可以核对迁移数据。',
  occupied:'数据库已有数据或其他业务表。请选择专用的空库。',
};
const metrics={users:'用户',ledgers:'账本',logs:'流水',accounts:'账户',assets:'实物档案',snapshots:'净值快照',connections:'连接令牌'};

export function createStorageSettings({root,getUser,isOnline,getPending,syncDevice,confirm,notify,onExpired}){
  const el=id=>root.querySelector('#'+id);
  const form=el('storage-mysql-form'),fields=[...form.elements],badge=el('storage-current-badge');
  const sync=el('storage-sync-now'),prepare=el('storage-create-btn'),preview=el('storage-preview-btn'),migrate=el('storage-switch-btn');
  const loadMessage=el('storage-load-message'),testMessage=el('storage-test-result'),targetMessage=el('storage-target-result'),note=el('storage-note');
  const countHost=el('storage-plan-counts'),receipt=el('storage-receipt');
  let owner,info,connection,plan,busy='',loadTask;
  const set=(node,text,tone='')=>{node.textContent=text;node.hidden=!text;node.dataset.tone=tone;};

  async function request(action,input){
    const options={cache:'no-store',headers:{accept:'application/json'}};
    if(input){options.method='POST';options.headers['content-type']='application/json';options.body=JSON.stringify(input);}
    const response=await fetch('/api/admin/storage'+(action?'/'+action:''),options);
    const body=await response.json().catch(()=>({}));
    if(response.status===401)onExpired();
    if(!response.ok)throw new Error(body.error||'无法完成存储操作，请稍后重试。');
    return body;
  }

  function input(){
    const read=name=>form.elements.namedItem(name);
    return {backend:info?.backend==='mysql'?'json':'mysql',
      mysql:{host:read('host').value.trim(),port:Number(read('port').value),user:read('user').value.trim(),
        password:read('password').value,database:read('database').value.trim()},
      useStoredPassword:read('useStoredPassword').checked};
  }

  function render(){
    const queued=getPending(),ready=isOnline()&&Boolean(info)&&getUser()?.role==='admin',targetMySQL=info?.backend==='json';
    sync.disabled=!queued||Boolean(busy);
    sync.textContent=busy==='sync'?'正在同步…':queued?'同步 '+queued+' 条操作':'本机已同步';
    badge.textContent=info?labels[info.backend]:'未连接';
    el('storage-device-stats').textContent=queued?queued+' 条待同步':isOnline()?'已同步':'本机离线';
    const states=info?.counts?.states||[];
    el('storage-data-stats').textContent=info?states.length+' 本账本 · '+states.reduce((sum,row)=>sum+row.logs,0)+' 笔流水':'—';
    el('storage-mysql-flow').hidden=!info||!targetMySQL;
    el('storage-migration-step').hidden=!info;
    el('storage-plan-title').textContent=targetMySQL?'核对并迁移':'迁移回服务器 JSON';
    el('storage-plan-help').textContent=targetMySQL?'生成迁移预览后，核对待复制的资料，再确认切换。':
      '把当前 MySQL 数据复制回本实例的 JSON 文件，校验通过后切换。';
    for(const field of fields)field.disabled=Boolean(busy)||!ready||(field.name==='password'&&form.elements.useStoredPassword.checked);
    prepare.disabled=!ready||Boolean(busy)||!['missing','empty'].includes(connection?.databaseState);
    prepare.textContent=connection?.databaseState==='empty'?'初始化数据库':'创建并初始化数据库';
    preview.disabled=!ready||Boolean(busy)||Boolean(queued)||(targetMySQL&&connection?.databaseState!=='ready');
    migrate.disabled=!ready||Boolean(busy)||Boolean(queued)||!plan;
    migrate.textContent=busy==='switch'?'迁移与校验中…':targetMySQL?'迁移并切换到 MySQL':'迁移并切换到 JSON';
    countHost.hidden=!plan;
    if(plan){
      for(const [key,label] of Object.entries(metrics)){
        const item=document.createElement('div'),title=document.createElement('small'),value=document.createElement('strong');
        title.textContent=label;value.textContent=Number(plan.counts[key]||0).toLocaleString('zh-CN');item.append(title,value);
        if(key==='users')countHost.replaceChildren(item);else countHost.append(item);
      }
    }
    for(const [key,done,current] of [['connect',Boolean(connection),!connection],['prepare',connection?.databaseState==='ready',Boolean(connection)&&connection.databaseState!=='ready'],
      ['preview',Boolean(plan),connection?.databaseState==='ready'&&!plan]]){
      const step=el('storage-progress-'+key);
      step.dataset.done=String(done);
      if(current)step.setAttribute('aria-current','step');else step.removeAttribute('aria-current');
    }
    receipt.hidden=!info?.migration;
    if(info?.migration){
      const item=info.migration;
      receipt.textContent='最近切换到 '+labels[item.to]+' · 已校验 '+item.counts.ledgers+' 本账本 / '+item.counts.logs+
        ' 笔流水 · '+new Date(item.finishedAt).toLocaleString('zh-CN')+'。备份位置 '+item.backup;
    }
  }

  function clear(){
    connection=plan=null;
    set(testMessage,'');set(targetMessage,'');set(note,'');
  }

  async function load(){
    const user=getUser(),id=user?.id;
    if(id!==owner){
      owner=id;info=undefined;loadTask=null;
      form.reset();
      el('storage-use-saved').hidden=true;clear();
    }
    render();
    if(user?.role!=='admin'||!isOnline()||loadTask||busy)return;
    const pending=request('',null);
    loadTask=pending;
    try{
      const next=await pending;
      if(owner!==id)return;
      const previous=info;
      info=next;
      if(!previous&&next.mysql){
        for(const key of ['host','port','user','database'])form.elements.namedItem(key).value=String(next.mysql[key]??'');
        el('storage-use-saved').hidden=!next.mysql.hasPassword;
        form.elements.useStoredPassword.checked=Boolean(next.mysql.hasPassword);
      }
      set(loadMessage,'');
    }catch(error){if(owner===id)set(loadMessage,error.message,'error');}
    finally{if(loadTask===pending){loadTask=null;render();}}
  }

  async function run(action,message,fn,errorNode){
    if(busy)return;
    busy=action;
    set(errorNode,message);
    render();
    try{await fn();}
    catch(error){set(errorNode,error.message,'error');}
    finally{busy='';render();}
  }

  form.addEventListener('input',event=>{
    if(['host','port','user'].includes(event.target.name)&&info?.mysql&&form.elements.useStoredPassword.checked){
      const current=input().mysql;
      if(['host','port','user'].some(key=>current[key]!==info.mysql[key]))form.elements.useStoredPassword.checked=false;
    }
    clear();render();
  });
  form.addEventListener('submit',event=>{
    event.preventDefault();
    if(busy||!isOnline())return;
    clear();
    const payload=input();
    run('test','正在连接 MySQL…',async()=>{
      connection=await request('test',payload);
      set(testMessage,'连接成功 · '+(connection.version||'MySQL'),'success');
      set(targetMessage,statusNames[connection.databaseState],connection.databaseState==='occupied'?'error':'');
    },testMessage);
  });
  prepare.addEventListener('click',()=>{
    const payload=input();
    run('prepare','正在准备目标数据库…',async()=>{
      connection=await request('prepare',payload);
      plan=null;
      set(targetMessage,statusNames[connection.databaseState],'success');
    },targetMessage);
  });
  preview.addEventListener('click',()=>{
    const payload=input();
    plan=null;
    run('preview','正在核对待迁移数据…',async()=>{
      if(getPending())throw new Error('请先同步本机操作。');
      plan=await request('preview',payload);
      set(note,'预览已生成，10 分钟内可确认。','success');
    },note);
  });
  sync.addEventListener('click',()=>run('sync','正在同步本机操作…',async()=>{
    await syncDevice();
    if(getPending())throw new Error('本机仍有待同步操作，请先恢复服务器连接。');
    set(loadMessage,'');
    notify('本机操作已同步');
  },loadMessage).then(load));
  migrate.addEventListener('click',async()=>{
    if(!plan||getPending()||busy)return;
    const current=plan;
    const ok=await confirm({title:'确认迁移到 '+labels[current.to],
      text:'将备份源数据，再复制和核对 '+current.counts.ledgers+' 本账本与相关资料。校验通过后，服务会重启，届时请重新登录。',
      confirmLabel:'开始迁移'});
    if(!ok||busy||plan!==current||getPending())return;
    const payload={...input(),planId:current.planId};
    run('switch','正在备份、迁移并校验数据…',async()=>{
      const result=await request('switch',payload);
      set(note,'数据校验通过，正在等待 '+labels[result.backend]+' 服务可用。','success');
      if(!result.restarting){
        plan=null;
        set(note,'数据校验通过。请重启此 ERP 服务以启用 '+labels[result.backend]+'。','success');
        return;
      }
      for(let i=0;i<35;i++){
        await new Promise(resolve=>setTimeout(resolve,1800));
        try{
          const health=await fetch('/api/health',{cache:'no-store',signal:AbortSignal.timeout(2500)}).then(response=>response.json());
          if(health.ok&&!health.migrating&&health.storage===result.backend){location.reload();return;}
        }catch{ /* Service may be restarting. */ }
      }
      plan=null;
      throw new Error('服务未在等待时间内恢复，请核对容器状态。');
    },note);
  });
  return {load};
}

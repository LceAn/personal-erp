import { isValidState, SCHEMA_VERSION, upgradeState, seededState, restoreLog, LOG_KINDS } from './model.js?v=20261220.6';
import { uiIcon } from './icons.js?v=20261220.6';
import { financeDay } from './recurrence.js?v=20261220.6';

const metrics = [['logs','流水'],['accounts','账户'],['possessions','实物资产'],['benefits','权益'],['commitments','周期收支']];
const number = n => (n || 0).toLocaleString('zh-CN');
const when = iso => Number.isFinite(Date.parse(iso)) ? new Date(iso).toLocaleString('zh-CN',{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}) : '时间未知';
const label = id => LOG_KINDS.find(row=>row.id===id)?.title || '其他';
const $ = selector=>document.querySelector(selector);

// Recovery points can be larger than the browser's entire localStorage quota.
async function pointStore(key, mode='get', value) {
  if (!globalThis.indexedDB) throw Error('当前浏览器不支持保存大账本恢复点');
  const db = await new Promise((resolve,reject)=>{
    const request=indexedDB.open('personal-erp.recovery',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('points');
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
  try {
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction('points',mode==='get'?'readonly':'readwrite');
      const store=tx.objectStore('points');
      const request=mode==='put'?store.put(value,key):store[mode](key);
      tx.oncomplete=()=>resolve(request.result);
      tx.onabort=()=>reject(tx.error);
    });
  } finally {db.close();}
}

async function lastPoint(key) {
  const legacy=localStorage.getItem(key);
  if (legacy) return {data:JSON.parse(legacy),action:'导入或重置'};
  return pointStore(key);
}

export async function clearBackupCache(keys,deleted=false) {
  if(deleted)for(const suffix of [':recycle',':last-export'])localStorage.removeItem(keys.state+suffix);
  await pointStore(keys.preImport,'delete').catch(()=>{});
}

export function backupData(raw) {
  if (!isValidState(raw)) throw Error('文件缺少账本数据，请选择导出的 JSON 备份');
  if (Number(raw.schemaVersion)>SCHEMA_VERSION) throw Error('备份来自更新版本，请先更新平台');
  const {exportedAt,chatCaptures,purchaseScreenshots,...ledger}=raw;
  const data=upgradeState(ledger);
  const ids=new Set();
  for(const row of data.logs) {
    if(!row.id||ids.has(row.id)||!Number.isFinite(Date.parse(row.occurredAt))||!row.entries.length||
       row.entries.some(line=>!line||!Number.isFinite(line.monetaryDelta??line.quantityDelta)))
      throw Error('备份有重复或无效的流水，请核对文件');
    ids.add(row.id);
  }
  if(data.logs.length!==raw.logs.length)throw Error('部分流水无法读取，已停止恢复');
  return data;
}

function preview(title,source,current,next) {
  const dialog=$('#vault-preview');
  $('#vault-title').textContent=title;
  const days=next.logs.map(row=>financeDay(row.occurredAt)).sort();
  $('#vault-origin').textContent=source+(days.length?' · '+days[0]+' 至 '+days.at(-1):' · 无流水');
  $('#vault-diff').innerHTML='<div><span>账本内容</span><span>当前</span><span>替换后</span></div>'+metrics.map(([key,name])=>
    '<div><span>'+name+'</span><span>'+number(current[key].length)+'</span><b>'+number(next[key].length)+'</b></div>').join('');
  dialog.returnValue='cancel';
  return new Promise(resolve=>{
    dialog.addEventListener('close',()=>resolve(dialog.returnValue==='replace'),{once:true});
    dialog.showModal();
  });
}

export function createBackupCenter({context,keys,commit,notify,confirm,escapeHTML:esc,nativeAmount,loading,refresh}) {
  let busy=false,owner='',generation=0;
  const binKey=()=>keys().state+':recycle';
  const readBin=()=>{
    const rows=JSON.parse(localStorage.getItem(binKey())||'[]');
    return rows.filter(entry=>entry?.log?.id&&Array.isArray(entry.log.entries)).slice(0,50);
  };
  const rowKey=row=>JSON.stringify([row.log.id,row.deletedAt]);
  const accountName=(state,id)=>state.accounts.find(a=>a.id===id)?.name;
  function price(state,log){
    const line=log.entries[0];
    if(!line)return '—';
    if(line.benefitID)return Math.abs(line.quantityDelta)+' 次';
    const currency=state.accounts.find(a=>a.id===line.accountID)?.currency;
    const sign=log.kind==='expense'||log.kind==='fixedAssetPurchase'?'−':log.kind==='income'||log.kind==='purchaseRefund'?'+':'';
    return sign+nativeAmount(Math.abs(line.monetaryDelta),currency);
  }
  function bin(renderOptions=false){
    const {state,readOnly,queued}=context(),host=$('#recycle-list'),select=$('#vault-kind');
    let entries;
    try {entries=readBin();}catch{host.textContent='本机回收记录无法读取，请保留浏览器数据。';return;}
    $('#vault-count').textContent=entries.length+' / 50';
    if(renderOptions){
      const current=select.value;
      select.replaceChildren(new Option('全部类型',''),...[...new Set(entries.map(e=>e.log.kind))].map(k=>new Option(label(k),k)));
      if([...select.options].some(o=>o.value===current))select.value=current;
    }
    const query=$('#vault-search').value.trim().toLowerCase();
    const rows=entries.filter(({log})=>(!select.value||select.value===log.kind)&&
      [log.title,log.category,log.memo,log.counterparty,...log.entries.map(e=>accountName(state,e.accountID))].join(' ').toLowerCase().includes(query));
    host.innerHTML=rows.length?rows.map(entry=>{
      const {log,deletedAt}=entry;
      const duplicate=state.logs.some(row=>row.id===log.id||log.importKey&&log.importKey===row.importKey);
      const info=[financeDay(log.occurredAt),...new Set(log.entries.map(e=>accountName(state,e.accountID)).filter(Boolean))];
      return `<div class="vault-record"><span class="vault-type">${esc(label(log.kind))}</span><div><h3>${esc(log.title)}</h3><p>${esc(info.join(' · '))}</p></div>
        <strong>${esc(price(state,log))}</strong><small>删除于 <time>${when(deletedAt)}</time></small>
        <button type="button" class="secondary-button" data-restore-recycle="${esc(rowKey(entry))}" ${duplicate||readOnly||queued?'disabled':''}>${duplicate?'已在账本':queued?'待同步':readOnly?'只读':'恢复'}</button></div>`;
    }).join(''):`<div class="vault-empty">${uiIcon('archive')}<h3>${entries.length?'没有匹配的流水':'回收站是空的'}</h3><p>${entries.length?'换个关键词或选择全部类型。':'在此浏览器删除的流水会显示在这里。'}</p></div>`;
  }
  function render(){
    const {state,queued,online,storage,snapshots,readOnly}=context();
    const key=keys().preImport,run=++generation;
    if(owner!==key){owner=key;$('#vault-search').value='';$('#vault-kind').value='';}
    const last=localStorage.getItem(keys().state+':last-export');
    $('#vault-last').textContent=last?'本机上次发起导出 · '+when(last):'本机暂无导出记录';
    $('#data-last-export').textContent=last?when(last):'本机暂无导出记录';
    $('#vault-source').textContent=readOnly?'共享只读':queued?queued+' 条待同步':online?(storage==='mysql'?'MySQL':'服务器 JSON'):'本机副本';
    $('#vault-stats').innerHTML=metrics.map(([key,name])=>'<div><strong>'+number(state[key].length)+'</strong><small>'+name+'</small></div>').join('');
    $('#vault-snapshots').textContent=online?'已有 '+snapshots.length+' 份快照，按历史流水补算缺失的月末净值。':'连接服务器后可回填净值快照。';
    $('#restore-pre-import').hidden=true;
    $('#vault-point').textContent='正在检查本机恢复点…';
    for(const button of document.querySelectorAll('.vault-page :is([data-reset-data],[data-import-backup],[data-restore-pre-import],[data-backfill-snapshots],[data-import-statement])')){
      button.disabled=readOnly||!!queued||(!online&&button.hasAttribute('data-backfill-snapshots'));
      button.title=readOnly?'共享账本只读':queued?'请先上传本机操作':'';
    }
    lastPoint(key).then(point=>{
      if(run!==generation||keys().preImport!==key)return;
      $('#restore-pre-import').hidden=!point;
      $('#vault-point').textContent=point?point.action+'前 · '+when(point.at)+' · '+number(point.data.logs.length)+' 笔流水':'恢复或重置前自动保存一份，退出登录时清除。';
    }).catch(()=>{if(run===generation)$('#vault-point').textContent='恢复点不可用，请检查浏览器存储权限。';});
    bin(true);
  }
  function writable(key){
    const ctx=context();
    if(key!==keys().preImport||ctx.readOnly||ctx.queued)throw Error('请核对当前账户的写入权限，并先上传待同步操作');
    return ctx;
  }
  async function guarded(task){
    if(busy)return;
    busy=true;
    try{await task(keys().preImport);}
    catch(error){notify(error.message,'error');}
    finally{busy=false;loading(false);}
  }
  async function replace(mode,file){
    return guarded(async key=>{
      const {online,state}=writable(key);
      let data,source,action;
      if(mode==='reset'){data=seededState();source='示例账本';action='重置';}
      else if(mode==='point'){
        const point=await lastPoint(key);
        if(!point)throw Error('此浏览器没有可用的恢复点');
        data=backupData(point.data);source=point.action+'前 · '+when(point.at);action='恢复本机快照';
      }else{
        let raw;
        try{raw=JSON.parse((await file.text()).replace(/^\uFEFF/,''));}catch{throw Error('请选择有效的 JSON 备份文件');}
        data=backupData(raw);source=file.name;action='导入备份';
      }
      let revision,current=state;
      if(online){
        const response=await fetch('/api/state',{cache:'no-store'});
        revision=response.headers.get('x-ledger-revision');
        if(!response.ok||!revision)throw Error('未能核对服务器账本版本，请刷新后重试');
        current=await response.json();
      }
      writable(key);
      if(!await preview(action+'预览',source,current,data))return;
      const ctx=writable(key);
      if(ctx.online!==online||(!online&&state!==ctx.state))throw Error('账本或连接已变化，请重新预览');
      loading(true);
      const previous=await lastPoint(key);
      try{await pointStore(key,'put',{action,at:new Date().toISOString(),data:current});}
      catch{throw Error('浏览器无法保存恢复点，已停止替换。请检查本机存储空间');}
      try{
        writable(key);
        if(online){
          const reset=mode==='reset';
          const response=await fetch(reset?'/api/reset':'/api/state',{method:reset?'POST':'PUT',
            headers:{'content-type':'application/json','x-ledger-revision':revision},body:reset?undefined:JSON.stringify(data)});
          if(!response.ok){
            if(previous)await pointStore(key,'put',previous);
            else await pointStore(key,'delete');
            throw Error((await response.json().catch(()=>null))?.error||'服务器未接受替换');
          }
          data=await response.json();
        }
        localStorage.removeItem(key);
        if(keys().preImport!==key)return;
        commit(data);
        notify('账本已更新，原数据已保存到本机恢复点');
      }finally{refresh();}
    });
  }
  async function restore(id){
    return guarded(async key=>{
      const {state}=writable(key),entry=readBin().find(row=>rowKey(row)===id);
      if(!entry)throw Error('回收记录已经变化，请刷新');
      const log=entry.log;
      if(!await confirm({title:'恢复流水',text:financeDay(log.occurredAt)+' · '+log.title+' · '+price(state,log)+'，将按原日期恢复并更新余额。',confirmLabel:'恢复流水'}))return;
      const ctx=writable(key);
      loading(true);
      let next;
      if(ctx.online){
        const response=await fetch('/api/log/restore',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(log)});
        next=await response.json();
        if(!response.ok)throw Error(next?.error||'恢复失败');
      }else next=restoreLog(ctx.state,log);
      if(keys().preImport!==key)return;
      commit(next);
      localStorage.setItem(binKey(),JSON.stringify(readBin().filter(row=>rowKey(row)!==id)));
      refresh();notify('已按原日期和原账户恢复流水');
    });
  }
  $('#vault-search').addEventListener('input',()=>bin());
  $('#vault-kind').addEventListener('change',()=>bin());
  $('#recycle-list').addEventListener('click',event=>{
    const button=event.target.closest('[data-restore-recycle]');
    if(button&&!button.disabled)restore(button.dataset.restoreRecycle);
  });
  $('#import-data').addEventListener('change',event=>{
    const [file]=event.target.files||[];
    event.target.value='';
    if(file)replace('file',file);
  });
  return {render,replace};
}

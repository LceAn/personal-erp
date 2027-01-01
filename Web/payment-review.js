import {tripReviewBoard} from './trip-check.js?v=20270101.12';
import {scheduleBoard} from './schedule-check.js?v=20270101.12';
import {receiptQueue,batchHistory,receiptBatchDetails,receiptBatchRequest,undoReceiptBatchRequest,receiptBatchLimit} from './receipt-queue.js?v=20270101.12';
import {localText as say} from './locale.js?v=20270101.12';
import {nativeAmount,paymentAccountLabel} from './record-options.js?v=20270101.12';
import {currencyCode} from './billing-sources.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const names={
  recurring:['周期收支','Recurring'],membership:['订阅会员','Subscriptions'],
  phonePlan:['共享套餐','Shared plans'],phone:['独立号码','Phone lines'],policy:['保费','Premiums']
};
const reasons={
  exact:['名称、日期、账户和金额一致','Name, date, account and amount match'],
  hold:['曾解除关联，请单独确认','Previously unlinked. Review individually.'],
  ineligible:['请核对档案与付款条件','Check the agreement and account'],
  shared:['同笔流水也符合其他安排','Also fits another agreement'],
  linked:['已有其他关联','Other links found'],
  several:['有多笔候选','Several payments'],
  plans:['可能属于多个计划','Several schedules'],
  members:['可能属于多个档案','Several agreements'],
  name:['名称不同','Name differs'],date:['日期不同','Date differs'],
  amount:['金额不同','Amount differs'],refund:['原单有退款','Refund recorded'],
  account:['付款账户不同','Different account'],currency:['币种不同','Different currency'],
  topup:['可能是余额充值','Possible top-up'],plan:['计划已登记','Scheduled entry']
};
const titleFor=row=>say(...names[row.sourceType]);
const why=r=>say(...(reasons[r.reason]||['请逐笔核对','Review individually']));
const time=at=>{
  const d=new Date(Date.parse(at)+28800000);
  return Number.isFinite(d.getTime())?d.toISOString().slice(0,16).replace('T',' '):'—';
};
const itemLabel=n=>say(n+' 项',n+(n===1?' item':' items'));
const sourceAttrs=r=>r.sourceType==='recurring'?
  `data-receipt-check="${esc(r.sourceID)}" data-receipt-day="${esc(r.day)}"`:
  `data-renewal-check="${esc(r.row.id)}" data-renewal-day="${esc(r.day)}"`;
const nameOf=r=>r.row?.name||say('档案已移除','Record removed');
const estimate=r=>r.amount?nativeAmount(r.amount,r.currency):'—';
const shownAmount=r=>nativeAmount(r.amount-r.refund,r.account.currency);
const stamp=r=>JSON.stringify(receiptBatchRequest([r],''));
const limit=12;
function totals(rows){
  const sums=new Map();
  for(const row of rows){
    const {account,amount}=row.candidates[0],kind=row.kind,code=currencyCode(account.currency);
    const key=kind+code;
    const item=sums.get(key)||{kind,code,value:0};
    item.value+=Math.round(amount*100);sums.set(key,item);
  }
  return [...sums.values()].map(s=>(s.kind==='income'?say('收入 ','In '):say('支出 ','Out '))+nativeAmount(s.value/100,s.code)).join(' · ');
}
function line(row,writable,checked){
  const entry=row.candidates[0],multiple=row.candidates.length>1;
  const check=writable&&row.ready;
  const account=paymentAccountLabel(entry.account);
  const diff=entry.amount!==row.amount||entry.refund||currencyCode(entry.account.currency)!==currencyCode(row.currency);
  const reason=why(row);
  const label=row.ready?say('可批量','Exact'):reason;
  const payment=`<strong translate="no">${esc(entry.log.title)}</strong>
    <small>${esc(entry.actual)} · <span translate="no">${esc(account)}</span></small>`;
  return `<article class="pr-row${row.ready?'':' is-issue'}" data-pr-row="${esc(row.key)}">
    ${check?`<label class="pr-checkbox"><input type="checkbox" data-pr-pick aria-label="${esc(say('选择 ','Select ')+nameOf(row)+' '+row.day)}" ${checked?'checked':''}></label>`:
       `<span class="pr-icon" aria-hidden="true">${uiIcon(row.ready?'wallet':'clock')}</span>`}
    <button type="button" class="pr-source" ${sourceAttrs(row)} aria-haspopup="dialog">
      <strong translate="no">${esc(nameOf(row))}</strong>
      <small>${titleFor(row)} · ${esc(row.day)}</small></button>
    ${multiple?`<button type="button" class="pr-receipt" ${sourceAttrs(row)} aria-haspopup="dialog">
      <strong>${say('比较 '+row.candidates.length+' 笔流水','Compare '+row.candidates.length+' receipts')}</strong>
      <small>${say('约定 ','Expected ')}${esc(estimate(row))}</small></button>`:
      `<button type="button" class="pr-receipt" data-log-id="${esc(entry.log.id)}" aria-haspopup="dialog">${payment}</button>`}
    <div class="pr-value">${multiple?'':`<b>${row.kind==='income'?'+':'−'}${esc(shownAmount(entry))}</b>`}
      ${!multiple&&diff?`<small>${say('约定 ','Expected ')}${esc(estimate(row))}</small>`:''}
      <small class="pr-why" title="${esc(reason)}">${esc(label)}</small></div>
    <button type="button" class="pr-detail" ${sourceAttrs(row)} aria-haspopup="dialog" aria-label="${esc(nameOf(row)+' · '+reason)}">${say('核对','Review')} ${uiIcon('chevron')}</button>
  </article>`;
}
export function createPaymentReview({stateOf,scope,canEdit,online,isReady,requestID,confirmAction,refresh,commit,reload,notify}){
  const root=document.querySelector('#payment-review'),peek=document.querySelector('#payment-inbox');
  const history=document.querySelector('#payment-batch');
  let importID='',owner='',mode='all',range='recent',group='all',size=limit,lastList=null,busy=false;
  let selected=new Map(),shown=[],message='',feedback='',pending=null,details=null,lastID='';
  function clear(){
    if(history.open)history.close();
    root.replaceChildren();peek.replaceChildren();history.replaceChildren();
    owner=importID='';mode=group='all';range='recent';size=limit;lastList=null;selected.clear();shown=[];
    pending=null;details=null;lastID='';message=feedback='';
  }
  function read(){
    if(!isReady()){clear();return null;}
    if(scope()!==owner){clear();owner=scope();}
    return receiptQueue(stateOf());
  }
  function preview(){
    const q=read(),overlap=q?.schedules.length||0,tickets=q?.tickets.length||0,n=(q?.recent.length||0)+overlap+tickets;
    const html=n?`<a href="#notifications?tab=review" class="pr-preview" data-pr-preview>
      ${uiIcon('wallet')}<span><b>${overlap?say('安排与流水','Schedules and payments'):say('流水核对','Match payments')} · ${itemLabel(n)}</b>
      <small>${[tickets?say('旅行票据 ','Tickets ')+tickets:'',overlap?say('月度安排 ','Schedules ')+overlap:'',
        q.recent.length?say('近 90 天','Last 90 days')+' · '+say('可批量 ','Exact ')+q.ready+' · '+say('逐笔确认 ','Review ')+(q.recent.length-q.ready):''].filter(Boolean).join(' · ')}</small></span>${uiIcon('chevron')}</a>`:'';
    if(peek.innerHTML!==html)peek.innerHTML=html;
    return n;
  }
  peek.addEventListener('click',e=>{
    if(e.target.closest('[data-pr-preview]')){resetFilters();render(true);}
  });
  function openImport(batchID){
    if(!read()||busy||pending)return false;
    resetFilters();
    range='batch';importID=batchID;feedback=message=lastID='';
    render(true);
    location.hash='notifications?tab=review';
    return true;
  }
  function resetFilters(){
    importID='';range='recent';mode=group='all';size=limit;selected.clear();
  }
  const selection=()=>shown.filter(r=>selected.has(r.key));
  function toggleAll(){
    const avail=shown.filter(r=>r.ready);
    const all=avail.length>0&&avail.every(r=>selected.has(r.key));
    selected.clear();
    if(!all)for(const r of avail.slice(0,receiptBatchLimit))selected.set(r.key,stamp(r));
    for(const box of root.querySelectorAll('[data-pr-pick]'))box.checked=selected.has(box.closest('[data-pr-row]').dataset.prRow);
    updateSelection();
  }
  function updateSelection(){
    const bar=root.querySelector('.pr-bar');
    if(!bar)return;
    const chosen=selection(),n=chosen.length,ready=shown.filter(r=>r.ready).length;
    const all=bar.querySelector('[data-pr-all]');
    all.checked=ready>0&&n===Math.min(ready,receiptBatchLimit);
    all.indeterminate=!all.checked&&n>0;
    const total=bar.querySelector('[data-pr-total]');
    total.textContent=n?say('已选 ','Selected ')+itemLabel(n)+' · '+totals(chosen):
      say('名称、日期、账户和金额一致，且只有一笔。','One exact name, date, account and amount match.');
    const button=bar.querySelector('[data-pr-confirm]');
    button.disabled=!n||!!pending||busy||!online();
    button.textContent=n?say('关联 '+n+' 项','Match '+n):say('确认关联','Match selected');
  }

  function render(force=false){
    const q=read();if(!q)return;
    const writable=canEdit(),connected=online(),historyRows=batchHistory(stateOf());
    if(!force&&lastList?.queue===q&&lastList.writable===writable&&lastList.connected===connected)return;
    lastList={queue:q,writable,connected};
    const issues=range==='batch'?q.schedules.filter(e=>q.importsByPlan.get(importID)?.has(e.plan.id)):q.schedules;
    const tickets=range==='batch'?q.ticketImports.get(importID)||[]:q.tickets;
    const months=new Set(q.payments.map(row=>row.day.slice(0,7)));
    if(!['recent','all','batch'].includes(range))months.add(range);
    const monthly=range==='batch'?q.byImport.get(importID)||[]:range==='recent'?q.recent:range==='all'?q.payments:q.payments.filter(r=>r.day.startsWith(range));
    const filtered=monthly.filter(r=>group==='all'||group===r.sourceType);
    const ready=filtered.filter(r=>r.ready).length;
    const rows=filtered.filter(r=>mode==='all'||(mode==='ready'?r.ready:!r.ready));
    shown=rows.slice(0,size);
    const visible=new Map(shown.map(r=>[r.key,r]));
    for(const [key,expected] of selected){
      const row=visible.get(key);
      if(!row?.ready||!writable||expected!==stamp(row)){
        selected.delete(key);
        if(!busy&&!pending)message=say('部分流水已经变化，已取消对应勾选。','Some receipts changed and were deselected.');
      }
    }
    const option=(k,v,chosen)=>`<option value="${esc(k)}" ${k===chosen?'selected':''}>${esc(v)}</option>`;
    const flag=(id,title,n)=>`<button type="button" data-pr-mode="${id}" aria-pressed="${id===mode}">${title} <b>${n}</b></button>`;
    const monthOptions=[...months].sort().reverse().map(k=>option(k,k,range)).join('');
    const max=Math.min(receiptBatchLimit,shown.filter(r=>r.ready).length);
    const visibleCount=rows.length>shown.length?say('查看更多','Show more')+' · '+(rows.length-shown.length):'';
    const empty=range==='batch'&&!monthly.length?say('本批已无待核对流水','No outstanding matches in this import'):!q.payments.length?say('暂未发现需要关联的流水','No payments to match yet'):
      !q.recent.length&&range==='recent'?say('近 90 天的流水已核对','No open matches in the last 90 days'):say('这个筛选下没有待核对流水','No matches for this filter');
    const hint=!q.payments.length?say('记账或导入账单后，会自动查找符合周期收支、会员、通信费和保费的流水。','After a posting or import, check recurring entries, subscriptions, phone bills and premiums here.'):
      say('可切换账期或查看全部。','Change the period or view all.');
    const status=message||(!writable?say('当前为只读账本','Read-only ledger'):!connected?say('批量操作需连接账本，恢复连接后可继续。','Reconnect to confirm a batch.'):'');
    root.innerHTML=`<div class="pr-head">
      <h2 id="payment-review-title">${say('流水核对','Match payments')}</h2>
      ${historyRows.length?`<button type="button" class="pr-text" data-pr-history aria-haspopup="dialog">${say('批次记录','Batch history')} ${uiIcon('chevron')}</button>`:''}
    </div>
    ${status?`<div class="pr-feedback" tabindex="-1" role="status" data-pr-status="${esc(feedback)}"><span>${esc(status)}</span>
       ${lastID?`<button type="button" class="pr-text" data-pr-history="${esc(lastID)}" aria-haspopup="dialog">${say('查看结果','View results')}</button>`:''}
       ${pending&&writable?`<button type="button" class="secondary-button" data-pr-retry ${connected?'':'disabled'}>${say('重试原请求','Retry request')}</button>`:''}
       ${feedback==='error'?`<button type="button" class="pr-text" data-pr-reload>${say('刷新核对','Reload')}</button>`:''}
    </div>`:''}
    ${scheduleBoard(issues,range==='batch'?importID:'')}
    ${tripReviewBoard(tickets,range==='batch'?importID:'')}
    ${q.payments.length?`<div class="pr-tools">
      <div class="pr-filters" role="group" aria-label="${say('核对状态','Match status')}">
       ${flag('all',say('全部','All'),filtered.length)}${flag('ready',say('可批量','Exact'),ready)}${flag('issues',say('逐笔核对','Review'),filtered.length-ready)}
      </div>
      <div class="pr-options">
        <select data-pr-range aria-label="${say('约定账期','Billing period')}">
        ${importID?option('batch',say('本批导入','This import'),range):''}${option('recent',say('近 90 天','Last 90 days'),range)}${option('all',say('全部账期','All periods'),range)}${monthOptions}</select>
        <select data-pr-group aria-label="${say('关联类型','Source type')}">
        ${option('all',say('全部类型','All types'),group)}${Object.keys(names).map(k=>option(k,say(...names[k]),group)).join('')}</select>
      </div>
    </div>`:''}
    ${writable&&max?`<div class="pr-bar">
      <label><input type="checkbox" data-pr-all>${say('选择当前 ','Select ')}${itemLabel(max)}</label>
      <small aria-live="polite" data-pr-total></small>
      <button type="button" class="primary-button" data-pr-confirm disabled></button>
    </div>`:''}
    ${(issues.length||tickets.length)&&!q.payments.length?'':shown.length?`<div class="pr-rows">${shown.map(r=>line(r,writable,selected.has(r.key))).join('')}</div>`:
      `<div class="pr-empty"><strong>${empty}</strong><p>${hint}</p>
        ${q.payments.length||q.schedules.length||q.tickets.length?`<button type="button" class="pr-text" data-pr-reset>${say('查看全部账期','View all periods')}</button>`:''}</div>`}
    ${visibleCount?`<button type="button" class="pr-text" data-pr-more>${visibleCount}</button>`:''}`;
    updateSelection();
  }

  function batchDialog(id='',note=''){
    const state=stateOf(),batches=batchHistory(state);
    const batch=batches.find(b=>b.id===id);
    details=batch?receiptBatchDetails(state,batch):null;
    const stateOfBatch=batch=>batch.undoneAt?say('已撤销','Undone'):say('确认关联','Matched');
    const change=say('部分原单或关联有变化。请在对应期次逐笔核对。','Some links or receipts changed. Review each period separately.');
    history.innerHTML=`<div class="dialog-heading">
        <h2 id="payment-batch-title" tabindex="-1">${batch?say('核对结果','Batch results'):say('批次记录','Batch history')}</h2>
        <button type="button" class="close-button" data-pr-close aria-label="${say('关闭','Close')}">×</button></div>
      ${batch?`<div class="pr-head"><button type="button" class="pr-text" data-pr-history>${say('全部批次','All batches')}</button>
         <small>${esc(time(batch.at))} · ${itemLabel(batch.items.length)}</small></div>
        <div class="rc-profile"><h3>${stateOfBatch(batch)}</h3>
          <p>${note|| (batch.undoneAt?esc(time(batch.undoneAt))+' · '+say('原单保留，期次已重新开放。','Receipts retained. Periods reopened.'):
             details.canUndo?say('仅更新关联与账期，未新增任何流水。','Updated links and periods. No new transactions were posted.'):change)}</p>
          ${details.canUndo&&canEdit()&&!pending?`<button type="button" class="secondary-button" data-pr-undo ${online()?'':'disabled'}>${say('撤销这批关联','Undo these links')}</button>`:''}
        </div>
        <div class="pr-results">${details.entries.map(r=>`<div>
          <strong translate="no">${esc(nameOf(r))}</strong>
          <small>${titleFor(r)} · ${esc(r.day)}${!batch.undoneAt&&!r.intact?' · '+say('有变化','Changed'):''}</small>
          ${r.log?`<button type="button" data-log-id="${esc(r.log.id)}" class="pr-text" aria-haspopup="dialog">
            <span translate="no">${esc(r.log.title)}</span> ${uiIcon('chevron')}</button>`:`<small>${say('原单已移除','Receipt removed')}</small>`}
        </div>`).join('')}</div>`:
        `<div class="pr-results">${batches.map(b=>`<button type="button" data-pr-history="${esc(b.id)}">
          <strong>${stateOfBatch(b)} · ${itemLabel(b.items.length)}</strong>
          <small>${esc(time(b.at))}</small>${uiIcon('chevron')}</button>`).join('')}</div>`}`;
    if(!history.open)history.showModal();
    history.querySelector('h2').focus();history.scrollTop=0;
  }

  function present(){
    render(true);
    root.querySelector('.pr-feedback')?.focus();
  }
  async function send(input){
    const origin=owner;
    if(busy||origin!==scope()||!canEdit()||!online())return;
    const undo=input.action==='undo';
    busy=true;lastID='';
    if(history.open)history.close();
    root.setAttribute('aria-busy','true');
    try{
      await commit(input);
      if(origin!==scope())return;
      pending=null;selected.clear();feedback='success';
      lastID=undo?input.batchID:input.id;
      message=undo?say('已撤销整批关联，保留原单。','Links undone. All receipts are retained.'):
        say(`已关联 ${input.items.length} 项，没有新增流水。`,`Matched ${itemLabel(input.items.length)}. No new transactions.`);
      refresh();
    }catch(error){
      if(origin!==scope())return;
      feedback='error';pending=error.retryable?input:null;
      if(!pending)selected.clear();
      message=error.message||say('处理失败，请刷新后重试','Unable to match. Refresh and try again.');
    }finally{
      busy=false;root.removeAttribute('aria-busy');
      if(origin===scope()&&isReady())present();
    }
  }
  async function recover(){
    if(!online())return notify(say('请先恢复连接并同步本机记录','Reconnect and sync local changes first.'),'error');
    const origin=owner;
    try{
      await reload();
      if(origin!==scope())return;
      if(pending){
        const found=(batchHistory(stateOf())).find(b=>b.id===pending.id||b.undoID===pending.id);
        pending=null;lastID=found?.id||'';
        message=found?say('已核实服务器上的处理结果','Verified the server result.'):
          say('未找到这个批次，请按最新流水重新选择。','Batch not found. Select from current receipts.');
      }else message=say('已载入最新流水，请重新核对。','Current receipts loaded. Review again.');
      feedback='';selected.clear();present();
    }catch(err){notify(err.message,'error');}
  }
  async function submit(undo){
    if(busy||pending||!canEdit()||!online()||scope()!==owner)return;
    const picked=selection(),origin=owner;
    if(undo?!details?.canUndo:!picked.length)return;
    const input=undo?undoReceiptBatchRequest(details,requestID()):receiptBatchRequest(picked,requestID());
    const count=undo?details.entries.length:picked.length;
    const title=undo?say('撤销这批关联？','Undo these links?'):
      say('确认关联这 '+count+' 项？','Match '+itemLabel(count)+'?');
    const text=undo?say('将恢复对应期次供复核，暂停这些期次的自动处理。已记的收入和支出全部保留。',
      'Reopen the periods for review and pause automatic handling for them. Keep all transactions.'):
      totals(picked)+' · '+say('沿用已有流水，更新对应期次。不会扣款或新增记录。','Update the periods with existing receipts. No new payments or entries.');
    if(!await confirmAction({title,text,confirmLabel:undo?say('撤销关联','Undo links'):say('确认关联','Match selected')}))return;
    if(origin===scope())await send(input);
  }
  root.addEventListener('change',e=>{
    if(busy||owner!==scope())return;
    const target=e.target;
    if(target.matches('[data-pr-pick]')){
      const key=target.closest('[data-pr-row]').dataset.prRow;
      if(target.checked&&selected.size>=receiptBatchLimit){
        target.checked=false;
        return notify(say('每批最多 50 项','Select up to 50 items.'),'error');
      }
      const row=shown.find(r=>r.key===key);
      if(target.checked&&row?.ready)selected.set(key,stamp(row));else selected.delete(key);
      updateSelection();return;
    }
    if(target.matches('[data-pr-all]'))return toggleAll();
    if(target.matches('[data-pr-range],[data-pr-group]')){
      const field=target.matches('[data-pr-range]')?'[data-pr-range]':'[data-pr-group]';
      if(field==='[data-pr-range]')range=target.value;else group=target.value;
      mode='all';size=limit;selected.clear();render(true);root.querySelector(field)?.focus();
    }
  });
  function click(event){
    const b=event.target.closest('button');
    if(!b||busy||scope()!==owner)return;
    if(b.matches('[data-pr-close]'))return history.close();
    if(b.matches('[data-pr-history]'))return batchDialog(b.dataset.prHistory);
    if(b.matches('[data-pr-undo]'))return submit(true);
    if(b.matches('[data-pr-confirm]'))return submit(false);
    if(b.matches('[data-pr-retry]')&&pending)return send(pending);
    if(b.matches('[data-pr-reload]'))return recover();
    if(b.matches('[data-pr-mode],[data-pr-reset]')){
      if(b.matches('[data-pr-reset]')){resetFilters();range='all';}
      else{mode=b.dataset.prMode;size=limit;selected.clear();}
      if(!pending){feedback=message=lastID='';}
      render(true);root.querySelector('[data-pr-mode][aria-pressed=true]')?.focus();return;
    }
    if(b.matches('[data-pr-more]')){
      const index=shown.length;size+=limit;render(true);
      root.querySelectorAll('.pr-source')[index]?.focus();
    }
  }
  root.addEventListener('click',click);history.addEventListener('click',click);
  history.addEventListener('close',()=>{if(!history.open){history.replaceChildren();details=null;}});
  return {clear,preview,render,openImport,update:()=>{
    if(isReady()&&scope()===owner&&history.open&&!busy)batchDialog(details?.batch.id);
  }};
}

import {tripReceiptBook,ticketRequest,ticketMode} from './trip-receipts.js?v=20270101.12';
import {tripLedgerIndex} from './trip-ledger.js?v=20270101.12';
import {summarizeLogs,formatMoney} from './model.js?v=20270101.12';
import {nativeAmount,paymentAccountLabel} from './record-options.js?v=20270101.12';
import {financeDay} from './recurrence.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';
import {localText as say} from './locale.js?v=20270101.12';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const reasons={
  exact:['班次、方向和票价一致','Service, route and fare match'],
  route:['路线和票价相符，需确认班次','Route and fare match. Verify service.'],
  codes:['账单有多个班次','Several services on the receipt'],
  direction:['请核对出发地和目的地','Verify departure and destination'],
  dates:['请核对出发日期','Verify departure date'],
  price:['付款与票价有差异','Payment differs from fare'],
  refund:['已有退款，按净支出核对','Refund received. Check net cost.'],
  assigned:['请核对原流水归属','Check existing links'],
  paused:['上次已解除，请手动核对','Previously unlinked. Review manually.'],
  multiple:['有多种匹配，请确认归属','Several possible matches']
};
const actions={
  automatic:['已自动关联','Matched automatically'],manual:['手动关联','Linked manually'],
  confirm:['已确认关联','Match confirmed'],unlink:['已解除票据关联','Ticket unlinked'],
  ignore:['已排除','Dismissed'],restore:['已恢复候选','Suggestion restored'],
  postedAtVisit:['记账时归入站点','Stop selected at entry'],tripOnly:['仅归属行程','Trip only'],
  assigned:['已分配站点','Visit updated'],detached:['已移出行程','Removed from trip'],
  removed:['原流水已删除','Payment removed'],restored:['已恢复原关联','Original links restored'],
  restoredPartial:['票据或站点已变更，仅恢复未变的关联','Only unchanged links were restored'],
  converted:['购买类型已变更，已移出行程','Purchase type changed. Removed from trip.'],
  changed:['匹配依据变化，已解除自动关联','Evidence changed. Automatic link removed.'],
  ticketDeleted:['已删票据，保留旅行开销','Ticket removed. Travel cost kept.'],
  reverted:['已撤销导入','Import reversed']
};
const title=({from,to,code})=>[code,from+' → '+to].filter(Boolean).join(' · ');
const dates=t=>t.departAt?.slice(0,10)||'';
const actionLabel=e=>e.action==='mode'?(e.mode==='exact'?say('已开启自动关联','Automatic matching enabled'):say('已暂停自动关联','Automatic matching paused')):
  say(...(actions[e.action]||['关联已更新','Links updated']));
const badge=row=>row?.linked?row.ticket.receiptMatch?.mode==='automatic'?say('已自动关联','Auto-linked'):say('已关联','Matched'):
  row?.candidates.length?say('待核对','To review'):row?.ignored.length?say('已排除','Dismissed'):say('等待付款记录','Waiting for receipt');
const attrs=(tripID,ticketID='',batchID='')=>`data-trip-receipt="${esc(tripID)}" data-tr-ticket="${esc(ticketID)}" data-tr-batch="${esc(batchID)}" aria-haspopup="dialog"`;
const active=trip=>!['archived','cancelled'].includes(trip.status);

export function ticketBanner(state,trip){
  const list=tripReceiptBook(state).byTrip.get(trip.id)||[];
  if(!list.length&&!trip.receiptHistory?.length)return '';
  if(!list.length)return `<div class="tr-banner"><strong>${say('开销归属记录','Expense links')} · ${trip.receiptHistory.length}</strong>
    <button type="button" class="secondary-button" ${attrs(trip.id)}>${say('查看记录','History')} ${uiIcon('chevron')}</button></div>`;
  const pending=list.filter(r=>r.candidates.length),matched=list.filter(r=>r.linked);
  const label=pending.length?say(pending.length+' 张待核对',pending.length+' to review'):say('查看关联','Review links');
  return `<div class="tr-banner"><div><strong>${say('票据核对','Ticket matching')}</strong>
    <small>${active(trip)&&ticketMode(trip)==='exact'?say('自动关联','Automatic'):say('手动确认','Review first')} · ${say('已关联 ','Matched ')}${matched.length} / ${list.length}</small></div>
    <button type="button" class="secondary-button" ${attrs(trip.id,pending[0]?.ticket.id)}>${label} ${uiIcon('chevron')}</button></div>`;
}
export function tripLogReview(state,log){
  const id=log.refundOfID||log.id;
  const rows=tripReceiptBook(state).byLog.get(id)||[];
  return rows.map(({trip,ticket,linked})=>`<button type="button" class="link-button" ${attrs(trip.id,ticket.id)}>
    ${linked?say('查看票据','Ticket'):say('核对车票或机票','Check ticket')} · <span translate="no">${esc(ticket.code||trip.title)}</span>
  </button>`).join('');
}
export function tripReviewBoard(items,batchID=''){
  if(!items.length)return '';
  const row=r=>`<button type="button" class="sl-open" ${attrs(r.trip.id,r.ticket.id,batchID)}>
    <span translate="no">${esc(title(r.ticket))}</span><small translate="no">${esc(r.trip.title)} · ${esc(dates(r.ticket))}</small>
    <strong>${say('核对','Review')} ${uiIcon('chevron')}</strong></button>`;
  return `<section class="sl-board tr-board" aria-label="${say('旅行票据','Travel tickets')}">
    <h3>${say('旅行票据待核对','Travel tickets to review')} · ${items.length}</h3>
    <p>${say('包含出发前购买的车票和机票。关联后，旅行开销随原单和退款更新。','Includes advance purchases. Linked payments and refunds update trip costs.')}</p>
    ${items.slice(0,3).map(row).join('')}
    ${items.length>3?`<details><summary>${say('更多票据','More tickets')} · ${items.length-3}</summary>${items.slice(3).map(row).join('')}</details>`:''}</section>`;
}
const autoRule=()=>say('只处理此行程新登记的票据或新入账的支出。出发前 180 天至当天，班次、方向、人民币票价唯一相符且无退款才自动关联。可随时暂停。',
  'Applies to new tickets and payments for this trip. Requires a unique service, route and CNY fare within 180 days before or on departure, with no refunds. Pause anytime.');
const labelOf=(state,id)=>state.accounts.find(a=>a.id===id);
const logButton=log=>`<button type="button" class="rc-ledger" data-log-id="${esc(log.id)}">
  <strong translate="no">${esc(log.title)}</strong>${uiIcon('chevron')}</button>`;
const at=log=>financeDay(log.occurredAt);
const writable=(trip,canEdit)=>canEdit()&&active(trip);

export function createTripCheck({stateOf,scope,canEdit,online,requestID,commit,confirmAction,notify,refresh,reload}){
  const dialog=document.querySelector('#trip-check');
  let owner='',tripID='',ticketID='',batchID='',busy=false,pending=null,model=null;
  function clear(){
    owner=tripID=ticketID=batchID='';
    pending=model=null;
    if(dialog.open)dialog.close();
    dialog.replaceChildren();
  }
  const visible=()=>owner&&owner===scope()&&dialog.open;
  function open(id,key='',batch=''){
    if(busy)return;
    if(!stateOf().trips?.some(t=>t.id===id))return notify(say('行程已变化，请刷新后核对','Trip changed. Please reload.'),'error');
    owner=scope();tripID=id;ticketID=key;batchID=batch;pending=null;
    render();
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;dialog.querySelector('h2').focus();
  }
  function render(message=''){
    if(owner!==scope())return clear();
    const state=stateOf(),trip=state.trips?.find(t=>t.id===tripID);
    if(!trip)return clear();
    const lookup=tripLedgerIndex(state),all=tripReceiptBook(state).byTrip.get(tripID)||[];
    const list=[...all].sort((a,b)=>dates(a.ticket).localeCompare(dates(b.ticket)));
    const row=list.find(r=>r.ticket.id===ticketID)||list.find(r=>r.candidates.length)||list[0];
    const {ticket,linked,refunds=[],candidates=[],ignored=[]}=row||{};
    ticketID=ticket?.id||'';
    model={state,trip,ticket};
    const edit=writable(trip,canEdit),exact=ticketMode(trip)==='exact';
    const button=(action,text,id='',primary=false)=>edit?`<button type="button" class="${primary?'primary-button':'secondary-button'}"
      data-tr-action="${action}" data-tr-log="${esc(id)}" ${!online()?'disabled':''}>${text}</button>`:'';
    const option=r=>`<option value="${esc(r.ticket.id)}" ${r===row?'selected':''}>${esc(title(r.ticket))} · ${esc(dates(r.ticket))} · ${badge(r)}</option>`;
    const costs=linked?summarizeLogs(state,[linked,...refunds]):null;
    const visit=trip.spendLinks?.find(s=>s.logID===linked?.id)?.visitID;
    const stop=id=>trip.routeStops?.find(s=>s.visitID===id);
    const accountName=log=>{
      const a=labelOf(state,log.entries[0]?.accountID);
      return esc(a?paymentAccountLabel(a):'—');
    };
    const renderItem=(item,dismissed)=>{
      const {log,reason,net,refunded,visitID,paid}=item;
      const sameBatch=batchID&&[log.statementBatch,log.statementReceipt?.batchID].includes(batchID);
      const station=stop(visitID);
      return `<article class="rc-candidate" data-tr-reason="${reason}">
        <div class="tr-line"><time>${esc(paid)} · ${accountName(log)}</time><b>${formatMoney(net)}</b></div>
        ${logButton(log)}
        <small>${sameBatch?say('本批导入 · ','This import · '):''}${say(...reasons[reason])}${refunded?say(' · 已退 ',' · Refunded ')+formatMoney(refunded):''}</small>
        ${!dismissed&&edit&&station&&!log.tripID?`<label class="tr-station"><input type="checkbox" data-tr-visit="${esc(visitID)}" ${reason==='exact'?'checked':''}>
          <span>${say('同时分配到','Also assign to')} <b translate="no">${esc(station.name)}</b> · ${esc(station.day)}</span></label>`:''}
        ${edit?`<div class="rc-buttons">${dismissed?button('restore',say('重新核对','Restore suggestion'),log.id):
          button('ignore',say('排除','Dismiss'),log.id)+button('confirm',say('确认关联','Match payment'),log.id,true)}</div>`:''}</article>`;
    };
    const result=linked?`<article class="rc-candidate tr-paid">
      <div class="tr-line"><time>${esc(at(linked))} · ${accountName(linked)}</time><b>${formatMoney(costs.expense)}</b></div>
      ${logButton(linked)}
      ${stop(visit)?`<small>${say('归属站点','Visit')} · <span translate="no">${esc(stop(visit).name)}</span> · ${esc(stop(visit).day||'—')}</small>`:''}
      ${refunds.map(l=>`<div class="tr-line"><button type="button" class="link-button" data-log-id="${esc(l.id)}">${esc(at(l))} · ${say('退款','Refund')}</button>
        <small>−${formatMoney(summarizeLogs(state,[l]).refunded)}</small></div>`).join('')}
      ${edit?`<div class="rc-buttons">${button('unlink',say('解除关联','Unlink'),linked.id)}</div>`:''}</article>`:'';
    const history=trip.receiptHistory||[];
    const record=e=>{
      const log=lookup.purchases.get(e.logID);
      const code=[list.find(r=>r.ticket.id===e.ticketID)?.ticket.code,e.visitID&&trip.routeStops?.find(v=>v.visitID===e.visitID)?.name].filter(Boolean).join(' · ');
      return `<div><b>${esc(actionLabel(e))}</b><time>${esc(financeDay(e.at))}</time>${code?`<small translate="no">${esc(code)}</small>`:''}
        ${log?logButton(log):''}</div>`;
    };
    dialog.innerHTML=`<div class="dialog-heading"><h2 id="trip-check-title" tabindex="-1">${list.length?say('票据核对','Ticket matching'):say('开销归属记录','Expense links')}</h2>
       <button type="button" class="close-button" data-tr-close aria-label="${say('关闭','Close')}">×</button></div>
       <p tabindex="-1" role="status" ${message?'':'hidden'}>${esc(message)}</p>
       <div class="rc-buttons" data-tr-errors hidden>
         <button type="button" class="link-button" data-tr-reload>${say('刷新核对','Reload')}</button>
         <button type="button" class="secondary-button" data-tr-retry hidden>${say('重试原请求','Retry request')}</button>
       </div>
       <section class="rc-profile">
         <div class="tr-line"><small translate="no">${esc(trip.title)}</small>${ticket?`<span class="rc-badge">${badge(row)}</span>`:''}</div>
         ${list.length>1?`<label class="rn-period">${say('切换票据','Choose ticket')}<select data-tr-choose>${list.map(option).join('')}</select></label>`:''}
         ${ticket?`<strong translate="no">${esc(title(ticket))}</strong>
           <div class="tr-line"><time>${esc(ticket.departAt?.replace('T',' ')||'—')}</time>
             <small>${say('票价','Fare')} ${ticket.price?nativeAmount(ticket.price,'CNY'):'—'}</small></div>`:''}
       </section>
       ${ticket?`<section class="rc-occurrence">
         <h3>${linked?say('实际开销','Net cost'):say('可能的付款','Possible payments')}${candidates.length?' · '+candidates.length:''}</h3>
         ${result||candidates.map(c=>renderItem(c,false)).join('')||`<p>${say('没有合适的付款。可在编辑票据时手动选择原单。','No matching payment. Edit the ticket to select a receipt.')}</p>`}
         ${ignored.length?`<details><summary>${say('已排除','Dismissed')} · ${ignored.length}</summary>${ignored.map(c=>renderItem(c,true)).join('')}</details>`:''}
       </section>`:''}
       ${active(trip)&&list.length?`<section class="rc-rule"><div class="rc-split"><h3>${say('本次行程自动关联','Auto-match this trip')}</h3>
         ${edit?`<button type="button" role="switch" aria-label="${say('自动关联票据','Auto-match tickets')}" aria-checked="${exact}" data-tr-action="mode" ${online()?'':'disabled'}><i></i></button>`:
           `<small>${exact?say('已开启','On'):say('已关闭','Off')}</small>`}</div><p>${autoRule()}</p></section>`:''}
       ${history.length?`<details class="rc-history" ${list.length?'':'open'}><summary>${say('本次行程的核对记录','Matching history')} · ${history.length}</summary>${history.map(record).join('')}</details>`:''}
       ${!canEdit()?`<small>${say('当前为只读账本','Read-only ledger')}</small>`:!online()?`<small>${say('请先恢复连接并同步本机记录','Reconnect and sync local changes first.')}</small>`:''}`;
  }
  async function send(input){
    if(busy||!visible()||!canEdit()||!online())return;
    const previous=owner;
    busy=true;dialog.setAttribute('aria-busy','true');
    try{
      await commit(input);
      if(previous!==scope())return;
      pending=null;refresh();
      if(!visible())return;
      render(input.action==='confirm'?say('已更新旅行开销，没有新增流水。','Trip updated. No new transaction.'):actionLabel(input));
      dialog.scrollTop=0;dialog.querySelector('[role=status]').focus();
    }catch(err){
      if(!visible()||previous!==scope())return;
      pending=err.retryable?input:null;
      const status=dialog.querySelector('[role=status]');
      status.textContent=err.message;status.hidden=false;status.focus();
      dialog.querySelector('[data-tr-errors]').hidden=false;
      dialog.querySelector('[data-tr-retry]').hidden=!pending;
      for(const el of dialog.querySelectorAll('[data-tr-action],select,input'))el.disabled=true;
    }finally{busy=false;dialog.removeAttribute('aria-busy');}
  }
  async function choose(b){
    if(!visible()||!canEdit()||busy||pending||!model||!online())return;
    const current=model,{state,trip,ticket}=current,action=b.dataset.trAction;
    const logID=b.dataset.trLog,mode=ticketMode(trip)==='exact'?'review':'exact';
    const visitID=action==='confirm'&&b.closest('article')?.querySelector('[data-tr-visit]:checked')?.dataset.trVisit||'';
    const input=ticketRequest(state,trip,action,requestID(),{mode,ticketID:ticket?.id,logID,visitID});
    if(action==='mode'&&mode==='exact'&&!await confirmAction({title:say('自动关联后续车票和机票？','Auto-match future tickets?'),
      text:autoRule(),confirmLabel:say('开启','Enable')}))return;
    if(action==='unlink'){
      const kept=!ticket.receiptMatch?.ownsTrip;
      if(!await confirmAction({title:say('解除票据关联？','Unlink ticket?'),confirmLabel:say('解除关联','Unlink'),
        text:kept?say('保留原单和已有的旅行开销。此票据改为手动核对。','Keep the payment and its existing trip. Review this ticket manually.'):
          say('从本次旅行移除这笔开销，保留原流水。此票据改为手动核对。','Remove this trip cost and keep the payment. Review this ticket manually.')}))return;
    }
    if(current===model)await send(input);
  }
  dialog.addEventListener('change',e=>{
    if(!e.target.matches('[data-tr-choose]')||busy||!visible())return;
    ticketID=e.target.value;render();dialog.querySelector('[data-tr-choose]')?.focus();
  });
  dialog.addEventListener('click',async e=>{
    const b=e.target.closest('button');
    if(!b||!visible()||busy)return;
    if(b.matches('[data-tr-close]'))return dialog.close();
    if(b.matches('[data-tr-retry]')&&pending)return send(pending);
    if(b.matches('[data-tr-reload]')){
      const before=owner,id=tripID,key=ticketID,batch=batchID;
      dialog.close();
      try{
        await reload();
        if(before===scope())open(id,key,batch);
      }catch(err){notify(err.message,'error');}
      return;
    }
    if(b.dataset.trAction)await choose(b);
  });
  dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
  dialog.addEventListener('close',()=>{if(!dialog.open)clear();});
  function update(){
    if(busy||!dialog.open)return;
    if(!visible())return clear();
    if(stateOf()!==model?.state&&!pending)render();
  }
  return {open,clear,update};
}

import {scheduleIndex} from './schedule-index.js?v=20270101.12';
import {scheduleMatches,scheduleRequest} from './schedule-links.js?v=20270101.12';
import {receiptBatchLimit} from './receipt-queue.js?v=20270101.12';
import {billingKey,isPhoneBill,isPolicyBill} from './billing-sources.js?v=20270101.12';
import {renewalBook,renewalWindow} from './renewal-match.js?v=20270101.12';
import {nativeAmount,paymentAccountLabel} from './record-options.js?v=20270101.12';
import {financeDay} from './recurrence.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';
import {localText as say} from './locale.js?v=20270101.12';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const type=row=>isPolicyBill(row)?say('保费','Premium'):row?.sourceType==='phonePlan'?say('共享套餐','Shared plan'):
  isPhoneBill(row)?say('独立号码','Phone line'):say('订阅会员','Subscription');
const statuses={
  pending:['核对重复安排','Check overlap'],managed:['统一管理','Managed together'],
  separate:['分别管理','Separate charges'],missing:['档案待核对','Check billing record']
};
export const scheduleStatus=pair=>say(...statuses[pair.status]);
const actions={
  merge:['按档案统一管理','Use billing record'],separate:['确实是两笔','Keep both'],
  release:['解除统一管理','Unlink schedule'],recheck:['重新核对安排','Review again']
};
export const scheduleActionText=id=>actions[id]?say(...actions[id]):'';
const descriptions={
  merge:['今后按右侧档案的缴费日期和金额处理。暂停原固定支出和它的自动入账，保留全部历史。','Use the billing record for dates and charges. Pause the old recurring expense and its auto-posting. Keep all history.'],
  separate:['保留两份计划和两项预计支出。暂停原计划自动入账，同一笔流水只能用于其中一项。','Keep two schedules and forecasts. Pause automatic posting. Each receipt can settle only one charge.'],
  release:['保留已核对的流水。原计划仍暂停，可在周期收支中重新编辑启用。','Keep matched transactions. The old plan stays paused until you edit and enable it again.'],
  recheck:['再次按可能重复的安排核对。原计划不会自动入账。','Review this possible overlap again. Automatic posting stays paused.']
};
const count=n=>say(n+' 项',n+(n===1?' item':' items'));
const attrs=pair=>`data-schedule-check="${esc(pair.plan.id)}" data-schedule-source="${esc(billingKey(pair.ref))}" aria-haspopup="dialog"`;
export function scheduleButton(pair,label=scheduleStatus(pair),style='link-button'){
  return `<button type="button" class="${style}" ${attrs(pair)}>${esc(label)}</button>`;
}

export function scheduleBanner(pairs,fromBill=false){
  if(!pairs?.length)return '';
  return pairs.map(p=>`<div class="sl-banner" data-sl-state="${p.status}">
    <span>${uiIcon('repeat')} ${fromBill?say('周期收支','Recurring'):type(p.bill)}
      <b translate="no">${esc(fromBill?p.plan.name:p.bill?.name||'—')}</b></span>
    ${scheduleButton(p)}
  </div>`).join('');
}
export function scheduleBoard(issues,importID){
  if(!issues.length)return '';
  const row=({plan,pairs})=>`<button type="button" class="sl-open" ${attrs(pairs[0])} data-sl-import="${esc(importID)}">
      <span translate="no">${esc(plan.name)}</span>
      <small>${pairs[0].status==='missing'?say('原档案已变更','Billing record unavailable'):
        pairs.length>1?count(pairs.length):say('固定支出与','Recurring and ')+type(pairs[0].bill)}</small>
      <strong>${say('核对','Review')} ${uiIcon('chevron')}</strong>
    </button>`;
  return `<section class="sl-board" aria-label="${say('月度安排','Monthly schedules')}">
    <h3>${say('月度安排待核对','Check monthly schedules')} · ${count(issues.length)}</h3>
    <p>${say('重叠期次已暂停自动入账。请核对是否为同一笔费用。','Automatic posting is on hold for overlapping periods. Check whether these are the same charge.')}</p>
    ${issues.slice(0,3).map(row).join('')}
    ${issues.length>3?`<details><summary>${say('查看更多','Show more')} · ${issues.length-3}</summary>${issues.slice(3).map(row).join('')}</details>`:''}
  </section>`;
}

export function createScheduleCheck({stateOf,scope,canEdit,online,requestID,commit,confirmAction,notify,refresh,reload,openBill}){
  const dialog=document.querySelector('#schedule-check');
  let owner='',planID='',billID='',importID='',busy=false,pending=null,model=null;
  function clear(){
    owner=planID=billID=importID='';pending=model=null;
    if(dialog.open)dialog.close();
    dialog.replaceChildren();
  }
  const visible=()=>owner&&owner===scope()&&dialog.open;
  function open(id,sourceID,importKey){
    if(busy)return;
    const state=stateOf(),choices=scheduleIndex(state).byPlan.get(id);
    if(!choices?.length)return notify(say('这项安排已变化，请刷新后核对','This schedule changed. Reload to check it.'),'error');
    planID=id;billID=sourceID;importID=importKey||'';owner=scope();pending=null;
    render();
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;dialog.querySelector('h2').focus();
  }
  function render(message=''){
    if(scope()!==owner)return clear();
    const state=stateOf(),index=scheduleIndex(state),choices=index.byPlan.get(planID)||[];
    const pair=choices.find(p=>billingKey(p.ref)===billID)||choices[0];
    if(!pair&&!message)return clear();
    const bill=pair?.bill,plan=pair?.plan||state.commitments.find(p=>p.id===planID);
    billID=pair?billingKey(pair.ref):'';
    const account=state.accounts.find(a=>a.id===plan?.cashAccountID);
    const payer=state.accounts.find(a=>a.id===bill?.paymentAccountID);
    const paid=renewalBook(state).get(bill?.id);
    const window=paid&&renewalWindow(paid);
    const held=pair?.status==='pending',managed=pair?.status==='managed'||pair?.status==='missing';
    const blocked=held&&index.owners.has(billID);
    const matches=held&&!blocked?scheduleMatches(state,pair).filter(r=>!importID||r.candidates[0].log.statementBatch===importID).slice(0,receiptBatchLimit):[];
    model={state,pair,matches};
    const label=(row,amount,acct,status)=>`<div>
        <small>${row}</small><b>${esc(amount!=null?nativeAmount(amount,acct?.currency):'—')}</b>
        <span translate="no">${esc(acct?paymentAccountLabel(acct):'—')}</span><small>${esc(status)}</small></div>`;
    const due=say('每月 '+(plan?.dueDay||1)+' 日','Monthly on day '+(plan?.dueDay||1));
    const date=bill?.status==='active'&&window?.first?say('下次 ','Next ')+window.first:
      bill?.status==='paused'?say('已暂停','Paused'):say('无待缴期次','No charge scheduled');
    const item=e=>`<div class="sl-payment"><time>${esc(e.day)}</time>
       <button type="button" class="rc-ledger" data-log-id="${esc(e.log.id)}"><strong translate="no">${esc(e.log.title)}</strong>${uiIcon('chevron')}</button>
       <b>${esc(nativeAmount(e.amount,e.account?.currency))}</b></div>`;
    const linked=paid?.payments[0];
    const button=(action,primary)=>`<button type="button" class="${primary?'primary-button':'secondary-button'}"
       data-sl-action="${action}" ${!online()?'disabled':''}>${scheduleActionText(action)}</button>`;
    const history=plan?.receiptHistory?.filter(e=>e.bill&&actions[e.action])||[];
    const explanation=blocked?say('该档案已管理一份周期计划，请先检查原关联。','Another plan uses this record. Check its link first.'):
      held?say('名称、扣费日、账户、币种和金额相同。预测暂计一笔，已暂停重叠期次的自动入账。','Name, billing day, account, currency and price match. One charge is forecast. Automatic posting is on hold.'):
      managed?bill&&!bill.alias&&!bill.conflict?say('按缴费档案更新。原固定支出已暂停，历史流水仍可查看。','The billing record controls this schedule. Earlier transactions remain available.'):
      say('原档案已移除或改为其他方式计费。原计划仍暂停，可解除关联后重新安排。','The original record changed or was removed. Unlink it to edit the paused plan.'):
      pair?say('两项独立核对，每项需要各自的原单。','Each charge needs its own transaction.'):say('原计划已暂停，可在周期收支中编辑。','Edit the paused plan in Recurring.');
    dialog.innerHTML=`<div class="dialog-heading"><h2 id="schedule-title" tabindex="-1">${say('核对月度安排','Check monthly schedules')}</h2>
      <button type="button" class="close-button" data-sl-close aria-label="${say('关闭','Close')}">×</button></div>
      <div class="rc-status" role="status" tabindex="-1" ${!message?'hidden':''}>${esc(message)}</div>
      <div class="sl-results" hidden><button type="button" class="link-button" data-sl-reload>${say('刷新后核对','Reload and review')}</button>
        <button type="button" class="secondary-button" data-sl-retry hidden>${say('重试原请求','Retry request')}</button></div>
      <div class="sl-summary"><div class="rc-split"><h3 translate="no">${esc(plan?.name||'—')}</h3>
      <small>${pair?scheduleStatus(pair):say('已解除','Unlinked')}</small></div>
      <p>${explanation}</p></div>
      ${choices.length>1?`<label class="rn-period">${say('选择缴费档案','Billing record')}<select data-sl-choose>
       ${choices.map((p,i)=>`<option value="${i}" ${p===pair?'selected':''}>${type(p.bill)} · ${esc(p.bill?.provider||p.bill?.name)} · ${esc(p.bill?.nextBillingDate||'')} (${i+1})</option>`).join('')}</select></label>`:''}
      ${pair?`<div class="sl-compare">${label(say('原固定支出','Recurring expense'),plan.amount,account,due)}
        ${label(bill?type(bill):say('档案已移除','Record removed'),bill?.price,payer,date)}</div>`:''}
      ${bill&&plan.name!==bill.name?`<p translate="no">${esc(bill.name)}</p>`:''}
      ${matches.length?`<div class="sl-list">
         ${canEdit()?`<label><input type="checkbox" data-sl-receipts checked>${say('同时核对以下 ','Also match ')+count(matches.length)}</label>`:
          `<h3>${say('完全相符的原单','Exact matches')}</h3>`}
         ${matches.map(m=>item({...m.candidates[0],day:m.day})).join('')}</div>`:''}
      ${linked?`<div class="sl-list"><h3>${say('最近关联的原单','Last linked receipt')}</h3>${item(linked)}</div>`:''}
      ${paid&&!held?`<button type="button" class="link-button" data-sl-bill>${say('核对缴费档案','Review billing record')} ${uiIcon('chevron')}</button>`:''}
      ${history.length?`<details class="rc-history"><summary>${say('处理记录','Decision history')} · ${history.length}</summary>
       ${history.map(e=>`<div><strong>${scheduleActionText(e.action)}${e.receipts?.length?' · '+count(e.receipts.length):''}</strong>
       <time>${esc(financeDay(e.at))}</time></div>`).join('')}</details>`:''}
      ${pair&&canEdit()?`<div class="rc-buttons">
        ${held?button('separate',false)+(blocked?'':button('merge',true)):button(managed?'release':'recheck',false)}
      </div>`:''}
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
      render(input.items?.length?say('已统一管理并核对 '+count(input.items.length)+'，保留原单。','Managed together. Matched '+count(input.items.length)+'. Originals retained.'):
        say('安排已更新，没有新增流水。','Schedule updated. No new transactions.'));
      dialog.scrollTop=0;dialog.querySelector('[role=status]')?.focus();
    }catch(err){
      if(!visible()||previous!==scope())return;
      pending=err.retryable?input:null;
      const status=dialog.querySelector('[role=status]');
      status.textContent=err.message;status.hidden=false;status.focus();
      dialog.querySelector('.sl-results').hidden=false;
      dialog.querySelector('[data-sl-retry]').hidden=!pending;
      for(const el of dialog.querySelectorAll('[data-sl-action],select,input'))el.disabled=true;
    }finally{busy=false;dialog.removeAttribute('aria-busy');}
  }
  async function choose(action){
    if(!visible()||!canEdit()||busy||!model?.pair||!online())return;
    const current=model;
    const rows=action==='merge'&&dialog.querySelector('[data-sl-receipts]')?.checked?model.matches:[];
    const input=scheduleRequest(model.state,model.pair,action,requestID(),rows);
    const extra=rows.length?say(' 同时关联已列出的 '+count(rows.length)+'原单。',' Match '+count(rows.length)+' shown above.'):'';
    const ok=await confirmAction({title:scheduleActionText(action)+say('？','?'),text:say(...descriptions[action])+extra,confirmLabel:say('确认','Confirm')});
    if(ok&&current===model)await send(input);
  }
  dialog.addEventListener('change',e=>{
    if(!e.target.matches('[data-sl-choose]')||busy||!visible())return;
    const p=scheduleIndex(model.state).byPlan.get(planID)?.[e.target.value];
    if(p){billID=billingKey(p.ref);render();dialog.querySelector('[data-sl-choose]')?.focus();}
  });
  dialog.addEventListener('click',async event=>{
    const b=event.target.closest('button');
    if(!b||busy||!visible())return;
    if(b.matches('[data-sl-close]'))return dialog.close();
    if(b.matches('[data-sl-retry]')&&pending)return send(pending);
    if(b.matches('[data-sl-bill]')){
      dialog.close();
      if(!document.querySelector('#renewal-check[open]'))openBill(billID);
      return;
    }
    if(b.matches('[data-sl-reload]')){
      const before=owner,id=planID,bill=billID,batch=importID;
      dialog.close();
      try{
        await reload();
        if(before===scope()&&scheduleIndex(stateOf()).byPlan.has(id))open(id,bill,batch);
      }catch(err){notify(err.message,'error');}
      return;
    }
    if(b.dataset.slAction)await choose(b.dataset.slAction);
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

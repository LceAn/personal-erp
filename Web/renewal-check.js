import {scheduleBanner} from './schedule-check.js?v=20270101.12';
import {scheduleIndex,duplicateBill} from './schedule-index.js?v=20270101.12';
import {billingKey,billingRef,billingAccount,isPhoneBill,isPolicyBill,isArchiveBill,pendingKey,currencyCode} from './billing-sources.js?v=20270101.12';
import {financeDay,addFinanceDays} from './recurrence.js?v=20270101.12';
import {matchMode} from './recurring-match.js?v=20270101.12';
import {memberSnapshot,renewalBook,renewalWindow,renewalPeriod} from './renewal-match.js?v=20270101.12';
import {nativeAmount,paymentAccountLabel} from './record-options.js?v=20270101.12';
import {logSnapshot} from './ledger-activity.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';
import {localText as say} from './locale.js?v=20270101.12';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const target=(row,token)=>({...billingRef(row),...(isArchiveBill(row)?{expectedBilling:token}:{expectedMember:token})});
const amount=(value,a)=>esc(nativeAmount(value,a?.currency));
const currency=row=>isPhoneBill(row)?row.billingCurrency:'CNY';
const sameUnit=(row,a)=>currencyCode(a?.currency)===currencyCode(currency(row));
const policyReason={
  members:['可能对应多份保单','Several policies fit'],
  amount:['实付与约定保费不同','Price differs from premium'],
  name:['核对保单与付款方','Check the policy and payer']
};
const phoneReason={
  members:['可能对应多个缴费项目','Several bills fit this payment'],
  topup:['可能为话费充值。请先核实是否抵扣本期费用。','This may be a top-up. Verify it paid this bill before matching.'],
  amount:['实付与通信费不同','Price differs from plan'],
  name:['核对号码与套餐归属','Check the line and plan']
};
const reasonLabels={
  exact:['名称、账户、日期和金额一致','Name, account, date and price match'],
  plan:['周期计划已登记，需核对真实扣款','Scheduled entry. Verify the actual debit.'],
  members:['可能对应多个订阅','Several subscriptions fit'],
  several:['本期有多笔候选','Several payments fit'],
  refund:['原单发生退款','Refund recorded'],
  currency:['请核对原币金额','Check the original currency'],
  name:['流水名称与订阅有差异','Different merchant or title'],
  amount:['实付与订阅价格不同','Different price'],
  account:['请核对付款账户','Verify payment account'],
  date:['实际付款日与计划不同','Payment date differs']
};
const actions={
  attached:['已关联账单来源','Statement matched'],detach:['已解除账单来源','Statement detached'],
  reverted:['已撤销本批关联','Import undone'],automatic:['自动关联','Auto-matched'],
  confirm:['已关联原单','Receipt matched'],ignore:['已排除','Excluded'],restore:['取消排除','Included again'],
  unlink:['已解除关联','Unlinked'],removed:['原单已删除','Payment removed'],changed:['原单已修改','Payment changed'],
  restored:['已恢复关联','Receipt restored'],record:['已登记扣款','Payment posted'],
  refund:['发生退款','Refund recorded'],refundRemoved:['退款已撤销','Refund removed'],
  skip:['本期已跳过','Skipped'],undoSkip:['重新核对本期','Period reopened']
};
function resultText(event){
  if(event.batchID)return event.action==='unlink'?say('批量撤销','Batch undone'):say('批量关联','Matched in batch');
  if(event.action==='mode')return event.mode==='exact'?say('已开启自动关联','Automatic matching on'):say('已暂停自动关联','Automatic matching paused');
  return say(...(actions[event.action]||['已更新','Updated']));
}
export function renewalButton(id,day,label,style='link-button'){
  return `<button class="${style}" type="button" data-renewal-check="${esc(id)}" data-renewal-day="${esc(day)}">${label}</button>`;
}
export function paymentLinks(state,log){
  const original=log.refundOfID?state.logs.find(r=>r.id===log.refundOfID):log;
  if(!original)return '';
  const linked=original.renewalReceipt;
  if(linked)return renewalButton(billingKey(linked),linked.day,isPolicyBill(linked)?say('保费缴纳','Insurance premium'):isPhoneBill(linked)?say('通信缴费','Phone bill'):say('订阅扣费','Subscription payment'));
  const links=[];
  for(const item of renewalBook(state).values())for(const [day,entries] of item.reviews){
    if(entries.some(e=>e.log===original))links.push(renewalButton(item.row.id,day,(isPolicyBill(item.row)?say('核对保费','Check premium'):isPhoneBill(item.row)?say('核对缴费','Review bill'):say('核对订阅','Check subscription'))+' · '+esc(item.row.name)));
  }
  return links.join('');
}
function postForm(row,accounts,day,today){
  const payers=accounts.filter(billingAccount);
  if(!payers.length)return `<p>${say('请先设置可用的付款账户。','Set up an active payment account first.')}</p>`;
  const selected=payers.find(a=>a.id===row.paymentAccountID);
  const from=addFinanceDays(day,-3),to=addFinanceDays(day,3);
  const value=selected&&sameUnit(row,selected)&&row.price>0?esc(row.price):'';
  return `<details class="rn-payment"><summary>${say('补记已扣款','Record a paid charge')}</summary>
    <form data-rn-form>
      <label>${say('付款账户','Paid from')}<select required name="payer">
        <option value="">${say('选择实际付款账户','Choose the actual account')}</option>
        ${payers.map(a=>`<option value="${esc(a.id)}" ${selected===a?'selected':''}>${esc(paymentAccountLabel(a))}</option>`).join('')}
      </select></label>
      <div><label><span data-rn-currency>${say('实付金额','Amount paid')} · ${esc(selected?.currency||'CNY')}</span>
        <input name="amount" inputmode="decimal" min="0.01" max="1000000000" type="number" step=".01" value="${value}" required></label>
      <label>${say('付款日','Paid on')}<input name="date" type="date" min="${from}" max="${to<today?to:today}" value="${day<=today?day:today}" required></label></div>
      <small>${say('核对账户流水后再登记。只记一笔支出，不会发起支付。','Check the account first. This adds one expense and never initiates a payment.')}</small>
      <button class="primary-button" type="submit">${say('确认已扣款并记账','Confirm and record')}</button>
    </form></details>`;
}

export function createRenewalCheck({stateOf,scope,canEdit,commit,post,refresh,notify,showLog,edit,confirmAction,requestID,online,reload}){
  const dialog=document.querySelector('#renewal-check'),actionsByControl=new WeakMap();
  let owner='',memberID='',day='',busy=false,snapshot;
  function clear(){
    if(dialog.open)dialog.close();
    dialog.replaceChildren();owner=memberID=day='';snapshot=null;
  }
  function open(id,value){
    const item=renewalBook(stateOf()).get(id);
    if(!item)return notify(say('缴费档案已变化，请重新核对','Billing details changed. Please reload.'),'error');
    const window=renewalWindow(item);
    memberID=id;owner=scope();
    day=value||window?.focus||item.payments[0]?.day||'';
    render();
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
  }
  function render(message=''){
    const state=stateOf(),item=renewalBook(state).get(memberID);
    if(!item||scope()!==owner)return clear();
    const {row,account,payments}=item,auto=matchMode(row)==='exact',active=row.status==='active';
    const pairs=scheduleIndex(state).byBill.get(row.id);
    const conflict=pairs&&duplicateBill(state,row,day);
    const phone=isPhoneBill(row),policy=isPolicyBill(row),once=row.billingCycle==='once',writable=canEdit()&&!conflict,today=financeDay(),window=renewalWindow(item,today);
    const period=renewalPeriod(item,day);
    const paid=item.settled.get(day);
    const candidates=period?.candidates||[],skipped=period?.skipped;
    const available=active&&period&&!paid&&!candidates.length&&!skipped;
    const pending=window?.reviewDays||[];
    const choices=new Set([day,...pending,window?.first,window?.next,...payments.map(p=>p.day),...item.skipped].filter(Boolean));
    const history=row.receiptHistory||[];
    const byID=new Map(state.logs.map(l=>[l.id,l]));
    const expectedMember=memberSnapshot(row);
    snapshot={row,account,expectedMember,day};
    const receipt=log=>`<button type="button" class="rc-ledger" data-rn-log="${esc(log.id)}"><strong translate="no">${esc(log.title)}</strong>${uiIcon('chevron')}</button>`;
    const btn=(action,label,id='',primary=false,on=day)=>`<button type="button" class="${primary?'primary-button':'secondary-button'}" data-rn="${action}" data-rn-id="${esc(id)}" data-rn-day="${esc(on)}">${label}</button>`;
    function debit(entry,matched){
      const {log,amount:value,actual,account:payer,refund,net,reason,linked}=entry;
      const source=log.statementReceipt;
      const qualifier=matched?resultText({action:entry.mode}):say(...(policy&&policyReason[reason]||phone&&phoneReason[reason]||reasonLabels[reason]));
      const delta=sameUnit(row,payer)&&row.price>0?Math.round((value-row.price)*100)/100:0;
      const difference=delta>0?say('高于计划','Above plan'):say('低于计划','Below plan');
      const removable=source&&(matched||linked||pendingKey(source)===row.id);
      return `<div class="rc-candidate">
        <div class="rc-split">${receipt(log)}<strong>${amount(value,payer)}</strong></div>
        <small translate="no">${esc(actual)} · ${esc(paymentAccountLabel(payer))}</small>
        <small>${qualifier}${delta&&reason!=='amount'?` · ${difference} ${amount(Math.abs(delta),payer)}`:''}</small>
        ${refund?`<small>${say('已退','Refunded')} ${amount(refund,payer)} · ${say('净额','Net')} ${amount(net,payer)}</small>`:''}
        ${source?`<div class="rc-evidence"><small>${say('账单来源','Statement source')}</small><strong translate="no">${esc(source.counterparty||'—')}</strong><small translate="no">${esc([financeDay(source.occurredAt),source.method,source.memo].filter(Boolean).join(' · '))}</small></div>`:''}
        ${writable?`<div class="rc-buttons">
          ${removable?btn('detach',say('解除账单来源','Detach statement'),log.id):
            matched||linked?btn('unlink',say('解除关联','Unlink'),log.id):btn('ignore',say('排除这笔','Exclude'),log.id)}
          ${!matched&&active&&net>0&&actual<=today&&!candidates.some(c=>c.linked&&c.log!==log)?btn('confirm',linked?say('确认净额','Confirm net amount'):say('关联已有流水','Match receipt'),log.id,true):''}
        </div>`:''}</div>`;
    }
    const badge=paid?say('已核对','Matched'):skipped?(phone||policy?say('已跳过','Skipped'):say('未续费','Skipped')):candidates.length?say('待核对','Review'):
      !active?say('已暂停','Paused'):day<=today?say('待核对','Review'):say('计划中','Scheduled');
    const labels=d=>item.settled.has(d)?say('已核对','Matched'):item.skipped.has(d)?(phone||policy?say('已跳过','Skipped'):say('未续费','Skipped')):
      item.reviews.has(d)?say('有候选','Possible match'):d<=today?say('待核对','Review'):say('计划中','Scheduled');
    const unverified=payments.find(e=>!e.resolved&&e.day===day);
    dialog.innerHTML=`<div class="dialog-heading"><h2 id="renewal-check-title" tabindex="-1">${policy?say('核对保费','Review premium'):phone?say('核对通信缴费','Phone bill'):say('核对订阅扣费','Subscription payments')}</h2>
      <button class="close-button" type="button" aria-label="${say('关闭','Close')}" data-rn-close>×</button></div>
      <div class="rc-profile">
        <div class="rc-split"><h3 translate="no">${esc(row.name)}</h3><strong>${row.price>0?esc(nativeAmount(row.price,currency(row))):'—'}</strong></div>
        <div class="rc-split"><small>${policy?say('保险','Insurance'):phone?(row.sourceType==='phonePlan'?say('共享套餐','Shared plan'):say('独立计费','Individual')):`<span translate="no">${esc(row.plan)}</span>`}${policy||phone||row.plan?' · ':''}${once?say('趸缴','Single premium'):row.billingCycle==='quarterly'?say('季付','Quarterly'):row.billingCycle==='monthly'?say('月付','Monthly'):row.billingCycle==='yearly'?say('年付','Yearly'):''}</small>
          <span class="rc-badge">${badge}</span></div>
        <small translate="no">${account?esc(paymentAccountLabel(account)):say('扣费账户待设置','Payment account not set')}</small>
        ${policy?`<small>${say('保障至','Cover until')} ${esc(row.coverageThrough||say('长期','Open-ended'))} · ${say('缴费不改变保障期限','Payment does not extend coverage')}</small>`:''}
        ${active&&window?.next&&!once?`<small>${say('预计下次扣费','Next projected charge')} ${esc(window.next)}${window.first<window.next?` · ${say('最早待核对','First open charge')} ${esc(window.first)}`:''}</small>`:''}
        ${writable?`<button class="link-button" type="button" data-rn-edit>${policy?say('保单设置','Policy settings'):phone?say('缴费设置','Billing settings'):say('订阅设置','Subscription settings')}</button>`:''}
      </div>
      ${scheduleBanner(pairs,true)}
      <p tabindex="-1" class="rc-status" role="status" ${message?'':'hidden'}>${esc(message)}</p>
      <button type="button" class="link-button" data-rn-reload hidden>${say('刷新后核对','Refresh and review')}</button>
      <section class="rc-occurrence">
        ${choices.size?`<label class="rn-period">${say('扣费期次','Billing period')}
          <select data-rn-period>${[...choices].sort().reverse().map(d=>`<option value="${esc(d)}" ${d===day?'selected':''}>${esc(d)} · ${labels(d)}</option>`).join('')}</select>
        </label>`:''}
        ${paid?debit(paid,true):candidates.length?candidates.map(e=>debit(e,false)).join(''):unverified?debit({...unverified,reason:'refund',linked:true},false):''}
        ${available?`<p>${day<=today?say('未找到相符的付款。','No matching payment found.'):say('待实际扣款后核对。','Check after the actual charge.')}</p>`:''}
        ${writable&&available&&day<=today?postForm(row,state.accounts,day,today):''}
        ${writable&&active&&!once&&period&&(skipped||available&&day===window?.first&&day<=today)?`<div class="rc-buttons">
          ${skipped?btn('undoSkip',say('重新核对本期','Reopen period')):btn('skip',policy?say('本期免缴','Premium waived'):phone?say('本期未扣费','Skip this bill'):say('本期未续费','Skip this period'))}
        </div>`:''}
        ${writable&&!paid&&!skipped?item.ignored.filter(e=>e.day===day).map(e=>`<div class="rc-split">${receipt(e.log)}${btn('restore',say('取消排除','Include again'),e.log.id)}</div>`).join(''):''}
      </section>
      ${!once&&(window||auto)?`<section class="rc-rule"><div class="rc-split">
        <h3>${say('新流水自动关联','Auto-match new charges')}</h3>
        ${writable&&(item.available||auto)?`<button type="button" role="switch" aria-label="${say('新流水自动关联','Auto-match new charges')}" data-rn="mode" aria-checked="${auto}"><i></i></button>`:`<small>${auto?say('已开启','On'):say('已暂停','Off')}</small>`}
      </div>
      <p>${!item.available?policy?say('请核对保障期间、保单名称、保费和人民币付款账户。','Check coverage dates, policy name, premium and CNY payment account.'):phone?say('请设置可区分的标签或套餐名、费用和同币种付款账户。','Set a unique line or plan name, price and matching payment currency.'):say('需要在用订阅、明确名称、价格和人民币扣费账户。','Requires an active plan, a specific name, price and a CNY payment account.'):say('名称、日期、账户和金额完全匹配且只有一笔时，自动关联。','Matches a single receipt with the same name, date, account and amount.')}</p>
      <small>${policy?say('只推进缴费日，续保安排单独核对。','Only the due date advances. Review renewal separately.'):phone?say('充值只供核对。缴费后只更新下次付款日，号码有效期不变。','Review top-ups manually. Payment only advances the due date, never the line expiry.'):say('只推进扣费计划，保留已登记的权益期限。','Only the billing schedule advances. Entitlement dates stay unchanged.')}</small></section>`:''}
      ${history.length?`<details class="rc-history"><summary>${say('核对记录','Match history')}</summary>
        ${history.map(e=>`<div><strong>${resultText(e)}</strong><time>${esc(financeDay(e.at))}</time>
          ${e.day?`<small>${say('计划日','Due')} ${esc(e.day)}</small>`:''}
          ${byID.has(e.logID)?receipt(byID.get(e.logID)):''}</div>`).join('')}</details>`:''}
      ${writable?'':`<p>${say('当前为只读账本','Read-only ledger')}</p>`}`;
    for(const button of dialog.querySelectorAll('[data-rn]')){
      const {rn:action,rnId:id,rnDay:on}=button.dataset,log=byID.get(id);
      const input={recordType:'renewalMatch',...target(row,expectedMember),action,id:requestID()};
      if(action==='mode')input.mode=auto?'review':'exact';
      else input.day=on;
      if(log)Object.assign(input,{logID:id,expectedLog:logSnapshot(log),expectedRefund:candidates.find(e=>e.log===log)?.refund||0});
      if(action==='detach')input.expectedSource=log?.importKey;
      actionsByControl.set(button,input);
    }
    if(message)dialog.querySelector('[role=status]').focus();
  }

  const valid=button=>!busy&&dialog.open&&dialog.contains(button)&&canEdit()&&owner&&owner===scope();
  async function run(input,button){
    if(!valid(button))return;
    const {action,mode}=input;
    const confirmations={
      detach:[say('解除账单来源？','Detach this statement?'),say('会保留原单。再次导入时需重新核对。','Keeps the entry. A future import will require review.')],
      unlink:[say('解除关联？','Unlink payment?'),say('已记流水保留，本期待重新核对。','The transaction stays in the ledger. The period reopens.')],
      skip:isPolicyBill(snapshot.row)?[say('确认本期免缴？','Confirm premium waiver?'),say('仅在保险公司确认免缴时使用。本期不记支出，保障到期日不变，可在期次中撤销。','Only for a waiver confirmed by the insurer. No entry or coverage change. Reopen in the period list.')]:[isPhoneBill(snapshot.row)?say('确认本期没有扣费？','Skip this bill?'):say('本期确实未续费？','Skip this billing period?'),say('推进到下一个未核对日期，不增加支出。可在期次中撤销。','Move to the next open date with no expense. You can reopen this period.')],
      mode:mode==='exact'?[say('开启自动关联？','Turn on automatic matching?'),say('仅匹配之后新增的实付流水。不会发起扣款。','Only new receipts are matched. No payment will be initiated.')]:null
    };
    const check=confirmations[action]||(action==='confirm'&&isPhoneBill(snapshot.row)&&
      renewalPeriod(renewalBook(stateOf()).get(memberID),day)?.candidates.some(c=>c.log.id===input.logID&&c.reason==='topup')?
      [say('本次充值已抵扣本期费用？','Did this top-up cover this bill?'),
       say('仅预存余额时请排除这笔。确认后将沿用该流水并推进付款日。','Exclude an unused balance top-up. Confirming uses the receipt and advances the billing date.')]:null);
    if(check&&!await confirmAction({title:check[0],text:check[1],confirmLabel:say('确认','Confirm')}))return;
    if(!valid(button))return;
    const before=owner,version=snapshot;
    busy=true;dialog.setAttribute('aria-busy','true');
    try{
      await (action?commit(input):post(input));
      if(before!==scope())return;
      refresh();
      if(dialog.open&&snapshot===version)render(online()?resultText(action?input:{action:'record'}):say('已保存在本机，等待同步。','Saved on this device. Sync pending.'));
    }catch(error){
      if(before===scope()&&dialog.open&&snapshot===version){
        dialog.querySelector('[data-rn-reload]').hidden=!online();
        const status=dialog.querySelector('[role=status]');
        status.hidden=false;status.textContent=error.message||say('操作失败，请重试','Action failed. Try again.');status.focus();
      }
    }finally{busy=false;dialog.removeAttribute('aria-busy');}
  }
  dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
  dialog.addEventListener('close',()=>{if(!dialog.open)clear();});
  dialog.addEventListener('change',event=>{
    const field=event.target;
    if(field.matches('[data-rn-period]')){
      if(busy){field.value=day;return;}
      day=field.value;render();dialog.querySelector('[data-rn-period]')?.focus();
    }else if(field.name==='payer'){
      const selected=stateOf().accounts.find(a=>a.id===field.value);
      const amt=field.form.elements.amount;
      if(currencyCode(amt.dataset.currency||snapshot.account?.currency)!==currencyCode(selected?.currency))amt.value='';
      amt.dataset.currency=selected?.currency||'CNY';
      dialog.querySelector('[data-rn-currency]').textContent=say('实付金额','Amount paid')+' · '+(selected?.currency||'CNY');
    }
  });
  dialog.addEventListener('submit',event=>{
    event.preventDefault();
    const form=event.target;
    if(!valid(form)||!form.matches('[data-rn-form]'))return;
    const {date,payer,amount}=form.elements;
    const now=new Date(),on=date.value;
    if(!form.dataset.operation)form.dataset.operation=requestID();
    const input={kind:'expense',id:form.dataset.operation,title:snapshot.row.name,counterparty:snapshot.row.name,
      ...(isPolicyBill(snapshot.row)?{tags:['保费'],transactionCategory:'保险'}:isPhoneBill(snapshot.row)?{tags:['话费'],transactionCategory:'通讯网络'}:{tags:['订阅','续费'],transactionCategory:'订阅会员'}),
      accountID:payer.value,amount:Number(amount.value),
      occurredAt:on===financeDay(now)?now.toISOString():on+'T09:00:00+08:00',
      renewal:{...target(snapshot.row,snapshot.expectedMember),day}};
    run(input,form);
  });
  dialog.addEventListener('click',async event=>{
    if(busy||owner!==scope())return;
    const button=event.target.closest('button');
    if(!button)return;
    if(button.matches('[data-rn-close]'))return dialog.close();
    if(button.matches('[data-rn-edit]')&&canEdit()){
      const id=memberID,row=snapshot.row;dialog.close();return edit(id,row);
    }
    if(button.matches('[data-rn-reload]')){
      const id=memberID,period=day,before=owner;
      dialog.close();
      try{await reload();if(scope()===before)open(id,period);}
      catch(error){notify(error.message,'error');}
      return;
    }
    if(button.dataset.rnLog)return showLog(button.dataset.rnLog);
    const input=actionsByControl.get(button);
    if(input)return run(input,button);
  });
  return {open,clear,refresh:()=>{if(dialog.open&&!busy)render();}};
}

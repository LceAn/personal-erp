import {duplicatePlan,scheduleEvent} from './schedule-index.js?v=20270101.12';
import {policyTerm} from './policy-terms.js?v=20270101.12';
import {policyKey,isPhoneBill,phoneBillNote} from './billing-sources.js?v=20270101.12';
import {renewalBook,renewalWindow,renewalNote} from './renewal-match.js?v=20270101.12';
import {receiptReview,receiptNote} from './recurring-match.js?v=20270101.12';
import {hasPremiumDue} from './life-model.js?v=20270101.12';
import {nativeAmount} from './record-options.js?v=20270101.12';
import {dataPrompts,creditCardSnapshots,logDisplayAmount,formatMoney} from './model.js?v=20270101.12';
import {financeDay,addFinanceDays,pendingOccurrences} from './recurrence.js?v=20270101.12';
export function reminderEvents(state,reference=new Date(),{local=true,daysAhead=state.notificationSettings?.reminderDays}={}){
 const today=financeDay(reference),days=Math.min(30,Math.max(1,Number(daysAhead)||7)),end=addFinanceDays(today,days);
 const classify=id=>id.startsWith('credit-due')?'repayment':id.startsWith('credit-statement')?'statement':id.startsWith('membership-renew')?'membership':id.startsWith('benefit-')?'benefit':id.startsWith('budget-')?'budget':'profile';
 const wallReference=new Date(today+'T12:00:00+08:00');
 const rows=dataPrompts(state,wallReference,{daysAhead:days}).filter(p=>!p.id.startsWith('credit-due')).map(p=>({...p,eventType:classify(p.id)}));
 for(const card of creditCardSnapshots(state,reference)){
  if(!(card.statement.dueAmount>0))continue;
  const on=financeDay(card.statement.dueDate);if(on>end)continue;
  rows.push({id:`repayment:${card.id}:${on}`,eventType:'repayment',tone:on<=today?'red':'amber',title:card.name+' · '+(on<today?'还款已逾期':on===today?'今天还款':'还款提醒'),note:`还款日 ${on} · 当前账单待还 ${nativeAmount(card.statement.dueAmount,card.currency)}`,target:'cards-billing'});
 }
 for(const row of state.commitments||[])for(const on of pendingOccurrences(state,row,today.slice(0,7)+'-01',end)){
  if(duplicatePlan(state,row,on))continue;
  const review=receiptReview(state,row,on);
  rows.push({id:`${review?'receipt-check':'recurring'}:${row.id}:${on}`,sourceID:row.id,day:on,
    eventType:row.kind==='income'?'recurringIncome':'recurringExpense',tone:on<today?'red':'amber',
    ...(review?{needsReceiptReview:true,amount:null,candidateCount:review.candidates.length}:{}),
    title:row.name+' · '+(review?'核对已有流水':row.kind==='income'?'固定收入待确认':'固定支出待处理'),
    note:review?receiptNote(review):`计划日期 ${on} · 每次 ${nativeAmount(row.amount,state.accounts.find(a=>a.id===row.cashAccountID)?.currency)}`,target:'commitments'});
 }
 // Bell prompts are local. External phone notifications use the explicit
 // attention policy, never an older all-events webhook or legacy web push.
 if(local)for(const item of renewalBook(state).values()){
  const row=item.row;
  if(!isPhoneBill(row)||row.status!=='active')continue;
  const window=renewalWindow(item,today),day=window?.focus;
  if(!day||day>end)continue;
  const count=window.period?.candidates.length||0;
  rows.push({id:'phoneBill:'+row.id+':'+day+(count?':review':''),eventType:'phoneBill',sourceID:row.id,day,renewalDay:day,
    tone:day<today?'red':'amber',target:'phones',title:row.name+(count?' · 核对已有流水':' · 通信缴费'),
    ...(count?{needsReceiptReview:true,amount:null,candidateCount:count}:{}),
    note:day+' · '+(count?renewalNote(window.period,row):phoneBillNote(row))});
 }
 for(const row of state.insurancePolicies||[]){
  const term=policyTerm(state,row);
  if(local&&term.open&&row.expiresAt<=end&&row.expiresAt>=addFinanceDays(today,-30)){
   rows.push({id:'policyExpiry:'+row.id+':'+row.expiresAt,sourceID:row.id,day:row.expiresAt,target:'policyExpiry',
    eventType:'policyExpiry',title:row.title+' · 保障到期',tone:row.expiresAt<=today?'red':'amber',
    note:row.expiresAt+' · '+(term.changed?'后续保单有变化，请核对保障安排。':'核对后续保单或登记本次不续保。')});
  }
  if(!hasPremiumDue(row,today))continue;
  const item=renewalBook(state).get(policyKey(row.id)),window=renewalWindow(item,today);
  const on=window?.focus||row.nextDueDate;if(on>end)continue;
  const count=window?.period?.candidates.length||0;
  rows.push({id:`policy-renew:${row.id}:${on}${count?':review':''}`,eventType:'insurance',tone:on<today?'red':'amber',
    sourceID:row.id,day:on,renewalDay:on,...(count?{needsReceiptReview:true,candidateCount:count,amount:null}:{}),
    title:row.title+(count?' · 保费待核对':' · 保费缴纳'),target:'insurance',
    note:count?renewalNote(window.period,item.row):`缴费日 ${on} · 每期 ${formatMoney(row.premium||0)}`});
 }
 for(const row of state.documents||[])if(row.status!=='archived'&&row.expiresAt){
  const on=financeDay(row.expiresAt+'T12:00:00+08:00'),warn=addFinanceDays(on,-Math.min(180,Math.max(1,Number(row.remindBefore)||30)));
  if(warn>today||on<today&&on<addFinanceDays(today,-30))continue;
  rows.push({id:`document-expire:${row.id}:${on}`,sourceID:row.id,eventType:'document',tone:on<today?'red':'amber',title:row.title+' · '+(on<today?'证件已过期':'证件即将到期'),note:`到期日 ${on}`,target:'documents'});
 }
 const incomeIDs=new Set(state.commitments.filter(r=>r.kind==='income').map(r=>r.id));
 for(const log of state.logs)if(financeDay(log.occurredAt)===today&&(['income','payroll'].includes(log.kind)||log.kind==='commitmentTrigger'&&incomeIDs.has(log.commitmentID)))rows.push({id:'income-recorded:'+log.id,eventType:'income',tone:'blue',title:log.title+' · 已记账收入',note:`${today} · ${formatMoney(Math.abs(logDisplayAmount(state,log)||0))} · 以实际到账凭证核对`,target:'logs'});
 return rows.map(event=>scheduleEvent(state,event));
}

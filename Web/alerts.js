import {hasPremiumDue} from './life-model.js?v=20261231.8';
import {nativeAmount} from './record-options.js?v=20261231.8';
import {dataPrompts,creditCardSnapshots,logDisplayAmount,formatMoney} from './model.js?v=20261231.8';
import {financeDay,addFinanceDays,pendingOccurrences} from './recurrence.js?v=20261231.8';
export function reminderEvents(state,reference=new Date()){
 const today=financeDay(reference),days=Math.min(30,Math.max(1,Number(state.notificationSettings?.reminderDays)||7)),end=addFinanceDays(today,days);
 const classify=id=>id.startsWith('credit-due')?'repayment':id.startsWith('credit-statement')?'statement':id.startsWith('membership-renew')?'membership':id.startsWith('benefit-')?'benefit':id.startsWith('budget-')?'budget':'profile';
 const wallReference=new Date(today+'T12:00:00');
 const rows=dataPrompts(state,wallReference,{daysAhead:days}).filter(p=>!p.id.startsWith('credit-due')).map(p=>({...p,eventType:classify(p.id)}));
 for(const card of creditCardSnapshots(state,reference)){
  if(!(card.statement.dueAmount>0))continue;
  const on=financeDay(card.statement.dueDate);if(on>end)continue;
  rows.push({id:`repayment:${card.id}:${on}`,eventType:'repayment',tone:on<=today?'red':'amber',title:card.name+' · '+(on<today?'还款已逾期':on===today?'今天还款':'还款提醒'),note:`还款日 ${on} · 当前账单待还 ${nativeAmount(card.statement.dueAmount,card.currency)}`,target:'cards-billing'});
 }
 for(const row of state.commitments||[])for(const on of pendingOccurrences(state,row,today.slice(0,7)+'-01',end))rows.push({id:`recurring:${row.id}:${on}`,eventType:row.kind==='income'?'recurringIncome':'recurringExpense',tone:on<today?'red':'amber',title:row.name+' · '+(row.kind==='income'?'固定收入待确认':'固定支出待处理'),note:`计划日期 ${on} · 每次 ${nativeAmount(row.amount,state.accounts.find(a=>a.id===row.cashAccountID)?.currency)}`,target:'commitments'});
 for(const row of state.insurancePolicies||[])if(hasPremiumDue(row,today)){
  const on=financeDay(row.nextDueDate+'T12:00:00+08:00');if(on>end)continue;
  rows.push({id:`policy-renew:${row.id}:${on}`,eventType:'insurance',tone:on<today?'red':'amber',title:row.title+' · 保险续保',note:`缴费日 ${on} · 每期 ${formatMoney(row.premium||0)}`,target:'insurance'});
 }
 for(const row of state.documents||[])if(row.status!=='archived'&&row.expiresAt){
  const on=financeDay(row.expiresAt+'T12:00:00+08:00'),warn=addFinanceDays(on,-Math.min(180,Math.max(1,Number(row.remindBefore)||30)));
  if(warn>today||on<today&&on<addFinanceDays(today,-30))continue;
  rows.push({id:`document-expire:${row.id}:${on}`,sourceID:row.id,eventType:'document',tone:on<today?'red':'amber',title:row.title+' · '+(on<today?'证件已过期':'证件即将到期'),note:`到期日 ${on}`,target:'documents'});
 }
 const incomeIDs=new Set(state.commitments.filter(r=>r.kind==='income').map(r=>r.id));
 for(const log of state.logs)if(financeDay(log.occurredAt)===today&&(['income','payroll'].includes(log.kind)||log.kind==='commitmentTrigger'&&incomeIDs.has(log.commitmentID)))rows.push({id:'income-recorded:'+log.id,eventType:'income',tone:'blue',title:log.title+' · 已记账收入',note:`${today} · ${formatMoney(Math.abs(logDisplayAmount(state,log)||0))} · 以实际到账凭证核对`,target:'logs'});
 return rows;
}

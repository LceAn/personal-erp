import {duplicatePlan,scheduleEvent} from './schedule-index.js?v=20270101.12';
import {policyIndex,policyTerm} from './policy-terms.js?v=20270101.12';
import {billingSources,isPolicyBill,isPhoneBill,billEstimate,phoneBillNote} from './billing-sources.js?v=20270101.12';
import {renewalBook,resolvedRenewal,renewalPeriod,renewalNote} from './renewal-match.js?v=20270101.12';
import {receiptReview,receiptNote} from './recurring-match.js?v=20270101.12';
import {hasPremiumDue} from './life-model.js?v=20270101.12';
import {financeDay,addFinanceDays,pendingOccurrences,membershipOccurrence} from './recurrence.js?v=20270101.12';
import {creditCardSnapshots,benefitQuantity,rateFor,formatMoney,logDisplayAmount,possessionValuation} from './model.js?v=20270101.12';
import {hobbyAccessCards,hobbyCardStatus} from './hobby-profile.js?v=20270101.12';
import {travelBenefitFit} from './attention-rules.js?v=20270101.12';
import {taskOccurrences,eventMark} from './tasks.js?v=20270101.12';
import {quietAdjustedTime,heldOvernight} from './reminder-options.js?v=20270101.12';
export const ATTENTION_TYPES={task:'个人待办',income:'收入已记账',payday:'工资预计到账',repayment:'信用卡还款',loanRepayment:'贷款还款',statement:'账单日',membership:'会员续费',phoneBill:'通信缴费',hobbyCard:'兴趣卡券到期',recurringIncome:'固定收入',recurringExpense:'固定支出',benefit:'权益到期',insurance:'保费缴纳',policyExpiry:'保障到期',document:'证件到期',warranty:'实物保修到期',medication:'用药提醒',annualFee:'年费核对',travel:'出行准备'};
export const validAttentionDay=v=>/^\d{4}-\d{2}-\d{2}$/.test(String(v))&&v>='1900-01-01'&&Number.isFinite(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
const advanceDays=row=>Math.min(180,Math.max(1,Number(row.remindBefore)||30));
// 证件与药品可以各自设置提前天数，扫描范围要覆盖最长的那一项。
export const attentionHorizon=(state,leadDays=0)=>Math.max(31,leadDays,...[...(state.documents||[]),...(state.medications||[])].filter(row=>row.expiresAt).map(advanceDays));
export function attentionPeriod(period='week',anchor=financeDay()){
 if(!['week','month'].includes(period)||!validAttentionDay(anchor))throw Error('请选择有效的待办周期与日期');
 if(period==='week'){const offset=(new Date(anchor+'T12:00:00Z').getUTCDay()+6)%7,start=addFinanceDays(anchor,-offset);return {period,anchor,start,end:addFinanceDays(start,6),key:'week:'+start};}
 const [y,m]=anchor.split('-').map(Number);return {period,anchor,start:anchor.slice(0,7)+'-01',end:new Date(Date.UTC(y,m,0)).toISOString().slice(0,10),key:'month:'+anchor.slice(0,7)};
}
const occurrence=(month,day)=>{const [y,m]=month.split('-').map(Number),last=new Date(Date.UTC(y,m,0)).getUTCDate();return month+'-'+String(Math.min(last,Math.max(1,Number(day)||1))).padStart(2,'0');};
const months=(from,to)=>{let m=from.slice(0,7),rows=[];while(m<=to.slice(0,7)&&rows.length<14){rows.push(m);const [y,n]=m.split('-').map(Number);m=new Date(Date.UTC(y,n,1)).toISOString().slice(0,7);}return rows;};
export function tripBenefitAdvice(state,trip,reference=new Date()){
 const today=financeDay(reference);if(!trip||['cancelled','archived','completed'].includes(trip.status)||!trip.startDate||trip.startDate<today)return [];
 const rows=[];
 for(const benefit of state.benefits||[]){const row=travelBenefitFit(state,trip,benefit,benefitQuantity(state,benefit.id,reference),reference);if(row)rows.push(row);}
 // Text-only card labels are candidates, never treated as verified inventory.
 for(const card of state.accounts.filter(a=>a.kind==='creditCard'&&!['closed','cancelled'].includes(a.status))){
  if((state.benefits||[]).some(b=>b.linkedAccountID===card.id&&b.travelRule?.scene&&b.travelRule.scene!=='none'))continue;
  const text=(card.coreBenefits||[]).filter(v=>/贵宾|休息室|候机/.test(v)).join('、');if(!text)continue;if(trip.travelMode==='flight'&&/高铁|火车/.test(text)&&!/机场|候机/.test(text))continue;if(trip.travelMode==='rail'&&/机场|候机/.test(text)&&!/高铁|火车/.test(text))continue;
  rows.push({id:trip.id+':card:'+card.id,cardID:card.id,tripID:trip.id,benefitID:null,tripTitle:trip.title,title:text,cardName:card.name,eligible:false,selected:false,missing:['仅有卡片文字权益，请先建立适用站点、费用和次数档案'],date:trip.startDate,quantity:null});
 }
 return rows.sort((a,b)=>Number(b.eligible)-Number(a.eligible)||(a.usageCost??Infinity)-(b.usageCost??Infinity));
}
export function attentionEvents(state,{from=financeDay(),to=addFinanceDays(from,62),reference=new Date(),includeOverdue=false}={}){
 if(!validAttentionDay(from)||!validAttentionDay(to)||from>to||to>addFinanceDays(from,366))throw Error('待办区间须为有效日期且不超过一年');
 const today=financeDay(reference),all=[],monthRows=months(from,to);
 const add=e=>{if(!validAttentionDay(e.day))return;if(includeOverdue&&['benefit','statement','document','medication','travel','warranty','hobbyCard'].includes(e.eventType)&&e.day<today)return;if(e.day>to||e.day<from&&!(includeOverdue&&e.day<today&&e.eventType!=='statement'&&e.day>=addFinanceDays(today,-366)))return;all.push({...scheduleEvent(state,e),overdue:e.day<today,id:e.id||e.eventType+':'+e.sourceID+':'+e.day});};
 for(const card of creditCardSnapshots(state,reference)){
  if(['closed','cancelled'].includes(card.status))continue;
  if(card.statement.dueAmount>0)add({id:'repayment:'+card.id+':'+financeDay(card.statement.dueDate),sourceID:card.id,day:financeDay(card.statement.dueDate),eventType:'repayment',title:card.name,amount:card.statement.dueAmount*rateFor(state,card.currency),certainty:'confirmed',direction:'out',target:'cards-billing',note:'本次账单剩余待还，核对实际还款后自动更新'});
  for(const month of monthRows)if(card.dueDay){const day=occurrence(month,card.dueDay);if(day>financeDay(card.statement.dueDate))add({sourceID:card.id,day,eventType:'repayment',title:card.name,amount:null,certainty:'unknown',direction:'out',target:'cards-billing',note:'未来还款安排，账单金额尚未确定；以实际出账为准'});}
  for(const month of monthRows)if(card.statementDay)add({sourceID:card.id,day:occurrence(month,card.statementDay),eventType:'statement',title:card.name,amount:null,direction:'none',certainty:'planned',target:'cards-billing',note:'账单日，不是还款日；金额以出账后核对为准'});
  const fee=card.annualFeeCycle;if(fee?.nextChargeDate&&fee.payableAmount>0&&!fee.waived)add({sourceID:card.id,day:financeDay(fee.nextChargeDate),eventType:'annualFee',title:card.name,amount:null,direction:'none',certainty:'unknown',target:'cards-manage',note:'可能收取 '+formatMoney(fee.payableAmount)+'，请核对减免条件；不计入已知待安排金额'});
 }
 const payday=state.notificationSettings?.attention?.payday;
 if(payday?.day)for(const month of monthRows){
  const day=occurrence(month,payday.day);
  const since=financeDay(state.notificationSettings.attention.enabledAt||reference);
  if(day>=since)add({sourceID:'salary',day,eventType:'payday',title:'工资到账核对',amount:null,
    direction:'in',certainty:'planned',target:'income-monthly',note:'今天是预定发薪日，请核对银行实际到账。'});
 }
 for(const row of state.commitments||[])for(const day of pendingOccurrences(state,row,includeOverdue&&!(row.totalTerms>0)?addFinanceDays(from,-62):from>today.slice(0,7)+'-01'?today.slice(0,7)+'-01':from,to)){
  if(duplicatePlan(state,row,day))continue;
  const loan=row.kind==='debtService',income=row.kind==='income',review=receiptReview(state,row,day);
  const amount=Number(loan?row.monthlyPayment??row.amount:row.amount);
  add({id:'recurring:'+row.id+':'+day,sourceID:row.id,day,eventType:loan?'loanRepayment':income?'recurringIncome':'recurringExpense',
    ...(review?{needsReceiptReview:true,candidateCount:review.candidates.length}:{}),
    title:row.name,amount:!review&&Number.isFinite(amount)&&amount>0?amount*rateFor(state,state.accounts.find(a=>a.id===row.cashAccountID)?.currency):null,
    direction:review?'none':income?'in':'out',certainty:loan?'estimated':'planned',target:'commitments',
    note:review?receiptNote(review):loan?'按贷款档案预计扣款，请核对扣款账户余额及银行实际记录。':'计划金额，关联实际记录后结束本次待办'});
 }
 const charges=renewalBook(state);
 for(const row of billingSources(state).values()){
  const phone=isPhoneBill(row),policy=isPolicyBill(row)?policyIndex(state).byID.get(row.sourceID):null;
  if(policy&&!hasPremiumDue(policy,today))continue;
  if(row.status!=='active'||phone&&(!row.autoRenew||!charges.has(row.id)))continue;
  for(const term of row.entitlements||[]){
   if(validAttentionDay(term.end))add({termExpiry:true,id:'member-term:'+row.id+':'+term.name+':'+term.end,sourceID:row.id,day:term.end,eventType:'membership',title:row.name+' · '+term.name+'到期',amount:null,direction:'none',certainty:'confirmed',target:'memberships',note:term.time?'权益至北京时间 '+term.time:'权益有效期结束'});
  }
  if(row.entitlements?.length&&!row.nextBillingDate)continue;
  const anchor=financeDay(row.nextBillingDate||row.renewalDate||'');if(!validAttentionDay(anchor))continue;
  const charge=charges.get(row.id),expiry=financeDay(row.renewalDate||'');
  if(!row.entitlements?.length&&row.nextBillingDate&&validAttentionDay(expiry)&&expiry!==anchor)
   add({termExpiry:true,id:'member-term:'+row.id+':'+expiry,sourceID:row.id,day:expiry,eventType:'membership',title:row.name+' · 权益到期',amount:null,direction:'none',certainty:'confirmed',target:'memberships',note:'权益有效期结束，与实际扣费分开核对。'});
  const chargeMonths=new Set([anchor.slice(0,7),...monthRows]);
  if(includeOverdue&&charge){
   for(const date of charge.reviews.keys())if(date<today)chargeMonths.add(date.slice(0,7));
   // Surface the latest missed occurrence even if the first charge is years old.
   if(anchor<addFinanceDays(today,-366)){
    const before=addFinanceDays(today,-1);
    const current=before.slice(0,7);
    for(let i=0;i<=12;i++){
     const m=new Date(Date.UTC(+current.slice(0,4),+current.slice(5)-1-i,1)).toISOString().slice(0,7);
     const date=membershipOccurrence(row,m);
     if(date&&date<=before&&!resolvedRenewal(charge,date)){chargeMonths.add(m);break;}
    }
   }
  }
  for(const month of chargeMonths){
   const day=membershipOccurrence(row,month);if(!day||resolvedRenewal(charge,day))continue;
   const period=renewalPeriod(charge,day),review=period&&period.candidates.length>0;
   if(policy){
    add({sourceID:policy.id,day,eventType:'insurance',title:row.name,target:'insurance',
      ...(period?{renewalDay:day}:{}),...(review?{needsReceiptReview:true,candidateCount:period.candidates.length}:{}),
      amount:review||policy.premium===undefined?null:Number(policy.premium),direction:review?'none':'out',
      certainty:review?'unknown':day===anchor?'planned':'estimated',
      note:review?renewalNote(period,row):'按保单约定核对本期保费，记录缴费不改变保障期限。'});
    continue;
   }
   add({sourceID:row.id,day,eventType:phone?'phoneBill':'membership',title:row.name,
    ...(period?{renewalDay:day}:{}),...(review?{needsReceiptReview:true,candidateCount:period.candidates.length}:{}),
    amount:!review&&row.autoRenew?billEstimate(state,row):null,direction:!review&&row.autoRenew?'out':'none',
    certainty:review?'unknown':day!==anchor?'estimated':phone?'planned':'confirmed',target:phone?'phones':'memberships',
    note:phone&&!review?phoneBillNote(row):row.autoRenew?renewalNote(period,row):'当前有效期将结束，按需决定是否续费'});
  }
 }
 for(const hobby of state.hobbies||[]){
  if(hobby.status!=='active')continue;
  for(const card of hobbyAccessCards(hobby)){
   if(!card.expiresAt||hobbyCardStatus(card,today).tone==='closed')continue;
   add({sourceID:hobby.id,day:financeDay(card.expiresAt),id:'hobby-card:'+hobby.id+':'+card.id+':'+financeDay(card.expiresAt),
    eventType:'hobbyCard',title:hobby.name+' · '+card.name,amount:null,direction:'none',certainty:'confirmed',target:'hobbies',
    note:'卡券有效期最后一天，可在兴趣档案里核对'});
  }
 }
 for(const b of state.benefits||[]){const quantity=benefitQuantity(state,b.id,reference);if(quantity<=0)continue;
  if(b.expiresAt)add({sourceID:b.id,day:financeDay(b.expiresAt),eventType:'benefit',title:b.name,amount:null,remaining:quantity,direction:'none',target:'benefits',note:'已录入剩余 '+quantity+' 次 · 到期；结合实际需要使用'});
  for(const month of monthRows){const [y,m]=month.split('-').map(Number);if(!['每月','每季度','每年'].includes(b.resetCycle)||b.resetCycle==='每季度'&&m%3||b.resetCycle==='每年'&&m!==12)continue;const day=new Date(Date.UTC(y,m,0)).toISOString().slice(0,10);if(b.expiresAt&&financeDay(b.expiresAt)<=day)continue;if(month!==today.slice(0,7))continue;add({id:'benefit-reset:'+b.id+':'+day,sourceID:b.id,day,eventType:'benefit',title:b.name,amount:null,remaining:quantity,direction:'none',target:'benefits',note:'本周期剩余 '+quantity+' 次，周期结束后重置；不是权益永久失效'});}
 }
 for(const row of state.insurancePolicies||[]){
  const term=policyTerm(state,row);
  if(!term.open||includeOverdue&&row.expiresAt<addFinanceDays(today,-30))continue;
  add({sourceID:row.id,day:row.expiresAt,eventType:'policyExpiry',title:row.title,amount:null,direction:'none',
    certainty:'confirmed',target:'policyExpiry',note:term.changed?'后续保单有变化，请核对保障安排。':'保障期限到期，核对后续保单或登记本次不续保。'});
 }
 for(const row of state.documents||[])if(row.status!=='archived'&&row.expiresAt)add({sourceID:row.id,day:financeDay(row.expiresAt),eventType:'document',remindBefore:advanceDays(row),title:row.title,amount:null,direction:'none',target:'documents',note:'证件有效期，请按实际更新日期核对'});
 for(const row of state.possessions||[])if(row.warrantyUntil&&possessionValuation(row,reference).owned)
  add({sourceID:row.id,day:financeDay(row.warrantyUntil),eventType:'warranty',title:row.name,amount:null,direction:'none',target:'possessions',note:'实物保修到期，保修凭证可在档案与购买流水中核对'});
 // 药物只提醒「有效期」，不提醒库存：库存是状态而不是日期，塞进日期驱动的事件流会失真。
 for(const row of state.medications||[])if(row.expiresAt&&row.status!=='finished')add({sourceID:row.id,day:financeDay(row.expiresAt),eventType:'medication',remindBefore:advanceDays(row),title:row.title,amount:null,direction:'none',target:'medications',note:'药品有效期 · 提前 '+(Math.min(180,Math.max(1,Number(row.remindBefore)||30)))+' 天开始提醒；过期后请清理，不要服用'});
 for(const trip of state.trips||[]){
  if(!['planned','booked','travelling'].includes(trip.status))continue;
  for(const stop of trip.routeStops||[]){
   if(!stop.remind||!stop.visitID||!stop.day||stop.day<today)continue;
   add({id:'travel-visit:'+trip.id+':'+stop.visitID+':'+stop.day,sourceID:trip.id,day:stop.day,eventType:'travel',
     title:[stop.time,stop.name].filter(Boolean).join(' '),amount:null,direction:'none',target:'travel',note:trip.title});
  }
 }
 for(const trip of state.trips||[])for(const advice of tripBenefitAdvice(state,trip,reference))if(advice.eligible&&advice.selected){
  const day=advice.deadline?financeDay(advice.deadline):trip.startDate;add({id:'travel:'+advice.id+':'+day,sourceID:trip.id,day,dueAt:advice.deadline,eventType:'travel',title:trip.title+' · '+advice.title,amount:null,direction:'none',target:'travel',note:advice.deadline?'预约截止 '+new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',dateStyle:'short',timeStyle:'short'}).format(new Date(advice.deadline))+'；加入清单不代表预约成功':'出行当天按权益资料核对，尚未确认实际使用'});
 }
 for(const task of state.tasks||[])for(const day of taskOccurrences(task,includeOverdue?'1900-01-01':from,to,today))
  add({id:'task:'+task.id+':'+day,sourceID:task.id,day,eventType:'task',title:task.title,time:task.time||'',repeat:task.repeat||'none',important:task.important===true,source:task.source,link:task.link,amount:null,direction:'none',certainty:'planned',target:'tasks',note:[task.time,task.note].filter(Boolean).join(' · ')});
 const unique=[...new Map(all.map(e=>[e.id,e])).values()];return unique.sort((a,b)=>a.day.localeCompare(b.day)||a.id.localeCompare(b.id));
}
export function attentionSnapshot(state,period='week',anchor=financeDay(),reference=new Date()){
 const range=attentionPeriod(period,anchor),current=financeDay(reference),includeOverdue=range.start<=current&&range.end>=current,events=attentionEvents(state,{from:range.start,to:range.end,reference,includeOverdue});
 return {range,events,count:events.length,knownAmount:Math.round(events.filter(e=>e.direction==='out'&&e.amount!==null&&e.certainty!=='estimated').reduce((n,e)=>n+e.amount,0)*100)/100,benefitCount:events.filter(e=>e.eventType==='benefit').length,overdue:events.filter(e=>e.overdue).length};
}
export function normalizeAttentionPolicy(input={},reference=new Date()){
 const fail=msg=>{throw Error(msg);},p=input||{};if(typeof p!=='object'||Array.isArray(p))fail('提醒设置格式无效');
 const time=p.time||'09:00';if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))fail('请填写有效提醒时间');
 const leadDays=p.leadDays===undefined?2:Number(p.leadDays);if(![1,2,3,7].includes(leadDays))fail('提前提醒请选择 1、2、3 或 7 天');
 const categories=p.categories===undefined?Object.keys(ATTENTION_TYPES).filter(type=>!['phoneBill','policyExpiry'].includes(type)):p.categories;if(!Array.isArray(categories)||categories.some(t=>!Object.hasOwn(ATTENTION_TYPES,t)))fail('请选择有效提醒类型');
 const enabledAt=new Date(p.enabledAt||reference);if(!Number.isFinite(enabledAt.getTime()))fail('提醒启用时间无效');
 let payday=null;
 if(p.payday!==undefined&&p.payday!==null){
  const day=Number(p.payday.day),salaryTime=p.payday.time||time;
  if(!Number.isInteger(day)||day<1||day>31||!/^([01]\d|2[0-3]):[0-5]\d$/.test(salaryTime))fail('请填写有效的发薪日期与提醒时间');
  payday={day,time:salaryTime};
 }
 return {payday,enabled:p.enabled===true,monthly:p.monthly!==false,weekly:p.weekly!==false,event:p.event!==false,dueDay:p.dueDay!==false,leadDays,time,categories:[...new Set(categories)],enabledAt:enabledAt.toISOString()};
}
export function attentionReminderGroups(state,reference=new Date(),{preview=false}={}){
 const p=normalizeAttentionPolicy(state.notificationSettings?.attention||{},reference),today=financeDay(reference),now=new Date(reference).toISOString(),groups=[];
 if(!p.enabled&&!preview)return [];
 const due=(date,time=p.time)=>new Date(date+'T'+quietAdjustedTime(time,state.notificationSettings)+':00+08:00').toISOString();
 const allowed=date=>preview||due(date)<=now&&due(date)>=p.enabledAt;
 const add=(id,title,rows)=>groups.push({id,title,events:rows.filter(e=>(e.eventType==='task'||p.categories.includes(e.eventType))&&!eventMark(state,e,today))});
 const month=attentionPeriod('month',today),week=attentionPeriod('week',today);
 if(p.monthly&&allowed(month.start))add('month:'+today.slice(0,7),today.slice(0,7)+' 月度事项',attentionSnapshot(state,'month',today,reference).events);
 if(p.weekly&&allowed(week.start))add('week:'+week.start,'本周事项 '+week.start,attentionSnapshot(state,'week',today,reference).events);
 if(p.event){
  const events=attentionEvents(state,{from:today,to:addFinanceDays(today,attentionHorizon(state,p.leadDays)),reference,includeOverdue:false});
  for(const e of events){if(e.eventType==='payday'||e.eventType==='task')continue;
   if(e.remindBefore>p.leadDays&&addFinanceDays(e.day,-e.remindBefore)===today&&allowed(today))add('event:'+e.id+':early'+e.remindBefore,'提前准备',[e]);
   const planned=addFinanceDays(e.day,-p.leadDays),day=planned===today?planned:p.dueDay&&e.day===today?today:null;if(!day||!allowed(day))continue;if(e.dueAt&&e.dueAt<=now)continue;add('event:'+e.id+':'+(e.day===today?'due':'lead'+p.leadDays),e.day===today?'今日待处理':'临近事项',[e]);}
 }
 // 个人待办按自己写的时间提醒；推迟过的事项在约定那天再提一次。
 if(p.event){
  const live=attentionEvents(state,{from:today,to:today,reference,includeOverdue:true});
  for(const e of live){
   const mark=state.attentionMarks?.[e.id];
   if(mark?.action==='snooze'&&mark.until===today&&allowed(today))add('snooze:'+e.id+':'+today,'你推迟到今天的事',[e]);
   else if(e.eventType==='task'&&e.day===today&&!mark&&(preview||due(today,e.time||p.time)<=now&&due(today,e.time||p.time)>=p.enabledAt))add('task:'+e.id,'今天要做',[e]);
  }
 }
 if(p.payday&&p.categories.includes('payday')){
  const salary=attentionEvents(state,{from:month.start,to:month.end,reference}).find(e=>e.eventType==='payday');
  if(salary&&(preview||salary.day===today&&due(today,p.payday.time)<=now&&due(today,p.payday.time)>=p.enabledAt))add('payday:'+salary.day,'工资到账提醒',[salary]);
 }
 if(p.categories.includes('income')&&(preview||due(today)<=now)){
  const incomeIDs=new Set((state.commitments||[]).filter(r=>r.kind==='income').map(r=>r.id));
  const yesterday=addFinanceDays(today,-1),fresh=log=>{const on=financeDay(log.occurredAt);return on===today||on===yesterday&&heldOvernight(state.notificationSettings,log.occurredAt);};
  for(const log of state.logs||[])if(fresh(log)&&(['income','payroll'].includes(log.kind)||log.kind==='commitmentTrigger'&&incomeIDs.has(log.commitmentID))&&(preview||new Date(log.occurredAt).toISOString()>=p.enabledAt)&&new Date(log.occurredAt)<=reference){
   const recorded=logDisplayAmount(state,log);
   add('income:'+log.id,'已记账收入',[{id:'income-recorded:'+log.id,day:financeDay(log.occurredAt),eventType:'income',title:log.title||'收入已记录',amount:null,recordedAmount:Number.isFinite(recorded)?Math.abs(recorded):null,direction:'none',target:'logs',note:Number.isFinite(recorded)?'已记账 '+formatMoney(Math.abs(recorded))+'，以实际到账凭证核对':'请核对收入记录与实际到账凭证。'}]);
  }
 }
 return groups;
}

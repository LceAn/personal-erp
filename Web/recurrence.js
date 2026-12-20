const formatter=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'});
export function financeDay(value=new Date()){
 if(/^\d{4}-\d{2}-\d{2}$/.test(String(value)))return String(value);
 const date=new Date(value);if(!Number.isFinite(date.getTime()))return '';
 const parts=Object.fromEntries(formatter.formatToParts(date).map(p=>[p.type,p.value]));return `${parts.year}-${parts.month}-${parts.day}`;
}
export function addFinanceDays(day,n){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
export const recurrenceFrequency=row=>row.frequency==='weekly'?'weekly':'monthly';
export function recurrencePeriod(row,value){const day=financeDay(value);if(recurrenceFrequency(row)==='monthly')return 'month:'+day.slice(0,7);const weekday=(new Date(day+'T12:00:00Z').getUTCDay()+6)%7;return 'week:'+addFinanceDays(day,-weekday);}
export function recurrenceDates(row,from,to){
 if(row.isActive===false||!from||!to||from>to)return [];
 const started=financeDay(row.startDate||''),ended=financeDay(row.endDate||'');
 const deferred=row.deferredUntil?(row.deferredUntil.length===7?row.deferredUntil+'-01':row.deferredUntil):'';
 from=[from,started,deferred].filter(Boolean).sort().at(-1);if(ended&&ended<to)to=ended;if(from>to)return [];
 const dates=[];
 if(recurrenceFrequency(row)==='weekly'){
  const weekday=Number(row.weekday)||1,fromWeekday=new Date(from+'T12:00:00Z').getUTCDay()||7;
  let day=addFinanceDays(from,(weekday-fromWeekday+7)%7);
  while(day<=to&&dates.length<2000){dates.push(day);day=addFinanceDays(day,7);}
 }else{
  let month=from.slice(0,7);while(month<=to.slice(0,7)&&dates.length<2000){
   const [y,m]=month.split('-').map(Number),max=new Date(Date.UTC(y,m,0)).getUTCDate();const day=month+'-'+String(Math.min(max,Math.max(1,Number(row.dueDay)||1))).padStart(2,'0');
   if(day>=from&&day<=to)dates.push(day);const d=new Date(Date.UTC(y,m,1));month=d.toISOString().slice(0,7);
  }
 }
 return row.skippedPeriods?.length ? dates.filter(day=>!row.skippedPeriods.includes(recurrencePeriod(row,day))) : dates;
}
export function recurrenceRecord(state,row,day,{through}={}){
 const period=recurrencePeriod(row,day);
 const actualKind=row.kind==='income'?'income':row.kind==='fixedCost'?'expense':null;
 return state.logs.find(log=>log.commitmentID===row.id
   && (!through||financeDay(log.occurredAt)<=through)
   && (log.kind==='commitmentTrigger'||log.kind===actualKind)
   && (log.recurrencePeriod||recurrencePeriod(row,log.occurredAt))===period);
}
export const recurrenceRecorded=(state,row,day)=>Boolean(recurrenceRecord(state,row,day));
export function pendingOccurrences(state,row,from,to){const remaining=row.totalTerms>0?Math.max(0,Number(row.totalTerms)-Number(row.paidTerms||0)):Infinity;return recurrenceDates(row,from,to).filter(day=>!recurrenceRecorded(state,row,day)).slice(0,remaining);}
export function recurrenceLabel(row){return recurrenceFrequency(row)==='weekly'?`每周${['','一','二','三','四','五','六','日'][Number(row.weekday)||1]}`:`每月 ${Number(row.dueDay)||1} 日`;}
// Use one period boundary for the quick-entry sheet, plan cards and skip/restore.
export function periodOccurrence(row, day) {
  const weekly = recurrenceFrequency(row) === 'weekly';
  const period = recurrencePeriod(row, day);
  const from = period.split(':')[1] + (weekly ? '' : '-01');
  const [year, month] = day.split('-').map(Number);
  const to = weekly ? addFinanceDays(from,6) : new Date(Date.UTC(year,month,0)).toISOString().slice(0,10);
  const [due] = recurrenceDates({...row,skippedPeriods:[]},from,to);
  return {period,due,skipped:row.skippedPeriods?.includes(period) || false};
}
export function upcomingPeriodEntries(state,day){
  if(!day)return [];
  const result=[];
  for(const row of state.commitments||[]){
    if(row.isActive===false||row.startDate&&day<financeDay(row.startDate)||row.endDate&&day>financeDay(row.endDate))continue;
    if(row.deferredUntil&&day<(row.deferredUntil.length===7?row.deferredUntil+'-01':row.deferredUntil))continue;
    if(row.totalTerms>0&&row.paidTerms>=row.totalTerms)continue;
    const {due,skipped}=periodOccurrence(row,day);
    if(due&&!skipped&&!recurrenceRecorded(state,row,day))result.push({row,due});
  }
  return result.sort((a,b)=>a.due.localeCompare(b.due)||a.row.name.localeCompare(b.row.name,'zh-CN'));
}
export function recurringMonthAmount(row,month){const [y,m]=month.split('-').map(Number),last=String(new Date(Date.UTC(y,m,0)).getUTCDate());return recurrenceDates(row,month+'-01',month+'-'+last).length*Math.abs(Number(row.amount)||0);}

// Occurrences stay anchored to the original day across short months.
export function membershipOccurrence(member, month) {
  const anchor = financeDay(member.nextBillingDate || member.renewalDate || '');
  if (!anchor || !/^\d{4}-(?:0[1-9]|1[0-2])$/.test(month) || month < anchor.slice(0,7)) return '';
  if (month === anchor.slice(0,7)) return anchor;
  if (!member.autoRenew || !['monthly','yearly'].includes(member.billingCycle)) return '';
  if (member.billingCycle === 'yearly' && month.slice(5) !== anchor.slice(5,7)) return '';
  const [year, number] = month.split('-').map(Number);
  const last = new Date(Date.UTC(year,number,0)).getUTCDate();
  return month + '-' + String(Math.min(last,Number(anchor.slice(8)))).padStart(2,'0');
}

import {financeDay,addFinanceDays} from './recurrence.js?v=20270101.12';
export const REVIEW_PERIODS={week:'周',month:'月',year:'年'};
export function validReviewDay(day){if(!/^\d{4}-\d{2}-\d{2}$/.test(String(day))||day<'1900-01-01')return false;const d=new Date(day+'T12:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===day;}
export function reviewPeriod(input={},reference=new Date()){
 const today=financeDay(reference);if(!validReviewDay(today))throw Error('统计日期无效');
 const period=input.period||'year';if(!Object.hasOwn(REVIEW_PERIODS,period))throw Error('请选择周、月或年');
 let start,end,key,title,year,month,week;
 if(period==='year'){
  year=Number(input.year||today.slice(0,4));if(!Number.isInteger(year)||year<1900||year>9999)throw Error('请选择有效年份');
  start=`${year}-01-01`;end=`${year}-12-31`;key=`year:${year}`;title=`${year} 年`;
 }else if(period==='month'){
  month=String(input.month||today.slice(0,7));if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||month<'1900-01')throw Error('请选择有效月份');
  year=Number(month.slice(0,4));start=month+'-01';const d=new Date(start+'T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+1);d.setUTCDate(0);end=d.toISOString().slice(0,10);key='month:'+month;title=`${year} 年 ${Number(month.slice(5))} 月`;
 }else{
  const selected=String(input.week||today);if(!validReviewDay(selected))throw Error('请选择有效的周内日期');const dow=(new Date(selected+'T12:00:00Z').getUTCDay()+6)%7;
  start=addFinanceDays(selected,-dow);end=addFinanceDays(start,6);if(start<'1900-01-01'||end>'9999-12-31')throw Error('所选周超出支持日期');week=start;year=Number(start.slice(0,4));key='week:'+start;title=`${start} — ${end}`;
 }
 const cutoff=end<today?end:today;return {period,start,end,cutoff,today,key,title,year,month,week,future:start>today,ongoing:start<=today&&today<=end,label:REVIEW_PERIODS[period]+(period==='week'?'回顾':'度回顾')};
}
// A calendar suggestion is a link to a live report, never a snapshot or a
// reminder task. January and February use exactly the same rollover as July.
export function featuredReviewPeriods(reference=new Date()){
 const current=reviewPeriod({period:'month'},reference),{today,month,end}=current;
 const periods=[];
 if(today.slice(5)>='12-27')periods.push(reviewPeriod({period:'year'},today));
 if(today===end)periods.push(current);
 else if(today.slice(8)<='03'&&month>'1900-01')periods.push(shiftReviewPeriod(current,-1,today));
 return periods;
}

// Keep explicit deep links and the "本月" button literal. Generic entry points
// can open last month at the beginning of a new one.
export function suggestedReviewPeriod(period,reference=new Date()){
 return featuredReviewPeriods(reference).find(p=>p.period===period)||reviewPeriod({period},reference);
}
export function shiftReviewPeriod(input,offset,reference=new Date()){
 const p=reviewPeriod(input,reference),n=Number(offset);if(!Number.isInteger(n))throw Error('周期偏移无效');
 if(p.period==='year')return reviewPeriod({period:'year',year:p.year+n},reference);
 if(p.period==='week')return reviewPeriod({period:'week',week:addFinanceDays(p.start,n*7)},reference);
 const d=new Date(p.start+'T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+n);return reviewPeriod({period:'month',month:d.toISOString().slice(0,7)},reference);
}
export function reviewMatches(row,p){return row.periodKey===p.key||p.period==='year'&&(!row.period||row.period==='year')&&Number(row.year)===p.year;}

// Calendar days are stable for immutable ledger rows across period switches.
const postingDays=new WeakMap();
export function postingDay(log){
  if(!log?.occurredAt)return '';
  const prior=postingDays.get(log);
  if(prior?.at===log.occurredAt)return prior.day;
  const value=financeDay(log.occurredAt);
  const day=validReviewDay(value)?value:'';
  postingDays.set(log,{at:log.occurredAt,day});
  return day;
}

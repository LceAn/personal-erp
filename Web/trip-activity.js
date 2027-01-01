// Booking, service and refund days often belong to three different periods.
// Group by the original transaction, then use every posting's own ledger day.
// No persisted roll-ups or synthetic entries. A reopened period is live.
import {summarizeLogs,roundMoney} from './model.js?v=20270101.12';
import {tripLedgerIndex} from './trip-ledger.js?v=20270101.12';
import {tripReceiptBook} from './trip-receipts.js?v=20270101.12';
import {validReviewDay,postingDay as dayOf} from './review-period.js?v=20270101.12';

export function tripOrigin(state,log){
  if(!log)return;
  const payment=log.kind==='expense'?log:log.kind==='purchaseRefund'?
    tripLedgerIndex(state).purchases.get(log.refundOfID):null;
  if(!payment?.tripID)return;
  const trip=state.trips?.find(t=>t.id===payment.tripID);
  if(!trip)return;
  const id=trip.spendLinks?.find(l=>l.logID===payment.id)?.visitID;
  const visit=id&&trip.routeStops?.find(v=>v.visitID===id);
  return {trip,payment,visit:visit||null};
}

// Use the same reference set for a trip's details, review and ledger filter.
// Stale URLs must stay empty instead of quietly showing the whole ledger.
export function tripPostings(state,tripID,{from='',to='',visitID=''}={}){
  const trip=tripID&&state.trips?.find(t=>t.id===tripID);
  if(!trip||visitID&&!trip.routeStops?.some(s=>s.visitID===visitID))return [];
  const {ledger}=tripLedgerIndex(state);
  const selected=visitID?new Set((trip.spendLinks||[]).filter(s=>s.visitID===visitID).map(s=>s.logID)):null;
  return (ledger.get(tripID)||[]).filter(row=>{
    if(selected&&!selected.has(row.kind==='purchaseRefund'?row.refundOfID:row.id))return false;
    if(!from&&!to)return true;
    const day=dayOf(row);
    return day&&(!from||from<=day)&&(!to||day<=to);
  });
}

const zero=()=>({expense:0,refunded:0,paid:0,logCount:0});
function totals(state,items){
  if(!items.length)return zero();
  const {expense,refunded,logCount}=summarizeLogs(state,items);
  return {expense,refunded,paid:roundMoney(expense+refunded),logCount};
}
export function tripActivity(state,{start,cutoff,today}){
  const rows=[],all=[];
  const empty={rows,summary:zero(),pending:0};
  if(!state.trips?.length||!state.logs?.length||!start||!cutoff||start>cutoff)return empty;
  const {ledger}=tripLedgerIndex(state);
  const inPeriod=day=>day>=start&&day<=cutoff;
  const checks=new Map();
  for(const check of tripReceiptBook(state,today).pending){
    // Show outstanding checks only for actual candidate payments in scope.
    // Multiple candidate ticket prices can never enter the period totals.
    if(!check.candidates.some(c=>inPeriod(dayOf(c.log))))continue;
    if(!checks.has(check.trip.id))checks.set(check.trip.id,[]);
    checks.get(check.trip.id).push(check.ticket.id);
  }
  let pending=0;
  for(const trip of state.trips){
    const {id,startDate,endDate}=trip;
    const open=checks.get(id)||[],history=ledger.get(id);
    if(!open.length&&!history?.length)continue;
    const status=trip.status==='archived'?trip.archivedFrom:trip.status;
    const completed=status==='completed'&&validReviewDay(endDate)&&inPeriod(endDate);
    const current=[],before=[];
    let first='',last='',prepaid=0,lateRefunds=0;
    for(const log of history||[]){
      const day=dayOf(log);
      if(!day||day>cutoff)continue;
      if(!first||day<first)first=day;
      if(day>last)last=day;
      if(day<start){before.push(log);continue;}
      current.push(log);
      if(log.kind==='expense'&&startDate&&day<startDate)prepaid++;
      if(log.kind==='purchaseRefund'&&endDate&&day>endDate)lateRefunds++;
    }
    if(!current.length&&!open.length&&!(completed&&before.length))continue;
    const period=totals(state,current);
    const cumulative=before.length?totals(state,before.concat(current)):period;
    const budget=Number(trip.budget)>0?Number(trip.budget):null;
    const over=budget&&cumulative.logCount?Math.max(0,roundMoney(cumulative.expense-budget)):0;
    for(const log of current)all.push(log);
    pending+=open.length;
    rows.push({id,title:trip.title,startDate,endDate,status,first,last,period,cumulative,prepaid,lateRefunds,
      completed,open,budget,over,earlier:before.length,sortDay:completed&&endDate>last?endDate:last});
  }
  rows.sort((a,b)=>Number(!!b.open.length)-Number(!!a.open.length)||b.sortDay.localeCompare(a.sortDay)||
    (a.id<b.id?-1:a.id>b.id?1:0));
  return {rows,pending,summary:totals(state,all)};
}

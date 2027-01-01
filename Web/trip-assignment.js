// Stable visit IDs describe where a purchase belongs. They never set a
// posting time and a standalone station assignment never moves money.
import {tripLedgerIndex,tripEvent} from './trip-ledger.js?v=20270101.12';
import {tripSnapshot} from './trip-receipts.js?v=20270101.12';
import {logSnapshot} from './ledger-activity.js?v=20270101.12';

export function visitStamp(trip,id){
  const v=id&&trip?.routeStops?.find(s=>s.visitID===id);
  if(!v)return '';
  return JSON.stringify([trip.id,trip.title,trip.status,trip.startDate,trip.endDate,v.visitID,v.name,v.day,
    v.time,v.stay,v.mode,v.lat,v.lng]);
}
export const entryVisit=(trip,visitID)=>({visitID,expected:visitStamp(trip,visitID)});

// Called on the isolated working copy inside applyLog, before any balance
// or co-owned record is committed. A late edit to the itinerary fails closed.
export function attachEntryVisit(next,item,input,fail){
  const choice=input.tripVisit;
  if(choice===undefined)return;
  const trip=item.tripID&&next.trips.find(t=>t.id===item.tripID);
  if(!trip||item.kind!=='expense'||input.importKey||!['planned','booked','travelling','completed'].includes(trip.status))
    fail('请选择可登记开销的旅行');
  if(trip.receiptHistory?.some(e=>e.logID===item.id&&['postedAtVisit','removed'].includes(e.action)))
    fail('这笔开销已删除，请在回收站核对');
  const id=choice?.visitID;
  if(typeof id!=='string'||!id||!choice.expected||visitStamp(trip,id)!==choice.expected)
    fail('站点或日期已变化，请刷新后重新选择');
  const spendLinks=[...(trip.spendLinks||[]).filter(s=>s.logID!==item.id),{logID:item.id,visitID:id}];
  const row=tripEvent(trip,{spendLinks},{action:'postedAtVisit',logID:item.id,visitID:id});
  next.trips=next.trips.map(t=>t===trip?row:t);
}

export function tripPaymentEvidence(state,log){
  if(!log)return '';
  const refunds=tripLedgerIndex(state).refunds.get(log.id)||[];
  const accounts=log.entries.map(line=>{
    const a=state.accounts.find(a=>a.id===line.accountID);
    return [a?.id,a?.name,a?.kind,a?.currency,a?.lastFour,a?.status,!!a?.archived];
  });
  return JSON.stringify([log.importKey,log.statementMemo,accounts,refunds.map(logSnapshot).sort()]);
}

export function visitRequest(state,trip,log,visitID='',remove=false){
  return {recordType:'tripLogLink',tripID:remove?'':trip.id,logID:log.id,expectedTrip:log.tripID||'',
    visitID:remove?'':visitID,expectedJourney:tripSnapshot(trip),expectedLog:logSnapshot(log),
    expectedPayment:tripPaymentEvidence(state,log)};
}

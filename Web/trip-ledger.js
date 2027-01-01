// A trip can include advance purchases and refunds months after the return.
// Index by the original expense, preserving the order of the ledger.
import {withReceiptEvent} from './recurring-match.js?v=20270101.12';

const indices=new WeakMap();
const push=(map,id,row)=>{
  if(!map.has(id))map.set(id,[]);
  map.get(id).push(row);
};
export function tripLedgerIndex(state){
  const logs=state.logs||[];
  const cached=indices.get(logs);
  if(cached?.size===logs.length)return cached;
  const purchases=new Map(),payments=new Map(),ledger=new Map(),refunds=new Map();
  for(const log of logs){
    if(log.kind==='expense'){
      purchases.set(log.id,log);
      if(log.tripID)push(payments,log.tripID,log);
    }else if(log.kind==='purchaseRefund'&&log.refundOfID)push(refunds,log.refundOfID,log);
  }
  for(const log of logs){
    const original=log.kind==='expense'?log:log.kind==='purchaseRefund'?purchases.get(log.refundOfID):null;
    if(original?.tripID)push(ledger,original.tripID,log);
  }
  const value={size:logs.length,purchases,ledger,payments,refunds};
  indices.set(logs,value);
  return value;
}
export const tripLedger=(state,id)=>tripLedgerIndex(state).ledger.get(id)||[];
export const ticketStamp=t=>t?JSON.stringify([t.mode,t.code,t.departAt,t.arriveAt,t.from,t.to,t.price]):'';
const stopStamp=v=>v?JSON.stringify([v.visitID,v.name,v.day]):'';
export function clearTicket(t){
  const {receiptMatch,...item}=t;
  return {...item,logID:''};
}
export function tripEvent(trip,patch,event){
  const row=withReceiptEvent(trip,patch,event);
  return {...row,updatedAt:row.receiptHistory[0].at,planVersion:(trip.planVersion||0)+1};
}

// Remove *all* pointers to a removed expense, including legacy pointers on
// tickets which have no reverse link. A bounded receipt history is sufficient
// for undo. A replacement ticket, stop or payment must never be overwritten.
export function dropTripExpenses(state,removed,action='removed'){
  if(!removed.size||!state.trips?.length)return state;
  let changed=false;
  const trips=state.trips.map(trip=>{
    const ids=new Set();
    for(const t of trip.tickets||[])if(t.logID&&removed.has(t.logID))ids.add(t.logID);
    for(const s of trip.spendLinks||[])if(removed.has(s.logID))ids.add(s.logID);
    if(!ids.size)return trip;
    changed=true;
    const patch={tickets:(trip.tickets||[]).map(t=>ids.has(t.logID)?clearTicket(t):t),
      spendLinks:(trip.spendLinks||[]).filter(s=>!ids.has(s.logID))};
    if(action==='legacy')return {...trip,...patch};
    let result=trip;
    for(const logID of ids){
      const ticket=trip.tickets?.find(t=>t.logID===logID);
      const visitID=trip.spendLinks?.find(s=>s.logID===logID)?.visitID;
      const stop=visitID&&trip.routeStops?.find(v=>v.visitID===visitID);
      const event={action,logID,ticketID:ticket?.id,visitID};
      if(action==='removed'){
        event.entryID=removed.get(logID)?.entries?.[0]?.id;
        if(ticket){event.ticketStamp=ticketStamp(ticket);event.receiptMatch=ticket.receiptMatch;}
        if(stop)event.stopStamp=stopStamp(stop);
      }
      result=tripEvent(result,patch,event);
    }
    return result;
  });
  return changed?{...state,trips}:state;
}
export function restoreTripExpense(state,log){
  if(!log.tripID||log.kind!=='expense')return state;
  const trip=state.trips.find(t=>t.id===log.tripID);
  const event=trip?.receiptHistory?.find(e=>e.logID===log.id);
  if(event?.action!=='removed'||!event.entryID||event.entryID!==log.entries[0]?.id)return state;
  const ticket=event.ticketID&&trip.tickets?.find(t=>t.id===event.ticketID);
  const visit=event.visitID&&trip.routeStops?.find(v=>v.visitID===event.visitID);
  const linkTicket=ticket&&!ticket.logID&&ticketStamp(ticket)===event.ticketStamp&&
    !state.trips.some(t=>t.tickets?.some(r=>r.logID===log.id));
  const linkVisit=visit&&stopStamp(visit)===event.stopStamp&&!trip.spendLinks?.some(s=>s.logID===log.id);
  const patch={};
  if(linkTicket)patch.tickets=trip.tickets.map(t=>t===ticket?{...t,logID:log.id,receiptMatch:event.receiptMatch}:t);
  if(linkVisit)patch.spendLinks=[...(trip.spendLinks||[]),{logID:log.id,visitID:visit.visitID}];
  const partial=(event.ticketID&&!linkTicket)||(event.visitID&&!linkVisit);
  const updated=tripEvent(trip,patch,{action:partial?'restoredPartial':'restored',logID:log.id,
    ticketID:event.ticketID,visitID:event.visitID});
  return {...state,trips:state.trips.map(t=>t===trip?updated:t)};
}

// Upgrade only broken pointers. Do not infer a trip or an amount from a ticket.
export function repairTripPointers(state){
  const ids=new Map();
  for(const trip of state.trips||[]){
    for(const t of trip.tickets||[])if(t.logID)ids.set(t.logID,null);
    for(const s of trip.spendLinks||[])if(s.logID)ids.set(s.logID,null);
  }
  if(!ids.size)return;
  for(const log of state.logs||[])if(log.kind==='expense')ids.delete(log.id);
  if(ids.size)state.trips=dropTripExpenses(state,ids,'legacy').trips;
}

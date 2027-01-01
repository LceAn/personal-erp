// Ticket prices are estimates, never journal entries. Only connect an actual
// payment. A receipt can cover one ticket and one journey, whichever came first.
import {addFinanceDays,financeDay} from './recurrence.js?v=20270101.12';
import {logSnapshot} from './ledger-activity.js?v=20270101.12';
import {billingAccount,currencyCode} from './billing-sources.js?v=20270101.12';
import {tripLedgerIndex,tripEvent,ticketStamp,clearTicket} from './trip-ledger.js?v=20270101.12';

const active=t=>['planned','booked','travelling','completed'].includes(t.status);
const cents=value=>Math.round(Number(value)*100);
const normal=value=>String(value||'').normalize('NFKC').toUpperCase().trim();
const endpoint=value=>normal(value).replace(/\s/gu,'').replace(/(?:火车站|车站|站)$/u,'');
const validDay=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const receiptCodes=/(?:^|[^A-Z0-9])([GDCZTKSLY]\d{1,4}|(?:[A-Z]{2}|\d[A-Z]|[A-Z]\d)\d{3,4})(?![A-Z0-9])/gu;
const transport=/车票|火车|客票|铁路|高铁|动车|机票|航班|航空|12306|\b(?:TRAIN|RAIL|FLIGHT|AIRLINES?)\b/u;
const anyCode=t=>t.mode==='rail'?/^[GDCZTKSLY]\d{1,4}$/.test(t.code):
  t.mode==='flight'&&/^(?:[A-Z]{2}|\d[A-Z]|[A-Z]\d)\d{3,4}$/.test(t.code);
const dayOf=t=>String(t.departAt||'').slice(0,10);
const moneyLog=(log,a)=>{
  const line=log.entries?.[0],value=line?.monetaryDelta*(a?.kind==='creditCard'?1:-1);
  return log.entries?.length===1&&Number.isFinite(value)&&value>0&&!line.benefitID?cents(value):0;
};
const add=(map,key,row)=>{
  if(!map.has(key))map.set(key,[]);
  map.get(key).push(row);
};
const keyed=(t,l)=>JSON.stringify([t.id,l.id]);
export const ticketMode=t=>t?.receiptMatching==='exact'?'exact':'review';
export function tripSnapshot(trip){
  if(!trip)return '';
  return JSON.stringify([trip.id,trip.title,trip.status,trip.startDate,trip.endDate,ticketMode(trip),
    trip.planVersion||0,trip.receiptRevision||0,(trip.tickets||[]).map(t=>[t.id,t.logID,ticketStamp(t),!!t.matchPaused]),
    (trip.routeStops||[]).map(v=>[v.visitID,v.day,v.name]),(trip.spendLinks||[]).map(v=>[v.logID,v.visitID])]);
}
export function suggestedVisit(trip,ticket){
  const day=String(ticket.arriveAt||ticket.departAt||'').slice(0,10),to=endpoint(ticket.to);
  if(!validDay(day)||to.length<2)return '';
  const visits=(trip.routeStops||[]).filter(v=>v.visitID&&v.day===day&&endpoint(v.name)===to);
  return visits.length===1?visits[0].visitID:'';
}
// Reject everyday receipts before normalizing text, allocating match arrays
// or formatting dates. Full-width codes must still reach Unicode normalization.
const possible=/[A-ZＡ-Ｚａ-ｚ][0-9０-９]|车票|火车|客票|铁路|高铁|动车|机票|航班|航空|12306|TRAIN|RAIL|FLIGHT|AIRLINE|[\uFF00-\uFFEF]/i;
const worthChecking=log=>possible.test(log.title)||log.memo&&possible.test(log.memo)||
  log.counterparty&&log.counterparty!==log.title&&possible.test(log.counterparty);
const evidenceCache=new WeakMap();
function describe(log){
  const prior=evidenceCache.get(log);
  if(prior)return prior;
  const text=[log.title,log.memo,log.counterparty].map(normal).join('\n');
  const codes=[...new Set(Array.from(text.matchAll(receiptCodes),m=>m[1]))];
  const parts=text.split('\n').map(s=>s.replace(/\s+/gu,''));
  const dates=[...text.matchAll(/(?:^|\D)(20\d{2})[-/.年](\d{1,2})[-/.月](\d{1,2})(?=\D|$)/gu)]
    .map(([,y,m,d])=>y+'-'+m.padStart(2,'0')+'-'+d.padStart(2,'0'));
  const data={codes,parts,rail:transport.test(text),dates};
  evidenceCache.set(log,data);return data;
}
function check(trip,ticket,log,account,refunds,today){
  const depart=dayOf(ticket),info=describe(log),paid=log.occurredAt?financeDay(log.occurredAt):'',amount=moneyLog(log,account);
  if(!paid||!validDay(depart)||paid>today||paid>depart||paid<addFinanceDays(depart,-180)||!amount||
    !account||log.mealCardID||currencyCode(account.currency)!=='CNY')return null;
  const refunded=refunds.reduce((sum,r)=>sum+cents(Math.abs(r.entries?.[0]?.monetaryDelta||0)),0);
  if(refunded>=amount)return null;
  const from=endpoint(ticket.from),to=endpoint(ticket.to);
  const specific=from.length>1&&to.length>1&&!from.includes(to)&&!to.includes(from);
  const direction=specific&&info.parts.some(p=>p.includes(from)&&p.indexOf(to)>p.indexOf(from));
  const equal=cents(ticket.price)===amount;
  const coded=anyCode(ticket)&&info.codes.includes(ticket.code);
  if(!(coded&&(direction||info.rail)||direction&&info.rail&&equal))return null;
  const problem=!coded?'route':info.codes.length!==1?'codes':!direction?'direction':
    info.dates.some(d=>d!==depart)||!trip.startDate||depart<trip.startDate||trip.endDate&&depart>trip.endDate?'dates':
    !equal?'price':refunds.length?'refund':!billingAccount(account)||log.installmentTerms||log.cardInstallmentTerms||
    log.renewalReceipt||log.commitmentID||log.hobbyID||log.purchaseAutomation?.profileID||log.tripID?'assigned':
    ticket.matchPaused?'paused':'exact';
  return {trip,ticket,log,paid,account,refunds,refunded:refunded/100,net:(amount-refunded)/100,
    reason:problem,visitID:suggestedVisit(trip,ticket)};
}

const cache=new WeakMap();
export function tripReceiptBook(state,today=financeDay()){
  const prior=cache.get(state);
  if(prior&&prior.today===today&&prior.trips===state.trips&&prior.logs===state.logs&&
    prior.accounts===state.accounts&&prior.n===state.logs?.length)return prior.value;
  const byTrip=new Map(),byLog=new Map(),byCode=new Map(),byPrice=new Map(),taken=new Set(),pending=[],byImport=new Map();
  const accounts=new Map((state.accounts||[]).map(a=>[a.id,a]));
  const lookup=state.trips?.some(t=>t.tickets?.length)?tripLedgerIndex(state):null;
  const rows=[];
  for(const trip of state.trips||[]){
    for(const ticket of trip.tickets||[]){
      if(!ticket.id)continue;
      const linked=lookup.purchases.get(ticket.logID);
      const row={trip,ticket,linked,refunds:lookup.refunds.get(ticket.logID)||[],candidates:[],ignored:[]};
      add(byTrip,trip.id,row);rows.push(row);
      if(ticket.logID){
        taken.add(ticket.logID);
        add(byLog,ticket.logID,row);
      }else if(active(trip)&&validDay(dayOf(ticket))){
        if(anyCode(ticket))add(byCode,ticket.code,row);
        if(cents(ticket.price)>0)add(byPrice,cents(ticket.price),row);
      }
    }
  }
  if(byCode.size||byPrice.size){
    const ignored=new Map();
    for(const [id,items] of byTrip)ignored.set(id,new Set((items[0].trip.ticketDismissals||[]).map(r=>JSON.stringify([r.ticketID,r.logID]))));
    for(const log of lookup.purchases.values()){
      if(taken.has(log.id)||log.mealCardID||log.noTripMatch||!worthChecking(log))continue;
      const account=accounts.get(log.entries?.[0]?.accountID),info=describe(log);
      const pool=new Set();
      for(const code of info.codes)for(const row of byCode.get(code)||[])pool.add(row);
      if(info.rail)for(const row of byPrice.get(moneyLog(log,account))||[])pool.add(row);
      for(const row of pool){
        const {trip,ticket}=row;
        if(log.tripID&&log.tripID!==trip.id)continue;
        const item=check(trip,ticket,log,account,lookup.refunds.get(log.id)||[],today);
        if(!item)continue;
        if(ignored.get(trip.id).has(keyed(ticket,log))){row.ignored.push(item);continue;}
        row.candidates.push(item);add(byLog,log.id,row);
      }
    }
  }
  for(const row of rows){
    if(!row.candidates.length)continue;
    pending.push(row);
    const batches=new Set();
    for(const item of row.candidates){
      const log=item.log,batch=log.statementBatch||log.statementReceipt?.batchID;
      if(batch)batches.add(batch);
      if(item.reason==='exact'&&(row.candidates.length>1||byLog.get(log.id)?.length!==1))item.reason='multiple';
      item.ready=item.reason==='exact';
    }
    for(const id of batches)add(byImport,id,row);
  }
  pending.sort((a,b)=>dayOf(b.ticket).localeCompare(dayOf(a.ticket)));
  const value={byTrip,byLog,pending,byImport};
  cache.set(state,{logs:state.logs,n:state.logs?.length,accounts:state.accounts,trips:state.trips,today,value});
  return value;
}

function replaceTrip(state,updated){
  return {...state,trips:state.trips.map(t=>t.id===updated.id?updated:t)};
}
const hold=(list,ticketID,logID)=>list?.filter(d=>!(d.ticketID===ticketID&&d.logID===logID))||[];
function evidence(state,row,log){
  const a=state.accounts.find(a=>a.id===log.entries?.[0]?.accountID);
  const refunds=tripLedgerIndex(state).refunds.get(log.id)||[];
  const candidate=[...row.candidates,...row.ignored].find(c=>c.log.id===log.id);
  return JSON.stringify([logSnapshot(log),log.importKey,[a?.id,a?.name,a?.currency,a?.status,a?.kind,a?.lastFour,!!a?.archived],
    refunds.map(logSnapshot).sort(),candidate?.reason||'']);
}

function connect(state,matches,action,operation){
  if(!matches.length)return state;
  const trips=new Map(),links=new Map();
  for(const {trip:source,ticket,log,visitID} of matches){
    const trip=trips.get(source.id)||source;
    const assigned=trip.spendLinks?.find(s=>s.logID===log.id);
    const patch={};
    const match={mode:action,ownsTrip:!log.tripID};
    if(visitID&&!assigned){
      match.visitID=visitID;
      patch.spendLinks=[...(trip.spendLinks||[]),{visitID,logID:log.id}];
    }
    patch.tickets=trip.tickets.map(t=>t.id===ticket.id?{...t,logID:log.id,matchPaused:false,receiptMatch:match}:t);
    if(!log.tripID)links.set(log.id,trip.id);
    trips.set(trip.id,tripEvent(trip,patch,{action,operation,logID:log.id,ticketID:ticket.id,visitID}));
  }
  return {...state,trips:state.trips.map(t=>trips.get(t.id)||t),logs:links.size?
    state.logs.map(log=>links.has(log.id)?{...log,tripID:links.get(log.id)}:log):state.logs};
}
export const automaticTickets=state=>state.trips?.some(t=>active(t)&&ticketMode(t)==='exact'&&t.tickets?.some(r=>!r.logID&&!r.matchPaused));
// See the entire batch before matching, including collisions with older
// expenses and tickets from trips whose owner chose manual review.
export function matchTripReceipts(state,logIDs,changed){
  if(!automaticTickets(state)||!logIDs?.size&&!changed)return state;
  const matches=[];
  for(const row of tripReceiptBook(state).pending){
    if(ticketMode(row.trip)!=='exact'||!row.candidates[0]?.ready)continue;
    const item=row.candidates[0];
    if(logIDs?.has(item.log.id)||changed?.tripID===row.trip.id&&changed.ticketID===row.ticket.id)matches.push(item);
  }
  return connect(state,matches,'automatic');
}
export function ticketRequest(state,trip,action,id,{ticketID,logID,mode,visitID}={}){
  const base={recordType:'tripReceipt',id,action,tripID:trip.id,expectedTrip:tripSnapshot(trip)};
  if(action==='mode')return {...base,mode};
  const row=tripReceiptBook(state).byTrip.get(trip.id)?.find(r=>r.ticket.id===ticketID);
  const log=tripLedgerIndex(state).purchases.get(logID);
  return {...base,ticketID,logID,visitID:visitID||'',expectedLog:row&&log?evidence(state,row,log):''};
}
const equalID=(a,b)=>(a||'')===(b||'');
export function tripConfirmed(trip,input){
  return trip?.receiptHistory?.some(e=>e.operation===input.id&&e.action===input.action&&
    ['logID','ticketID','mode','visitID'].every(k=>equalID(e[k],input[k])));
}
function release(state,row,action,operation){
  const {trip,ticket,linked:log}=row;
  const assignment=trip.spendLinks?.find(s=>s.logID===log.id);
  const owned=ticket.receiptMatch?.ownsTrip&&(!assignment||assignment.visitID===ticket.receiptMatch?.visitID);
  const tickets=trip.tickets.map(t=>t===ticket?{...clearTicket(t),matchPaused:true}:t);
  const patch={tickets};
  if(owned&&assignment)patch.spendLinks=trip.spendLinks.filter(s=>s!==assignment);
  const next=replaceTrip(state,tripEvent(trip,patch,{action,operation,logID:log.id,ticketID:ticket.id,keptTrip:!owned}));
  if(!owned)return next;
  const {tripID,...payment}=log;
  return {...next,logs:next.logs.map(l=>l===log?payment:l)};
}
export function applyTripReceipt(state,input,fail){
  const {action,id,mode,tripID,ticketID,logID,visitID}=input;
  const trip=state.trips?.find(t=>t.id===tripID);
  if(!trip||typeof id!=='string'||!id.trim()||id.length>180)fail('请重新选择要核对的行程');
  if(tripConfirmed(trip,input))return state;
  if(trip.receiptHistory?.some(e=>e.operation===id))fail('同一请求不能用于不同的票据操作');
  if(!active(trip)||tripSnapshot(trip)!==input.expectedTrip)fail('行程或票据已变化，请刷新后重新核对');
  const event={action,operation:id};
  if(action==='mode'){
    if(!['exact','review'].includes(mode)||ticketMode(trip)===mode||logID||ticketID||visitID)fail('请选择新的票据核对方式');
    return replaceTrip(state,tripEvent(trip,{receiptMatching:mode},{...event,mode}));
  }
  const row=tripReceiptBook(state).byTrip.get(tripID)?.find(r=>r.ticket.id===ticketID);
  const log=tripLedgerIndex(state).purchases.get(logID);
  if(mode||!row||!log||evidence(state,row,log)!==input.expectedLog)fail('付款或退款已变化，请刷新后重新核对');
  if(action==='unlink'&&row.linked===log&&log.tripID===tripID&&!visitID)return release(state,row,'unlink',id);
  const matches=action==='restore'?row.ignored:row.candidates;
  const item=matches.find(c=>c.log===log);
  if(!item||row.ticket.logID||!['confirm','ignore','restore'].includes(action))fail('票据归属已变化，请重新核对');
  if(action==='confirm'){
    const prior=trip.spendLinks?.find(s=>s.logID===logID);
    if(visitID&&(visitID!==item.visitID||prior&&prior.visitID!==visitID))fail('路线站点已更新，请重新核对');
    return connect(state,[{...item,visitID:visitID||''}],action,id);
  }
  if(visitID)fail('请重新选择要核对的行程');
  const ticketDismissals=hold(trip.ticketDismissals,ticketID,logID);
  if(action==='ignore')ticketDismissals.unshift({ticketID,logID});
  return replaceTrip(state,tripEvent(trip,{ticketDismissals:ticketDismissals.slice(0,200)},{...event,logID,ticketID}));
}

// A later refund follows the original transaction. Changing the evidence
// behind an automatic match instead reopens it, without moving a manual link.
export function recheckTripLog(state,log,previous){
  if(!log?.tripID||log.kind!=='expense')return state;
  const trip=state.trips.find(t=>t.id===log.tripID);
  const ticket=trip?.tickets?.find(t=>t.logID===log.id&&t.receiptMatch?.mode==='automatic');
  if(!ticket)return state;
  const account=state.accounts.find(a=>a.id===log.entries?.[0]?.accountID);
  // Manual postings default counterparty to the entered title. That copy is
  // not independent support when the title is corrected. Preserve bank data.
  const copied=!log.importKey&&previous?.title===previous?.counterparty&&previous?.title!==log.title&&
    log.counterparty===previous?.counterparty;
  const item=check(trip,ticket,{...log,tripID:'',counterparty:copied?'':log.counterparty},account,[],financeDay());
  return item?.reason==='exact'?state:release(state,{trip,ticket,linked:log},'changed');
}
export function afterTripChange(before,next,input,id){
  const {recordType,ticketID,logID}=input;
  if(recordType==='tripLogLink'){
    const prev=before.logs.find(l=>l.id===logID);
    const trip=next.trips.find(t=>t.id===prev?.tripID);
    const old=before.trips.find(t=>t.id===prev?.tripID)?.tickets?.find(t=>t.logID===logID);
    if(!old||!trip){
      const changed=next.trips.find(t=>t.id===(input.tripID||prev?.tripID));
      if(!changed)return next;
      const action=!input.tripID?'detached':input.visitID?'assigned':'tripOnly';
      return replaceTrip(next,tripEvent(changed,{},{action,logID,visitID:input.visitID||''}));
    }
    const unlink=trip.id!==input.tripID;
    const tickets=trip.tickets.map(t=>t.id!==old.id?t:unlink?{...clearTicket(t),matchPaused:true}:
      {...t,receiptMatch:{mode:'manual',ownsTrip:false}});
    return replaceTrip(next,tripEvent(trip,{tickets},{action:unlink?'detached':input.visitID?'assigned':'tripOnly',logID,ticketID:old.id,visitID:input.visitID||''}));
  }
  const trip=next.trips.find(t=>t.id===id);
  const previous=before.trips.find(t=>t.id===id);
  const old=previous?.tickets?.find(t=>t.id===ticketID);
  if(recordType==='tripTicketDelete'){
    if(!old?.logID)return next;
    return replaceTrip(next,tripEvent(trip,{},{action:'ticketDeleted',ticketID,logID:old.logID}));
  }
  const ticket=ticketID?trip.tickets.find(t=>t.id===ticketID):trip.tickets.at(-1);
  if(!ticket)return next;
  if(old?.logID&&ticket.logID===old.logID){
    if(ticketStamp(ticket)===ticketStamp(old))return next;
    if(old.receiptMatch?.mode==='automatic'){
      const linked=next.logs.find(l=>l.id===old.logID);
      if(linked)return release(next,{trip,ticket,linked},'changed');
    }
    return next;
  }
  if(ticket.logID||old?.logID){
    const tickets=trip.tickets.map(t=>t!==ticket?t:t.logID?{...t,matchPaused:false,receiptMatch:{mode:'manual',ownsTrip:false}}:
      {...clearTicket(t),matchPaused:true});
    return replaceTrip(next,tripEvent(trip,{tickets},{action:ticket.logID?'manual':'unlink',
      ticketID:ticket.id,logID:ticket.logID||old?.logID,keptTrip:!!old?.logID}));
  }
  return matchTripReceipts(next,null,{tripID:trip.id,ticketID:ticket.id});
}

// Use the exact same one-to-one matcher in the import preview. Synthetic
// entries are confined to this projection; the request carries only IDs and
// the expected itinerary and the store derives the candidates again.
export function previewAutoTickets(state,rows){
  const result=new Map();
  if(!automaticTickets(state)||!rows.length)return result;
  const cards=new Set(state.accounts.filter(a=>a.kind==='creditCard').map(a=>a.id));
  const seen=new Set(state.logs.map(log=>log.id));
  const items=rows.filter(r=>r.direction==='支出').map((r,i)=>{
    let id='ticket-preview-'+i;
    while(seen.has(id))id+='-';
    return {id,importKey:r.importKey,occurredAt:r.occurredAt,kind:'expense',
      title:String(r.counterparty||'账单支出').slice(0,200),counterparty:String(r.counterparty||'').slice(0,200),
      memo:[r.memo,r.payMethod?'支付方式 '+r.payMethod:''].filter(Boolean).join(' · ').slice(0,500),
      entries:[{accountID:r.accountID,monetaryDelta:(cards.has(r.accountID)?1:-1)*Number(r.amount)}]};
  });
  const incoming=new Set(items);
  for(const row of tripReceiptBook({...state,logs:[...state.logs,...items]}).pending){
    const item=row.candidates[0];
    if(item.ready&&ticketMode(row.trip)==='exact'&&incoming.has(item.log))result.set(item.log.importKey,item);
  }
  return result;
}
export function ticketExpectation({trip,ticket}){
  return {tripID:trip.id,ticketID:ticket.id,expectedTrip:tripSnapshot(trip)};
}
export function verifyExpectedTickets(state,next,added,fail){
  const desired=new Map();
  for(const [key,r] of added)if(r.expectedTicket)desired.set(key,r.expectedTicket);
  if(!desired.size)return;
  const originals=new Map(state.trips.map(t=>[t.id,t]));
  const found=new Map();
  for(const trip of next.trips)for(const ticket of trip.tickets||[]){
    if(ticket.logID&&ticket.receiptMatch?.mode==='automatic')found.set(ticket.logID,{trip,ticket});
  }
  for(const log of next.logs){
    if(!desired.has(log.importKey))continue;
    const request=desired.get(log.importKey),hit=found.get(log.id);
    if(!hit||hit.trip.id!==request.tripID||hit.ticket.id!==request.ticketID||
      tripSnapshot(originals.get(request.tripID))!==request.expectedTrip)fail('票据匹配条件已变化，请重新核对本批账单');
    desired.delete(log.importKey);
  }
  if(desired.size)fail('票据匹配条件已变化，请重新核对本批账单');
}

// The ordinary Web editor also works offline. Its entity ID is the trip ID,
// so keep a separate operation ID for replay after a lost acknowledgement.
const editID=input=>input.recordType==='tripLogLink'?input.tripID||input.expectedTrip:input.id;
export function priorTripEdit(state,input,fail){
  const operation=input.tripOperation;
  if(operation===undefined)return false;
  if(typeof operation!=='string'||!operation.trim()||operation.length>180)fail('请重新选择要核对的行程');
  const trip=state.trips?.find(t=>t.id===editID(input));
  const previous=trip?.recentEdits?.find(e=>e.operation===operation);
  if(!previous)return false;
  if(previous.type!==input.recordType||!['ticketID','logID','tripID','visitID'].every(k=>equalID(input[k],previous[k])))
    fail('同一请求不能用于不同的票据操作');
  return true;
}
export function rememberTripEdit(state,input){
  if(!input.tripOperation)return state;
  const {tripOperation:operation,recordType:type,tripID,ticketID,logID,visitID}=input;
  const trip=state.trips?.find(t=>t.id===editID(input));
  if(!trip)return state;
  const recentEdits=[{operation,type,tripID,ticketID,logID,visitID},...(trip.recentEdits||[])].slice(0,60);
  return replaceTrip(state,{...trip,recentEdits});
}

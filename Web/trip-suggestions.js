import {ledgerWindow,summarizeLogs} from './model.js?v=20270101.12';
import {tripLedgerIndex} from './trip-ledger.js?v=20270101.12';
import {entryVisit} from './trip-assignment.js?v=20270101.12';
import {postingDay} from './review-period.js?v=20270101.12';
import {localText as say} from './locale.js?v=20270101.12';

const open=t=>['planned','booked','travelling','completed'].includes(t?.status);
const folded=v=>String(v||'').normalize('NFKC').toLowerCase().replace(/[\s·•,，。:：()（）\[\]【】]/gu,'');
function placeKey(v){
  const value=folded(v.name);
  if(!v.visitID||!v.day||[...value].length<3||!/\p{L}/u.test(value))return '';
  if(/^(?:出发地|目的地|停车场|服务区|火车站|高铁站|飞机场|市中心|酒店入住|公交车|地铁站|restroom|airport|restaurant|hotel|station)$/u.test(value))return '';
  return value;
}
function datedPlaces(state,start,end){
  const all=new Map();
  for(const trip of state.trips||[]){
    if(!open(trip))continue;
    for(const visit of trip.routeStops||[]){
      if(!visit.day||visit.day<start||visit.day>end)continue;
      const key=placeKey(visit);
      if(!key)continue;
      if(!all.has(visit.day))all.set(visit.day,[]);
      all.get(visit.day).push({trip,visit,key});
    }
  }
  return all;
}

export function paymentBreakdown(state,log){
  const refunds=tripLedgerIndex(state).refunds.get(log.id)||[];
  const {expense:amount,refunded}=summarizeLogs(state,[log,...refunds]);
  return {amount,refunded};
}

// A place suggestion is a shortcut for explicit confirmation, never an
// automatic allocation. Same-day purchases alone stay behind a disclosure.
export function tripSuggestions(state,trip){
  const start=trip?.startDate;
  if(!start||!open(trip))return [];
  const end=trip.endDate||(trip.routeStops||[]).map(v=>v.day||'').sort().at(-1)||start;
  const names=datedPlaces(state,start,end),rows=[];
  for(const log of ledgerWindow(state,start,end)){
    if(log.kind!=='expense'||log.tripID)continue;
    const paid=postingDay(log),{amount,refunded}=paymentBreakdown(state,log);
    const fields=[log.title,log.counterparty,log.statementMemo,log.memo].map(folded);
    const hits=(names.get(paid)||[]).filter(p=>fields.some(text=>text.includes(p.key)));
    const local=hits.filter(h=>h.trip.id===trip.id);
    const unambiguous=local.length===1&&hits.length===1;
    const visit=unambiguous&&!log.commitmentID&&!log.renewalReceipt&&!log.noTripMatch&&!log.mealCardID&&amount>0?local[0].visit:null;
    const rank=visit?2:local.length?1:0;
    rows.push({id:log.id,title:log.title,log,paid,amount,refunded,rank,match:visit?.name||'',
      visitID:visit?.visitID||''});
  }
  return rows.sort((a,b)=>b.rank-a.rank||a.paid.localeCompare(b.paid));
}

// Keep the snapshot of the options the user actually saw. Do not overwrite it
// from a newer background refresh when the sheet is open.
export function visitOptions(field,trip,selected=''){
  const rows=(trip?.routeStops||[]).filter(v=>v.visitID);
  const createOption=(label,value)=>{
    const el=field.ownerDocument.createElement('option');
    el.textContent=label;el.value=value;
    return el;
  };
  const empty=createOption(say('仅归入行程','Trip only'),'');
  field.replaceChildren(empty);
  const options=new Map();
  for(const [i,visit] of rows.entries()){
    const label=[i+1+' · '+visit.name,visit.day||say('待安排','Unscheduled'),visit.time].filter(Boolean).join(' · ');
    const option=createOption(label,visit.visitID);
    option.translate=false;
    field.add(option);
    options.set(visit.visitID,{...entryVisit(trip,visit.visitID),visit});
  }
  field.value=options.has(selected)?selected:'';
  field.closest('label').hidden=!rows.length;
  const detail=field.closest('label').querySelector('small');
  const update=()=>{
    const v=options.get(field.value)?.visit;
    detail.textContent=!v?say('可选，之后也可分配到站点。','Optional. You can assign a stop later.'):
      v.day?say(`站点按 ${v.day} 汇总，账本保留付款日期。`,`The stop uses ${v.day}. The ledger keeps the payment date.`):
      say('到访日待安排，账本保留付款日期。','The visit is unscheduled. The ledger keeps the payment date.');
  };
  field.onchange=update;
  update();
  return {tripID:trip?.id,options};
}

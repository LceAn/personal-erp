import {tripReceiptBook} from './trip-receipts.js?v=20270101.12';
import {duplicatePlan,duplicateBill,scheduleIndex} from './schedule-index.js?v=20270101.12';
// One queue for existing receipts. A candidate is never a new transaction.
// Snapshot every selected pair and rederive the whole selection on the server.
import {financeDay,addFinanceDays,recurrencePeriod} from './recurrence.js?v=20270101.12';
import {billingSources,billingKey,billingAccount,currencyCode,writeBillingSources} from './billing-sources.js?v=20270101.12';
import {recurringEvidence,planSnapshot,linkReceipts,withReceiptEvent,receiptRefund} from './recurring-match.js?v=20270101.12';
import {renewalBook,memberSnapshot,linkBillingReceipts,refreshRenewalDates} from './renewal-match.js?v=20270101.12';
import {logSnapshot} from './ledger-activity.js?v=20270101.12';

export const receiptBatchLimit=50;
const queues=new WeakMap();
const keyFor=({sourceType,sourceID,day})=>JSON.stringify([sourceType,sourceID,day]);
const sourceFor=({sourceType,sourceID})=>sourceType==='membership'?sourceID:billingKey({sourceType,sourceID});
const identity=r=>[r.sourceType,r.sourceID,r.day,r.logID];
const validID=value=>typeof value==='string'&&value.trim()&&value.length<=180;
const accountStamp=a=>JSON.stringify([a.id,a.kind,a.currency,a.status,!!a.archived,a.name,a.lastFour]);
const sourceStamp=r=>r.sourceType==='recurring'?planSnapshot(r.row):memberSnapshot(r.row);
const evidenceStamp=(log,account)=>JSON.stringify([logSnapshot(log),log.importKey,accountStamp(account)]);
export const batchHistory=state=>Array.isArray(state.receiptBatches)?state.receiptBatches.filter(b=>validID(b?.id)&&
  Array.isArray(b.items)&&b.items.length&&b.items.length<=receiptBatchLimit&&b.items.every(r=>r&&
  ['membership','phonePlan','phone','policy','recurring'].includes(r.sourceType)&&
  [r.day,r.logID,r.sourceID].every(v=>typeof v==='string'))):[];

export function receiptQueue(state,today=financeDay()){
  const {logs,accounts,commitments}=state,sources=billingSources(state);
  const cached=queues.get(state);
  if(cached&&cached.logs===logs&&cached.n===logs.length&&cached.accounts===accounts&&cached.sources===sources&&
    cached.trips===state.trips&&cached.commitments===commitments&&cached.today===today)return cached.value;
  const byAccount=new Map((accounts||[]).map(a=>[a.id,a]));
  const rows=[],claims=new Map();
  function add(entry,hits,hold,available){
    const candidates=[];
    for(const hit of hits){
      const actual=hit.actual||financeDay(hit.log.occurredAt);
      if(!actual||actual>today)continue;
      const account=hit.account||byAccount.get(hit.log.entries[0]?.accountID);
      if(!account)continue;
      candidates.push({...hit,account,actual});
      claims.set(hit.log.id,(claims.get(hit.log.id)||0)+1);
    }
    if(!candidates.length)return;
    const hit=candidates[0],log=hit.log;
    const reason=hits.length!==1?'several':hit.reason!=='exact'?hit.reason:
      hold?'hold':!available||!billingAccount(hit.account)?'ineligible':
      log.statementReceipt||log.commitmentID||log.renewalReceipt?'linked':'exact';
    rows.push({...entry,key:keyFor(entry),candidates,reason});
  }
  if(commitments?.length)for(const {row,review} of recurringEvidence(state)){
    const payer=byAccount.get(row.cashAccountID);
    add({row,day:review.day,sourceType:'recurring',sourceID:row.id,kind:row.kind==='income'?'income':'expense',
      amount:row.amount,currency:currencyCode(payer?.currency)},review.candidates,review.hold,payer?.kind==='cash');
  }
  if(sources.size)for(const {row,available,reviews} of renewalBook(state).values()){
    if(row.status!=='active')continue;
    for(const [day,hits] of reviews){
      add({row,day,sourceType:row.sourceType||'membership',sourceID:row.sourceID||row.id,kind:'expense',
        amount:row.price,currency:row.billingCurrency||'CNY'},hits,row.renewalHolds?.includes(day),available);
    }
  }
  const byKey=new Map(),schedules=scheduleIndex(state).issues;
  const importsByPlan=new Map();
  for(const row of rows){
    if(row.reason==='exact'&&claims.get(row.candidates[0].log.id)!==1)row.reason='shared';
    if(schedules.length){
      const duplicate=row.sourceType==='recurring'?duplicatePlan(state,row.row,row.day):duplicateBill(state,row.row,row.day);
      if(duplicate){
        row.schedulePlanID=duplicate.plan.id;
        if(row.reason==='exact')row.reason='schedule';
        for(const {log} of row.candidates){
          const id=log.statementBatch||log.statementReceipt?.batchID;
          if(!id)continue;
          if(!importsByPlan.has(id))importsByPlan.set(id,new Set());
          importsByPlan.get(id).add(duplicate.plan.id);
        }
      }
    }
    row.ready=row.reason==='exact'&&row.day<=today;
    byKey.set(row.key,row);
  }
  rows.sort((a,b)=>b.day.localeCompare(a.day)||a.key.localeCompare(b.key));
  const since=addFinanceDays(today,-89);
  const payments=schedules.length?rows.filter(r=>!r.schedulePlanID):rows;
  const recent=payments.filter(r=>r.day>=since&&r.day<=today);
  // One import may span years. Keep all competing evidence on the same
  // period, even when its other candidates came from another batch.
  const byImport=new Map();
  for(const row of payments){
    const ids=new Set(row.candidates.map(({log})=>log.statementBatch||log.statementReceipt?.batchID));
    for(const id of ids)if(id){
      if(!byImport.has(id))byImport.set(id,[]);
      byImport.get(id).push(row);
    }
  }
  const {pending:tickets,byImport:ticketImports}=tripReceiptBook(state,today);
  const value={today,since,rows,payments,tickets,ticketImports,schedules,importsByPlan,byKey,byImport,recent,ready:recent.filter(r=>r.ready).length};
  queues.set(state,{today,trips:state.trips,logs,n:logs.length,accounts,commitments,sources,value});
  return value;
}
function select(row){
  const {sourceType,sourceID,day}=row,{log,account}=row.candidates[0];
  return {sourceType,sourceID,day,logID:log.id,expectedSource:sourceStamp(row),expectedLog:evidenceStamp(log,account)};
}
export function receiptBatchRequest(rows,id){
  return {recordType:'receiptBatch',action:'confirm',id,items:rows.map(select)};
}
const sameBatch=(batch,input)=>batch.items.length===input.items.length&&
  batch.items.every((r,i)=>JSON.stringify(identity(r))===JSON.stringify(identity(input.items[i])));

// History is deliberately small. Only identifiers and times are persisted.
// Recompute evidence on demand so that refunds, edits or individual unlinking
// can never be overwritten by a whole-batch undo.
export function receiptBatchDetails(state,batch){
  const ids=new Set(batch.items.map(r=>r.logID)),logs=new Map();
  for(const log of state.logs)if(ids.has(log.id))logs.set(log.id,log);
  const sources=billingSources(state),plans=new Map(state.commitments.map(c=>[c.id,c]));
  const accounts=new Map(state.accounts.map(a=>[a.id,a]));
  const entries=batch.items.map(ref=>{
    const plan=ref.sourceType==='recurring';
    const row=plan?plans.get(ref.sourceID):sources.get(sourceFor(ref));
    const log=logs.get(ref.logID),account=accounts.get(log?.entries?.[0]?.accountID);
    const link=plan?log?.periodMatch:log?.renewalReceipt;
    const linked=Boolean(row&&log&&account&&link?.batchID===batch.id&&link.day===ref.day&&
      (plan?log.commitmentID===row.id&&log.recurrencePeriod===recurrencePeriod(row,ref.day):
        billingKey(link)===row.id&&row.sourceType===link.sourceType));
    const intact=Boolean(linked&&!log.statementReceipt&&!receiptRefund(state,log));
    return {...ref,row,log,account,linked,intact};
  });
  const canUndo=!batch.undoneAt&&entries.length>0&&entries.every(e=>e.intact);
  const token=canUndo?JSON.stringify(entries.map(e=>[...identity(e),sourceStamp(e),evidenceStamp(e.log,e.account)])):'';
  return {batch,entries,canUndo,token};
}
export const undoReceiptBatchRequest=(details,id)=>({recordType:'receiptBatch',action:'undo',id,
  batchID:details.batch.id,expectedBatch:details.token});

function undo(state,input,batch,fail){
  if(!batch||batch.undoneAt)fail('批次不存在或已经撤销');
  const {entries,canUndo,token}=receiptBatchDetails(state,batch);
  if(!canUndo||token!==input.expectedBatch)fail('关联或原单已变化，请刷新后逐笔核对');
  const plans=new Map(),bills=new Map(),edits=new Map();
  for(const {sourceType,row,log,day} of entries){
    const event={action:'unlink',batchID:batch.id,day,logID:log.id};
    if(sourceType==='recurring'){
      const current=plans.get(row.id)||row,{commitmentID,recurrencePeriod:period,periodMatch,...rest}=log;
      const receiptHolds=[...new Set([...(current.receiptHolds||[]),period])];
      plans.set(row.id,withReceiptEvent(current,{receiptHolds},{...event,period}));
      edits.set(log,rest);
    }else{
      const current=bills.get(row.id)||row,{renewalReceipt,...rest}=log;
      const renewalHolds=[...new Set([...(current.renewalHolds||[]),day])];
      bills.set(row.id,withReceiptEvent(current,{renewalHolds},event));
      edits.set(log,rest);
    }
  }
  const next={...state,logs:state.logs.map(log=>edits.get(log)||log),
    commitments:state.commitments.map(p=>plans.get(p.id)||p),
    receiptBatches:batchHistory(state).map(b=>b===batch?{...b,undoID:input.id,undoneAt:new Date().toISOString()}:b)};
  return refreshRenewalDates(writeBillingSources(next,bills),bills);
}

export function applyReceiptBatch(state,input,fail){
  const {id,action,items}=input,history=batchHistory(state);
  if(!validID(id)||!['confirm','undo'].includes(action))fail('请核对批次编号与操作');
  if(action==='confirm'&&(!Array.isArray(items)||!items.length||items.length>receiptBatchLimit||
     items.some(r=>!r||typeof r!=='object'||[r.sourceType,r.sourceID,r.day,r.logID].some(f=>typeof f!=='string'))))
    fail('请选择 1 至 50 项已有流水');
  const done=history.find(b=>b.id===id||b.undoID===id);
  if(done){
    if(action==='confirm'&&done.id===id&&sameBatch(done,input)||
       action==='undo'&&done.undoID===id&&done.id===input.batchID)return state;
    fail('本次操作编号已被使用');
  }
  if(action==='undo')return undo(state,input,history.find(b=>b.id===input.batchID),fail);
  const {byKey}=receiptQueue(state),seen=new Set(),recurring=[],billing=[],refs=[];
  for(const item of items){
    const pair=byKey.get(keyFor(item));
    if(!pair?.ready)fail('存在差异、退款或已处理的流水，请刷新后逐笔核对');
    const {log,account}=pair.candidates[0];
    if(seen.has(log.id))fail('同一笔流水只能选择一次');
    if(item.logID!==log.id||item.expectedSource!==sourceStamp(pair)||item.expectedLog!==evidenceStamp(log,account))
      fail('计划、账户或原单已变化，请刷新后重新选择');
    seen.add(log.id);
    const {sourceType,sourceID,day,row}=pair;
    refs.push({sourceType,sourceID,day,logID:log.id});
    (sourceType==='recurring'?recurring:billing).push({row,day,log,mode:'confirm',batchID:id});
  }
  const linked=linkBillingReceipts(linkReceipts(state,recurring),billing);
  return {...linked,receiptBatches:[{id,at:new Date().toISOString(),items:refs},...history].slice(0,30)};
}

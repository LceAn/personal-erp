import {paymentCandidates,attachPayment,removePaymentSource,isPaymentSource} from './payment-sources.js?v=20270101.12';
import {dropTripExpenses} from './trip-ledger.js?v=20270101.12';
import {billingSources,billingKey,billingRef,isArchiveBill,isPolicyBill,isPhoneBill,pendingKey,writeBillingSources} from './billing-sources.js?v=20270101.12';
import {anyAutomaticBills,automaticRenewals,memberSnapshot,refreshRenewalDates,renewalBook} from './renewal-match.js?v=20270101.12';
import {distinctNameMatch} from './renewal-identity.js?v=20270101.12';
// Two arrival orders share a single rule. A bank row can close an unpaid
// period, or provide the statement reference for an already posted payment.
// The latter must leave the posted transaction, its balance and its id intact.
import {financeDay} from './recurrence.js?v=20270101.12';
import {automaticLinks,canReconcile,matchMode,planSnapshot,sameReceiptName,withReceiptEvent} from './recurring-match.js?v=20270101.12';
import {logSnapshot} from './ledger-activity.js?v=20270101.12';

const cents=n=>Math.round(Number(n)*100);
const groups=new WeakMap();
const byDay=(account,day,direction)=>JSON.stringify([account,day,direction]);
function postedIndex(state){
  const {logs,commitments,accounts}=state,memberships=billingSources(state);
  const cached=groups.get(state);
  if(cached&&cached.logs===logs&&cached.size===logs.length&&cached.commitments===commitments&&cached.memberships===memberships&&cached.accounts===accounts)return cached.byDate;
  const plans=new Map(commitments.filter(canReconcile).map(p=>[p.id,p]));
  const byDate=new Map(),members=memberships;
  const cards=new Set((accounts||[]).filter(a=>a.kind==='creditCard').map(a=>a.id));
  const pending=new Map();
  // Protect a matching manual receipt even while its subscription is still
  // waiting for the user's review. Attaching a source does not settle it.
  if(members.size)for(const item of renewalBook(state).values())for(const hits of item.reviews.values()){
    if(hits.length===1&&hits[0].reason==='exact'&&!hits[0].linked)pending.set(hits[0].log,item.row);
  }
  if(plans.size||members.size)for(const log of logs){
    if(!log.commitmentID&&!log.renewalReceipt&&!pending.has(log)||log.entries?.length!==1)continue;
    const member=members.get(billingKey(log.renewalReceipt))||pending.get(log);
    const plan=plans.get(log.commitmentID)||member;
    if(!plan||!['commitmentTrigger','income','expense'].includes(log.kind))continue;
    const [line]=log.entries,day=financeDay(log.occurredAt);
    const income=plan.kind==='income';
    if(!day||!(line.monetaryDelta*(income||cards.has(line.accountID)?1:-1)>0))continue;
    const key=byDay(line.accountID,day,income?'收入':'支出');
    if(!byDate.has(key))byDate.set(key,[]);
    byDate.get(key).push({log,plan,member,amount:Math.abs(line.monetaryDelta)});
  }
  groups.set(state,{byDate,logs,size:logs.length,commitments,memberships,accounts});
  return byDate;
}

export function postedReceipts(state,row,{manual=false}={}){
  if(!row.accountID||!row.occurredAt)return [];
  const posted=postedIndex(state);
  const entries=[];
  const hits=posted.size?posted.get(byDay(row.accountID,financeDay(row.occurredAt),row.direction)):null;
  for(const hit of hits||[]){
    if(!manual&&(hit.log.importKey||hit.log.statementReceipt))continue;
    const sameName=sameReceiptName(hit.plan,row)||distinctNameMatch(hit.member,row);
    const sameAmount=cents(hit.amount)===cents(row.amount);
    if(!sameAmount&&!sameName)continue;
    const snapshot=JSON.stringify([planSnapshot(hit.plan),logSnapshot(hit.log),...(hit.member?[memberSnapshot(hit.member)]:[])]);
    entries.push({...hit,sameName,sameAmount,snapshot});
  }
  if(!manual||row.guardStatement===true){
    const excluded=new Set(entries.map(e=>e.log.id));
    entries.push(...paymentCandidates(state,row,{manual,excluded}));
  }
  return entries;
}

// The confirmation is tied to exactly what the user saw, not a yes/no flag.
export const postedSnapshot=hits=>JSON.stringify(hits.map(h=>h.snapshot).sort());
export function manualDuplicate(state,input){
  if(!['income','expense'].includes(input.kind)||input.importKey||input.mealCardID||input.cardInstallmentTerms||
      input.guardStatement!==true&&!state.commitments.some(canReconcile)&&![...billingSources(state).values()].some(r=>distinctNameMatch(r,input)))return null;
  const row={...input,occurredAt:input.occurredAt||new Date(),direction:input.kind==='income'?'收入':'支出'};
  const hits=postedReceipts(state,row,{manual:true}).filter(h=>h.sameName);
  return hits.length?{log:hits[0].log,...(hits[0].payment?{payment:true}:{}),...(hits[0].member?{member:true,...(isPhoneBill(hits[0].member)?{phone:true}:isPolicyBill(hits[0].member)?{policy:true}:{})}:{}),amount:hits[0].amount,snapshot:postedSnapshot(hits)}:null;
}

export function batchPlanChoices(state,rows){
  const counts=new Map();
  const options=rows.map(row=>{
    const hits=postedReceipts(state,row);
    for(const {log} of hits)counts.set(log.id,(counts.get(log.id)||0)+1);
    return hits;
  });
  return options.map(hits=>{
    if(!hits.length)return null;
    const [h]=hits;
    const exact=hits.length===1&&counts.get(h.log.id)===1&&h.sameAmount&&h.sameName&&!h.refunded;
    if(h.payment)return {hits,snapshot:postedSnapshot(hits),suggested:exact?h.log.id:'',auto:exact};
    return {hits,snapshot:postedSnapshot(hits),suggested:exact?h.log.id:'',auto:exact&&matchMode(h.plan)==='exact'&&(!h.member||Boolean(h.log.renewalReceipt))};
  });
}

// Preview just the fields the matcher consumes. No balance write, asset
// creation, uuid generation or O(rows * ledger) dry-run for a large import.
export function previewAutoPlans(state,rows){
  const result=new Map();
  if(!state.commitments.some(c=>canReconcile(c)&&matchMode(c)==='exact'))return result;
  const items=rows.map((r,i)=>({
    id:'preview-'+i,importKey:r.importKey,occurredAt:r.occurredAt,
    title:String(r.counterparty||('账单'+r.direction)).slice(0,200),
    counterparty:String(r.counterparty||'').slice(0,200),kind:r.direction==='收入'?'income':'expense',
    entries:[{accountID:r.accountID,monetaryDelta:(r.direction==='收入'?1:-1)*r.amount}]
  }));
  for(const {log,row} of automaticLinks({...state,logs:[...state.logs,...items]},items))result.set(log.importKey,row);
  return result;
}

export function previewAutoRenewals(state,rows){
  const result=new Map();
  if(!anyAutomaticBills(state))return result;
  const cards=new Set(state.accounts.filter(a=>a.kind==='creditCard').map(a=>a.id));
  const items=rows.filter(r=>r.direction==='支出').map((r,i)=>({
    id:'renewal-preview-'+i,importKey:r.importKey,occurredAt:r.occurredAt,
    title:String(r.counterparty||'账单支出').slice(0,200),counterparty:String(r.counterparty||'').slice(0,200),
    kind:'expense',entries:[{accountID:r.accountID,monetaryDelta:(cards.has(r.accountID)?1:-1)*r.amount}]
  }));
  for(const {log,row} of automaticRenewals({...state,logs:[...state.logs,...items]},items))result.set(log.importKey,row);
  return result;
}

export function attachStatementEvidence(state,matches,batchID){
  if(!matches.size)return state;
  const updated=new Map(),members=new Map();
  const logs=state.logs.map(log=>{
    const match=matches.get(log.id);
    if(!match)return log;
    const {row,plan,member}=match;
    const receipt={batchID,occurredAt:row.occurredAt,counterparty:String(row.counterparty||'').slice(0,200),
      method:String(row.payMethod||'').slice(0,100),memo:String(row.memo||'').slice(0,2000)};
    if(match.payment)return attachPayment(log,row,receipt,match.reason);
    if(member){
      if(!log.renewalReceipt){
        if(isArchiveBill(member))receipt.pendingBill=billingRef(member);
        else receipt.pendingMemberID=member.id;
      }
      members.set(member.id,withReceiptEvent(members.get(member.id)||member,{},{
        action:'attached',day:log.renewalReceipt?.day||financeDay(log.occurredAt),logID:log.id
      }));
    }
    if(plan!==member)updated.set(plan.id,withReceiptEvent(updated.get(plan.id)||plan,{},{
      action:'attached',day:financeDay(row.occurredAt),period:log.recurrencePeriod,logID:log.id
    }));
    return {...log,importKey:row.importKey,statementReceipt:receipt};
  });
  return {...writeBillingSources(state,members),logs,commitments:state.commitments.map(row=>updated.get(row.id)||row)};
}

// Called only after the server has checked the owner's revision and the batch.
// Undoing a confirmed receipt must not cause a scheduled debit on the next tick.
export function undoStatementLinks(state,batchID){
  const removed=new Map(state.logs.filter(log=>log.statementBatch===batchID).map(log=>[log.id,log]));
  state=dropTripExpenses(state,removed,'reverted');
  const plans=new Map(state.commitments.map(row=>[row.id,row]));
  const sources=billingSources(state),members=new Map(),affected=new Set();
  const logs=state.logs.map(log=>{
    const attached=log.statementReceipt?.batchID===batchID;
    if(!attached&&log.statementBatch!==batchID)return log;
    if(attached&&isPaymentSource(log))return removePaymentSource(log,'reverted');
    const key=billingKey(log.renewalReceipt)||pendingKey(log.statementReceipt);
    const member=members.get(key)||sources.get(key);
    if(member){
      members.set(member.id,withReceiptEvent(member,{},{
        action:'reverted',day:log.renewalReceipt?.day||financeDay(log.occurredAt),logID:log.id
      }));
      if(!attached)affected.add(member.id);
    }
    const plan=plans.get(log.commitmentID),period=log.recurrencePeriod;
    if(plan&&period){
      const hold=attached?{}:{receiptHolds:[...new Set([...(plan.receiptHolds||[]),period])]};
      plans.set(plan.id,withReceiptEvent(plan,hold,{action:'reverted',period,
        day:log.periodMatch?.day||financeDay(log.occurredAt),logID:log.id}));
    }
    if(!attached){
      if(!log.renewalReceipt)return log;
      const {renewalReceipt,...rest}=log;
      return rest;
    }
    const {importKey,statementReceipt,...other}=log;
    return other;
  });
  return refreshRenewalDates({...writeBillingSources(state,members),logs,commitments:state.commitments.map(row=>plans.get(row.id))},affected);
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {applyRecord,applyLog,currentBalance,monthlyBudgetPlan,updateLogMeta,removeLog,restoreLog,dueCommitmentTriggers,upgradeState} from '../Web/model.js';
import {queueFixture} from '../scripts/receipt-queue-fixture.mjs';
import {receiptQueue,receiptBatchRequest,receiptBatchDetails,undoReceiptBatchRequest} from '../Web/receipt-queue.js';
import {financeDay,addFinanceDays} from '../Web/recurrence.js';
import {attentionEvents} from '../Web/attention-model.js';
import {calendarMonth} from '../Web/calendar.js';
import {logSnapshot} from '../Web/ledger-activity.js';
import {renewalBook,automaticRenewals} from '../Web/renewal-match.js';
import {receiptRevision,receiptReview,planSnapshot} from '../Web/recurring-match.js';

const {day,raw,payer,state,start,plan,membership}=queueFixture();
const queue=s=>receiptQueue(s,day);
const proposed=(s=state,id='batch-1')=>receiptBatchRequest(queue(s).rows.filter(r=>r.ready),id);
const details=s=>receiptBatchDetails(s,s.receiptBatches[0]);
const reverse=s=>undoReceiptBatchRequest(details(s),'undo-1');
const find=(s,i)=>s.logs.find(l=>l.id===raw[i].id);
const events=s=>attentionEvents(s,{reference:day,from:day,to:day}).filter(e=>
  ['recurringExpense','recurringIncome','membership','phoneBill','insurance'].includes(e.eventType));
const totals=s=>[currentBalance(s,payer),monthlyBudgetPlan(s,day.slice(0,7)).spent,s.logs.length];
const refund=(s,i=3)=>applyLog(s,{id:'refund-1',kind:'purchaseRefund',refundOfID:raw[i].id,amount:1,occurredAt:day+'T10:00:00+08:00'});

test('the queue contains only real candidates, one shared plan, income and expenses, with no fabricated debits',()=>{
  assert.equal(queue(start).rows.length,0);
  const q=queue(state);
  assert.equal(q,queue(state));
  assert.equal(q.recent.length,6);
  assert.equal(q.ready,6);
  assert.equal(q.rows.filter(r=>r.kind==='income').length,1);
  assert.deepEqual(q.rows.map(r=>r.sourceType).sort(),['membership','phone','phonePlan','policy','recurring','recurring']);
  assert.equal(events(state).length,6);
  assert.equal(receiptQueue(state,addFinanceDays(day,-1)).rows.length,0);
  assert.equal(receiptQueue(state,addFinanceDays(day,90)).recent.length,0);
  assert.equal(receiptQueue(state,addFinanceDays(day,90)).rows.length,6);
  assert.equal(receiptQueue(state,addFinanceDays(day,89)).recent.length,6);
});
test('one batch clears six periods, leaves budgets and balances intact and survives a lost response and JSON roundtrip',()=>{
  const before=structuredClone(state),action=proposed(),s=applyRecord(state,action);
  assert.deepEqual(state,before);
  assert.equal(queue(s).rows.length,0);
  assert.equal(events(s).length,0);
  assert.deepEqual(totals(s),totals(state));
  assert.equal(s.receiptBatches.length,1);
  assert.equal(s.receiptBatches[0].items.length,6);
  assert.equal(find(s,0).periodMatch.batchID,action.id);
  assert.equal(find(s,1).commitmentID,'rent');
  assert.equal(find(s,2).renewalReceipt.batchID,action.id);
  assert.equal(s.memberships[0].nextBillingDate,'2027-01-03');
  assert.equal(s.phonePlans[0].nextBillingDate,'2027-01-03');
  assert.equal(s.phones[0].nextBillingDate,'2027-03-03');
  assert.equal(s.insurancePolicies[0].nextDueDate,'2027-12-03');
  assert.equal(s.memberships[0].renewalDate,membership.renewalDate);
  assert.notEqual(receiptRevision(state),receiptRevision(s));
  assert.equal(dueCommitmentTriggers(s,day).length,0);
  assert.equal(calendarMonth(s,'2026-12',day).plans.filter(e=>e.day===day&&e.needsReceiptReview).length,0);
  assert.equal(applyRecord(s,action),s);
  const rest=upgradeState(JSON.parse(JSON.stringify(s)));
  assert.equal(applyRecord(rest,action),rest);
  assert.equal(details(rest).canUndo,true);
  assert.ok(!JSON.stringify(s.receiptBatches).includes('1380000'));
  assert.ok(!JSON.stringify(s.receiptBatches).includes('expectedLog'));
});
test('batch undo holds the reopened periods, including the auto-trigger plans, does not unlink individual unrelated records',()=>{
  const cmd=proposed(),s=applyRecord(state,cmd),undo=reverse(s);
  const reopened=applyRecord(s,undo);
  assert.equal(queue(reopened).rows.length,6);
  assert.equal(queue(reopened).ready,0);
  assert.ok(queue(reopened).rows.every(r=>r.reason==='hold'));
  assert.deepEqual(totals(reopened),totals(state));
  assert.equal(reopened.insurancePolicies[0].nextDueDate,day);
  assert.equal(reopened.memberships[0].nextBillingDate,day);
  assert.equal(events(reopened).length,6);
  assert.equal(dueCommitmentTriggers(reopened,day).length,0);
  assert.equal(applyRecord(reopened,undo),reopened);
  assert.equal(applyRecord(reopened,cmd),reopened);
  assert.throws(()=>applyRecord(reopened,{...cmd,id:'new'}),/差异/);
  assert.throws(()=>applyRecord(reopened,{...undo,id:'another'}),/已经撤销/);
  const existing=applyRecord(state,{recordType:'recurringMatch',action:'confirm',id:'single',
    logID:raw[0].id,day,expectedLog:logSnapshot(find(state,0)),expectedPlan:planSnapshot(plan),commitmentID:plan.id});
  const after=applyRecord(existing,proposed(existing)),again=applyRecord(after,reverse(after));
  assert.equal(find(again,0).commitmentID,plan.id);
  assert.equal(queue(again).rows.length,5);
});
test('a conflict anywhere rejects the entire batch. No request can promote a difference, a refund or a reused receipt to an exact match',()=>{
  const action=proposed(),last=action.items.at(-1);
  const changed=structuredClone(action);changed.items.at(-1).expectedSource='stale';
  assert.throws(()=>applyRecord(state,changed),/已变化/);
  assert.throws(()=>applyRecord(state,{...action,items:[...action.items,last]}),/一次/);
  for(const items of [null,[],[{}],Array(51).fill(last)])assert.throws(()=>applyRecord(state,{...action,items}));
  const paid=applyRecord(state,action);
  assert.throws(()=>applyRecord(paid,{...action,items:action.items.slice(1)}),/编号/);
  assert.throws(()=>applyRecord(paid,{...reverse(paid),id:action.id}),/编号/);
  const a={...state,accounts:state.accounts.map(v=>v.id===payer?{...v,name:'临时调整名称'}:v)};
  for(const altered of [a,refund(state),removeLog(state,raw[0].id),updateLogMeta(state,raw[0].id,{title:'其他'}),
    applyLog(state,{...raw[0],id:'second'}),{...state,phonePlans:[{...state.phonePlans[0],billingAmount:60}]}]){
    const old=JSON.stringify(altered);
    assert.throws(()=>applyRecord(altered,action));
    assert.equal(JSON.stringify(altered),old);
  }
  assert.equal(queue(state).ready,6);
});
test('manual edits, a later refund or individual unlinking block whole-batch undo, including stale detail views',()=>{
  const s=applyRecord(state,proposed()),cmd=reverse(s);
  const removed=removeLog(s,raw[3].id);
  const unlinked=applyRecord(s,{recordType:'recurringMatch',id:'unlink',action:'unlink',commitmentID:plan.id,
    day,logID:raw[0].id,expectedPlan:planSnapshot(s.commitments[0]),expectedLog:logSnapshot(find(s,0))});
  for(const changed of [removed,unlinked,refund(s),updateLogMeta(s,raw[0].id,{amount:80})]){
    assert.equal(details(changed).canUndo,false);
    assert.throws(()=>applyRecord(changed,cmd),/变化/);
  }
  const restored=restoreLog(removed,find(s,3));
  assert.equal(queue(restored).rows.length,0);
  assert.throws(()=>applyRecord(restored,cmd),/变化/);
  assert.equal(applyRecord(restored,reverse(restored)).logs.length,6);
});

test('cross-view ambiguity, phone top-ups and multiple receipts stay in individual review, even with a manually constructed request',()=>{
  const overlap={...state,commitments:[...state.commitments,{...plan,id:'video-plan',name:membership.name,amount:membership.price}]};
  const shared=queue(overlap).rows.filter(r=>r.reason==='shared');
  assert.equal(shared.length,2);
  assert.equal(queue(overlap).ready,5);
  assert.throws(()=>applyRecord(overlap,receiptBatchRequest(shared,'ambiguous')),/差异/);
  const extra=applyLog(state,{...raw[0],id:'also-paid'});
  assert.equal(queue(extra).rows.filter(r=>r.reason==='several').length,1);
  assert.equal(queue(extra).ready,5);
  const loaded=updateLogMeta(state,raw[3].id,{memo:'手机充值'});
  const topUp=queue(loaded).rows.find(r=>r.sourceType==='phonePlan');
  assert.equal(topUp.reason,'topup');
  assert.throws(()=>applyRecord(loaded,receiptBatchRequest([topUp],'topup')),/差异/);
  const changed=updateLogMeta(state,raw[3].id,{amount:51});
  assert.equal(queue(changed).rows.find(r=>r.sourceType==='phonePlan').reason,'amount');
  assert.equal(queue(refund(state)).ready,5);
  const linked=applyRecord(state,proposed());
  const again=applyRecord(linked,reverse(linked));
  assert.throws(()=>applyRecord(again,receiptBatchRequest(queue(again).rows,'auto-again')),/差异/);
});
test('several months for the same plan and member resolve together including uneven months, preserving future choices on partial review',()=>{
  const {state:s,raw:entries}=queueFixture('2026-01-31');
  let rows=s;
  for(const on of ['2026-02-28','2026-03-31'])for(const i of [0,2])rows=applyLog(rows,{...entries[i],id:on+'-'+i,occurredAt:on+'T00:00:00+08:00'});
  const selected=receiptQueue(rows,'2026-03-31').rows.filter(r=>r.sourceID==='internet'||r.sourceType==='membership');
  assert.equal(selected.length,6);
  const first=applyRecord(rows,receiptBatchRequest(selected.filter(r=>r.day!=='2026-02-28'),'some'));
  assert.equal(first.memberships[0].nextBillingDate,'2026-02-28');
  const all=applyRecord(rows,receiptBatchRequest(selected,'months'));
  assert.equal(all.memberships[0].nextBillingDate,'2026-04-30');
  assert.equal(all.commitments[0].receiptHistory.length,3);
  assert.equal(receiptQueue(all,'2026-03-31').rows.length,4);
  const undo=applyRecord(all,reverse(all));
  assert.equal(undo.memberships[0].nextBillingDate,'2026-01-31');
  assert.equal(undo.commitments[0].receiptHolds.length,3);
  assert.equal(undo.memberships[0].renewalHolds.length,3);
  assert.equal(undo.logs.length,10);
});
test('intervening payments in a different month can be undone independently',()=>{
  const {state:s,raw:entries}=queueFixture('2026-10-03');
  const two=applyLog(s,{...entries[2],id:'later',occurredAt:'2026-11-03T13:00:00+08:00'});
  const outstanding=receiptQueue(two,'2026-12-01').rows.filter(r=>r.sourceType==='membership');
  const first=applyRecord(two,receiptBatchRequest([outstanding.at(-1)],'first'));
  const second=applyRecord(first,receiptBatchRequest(receiptQueue(first,'2026-12-01').rows.filter(r=>r.sourceType==='membership'),'second'));
  const after=applyRecord(second,undoReceiptBatchRequest(receiptBatchDetails(second,second.receiptBatches[1]),'cancel-first'));
  assert.equal(after.memberships[0].nextBillingDate,'2026-10-03');
  assert.equal(after.logs.find(r=>r.id==='later').renewalReceipt.batchID,'second');
  assert.equal(after.receiptBatches[0].undoneAt,undefined);
  assert.equal(after.receiptBatches[1].undoID,'cancel-first');
});
test('focused single matching equals complete matching on unsorted data, late refunds and midnight boundaries',()=>{
  const {state:s}=queueFixture('2026-02-01');
  const hit=find(s,2);
  const filler=Array.from({length:700},(_,i)=>({...hit,id:'unrelated'+i,title:'其他',counterparty:'商户',occurredAt:'2025-02-05T04:11:11Z'}));
  const subject={...s.memberships[0],receiptMatching:'exact'};
  const all={...s,memberships:[subject]};
  const compare=(extra,sample=all)=>{
    const logs=[...filler.slice(100),...extra,...sample.logs,...filler.slice(0,100)];
    const single=automaticRenewals({...sample,logs},[hit]);
    const full=automaticRenewals({...sample,logs},logs).filter(r=>r.log===hit);
    assert.deepEqual(single,full);
    return single.length;
  };
  assert.equal(compare([]),1);
  for(const on of ['2026-01-28T19:35:00-08:00','2026-01-28T16:00:00Z','2026-01-31T15:59:59Z',
    '2026-01-31T16:00:00Z','2026-02-05T00:00:00+13:00'])assert.equal(compare([{...hit,id:'other',occurredAt:on}]),0,on);
  assert.equal(compare([{...hit,id:'other',occurredAt:'2026-01-28T15:59:59Z'}]),1);
  assert.equal(compare([{kind:'purchaseRefund',id:'late-refund',refundOfID:hit.id,occurredAt:'2026-10-31T14:11:11Z',
    entries:[{accountID:payer,monetaryDelta:2}]}]),0);
  const collision={...all,memberships:[subject,{...subject,id:'second',nextBillingDate:'2026-01-30'}]};
  assert.equal(compare([],collision),0);
  assert.equal(compare([{...hit,id:'already',occurredAt:'2026-01-29T12:00:00Z',
    renewalReceipt:{memberID:'second',day:'2026-01-30',mode:'confirm',refund:0}}],collision),1);
});

test('batch boundary, statement filtering and account identity survive old imports without grouping by display name',()=>{
  const plans=Array.from({length:51},(_,i)=>({...plan,id:'plan-'+i,name:'宽带服务 '+i,amount:120+i}));
  const first=find(state,0);
  const logs=plans.map((r,i)=>({...first,id:'receipt-'+i,title:r.name,statementBatch:i%2?'a':'b',
    entries:[{...first.entries[0],monetaryDelta:-r.amount}]}));
  const data={...state,commitments:plans,logs};
  const q=queue(data);
  assert.equal(q.ready,51);
  assert.equal(q.byImport.get('a').length,25);
  assert.equal(q.byImport.get('b').length,26);
  assert.throws(()=>applyRecord(data,receiptBatchRequest(q.rows,'large')),/50/);
  const cmd=receiptBatchRequest(q.rows.slice(0,50),'fifty');
  const moved={...data,accounts:data.accounts.map(a=>a.id===payer?{...a,lastFour:'8899'}:a)};
  assert.throws(()=>applyRecord(moved,cmd),/变化/);
  const paid=applyRecord(data,cmd);
  assert.equal(queue(paid).ready,1);
  assert.equal(details(paid).entries.length,50);
  assert.equal(details(paid).canUndo,true);
  assert.deepEqual(totals(paid),totals(data));
  const dup={...data,logs:[...logs,{...logs[0],id:'another-charge',statementBatch:'a'}]};
  assert.equal(queue(dup).byImport.get('a').length,26);
  assert.equal(queue(dup).byImport.get('b').length,26);
  assert.equal(queue(dup).ready,50);
  assert.throws(()=>applyRecord(dup,cmd),/差异/);
});

test('an archived batch cannot be undone after changes or replayed to perform a different operation',()=>{
  const s=applyRecord(state,proposed());
  const old=s.receiptBatches[0];
  const plus={...state,receiptBatches:[null,{id:'bad',items:[{sourceType:'toString'}]},...Array.from({length:30},(_,i)=>({...old,id:'id'+i}))]};
  const updated=applyRecord(plus,proposed(plus,'new-batch'));
  assert.equal(updated.receiptBatches.length,30);
  assert.equal(updated.receiptBatches.at(-1).id,'id28');
  assert.throws(()=>applyRecord(updated,{...reverse(updated),batchID:'id29'}),/不存在/);
  assert.throws(()=>applyRecord(updated,{...reverse(updated),id:'new-batch'}),/已被使用/);
});

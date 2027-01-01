import test from 'node:test';
import assert from 'node:assert/strict';
import {tripFixture} from '../scripts/trip-fixture.mjs';
import {applyLog,applyRecord,currentBalance,updateLogMeta,removeLog,monthlyBudgetPlan,importStatementRows,upgradeState} from '../Web/model.js';
import {logSnapshot,ledgerSignal} from '../Web/ledger-activity.js';
import {entryMoment,financeDay} from '../Web/recurrence.js';
import {similarPayment,paymentCandidates,sourceRequest,sourceDetached} from '../Web/payment-sources.js';
import {batchPlanChoices,manualDuplicate,undoStatementLinks} from '../Web/statement-reconcile.js';
import {planStatement} from '../Web/statement-import.js';
import {ticketRequest} from '../Web/trip-receipts.js';
import {travelCosts} from '../Web/travel-board.js';
import {logEditorHTML} from '../Web/log-editor.js';

const {base,payer,entry,paid,state,ticket,imported,refund}=tripFixture();
const title='晨曦书店',cash={...entry,title,amount:99},receipt={...imported,counterparty:title,memo:'门店付款',amount:99,importKey:'table:book-1'};
const posted=applyLog(base,cash);
const post=(s,rows,options={})=>importStatementRows(s,rows,payer,{batch:true,...options});
const first=s=>s.logs.find(l=>l.id===entry.id);
const totals=s=>[s.logs.length,currentBalance(s,payer),monthlyBudgetPlan(s,paid.slice(0,7)).spent];
const choose=(s,r=receipt)=>batchPlanChoices(s,[r])[0];
function match(s,r=receipt,action='attach',logID=entry.id){
  const option=choose(s,r);
  return {...r,existingReceipt:{action,logID,expected:option.snapshot}};
}
const attachment=match(posted),attached=post(posted,[attachment]).state;
const remove=sourceRequest(first(attached),'detach-one');

for(const kind of ['expense','income'])test('a previously posted '+kind+' receives one source and no balance change or calibration',()=>{
  const s=applyLog(base,{...cash,kind}),r={...receipt,direction:kind==='expense'?'支出':'收入'};
  const entry=planStatement(s,[r]).entries[0];
  assert.equal(entry.status,'suspect');
  const choice=choose(s,r);assert.equal(choice.suggested,cash.id);
  assert.equal(choice.hits[0].reason,'name');
  assert.equal(choice.auto,true);
  const denied=post(s,[r]);
  assert.equal(denied.applied,0);assert.equal(denied.failed.length,1);
  assert.match(denied.failed[0].error,/原单/);
  assert.equal(importStatementRows(s,[r],payer).failed.length,1);
  for(const preserve of [true,false]){
    const result=post(s,[match(s,r)],{preserve});
    assert.deepEqual([result.applied,result.matched,result.failed.length],[0,1,0]);
    const next=result.state;
    assert.deepEqual(totals(next),totals(s));
    assert.equal(first(next).statementReceipt.scope,'payment');
    assert.equal(first(next).importKey,r.importKey);
    assert.deepEqual(first(next).entries,first(s).entries);
    assert.equal(next.statementBatches[0].adjustments,0);
    assert.equal(post(next,[match(s,r)]).skipped,1);
    assert.equal(first(s).importKey,undefined);
    assert.deepEqual(upgradeState(next),upgradeState(upgradeState(next)));
  }
});
test('ticket number and directed stations join an imported bank payment even when merchant and manual title differ',()=>{
  const auto=applyRecord(state,ticketRequest(state,state.trips[0],'mode','enable',{mode:'exact'}));
  const travel=applyLog(auto,entry),choice=choose(travel,imported);
  assert.equal(choice.hits[0].reason,'ticket');
  assert.equal(choice.hits[0].ticket,ticket.code);
  assert.equal(choice.auto,true);
  const after=post(travel,[match(travel,imported)]).state;
  assert.deepEqual(totals(after),totals(travel));
  assert.deepEqual(travelCosts(after,after.trips[0]),travelCosts(travel,travel.trips[0]));
  const reversed=undoStatementLinks(after,after.statementBatches[0].id);
  assert.equal(first(reversed).importKey,undefined);
  assert.equal(first(reversed).paymentSourceHistory[0].action,'reverted');
  assert.equal(reversed.trips[0].tickets[0].logID,entry.id);
  assert.deepEqual(totals(reversed),totals(travel));
  for(const memo of ['G7311 杭州东 → 上海虹桥','G73112 上海虹桥 → 杭州东','车票','G7311 G7312 上海虹桥 → 杭州东']){
    assert.equal(choose(travel,{...imported,memo}).suggested,'');
  }
});
test('equal amount or generic titles are never sufficient for automatic selection',()=>{
  const crowded={...posted,logs:Array.from({length:16},(_,i)=>({...first(posted),id:'same'+i,title:i===15?'门店付款':title}))};
  const choices=choose(crowded,{...receipt,title:'门店付款'});
  assert.equal(choices.hits.length,12);assert.equal(choices.suggested,'');
  for(const name of ['另一家书店','充值','淘宝','支出','99']){
    const s=name==='另一家书店'?posted:applyLog(base,{...cash,title:name});
    const r={...receipt,counterparty:name},choice=choose(s,r);
    assert.equal(choice.suggested,'');
    assert.equal(choice.hits[0].reason,'amount');
    assert.equal(choice.auto,false);
    const independent=post(s,[match(s,r,'separate')]);
    assert.equal(independent.applied,1);
    assert.equal(independent.state.logs.length,2);
  }
  for(const change of [{amount:99.01},{accountID:'unrelated'},{occurredAt:'2026-11-25T03:00:00+08:00'},{direction:'收入'}]){
    assert.equal(choose(posted,{...receipt,...change}),null);
  }
});
test('distinct purchases, distinct platform references and simultaneous files never silently consume the same original',()=>{
  const second={...cash,id:'another'},s=applyLog(posted,second);
  assert.equal(choose(s).hits.length,2);assert.equal(choose(s).suggested,'');
  const rows=[receipt,{...receipt,importKey:'alipay:100'}];
  const preview=planStatement(posted,rows);
  assert(preview.entries.every(e=>e.status==='suspect'&&!e.selected&&e.crossPlatform));
  assert(batchPlanChoices(posted,rows).every(c=>!c.suggested));
  const duplicate=post(posted,rows.map(r=>match(posted,r)));
  assert.equal(duplicate.matched,1);
  assert.equal(duplicate.failed.length,1);
  assert.deepEqual(totals(duplicate.state),totals(posted));
  const both=post(posted,[match(posted),match(posted,rows[1],'separate')]);
  assert.equal(both.applied,1);assert.equal(both.matched,1);assert.equal(both.state.logs.length,2);
  const different={...receipt,importKey:'table:book-2'};
  assert.equal(post(attached,[different]).applied,1);
});
test('authority is pinned to the selected payment, account, refunds and current source',()=>{
  for(const changed of [removeLog(posted,entry.id),applyLog(posted,refund),applyLog(posted,{...cash,id:'new'}),
    updateLogMeta(posted,entry.id,{amount:101}),updateLogMeta(posted,entry.id,{memo:'changed'}),
    {...posted,accounts:posted.accounts.map(a=>a.id===payer?{...a,name:'账户已改名'}:a)}]){
    const attempt=post(changed,[attachment]);
    assert.equal(attempt.matched,0);
    assert.equal(attempt.failed.length,1);
    assert.deepEqual(totals(attempt.state),totals(changed));
  }
  const refunded=applyLog(posted,refund),choice=choose(refunded);
  assert.equal(choice.auto,false);assert(!choice.suggested);
  assert.equal(choose(refunded,{...receipt,amount:74}),null);
  assert.deepEqual(totals(post(refunded,[match(refunded)]).state),totals(refunded));
  assert.notEqual(logSnapshot(first(posted)),logSnapshot(first(attached)));
  assert.notDeepEqual(ledgerSignal(posted.logs),ledgerSignal(attached.logs));
});
test('a confirmed source locks money but not classification. Detaching or reversing never changes the payment',()=>{
  assert.throws(()=>updateLogMeta(attached,entry.id,{amount:110}),/流水详情/);
  assert.throws(()=>updateLogMeta(attached,entry.id,{occurredAt:'2026-11-25T03:00:00+08:00'}),/流水详情/);
  assert.throws(()=>removeLog(attached,entry.id),/流水详情/);
  assert.doesNotMatch(logEditorHTML(attached,first(attached)),/id="edit-(?:amount|account)"/);
  const renamed=updateLogMeta(attached,entry.id,{title:'文具订单',category:'学习'});
  assert.equal(first(renamed).title,'文具订单');
  assert.throws(()=>applyRecord(renamed,remove),/已变化/);
  assert.throws(()=>applyRecord(attached,{...remove,expectedSource:'table:wrong'}),/已变化/);
  assert.throws(()=>applyRecord(attached,{...remove,expectedBatch:'old'}),/已变化/);
  const free=applyRecord(attached,remove);
  assert.equal(applyRecord(free,remove),free);
  assert(sourceDetached(first(free),remove.id));
  assert.deepEqual(totals(free),totals(posted));
  assert.equal(first(free).importKey,undefined);
  assert.equal(first(free).statementReceipt,undefined);
  assert.equal(first(free).paymentSourceHistory.length,2);
  assert.equal(first(updateLogMeta(free,entry.id,{amount:110})).entries[0].monetaryDelta,-110);
  const again=post(free,[match(free)]).state;
  assert.equal(applyRecord(again,remove),again);
  assert.equal(first(again).paymentSourceHistory.length,3);
});
test('a manual Web posting can explicitly confirm an independent repeat after import. Manual repeats and legacy API clients still work',()=>{
  const imported=post(base,[receipt]).state;
  const next={...cash,id:'one-more',guardStatement:true};
  const hit=manualDuplicate(imported,next);
  assert(hit.payment);
  assert.throws(()=>applyLog(imported,next),/相符的导入/);
  assert.equal(applyLog(imported,{...next,confirmSeparate:hit.snapshot}).logs.length,2);
  assert.equal(applyLog(imported,{...next,guardStatement:false}).logs.length,2);
  assert.equal(applyLog(posted,next).logs.length,2);
  assert.equal(manualDuplicate(imported,{...next,amount:98}),null);
  assert.equal(manualDuplicate(imported,{...next,title:'另一门店'}),null);
});
test('credit charges use positive debt. Other currencies, installments, special cards and split entries never match',()=>{
  const card=base.accounts.find(a=>a.kind==='creditCard'&&!a.archived),eligible=applyLog(base,{...cash,accountID:card.id});
  assert(paymentCandidates(eligible,{...receipt,accountID:card.id})[0].sameName);
  for(const change of [{mealCardID:'meal'},{installmentTerms:3},{entries:[...first(posted).entries,...first(posted).entries]},
    {entries:[{accountID:payer,monetaryDelta:99}]}]){
    assert.equal(choose({...posted,logs:[{...first(posted),...change}]}),null);
  }
  const foreign={...posted,accounts:posted.accounts.map(a=>a.id===payer?{...a,currency:'USD'}:a)};
  assert.equal(choose(foreign),null);
});

test('a weak warning compares native amount, one account, direction and ledger dates. It prefers today over adjacent days',()=>{
  const input={...cash,occurredAt:'2026-11-24T09:00:00+08:00'};
  assert.equal(similarPayment(posted,input).id,cash.id);
  assert.equal(similarPayment(posted,{...input,occurredAt:'2026-11-25T23:59:59+08:00'}).id,cash.id);
  for(const patch of [{occurredAt:'2026-11-26T00:00:00+08:00'},{amount:98.99},{accountID:'other'},{kind:'income'}]){
    assert.equal(similarPayment(posted,{...input,...patch}),null);
  }
  const next=applyLog(posted,{...cash,id:'another',occurredAt:'2026-11-25T03:00:00+08:00'});
  assert.equal(similarPayment(next,input).id,cash.id);
});
test('a posting at midnight in Beijing stays in the new month in both the estimate and the write',()=>{
  const now=new Date('2026-12-31T16:10:00Z');
  assert.equal(entryMoment('2027-01-01','expense',now),now.toISOString());
  assert.equal(entryMoment('2027-01-01','benefitRedemption',now),now.toISOString());
  assert.equal(entryMoment('2026-12-31','expense',now),'2026-12-31T09:00:00+08:00');
  assert.equal(entryMoment('2026-12-31','benefitRedemption',now),'2026-12-31T23:59:59+08:00');
  assert.equal(financeDay(entryMoment('2027-01-01','expense',now)),'2027-01-01');
});

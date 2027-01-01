import test from 'node:test';
import assert from 'node:assert/strict';
import {tripFixture} from '../scripts/trip-fixture.mjs';
import {applyLog,applyRecord,currentBalance,updateLogMeta,removeLog,restoreLog,monthlyBudgetPlan,importStatementRows,upgradeState} from '../Web/model.js';
import {previewAutoTickets,ticketExpectation,tripReceiptBook,ticketRequest,tripSnapshot,ticketMode} from '../Web/trip-receipts.js';
import {tripLedgerIndex,tripLedger} from '../Web/trip-ledger.js';
import {travelCosts} from '../Web/travel-board.js';
import {tripSpending} from '../Web/life.js';
import {receiptRevision} from '../Web/recurring-match.js';
import {undoStatementLinks} from '../Web/statement-reconcile.js';
import {logSnapshot} from '../Web/ledger-activity.js';

const {state,entry,trip,ticket,day,paid,bare,refund,imported,payer}=tripFixture();
const first=s=>s.trips.find(t=>t.id===trip.id);
const row=s=>first(s).tickets?.[0];
const fare=s=>s.logs.find(l=>l.id===entry.id);
const book=s=>tripReceiptBook(s);
const pick=s=>book(s).pending[0]?.candidates[0];
const mode=(s,mode='exact')=>ticketRequest(s,first(s),'mode',mode,{mode});
const act=(s,action,extra={})=>ticketRequest(s,first(s),action,action,{ticketID:ticket.ticketID,logID:entry.id,...extra});
const totals=s=>[s.logs.length,currentBalance(s,payer),monthlyBudgetPlan(s,paid.slice(0,7)).spent];
const cost=s=>travelCosts(s,first(s))[0];
const exact=applyRecord(state,mode(state)),linked=applyLog(exact,entry),pending=applyLog(state,entry);
const confirm=act(pending,'confirm',{visitID:'arrival'});
const manual=applyRecord(pending,confirm);
const oldLink={recordType:'tripLogLink',tripID:trip.id,logID:entry.id,visitID:'arrival',expectedTrip:''};
const legacy=applyRecord(applyRecord(applyLog(bare,entry),oldLink),{...ticket,logID:entry.id});

test('review is the default and enabling exact matching never silently backfills an old ticket',()=>{
  assert.equal(ticketMode(first(state)),'review');
  assert.equal(book(pending),book(pending));
  assert.equal(tripLedgerIndex(pending),tripLedgerIndex(pending));
  assert.equal(pick(pending).reason,'exact');
  assert.equal(pick(pending).visitID,'arrival');
  assert.equal(cost(pending),undefined);
  assert.equal(cost(applyRecord(pending,mode(pending))),undefined);
  assert.deepEqual(totals(manual),totals(pending));
  assert.deepEqual(totals(linked),totals(pending));
  assert.equal(row(manual).receiptMatch.mode,'confirm');
  assert.equal(fare(pending).tripID,undefined);
  assert.notEqual(receiptRevision(manual),receiptRevision(pending));
  assert.equal(applyRecord(manual,confirm),manual);
  assert.throws(()=>applyRecord(manual,{...confirm,action:'ignore'}),/同一请求/);
});
test('an early purchase or a later ticket produces the same link and no new journal lines',()=>{
  const backfill=applyRecord(applyLog(applyRecord(bare,mode(bare)),entry),ticket);
  for(const s of [backfill,linked,upgradeState(JSON.parse(JSON.stringify(linked)))]){
    assert.equal(fare(s).tripID,trip.id);
    assert.equal(row(s).logID,entry.id);
    assert.equal(row(s).receiptMatch.mode,'automatic');
    assert.equal(cost(s).paid,paid);
    assert.equal(cost(s).day,day);
    assert.equal(cost(s).amount,ticket.price);
    assert.equal(cost(s).visit.visitID,'arrival');
    assert.equal(book(s).pending.length,0);
    assert.deepEqual(totals(s),totals(pending));
  }
  const paused=applyRecord(exact,mode(exact,'review'));
  assert.equal(row(applyLog(paused,entry)).logID,'');
});
test('refund after the return follows the trip while ledger totals stay in the actual payment months',()=>{
  const partial=applyLog(linked,refund);
  assert.equal(cost(partial).amount,48.5);
  assert.equal(cost(partial).refunded,25);
  assert.equal(tripSpending(partial,trip.id).expense,48.5);
  assert.equal(tripLedger(partial,trip.id).length,2);
  assert.equal(monthlyBudgetPlan(partial,paid.slice(0,7)).spent,ticket.price);
  assert.equal(monthlyBudgetPlan(partial,day.slice(0,7)).spent,-25);
  assert.equal(cost(removeLog(partial,refund.id)).amount,ticket.price);
  assert.equal(cost(applyLog(linked,{...refund,amount:ticket.price})).amount,0);
  assert.equal(pick(applyLog(pending,refund)).reason,'refund');
  assert.equal(pick(applyLog(pending,{...refund,amount:ticket.price})),undefined);
});
test('a ticket needs a specific direction, code, fare, valid payment and unambiguous dates',()=>{
  for(const change of [{title:'午餐'},{title:'G73112 上海虹桥 → 杭州东'},{title:'铁路 G7311 杭州东 → 上海虹桥'},
    {title:'G7311 上海虹桥 → 杭州东 2026-12-11'},{title:'铁路 G7311'},{title:'铁路 G7311 G7611 上海虹桥 → 杭州东'},
    {amount:74},{occurredAt:'2026-12-05T12:00:00+08:00'},{occurredAt:'2025-12-01T15:00:00+08:00'}]){
    const s=applyLog(exact,{...entry,...change});
    assert.equal(fare(s).tripID,undefined,JSON.stringify(change));
    assert.ok(!pick(s)?.ready);
  }
  for(const status of ['archived','cancelled']){
    assert.equal(pick({...pending,trips:[{...trip,tickets:[row(state)],status}]}),undefined);
  }
  const noCNY={...exact,accounts:exact.accounts.map(a=>a.id===payer?{...a,currency:'USD'}:a)};
  assert.equal(pick(applyLog(noCNY,entry)),undefined);
  assert.equal(tripReceiptBook(pending,'2026-11-23').pending.length,0);
});
test('one expense cannot automatically settle two trips, two tickets, or a split between identical receipts',()=>{
  const second=applyRecord(applyRecord(exact,{...trip,id:'east'}),{...ticket,id:'east'});
  for(const s of [applyLog(second,entry),applyLog(applyRecord(exact,{...ticket,ticketID:'duplicate'}),entry)]){
    assert.equal(book(s).pending.length,2);
    assert.equal(pick(s).reason,'multiple');
    assert.equal(fare(s).tripID,undefined);
    assert.equal(book(applyRecord(s,act(s,'confirm'))).pending.length,0);
  }
  const dup={...imported,importKey:'table:duplicate'};
  const batch=importStatementRows(exact,[imported,dup],payer,{batch:true}).state;
  assert.equal(row(batch).logID,'');
  assert.equal(pick(batch).reason,'multiple');
  assert.equal(book(batch).byImport.get(batch.statementBatches[0].id).length,1);
});
test('a single imported ticket is matched once, skip flags are respected and reversing removes its stop and ticket pointer',()=>{
  const s=importStatementRows(exact,[imported],payer,{batch:true}).state;
  assert.equal(row(s).logID,s.logs[0].id);
  assert.equal(importStatementRows(s,[imported],payer,{batch:true}).applied,0);
  for(const skip of ['skipAutoMatch','skipTripMatch']){
    const held=importStatementRows(exact,[{...imported,[skip]:true}],payer,{batch:true}).state;
    assert.equal(row(held).logID,'');
  }
  const undone=undoStatementLinks(s,s.statementBatches[0].id);
  assert.equal(row(undone).logID,'');
  assert.deepEqual(first(undone).spendLinks,[]);
  assert.equal(first(undone).receiptHistory[0].action,'reverted');
});

test('ticket or amount changes revoke automatic evidence, keep manual links, and permit human reassignment',()=>{
  for(const s of [updateLogMeta(linked,entry.id,{amount:72}),updateLogMeta(linked,entry.id,{title:'退款后的其他购物'}),
    applyRecord(linked,{...ticket,logID:entry.id,departAt:day+'T10:00'})]){
    assert.equal(row(s).logID,'');
    assert.equal(fare(s).tripID,undefined);
    assert.equal(first(s).receiptHistory[0].action,'changed');
    assert.equal(cost(s),undefined);
  }
  assert.equal(cost(updateLogMeta(manual,entry.id,{amount:72})).amount,72);
  assert.equal(cost(updateLogMeta(linked,entry.id,{memo:'加了备注'})).day,day);
  const assigned=applyRecord(linked,{...oldLink,expectedTrip:trip.id,visitID:'lake'});
  const changed=applyRecord(assigned,act(assigned,'unlink'));
  assert.equal(cost(changed).visit.visitID,'lake');
});
test('releasing a ticket preserves intentionally assigned spending and stops repeated automatic assignment',()=>{
  for(const s of [linked,manual,legacy]){
    const undo=act(s,'unlink'),next=applyRecord(s,undo);
    assert.equal(applyRecord(next,undo),next);
    assert.equal(row(next).logID,'');
    assert.equal(row(next).matchPaused,true);
    assert.deepEqual(totals(next),totals(s));
    assert.equal(cost(next)?.visit?.visitID,s===legacy?'arrival':undefined);
    assert.equal(fare(next).tripID,s===legacy?trip.id:undefined);
    assert.ok(!pick(next).ready);
    assert.equal(row(applyRecord(next,{...ticket,seat:'17D'})).logID,'');
  }
  const removed=applyRecord(linked,{...oldLink,expectedTrip:trip.id,visitID:'',tripID:''});
  assert.equal(row(removed).receiptMatch,undefined);
  assert.equal(pick(removed).reason,'paused');
  assert.equal(fare(removed).tripID,undefined);
  const noTicket=applyRecord(linked,{recordType:'tripTicketDelete',id:trip.id,ticketID:ticket.ticketID});
  assert.equal(cost(noTicket).amount,ticket.price);
});
test('dismissed suggestions can be restored and unrelated old requests cannot silently succeed',()=>{
  const dismissed=applyRecord(pending,act(pending,'ignore'));
  assert.equal(pick(dismissed),undefined);
  assert.equal(book(dismissed).byTrip.get(trip.id)[0].ignored.length,1);
  const again=applyRecord(dismissed,act(dismissed,'restore'));
  assert.equal(pick(again).reason,'exact');
  assert.throws(()=>applyRecord(again,confirm),/变化/);
  assert.throws(()=>applyRecord(pending,{...confirm,visitID:'lake'}),/站点/);
  for(const stale of [applyLog(pending,refund),applyLog(pending,{...entry,id:'copy'}),
    updateLogMeta(pending,entry.id,{amount:80}),removeLog(pending,entry.id),
    {...pending,accounts:pending.accounts.map(a=>a.id===payer?{...a,name:'另一账号'}:a)},
    applyRecord(pending,{...ticket,price:85}),applyRecord(pending,oldLink)]){
    assert.throws(()=>applyRecord(stale,confirm),/变化/);
  }
  const checked={...oldLink,expectedJourney:tripSnapshot(first(pending)),expectedLog:logSnapshot(fare(pending))};
  assert.throws(()=>applyRecord(updateLogMeta(pending,entry.id,{title:'不同'}),checked),/变化/);
  assert.throws(()=>applyRecord(applyRecord(pending,{...trip,title:'已改名'}),checked),/变化/);
});
test('deleting a purchase leaves neither a dangling ticket nor a stop, and restore reconnects only the original links',()=>{
  for(const s of [linked,manual,legacy,applyRecord(pending,oldLink)]){
    const removed=removeLog(s,entry.id);
    assert.equal(row(removed).logID,'');
    assert.deepEqual(first(removed).spendLinks,[]);
    const recovered=restoreLog(removed,fare(s));
    assert.equal(row(recovered).logID,row(s).logID);
    assert.equal(row(recovered).receiptMatch?.mode,row(s).receiptMatch?.mode);
    assert.deepEqual(first(recovered).spendLinks,first(s).spendLinks);
    assert.deepEqual(totals(recovered),totals(s));
    assert.throws(()=>restoreLog(recovered,fare(s)),/重复/);
  }
  const broken=upgradeState({...legacy,logs:[]});
  assert.equal(row(broken).logID,'');
  assert.deepEqual(first(broken).spendLinks,[]);
  assert.deepEqual(upgradeState(broken),broken);
});
test('restoring a removed payment never overwrites a replacement ticket or attaches to a changed visit',()=>{
  const empty=removeLog(linked,entry.id);
  const assigned=applyLog(empty,{...entry,id:'replacement'});
  const changed=applyRecord(assigned,{...trip,routeStops:trip.routeStops.map(s=>s.visitID==='arrival'?{...s,name:'另一车站'}:s)});
  const restored=restoreLog(changed,fare(linked));
  assert.equal(fare(restored).tripID,trip.id);
  assert.equal(row(restored).logID,'replacement');
  assert.deepEqual(first(restored).spendLinks.map(x=>x.logID),['replacement']);
  assert.equal(first(restored).receiptHistory[0].action,'restoredPartial');
});
test('a flight with a credit payment uses the account sign and arrival day, without guessing repeated stops',()=>{
  const card=state.accounts.find(a=>a.kind==='creditCard'&&!a.archived);
  const flight={...ticket,mode:'flight',from:'虹桥',to:'萧山',code:'MU5123',arriveAt:'2026-12-05T00:45'};
  const stops=[{name:'萧山',day:'2026-12-05',visitID:'visit'}];
  const purchase={...entry,accountID:card.id,title:'机票 MU5123 虹桥 → 萧山'};
  for(const count of [1,2]){
    const routeStops=count===1?stops:[...stops,{...stops[0],visitID:'return'}];
    const s=applyLog(applyRecord(applyRecord(exact,{...trip,routeStops}),flight),purchase);
    assert.equal(row(s).logID,entry.id);
    assert.equal(cost(s).amount,entry.amount);
    assert.equal(cost(s).day,count===1?'2026-12-05':paid);
  }
});

test('a batch previews exactly the chosen ticket and an updated fare, trip or second candidate invalidates that choice',()=>{
  const prediction=previewAutoTickets(exact,[imported]).get(imported.importKey);
  assert.equal(prediction.ticket.id,ticket.ticketID);
  const desired={...imported,skipAutoMatch:true,skipTripMatch:false,expectedTicket:ticketExpectation(prediction)};
  const post=(state,items=[desired])=>importStatementRows(state,items,payer,{batch:true}).state;
  assert.equal(row(post(exact)).receiptMatch.mode,'automatic');
  assert.equal(previewAutoTickets(state,[imported]).size,0);
  for(const s of [applyRecord(exact,{...ticket,price:110}),applyRecord(exact,{...trip,title:'行程已修改'}),state]){
    assert.throws(()=>post(s),/票据匹配条件/);
    assert.equal(s.logs.length,0);
  }
  assert.throws(()=>post(exact,[desired,{...imported,importKey:'table:copy'}]),/票据匹配条件/);
  assert.equal(previewAutoTickets(exact,[imported,{...imported,importKey:'table:copy'}]).size,0);
});
test('offline ticket creation, edit, reversal and manual assignment each use a separate replay key',()=>{
  const initial=applyLog(applyRecord(bare,mode(bare)),entry);
  const add={...ticket,logID:'',tripOperation:'add',expectedJourney:tripSnapshot(first(initial))};
  const a=applyRecord(initial,add);
  assert.equal(row(a).receiptMatch.mode,'automatic');
  assert.equal(applyRecord(a,add),a);
  const edit={...ticket,seat:'17C',tripOperation:'change',expectedJourney:tripSnapshot(first(a))};
  const b=applyRecord(a,edit);
  assert.equal(row(b).seat,'17C');
  assert.equal(applyRecord(b,edit),b);
  assert.equal(applyRecord(b,add),b);
  assert.equal(row(b).logID,entry.id);
  const erase={...ticket,recordType:'tripTicketDelete',tripOperation:'delete',expectedJourney:tripSnapshot(first(b))};
  const c=applyRecord(b,erase);
  assert.equal(applyRecord(c,erase),c);
  assert.throws(()=>applyRecord(c,{...add,tripOperation:'delete'}),/同一请求/);
  const link={...oldLink,tripOperation:'assign',expectedJourney:tripSnapshot(first(pending))};
  const assigned=applyRecord(pending,link);
  assert.equal(applyRecord(assigned,link),assigned);
  assert.notEqual(receiptRevision(initial),receiptRevision(a));
  assert.notEqual(receiptRevision(a),receiptRevision(b));
});
test('the matcher accepts full-width text but excludes terms, other bill evidence and future departures outside the trip',()=>{
  const fullWidth=applyLog(exact,{...entry,title:'Ｇ７３１１ 上海虹桥 → 杭州东'});
  assert.equal(row(fullWidth).logID,entry.id);
  for(const patch of [{cardInstallmentTerms:3},{commitmentID:'schedule'},{renewalReceipt:{memberID:'mobile'}},{hobbyID:'radio'}]){
    const s={...pending,logs:[{...fare(pending),...patch}]};
    assert.equal(pick(s).reason,'assigned');
  }
  const dated=applyRecord(exact,{...ticket,departAt:'2026-12-11T10:10',arriveAt:''});
  assert.equal(row(applyLog(dated,entry)).logID,'');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {tripFixture} from '../scripts/trip-fixture.mjs';
import {applyLog,applyRecord,removeLog,restoreLog,upgradeState,currentBalance,monthlyBudgetPlan,updateLogMeta} from '../Web/model.js';
import {LEDGER_CAPABILITIES,supportsLedger,missingLedgerCapability} from '../Web/ledger-context.js';
import {entryVisit,visitRequest} from '../Web/trip-assignment.js';
import {tripOrigin,tripPostings} from '../Web/trip-activity.js';
import {tripSuggestions,paymentBreakdown} from '../Web/trip-suggestions.js';
import {journey,travelCosts,boardHTML} from '../Web/travel-board.js';
import {reviewData} from '../Web/review.js';
import {financeDay} from '../Web/recurrence.js';
import {receiptRevision} from '../Web/recurring-match.js';
import {ticketBanner} from '../Web/trip-check.js';

const {entry,refund,trip,day,paid,bare,payer}=tripFixture('2025-12-04');
const first=s=>s.trips[0],payment=s=>s.logs.find(l=>l.id===entry.id);
const coffee={...entry,title:'杭州东站 咖啡',amount:30,occurredAt:day+'T09:30:00+08:00'};
const spend={...coffee,tripID:trip.id,tripVisit:entryVisit(first(bare),'arrival')};
const post=applyLog(bare,spend),manual=applyLog(bare,coffee);
const assigned=(s,id='arrival')=>({...visitRequest(s,first(s),payment(s),id),tripOperation:'check-'+id});
const position=s=>tripOrigin(s,payment(s))?.visit?.visitID;
const balance=s=>[s.logs.length,currentBalance(s,payer),monthlyBudgetPlan(s,'2025-12').spent];

test('explicit station posting is atomic and replays the same original without a second charge',()=>{
  assert.equal(position(post),'arrival');
  assert.equal(first(post).receiptHistory[0].action,'postedAtVisit');
  assert.equal(first(post).spendLinks.length,1);
  assert.equal(tripPostings(post,trip.id,{visitID:'arrival'})[0].id,entry.id);
  assert.deepEqual(balance(post),balance(manual));
  assert.notDeepEqual(receiptRevision(post),receiptRevision(bare));
  const retried=applyLog(post,spend);
  assert.deepEqual(balance(retried),balance(post));
  assert.equal(first(retried).receiptHistory.length,1);
  assert.equal(first(bare).spendLinks,undefined);
  assert.match(ticketBanner(post,first(post)),/开销归属记录/);
});
test('preserve separate service/payment dates and refund months even when the stop is selected at entry',()=>{
  const linked=applyLog(bare,{...spend,occurredAt:entry.occurredAt});
  const later=applyLog(linked,{...refund,occurredAt:'2026-01-01T01:00:00+08:00'});
  assert.equal(financeDay(payment(later).occurredAt),paid);
  const row=travelCosts(later,first(later))[0];
  assert.equal(row.paid,paid);assert.equal(row.day,day);assert.equal(row.amount,5);
  const amount=month=>reviewData(later,{period:'month',month},'2026-02-14').travel.summary.expense;
  assert.deepEqual([amount('2025-11'),amount('2025-12'),amount('2026-01')],[30,0,-25]);
  assert.equal(tripPostings(later,trip.id,{visitID:'arrival'}).length,2);
});
test('stale or malformed station requests have no effect on the underlying ledger',()=>{
  for(const patch of [{tripID:''},{tripVisit:null},{tripVisit:{visitID:'arrival'}},{tripVisit:{...spend.tripVisit,visitID:'start'}},
    {kind:'income'},{importKey:'custom:key'}])assert.throws(()=>applyLog(bare,{...spend,...patch}));
  const snapshots=[{name:'杭州南站'},{time:'08:30'},{visitID:'new'},{day:'2025-12-05'}];
  for(const patch of snapshots){
    const routeStops=trip.routeStops.map(s=>s.visitID==='arrival'?{...s,...patch}:s);
    const updated=applyRecord(bare,{...trip,routeStops});
    assert.throws(()=>applyLog(updated,spend),/站点|日期/);
    assert.deepEqual(balance(updated),balance(bare));
  }
  const cancelled=applyRecord(bare,{...trip,status:'cancelled'});
  assert.throws(()=>applyLog(cancelled,spend),/旅行/);
});
test('a refreshed itinerary keeps its explicitly selected visit even after reordering',()=>{
  const changed={...trip,routeStops:[trip.routeStops[1],trip.routeStops[0],...trip.routeStops.slice(2)]};
  const s=applyRecord(bare,changed);
  const ui={day,focusVisit:'arrival',stop:2};
  assert.equal(journey(first(s),ui).current.number,1);
  assert.match(boardHTML(s,first(s),ui),/data-trip-visit="arrival"/);
  assert.doesNotMatch(boardHTML(bare,first(bare),{day,stop:1}),/data-trip-visit=/);
  assert.equal(position(applyLog(s,spend)),'arrival');
});
test('upgrade, delete, restore and later reassignment preserve stable IDs and ownership',()=>{
  const next=upgradeState(JSON.parse(JSON.stringify(post)));
  assert.deepEqual(next,upgradeState(next));
  assert.equal(position(next),'arrival');
  const removed=removeLog(next,entry.id);
  assert.equal(first(removed).spendLinks.length,0);
  const back=restoreLog(removed,payment(next));
  assert.equal(position(back),'arrival');
  const moved=applyRecord(back,assigned(back,'lake'));
  assert.equal(position(moved),'lake');assert.deepEqual(balance(moved),balance(post));
  const only=applyRecord(moved,assigned(moved,''));
  assert.equal(position(only),undefined);assert.equal(payment(only).tripID,trip.id);
  assert.equal(first(only).receiptHistory[0].action,'tripOnly');
  const removedTrip=applyRecord(only,{...visitRequest(only,first(only),payment(only),'',true),tripOperation:'unlink'});
  assert(!payment(removedTrip).tripID);
  assert.deepEqual(balance(removedTrip),balance(post));
});
test('a refund arriving during approval invalidates an older payment choice. Retries cannot undo a later move',()=>{
  const ask=assigned(manual),again=applyLog(manual,refund);
  assert.throws(()=>applyRecord(again,ask),/付款或退款/);
  assert.throws(()=>applyRecord(updateLogMeta(manual,entry.id,{amount:40}),ask),/付款或退款/);
  const linked=applyRecord(again,assigned(again));
  assert.equal(position(linked),'arrival');
  const moved=applyRecord(linked,assigned(linked,'lake'));
  assert.equal(applyRecord(moved,assigned(again)),moved);
  assert.throws(()=>applyRecord(moved,{...ask,visitID:'back'}),/同一请求/);
  assert.deepEqual(paymentBreakdown(moved,payment(moved)),{amount:5,refunded:25});
  assert.deepEqual(balance(moved),balance(again));
});

test('only a unique named place on the same date is suggested. Same-price and refunded purchases stay reviewable',()=>{
  const two=applyLog(manual,{...coffee,id:'two',title:'办公耗材'});
  const rows=tripSuggestions(two,first(two));
  assert.deepEqual(rows.map(r=>[r.id,r.visitID,r.amount]),[[coffee.id,'arrival',30],['two','',30]]);
  const later=applyLog(two,refund);
  assert.deepEqual(tripSuggestions(later,first(later)).map(r=>r.amount),[5,30]);
  const full=applyLog(two,{...refund,amount:30});
  assert(!tripSuggestions(full,first(full)).some(r=>r.visitID));
  const shared=applyRecord(two,{...trip,id:'parallel'});
  assert(!tripSuggestions(shared,first(shared)).some(r=>r.visitID));
  const repeated=applyRecord(two,{...trip,routeStops:trip.routeStops.map(v=>v.visitID==='start'?{...v,name:'杭州东站'}:v)});
  assert(!tripSuggestions(repeated,first(repeated)).some(r=>r.visitID));
  const otherDay=applyLog(bare,{...coffee,occurredAt:'2025-12-05T12:30:00+08:00'});
  assert(!tripSuggestions(otherDay,first(otherDay))[0].visitID);
  assert.equal(tripSuggestions(post,first(post)).length,0);
});
test('old clients still post a trip without a stop and can move it with the original contract',()=>{
  const s=applyLog(bare,{...coffee,tripID:trip.id});
  assert.equal(payment(s).tripID,trip.id);assert.equal(position(s),undefined);
  const moved=applyRecord(s,{recordType:'tripLogLink',expectedTrip:trip.id,logID:coffee.id,tripID:trip.id,visitID:'lake'});
  assert.equal(position(moved),'lake');
  assert.deepEqual(balance(moved),balance(post));
});

test('a late retry cannot recreate a deleted station expense, and explicit restore is still possible',()=>{
  const removed=upgradeState(JSON.parse(JSON.stringify(removeLog(post,entry.id))));
  assert.throws(()=>applyLog(removed,spend),/已删除/);
  assert.equal(removed.logs.length,0);
  const restored=restoreLog(removed,payment(post));
  assert.equal(position(restored),'arrival');
  assert.equal(applyLog(restored,spend).logs.length,1);
});

test('a guarded assignment bumps the journey version once and does not claim inactive trips',()=>{
  const s=applyRecord(manual,assigned(manual));
  assert.equal(first(s).planVersion,first(manual).planVersion+1);
  const closed=applyRecord(manual,{...trip,status:'cancelled'});
  assert.throws(()=>applyRecord(closed,assigned(closed)),/旅行/);
  assert.equal(tripSuggestions(closed,first(closed)).length,0);
  assert.doesNotMatch(boardHTML(closed,first(closed),{day}),/data-trip-expense|data-tp="suggestions"/);
});

test('capabilities are versioned independently and partial services cannot silently discard links',()=>{
  for(const value of [false,true,0,-1,1.5,'1',null,undefined,Infinity])
    assert.equal(supportsLedger({tripVisit:value},'tripVisit'),false);
  assert(!supportsLedger(Object.create(LEDGER_CAPABILITIES),'tripVisit'));
  assert(!supportsLedger(LEDGER_CAPABILITIES,'tripVisit',2));
  assert(supportsLedger({tripVisit:2},'tripVisit'));
  assert.equal(missingLedgerCapability(undefined,'log',coffee),'');
  assert.equal(missingLedgerCapability(undefined,'account',{id:'bank'}),'');
  assert.equal(missingLedgerCapability(undefined,'log',spend),'ledgerContext');
  for(const [type,input,key] of [
    ['log',spend,'tripVisit'],['record',assigned(manual),'tripVisit'],
    ['record',{recordType:'receiptBatch'},'receiptBatch'],
    ['record',{recordType:'phonePlan',expectedMembers:[]},'phonePlanMembers'],
    ['record',{recordType:'phone',expectedPhone:''},'phoneBilling'],
    ['record',{recordType:'policy',expectedPolicy:''},'policyDecision'],
    ['log',{renewal:{expectedBilling:'due',sourceType:'policy'}},'policyDecision'],
    ['log',{renewal:{expectedBilling:'due',sourceType:'phonePlan'}},'phoneBilling'],
    ['log',{renewal:{expectedMember:'due',memberID:'member'}},'renewalMatch'],
    ['record',{recordType:'membership',expectedMember:'snapshot'},'renewalMatch'],
    ['log',{confirmSeparate:'snapshot'},'statementMatch'],
    ['import',{rows:[{}, {existingReceipt:{action:'attach'}}]},'statementMatch'],
    ['import',{action:'undo'},'statementMatch'],
  ]){
    assert.equal(missingLedgerCapability(LEDGER_CAPABILITIES,type,input),'');
    assert.equal(missingLedgerCapability({...LEDGER_CAPABILITIES,[key]:0},type,input),key);
  }
});

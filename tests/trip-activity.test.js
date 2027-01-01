import test from 'node:test';
import assert from 'node:assert/strict';
import {tripFixture} from '../scripts/trip-fixture.mjs';
import {applyLog,applyRecord,removeLog,restoreLog,updateLogMeta,ledgerWindow,ledgerSpan,summarizeLogs} from '../Web/model.js';
import {reviewData,reviewHTML,reviewMarkdown} from '../Web/review.js';
import {tripOrigin,tripPostings} from '../Web/trip-activity.js';
import {ticketRequest} from '../Web/trip-receipts.js';
import {workspaceHash,workspaceRoute} from '../Web/workspace.js';
import {travelCosts} from '../Web/travel-board.js';

const {state,entry,trip,ticket,bare,refund,paid,day}=tripFixture('2025-12-04');
const today='2026-02-05';
const month=m=>({period:'month',month:m});
const nov=month('2025-11'),dec=month('2025-12'),jan=month('2026-01');
const pending=applyLog(state,entry);
const confirm=ticketRequest(pending,pending.trips[0],'confirm','trip-confirm',{ticketID:ticket.ticketID,logID:entry.id,visitID:'arrival'});
const ready=applyRecord(pending,confirm);
const returned=applyLog(ready,{...refund,occurredAt:'2025-12-31T16:03:00.000Z'});
const calc=(s,p)=>reviewData(s,p,today);
const item=(s,p)=>calc(s,p).travel.rows[0];
const base=(s,id)=>s.logs.find(row=>row.id===id);

test('a review offers actual outstanding ticket evidence without counting a fare twice',()=>{
  const r=calc(pending,nov);
  assert.equal(r.summary.expense,73.50);assert.equal(r.travel.summary.logCount,0);
  assert.deepEqual(r.travel.rows[0].open,[ticket.ticketID]);
  assert.equal(calc(pending,dec).travel.rows.length,0);
  assert.doesNotMatch(reviewHTML(state,nov,today),/rv-trips/);
  assert.match(reviewHTML(pending,nov,today),/data-trip-receipt="west"/);
  assert.equal(calc(ready,nov).travel.pending,0);
  assert.equal(calc(ready,nov).summary.expense,r.summary.expense);
  assert.equal(applyRecord(ready,confirm),ready);
});
test('purchase, trip completion and a later refund are three separate periods',()=>{
  const before=item(returned,nov),done=item(returned,dec),after=item(returned,jan);
  assert.equal(before.prepaid,1);assert.equal(before.completed,false);
  assert.deepEqual(before.period,{paid:73.5,expense:73.5,refunded:0,logCount:1});
  assert.equal(done.completed,true);assert.equal(done.period.logCount,0);
  assert.equal(done.cumulative.expense,73.50);assert.equal(done.earlier,1);
  assert.equal(calc(returned,dec).trips.length,1);
  assert.equal(after.lateRefunds,1);assert.equal(after.cumulative.expense,48.5);
  assert.equal(after.period.expense,-25);assert.equal(after.period.refunded,25);
  assert.match(reviewMarkdown(returned,jan,today),/西湖周末.*25\.00.*48\.50/);
  assert.doesNotMatch(reviewMarkdown(returned,dec,today),/48\.50/);
  assert.equal(travelCosts(returned,returned.trips[0])[0].day,day);
  assert.equal(travelCosts(returned,returned.trips[0])[0].amount,48.5);
});
test('all review cuts including cross-year weeks map back to the same original postings',()=>{
  for(const query of [nov,dec,jan,{period:'week',week:'2026-01-01'},{period:'year',year:2025},{period:'year',year:2026}]){
    const d=calc(returned,query),row=d.travel.rows[0];
    const entries=tripPostings(returned,row.id,{from:d.start,to:d.cutoff});
    assert.equal(d.summary.expense,summarizeLogs(returned,entries).expense);
    assert.equal(d.summary.expense,d.travel.summary.expense);
    const through=tripPostings(returned,row.id,{from:row.first,to:d.cutoff});
    assert.equal(row.cumulative.expense,summarizeLogs(returned,through).expense);
    assert.equal(row.period.logCount,entries.length);
  }
  assert.equal(reviewData(returned,jan,'2025-12-31').travel.rows.length,0);
  assert.equal(reviewData(returned,{period:'week',week:'2025-12-31'},'2025-12-31').travel.rows.length,0);
});
test('a refund inherits the original station. Unknown or removed destinations fail closed',()=>{
  const source=tripOrigin(returned,base(returned,refund.id));
  assert.equal(source.visit.visitID,'arrival');assert.equal(source.payment.id,entry.id);
  assert.equal(tripPostings(returned,trip.id,{visitID:'arrival'}).length,2);
  for(const id of ['unknown','back','lake'])assert.equal(tripPostings(returned,trip.id,{visitID:id}).length,0);
  const gone={...returned,trips:[]};
  assert.deepEqual(tripPostings(gone,trip.id),[]);
  assert.equal(tripOrigin(gone,base(gone,refund.id)),undefined);
  assert.equal(calc(gone,nov).travel.rows.length,0);
});

test('review, station and annual budget comparisons recompute after edits, deletion and recovery',()=>{
  const adjusted=updateLogMeta(ready,entry.id,{amount:95});
  assert.equal(item(adjusted,nov).period.expense,95);
  const cleared=removeLog(adjusted,entry.id);
  assert.equal(calc(cleared,nov).travel.rows.length,0);
  assert.equal(calc(cleared,dec).travel.rows.length,0);
  const restored=restoreLog(cleared,base(adjusted,entry.id));
  assert.equal(item(restored,nov).period.expense,95);
  assert.equal(tripPostings(restored,trip.id,{visitID:'arrival'}).length,1);
  const unrefunded=removeLog(returned,refund.id);
  assert.equal(calc(unrefunded,jan).travel.rows.length,0);
  assert.equal(item(unrefunded,dec).cumulative.expense,73.5);
  const back=restoreLog(unrefunded,base(returned,refund.id));
  assert.equal(item(back,jan).period.expense,-25);
  const lowBudget={...returned,trips:returned.trips.map(t=>({...t,budget:60}))};
  assert.equal(item(lowBudget,nov).over,13.5);assert.equal(item(lowBudget,jan).over,0);
});
test('moving or removing a manual link moves all of its refunds, never changes total spending',()=>{
  const initial=applyLog(applyRecord(bare,{...trip,id:'second'}),{...entry,tripID:trip.id});
  const all=applyLog(initial,refund);
  const move={recordType:'tripLogLink',logID:entry.id};
  const unlinked=applyRecord(all,{...move,tripID:'',expectedTrip:trip.id});
  const linked=applyRecord(unlinked,{...move,tripID:'second',expectedTrip:'',visitID:'lake'});
  assert.equal(item(all,nov).id,trip.id);assert.equal(item(all,dec).id,trip.id);
  assert.equal(item(unlinked,nov),undefined);assert.equal(item(unlinked,dec),undefined);
  assert.equal(item(linked,nov).id,'second');assert.equal(item(linked,dec).id,'second');
  assert.equal(tripPostings(linked,'second',{visitID:'lake'}).length,2);
  assert.equal(tripPostings(linked,trip.id).length,0);
  for(const m of [nov,dec])for(const s of [unlinked,linked])assert.deepEqual(calc(s,m).summary,calc(all,m).summary);
});
test('separate same-title trips, archived completion, full refunds and zero net are preserved',()=>{
  const other=applyRecord(bare,{...trip,id:'second'});
  const p=applyLog(applyLog(other,{...entry,tripID:trip.id}),{...entry,id:'duplicate',tripID:'second'});
  const full=applyLog(p,{...refund,amount:73.5,occurredAt:paid+'T19:00:00+08:00'});
  const s={...full,trips:full.trips.map(t=>({...t,status:'archived',archivedFrom:'completed'}))};
  const r=calc(s,nov).travel;
  assert.equal(r.rows.length,2);assert.equal(r.summary.expense,73.5);
  const row=r.rows.find(x=>x.id===trip.id);
  assert.equal(row.period.logCount,2);assert.equal(row.period.expense,0);
  assert.equal(calc(s,dec).travel.rows.length,2);
  assert.equal(calc(s,dec).trips.length,2);
  assert.match(reviewHTML(s,nov,today),/data-rv-postings/);
});
test('dates keep the nearest earlier entry even across gaps and partially elapsed periods',()=>{
  const day='2025-12-29',s={...bare,logs:[base(pending,entry.id),{...base(pending,entry.id),id:'last',occurredAt:day+'T21:14:00+08:00'}]};
  assert.equal(calc(s,jan).latestEarlierDay,day);
  assert.equal(reviewData(s,jan,'2026-01-03').comparison,null);
  assert.equal(reviewData(s,{period:'week',week:'2026-02-02'},'2026-02-03').latestEarlierDay,day);
  assert.equal(ledgerSpan(s,'2026-01-02','2026-01-31').previous.id,'last');
  assert.deepEqual(ledgerWindow(s,'bad','2026-01-31'),[]);
  assert.deepEqual(ledgerWindow(s,'2025-01-01','bad'),[]);
  assert.deepEqual(ledgerWindow(s,'2025-12-31','2025-11-30'),[]);
});
test('deep links only permit a stop with a valid trip and preserve other date filters',()=>{
  const filters={trip:'西湖 / west',visit:'arrival',from:paid,to:day,category:'交通'};
  assert.deepEqual(workspaceRoute(workspaceHash('logs',filters)).context,filters);
  assert.deepEqual(workspaceRoute('#logs?visit=arrival').context,{});
  assert.deepEqual(workspaceRoute('#logs?trip=bad%0A&visit=arrival').context,{});
  assert.deepEqual(workspaceRoute('#logs?trip=west&visit='+('x'.repeat(81))).context,{trip:'west'});
  assert.deepEqual(workspaceRoute('#travel?trip=west&visit=arrival').context,{trip:'west',visit:'arrival'});
  assert.deepEqual(workspaceRoute('#travel?trip=west&visit=%2Fbad').context,{trip:'west'});
  assert.equal(workspaceHash('travel',{trip:'west',day}),'#travel?trip=west&day='+day);
});
test('user-entered trip titles are escaped in the review and untouched in source data',()=>{
  const s={...ready,trips:ready.trips.map(t=>({...t,title:'春游 <one> & "two"'}))};
  const html=reviewHTML(s,nov,today);
  assert(!html.includes('<one>'));assert(html.includes('&lt;one&gt;'));
  assert.equal(item(s,nov).title,s.trips[0].title);
});

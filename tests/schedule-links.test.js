import test from 'node:test';
import assert from 'node:assert/strict';
import {scheduleFixture} from '../scripts/schedule-fixture.mjs';
import {assetCenterSnapshot,applyLog,applyRecord,removeLog,currentBalance,monthlyBudgetPlan,cashFlowForecast,dueCommitmentTriggers,statementCommitment,
  importStatementRows,upgradeState} from '../Web/model.js';
import {scheduleIndex,belongsToPlan} from '../Web/schedule-index.js';
import {scheduleMatches,scheduleRequest} from '../Web/schedule-links.js';
import {receiptQueue,receiptBatchRequest,receiptBatchDetails,undoReceiptBatchRequest} from '../Web/receipt-queue.js';
import {billingSources} from '../Web/billing-sources.js';
import {renewalBook,memberSnapshot} from '../Web/renewal-match.js';
import {todoList} from '../Web/todo-board.js';
import {formatReminder} from '../Web/message-templates.js';
import {attentionEvents,attentionReminderGroups} from '../Web/attention-model.js';
import {reminderEvents} from '../Web/alerts.js';
import {calendarFile} from '../Web/cloud.js';
import {calendarMonth} from '../Web/calendar.js';
import {recurringReport} from '../Web/recurring-desk.js';
import {logSnapshot} from '../Web/ledger-activity.js';
import {manualDuplicate} from '../Web/statement-reconcile.js';
import {planSnapshot} from '../Web/recurring-match.js';

const {state,bill,plan,entry,payer,day}=scheduleFixture();
const pair=s=>scheduleIndex(s).byPlan.get(plan.id)?.[0];
const act=(s,action,id=action,match=false,p=pair(s))=>scheduleRequest(s,p,action,id,match?scheduleMatches(s,p):[]);
const count=s=>scheduleIndex(s).issues.length;
const forecast=(s,d=day)=>cashFlowForecast(s,1,d).upcoming;
const events=(s,d=day)=>attentionEvents(s,{reference:d,from:d,to:d}).filter(e=>!e.termExpiry);
const get=(s,id=bill.id)=>billingSources(s).get(id);
const totals=s=>[s.logs.length,currentBalance(s,payer),monthlyBudgetPlan(s,day.slice(0,7)).spent];
const paid=applyLog(state,entry);
const cmd=act(paid,'merge','merge-and-settle',true);
const merged=applyRecord(paid,cmd);
const imported={direction:'支出',amount:35,counterparty:entry.title,occurredAt:entry.occurredAt,accountID:payer,
  category:entry.transactionCategory,importKey:'table:video'};
const trigger={kind:'commitmentTrigger',commitmentID:plan.id,occurredAt:entry.occurredAt};
const single=(s,action='confirm')=>({recordType:'recurringMatch',action,id:'one-'+action,commitmentID:plan.id,day,
  expectedPlan:planSnapshot(s.commitments[0]),logID:entry.id,expectedLog:logSnapshot(s.logs.find(l=>l.id===entry.id))});

for(const kind of ['membership','phonePlan','phone','policy'])test('a duplicate '+kind+' has one forecast, one reminder and no blind posting. A confirmed receipt advances it once',()=>{
  const {state,bill,entry,day}=scheduleFixture(undefined,kind);
  assert.equal(count(state),1);
  assert.equal(scheduleIndex(state),scheduleIndex(state));
  assert.equal(events(state).length,1);
  assert.equal(forecast(state).length,1);
  assert.equal(forecast(state)[0].amount,-bill.price);
  assert.equal(reminderEvents(state,day).filter(r=>r.eventType==='recurringExpense').length,0);
  assert.equal(calendarMonth(state,day.slice(0,7),day).plans.filter(e=>e.day===day).length,1);
  assert.equal(dueCommitmentTriggers(state,day).length,0);
  assert.throws(()=>applyLog(state,trigger),/重复/);
  assert.throws(()=>applyRecord(state,{recordType:'commitmentAutomation',commitmentID:plan.id,enabled:true}),/重复/);
  const s=applyLog(state,entry);
  assert(!s.logs[0].renewalReceipt&&!s.logs[0].commitmentID);
  assert.equal(receiptQueue(s).ready,0);
  assert.equal(receiptQueue(s).payments.length,0);
  assert.equal(receiptQueue(s).schedules.length,1);
  assert.equal(forecast(s).length,0);
  const next=applyRecord(s,act(s,'merge','combined',true));
  assert.equal(count(next),0);
  assert.equal(pair(next).status,'managed');
  assert.equal(next.commitments[0].isActive,false);
  assert.equal(next.commitments[0].autoTrigger,false);
  assert.equal(get(next,bill.id).nextBillingDate,'2027-01-03');
  assert.deepEqual(totals(next),totals(s));
  assert.equal(belongsToPlan(next.commitments[0],next.logs[0]),true);
  assert.equal(events(next).length,0);
  assert.equal(forecast(next,'2027-01-03').length,1);
  assert.equal(dueCommitmentTriggers(next,'2027-01-03').length,0);
  assert.ok(next.logs[0].renewalReceipt);
  assert(!next.logs[0].commitmentID);
  assert.equal(next.receiptBatches.length,1);
  assert.equal(receiptQueue(next).rows.length,0);
  assert.equal(renewalBook(next).get(bill.id).payments.length,1);
});

test('merging the schedules without a receipt does not book any expense and supports the existing automation switch',()=>{
  const joined=applyRecord(state,act(state,'merge'));
  assert.deepEqual(totals(joined),totals(state));
  assert.equal(get(joined).nextBillingDate,day);
  assert.equal(forecast(joined).length,1);
  const next=applyLog(joined,entry);
  assert.equal(get(next).nextBillingDate,'2027-01-03');
  assert.equal(next.logs[0].renewalReceipt.mode,'automatic');
  assert.equal(next.commitments[0].receiptMatching,'review');
  assert.throws(()=>applyRecord(next,{...plan,recordType:'commitment'}),/缴费档案/);
  assert.throws(()=>applyLog(next,trigger),/有效/);
  assert.throws(()=>applyRecord(next,{recordType:'commitmentAutomation',commitmentID:plan.id,enabled:true}),/重复/);
  const after=applyLog(next,{kind:'purchaseRefund',amount:35,refundOfID:entry.id,occurredAt:'2026-12-06T10:11:00+08:00'});
  assert.equal(get(after).nextBillingDate,day);
  assert.equal(receiptQueue(after).recent.length,1);
  assert.equal(dueCommitmentTriggers(after,day).length,0);
  assert.equal(events(after).length,1);
  const removed=removeLog(next,entry.id);
  assert.equal(get(removed).nextBillingDate,day);
  assert.equal(forecast(removed).length,1);
  assert.equal(events(removed).length,1);
});

test('separate schedules count twice, never share a receipt, and can be rechecked without starting another automatic debit',()=>{
  const split=applyRecord(state,act(state,'separate'));
  assert.equal(pair(split).status,'separate');
  assert.equal(count(split),0);
  assert.equal(events(split).length,2);
  assert.equal(forecast(split).length,2);
  assert.equal(split.commitments[0].autoTrigger,false);
  const charge=applyLog(split,entry);
  assert.equal(receiptQueue(charge).ready,0);
  assert.equal(receiptQueue(charge).payments.length,2);
  const done=applyRecord(charge,single(charge));
  assert.equal(receiptQueue(done).rows.length,0);
  assert.equal(events(done).length,1);
  assert.equal(forecast(done).length,1);
  const subscription=(s,item=entry)=>({recordType:'renewalMatch',action:'confirm',id:'check-'+item.id,
    memberID:bill.id,day,expectedMember:memberSnapshot(get(s)),expectedLog:logSnapshot(s.logs.find(l=>l.id===item.id)),logID:item.id});
  assert.throws(()=>applyRecord(done,subscription(done)),/变化|独立/);
  assert.throws(()=>applyLog(done,{...entry,id:'another-payment'}),/同日同名/);
  const next=applyLog(done,{...entry,id:'another-payment',confirmSeparate:manualDuplicate(done,entry).snapshot});
  assert.equal(next.logs.length,2);
  assert.equal(receiptQueue(next).ready,1);
  const paid=applyRecord(next,subscription(next,{id:'another-payment'}));
  assert.equal(events(paid).length,0);
  assert.equal(totals(paid)[1],totals(state)[1]-70);
  const billFirst=applyRecord(charge,subscription(charge));
  assert.throws(()=>applyRecord(billFirst,single(billFirst)),/变化|独立/);
  assert.equal(receiptQueue(billFirst).rows.length,0);
  const reopened=applyRecord(split,act(split,'recheck'));
  assert.equal(count(reopened),1);
  assert.equal(dueCommitmentTriggers(reopened,day).length,0);
  assert.equal(forecast(reopened).length,1);
});

test('combined decisions are all-or-nothing, retain separate undo semantics and survive round trips and lost replies',()=>{
  assert.equal(cmd.items.length,1);
  assert.equal(applyRecord(merged,cmd),merged);
  const roundTrip=upgradeState(JSON.parse(JSON.stringify(merged)));
  assert.equal(pair(roundTrip).status,'managed');
  assert.equal(applyRecord(roundTrip,cmd),roundTrip);
  assert.throws(()=>applyRecord(merged,{...cmd,items:[]}),/已被使用/);
  assert.throws(()=>applyRecord(merged,{...cmd,action:'separate',items:[]}),/已被使用/);
  const released=applyRecord(merged,act(merged,'release'));
  assert(!pair(released));
  assert.equal(get(released).nextBillingDate,'2027-01-03');
  assert.equal(released.commitments[0].isActive,false);
  assert.equal(dueCommitmentTriggers(released,day).length,0);
  assert.deepEqual(totals(released),totals(paid));
  assert.equal(applyRecord(released,cmd),released);
  const batch=receiptBatchDetails(merged,merged.receiptBatches[0]);
  const unlinked=applyRecord(merged,undoReceiptBatchRequest(batch,'undo-merge-payment'));
  assert.equal(pair(unlinked).status,'managed');
  assert.equal(get(unlinked).nextBillingDate,day);
  assert.equal(receiptQueue(unlinked).recent[0].reason,'hold');
  assert.deepEqual(totals(unlinked),totals(paid));
  assert.equal(dueCommitmentTriggers(unlinked,day).length,0);
});

test('a stale target, second debit, late refund, unrelated or foreign receipt cannot be silently included',()=>{
  const updated={...paid,memberships:[{...paid.memberships[0],name:'新档案'}]};
  const accounts=paid.accounts.map(a=>a.id===payer?{...a,lastFour:'6789'}:a);
  const refund=applyLog(paid,{kind:'purchaseRefund',amount:5,refundOfID:entry.id,occurredAt:entry.occurredAt});
  const repeated=applyLog(paid,{...entry,id:'second',confirmSeparate:manualDuplicate(paid,entry).snapshot});
  for(const s of [updated,{...paid,accounts},refund,repeated]){
    assert.throws(()=>applyRecord(s,cmd),/变化|差异/);
    assert(!s.commitments[0].billingDelegate);
    assert.equal(s.receiptBatches,undefined);
  }
  assert.equal(scheduleMatches(refund,pair(refund)).length,0);
  assert.equal(scheduleMatches(repeated,pair(repeated)).length,0);
  for(const item of [{...cmd.items[0],sourceID:'unrelated'},{...cmd.items[0],day:'2023-08-01'},null])
    assert.throws(()=>applyRecord(paid,{...cmd,items:[item]}),/只能核对|编号/);
  assert.throws(()=>applyRecord(paid,single(paid)),/重复/);
  assert.throws(()=>applyRecord(paid,receiptBatchRequest(receiptQueue(paid).rows,'force')),/差异/);
});

test('only distinctive matching monthly costs qualify. No annual, weekly, expiring, generic, liability or currency shortcuts',()=>{
  const changes=[
    {kind:'income'},{frequency:'weekly'},{kind:'debtService'},{totalTerms:3},{isActive:false},
    {amount:plan.amount+0.01},{cashAccountID:'cash'},{dueDay:5},{endDate:'2026-11-01'}
  ];
  for(const change of changes)assert.equal(count({...state,commitments:[{...plan,...change}]}),0);
  for(const change of [{billingCycle:'yearly'},{billingCycle:'quarterly'},{status:'paused'},{autoRenew:false},{renewUnknown:true},
     {nextBillingDate:'2026-12-02'},{price:99},{paymentAccountID:'cash'},{nextBillingDate:''}])
    assert.equal(count({...state,memberships:[{...get(state),...change}]}),0,JSON.stringify(change));
  for(const name of ['会员','服务','消费','自动扣款','充值','月租','账单','/','1234','支付宝']){
    assert.equal(count({...state,memberships:[{...get(state),name}],commitments:[{...plan,name}]}),0);
  }
  const fx={...state,accounts:state.accounts.map(a=>a.id===payer?{...a,currency:'美元'}:a)};
  assert.equal(count(fx),0);
  const specific={...state,commitments:[{...plan,name:'  云岭影院  '}]};
  assert.equal(count(specific),1);
});

test('ambiguous plan ownership, archived sources, paused members and changed agreements can be repaired without deleting records',()=>{
  const p2={...plan,id:'broadband-alt'};
  const both={...state,commitments:[plan,p2]};
  assert.equal(count(both),2);
  const a=applyRecord(both,act(both,'merge'));
  const b=scheduleIndex(a).byPlan.get(p2.id)[0];
  assert.throws(()=>applyRecord(a,act(a,'merge','different',false,b)),/另一项/);
  const paused={...merged,memberships:[{...get(merged),status:'paused'}]};
  assert.equal(forecast(paused,'2027-01-03').length,0);
  assert.equal(dueCommitmentTriggers(paused,'2027-01-03').length,0);
  const missing={...merged,memberships:[]};
  assert.equal(count(missing),1);
  assert.equal(pair(missing).status,'missing');
  assert.throws(()=>applyRecord(missing,act(merged,'release')),/变化/);
  const repaired=applyRecord(missing,act(missing,'release'));
  assert.equal(count(repaired),0);
  assert.equal(repaired.logs.length,1);
  assert.equal(repaired.commitments[0].isActive,false);
  const edited={...merged,memberships:[{...get(merged),price:77}]};
  assert.equal(forecast(edited,'2027-01-03')[0].amount,-77);
  assert.equal(totals(edited)[1],totals(merged)[1]);
});

test('statement import checks pair eligibility before linking. The original row survives a duplicate batch import',()=>{
  assert.equal(statementCommitment(state,imported),null);
  const invalid=importStatementRows(state,[{...imported,linkPlan:plan.id}],payer,{batch:true});
  assert.equal(invalid.applied,0);
  const result=importStatementRows(state,[imported],payer,{batch:true});
  assert.equal(result.applied,1);
  const paid=result.state,id=paid.statementBatches[0].id;
  assert.equal(receiptQueue(paid).importsByPlan.get(id).size,1);
  const done=applyRecord(paid,act(paid,'merge','imported',true));
  assert.equal(done.logs[0].statementBatch,id);
  assert.equal(done.logs[0].renewalReceipt.batchID,'imported');
  assert.equal(receiptQueue(done).ready,0);
  const again=importStatementRows(done,[imported],payer,{batch:true});
  assert.equal(again.skipped,1);
  assert.deepEqual(totals(again.state),totals(paid));
});

test('the selected schedule has one actionable event in the todo, reminder and ICS. Coverage and period report use the actual contract',()=>{
  const reference=new Date(day+'T12:00:00+08:00');
  const before={...state,notificationSettings:{attention:{
    enabled:true,enabledAt:'2026-10-01T00:00:00Z',time:'08:00',monthly:false,weekly:false,event:true,dueDay:true,
    categories:['membership','recurringExpense']
  }}};
  const todo=todoList(before,{reference,day}).groups.flatMap(g=>g.rows).filter(t=>t.event.sourceID===bill.id);
  assert.equal(todo.length,1);
  assert.equal(todo[0].action,'核对重复安排');
  assert.match(todo[0].note,/预测暂计一笔/);
  const outgoing=s=>attentionReminderGroups(s,reference).flatMap(g=>g.events).filter(e=>[plan.id,bill.id].includes(e.sourceID));
  const messages=outgoing(before);
  assert.equal(messages.length,1);
  assert.equal(messages[0].schedulePlanID,plan.id);
  assert.match(formatReminder(messages,{today:day}).text,/月度安排待核对/);
  assert.match(formatReminder(messages,{today:day}).text,/自动入账已暂停/);
  assert.equal(outgoing({...merged,notificationSettings:before.notificationSettings}).length,0);
  const alerts=reminderEvents(before,reference).filter(e=>[bill.id,plan.id].includes(e.sourceID));
  assert.equal(alerts.length,1);
  assert.equal(alerts[0].schedulePlanID,plan.id);
  assert.equal(calendarMonth(before,'2026-12',day).plans.find(e=>e.sourceID===bill.id).label,'核对安排');
  const dates=s=>calendarFile(s,day).split('\r\n').filter(line=>line.startsWith('DTSTART'));
  assert.deepEqual(dates(before),['DTSTART;VALUE=DATE:20261203','DTSTART;VALUE=DATE:20270103','DTSTART;VALUE=DATE:20270203']);
  assert.deepEqual(dates(merged),dates(before).slice(1));
  const report=s=>recurringReport(s,{month:'2026-12'},day);
  assert.equal(report(merged).cards[0].events[0].actual.id,entry.id);
  assert.equal(report(merged).count.recorded,1);
  assert.equal(report(merged).total.expense,35);
  assert.equal(assetCenterSnapshot(merged,reference).fixedMonthly,35);
  const edited={...merged,memberships:[{...get(merged),price:68}]};
  assert.equal(assetCenterSnapshot(edited,reference).fixedMonthly,35);
  assert.equal(assetCenterSnapshot(edited,new Date('2027-01-10T00:00:00Z')).fixedMonthly,68);
  assert.equal(report(edited).total.expense,35);
  assert.equal(recurringReport(edited,{month:'2027-01'},'2027-01-03').total.expense,68);
});
test('31st contracts keep their billing day through February, refunds and subsequent exact billing',()=>{
  const {state,entry}=scheduleFixture('2024-01-31');
  const first=applyLog(state,entry);
  const joined=applyRecord(first,act(first,'merge','a',true));
  const next=applyLog(joined,{...entry,id:'feb',occurredAt:'2024-02-29T08:00:00+08:00'});
  assert.equal(get(next).nextBillingDate,'2024-03-31');
  assert.equal(recurringReport(next,{month:'2024-02'},'2024-02-29').cards[0].events[0].actual.id,'feb');
  assert.equal(forecast(next,'2024-03-30').length,1);
  assert.equal(events(next,'2024-02-29').length,0);
  const refund=applyLog(next,{kind:'purchaseRefund',refundOfID:'feb',amount:35,occurredAt:'2024-03-02T11:00:00+08:00'});
  const report=recurringReport(refund,{month:'2024-02'},'2024-03-03');
  assert.equal(report.cards[0].events[0].review.candidates.length,1);
  assert.equal(report.count.recorded,0);
  assert.equal(dueCommitmentTriggers(refund,'2024-03-31').length,0);
  assert.equal(events(refund,'2024-02-29').length,1);
});

import {monthlyCandidates} from '../Web/statement-import.js';
test('the three-month suggestion excludes existing billing records and already linked receipts including historical titles',()=>{
  const {state,entry}=scheduleFixture('2026-03-03','phonePlan');
  const rows=['01','02','03'].map((m,i)=>({...paid.logs[0],id:'e'+i,title:entry.title,counterparty:entry.title,
    occurredAt:'2026-'+m+'-03T08:00:00+08:00',entries:[{accountID:payer,monetaryDelta:-entry.amount}]}));
  const base={...state,commitments:[],logs:rows};
  assert.equal(monthlyCandidates(base,'2026-03-12').length,0);
  const prior={...base,phonePlans:[],phones:[]};
  assert.equal(monthlyCandidates(prior,'2026-03-12').length,1);
  const archived={...prior,logs:rows.map(log=>({...log,renewalReceipt:{sourceType:'phonePlan',sourceID:'old'}}))};
  assert.equal(monthlyCandidates(archived,'2026-03-12').length,0);
});
test('a merge may take just the selected statement even with multiple independent receipts in different periods',()=>{
  const {state,entry}=scheduleFixture('2026-11-03');
  const row=(month,id)=>({...imported,occurredAt:'2026-'+month+'-03T09:00:00+08:00',importKey:'table:'+id});
  const early=importStatementRows(state,[row('11','early')],payer,{batch:true}).state;
  const late=importStatementRows(early,[row('12','late')],payer,{batch:true}).state;
  const offers=scheduleMatches(late,pair(late));
  assert.equal(offers.length,2);
  const selected=offers.filter(r=>r.candidates[0].log.statementBatch===late.statementBatches[0].id);
  const result=applyRecord(late,scheduleRequest(late,pair(late),'merge','only-late',selected));
  assert.equal(result.receiptBatches[0].items.length,1);
  assert.equal(get(result).nextBillingDate,'2026-11-03');
  assert(!result.logs.find(l=>l.importKey==='table:early').renewalReceipt);
  assert.equal(receiptQueue(result).payments.length,1);
  assert.equal(receiptQueue(result).payments[0].day,'2026-11-03');
  assert.equal(entry.amount,bill.price);
});

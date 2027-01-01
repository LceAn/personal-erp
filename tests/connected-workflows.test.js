import test from 'node:test';
import assert from 'node:assert/strict';
import {seededState,applyLog,applyRecord,updateLogMeta,removeLog,restoreLog,monthlyBudgetPlan,budgetBucket,
  ledgerWindow,monthWindow,summarizeLogs,rangeReport,annualBudgetSummary,importStatementRows,currentBalance,
  dueCommitmentTriggers,roundMoney} from '../Web/model.js';
import {calendarMonth} from '../Web/calendar.js';
import {attentionEvents} from '../Web/attention-model.js';
import {recurrenceRecord} from '../Web/recurrence.js';
import {logSnapshot} from '../Web/ledger-activity.js';
import {planSnapshot,receiptReview} from '../Web/recurring-match.js';
import {recurringReport} from '../Web/recurring-desk.js';
import {dashboardMonth,inCashFlow} from '../Web/dashboard.js';
import {annualPlanHTML} from '../Web/annual-plan.js';
import {reviewData} from '../Web/review-data.js';
import {workspaceHash,workspaceRoute} from '../Web/workspace.js';

const day='2026-12-03',month=day.slice(0,7),accountID='cmb_debit';
const plan={id:'home-internet',kind:'fixedCost',name:'家庭宽带',cashAccountID:accountID,amount:66,
  isActive:true,autoTrigger:true,dueDay:3,category:'通讯网络',startDate:'2026-12-01'};
const fresh=(changes={})=>({...seededState(),logs:[],commitments:[{...plan,...changes}]});
const raw={id:'bill',title:plan.name,accountID,amount:66,kind:'expense',transactionCategory:plan.category,
  occurredAt:day+'T09:00:00+08:00'};
const submit=(state,action,log=state.logs[0],id=action)=>({recordType:'recurringMatch',id,action,
  commitmentID:plan.id,expectedPlan:planSnapshot(state.commitments[0]),
  ...(['mode','resume'].includes(action)?{}:{logID:log.id,expectedLog:logSnapshot(log)}),
  ...(action==='mode'?{mode:'exact'}:{day})});
const exact=()=>{const s=fresh();return applyRecord(s,submit(s,'mode'));};
const check=s=>receiptReview(s,s.commitments[0],day);
const trigger=s=>dueCommitmentTriggers(s,day);
const events=s=>attentionEvents(s,{from:day,to:day,reference:day}).filter(e=>e.sourceID===plan.id);
const report=s=>recurringReport(s,{month},day).cards[0].events[0];

test('one receipt closes the occurrence without creating a second payment or losing the raw log',()=>{
  const s=exact(),next=applyLog(s,raw),row=next.logs[0];
  assert.equal(row.commitmentID,plan.id);
  assert.equal(row.periodMatch.mode,'automatic');
  assert.equal(row.recurrencePeriod,'month:'+month);
  assert.equal(row.kind,'expense');
  assert.equal(next.commitments[0].receiptHistory[0].logID,row.id);
  assert.equal(s.commitments[0].receiptHistory.length,1);
  assert.equal(currentBalance(next,accountID),currentBalance(s,accountID)-66);
  assert.equal(report(next).actual.id,row.id);
  assert.equal(calendarMonth(next,month,day).plans.some(e=>e.sourceID===plan.id),false);
  assert.equal(events(next).length,0);assert.equal(trigger(next).length,0);
  assert.equal(monthlyBudgetPlan(next,month).items[1].spent,66);
  for(const period of ['month','year','week']){
    assert.equal(reviewData(next,{period,month,year:2026,week:day},day).summary.expense,66);
  }
  assert.deepEqual(applyLog(next,raw),next);
  assert.throws(()=>applyLog(next,{kind:'commitmentTrigger',commitmentID:plan.id,occurredAt:raw.occurredAt}),/已经记账/);
});

test('suggestions suppress scheduled duplicates, exclude transfers and wait for explicit confirmation',()=>{
  let s=applyLog(fresh(),{...raw,title:'另一家商户'});
  assert.equal(check(s).candidates[0].reason,'name');
  assert.equal(trigger(s).length,0);
  assert.equal(events(s)[0].needsReceiptReview,true);
  assert.equal(events(s)[0].amount,null);
  assert.equal(calendarMonth(s,month,day).plans.find(e=>e.sourceID===plan.id).label,'待匹配');
  assert.throws(()=>applyLog(s,{kind:'commitmentTrigger',commitmentID:plan.id,occurredAt:raw.occurredAt}),/待核对/);
  const request=submit(s,'confirm');
  const stale=updateLogMeta(s,raw.id,{amount:67});
  assert.throws(()=>applyRecord(stale,request),/流水已变化/);
  s=applyRecord(s,request);
  assert.equal(s.logs[0].periodMatch.mode,'confirm');
  assert.equal(s.logs.length,1);
  assert.equal(applyRecord(s,request),s);
  assert.throws(()=>applyRecord(s,{...request,id:'retry-with-new-payload'}),/变化/);
  assert.throws(()=>applyRecord(s,{...request,action:'unlink'}),/编号/);
  const unlinked=applyRecord(s,submit(s,'unlink'));
  assert(!unlinked.logs[0].commitmentID);assert(check(unlinked).hold);assert.equal(trigger(unlinked).length,0);
  const ignored=applyRecord(unlinked,submit(unlinked,'ignore'));
  assert.equal(check(ignored).candidates.length,0);assert.equal(trigger(ignored).length,0);
  assert.equal(check(applyRecord(ignored,submit(ignored,'restore'))).candidates.length,1);
  const resumed=applyRecord(ignored,submit(ignored,'resume'));
  assert.equal(trigger(resumed).length,1);
  for(const input of [
    {...raw,kind:'transfer',fromAccountID:accountID,toAccountID:'alipay'},
    {...raw,amount:72,title:'其他'}, {...raw,accountID:'alipay'}, {...raw,kind:'income'}
  ])assert.equal(check(applyLog(exact(),input)),null);
});

test('mixed direction, close amounts, generic labels, skipped periods and conflicts do not auto-settle',()=>{
  const s=exact();
  for(const [patch,reason] of [[{amount:65.99},'amount'],[{title:'消费'},'name'],[{occurredAt:'2026-12-04T07:00:00+08:00'},'date']]){
    const next=applyLog(s,{...raw,...patch});assert.equal(check(next).candidates[0].reason,reason);
    assert.equal(next.logs[0].commitmentID,undefined);assert.equal(trigger(next).length,0);
  }
  const conflict=applyLog({...s,commitments:[...s.commitments,{...s.commitments[0],id:'second'}]},raw);
  assert.equal(check(conflict).candidates[0].reason,'plans');assert.equal(trigger(conflict).length,0);
  for(const patch of [{kind:'debtService'},{totalTerms:3},{isActive:false},{skippedPeriods:['month:'+month]}]){
    const next=applyLog({...s,commitments:[{...s.commitments[0],...patch}]},raw);
    assert.equal(check(next),null);assert(!next.logs[0].commitmentID);
  }
  const stopped=applyRecord(s,{...submit(s,'mode',null,'disable'),mode:'review'});
  assert(!applyLog(stopped,raw).logs[0].commitmentID);
});

test('automatic matches are rechecked on edit, undo and removal. A stale restore cannot claim another paid period',()=>{
  let s=applyLog(exact(),raw),original=s.logs[0];
  for(const patch of [{amount:69},{accountID:'alipay'},{occurredAt:'2026-12-04T02:00:00Z'}, {title:'不相关'}]){
    const next=updateLogMeta(s,raw.id,patch);
    assert.equal(next.logs[0].commitmentID,undefined);assert(check(next).hold);
    assert.equal(trigger(next).length,0);assert.equal(next.commitments[0].receiptHistory[0].action,'changed');
  }
  const removed=removeLog(s,original.id);assert.equal(trigger(removed).length,0);assert.equal(removed.logs.length,0);
  const restored=restoreLog(removed,original);
  assert.equal(trigger(restored).length,0);assert.equal(restored.logs.length,1);
  const another=applyLog(removed,{...raw,id:'other'});
  const current=applyRecord(another,submit(another,'confirm'));
  assert.throws(()=>restoreLog(current,original),/重复恢复/);
  s=applyLog(s,{kind:'purchaseRefund',refundOfID:raw.id,id:'refund',amount:66,occurredAt:day+'T11:00:00+08:00'});
  assert.equal(monthlyBudgetPlan(s,month).spent,0);assert.equal(report(s).refund,66);
  assert.equal(trigger(s).length,0);assert.equal(s.logs.length,2);
});

test('complete imports are reconciled together, preserve the original balance and replay safely',()=>{
  const s=exact();
  const line={accountID,importKey:'table:bill-1',occurredAt:raw.occurredAt,direction:'支出',amount:66,counterparty:raw.title,category:plan.category};
  const options={batch:true,preserve:true};
  const result=importStatementRows(s,[line],null,options);
  assert.equal(result.applied,1);assert.equal(result.failed.length,0);
  assert.equal(currentBalance(result.state,accountID),currentBalance(s,accountID));
  assert.equal(report(result.state).actual.importKey,line.importKey);
  const retry=importStatementRows(result.state,[line],null,options);
  assert.equal(retry.applied,0);assert.equal(retry.skipped,1);assert.deepEqual(retry.state,result.state);
  const both=importStatementRows(s,[line,{...line,importKey:'table:bill-2'}],null,options);
  assert.equal(both.applied,2);assert.equal(check(both.state).candidates.length,2);
  assert.equal(trigger(both.state).length,0);
  assert.equal(both.state.logs.filter(l=>l.commitmentID).length,0);
});

test('weekly income uses the due week, cross-month review retains the actual settlement day',()=>{
  const s=fresh({frequency:'weekly',weekday:1,startDate:'2026-11-01',kind:'income',receiptMatching:'exact'});
  const actual=applyLog(s,{...raw,kind:'income',occurredAt:'2026-11-30T07:00:00+08:00'});
  assert.equal(recurrenceRecord(actual,s.commitments[0],day)?.id,raw.id);
  assert.equal(dashboardMonth(actual,'2026-11').income,66);assert.equal(dashboardMonth(actual,month).income,0);
  assert.equal(dueCommitmentTriggers(actual,day).length,0);
});

test('budget, date index, ledger, cash and annual cutoffs agree after corrections and refunds',()=>{
  let s={...fresh(),commitments:[]};
  for(const [i,category] of ['通讯网络','水电燃气','生鲜买菜','居住','餐饮','购物'].entries()){
    s=applyLog(s,{...raw,id:'expense-'+i,transactionCategory:category,amount:50});
  }
  assert.equal(monthlyBudgetPlan(s,month).items[1].spent,250);
  assert.equal(budgetBucket({category:'constructor'}),'lifestyle');
  assert.equal(monthWindow(s,month).length,6);assert.equal(ledgerWindow(s,day,day).length,6);
  const earlier=annualBudgetSummary(s,2026,'2026-12-02');
  assert.equal(earlier.ytd.expense,0);assert.equal(earlier.months[11].logCount,0);
  assert.match(annualPlanHTML(earlier),/from=2026-12-01&amp;to=2026-12-02/);
  s=updateLogMeta(s,'expense-0',{occurredAt:'2026-11-30T15:59:59.999Z'});
  assert.equal(monthWindow(s,month).length,5);assert.equal(monthWindow(s,'2026-11').length,1);
  s=applyLog(s,{kind:'purchaseRefund',id:'refund',refundOfID:'expense-0',amount:30,occurredAt:'2026-12-01T00:00:00+08:00'});
  s=applyLog(s,{kind:'transfer',fromAccountID:accountID,toAccountID:'alipay',amount:45,occurredAt:raw.occurredAt});
  const r=dashboardMonth(s,month);
  assert.equal(r.expense,220);
  assert.equal(monthlyBudgetPlan(s,month).spent,r.expense);
  const logSet=monthWindow(s,month).filter(row=>inCashFlow(s,row,'expense')&&budgetBucket(row)==='essential');
  assert.equal(summarizeLogs(s,logSet).expense,170);
  assert.equal(workspaceHash('logs',{month,bucket:'essential'}),'#logs?month=2026-12&flow=expense&bucket=essential');
  assert.equal(workspaceRoute('#logs?flow=income&bucket=lifestyle').context.bucket,undefined);
  assert.equal(workspaceRoute('#logs?bucket=constructor').context.bucket,undefined);
});

test('foreign spending rounds after aggregation. Tiny posted entries remain traceable.',()=>{
  const s=fresh();s.accounts[0].currency='日元';s.exchangeRates={日元:0.048};
  s.logs=Array.from({length:4},(_,i)=>({id:'a'+i,kind:'expense',occurredAt:raw.occurredAt,category:'c'+i,entries:[{accountID,monetaryDelta:-1}]}));
  assert.equal(monthlyBudgetPlan(s,month).spent,.19);
  assert.equal(monthlyBudgetPlan(s,month).items[2].spent,.19);
  assert.equal(rangeReport(s,day,day).expense,.19);
  assert.equal(annualBudgetSummary(s,2026,day).ytd.expense,.19);
  const small={...s,exchangeRates:{日元:.004}};
  assert.equal(s.logs.filter(row=>inCashFlow(small,row,'expense')).length,4);
  assert.equal(monthlyBudgetPlan(small,month).spent,roundMoney(.016));
});


import {batchPlanChoices,manualDuplicate,previewAutoPlans,undoStatementLinks} from '../Web/statement-reconcile.js';
const bill={accountID,importKey:'table:home',direction:'支出',amount:66,counterparty:plan.name,
  payMethod:'储蓄卡',occurredAt:raw.occurredAt,category:plan.category};
const post=(s,rows,preserve=false)=>importStatementRows(s,rows,null,{batch:true,preserve});
const runSchedule=s=>applyLog(s,{kind:'commitmentTrigger',id:'trigger',...trigger(s)[0]});

test('scheduled before import: one payment, explicit provenance, replay, detach and safe undo',()=>{
  const s=runSchedule(exact()),original=s.logs[0];
  const [choice]=batchPlanChoices(s,[bill]);
  assert.equal(choice.suggested,original.id);assert(choice.auto);
  const rejected=post(s,[bill]);
  assert.equal(rejected.applied,0);assert.equal(rejected.failed.length,1);
  const row={...bill,existingReceipt:{action:'attach',expected:choice.snapshot,logID:original.id}};
  for(const preserve of [false,true]){
    const {state,applied,matched,failed}=post(s,[row],preserve);
    assert.deepEqual(failed,[]);assert.equal(applied,0);assert.equal(matched,1);
    assert.equal(state.logs.length,1);assert.equal(state.logs[0].id,original.id);
    assert.equal(state.logs[0].statementReceipt.counterparty,plan.name);
    assert.equal(state.statementBatches[0].adjustments,0);
    assert.equal(currentBalance(state,accountID),currentBalance(s,accountID));
    assert.equal(monthlyBudgetPlan(state,month).spent,66);
    assert.equal(post(state,[row]).skipped,1);
    assert.equal(post(state,[{...row,amount:65}]).failed.length,1);
    assert.equal(trigger(state).length,0);
    const request={...submit(state,'detach'),expectedSource:row.importKey};
    assert.throws(()=>applyRecord(state,{...request,expectedSource:'invalid'}),/变化/);
    const detached=applyRecord(state,request);
    assert.deepEqual(detached.logs,s.logs);assert.equal(trigger(detached).length,0);
    assert.equal(applyRecord(detached,request),detached);
    const undone=undoStatementLinks(state,state.statementBatches[0].id);
    assert.deepEqual(undone.logs,s.logs);assert.equal(trigger(undone).length,0);
  }
  const wrong={...row,amount:60};
  assert.equal(post(s,[wrong]).failed.length,1);
  assert.equal(post(s,[{...row,accountID:'alipay'}]).failed.length,1);
  const changed=updateLogMeta(s,original.id,{title:'已编辑'});
  assert.equal(post(changed,[row]).failed.length,1);
  const duplicate={...row,importKey:'table:home2'};
  const group=post(s,[row,duplicate]);
  assert.equal(group.failed.length,1);assert.equal(group.state.logs.length,1);
  const options=batchPlanChoices(s,[row,duplicate]);
  assert.equal(options.filter(c=>c.suggested).length,0);
  const separate=post(s,[{...row,existingReceipt:{action:'separate',expected:choice.snapshot}}]);
  assert.equal(separate.applied,1);assert.equal(separate.state.logs.length,2);
  assert.equal(monthlyBudgetPlan(separate.state,month).spent,132);
});

test('direct entry after scheduled posting cannot double charge silently, including changed amounts',()=>{
  const s=runSchedule(exact());
  for(const amount of [66,72]){
    const input={...raw,amount};
    const duplicate=manualDuplicate(s,input);
    assert.equal(duplicate.log.id,'trigger');
    assert.throws(()=>applyLog(s,input),/同日同名/);
    const second=applyLog(s,{...input,confirmSeparate:duplicate.snapshot});
    assert.equal(second.logs.length,2);
    assert.equal(second.logs.filter(l=>l.commitmentID).length,1);
  }
  assert.equal(manualDuplicate(s,{...raw,accountID:'alipay'}),null);
  assert.equal(manualDuplicate(s,{...raw,title:'另一笔'}),null);
  assert.equal(manualDuplicate(s,{...raw,kind:'income'}),null);
});

test('batch matching honours preview opt-out and refuses to silently switch the suggested plan',()=>{
  const s=exact();
  assert.equal(previewAutoPlans(s,[bill]).get(bill.importKey).id,plan.id);
  assert.equal(previewAutoPlans(s,[bill,{...bill,importKey:'table:next'}]).size,0);
  const off=post(s,[{...bill,skipAutoMatch:true}]).state;
  assert(!off.logs[0].commitmentID);assert(check(off));assert(!trigger(off).length);
  assert.throws(()=>post(s,[{...bill,expectedAutoPlan:'other'}]),/自动关联条件/);
  assert.throws(()=>post(fresh(),[{...bill,expectedAutoPlan:plan.id}]),/自动关联条件/);
  const manual=post(fresh(),[{...bill,linkPlan:plan.id}]).state;
  assert.equal(manual.logs[0].periodMatch.mode,'statement');
  assert.equal(manual.commitments[0].receiptHistory[0].action,'statement');
  const undone=undoStatementLinks(manual,manual.statementBatches[0].id);
  assert.equal(trigger({...undone,logs:[]}).length,0);
  assert.equal(undone.commitments[0].receiptHistory[0].action,'reverted');
});


import {reminderEvents} from '../Web/alerts.js';
import {formatReminder} from '../Web/message-templates.js';
import {cashFlowForecast} from '../Web/model.js';
import {todoList,runway} from '../Web/todo-board.js';
import {attentionReminderGroups} from '../Web/attention-model.js';

test('a receipt awaiting review is actionable in the calendar, todo, bell and message with no extra projected debit',()=>{
  const reference=new Date(day+'T12:00:00+08:00');
  const state=applyLog({...fresh(),notificationSettings:{attention:{
    enabled:true,enabledAt:'2026-10-01T00:00:00Z',time:'08:00',monthly:false,weekly:false,event:true,dueDay:true,categories:['recurringExpense']
  }}},{...raw,amount:67});
  const bell=reminderEvents(state,reference).find(e=>e.sourceID===plan.id);
  assert(bell.needsReceiptReview);assert.match(bell.note,/差异/);assert.equal(bell.day,day);
  const task=todoList(state,{reference,day}).groups.flatMap(g=>g.rows).find(t=>t.event.sourceID===plan.id);
  assert.equal(task.title,'核对家庭宽带流水');assert.match(task.note,/差异/);
  assert.equal(task.amount,null);assert.equal(task.action,'核对已有流水');
  assert.equal(runway(state,reference,1).rows[0].names.some(n=>n.includes(plan.name)),false);
  assert.equal(cashFlowForecast(state,3,reference).upcoming.some(e=>e.label===plan.name),false);
  const reminders=s=>attentionReminderGroups(s,reference).flatMap(g=>g.events).filter(e=>e.sourceID===plan.id);
  const notices=reminders(state);
  assert.equal(notices.length,1);
  const all={...state,notificationSettings:{attention:{...state.notificationSettings.attention,monthly:true,weekly:true}}};
  const batches=attentionReminderGroups(all,reference);
  assert.equal(new Set(batches.map(b=>b.id)).size,batches.length);
  assert.equal(batches.filter(b=>b.events.some(e=>e.sourceID===plan.id)).length,3);
  for(const group of batches)assert(group.events.filter(e=>e.sourceID===plan.id).length<=1);
  const text=formatReminder(notices,{today:day}).text;
  assert.match(text,/周期流水待核对/);assert.match(text,/差异/);assert.doesNotMatch(text,/扣款账户余额|计划金额/);
  const next=applyRecord(state,submit(state,'confirm'));
  assert.equal(reminders(next).length,0);
  assert.equal(reminderEvents(next,reference).some(e=>e.sourceID===plan.id),false);
  assert.equal(monthlyBudgetPlan(next,month).spent,67);
});

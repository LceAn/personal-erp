import test from 'node:test';
import assert from 'node:assert/strict';
import {seededState,applyLog,applyRecord,updateLogMeta,removeLog,restoreLog,monthlyBudgetPlan,currentBalance,
  dataPrompts,importStatementRows,cashFlowForecast,dueCommitmentTriggers} from '../Web/model.js';
import {memberSnapshot,renewalBook,renewalWindow,renewalPeriod} from '../Web/renewal-match.js';
import {logSnapshot} from '../Web/ledger-activity.js';
import {digitalSnapshot} from '../Web/digital-model.js';
import {attentionEvents} from '../Web/attention-model.js';
import {todoList} from '../Web/todo-board.js';
import {financeDay} from '../Web/recurrence.js';
import {calendarMonth} from '../Web/calendar.js';
import {reviewData} from '../Web/review-data.js';
import {formatReminder} from '../Web/message-templates.js';
import {batchPlanChoices,previewAutoRenewals,undoStatementLinks} from '../Web/statement-reconcile.js';

const day='2026-12-03',reference=new Date(day+'T12:00:00+08:00'),accountID='cmb_debit';
const row={id:'video',status:'active',autoRenew:true,name:'腾讯视频',price:178,billingCycle:'yearly',
  paymentAccountID:accountID,nextBillingDate:day,renewalDate:'2026-12-10',
  entitlements:[{name:'主卡',end:'2026-12-10',time:'22:33'},{name:'副卡',end:'2026-12-08'}]};
const base=(patch={})=>({...seededState(),memberships:[{...row,...patch}],logs:[],commitments:[],digitalAssets:[]});
const tx={id:'debit',kind:'expense',accountID,title:row.name,amount:178,transactionCategory:'文化娱乐',occurredAt:day+'T08:00:00+08:00'};
const bill={accountID,importKey:'table:receipt',direction:'支出',amount:tx.amount,occurredAt:tx.occurredAt,counterparty:tx.title,category:tx.transactionCategory};
const post=(s,rows,preserve=false)=>importStatementRows(s,rows,null,{batch:true,preserve});
const current=s=>s.memberships[0],next=s=>financeDay(current(s).nextBillingDate);
const book=s=>renewalBook(s).get(row.id),period=(s,on=day)=>renewalPeriod(book(s),on);
const events=s=>attentionEvents(s,{from:day,to:day,reference}).filter(e=>e.sourceID===row.id);
const prompts=s=>dataPrompts(s,reference).filter(p=>p.id.startsWith('membership-renew-'));
const calendar=s=>calendarMonth(s,day.slice(0,7),reference).plans.filter(e=>e.renewalDay===day);
const request=(s,action,log=s.logs.find(l=>l.kind==='expense'),overrides={})=>({
  recordType:'renewalMatch',memberID:row.id,expectedMember:memberSnapshot(current(s)),id:'op-'+action,action,
  ...(action==='mode'?{mode:'exact'}:{day}),
  ...(log&&!['mode','skip','undoSkip'].includes(action)?{logID:log.id,expectedLog:logSnapshot(log)}:{}),...overrides
});
const exact=(settings={})=>{const s=base(settings);return applyRecord(s,request(s,'mode'));};

test('a VIP purchase with no definitive term cannot rewrite a configured yearly contract or its rights',()=>{
  const s=base(),n=applyLog(s,{...tx,title:'腾讯视频 VIP 续费',amount:30,occurredAt:'2026-12-04T01:00:00Z'});
  assert.equal(n.memberships.length,1);assert.deepEqual(n.memberships,s.memberships);
  assert.equal(n.logs[0].purchaseAutomation,undefined);
  assert.equal(period(n).candidates[0].reason,'amount');
  const display=digitalSnapshot(n,'2027-01-01').subscriptions[0];
  assert.equal(display.date,'2027-12-03');
  assert.equal(display.window.first,day);assert.equal(display.window.pending,true);
  assert.equal(display.window.focus,day);
  assert.equal(prompts(n)[0].needsReceiptReview,true);
  assert.equal(calendar(n)[0].label,'待匹配');
  const [event]=events(n);
  assert.equal(event.amount,null);assert.equal(event.direction,'none');
  assert.match(JSON.stringify(formatReminder([event],{today:day})),/订阅扣费待核对/);
  const task=todoList({...n,attentionMarks:{[event.id]:{action:'seen'}}},{reference}).groups.flatMap(g=>g.rows).find(r=>r.id===event.id);
  assert(task.money);assert.match(task.title,/核对/);
  assert.equal(cashFlowForecast(n,5,reference).upcoming.some(e=>e.label===row.name),false);
});

test('auto-match is opt-in, idempotent and requires one distinctive name, account, day, price and currency',()=>{
  const s=base(),pending=applyLog(s,tx);
  assert.equal(next(pending),day);assert.equal(period(pending).candidates[0].reason,'exact');
  const enabled=exact(),n=applyLog(enabled,tx);
  assert.deepEqual(applyLog(n,tx),n);assert.equal(n.logs.length,1);
  assert.equal(currentBalance(n,accountID),currentBalance(enabled,accountID)-178);
  assert.equal(next(n),'2027-12-03');assert.equal(period(n).paid.mode,'automatic');
  assert.deepEqual(current(n).entitlements,row.entitlements);assert.equal(current(n).renewalDate,row.renewalDate);
  assert.equal(current(n).receiptHistory[0].logID,tx.id);
  assert.equal(renewalWindow(book(n),day).next,'2027-12-03');
  assert.deepEqual([events(n).length,calendar(n).length,prompts(n).length],[0,0,0]);
  assert.equal(monthlyBudgetPlan(n,'2026-12').spent,178);
  for(const p of ['week','month','year'])assert.equal(reviewData(n,{period:p,week:day,month:'2026-12',year:2026},day).summary.expense,178);
  assert.equal(cashFlowForecast(n,7,reference).upcoming.some(e=>e.label===row.name),false);
  assert.equal(digitalSnapshot(n,day).schedule.filter(e=>e.dateLabel==='权益到期').length,2);
  const off=applyRecord(enabled,request(enabled,'mode',null,{mode:'review',id:'off'}));
  assert.equal(next(applyLog(off,tx)),day);
  for(const patch of [{name:'会员'},{status:'paused'},{autoRenew:false},{price:0},{billingCycle:'unknown'},{paymentAccountID:''}]){
    const state=base(patch);
    assert.throws(()=>applyRecord(state,request(state,'mode')),/请先设置/);
  }
  const fx=base();fx.accounts=fx.accounts.map(a=>a.id===accountID?{...a,currency:'美元'}:a);
  assert.throws(()=>applyRecord(fx,request(fx,'mode')),/人民币/);
});

test('changes, missing receipts, stale responses and late payment disagreements require review',()=>{
  const active=exact();
  for(const [patch,reason] of [[{title:'商户名称'},'name'],[{amount:19},'amount'],[{accountID:'alipay'},'account'],
      [{occurredAt:'2026-11-30T21:00:00+08:00'},'date']]){
    const state=applyLog(active,{...tx,...patch});
    assert.equal(next(state),day);assert.equal(period(state).candidates[0].reason,reason);
  }
  const both=applyLog({...active,memberships:[current(active),{...current(active),id:'other'}]},tx);
  assert.equal(period(both).candidates[0].reason,'members');
  const n=applyLog(base(),tx),req=request(n,'confirm'),m=applyRecord(n,req);
  assert.equal(next(m),'2027-12-03');
  assert.equal(applyRecord(m,req),m);
  assert.throws(()=>applyRecord(m,{...req,action:'ignore'}),/操作编号/);
  assert.throws(()=>applyRecord(m,{...req,id:'new'}),/已变化/);
  const changed=updateLogMeta(n,tx.id,{amount:9});
  assert.throws(()=>applyRecord(changed,req),/已变化/);
  const ignored=applyRecord(n,request(n,'ignore'));
  assert.equal(period(ignored).candidates.length,0);assert.equal(book(ignored).ignored.length,1);
  const restored=applyRecord(ignored,request(ignored,'restore'));
  assert.equal(period(restored).candidates.length,1);
  const unlinked=applyRecord(m,request(m,'unlink'));
  assert.equal(next(unlinked),day);assert.equal(period(unlinked).candidates.length,1);
  assert.equal(currentBalance(unlinked,accountID),currentBalance(m,accountID));
});

test('the billing anchor survives short months, leap years, explicit skips, periods paid out of order and missed imports',()=>{
  const january='2026-01-31',february='2026-02-28';
  const s=exact({nextBillingDate:january,billingCycle:'monthly'});
  const line=(id,on)=>({...bill,importKey:'table:'+id,occurredAt:on+'T02:30:00Z'});
  const n=post(s,[line('feb',february)]).state;
  assert.equal(next(n),january);assert.equal(period(n,february).paid.actual,february);
  assert.equal(renewalWindow(book(n),'2026-02-10').next,'2026-03-31');
  assert.equal(attentionEvents(n,{from:february,to:february,reference}).some(e=>e.renewalDay),false);
  const completed=post(n,[line('jan',january)]).state;
  assert.equal(next(completed),'2026-03-31');
  const skip=applyRecord(n,request(n,'skip',null,{day:january}));
  assert.equal(next(skip),'2026-03-31');assert.equal(skip.logs.length,1);
  const restored=applyRecord(skip,request(skip,'undoSkip',null,{day:january}));
  assert.equal(next(restored),january);
  const leap=exact({nextBillingDate:'2024-02-29'});
  const year=post(leap,[line('y1','2024-02-29'),line('y2','2025-02-28')]).state;
  assert.equal(next(year),'2026-02-28');
  assert.equal(renewalWindow(book(year),'2028-01-01').next,'2028-02-29');
});

test('a corrected, refunded or deleted receipt reopens the right period without a second expense',()=>{
  const state=applyLog(exact(),tx),original=state.logs[0];
  for(const patch of [{amount:169},{accountID:'alipay'},{occurredAt:'2026-12-04T11:00:00Z'},{title:' unrelated ',counterparty:' another shop '}]) {
    const changed=updateLogMeta(state,tx.id,patch);
    assert.equal(next(changed),day);assert.equal(changed.logs[0].renewalReceipt,undefined);
    assert.equal(current(changed).receiptHistory[0].action,'changed');
  }
  const meta=updateLogMeta(state,tx.id,{memo:'备注'});
  assert.equal(next(meta),'2027-12-03');
  const deleted=removeLog(state,tx.id);
  assert.equal(next(deleted),day);
  const restored=restoreLog(deleted,original);
  assert.equal(next(restored),'2027-12-03');
  const another=applyLog(deleted,{...tx,id:'another'});
  assert.equal(next(another),day);
  const confirmed=applyRecord(another,request(another,'confirm'));
  assert.throws(()=>restoreLog(confirmed,original),/重复恢复/);
  const returned=amount=>applyLog(state,{kind:'purchaseRefund',id:'return',amount,refundOfID:tx.id,occurredAt:day+'T15:00:00+08:00'});
  const partial=returned(8);
  assert.equal(next(partial),day);assert.equal(period(partial).candidates[0].net,170);
  assert.equal(monthlyBudgetPlan(partial,'2026-12').spent,170);
  assert.throws(()=>applyRecord(partial,request(partial,'confirm')),/退款/);
  const actual=applyRecord(partial,request(partial,'confirm',original,{expectedRefund:8}));
  assert.equal(next(actual),'2027-12-03');assert.equal(period(actual).paid.net,170);
  const full=returned(178);
  assert.equal(next(full),day);
  assert.throws(()=>applyRecord(full,request(full,'confirm',original,{expectedRefund:178})),/退款/);
  const undo=removeLog(full,'return');
  assert.equal(next(undo),'2027-12-03');
  assert.equal(next(restoreLog(undo,full.logs.find(l=>l.id==='return'))),day);
});

test('one transaction can settle both a recurring plan and a membership without two budget charges',()=>{
  const s=exact();
  s.commitments=[{id:'fixed',name:row.name,kind:'fixedCost',amount:178,cashAccountID:accountID,dueDay:3,
    isActive:true,autoTrigger:true,receiptMatching:'exact',startDate:day}];
  const trigger=dueCommitmentTriggers(s,day);
  assert.equal(trigger.length,1);
  const planOnly=applyLog(s,{...trigger[0],kind:'commitmentTrigger'});
  assert.equal(next(planOnly),day);assert.equal(period(planOnly).candidates[0].reason,'plan');
  const n=applyLog(s,tx);
  assert.equal(n.logs[0].commitmentID,'fixed');assert.equal(n.logs[0].renewalReceipt.memberID,row.id);
  assert.equal(monthlyBudgetPlan(n,'2026-12').spent,178);
  assert.equal(dueCommitmentTriggers(n,day).length,0);
  const corrected=updateLogMeta(n,tx.id,{amount:68});
  assert.equal(next(corrected),day);assert.equal(corrected.logs[0].commitmentID,undefined);
  assert.equal(dueCommitmentTriggers(corrected,day).length,0);
});

test('a statement arrives first, then a retry, undo or stale preview. No fabricated or duplicate charges',()=>{
  const s=exact();
  assert.equal(previewAutoRenewals(s,[bill]).get(bill.importKey).id,row.id);
  for(const preserve of [false,true]){
    const result=post(s,[{...bill,expectedRenewal:row.id}],preserve);
    const {state,applied,failed}=result;
    assert.equal(applied,1);assert.deepEqual(failed,[]);assert.equal(next(state),'2027-12-03');
    assert.equal(currentBalance(state,accountID),currentBalance(s,accountID)-(preserve?0:178));
    const repeat=post(state,[bill],preserve);
    assert.equal(repeat.skipped,1);assert.equal(repeat.state.logs.length,state.logs.length);
    const undone=undoStatementLinks(state,state.statementBatches[0].id);
    assert.equal(next(undone),day);assert.equal(current(undone).receiptHistory[0].action,'reverted');
    assert.throws(()=>applyLog(state,tx),/同日同名/);
  }
  const second={...bill,importKey:'table:other'};
  assert.equal(previewAutoRenewals(s,[bill,second]).size,0);
  const both=post(s,[bill,second]);
  assert.equal(next(both.state),day);assert.equal(period(both.state).candidates.length,2);
  assert.equal(next(post(s,[{...bill,skipRenewalMatch:true}]).state),day);
  assert.equal(next(importStatementRows(s,[bill]).state),'2027-12-03');
  assert.throws(()=>post(base(),[{...bill,expectedRenewal:row.id}]),/订阅匹配/);
});

test('an existing credit or debit renewal keeps its original id when a bank statement is attached and undone',()=>{
  for(const id of [accountID,'cmb_credit_main'])for(const automatic of [true,false]){
    const s=automatic?exact({paymentAccountID:id}):base({paymentAccountID:id});
    const paid=applyLog(s,{...tx,accountID:id});
    const line={...bill,accountID:id};
    const [choice]=batchPlanChoices(paid,[line]);
    assert.equal(choice.suggested,tx.id);
    assert.equal(choice.auto,automatic);
    assert.equal(post(paid,[line]).failed.length,1);
    const attach={...line,existingReceipt:{action:'attach',logID:tx.id,expected:choice.snapshot}};
    const n=post(paid,[attach]);
    assert.equal(n.matched,1);assert.equal(n.applied,0);assert.equal(n.state.logs.length,1);
    const log=n.state.logs[0];assert.equal(log.id,tx.id);assert.equal(log.importKey,line.importKey);
    assert.equal(currentBalance(n.state,id),currentBalance(paid,id));
    assert.equal(post(n.state,[attach]).skipped,1);
    const undone=undoStatementLinks(n.state,n.state.statementBatches[0].id);
    assert.equal(undone.logs[0].importKey,undefined);assert.equal(next(undone),next(paid));
    const detached=applyRecord(n.state,request(n.state,'detach',log,{expectedSource:line.importKey}));
    assert.equal(detached.logs[0].statementReceipt,undefined);
    assert.equal(next(detached),next(paid));assert.equal(detached.logs.length,1);
  }
});

test('guided entry binds a single paid expense and rejects stale opens, future plans, changed terms and duplicate evidence',()=>{
  const s=base();
  const renewal={memberID:row.id,expectedMember:memberSnapshot(current(s)),day};
  const n=applyLog(s,{...tx,amount:155,renewal});
  assert.equal(next(n),'2027-12-03');assert.equal(n.logs[0].renewalReceipt.mode,'record');
  assert.equal(current(n).price,178);assert.equal(n.logs.length,1);
  assert.deepEqual(applyLog(n,{...tx,amount:155,renewal}),n);
  assert.throws(()=>applyLog(n,{...tx,id:'more',accountID:'alipay',renewal}),/已有流水/);
  assert.throws(()=>applyLog(applyLog(s,tx),{...tx,id:'again',accountID:'alipay',renewal}),/已有流水/);
  assert.throws(()=>applyLog(s,{...tx,occurredAt:'2030-12-01',renewal}),/实际消费日期/);
  assert.throws(()=>applyLog(s,{...tx,kind:'income',renewal}),/单笔/);
  assert.throws(()=>applyRecord(n,{...row,recordType:'membership',expectedMember:renewal.expectedMember}),/已变化/);
  assert.throws(()=>applyRecord(n,{...row,recordType:'membership',nextBillingDate:'2027-02-29'}),/有效/);
  const paused=applyRecord(n,{...current(n),recordType:'membership',status:'paused'});
  assert.equal(events(paused).length,0);
  const edited=applyRecord(n,{...current(n),recordType:'membership',price:200,nextBillingDate:'2027-12-12'});
  assert.equal(next(edited),'2027-12-12');assert.equal(book(edited).payments.length,1);
  assert.equal(next(removeLog(edited,tx.id)),'2027-12-12');
});

import {aiSpending} from '../Web/ai-spending.js';
import {digitalReceipts,receiptCenterHTML} from '../Web/digital-receipts.js';
import {purchaseSnapshot,linkedProfile} from '../Web/purchase-links.js';
import {reminderEvents} from '../Web/alerts.js';

test('matching a non-descriptive merchant identifies the service in AI, receipts and history by member id, with net refunds',()=>{
  const s=base({name:'ChatGPT Plus',provider:'OpenAI',entitlements:[]});
  s.memberships.push({...current(s),id:'other',status:'paused'});
  const other=applyLog(s,{...tx,title:'国际服务代收'});
  const saved=applyRecord(other,request(other,'confirm'));
  const report=aiSpending(saved,day);
  assert.equal(aiSpending(saved,day),report);
  assert.equal(report.month.paid,17800);assert.equal(report.all.groups.length,1);
  const group=purchaseSnapshot(saved).byLog.get(tx.id);
  assert.equal(linkedProfile(saved,group,'membership').id,row.id);
  const returned=applyLog(saved,{id:'return',kind:'purchaseRefund',amount:20,refundOfID:tx.id,occurredAt:'2026-12-05T03:00:00Z'});
  assert.equal(aiSpending(returned,'2026-12-06').month.net,15800);
  assert.equal(aiSpending(returned,day).month.net,17800);
  const {rows}=digitalReceipts(returned,'2026-12-06');
  assert.equal(rows.length,1);assert.equal(rows[0].net,15800);assert.equal(rows[0].name,'ChatGPT Plus');
  assert.match(receiptCenterHTML(returned),/data-renewal-check="video"/);
  assert.throws(()=>applyRecord(returned,{recordType:'purchaseLink',logID:tx.id,choice:'ignore'}),/解除关联/);
});

test('stale previews, user exclusions, foreign wallets and archived accounts cannot silently settle a period',()=>{
  const state=exact();
  const newVersion={...state,memberships:[{...current(state),plan:'改版套餐'}]};
  assert.throws(()=>post(newVersion,[{...bill,expectedRenewal:row.id,expectedMember:memberSnapshot(current(state))}]),/订阅匹配/);
  assert.equal(state.logs.length,0);
  const all=base();
  all.accounts.push({id:'wallet',kind:'restrictedAsset',name:'微信零钱',currency:'人民币'});
  const wallet=applyRecord(all,{...current(all),recordType:'membership',paymentAccountID:'wallet'});
  const enabled=applyRecord(wallet,request(wallet,'mode'));
  const charge={...tx,accountID:'wallet'};
  assert.equal(next(applyLog(enabled,charge)),'2027-12-03');
  const suspended={...enabled,accounts:enabled.accounts.map(a=>a.id==='wallet'?{...a,archived:true}:a)};
  assert.equal(previewAutoRenewals(suspended,[{...bill,accountID:'wallet'}]).size,0);
  const aliases=applyLog(state,{...tx,title:'购买腾讯视频VIP'});
  assert.equal(period(aliases).candidates[0].reason,'name');
  const c=applyLog(state,tx);
  assert.equal(next(updateLogMeta(c,tx.id,{title:'别的商店'})),day);
  const f=applyLog(c,{id:'refund',kind:'purchaseRefund',amount:178,refundOfID:tx.id,occurredAt:day+'T14:00:00+08:00'});
  const other=applyLog(f,{...tx,id:'other',title:'腾讯视频 会员',amount:100});
  assert.throws(()=>applyRecord(other,request(other,'confirm',other.logs.find(l=>l.id==='other'))),/先解除/);
});

test('snoozes, term expiry, recurring billing, the bell and the cash forecast are independent',()=>{
  const state=exact({nextBillingDate:'2020-01-03',billingCycle:'monthly'});
  const forecast=cashFlowForecast(state,3,new Date('2026-12-02T17:00:00Z'));
  assert.equal(forecast.series[0].date,day);assert.equal(forecast.series[0].dayChange,-178);
  const paid=applyLog(state,tx);
  assert.equal(cashFlowForecast(paid,4,reference).upcoming.some(e=>e.label===row.name),false);
  assert.equal(calendar(paid).length,0);
  assert.equal(events(paid).length,0);
  assert.equal(attentionEvents(paid,{from:day,to:'2026-12-11',reference}).filter(e=>e.sourceID===row.id&&e.termExpiry).length,2);
  const fresh=applyLog(base(),{...tx,amount:155});
  const bell=reminderEvents(fresh,reference).find(e=>e.sourceID===row.id);
  assert(bell.needsReceiptReview);assert.equal(bell.renewalDay,day);
  assert.equal(reminderEvents(applyRecord(fresh,request(fresh,'confirm')),reference).some(e=>e.sourceID===row.id),false);
  const paused=todoList({...fresh,attentionMarks:{[events(fresh)[0].id]:{action:'snooze',until:'2026-12-06'}}},{reference});
  assert(paused.snoozed.some(r=>r.event.sourceID===row.id));
});

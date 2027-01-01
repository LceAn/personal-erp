import test from 'node:test';
import assert from 'node:assert/strict';
import {seededState,applyLog,applyRecord,updateLogMeta,removeLog,restoreLog,monthlyBudgetPlan,currentBalance,
  importStatementRows,cashFlowForecast} from '../Web/model.js';
import {billingJournal} from '../Web/billing-journal.js';
import {billingSources,isPolicyBill,policyKey} from '../Web/billing-sources.js';
import {policySnapshot,policyTerm,policyRenewalDefaults} from '../Web/policy-terms.js';
import {memberSnapshot,renewalBook,renewalWindow,renewalPeriod} from '../Web/renewal-match.js';
import {logSnapshot} from '../Web/ledger-activity.js';
import {attentionEvents,attentionReminderGroups} from '../Web/attention-model.js';
import {reminderEvents} from '../Web/alerts.js';
import {calendarMonth} from '../Web/calendar.js';
import {insuranceCoverageMatrix,hasPremiumDue} from '../Web/life-model.js';
import {recordSelection} from '../Web/record-tools.js';
import {insuranceHTML} from '../Web/life.js';
import {batchPlanChoices,previewAutoRenewals,undoStatementLinks} from '../Web/statement-reconcile.js';
import {formatReminder} from '../Web/message-templates.js';

const payer='cmb_debit',day='2026-01-31',end='2026-02-28';
const at=on=>new Date(on+'T12:00:00+08:00');
const contract={id:'care',recordType:'policy',title:'长青医疗计划',insType:'medical',cycle:'monthly',premium:101.5,coverage:200000,
  status:'active',insurer:'模拟保险',insured:'甲',nextDueDate:day,paymentAccountID:payer,effectiveAt:'2025-03-01',expiresAt:end};
const entry={id:'charge',kind:'expense',title:contract.title,accountID:payer,amount:contract.premium,occurredAt:day+'T08:00:00+08:00',transactionCategory:'保险'};
const bill={accountID:payer,importKey:'table:premium',direction:'支出',counterparty:entry.title,amount:entry.amount,occurredAt:entry.occurredAt,category:'保险'};
const base=(patch={})=>applyRecord({...seededState(),logs:[],phones:[],phonePlans:[],memberships:[],insurancePolicies:[],commitments:[]},{...contract,...patch});
const current=s=>s.insurancePolicies.find(r=>r.id===contract.id);
const key=policyKey(contract.id);
const book=s=>renewalBook(s).get(key);
const ref=s=>({sourceType:'policy',sourceID:contract.id,day,expectedBilling:memberSnapshot(billingSources(s).get(key))});
const event=(s,on=day)=>attentionEvents(s,{from:on,to:on,reference:at(on)}).filter(e=>e.sourceID===contract.id);
const request=(s,action,extra={},id=entry.id)=>({
  ...ref(s),recordType:'renewalMatch',action,id:'op-'+action,
  ...(action==='mode'?{mode:'exact',day:undefined}:{}),
  ...(id&&!['skip','undoSkip','mode'].includes(action)?{logID:id,expectedLog:logSnapshot(s.logs.find(r=>r.id===id))}:{}),...extra
});
const mode=s=>applyRecord(s,request(s,'mode'));
const next=s=>current(s).nextDueDate;
const post=(s,lines)=>importStatementRows(s,lines,null,{batch:true});
const decide=(s,action,nextID)=>({recordType:'policyDecision',policyID:contract.id,id:'term-'+action,action,day:end,
  expectedPolicy:policySnapshot(current(s)),...(nextID?{nextID,expectedNext:policySnapshot(s.insurancePolicies.find(p=>p.id===nextID))}:{})});

test('a premium debit and contract expiry stay independent on the same day, including the last period',()=>{
  const s=base(),first=applyLog(s,entry),paid=applyRecord(first,request(first,'confirm'));
  assert.equal(next(paid),end);
  assert.equal(event(paid).length,0);
  assert.deepEqual(event(paid,end).map(e=>e.eventType).sort(),['insurance','policyExpiry']);
  const [scheduled]=event(paid,end);
  assert.equal(scheduled.amount,101.5);
  const last=applyLog(paid,{...entry,id:'final',occurredAt:end+'T12:00:00+08:00',renewal:{...ref(paid),day:end}});
  assert.equal(next(last),'');
  assert.equal(current(last).expiresAt,end);
  assert.equal(hasPremiumDue(current(last),end),false);
  assert.equal(book(last).payments.length,2);
  assert.equal(renewalWindow(book(last),end),null);
  assert.equal(renewalPeriod(book(last),'2026-03-31'),null);
  assert.equal(event(last,end).length,1);
  assert.equal(event(last,end)[0].eventType,'policyExpiry');
  assert.equal(event(last,end)[0].amount,null);
  assert.equal(insuranceCoverageMatrix(last,end)[0].totalCoverage,contract.coverage);
  assert.equal(insuranceCoverageMatrix(last,'2026-03-01').length,0);
  const edited=applyRecord(last,{...contract,nextDueDate:'',expectedPolicy:policySnapshot(current(last)),notes:'备注'});
  assert.equal(next(edited),'');
  const removed=removeLog(edited,'final');
  assert.equal(next(removed),end);
  const restored=restoreLog(removed,last.logs.find(l=>l.id==='final'));
  assert.equal(next(restored),'');
  assert.equal(currentBalance(restored,payer),currentBalance(s,payer)-203);
  assert.throws(()=>applyRecord(last,{...contract,expectedPolicy:policySnapshot(current(s))}),/变化/);
});

test('exact matching supports recurring insurance, excludes expired or generic policies and handles duplicate family contracts',()=>{
  const s=base({expiresAt:'2099-12-31'}),enabled=mode(s);
  const paid=applyLog(enabled,entry);
  assert.equal(book(paid).settled.get(day).mode,'automatic');
  assert.equal(paid.logs[0].renewalReceipt.sourceType,'policy');
  assert.equal(paid.memberships.length,0);
  assert.equal(next(paid),end);
  const feb=applyLog(paid,{...entry,id:'feb',occurredAt:end+'T12:00:00+08:00'});
  assert.equal(next(feb),'2026-03-31');
  assert.equal(monthlyBudgetPlan(feb,'2026-02').spent,101.5);
  assert.throws(()=>mode(base()),/有效保单/);
  assert.throws(()=>mode(base({title:'医疗险',expiresAt:'2099-12-31'})),/有效保单/);
  const both=applyRecord(enabled,{...contract,id:'other',insured:'乙',expiresAt:'2099-12-31'});
  const pending=applyLog(both,entry);
  assert.equal(book(pending).reviews.get(day)[0].reason,'members');
  assert.equal(next(pending),day);
  const wrong=applyRecord(paid,{...contract,premium:112,expiresAt:'2099-12-31',nextDueDate:end});
  assert.equal(current(wrong).receiptMatching,'review');
  assert.equal(wrong.logs[0].renewalReceipt.price,101.5);
  assert.throws(()=>applyRecord(s,{...contract,paymentAccountID:'missing'}),/付款账户/);
});

test('an actual price difference, review and a partial refund update the original calendar and budget without another charge',()=>{
  const s=base(),n=applyLog(s,{...entry,amount:98}),p=event(n)[0];
  assert.equal(p.needsReceiptReview,true);
  assert.equal(p.amount,null);
  assert.equal(p.direction,'none');
  assert.match(JSON.stringify(formatReminder([p],{today:day})),/保费待核对/);
  assert.equal(cashFlowForecast(n,2,at(day)).upcoming.some(e=>e.label===contract.title),false);
  assert.equal(calendarMonth(n,'2026-01',at(day)).plans.find(e=>e.eventType==='insurance').label,'待匹配');
  assert.equal(reminderEvents(n,at(day)).find(e=>e.eventType==='insurance').needsReceiptReview,true);
  const cmd=request(n,'confirm'),paid=applyRecord(n,cmd);
  assert.equal(applyRecord(paid,cmd),paid);
  assert.throws(()=>applyRecord(paid,{...cmd,id:'another'}),/已变化/);
  assert.equal(monthlyBudgetPlan(paid,'2026-01').spent,98);
  assert.equal(next(paid),end);
  const refund=applyLog(paid,{id:'refund',kind:'purchaseRefund',refundOfID:entry.id,amount:7,occurredAt:day+'T13:00:00+08:00'});
  assert.equal(next(refund),day);
  const net=applyRecord(refund,request(refund,'confirm',{id:'net',expectedRefund:7}));
  assert.equal(renewalPeriod(book(net),day).paid.net,91);
  assert.equal(monthlyBudgetPlan(net,'2026-01').spent,91);
  assert.equal(current(net).premium,101.5);
  const changed=updateLogMeta(paid,entry.id,{accountID:'alipay'});
  assert.equal(next(changed),day);
  assert.equal(changed.logs[0].renewalReceipt,undefined);
});

test('a one-time premium requires an explicit payment date, never a second term or a projected periodic charge',()=>{
  const s=base({cycle:'single'});
  assert.equal(current(s).nextDueDate,'');
  assert.equal(event(s).length,0);
  assert.equal(book(s),undefined);
  const explicit=base({cycle:'single',singlePaidOn:day});
  assert.throws(()=>mode(explicit),/有效保单/);
  const paid=applyLog(explicit,{...entry,renewal:ref(explicit)});
  assert.equal(current(paid).singlePaidOn,day);
  assert.equal(book(paid).settled.get(day).net,101.5);
  assert.equal(renewalWindow(book(paid),day),null);
  assert.equal(event(paid).length,0);
  assert.equal(renewalPeriod(book(paid),end),null);
  assert.equal(current(paid).expiresAt,end);
  assert.throws(()=>applyLog(paid,{...entry,id:'double',renewal:ref(paid)}),/已有|已记|重复/);
});

const renewal={recordType:'policy',id:'new-contract',...policyRenewalDefaults(contract),
  title:'新长青计划',effectiveAt:'2026-03-01',expiresAt:'2027-02-28',nextDueDate:'2026-03-01'};
const term=s=>policyTerm(s,current(s));
const expiry=s=>event(s,end).filter(e=>e.eventType==='policyExpiry');
test('ending or reopening a term closes only the expiry reminder and never ends active coverage or pays a premium',()=>{
  const s=base(),decision=decide(s,'end'),closed=applyRecord(s,decision);
  assert.equal(term(closed).ended,true);
  assert.equal(current(closed).status,'active');
  assert.equal(expiry(closed).length,0);
  assert.equal(event(closed,end).length,1);
  assert.equal(insuranceCoverageMatrix(closed,day)[0].totalCoverage,200000);
  assert.equal(applyRecord(closed,decision),closed);
  assert.throws(()=>applyRecord(closed,{...decision,action:'reopen'}),/已被使用/);
  assert.throws(()=>applyRecord(closed,{...contract,expectedPolicy:decision.expectedPolicy}),/变化/);
  const reopened=applyRecord(closed,decide(closed,'reopen'));
  assert.equal(expiry(reopened).length,1);
  assert.equal(applyRecord(reopened,decision),reopened);
  assert.equal(reopened.logs.length,0);
  assert.equal(current(reopened).termHistory.length,2);
  const changed=applyRecord(closed,{...contract,expiresAt:'2027-02-28'});
  assert.equal(term(changed).open,true);
  assert.equal(current(changed).nonRenewalDay,'');
});
test('a new term is created and linked atomically, lost responses can be retried without overwriting either contract',()=>{
  const s=base({policyNumber:'old-private',beneficiary:'乙',notes:'原记录'});
  const defaults=policyRenewalDefaults(current(s));
  assert(!['policyNumber','beneficiary','notes','effectiveAt','expiresAt','nextDueDate','singlePaidOn'].some(k=>Object.hasOwn(defaults,k)));
  const cmd={...renewal,renewalOfID:contract.id,priorExpiry:end,termOperation:'new-term',expectedPrior:policySnapshot(current(s))};
  for(const invalid of [{insured:'乙'},{insType:'vehicle'},{effectiveAt:end},{effectiveAt:''},{status:'lapsed'},{expectedPrior:'stale'}])
    assert.throws(()=>applyRecord(s,{...cmd,...invalid}));
  assert.equal(s.insurancePolicies.length,1);
  const linked=applyRecord(s,cmd);
  assert.equal(expiry(linked).length,0);
  assert.equal(term(linked).next.id,renewal.id);
  assert.equal(term(linked).next.renewalOfID,contract.id);
  assert.equal(policyTerm(linked,term(linked).next).prior.id,contract.id);
  assert.equal(applyRecord(linked,cmd),linked);
  assert.equal(insuranceCoverageMatrix(linked,end)[0].policies,1);
  assert.equal(insuranceCoverageMatrix(linked,'2026-03-01')[0].policies,1);
  assert.equal(linked.logs.length,0);
  assert.throws(()=>applyRecord(linked,{...contract,expiresAt:'2026-03-02'}),/解除/);
  assert.throws(()=>applyRecord(linked,{...renewal,insured:'乙'}),/解除/);
  const stopped=applyRecord(linked,{...renewal,status:'lapsed'});
  assert.equal(term(stopped).changed,true);
  assert.equal(expiry(stopped).length,1);
  assert.equal(applyRecord(stopped,cmd),stopped);
  const unlink=decide(stopped,'unlink',renewal.id),split=applyRecord(stopped,unlink);
  assert.equal(applyRecord(split,unlink),split);
  assert.equal(term(split).next,undefined);
  assert.equal(split.insurancePolicies.length,2);
  assert.throws(()=>applyRecord(split,cmd));
});
test('linking two saved policies checks both revisions and prevents duplicate or concurrent attribution',()=>{
  const s=applyRecord(base(),renewal),link=decide(s,'link',renewal.id);
  const paid=applyLog(s,{...entry,renewal:ref(s)});
  assert.throws(()=>applyRecord(paid,link),/变化/);
  const updated=applyRecord(s,{...renewal,premium:110});
  assert.throws(()=>applyRecord(updated,link),/后续保单/);
  const linked=applyRecord(s,link);
  assert.equal(term(linked).linked,true);
  assert.equal(applyRecord(linked,link),linked);
  assert.throws(()=>applyRecord(linked,decide(linked,'end')),/先核对/);
  const split=applyRecord(linked,decide(linked,'unlink',renewal.id));
  assert.equal(expiry(split).length,1);
  assert.equal(split.logs.length,0);
});
test('statement imports and rollback only change the correct premium, and late evidence reuses one cash movement',()=>{
  const s=mode(base({expiresAt:'2099-12-31'})),choice=previewAutoRenewals(s,[bill]).get(bill.importKey);
  assert.equal(choice.id,key);
  const b={...bill,expectedRenewal:choice.id,expectedMember:memberSnapshot(choice)};
  const imported=post(s,[b]).state;
  assert.equal(next(imported),end);
  assert.equal(imported.logs[0].renewalReceipt.sourceType,'policy');
  assert.equal(post(imported,[b]).skipped,1);
  assert.equal(next(undoStatementLinks(imported,imported.statementBatches[0].id)),day);
  const paid=applyLog(s,entry),[link]=batchPlanChoices(paid,[bill]);
  assert.equal(link.suggested,entry.id);
  const attached=post(paid,[{...bill,existingReceipt:{action:'attach',logID:entry.id,expected:link.snapshot}}]);
  assert.equal(attached.applied,0);
  assert.equal(attached.state.logs.length,1);
  const undone=undoStatementLinks(attached.state,attached.state.statementBatches[0].id);
  assert.equal(undone.logs[0].importKey,undefined);
  assert.equal(next(undone),end);
});
test('expiry messages are opt-in, a failed reminder stops retrying when the user closes the case',async()=>{
  const {dispatchAttention}=await import('../server/attention-dispatch.js');
  const settings={channels:[{type:'webhook',id:'test',name:'模拟',url:'https://mock.invalid/no-network',enabled:true,eventTypes:['policyExpiry']}],
    attention:{enabled:true,monthly:false,weekly:false,enabledAt:'2026-01-01T00:00:00Z'}};
  let state={...base({policyNumber:'no-external-copy'}),notificationSettings:settings};
  const store={load:async()=>structuredClone(state),update:async fn=>state=await fn(structuredClone(state))};
  const calls=[];
  const run=(minute,fail=false)=>dispatchAttention({},'fixture',store,{reference:new Date(end+'T12:'+minute+':00+08:00'),
    fetchImpl:async(_,opts)=>{calls.push(opts.body);return new Response('{}',{status:fail?503:200});}});
  await run('00');assert.equal(calls.length,0);
  state.notificationSettings.attention.categories=['policyExpiry'];
  await run('01',true);
  assert.equal(calls.length,1);assert.doesNotMatch(calls[0],/no-external-copy/);
  const pending=structuredClone(state);
  state=applyRecord(state,decide(state,'end'));
  await run('25');assert.equal(calls.length,1);
  state=pending;
  await run('35');assert.equal(calls.length,2);
  await run('45');assert.equal(calls.length,2);
});

test('month selection, premium calendar, open work and CSV use one occurrence, even when a later period was paid first',()=>{
  const s=base({expiresAt:'2026-04-30'});
  const desk=(s,opts={},on=day)=>recordSelection('insurance',s,'all',opts,at(on));
  assert.equal(desk(s,{month:'2026-03'}).periodDays.get(contract.id),'2026-03-31');
  const later=applyLog(s,{...entry,id:'march',occurredAt:'2026-03-31T09:30:00+08:00',renewal:{...ref(s),day:'2026-03-31'}});
  assert.equal(next(later),day);
  const checking=applyLog(later,entry);
  assert.deepEqual(desk(checking).premiums.slice(0,5).map(m=>m.total),[0,101.5,0,101.5,0]);
  assert.equal(desk(checking,{mode:'checking'}).rows.length,1);
  assert.equal(desk(checking,{mode:'upcoming'}).rows.length,0);
  const feb=desk(checking,{month:'2026-02'}),part=feb.cell(feb.rows[0]);
  assert.equal(part[feb.columns.indexOf('所选缴费日')],end);
  assert.match(insuranceHTML(checking,'all',{reference:at(day),month:'2026-02'}),/data-renewal-day="2026-02-28"/);
  assert.doesNotMatch(insuranceHTML(checking,'all',{reference:at(day)}),/data-desk-month="2026-03"/);
  const january=applyRecord(checking,request(checking,'confirm'));
  assert.equal(desk(january,{mode:'checking'}).rows.length,0);
  const waived=applyRecord(january,request(january,'skip',{day:end}));
  assert.equal(next(waived),'2026-04-30');
  assert.equal(waived.logs.length,2);
  const restored=applyRecord(waived,request(waived,'undoSkip',{day:end}));
  assert.equal(next(restored),end);
  assert.equal(desk(restored,{month:'2026-04'},'2026-04-15').periodDays.get(contract.id),end);
});
test('receipts and a later refund follow actual cash years while a single payment cannot be reclassified and duplicated',()=>{
  const s=base({cycle:'single',singlePaidOn:'2025-12-31'});
  const paid=applyLog(s,{...entry,occurredAt:'2025-12-31T23:30:00+08:00',renewal:{...ref(s),day:'2025-12-31'}});
  const refund=applyLog(paid,{id:'refund',kind:'purchaseRefund',refundOfID:entry.id,amount:10,occurredAt:'2026-01-01T00:15:00+08:00'});
  assert.deepEqual(billingJournal(refund,isPolicyBill,'2025-12-31').totals,[['CNY',101.5]]);
  assert.deepEqual(billingJournal(refund,isPolicyBill,'2026-01-01').totals,[['CNY',-10]]);
  assert.deepEqual(billingJournal(refund,isPolicyBill,'2026-01-01').journal.map(r=>r.id),['refund',entry.id]);
  assert.throws(()=>applyRecord(paid,{...contract,cycle:'single',singlePaidOn:day}),/解除关联/);
  assert.throws(()=>applyRecord(paid,contract),/解除关联/);
  const split=applyRecord(paid,request(paid,'unlink',{day:'2025-12-31'}));
  assert.equal(billingJournal(split,isPolicyBill,day).journal.length,0);
  assert.equal(next(applyRecord(split,contract)),day);
  assert.equal(split.logs.length,1);
});

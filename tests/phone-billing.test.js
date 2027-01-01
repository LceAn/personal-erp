import test from 'node:test';
import assert from 'node:assert/strict';
import {seededState,applyLog,applyRecord,currentBalance,monthlyBudgetPlan,updateLogMeta,removeLog,restoreLog,
  importStatementRows,cashFlowForecast} from '../Web/model.js';
import {billingSources,billingKey,phoneBillKey,phoneEditSnapshot,phoneLineStamp,effectiveBill} from '../Web/billing-sources.js';
import {memberSnapshot,renewalBook,renewalWindow,renewalPeriod} from '../Web/renewal-match.js';
import {logSnapshot} from '../Web/ledger-activity.js';
import {batchPlanChoices,previewAutoRenewals,undoStatementLinks} from '../Web/statement-reconcile.js';
import {phoneSnapshot,phonesHTML} from '../Web/phones.js';
import {calendarMonth} from '../Web/calendar.js';
import {attentionEvents,attentionReminderGroups} from '../Web/attention-model.js';
import {reminderEvents} from '../Web/alerts.js';
import {todoList} from '../Web/todo-board.js';

const day='2026-01-31',reference=new Date(day+'T12:00:00+08:00'),payer='cmb_debit';
const contract={id:'family',title:'云岭亲情套餐',billingCycle:'monthly',billingAmount:59,billingCurrency:'CNY',
  paymentAccountID:payer,nextBillingDate:day,carrier:'合成运营商',mainNumberID:'line'};
const rows=['line','other'].map((id,i)=>({id,number:'1380000000'+i,planID:contract.id,status:i?'idle':'active',
  billingAmount:91,paymentAccountID:payer,nextBillingDate:day,carrier:'合成运营商'}));
const ref={sourceType:'phonePlan',sourceID:contract.id};
const entry={id:'receipt',kind:'expense',title:contract.title,accountID:payer,amount:59,occurredAt:day+'T08:00:00+08:00',transactionCategory:'通讯网络'};
const bill={accountID:payer,importKey:'table:synthetic:1',direction:'支出',amount:59,counterparty:entry.title,occurredAt:entry.occurredAt,category:'通讯网络'};
const base=(patch={})=>({...seededState(),memberships:[],digitalAssets:[],phones:structuredClone(rows),phonePlans:[{...contract}],
  commitments:[],logs:[],...patch});
const source=(state,r=ref)=>billingSources(state).get(billingKey(r));
const item=(state,r=ref)=>renewalBook(state).get(billingKey(r));
const request=(state,action,opts={},r=ref)=>({
  recordType:'renewalMatch',id:'action-'+action,action,...r,expectedBilling:memberSnapshot(source(state,r)),
  ...(action==='mode'?{mode:'exact'}:{day}),
  ...(!state.logs.length||['mode','skip','undoSkip'].includes(action)?{}:{
    logID:entry.id,expectedLog:logSnapshot(state.logs.find(l=>l.id===entry.id))}),...opts
});
const exact=(s=base(),r=ref)=>applyRecord(s,request(s,'mode',{},r));
const post=(s,lines)=>importStatementRows(s,lines,null,{batch:true});
const next=s=>s.phonePlans[0].nextBillingDate;
const phoneEvents=(s,on=day)=>attentionEvents(s,{reference,from:on,to:on}).filter(e=>e.eventType==='phoneBill');

test('one shared bill for two lines, no copied subscription or duplicate balance and an immutable historical amount',()=>{
  const s=base(),before=structuredClone(s),enabled=exact(s),paid=applyLog(enabled,entry);
  assert.deepEqual(s,before);
  assert.equal(enabled.phonePlans[0].receiptMatching,'exact');
  assert.equal(paid.logs.length,1);
  assert.equal(paid.memberships.length,0);
  assert.equal(paid.phonePlans[0].id,contract.id);
  assert.equal(paid.phonePlans[0].name,undefined);
  assert.equal(paid.phonePlans[0].members,undefined);
  assert.equal(next(paid),'2026-02-28');
  assert.equal(paid.phonePlans[0].billingAnchor,day);
  assert.deepEqual(paid.phones,s.phones);
  assert.equal(paid.logs[0].renewalReceipt.memberID,undefined);
  assert.equal(billingKey(paid.logs[0].renewalReceipt),billingKey(ref));
  assert.equal(item(paid).settled.get(day).net,59);
  assert.equal(monthlyBudgetPlan(paid,'2026-01').spent,59);
  assert.equal(currentBalance(paid,payer),currentBalance(s,payer)-59);
  assert.throws(()=>applyRecord(paid,{recordType:'phonePlanDelete',id:contract.id}),/关联付款/);
  assert.throws(()=>applyRecord(paid,{...contract,recordType:'phonePlan',expectedPhone:phoneEditSnapshot(s,'phonePlan',contract.id)}),/已变化/);
  const edited=applyRecord(paid,{...contract,recordType:'phonePlan',billingAmount:49,nextBillingDate:next(paid)});
  assert.equal(edited.phonePlans[0].receiptMatching,'review');
  assert.equal(edited.logs[0].renewalReceipt.price,59);
  assert.equal(item(edited).payments.length,1);
  assert.equal(next(edited),'2026-02-28');
});

test('a valid same-currency quarterly charge keeps its original month and day and a stale operation cannot overwrite it',()=>{
  const r={sourceType:'phone',sourceID:'family'};
  const foreign={...rows[0],...contract,id:r.sourceID,planID:'',title:'Pacific Connect',billingAmount:72,billingCycle:'quarterly',billingCurrency:'USD'};
  const s=base({phones:[foreign],phonePlans:[],exchangeRates:{美元:7.2}});
  assert.throws(()=>exact(s,r),/同币种/);
  s.accounts=s.accounts.map(a=>a.id===payer?{...a,currency:'美元'}:a);
  const mode=request(s,'mode',{},r),enabled=applyRecord(s,mode);
  const first=applyLog(enabled,{...entry,title:foreign.title,amount:72});
  assert.equal(first.phones[0].nextBillingDate,'2026-04-30');
  assert.equal(first.logs[0].renewalReceipt.currency,'USD');
  assert.equal(monthlyBudgetPlan(first,'2026-01').spent,518.4);
  assert.equal(renewalPeriod(item(first,r),'2026-05-31'),null);
  assert.equal(renewalWindow(item(first,r),'2026-12-22').next,'2027-01-31');
  assert.equal(applyRecord(first,mode),first);
  assert.throws(()=>applyRecord(first,{...mode,id:'other'}),/已变化/);
  const second=applyLog(first,{...entry,id:'second',title:foreign.title,amount:72,occurredAt:'2026-04-30T05:00:00Z'});
  assert.equal(second.phones[0].nextBillingDate,'2026-07-31');
  const edit=applyRecord(second,{...foreign,recordType:'phone',nextBillingDate:'2026-07-31',status:'retired'});
  assert.equal(edit.phones[0].receiptMatching,'review');
  assert.equal(item(edit,r).payments.length,2);
  assert.throws(()=>applyRecord(second,{...foreign,recordType:'phone',paymentAccountID:'missing'}),/付款账户/);
});

test('top-ups, ambiguous names, unrelated amounts, a ceased line and multiple candidate bills never advance a date',()=>{
  for(const input of [{memo:'预存充值'},{counterparty:'话费充值'}, {amount:58},{accountID:'alipay'}]){
    const paid=applyLog(exact(),{...entry,...input});
    assert.equal(next(paid),day);
    assert.equal(item(paid).reviews.get(day).length,1);
  }
  assert.throws(()=>exact(base({phonePlans:[{...contract,title:'话费'}]})),/可区分/);
  const other=applyLog(exact(),{...entry,title:'饮品',transactionCategory:'餐饮'});
  assert.equal(item(other).reviews.size,0);
  const stopped=base({phones:rows.map(l=>({...l,status:'retired'}))});
  assert.throws(()=>exact(stopped),/可区分/);
  const another=base({phones:[...rows,{...rows[0],id:'third',planID:'p2'}],
    phonePlans:[contract,{...contract,id:'p2'}]});
  const paid=applyLog(exact(another),entry);
  assert.equal(next(paid),day);
  assert.equal(item(paid).reviews.get(day)[0].reason,'members');
  const ambiguous=post(exact(),[bill,{...bill,importKey:'table:synthetic:other'}]).state;
  assert.equal(next(ambiguous),day);
  assert.equal(item(ambiguous).reviews.get(day).length,2);
});

test('explicit review, pause, undo, refund, edit, removal and restore keep one period one receipt',()=>{
  const manual=applyLog(base(),entry);
  assert.equal(next(manual),day);
  const confirmation=request(manual,'confirm');
  const paid=applyRecord(manual,confirmation);
  assert.equal(next(paid),'2026-02-28');
  assert.equal(applyRecord(paid,confirmation),paid);
  assert.throws(()=>applyRecord(paid,{...confirmation,action:'ignore'}),/编号/);
  assert.equal(next(applyRecord(paid,request(paid,'unlink'))),day);
  for(const patch of [{accountID:'alipay'},{amount:38},{occurredAt:'2026-02-02T01:00:00Z'}]){
    const edited=updateLogMeta(paid,entry.id,patch);
    assert.equal(next(edited),day);
    assert.equal(edited.logs[0].renewalReceipt,undefined);
  }
  const removed=removeLog(paid,entry.id);
  assert.equal(next(removed),day);
  assert.equal(next(restoreLog(removed,paid.logs[0])),'2026-02-28');
  const refund=applyLog(paid,{kind:'purchaseRefund',id:'cashback',amount:8,refundOfID:entry.id,occurredAt:day+'T10:00:00+08:00'});
  assert.equal(next(refund),day);
  assert.throws(()=>applyRecord(refund,request(refund,'confirm',{id:'redo'})),/退款/);
  const net=applyRecord(refund,request(refund,'confirm',{id:'net',expectedRefund:8}));
  assert.equal(monthlyBudgetPlan(net,'2026-01').spent,51);
  assert.equal(item(net).settled.get(day).net,51);
  const skip=applyRecord(base(),request(base(),'skip'));
  assert.equal(next(skip),'2026-02-28');
  assert.equal(next(applyRecord(skip,request(skip,'undoSkip'))),day);
  assert.equal(skip.logs.length,0);
});

test('CSV import reconciles the correct source and undo works in both arrival orders',()=>{
  const s=exact(),choice=previewAutoRenewals(s,[bill]).get(bill.importKey);
  assert.equal(choice.id,billingKey(ref));
  const b={...bill,expectedRenewal:choice.id,expectedMember:memberSnapshot(choice)};
  const imported=post(s,[b]).state;
  assert.equal(next(imported),'2026-02-28');
  assert.equal(post(imported,[b]).skipped,1);
  assert.equal(next(undoStatementLinks(imported,imported.statementBatches[0].id)),day);
  const skipped=post(s,[{...bill,skipRenewalMatch:true}]).state;
  assert.equal(next(skipped),day);
  for(const auto of [true,false]){
    const paid=applyLog(auto?s:base(),entry);
    const [link]=batchPlanChoices(paid,[bill]);
    assert.equal(link.suggested,entry.id);
    assert.equal(link.auto,auto);
    const attached=post(paid,[{...bill,existingReceipt:{action:'attach',logID:entry.id,expected:link.snapshot}}]);
    assert.equal(attached.applied,0);
    assert.equal(attached.matched,1);
    assert.equal(attached.state.logs.length,1);
    assert.equal(currentBalance(attached.state,payer),currentBalance(paid,payer));
    const detached=applyRecord(attached.state,request(attached.state,'detach',{expectedSource:bill.importKey}));
    assert.equal(detached.logs[0].statementReceipt,undefined);
    assert.equal(next(detached),next(paid));
    const undone=undoStatementLinks(attached.state,attached.state.statementBatches[0].id);
    assert.equal(undone.logs[0].importKey,undefined);
    assert.equal(next(undone),next(paid));
  }
});

test('agenda, calendar, cash forecast, bell and an explicitly configured reminder all follow the same billing evidence',()=>{
  const s=base(),check=applyLog(s,{...entry,amount:55}),paid=applyRecord(check,request(check,'confirm'));
  const onCalendar=state=>calendarMonth(state,'2026-01',reference).plans.filter(r=>r.eventType==='phoneBill');
  const inBell=state=>reminderEvents(state,reference).filter(e=>e.eventType==='phoneBill');
  const inTasks=state=>todoList(state,{reference}).groups.flatMap(g=>g.rows).filter(r=>r.event.eventType==='phoneBill'&&r.day===day);
  const forecast=state=>cashFlowForecast(state,2,reference).upcoming.filter(e=>e.label===entry.title);
  const groups=(state,settings={})=>attentionReminderGroups({...state,notificationSettings:{attention:{
    enabled:true,weekly:false,monthly:false,enabledAt:'2026-01-01T00:00:00Z',...settings
  }}},reference).flatMap(g=>g.events).filter(e=>e.eventType==='phoneBill');
  for(const select of [phoneEvents,onCalendar,inTasks,inBell,forecast]){
    assert.equal(select(s).length,1,select.name);
    assert.equal(select(paid).length,0,select.name);
  }
  assert.equal(phoneEvents(s)[0].amount,59);
  assert.equal(onCalendar(check)[0].label,'待匹配');
  assert.equal(inBell(check)[0].needsReceiptReview,true);
  assert.equal(inTasks(check)[0].amount,null);
  assert.equal(inTasks(check)[0].money,true);
  assert.equal(forecast(check).length,0);
  assert.equal(groups(s).length,0);
  assert.equal(reminderEvents(s,reference,{local:false}).some(e=>e.eventType==='phoneBill'),false);
  assert.equal(groups(check,{categories:['phoneBill']}).length,1);
  assert.equal(groups(paid,{categories:['phoneBill']}).length,0);
  const foreign=base({phonePlans:[{...contract,billingCurrency:'USD'}],exchangeRates:{}});
  assert.equal(phoneEvents(foreign)[0].amount,null);
  assert.match(phoneEvents(foreign)[0].note,/US\$59/);
  assert.equal(forecast(foreign).length,0);
  const translated={...foreign,exchangeRates:{美元:7.2}};
  assert.equal(phoneEvents(translated)[0].amount,424.8);
});

test('a saved group with a verified older phone subscription uses that receipt once and never advances a sibling',()=>{
  const member={id:'legacy',name:'通信年费',status:'active',autoRenew:true,price:600,nextBillingDate:day,billingCycle:'yearly',
    linkedNumbers:rows.map(l=>l.number),paymentAccountID:payer,receiptMatching:'exact'};
  const s=base({memberships:[member],phones:rows.map(l=>({...l,membershipID:member.id}))});
  assert.equal(phoneEvents(s).length,0);
  const map=billingSources(s);
  assert.equal(effectiveBill(map,phoneBillKey('phone','line')).id,member.id);
  const paid=applyLog(s,{...entry,title:member.name,amount:600});
  assert.equal(paid.logs[0].renewalReceipt.memberID,member.id);
  assert.equal(next(paid),day);
  assert.equal(paid.memberships[0].nextBillingDate,'2027-01-31');
  assert.equal(monthlyBudgetPlan(paid,'2026-01').spent,600);
});

test('outbound retries stop after the phone payment is resolved, and never include hidden line details',async()=>{
  const {dispatchAttention}=await import('../server/attention-dispatch.js');
  let state=base({phonePlans:[{...contract,title:'共享 13800000000 账户'}],notificationSettings:{
    channels:[{type:'webhook',id:'test',name:'模拟',url:'https://mock.invalid/no-network',enabled:true,eventTypes:['phoneBill']}],
    attention:{categories:['phoneBill'],enabled:true,monthly:false,weekly:false,enabledAt:'2026-01-01T00:00:00Z'}}});
  const store={load:async()=>structuredClone(state),update:async fn=>state=await fn(structuredClone(state))};
  const calls=[];
  const run=(minute,fail=false,second='00')=>dispatchAttention({},'fixture',store,{reference:new Date(day+'T12:'+minute+':'+second+'+08:00'),
    fetchImpl:async(_,opts)=>{calls.push(opts.body);return new Response('{}',{status:fail?503:200});}});
  await run('00',true);
  assert.equal(calls.length,1);assert.doesNotMatch(calls[0],/1380000000/);
  const pending=structuredClone(state);
  await run('00',false,'30');assert.equal(calls.length,1);
  state=applyLog(state,entry);
  state=applyRecord(state,request(state,'confirm'));
  await run('25');assert.equal(calls.length,1);
  state=pending;
  await run('35');assert.equal(calls.length,2);
  await run('45');assert.equal(calls.length,2);
});

test('one shared action, verified estimates and cross-year refunds use the year in which cash moved',()=>{
  const s=exact(),paid=applyLog(s,entry);
  const snapshot=phoneSnapshot(paid,day);
  assert.equal(snapshot.billing.charges.length,1);
  assert.equal(snapshot.payments.journal.length,1);
  assert.deepEqual(snapshot.payments.totals,[['CNY',59]]);
  const html=phonesHTML(s,'all','',{today:day,mask:true});
  assert.doesNotMatch(html,/1380000000/);
  assert.equal(html.match(/class="ph-bill is-due"/g)?.length,1);
  const refund=applyLog(paid,{kind:'purchaseRefund',id:'refund',amount:5,refundOfID:entry.id,occurredAt:'2026-12-31T17:05:00Z'});
  const journal=phoneSnapshot(refund,'2027-01-01').payments;
  assert.deepEqual(journal.totals,[['CNY',-5]]);
  assert.deepEqual(journal.journal.map(r=>[r.when,r.value]),[['2027-01-01',-5],[day,59]]);
  assert.deepEqual(phoneSnapshot(refund,'2026-12-31').payments.totals,[['CNY',59]]);
  const member={id:'service',name:'通话服务',status:'active',billingCycle:'monthly',price:48,
    nextBillingDate:day,autoRenew:true,linkedNumbers:[rows[0].number]};
  const old=base({memberships:[member],phones:[{...rows[0],membershipID:member.id},rows[1]]});
  const summary=phoneSnapshot(old,day);
  assert.deepEqual(summary.billing.totals,[['CNY',48]]);
  assert.equal(summary.schedule.length,1);assert.equal(summary.schedule[0].billingID,member.id);
  assert.equal(renewalBook(old).get(billingKey(ref)).row.status,'paused');
  assert.throws(()=>applyRecord(s,{...rows[0],recordType:'phone',membershipID:'bad'}),/关联号码/);
});

test('changed bindings pause exact matching and a later memo correction reopens a top-up',()=>{
  const s=exact(),paid=applyLog(s,entry);
  const edit=applyRecord(s,{recordType:'phone',...rows[0],number:'13800000011'});
  assert.equal(edit.phonePlans[0].receiptMatching,'review');
  assert.equal(edit.phones[0].nextBillingDate,day);
  const move=applyRecord(s,{recordType:'phone',...rows[0],planID:''});
  assert.equal(move.phonePlans[0].receiptMatching,'review');
  assert.equal(move.phonePlans[0].mainNumberID,'');
  assert.equal(source(move).links.length,1);
  const memo=updateLogMeta(paid,entry.id,{memo:'实际为预存充值'});
  assert.equal(next(memo),day);
  assert.equal(item(memo).reviews.get(day)[0].reason,'topup');
  const resumed=applyRecord(memo,request(memo,'confirm'));
  assert.equal(next(resumed),'2026-02-28');
  assert.equal(resumed.logs.length,1);
  assert.equal(resumed.logs[0].renewalReceipt.mode,'confirm');
});

test('a new quarterly phone plan is distinct from the set of unbound lines. Only the selected lines affect its guard',()=>{
  const free=rows.map(l=>({...l,planID:'',updatedAt:day+'T11:00:00Z'}));
  const s=base({phones:free,phonePlans:[]});
  const first=free[0];
  assert.equal(phoneEditSnapshot(s,'phonePlan',''),'');
  assert.equal(phoneEditSnapshot(s,'phonePlan',undefined),'');
  const request={recordType:'phonePlan',id:'travel',title:'旅行套餐',billingCycle:'quarterly',billingAmount:30,
    billingCurrency:'USD',mainNumberID:first.id,memberIDs:[first.id],
    expectedPhone:phoneEditSnapshot(s,'phonePlan',''),expectedMembers:[phoneLineStamp(first)]};
  assert(!request.expectedMembers[0].includes(first.number));
  const result=applyRecord(s,request);
  assert.equal(result.phonePlans.length,1);
  assert.equal(result.phonePlans[0].billingCycle,'quarterly');
  assert.equal(result.phones[0].planID,'travel');
  assert.equal(result.phones[1].planID,'');
  assert.deepEqual(result.logs,s.logs);
  assert.throws(()=>applyRecord(result,request),/已变化/);
  const changed={...s,phones:free.map((l,i)=>i?{...l,receiptRevision:2}:l)};
  assert.equal(applyRecord(changed,request).phonePlans.length,1);
  assert.equal(s.phones[0].planID,'');
  assert.equal(s.phonePlans.length,0);
});
test('stale phone selection cannot absorb changed bills, a reused number or someone else’s group',()=>{
  const lines=rows.map(l=>({...l,planID:''}));
  const s=base({phones:lines,phonePlans:[]});
  const ask={...contract,recordType:'phonePlan',memberIDs:lines.map(l=>l.id),expectedPhone:'',
    expectedMembers:lines.map(phoneLineStamp)};
  for(const patch of [{receiptRevision:1},{updatedAt:'2026-02-01T00:00:00Z',number:'new'},{planID:'already-bound'},
    {billingAmount:111},{nextBillingDate:'2026-02-28'},{status:'cancelled'}]){
    const changed={...s,phones:[lines[0],{...lines[1],...patch}]};
    assert.throws(()=>applyRecord(changed,ask),/已变化|其他套餐/);
    assert.equal(changed.phonePlans.length,0);
  }
  for(const expectedMembers of [null,'',[],[...ask.expectedMembers].reverse()]){
    assert.throws(()=>applyRecord(s,{...ask,expectedMembers}),/已变化/);
  }
  const {expectedMembers,...legacy}=ask;
  const old=applyRecord(s,legacy);
  assert.equal(old.phonePlans.length,1);
  assert(old.phones.every(l=>l.planID===ask.id));
  assert.deepEqual(old.logs,s.logs);
});

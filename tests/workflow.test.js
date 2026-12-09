import test from 'node:test';
import assert from 'node:assert/strict';
import {seededState,applyLog,applyRecord,updateLogMeta,currentBalance,monthlyStats,dueCommitmentTriggers,cashFlowForecast,incomeMonthSummary} from '../Web/model.js';
import {recurrenceDates,pendingOccurrences,recurrencePeriod,recurringMonthAmount} from '../Web/recurrence.js';
import {calendarMonth} from '../Web/calendar.js';
import {logEditorHTML} from '../Web/log-editor.js';
import {paymentType} from '../Web/record-options.js';
const base=()=>({...seededState(),logs:[],commitments:[],memberships:[],possessions:[]});
const weekly={recordType:'commitment',id:'weekly',name:'周兼职',kind:'income',amount:100,frequency:'weekly',weekday:7,startDate:'2026-11-01',cashAccountID:'cmb_debit',isActive:true};
test('asset purchase converts to ordinary expense and restores its complete asset record without cash changes',()=>{
 let s=applyLog(base(),{kind:'fixedAssetPurchase',id:'buy',title:'相机',amount:1000,accountID:'cmb_debit',occurredAt:'2026-11-02T12:00:00+08:00'});
 const id=s.possessions[0].id;s.possessions[0]={...s.possessions[0],memo:'保留资料',valuations:[{date:'2026-11-03',value:900}]};const before=currentBalance(s,'cmb_debit');
 const expense=updateLogMeta(s,'buy',{kind:'expense',tags:['报销']});assert.equal(expense.possessions.length,0);assert.equal(expense.logs[0].kind,'expense');assert.equal(currentBalance(expense,'cmb_debit'),before);assert.equal(s.possessions.length,1);
 const restored=updateLogMeta(expense,'buy',{kind:'fixedAssetPurchase'});assert.equal(restored.possessions[0].id,id);assert.equal(restored.possessions[0].memo,'保留资料');assert.equal(restored.possessions[0].valuations[0].value,900);assert.equal(currentBalance(restored,'cmb_debit'),before);
});
test('editing date relocates record and linked purchase but preserves money and IDs',()=>{
 let s=applyLog(base(),{kind:'fixedAssetPurchase',id:'buy',title:'耳机',amount:300,accountID:'cmb_debit',occurredAt:'2026-11-02T12:00:00+08:00'});const before=currentBalance(s,'cmb_debit');
 s=updateLogMeta(s,'buy',{occurredAt:'2026-10-30T20:30:00+08:00',category:'数码'});assert.equal(s.possessions[0].purchaseDate,'2026-10-30T12:30:00.000Z');assert.equal(s.logs[0].monthKey,'2026-10');assert.equal(currentBalance(s,'cmb_debit'),before);assert.equal(monthlyStats(s,new Date('2026-11-04T12:00:00+08:00')).expense,0);
});
test('editor provides record type, category, date and Chinese tag choices without internal tags',()=>{
 const s=applyLog(base(),{kind:'fixedAssetPurchase',id:'buy',title:'相机',amount:100,accountID:'cmb_debit',occurredAt:'2026-11-01'});const html=logEditorHTML(s,s.logs[0]);assert.match(html,/select id="edit-kind"/);assert.match(html,/select id="edit-category"/);assert.match(html,/datetime-local/);assert.match(html,/data-edit-tag/);assert.ok(!html.includes('fixed-asset'));assert.match(html,/普通支出/);
});
test('weekly income has five Sunday occurrences in November and records each week only once',()=>{
 let s=applyRecord(base(),weekly);assert.equal(recurrenceDates(s.commitments[0],'2026-11-01','2026-11-30').length,5);assert.equal(recurringMonthAmount(s.commitments[0],'2026-11'),500);
 s=applyLog(s,{kind:'commitmentTrigger',commitmentID:'weekly',occurredAt:'2026-11-01T09:00:00+08:00'});s=applyLog(s,{kind:'commitmentTrigger',commitmentID:'weekly',occurredAt:'2026-11-08T09:00:00+08:00'});assert.equal(s.logs.length,2);assert.equal(incomeMonthSummary(s,'2026-11').otherCash,200);assert.throws(()=>applyLog(s,{kind:'commitmentTrigger',commitmentID:'weekly',occurredAt:'2026-11-07T09:00:00+08:00'}),/本周/);
 const plans=calendarMonth(s,'2026-11',new Date('2026-11-04T12:00:00+08:00')).plans.filter(e=>e.source==='commitment');assert.deepEqual(plans.map(e=>e.day),['2026-11-15','2026-11-22','2026-11-29']);
});
test('weekly automatic triggers respect start, end, completed terms and prior recordings',()=>{
 let s=applyRecord(base(),{...weekly,autoTrigger:true,endDate:'2026-11-15',totalTerms:2});const now=new Date('2026-11-09T01:00:00+08:00');const triggers=dueCommitmentTriggers(s,now);assert.equal(triggers.length,1);assert.equal(triggers[0].occurredAt,'2026-11-08T09:00:00+08:00');s=applyLog(s,{kind:'commitmentTrigger',...triggers[0]});assert.equal(dueCommitmentTriggers(s,now).length,0);assert.equal(pendingOccurrences(s,s.commitments[0],'2026-11-01','2026-12-31').length,1);
});
test('monthly duplicate protection remains compatible and type cannot change after posting',()=>{
 let s=applyRecord(base(),{...weekly,frequency:'monthly',dueDay:1});s=applyLog(s,{kind:'commitmentTrigger',commitmentID:'weekly',occurredAt:'2026-11-01'});assert.throws(()=>applyLog(s,{kind:'commitmentTrigger',commitmentID:'weekly',occurredAt:'2026-11-20'}),/本月/);assert.throws(()=>applyRecord(s,{...weekly,kind:'fixedCost'}),/不能更改收支类型/);
});
test('weekly period keys use Shanghai Monday boundaries and date moves reject an occupied period',()=>{
 assert.equal(recurrencePeriod(weekly,'2026-11-01T16:00:00Z'),'week:2026-11-02');let s=applyRecord(base(),weekly);s=applyLog(s,{id:'a',kind:'commitmentTrigger',commitmentID:'weekly',occurredAt:'2026-11-01'});s=applyLog(s,{id:'b',kind:'commitmentTrigger',commitmentID:'weekly',occurredAt:'2026-11-08'});assert.throws(()=>updateLogMeta(s,'a',{occurredAt:'2026-11-06T12:00:00+08:00'}),/已经入账/);
});
test('payment classification is additive and bank or virtual account metadata does not alter balance',()=>{
 const s=base(),original=s.accounts.find(a=>a.id==='alipay');assert.equal(paymentType(original),'virtual');const n=applyRecord(s,{recordType:'account',...original,paymentType:'debit',lastFour:'1234'});assert.equal(paymentType(n.accounts.find(a=>a.id==='alipay')),'debit');assert.equal(currentBalance(n,'alipay'),currentBalance(s,'alipay'));assert.equal(n.accounts.length,s.accounts.length);
});
test('statement dates and due dates have distinct labels and only due balances are plans',()=>{
 const s=base();s.accounts=[{id:'card',kind:'creditCard',name:'农行',openingBalance:1000,statementDay:5,dueDay:23,creditLimit:10000}];const r=calendarMonth(s,'2026-11',new Date('2026-11-06T12:00:00+08:00'));assert.equal(r.days.get('2026-11-05')[0].label,'账单日');assert.equal(r.plans.find(p=>p.source==='card').label,'还款日');assert.equal(r.summary.expense,0);
});

test('payments include imported wallets, show safe tails and preserve metadata on edits',async()=>{
  const {paymentAccountsHTML,paymentOverviewHTML}=await import('../Web/payment-views.js');
  const {paymentAccountLabel}=await import('../Web/record-options.js');
  const debit={id:'debit',name:'农行',kind:'cash',institution:'农业银行',lastFour:'0086',currency:'USD',openingBalance:20,openedAt:'2025-01-02'};
  const wallet={id:'wallet',name:'微信',kind:'restrictedAsset',institution:'WeChat',currency:'人民币',openingBalance:30};
  const insurance={id:'social',name:'医保',kind:'restrictedAsset',currency:'人民币',openingBalance:100};
  const state={...base(),accounts:[debit,wallet,insurance]};
  assert.match(paymentAccountsHTML(state,'virtual'),/微信/);
  assert.doesNotMatch(paymentAccountsHTML(state,'virtual'),/医保/);
  assert.match(paymentOverviewHTML(state),/href="#payment-virtual"/);
  assert.match(paymentAccountsHTML(state,'debit'),/•••• 0086/);
  assert.equal(paymentAccountLabel(debit),'农行 · 0086');
  assert.equal(paymentAccountLabel({...debit,name:'农行（0086）'}),'农行（0086）');
  const edited=applyRecord(state,{...debit,recordType:'account',name:'日用农行'});
  assert.equal(edited.accounts[0].lastFour,'0086');
  assert.equal(edited.accounts[0].currency,'USD');
  assert.equal(edited.accounts[0].openedAt,'2025-01-02');
  assert.throws(()=>applyRecord(state,{...debit,recordType:'account',lastFour:'12345678'}),/后四位/);
});

test('unused payment accounts can be deleted while accounts used by the ledger can be archived and restored',()=>{
  const initial=base(),unused={id:'unused',name:'待移除',kind:'cash',openingBalance:0,paymentType:'debit'};
  const state={...initial,accounts:[...initial.accounts,unused]};
  assert.ok(!applyRecord(state,{recordType:'paymentAccountStatus',id:unused.id,action:'delete'}).accounts.some(row=>row.id===unused.id));
  const used=applyLog(state,{id:'fixture-income',kind:'income',title:'测试到账',accountID:unused.id,amount:12,occurredAt:'2026-11-03'});
  assert.throws(()=>applyRecord(used,{recordType:'paymentAccountStatus',id:unused.id,action:'delete'}),/关联记录/);
  const archive=applyRecord(used,{recordType:'paymentAccountStatus',id:unused.id,action:'archive'});
  assert.equal(archive.accounts.find(row=>row.id===unused.id).archived,true);
  assert.equal(currentBalance(archive,unused.id),12);
  assert.deepEqual(archive.logs,used.logs);
  assert.equal(applyRecord(archive,{recordType:'paymentAccountStatus',id:unused.id,action:'restore'}).accounts.find(row=>row.id===unused.id).archived,false);
});

test('daily spending picks the last used mainland debit or balance, never infers region from currency alone',async()=>{
  const {expensePaymentChoices,paymentRegion}=await import('../Web/record-options.js');
  const debit={id:'debit',name:'工资卡',kind:'cash',country:'中国',currency:'CNY'};
  const wallet={id:'wallet',name:'微信零钱',kind:'restrictedAsset',currency:'人民币'};
  const overseas={...debit,id:'overseas',country:'香港'},credit={...debit,id:'credit',kind:'creditCard'};
  const unknown={...debit,id:'unknown',country:'',name:'储蓄账户'},archived={...wallet,id:'unused',archived:true};
  const accounts=[overseas,credit,unknown,archived,wallet,debit];
  const buy=(a,date)=>({kind:'expense',occurredAt:date,entries:[{accountID:a.id,monetaryDelta:-1}]});
  const s={accounts,logs:[buy(debit,'2026-01-01'),buy(wallet,'2026-02-02'),buy(credit,'2026-03-01'),buy(overseas,'2026-04-01')]};
  const choices=expensePaymentChoices(s);
  assert.equal(choices.defaultID,'wallet');assert.deepEqual(choices.groups.unknown.map(a=>a.id),['unknown']);
  assert.deepEqual(choices.groups.overseas,[overseas]);assert.ok(!Object.values(choices.groups).flat().includes(archived));
  assert.equal(expensePaymentChoices({accounts,logs:[]}).defaultID,'debit');
  assert.equal(expensePaymentChoices({accounts:[overseas,credit,unknown]}).defaultID,'');
  const edited=applyRecord({...base(),accounts:[unknown]},{...unknown,recordType:'account',paymentRegion:'overseas'});
  assert.equal(paymentRegion(edited.accounts[0]),'overseas');
  assert.equal(paymentRegion({...debit,currency:'USD'}),'mainland');
});

test('entry choices include custom categories and one-use tags while edits retain private import metadata',async()=>{
  const {expenseCategoryGroups,recordTagChoices}=await import('../Web/record-options.js');
  const source=applyLog(base(),{id:'entry',kind:'expense',accountID:'cmb_debit',amount:12,transactionCategory:'手作材料'});
  source.logs[0].tags=['只用一次','wechat-import','12345678901234567890'];
  source.importRules=[{category:'定制耗材'}];source.monthlyBudgets=[{categoryBudgets:{演出:200}}];
  assert.deepEqual(new Set(expenseCategoryGroups(source)['我的分类']),new Set(['演出','定制耗材','手作材料']));
  const tags=recordTagChoices(source.logs);assert.ok(tags.includes('只用一次'));assert.ok(!tags.includes('wechat-import'));
  const next=updateLogMeta(source,'entry',{tags:['纪念']});assert.deepEqual(next.logs[0].tags,['wechat-import','12345678901234567890','纪念']);
});

test('entry shortcuts include pending current weekly and monthly occurrences and drop them after recording',async()=>{
  const {upcomingPeriodEntries}=await import('../Web/recurrence.js');
  let state=applyRecord(base(),weekly);
  state=applyRecord(state,{recordType:'commitment',id:'m',name:'房租',kind:'fixedCost',amount:2000,dueDay:15,startDate:'2026-11-01',cashAccountID:'cmb_debit',isActive:true});
  const on='2026-11-12';
  assert.deepEqual(upcomingPeriodEntries(state,on).map(({row,due})=>[row.id,due]),[['m','2026-11-15'],['weekly','2026-11-15']]);
  state=applyLog(state,{kind:'commitmentTrigger',commitmentID:'m',amount:2000,occurredAt:on+'T09:00:00+08:00'});
  assert.deepEqual(upcomingPeriodEntries(state,on).map(({row})=>row.id),['weekly']);
});

import {creditCardSnapshots,creditRepaymentSchedule,internalMovement,logDisplayAmount} from '../Web/model.js';
import {ledgerSearchRows} from '../Web/workspace-search.js';
import {repaymentOptions} from '../Web/credit-entry.js';
import {logSnapshot} from '../Web/ledger-activity.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {seededState,applyLog,applyRecord,updateLogMeta,removeLog,restoreLog,logAmountPolicy,logAccountFields,sameAccountRefunds,spendingAmount,mealCardSummary,cardPurchaseInstallment,currentBalance,monthlyStats,dueCommitmentTriggers,cashFlowForecast,incomeMonthSummary} from '../Web/model.js';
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

test('skip and restore a weekly occurrence without losing adjacent dates or charging a term', async () => {
  const {upcomingPeriodEntries} = await import('../Web/recurrence.js');
  const initial = applyRecord(base(),{...weekly,autoTrigger:true});
  const skip = {recordType:'commitmentDeferral',commitmentID:weekly.id,day:'2027-01-03'};
  const next = applyRecord(initial,skip);
  const row = next.commitments[0];
  assert.equal(row.paidTerms,initial.commitments[0].paidTerms);
  assert.equal(next.logs.length,0);
  assert.deepEqual(recurrenceDates(row,'2026-12-27','2027-01-10'),['2026-12-27','2027-01-10']);
  assert.deepEqual(upcomingPeriodEntries(next,'2026-12-28'),[]);
  assert.equal(upcomingPeriodEntries(next,'2027-01-04')[0].due,'2027-01-10');
  assert.equal(dueCommitmentTriggers(next,new Date('2027-01-03T12:00:00+08:00')).length,0);
  const input={kind:'commitmentTrigger',commitmentID:weekly.id,occurredAt:'2027-01-03T09:00:00+08:00'};
  assert.throws(()=>applyLog(next,input),/已暂缓/);
  const resumed=applyRecord(next,{...skip,resume:true});
  assert.equal(upcomingPeriodEntries(resumed,'2026-12-28')[0].due,'2027-01-03');
  const booked=applyLog(resumed,input);
  assert.throws(()=>applyRecord(booked,skip),/已经入账/);
  assert.throws(()=>applyRecord(initial,{...skip,day:'2027-01-05'}),/日期已变更/);
});

test('a monthly skip honors month end and does not modify the previous month',()=>{
  const s=applyRecord(base(),{...weekly,frequency:'monthly',dueDay:31});
  const result=applyRecord(s,{recordType:'commitmentDeferral',commitmentID:weekly.id,day:'2027-02-28'});
  assert.deepEqual(recurrenceDates(result.commitments[0],'2027-01-01','2027-03-31'),['2027-01-31','2027-03-31']);
  assert.equal(recurringMonthAmount(result.commitments[0],'2027-02'),0);
  assert.equal(recurringMonthAmount(result.commitments[0],'2027-03'),100);
});

test('merging custom tags preserves other tags, system fields and concurrent entries', () => {
  const s=seededState();
  const source=s.logs.find(log=>log.kind==='expense');
  source.tags=['credit-card','出行','周末','买菜','日常','家用','周五','饮食','外卖','旅行','纪念'];
  const added=applyLog(s,{kind:'expense',id:'second-device',accountID:'cmb_debit',amount:8,title:'家人补记'});
  const action={recordType:'tagChange',from:'出行',to:'旅行'};
  const result=applyRecord(added,action);
  assert.equal(result.logs.length,added.logs.length);
  assert.equal(result.logs.find(log=>log.id==='second-device').title,'家人补记');
  assert.deepEqual(result.logs.find(log=>log.id===source.id).tags,['credit-card','旅行','周末','买菜','日常','家用','周五','饮食','外卖','纪念']);
  assert.throws(()=>applyRecord(added,{...action,to:'fixed-asset'}),/自定义标签/);
  assert.throws(()=>applyRecord(added,{...action,from:'credit-card'}),/自定义标签/);
});

test('credit line adjustments from either card create one shared journal entry and no spending', async () => {
  const {creditLine,creditOverview,creditCardSnapshots,applyAccount,account,upgradeState}=await import('../Web/model.js');
  const {creditHistoryHTML}=await import('../Web/credit-limit.js');
  const state=base();
  const main='cmb_credit_main',sub='cmb_credit_sub';
  const change={recordType:'creditLimitChange',accountID:sub,ownerID:main,id:'adjust',expectedLimit:50000,
    creditLimit:'52600.50',day:'2025-01-01',note:'银行提额 <test>'};
  const next=applyRecord(state,change);
  assert.equal(creditOverview(state).totalLimit,50000);
  assert.equal(creditOverview(next).totalLimit,52600.5);
  assert.equal(creditLine(next,sub).owner.lastLimitIncreaseAt,change.day);
  assert.equal(creditLine(next,main).history.length,1);
  assert.equal(account(next,sub).creditLimit,undefined);
  assert.equal(creditCardSnapshots(next).find(c=>c.id===sub).poolLimit,52600.5);
  assert.deepEqual(next.logs,state.logs);
  assert.equal(currentBalance(next,sub), currentBalance(state,sub));
  assert.deepEqual(applyRecord(next,change),next);
  assert.throws(()=>applyRecord(next,{...change,id:'concurrent'}),/变化/);
  assert.match(creditHistoryHTML(next,sub),/银行提额 &lt;test&gt;/);
  assert.equal(creditHistoryHTML(next,sub),creditHistoryHTML(next,main));
  const lower=applyAccount(next,{...account(next,main),creditLimit:40000,expectedLimit:52600.5,changeID:'edit'});
  assert.equal(account(lower,main).creditLimit,40000);
  assert.equal(creditLine(lower,sub).history[0].source,'edit');
  assert.equal(account(lower,main).lastLimitIncreaseAt,change.day);
  assert.throws(()=>applyAccount(lower,{...account(next,main),expectedLimit:52600.5}),/变化/);
  const renamed=applyAccount(lower,{...account(lower,main),name:'主卡新名称'});
  assert.equal(creditLine(renamed,main).history.length,2);
  const historical={...change,id:'previous',historyOnly:true,day:'2024-08-31',before:46000,creditLimit:50000,expectedLimit:40000};
  const replay=upgradeState(JSON.parse(JSON.stringify(applyRecord(renamed,historical))));
  assert.equal(creditOverview(replay).totalLimit,40000);
  assert.equal(creditLine(replay,sub).history.length,3);
  assert.equal(account(replay,main).lastLimitIncreaseAt,'2025-01-01');
  assert.throws(()=>applyRecord(replay,{...historical,id:'duplicate'}),/已登记/);
  assert.throws(()=>applyRecord(replay,{...historical,id:'old',historyOnly:false}),/更晚/);
});

test('credit journal rejects invalid input, handles missing limits, and does not invent a prior amount',async()=>{
  const {creditLine}=await import('../Web/model.js');
  const state=base();
  state.accounts.push({id:'unset',kind:'creditCard',name:'待核实',currency:'人民币'});
  const row={recordType:'creditLimitChange',accountID:'unset',ownerID:'unset',expectedLimit:0,creditLimit:4000};
  for(const patch of [{day:'2025-02-29'},{day:'2999-01-01'},{creditLimit:0},{creditLimit:12.345},{creditLimit:'NaN'},
    {creditLimit:-2},{accountID:'cmb_debit'},{ownerID:'missing'},{currency:'美元'},{historyOnly:true},{note:'1'.repeat(16)}]){
    assert.throws(()=>applyRecord(state,{...row,...patch}));
  }
  const line=creditLine(applyRecord(state,row),'unset');
  assert.equal(line.owner.lastLimitIncreaseAt,undefined);
  assert.equal(line.history[0].before,null);
  assert.equal(line.limit,4000);
});

test('payment directory exposes number actions only for bank cards and keeps read-only mode',async()=>{
  const {paymentOverviewHTML,paymentAccountsHTML}=await import('../Web/payment-views.js');
  const state=base();
  state.accounts.push({id:'huabei',kind:'creditCard',name:'花呗',creditLimit:1000});
  const html=paymentOverviewHTML(state);
  assert.match(html,/data-card-number="cmb_debit"/);
  assert.match(html,/data-card-number="cmb_credit_main"/);
  assert.doesNotMatch(html,/data-card-number="huabei"/);
  assert.match(html,/data-credit-limit="huabei"/);
  assert.match(html,/data-credit-limit="cmb_credit_sub"/);
  assert.match(html,/data-payment-filter/);
  assert.doesNotMatch(paymentOverviewHTML(state,{writable:false}),/data-edit-card|data-edit-record|调额度/);
  assert.doesNotMatch(paymentAccountsHTML(state,'debit','original',{writable:false}),/data-payment-remove|data-edit-record/);
});

test('an imported raise date survives new adjustments until its amounts are supplied',async()=>{
  const {creditHistoryHTML}=await import('../Web/credit-limit.js');
  const state=base();
  const id='cmb_credit_main',early='2024-03-09';
  state.accounts.find(a=>a.id===id).lastLimitIncreaseAt=early;
  assert.match(creditHistoryHTML(state,'',true),/补录金额/);
  assert.doesNotMatch(creditHistoryHTML(state,'',false),/补录金额/);
  const record={recordType:'creditLimitChange',ownerID:id,accountID:id,expectedLimit:50000,day:'2025-04-28',creditLimit:60000};
  const current=applyRecord(state,record);
  assert.match(creditHistoryHTML(current,id),/2024-03-09 · 旧档案提额 · 金额待补/);
  const filled=applyRecord(current,{...record,historyOnly:true,day:early,before:40000,creditLimit:50000,expectedLimit:60000});
  assert.doesNotMatch(creditHistoryHTML(filled,id),/金额待补/);
  assert.equal(filled.accounts.find(a=>a.id===id).creditLimit,60000);
});

test('same issuer has one facility while statements, physical pair and journals belong to cards', async()=>{
  const {creditLine,creditOverview,creditCardPortfolio,applyAccount,account,creditCardSnapshots,cardIssuesOf}=await import('../Web/model.js');
  const {creditHistoryHTML}=await import('../Web/credit-limit.js');
  const state={...base(),accounts:[]};
  const a={id:'first',name:'旅行卡',kind:'creditCard',bankName:'中国工商银行',cardNetwork:'银联',creditLimit:18000,lastFour:'1234',statementDay:7,dueDay:20};
  const b={id:'second',name:'国际卡',kind:'creditCard',bankName:'工商银行',cardNetwork:'Mastercard',lastFour:'4321',statementDay:8,dueDay:22};
  const initial=applyAccount(applyAccount(state,a),b);
  assert.equal(creditOverview(initial).poolCount,1);
  assert.equal(creditOverview(initial).totalLimit,18000);
  assert.equal(creditLine(initial,b.id).owner.id,b.id);
  assert.ok(!account(initial,b.id).pairedCardID && !account(initial,b.id).parentCardID);
  const paired=applyAccount(initial,{...b,pairedCardID:a.id});
  assert.equal(account(paired,b.id).pairedCardID,a.id);
  assert.equal(account(paired,a.id).pairedCardID,b.id);
  assert.ok(!account(paired,b.id).isSupplementary);
  assert.equal(account(paired,b.id).sharesWaiverProgress,false);
  assert.ok(!cardIssuesOf(creditCardSnapshots(paired).find(i=>i.id===b.id)).some(i=>i.id==='limit'));
  assert.throws(()=>applyAccount(paired,{...b,id:'bad',pairedCardID:b.id}),/已有套卡/);
  assert.throws(()=>applyAccount(paired,{...b,id:'other',bankName:'中国银行',creditLimit:10000,pairedCardID:b.id}),/同一家银行/);
  const updated=applyRecord(paired,{recordType:'creditLimitChange',accountID:b.id,ownerID:b.id,creditLimit:15000,expectedLimit:18000,note:'独立调额记录'});
  assert.equal(creditOverview(updated).totalLimit,15000);
  assert.equal(creditCardPortfolio(updated).summary.totalLimit,15000);
  assert.equal(creditLine(updated,a.id).limit,15000);
  assert.equal(creditLine(updated,b.id).limit,15000);
  assert.equal(account(updated,a.id).dueDay,20);
  assert.equal(account(updated,b.id).dueDay,22);
  assert.doesNotMatch(creditHistoryHTML(updated,a.id),/独立调额记录/);
  assert.match(creditHistoryHTML(updated,b.id),/独立调额记录/);
  assert.throws(()=>applyAccount(updated,{...a,expectedLimit:18000}),/额度已变化/);
  const raised=applyAccount(updated,{...a,creditLimit:19500,expectedLimit:15000,pairedCardID:''});
  assert.equal(creditLine(raised,b.id).limit,19500);
  assert.equal(creditLine(raised,a.id).history[0].before,15000);
  assert.equal(creditLine(raised,b.id).history.length,1);
  assert.ok(!account(raised,a.id).pairedCardID && !account(raised,b.id).pairedCardID);
  assert.equal(creditOverview(raised).totalLimit,19500);
  assert.equal(creditOverview(initial).totalLimit,18000);
});

test('card face changes are scoped, optional, and exclude external links and active image formats',async()=>{
  const {faceHTML}=await import('../Web/card-faces.js');
  const {account}=await import('../Web/model.js');
  const state=base(),id='cmb_debit';
  const setFace=(state,face,accountID=id)=>applyRecord(state,{recordType:'paymentCardFace',accountID,face});
  const custom=setFace(state,'city');
  assert.match(faceHTML(account(custom,id)),/art-city/);
  assert.equal(account(state,id).cardFace,undefined);
  assert.equal(account(setFace(custom,''),id).cardFace,undefined);
  assert.deepEqual(custom.logs,state.logs);
  for(const face of ['https://example.com/card.jpg','data:image/svg+xml,<svg>','data:image/jpeg;base64,AAAA','bad'])assert.throws(()=>setFace(state,face),/卡面/);
  assert.throws(()=>setFace(state,'city','missing'),/银行卡/);
});

test('issuer artwork keeps its own orientation and caption when restoring the default face',async()=>{
  const {faceHTML,productCaption}=await import('../Web/card-faces.js');
  const card={cardFaceProduct:'data:image/jpeg;base64,/9j/AA==',
    cardFaceProductInfo:{label:'发卡行 · 万事达借记卡',portrait:true,sample:true}};
  assert.match(faceHTML(card),/is-portrait/);
  assert.match(productCaption(card),/万事达借记卡.*样例/);
  for(const cardFace of ['ridge','data:image/jpeg;base64,/9j/BA==']){
    assert.doesNotMatch(faceHTML({...card,cardFace}),/is-portrait/);
    assert.equal(productCaption({...card,cardFace}),'');
  }
  assert.equal(productCaption({...card,cardFaceProduct:'https://invalid.example/'}),'');
  assert.doesNotMatch(faceHTML({...card,cardFaceProductInfo:{label:'<script>'}}),/script|is-portrait/);
});

test('candidate art stays opt-in, local to its own card, and resets without duplicating image data',async()=>{
  const {faceHTML,productCaption}=await import('../Web/card-faces.js');
  const {account}=await import('../Web/model.js');
  const s=base(),id='cmb_debit',r={recordType:'paymentCardFace',accountID:id,face:'option-01'};
  const choice={key:r.face,name:'标准款',image:'data:image/jpeg;base64,/9j/AA==',label:'借记卡参考款'};
  assert.throws(()=>applyRecord(s,r),/无效/);
  account(s,id).cardFaceOptions=[choice,{...choice,key:'option-02',image:'https://example.com/unsafe.jpg'}];
  assert.throws(()=>applyRecord(s,{...r,face:'option-02'}),/无效/);
  assert.doesNotMatch(faceHTML(account(s,id)),/is-product/);
  const active=applyRecord(s,r);
  assert.equal(account(active,id).cardFace,r.face);
  assert.match(faceHTML(account(active,id)),/is-product/);
  assert.equal(productCaption(account(active,id)),choice.label);
  assert.doesNotMatch(faceHTML(account(applyRecord(active,{...r,face:''}),id)),/is-product/);
});

test('entry drafts separate item, merchant, account and date before posting',async()=>{
  const {parseEntrySentence}=await import('../Web/quick-entry.js');
  const now=new Date('2026-11-18T18:00:00+08:00');
  for (const [msg,title,merchant,category,accountName,amount] of [
    ['昨天拼多多买了M4*15的沉头螺丝，花了16元钱，用的微信余额','M4*15的沉头螺丝','拼多多','日用','微信余额',16],
    ['昨天盒马消费51.90元，使用的支付宝余额宝','盒马购物','盒马','购物','支付宝余额宝',51.9],
    ['昨天花了 18 元买面包，用的微信余额','面包','','餐饮','微信余额',18],
    ['昨天Nova API平台充值35元，使用支付宝余额支付','Nova API平台充值','Nova API平台','数码','支付宝余额',35],
    ['昨天淘宝花了13.2元买了运动鞋垫','运动鞋垫','淘宝','服饰','',13.2],
    ['昨天买菜 56','买菜','','生鲜买菜','',56],
  ]){
    const {draft:d}=parseEntrySentence(msg,{now});
    assert.deepEqual([d.title,d.merchant||'',d.category,d.accountName,d.amount,d.date],[title,merchant,category,accountName,amount,'2026-11-17'],msg);
  }
  const income=parseEntrySentence('收到兼职收入 600元 @微信余额',{now});
  assert.equal(income.draft.kind,'income');
  assert.equal(income.draft.category,'兼职');
  assert.equal(parseEntrySentence('运动鞋垫 19 @现金 #日用',{now}).draft.category,'日用');
  for(const msg of ['还没买书 38元','充了100元和200元','明天买水12元','充值 52','买了辣椒付了10元，又买一袋米30元','支付宝余额充值 10元','饭卡充值 200元','打车 25美元','买水15元，微信和支付宝组合支付']){
    assert.equal(parseEntrySentence(msg,{now}).ok,false,msg);
  }
});

test('entry names and editor suggestions keep personal overrides and omit uninformative history',async()=>{
  const {entryTitle,recentEntryTitles,entryParties,informativeTitle}=await import('../Web/quick-entry.js');
  const item={kind:'expense',title:'消费',category:'购物',counterparty:'合成超市',id:'a',occurredAt:'2026-11-17T18:00:00+08:00'};
  const examples=[item,{...item,title:'螺丝',counterparty:'合成商店'},{...item,title:'123456789',counterparty:'000099999'},{...item,title:'牛奶',counterparty:'牛奶'}];
  assert.equal(entryTitle({merchant:'合成超市',category:'购物'}),'合成超市购物');
  assert.equal(entryTitle({merchant:'商家',title:'自己起名',category:'日用'}),'自己起名');
  assert.equal(entryTitle({kind:'income',category:'奖金'}),'奖金');
  assert.equal(entryTitle({category:'其他'}),'');
  assert.equal(informativeTitle('充值','云账号','expense'),'云账号充值');
  assert.equal(informativeTitle('消费','','expense'),'');
  assert.ok(!recentEntryTitles(examples,{kind:'expense'}).some(r=>r.title==='消费'||/123/.test(r.title)));
  assert.deepEqual(entryParties(examples,'expense'),['合成超市','合成商店']);
  assert.match(logEditorHTML({...base(),logs:examples},item),/data-apply-log-name="合成超市购物"/);
  const next=applyLog(base(),{kind:'expense',title:'冷萃',counterparty:'咖啡馆',memo:'出差',id:'a',amount:28,accountID:'cmb_debit',occurredAt:item.occurredAt});
  assert.deepEqual([next.logs[0].counterparty,next.logs[0].title,next.logs[0].memo],['咖啡馆','冷萃','出差']);
});

test('correct an existing entry in account currency without changing identifiers or original state',()=>{
 const state=base();
 state.accounts.push({id:'foreign',name:'美元账户',currency:'美元',openingBalance:200,kind:'cash'});
 state.exchangeRates={美元:7};
 const before=applyLog(state,{kind:'expense',id:'receipt',accountID:'foreign',amount:69.80,importKey:'source:983',title:'生活用品'});
 const original=structuredClone(before);
 assert.deepEqual(logAmountPolicy(before,before.logs[0]),{amount:69.8,currency:'美元'});
 const after=updateLogMeta(before,'receipt',{amount:'52.30'});
 assert.deepEqual(before,original);
 assert.equal(after.logs.length,1);
 assert.equal(after.logs[0].entries[0].id,before.logs[0].entries[0].id);
 assert.equal(after.logs[0].entries[0].monetaryDelta,-52.3);
 assert.equal(after.logs[0].importKey,'source:983');
 assert.equal(currentBalance(after,'foreign'),147.7);
 for(const amount of [0,-1,NaN,Infinity,1.001,1e10,'','1.23￥','1e4',true,null,[]])assert.throws(()=>updateLogMeta(before,'receipt',{amount}),/金额/);
 assert.deepEqual(before,original);
});
test('a single correction updates both transfer or repayment legs and preserves installment terms',()=>{
 const move=applyLog(base(),{kind:'transfer',id:'move',amount:80,fromAccountID:'cmb_debit',toAccountID:'alipay'});
 assert.deepEqual(updateLogMeta(move,'move',{amount:25.4}).logs[0].entries.map(e=>e.monetaryDelta),[-25.4,25.4]);
 const repay=applyLog(base(),{kind:'creditRepayment',id:'repay',amount:50,fromAccountID:'cmb_debit',creditAccountID:'cmb_credit_main'});
 assert.deepEqual(updateLogMeta(repay,'repay',{amount:78.61}).logs[0].entries.map(e=>e.monetaryDelta),[-78.61,-78.61]);
 assert.throws(()=>updateLogMeta(repay,'repay',{amount:4000}),/待还/);
 const purchase=applyLog(base(),{kind:'expense',id:'credit',amount:100,cardInstallmentTerms:3,accountID:'cmb_credit_main'});
 const corrected=updateLogMeta(purchase,'credit',{amount:115.55});
 assert.equal(corrected.logs[0].entries[0].monetaryDelta,115.55);
 assert.equal(cardPurchaseInstallment(corrected,corrected.logs[0]).terms,3);
 assert.throws(()=>updateLogMeta(purchase,'credit',{amount:0.02}),/分期/);
});
test('refund changes never exceed the purchase and removal keeps the original independent',()=>{
 const payment=applyLog(base(),{id:'paid',kind:'expense',amount:100,accountID:'alipay'});
 const one=applyLog(payment,{kind:'purchaseRefund',id:'one',amount:30,refundOfID:'paid'});
 const both=applyLog(one,{kind:'purchaseRefund',id:'two',amount:20,refundOfID:'paid'});
 assert.throws(()=>updateLogMeta(both,'paid',{amount:49.99}),/已退/);
 assert.throws(()=>updateLogMeta(both,'one',{amount:80.01}),/退款合计/);
 const adjusted=updateLogMeta(both,'one',{amount:80});
 assert.equal(currentBalance(adjusted,'alipay'),currentBalance(base(),'alipay'));
 assert.throws(()=>removeLog(adjusted,'paid'),/退款/);
 const oneLeft=removeLog(adjusted,'one');
 assert.equal(oneLeft.logs.length,2);
 assert.equal(currentBalance(oneLeft,'alipay'),currentBalance(base(),'alipay')-80);
});
test('asset cost, deletion and recovery keep valuations and avoid orphan source IDs',()=>{
 const s=applyLog(base(),{kind:'fixedAssetPurchase',id:'buy',amount:820,accountID:'cmb_debit',title:'键盘'});
 s.possessions[0].valuations=[{date:'2030-11-01',value:400}];
 const edit=updateLogMeta(s,'buy',{amount:775});
 assert.equal(edit.possessions[0].purchasePrice,775);
 assert.equal(s.possessions[0].purchasePrice,820);
 const deleted=removeLog(edit,'buy');
 assert.equal(deleted.possessions[0].purchaseVoided,'removed');
 assert.ok(!deleted.possessions[0].sourceLogID);
 const recovered=restoreLog(deleted,edit.logs[0]);
 assert.deepEqual(recovered.possessions,edit.possessions);
 assert.equal(currentBalance(recovered,'cmb_debit'),currentBalance(edit,'cmb_debit'));
});
test('a recurring amount changes this occurrence only and protected entries cannot be rescaled',()=>{
 const s=applyLog(applyRecord(base(),weekly),{id:'week',kind:'commitmentTrigger',commitmentID:'weekly',occurredAt:'2026-11-01'});
 const corrected=updateLogMeta(s,'week',{amount:99.95});
 assert.equal(corrected.logs[0].entries[0].monetaryDelta,99.95);
 assert.deepEqual(corrected.commitments,s.commitments);
 const payroll=seededState(),salary=payroll.logs.find(l=>l.kind==='payroll');
 assert.throws(()=>updateLogMeta(payroll,salary.id,{amount:10}),/工资/);
 assert.doesNotMatch(logEditorHTML(payroll,salary),/id="edit-amount"/);
});

test('correcting an automated purchase refreshes its existing profile and keeps the original entitlement period',()=>{
 const member=applyLog(base(),{kind:'expense',id:'subscription',title:'UU远程会员月卡',accountID:'alipay',amount:39});
 const corrected=updateLogMeta(member,'subscription',{amount:30});
 assert.equal(corrected.memberships.length,1);
 assert.equal(corrected.memberships[0].price,30);
 assert.equal(corrected.memberships[0].renewalDate,member.memberships[0].renewalDate);
 assert.equal(member.memberships[0].price,39);
 const gear=applyLog(base(),{kind:'expense',id:'gear',title:'淘宝买了个水月雨MM3A音箱',accountID:'cmb_debit',amount:616.90});
 const fixed=updateLogMeta(gear,'gear',{amount:606.92,kind:'fixedAssetPurchase'});
 assert.equal(fixed.possessions.length,1);
 assert.equal(fixed.possessions[0].id,gear.possessions[0].id);
 assert.equal(fixed.possessions[0].purchasePrice,606.92);
});

test('account correction unwinds one posting and posts the new amount in the right direction',()=>{
 const source=base();
 const charged=applyLog(source,{kind:'expense',accountID:'alipay',id:'shop',amount:69.80,title:'生活用品',importKey:'source:1234',tags:['家庭']});
 const before=structuredClone(charged);
 const card=updateLogMeta(charged,'shop',{accountID:'cmb_credit_main',amount:52.30});
 assert.equal(currentBalance(card,'alipay'),currentBalance(source,'alipay'));
 assert.equal(currentBalance(card,'cmb_credit_main'),currentBalance(source,'cmb_credit_main')+52.30);
 assert.equal(spendingAmount(card,card.logs[0]),52.30);
 assert.equal(card.logs[0].entries[0].id,before.logs[0].entries[0].id);
 assert.deepEqual([card.logs[0].id,card.logs[0].importKey,card.logs[0].tags],['shop','source:1234',['家庭']]);
 assert.equal(card.logs.length,1);
 assert.deepEqual(charged,before);
 const moved=updateLogMeta(card,'shop',{accountID:'cmb_debit',title:'家庭日用',memo:'核对后修正'});
 assert.equal(currentBalance(moved,'cmb_credit_main'),currentBalance(source,'cmb_credit_main'));
 assert.equal(currentBalance(moved,'cmb_debit'),currentBalance(source,'cmb_debit')-52.30);
 assert.equal(moved.logs[0].entries[0].monetaryDelta,-52.30);
 assert.equal(moved.logs[0].memo,'核对后修正');
 const removed=removeLog(moved,'shop');
 assert.equal(currentBalance(removed,'cmb_debit'),currentBalance(source,'cmb_debit'));
 assert.equal(currentBalance(restoreLog(removed,moved.logs[0]),'cmb_debit'),currentBalance(moved,'cmb_debit'));
});

test('account roles, currency, and archive checks apply to the server as well as the picker',()=>{
 const source=base();
 source.accounts.push({id:'usd',kind:'cash',currency:'USD',openingBalance:200},
   {id:'usd2',kind:'cash',currency:'美元',openingBalance:100},{id:'closed',kind:'cash',archived:true},
   {id:'wallet',kind:'restrictedAsset',name:'微信零钱',openingBalance:40});
 const income=applyLog(source,{id:'royalty',kind:'income',accountID:'alipay',amount:100});
 for(const accountID of ['closed','missing','usd','provident','mortgage','cmb_credit_main','medical','']){
   assert.ok(!logAccountFields(income,income.logs[0])[0].choices.some(a=>a.id===accountID));
   assert.throws(()=>updateLogMeta(income,'royalty',{accountID,amount:5}),/币种/);
 }
 assert.throws(()=>updateLogMeta(income,'royalty',{fromAccountID:'cmb_debit'}),/更换/);
 assert.equal(currentBalance(updateLogMeta(income,'royalty',{accountID:'wallet'}),'wallet'),140);
 const foreign=applyLog(source,{id:'f',kind:'expense',amount:12.52,accountID:'usd'});
 assert.equal(currentBalance(updateLogMeta(foreign,'f',{accountID:'usd2'}),'usd2'),87.48);
 const payroll=seededState(),row=payroll.logs.find(r=>r.kind==='payroll');
 assert.throws(()=>updateLogMeta(payroll,row.id,{accountID:'alipay'}),/更换/);
 assert.deepEqual(logAccountFields(payroll,row),[]);
});

test('swap transfer direction and correct repayment using the new, not old, outstanding balance',()=>{
 const s=base();
 const move=applyLog(s,{kind:'transfer',fromAccountID:'alipay',toAccountID:'cmb_debit',amount:80,id:'move'});
 assert.throws(()=>updateLogMeta(move,'move',{toAccountID:'alipay'}),/不能相同/);
 const reversed=updateLogMeta(move,'move',{fromAccountID:'cmb_debit',toAccountID:'alipay',amount:90});
 assert.equal(currentBalance(reversed,'alipay'),currentBalance(s,'alipay')+90);
 assert.equal(currentBalance(reversed,'cmb_debit'),currentBalance(s,'cmb_debit')-90);
 const repay=applyLog(s,{kind:'creditRepayment',id:'repay',amount:80,fromAccountID:'alipay',creditAccountID:'cmb_credit_sub'});
 const corrected=updateLogMeta(repay,'repay',{fromAccountID:'cmb_debit',creditAccountID:'cmb_credit_main',amount:2400});
 assert.equal(currentBalance(corrected,'alipay'),currentBalance(s,'alipay'));
 assert.equal(currentBalance(corrected,'cmb_credit_sub'),currentBalance(s,'cmb_credit_sub'));
 assert.equal(currentBalance(corrected,'cmb_credit_main'),currentBalance(s,'cmb_credit_main')-2400);
 assert.equal(currentBalance(corrected,'cmb_debit'),currentBalance(s,'cmb_debit')-2400);
 assert.throws(()=>updateLogMeta(corrected,'repay',{creditAccountID:'cmb_credit_sub'}),/待还金额/);
 assert.equal(spendingAmount(corrected,corrected.logs[0]),0);
});

test('refund destinations are independent unless the exact original-account refunds are explicitly included',()=>{
 const initial=base();
 const s=applyLog(initial,{kind:'expense',id:'shop',amount:120,accountID:'alipay'});
 const first=applyLog(s,{kind:'purchaseRefund',id:'r1',refundOfID:'shop',amount:40});
 const both=applyLog(first,{kind:'purchaseRefund',id:'r2',refundOfID:'shop',amount:10,accountID:'cmb_debit'});
 const keep=updateLogMeta(both,'shop',{accountID:'cmb_credit_main'});
 assert.equal(currentBalance(keep,'alipay'),currentBalance(initial,'alipay')+40);
 const moveRefunds=sameAccountRefunds(both,s.logs[0]).map(logSnapshot);
 const change={accountID:'cmb_credit_main',moveRefunds};
 const revised=updateLogMeta(both,'shop',change);
 assert.equal(currentBalance(revised,'alipay'),currentBalance(initial,'alipay'));
 assert.equal(currentBalance(revised,'cmb_credit_main'),currentBalance(initial,'cmb_credit_main')+80);
 assert.equal(currentBalance(revised,'cmb_debit'),currentBalance(initial,'cmb_debit')+10);
 assert.equal(revised.logs.find(r=>r.id==='r1').entries[0].monetaryDelta,-40);
 const stale=updateLogMeta(both,'r1',{amount:35});
 assert.throws(()=>updateLogMeta(stale,'shop',change),/关联退款已变化/);
 assert.equal(updateLogMeta(revised,'r1',{accountID:'alipay'}).logs.find(r=>r.id==='r1').entries[0].monetaryDelta,40);
});

test('installments move with the card, require confirmation when paying in full and preserve the equipment link',()=>{
 const s=applyLog(base(),{kind:'expense',accountID:'cmb_credit_main',title:'淘宝买了个水月雨MM3A音箱',amount:616.90,id:'gear',cardInstallmentTerms:3});
 const moved=updateLogMeta(s,'gear',{accountID:'cmb_credit_sub'});
 assert.equal(cardPurchaseInstallment(moved,moved.logs[0]).card.id,'cmb_credit_sub');
 assert.equal(cardPurchaseInstallment(moved,moved.logs[0]).terms,3);
 assert.throws(()=>updateLogMeta(moved,'gear',{accountID:'alipay'}),/确认取消/);
 const paid=updateLogMeta(moved,'gear',{accountID:'alipay',amount:600,cancelInstallments:true});
 assert.equal(cardPurchaseInstallment(paid,paid.logs[0]),null);
 assert.equal(paid.possessions[0].purchasePrice,600);
 assert.equal(paid.possessions[0].id,s.possessions[0].id);
 assert.equal(paid.logs[0].entries[0].monetaryDelta,-600);
 const member=applyLog(base(),{kind:'expense',id:'member',title:'UU远程会员月卡',accountID:'alipay',amount:39});
 const changed=updateLogMeta(member,'member',{accountID:'cmb_debit'});
 assert.equal(changed.memberships[0].paymentAccountID,'cmb_debit');
 assert.equal(member.memberships[0].paymentAccountID,'alipay');
});

test('meal-card corrections check both histories and keep deposits separate from available funds',()=>{
 const source=applyRecord(applyRecord(base(),{recordType:'mealCard',id:'meal',name:'食堂'}),{recordType:'mealCard',id:'new',name:'二食堂'});
 const paid=applyLog(source,{id:'load',kind:'transfer',fromAccountID:'alipay',toAccountID:'meal',amount:150,mealDeposit:100,occurredAt:'2026-10-01'});
 const changed=updateLogMeta(paid,'load',{fromAccountID:'cmb_credit_main'});
 assert.deepEqual(changed.logs[0].entries.map(l=>l.monetaryDelta),[150,150]);
 const lunch=applyLog(changed,{id:'lunch',kind:'expense',accountID:'meal',amount:25,occurredAt:'2026-10-02'});
 assert.throws(()=>updateLogMeta(lunch,'load',{toAccountID:'new'}),/余额不足/);
 assert.throws(()=>updateLogMeta(lunch,'lunch',{accountID:'new'}),/余额不足/);
 const cash=updateLogMeta(lunch,'lunch',{accountID:'cmb_debit'});
 assert.equal(mealCardSummary(cash,cash.accounts.find(a=>a.id==='meal')).available,50);
 const newCard=updateLogMeta(cash,'load',{toAccountID:'new'});
 assert.equal(mealCardSummary(newCard,newCard.accounts.find(a=>a.id==='new')).deposit,100);
 assert.equal(newCard.logs.find(r=>r.id==='load').mealCardID,'new');
});

test('correcting a recurring payment does not alter future plans or the principal leg of a loan',()=>{
 const initial=seededState();
 const legacy=initial.logs.find(row=>row.kind==='commitmentTrigger');
 assert.equal(logAccountFields(initial,legacy)[0].i,0);
 const s=applyLog(initial,{id:'loan',kind:'commitmentTrigger',commitmentID:'mortgage_monthly',occurredAt:'2026-08-07T09:00:00+08:00'});
 const loan=s.logs.find(row=>row.id==='loan');
 const moved=updateLogMeta(s,loan.id,{accountID:'alipay'});
 const revised=moved.logs.find(row=>row.id===loan.id);
 assert.equal(revised.entries[0].accountID,'alipay');
 assert.deepEqual(revised.entries[1],loan.entries[1]);
 assert.deepEqual(moved.commitments,s.commitments);
 assert.throws(()=>updateLogMeta(s,loan.id,{accountID:'alipay',amount:4000}),/本金/);
});

const cycleFixture=(balance=0)=>{
 const s=base();
 s.accounts=s.accounts.map(a=>a.kind==='creditCard'?{...a,statementDay:5,dueDay:23,openingBalance:a.id==='cmb_credit_main'?balance:0}:a);
 return s;
};
const cardOn=(s,day)=>creditCardSnapshots(s,new Date(day+'T13:00:00+08:00')).find(a=>a.id==='cmb_credit_main');
const onCard=(s,params)=>applyLog(s,{kind:'expense',accountID:'cmb_credit_main',amount:300,id:'order',cardInstallmentTerms:3,occurredAt:'2026-10-01T09:00:00+08:00',...params});

test('unbilled installment refunds do not settle other billed purchases or leave phantom future payments',()=>{
 const order=onCard(cycleFixture(500));
 const partial=applyLog(order,{kind:'purchaseRefund',id:'r1',amount:120,refundOfID:'order',occurredAt:'2026-10-09T09:00:00+08:00'});
 const plan=cardPurchaseInstallment(partial,partial.logs[1],new Date('2026-10-11'));
 assert.deepEqual(plan.schedule.map(r=>r.amount),[100,80,0]);
 assert.equal(cardOn(partial,'2026-10-10').statement.dueAmount,600);
 assert.equal(cardOn(partial,'2026-11-06').statement.dueAmount,680);
 const full=applyLog(partial,{kind:'purchaseRefund',amount:180,refundOfID:'order',occurredAt:'2026-10-12T09:00:00+08:00'});
 assert.equal(cardOn(full,'2026-10-10').statement.dueAmount,600);
 for(const day of ['2026-10-12','2026-11-05','2026-12-08'])assert.equal(cardOn(full,day).statement.dueAmount,500);
 const early=applyLog(order,{kind:'purchaseRefund',amount:300,refundOfID:'order',occurredAt:'2026-10-03T09:00:00+08:00'});
 assert.equal(cardOn(early,'2026-10-09').statement.dueAmount,500);
 const external=updateLogMeta(partial,'r1',{accountID:'alipay'});
 assert.equal(cardOn(external,'2026-11-06').statement.dueAmount,700);
 assert.equal(currentBalance(external,'cmb_credit_main'),800);
});

test('terms can be added, changed with the amount or explicitly cancelled without duplicating a purchase',()=>{
 const s=onCard(cycleFixture(),{kind:'fixedAssetPurchase',title:'书架音箱',cardInstallmentTerms:undefined});
 const split=updateLogMeta(s,'order',{cardInstallmentTerms:12});
 assert.equal(split.logs.length,1);
 assert.equal(cardOn(split,'2026-10-07').statement.dueAmount,25);
 assert.equal(split.possessions[0].id,s.possessions[0].id);
 assert.equal(updateLogMeta(split,'order',{amount:.03,cardInstallmentTerms:3}).possessions[0].purchasePrice,.03);
 const changed=updateLogMeta(split,'order',{amount:616.90,cardInstallmentTerms:3,accountID:'cmb_credit_sub'});
 assert.deepEqual(cardPurchaseInstallment(changed,changed.logs[0]).amounts,[205.63,205.63,205.64]);
 assert.equal(currentBalance(changed,'cmb_credit_main'),0);
 assert.equal(currentBalance(changed,'cmb_credit_sub'),616.90);
 assert.equal(changed.possessions.length,1);
 assert.equal(changed.possessions[0].purchasePrice,616.90);
 const paid=updateLogMeta(split,'order',{cancelInstallments:true});
 assert.equal(cardOn(paid,'2026-10-07').statement.dueAmount,300);
 assert.equal(currentBalance(paid,'cmb_credit_main'),currentBalance(split,'cmb_credit_main'));
 for(const n of [null,0,1,2.5,61,'12'])assert.throws(()=>updateLogMeta(s,'order',{cardInstallmentTerms:n}),/分期/);
 assert.throws(()=>updateLogMeta(split,'order',{cancelInstallments:true,cardInstallmentTerms:3}),/单独/);
 assert.throws(()=>updateLogMeta(s,'order',{accountID:'alipay',cardInstallmentTerms:3}),/信用卡/);
 assert.throws(()=>onCard(cycleFixture(),{kind:'income',accountID:'alipay'}),/信用卡/);
 assert.equal(onCard(cycleFixture(),{kind:'fixedAssetPurchase'}).logs[0].cardInstallmentTerms,3);
});

test('bill dates use the same China-time cutoff in the browser and server, including short months',()=>{
 const s=onCard(cycleFixture(600),{occurredAt:'2026-12-05T09:00:00+08:00',amount:100});
 assert.equal(cardOn(s,'2026-12-05').statement.dueAmount,600);
 assert.equal(cardOn(s,'2027-01-05').statement.dueAmount,633.33);
 const paid=applyLog(s,{kind:'creditRepayment',amount:600,fromAccountID:'alipay',creditAccountID:'cmb_credit_main',occurredAt:'2026-12-05T09:00:00+08:00'});
 assert.equal(cardOn(paid,'2026-12-05').statement.dueAmount,0);
 assert.equal(creditRepaymentSchedule(paid,new Date('2026-12-06')).length,0);
 const b=cycleFixture();
 b.accounts.find(a=>a.id==='cmb_credit_main').statementDay=31;
 const order=onCard(b,{occurredAt:'2027-01-31T09:00:00+08:00'});
 assert.equal(cardPurchaseInstallment(order,order.logs[0]).schedule[0].statement.toISOString(),'2027-02-28T01:00:00.000Z');
 assert.equal(cardOn(order,'2027-02-28').statement.dueAmount,100);
});

test('partial repayment preserves original bill, suggests only the unpaid portion and stays searchable without changing expenses',()=>{
 const s=onCard(cycleFixture(3600),{occurredAt:'2026-10-06T09:00:00+08:00'});
 const paid=applyLog(s,{kind:'creditRepayment',id:'payment',amount:1000,fromAccountID:'alipay',creditAccountID:'cmb_credit_main',occurredAt:'2026-10-10T09:00:00+08:00'});
 const [row]=creditRepaymentSchedule(paid,new Date('2026-10-11'));
 assert.deepEqual([row.statementAmount,row.dueAmount,row.minimumPayment],[3600,2600,260]);
 assert.deepEqual(repaymentOptions(cardOn(paid,'2026-10-11')).map(o=>o[1]),[2600,260,2900]);
 const [r]=paid.logs;
 assert.equal(logDisplayAmount(paid,r),null);
 assert.equal(internalMovement(paid,r).amount,1000);
 assert.equal(monthlyStats(paid,new Date('2026-10-11')).expense,300);
 assert.match(ledgerSearchRows(paid).get('payment').text,/1000.00/);
 assert.match(ledgerSearchRows(paid).get('order').text,/3期 分期/);
});

test('13 bills stay individually denominated while the overview includes converted minimums',async()=>{
 const {creditOverview}=await import('../Web/model.js');
 const s=cycleFixture(1000);
 s.exchangeRates={人民币:1,美元:7};
 const usd={...s.accounts.find(a=>a.id==='cmb_credit_main'),bankName:'境外账户',currency:'USD',openingBalance:100};
 for(let i=0;i<12;i++)s.accounts.push({...usd,id:'other-'+i});
 const time=new Date('2026-10-11');
 const schedule=creditRepaymentSchedule(s,time,s.accounts.length);
 assert.equal(schedule.length,13);
 assert.equal(schedule.find(row=>row.cardID==='other-0').dueAmount,100);
 assert.equal(creditOverview(s,time).minimumPaymentDue,940);
});

test('an afternoon payment clears both reminders and the credit-card calendar event',async()=>{
 const {attentionEvents}=await import('../Web/attention-model.js');
 const {reminderEvents}=await import('../Web/alerts.js');
 const s=applyLog(cycleFixture(500),{kind:'creditRepayment',fromAccountID:'alipay',creditAccountID:'cmb_credit_main',amount:500,occurredAt:'2026-10-23T15:00:00+08:00'});
 for(const [hour,count] of [['14',1],['16',0]]){
   const time=new Date('2026-10-23T'+hour+':00:00+08:00');
   const events=attentionEvents(s,{reference:time,from:'2026-10-23',to:'2026-10-23'});
   assert.equal(events.filter(x=>x.eventType==='repayment').length,count);
   assert.equal(reminderEvents(s,time).filter(x=>x.eventType==='repayment').length,count);
 }
});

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

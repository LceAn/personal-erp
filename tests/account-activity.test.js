import test from 'node:test';
import assert from 'node:assert/strict';
import {accountActivity,accountDashboard,summarizeActivity,selectMovements,movementPage,movementCSV} from '../Web/account-activity.js';
import {paymentAccountsHTML,paymentOverviewHTML} from '../Web/payment-views.js';
import {seededState,applyLog} from '../Web/model.js';

const domestic={id:'local',kind:'cash',name:'银行',lastFour:'0192',currency:'人民币',paymentType:'debit'};
const usd={...domestic,id:'usd',currency:'USD',name:'境外账户'};
const entry=(accountID,monetaryDelta)=>({accountID,monetaryDelta});
const logs=[
  {id:'t',kind:'transfer',title:'跨账户划转',occurredAt:'2026-11-30T16:00:00Z',entries:[entry('local',-100),entry('usd',14)]},
  {id:'e',kind:'expense',title:'文具',memo:'学生用 ABC',occurredAt:'2026-11-30T15:59:59Z',entries:[entry('local',-11.20)]},
  {id:'r',kind:'purchaseRefund',title:'退回部分',occurredAt:'2026-12-02',entries:[entry('local',5.01),entry('local',1.02)]},
  {id:'i',kind:'income',title:'补贴',occurredAt:'2026-12-04',entries:[entry('usd',10)]},
];
test('同笔分录合并并按北京时间跨月，历史时间与账本余额范围分离',()=>{
  const byAccount=accountActivity(['local','usd'],logs);
  assert.deepEqual(byAccount.get('local').map(r=>r.log.id),['r','t','e']);
  assert.deepEqual(summarizeActivity(selectMovements(byAccount.get('local'),{month:'2026-12'})),
    {up:6.03,down:100,net:-93.97,count:2});
  assert.deepEqual(selectMovements(byAccount.get('local'),{direction:'down',query:'学生 ＡＢＣ'}).map(r=>r.log.id),['e']);
  assert.equal(selectMovements(byAccount.get('usd'),{direction:'down'}).length,0);
  assert.deepEqual(logs.map(r=>r.id),['t','e','r','i']);
});
test('月度账户变动按原币核对，已知汇率才折算；净流入不等于收入',()=>{
  const active=[{account:domestic,balance:340},{account:usd,balance:12}];
  const data=accountDashboard({logs,exchangeRates:{美元:7}},active,'2026-12','2027-01-04');
  assert.equal(data.up,174.03);
  assert.equal(data.down,100);
  assert.equal(data.balance,424);
  assert.equal(data.metrics.get('usd').net,24);
  assert.deepEqual(data.months,['2027-01','2026-12','2026-11']);
  assert.equal(data.series.at(-2).down,11.2);
  const missing=accountDashboard({logs},active,'2026-12','2027-01-04');
  assert.equal(missing.balance,340);
  assert.equal(missing.up,6.03);
  assert.equal(missing.unrated,1);
  assert.equal(missing.metrics.get('usd').up,24);
  assert.equal(accountDashboard({logs},active.slice(1),'','2027-01-04').balance,null);
  const state={...seededState(),accounts:[domestic,usd],logs,exchangeRates:{}};
  assert.match(paymentAccountsHTML(state,'debit'),/1 个缺汇率/);
  assert.match(paymentOverviewHTML(state),/1 个缺汇率/);
});
test('跨过第 100 笔可以继续翻页、按方向筛选并且导出全部命中项',()=>{
  const rows=Array.from({length:151},(_,i)=>({day:'2026-10-16',delta:i%2?1:-23.9,
    log:{id:'id-'+i,title:i===150?'=3+4':'消费 <br>',kind:'expense'}}));
  const first=movementPage(domestic,rows,0);
  assert.equal((first.match(/data-log-id=/g)||[]).length,25);
  assert.doesNotMatch(first,/<br>/);
  assert.match(movementPage(domestic,rows,6),/data-log-id="id-150"/);
  const filtered=selectMovements(rows,{direction:'down'});
  const csv=movementCSV(domestic,filtered);
  assert.equal(csv.split('\r\n').length,77);
  assert.match(csv,/"'=3\+4"/);
  assert.match(csv,/"-23.9"/);
});
test('信用卡按新增待还和抵扣待还展示金额；只读账本不显示支付管理操作',()=>{
  const state=applyLog({...seededState(),logs:[]},{id:'expense',kind:'expense',title:'书',accountID:'cmb_credit_main',amount:33,occurredAt:'2026-12-01'});
  const card=state.accounts.find(a=>a.id==='cmb_credit_main');
  const rows=accountActivity([card.id],state.logs).get(card.id);
  assert.match(movementPage(card,rows,0),/新增待还/);
  assert.match(movementCSV(card,rows),/待还变化/);
  const data=paymentAccountsHTML(state,'debit','original',{writable:false});
  assert.match(data,/data-account-ledger/);
  assert.doesNotMatch(data,/data-(?:spend-account|pay-transfer|payment-remove|calibrate-id|edit-record|card-face)=/);
});

import {dashboardMonth,dashboardFigures,inCashFlow} from '../Web/dashboard.js';
import {workspaceRoute,workspaceHash} from '../Web/workspace.js';
import {annualBudgetSummary,applyRecord,suggestedBudget,budgetCopySource,summarizeLogs} from '../Web/model.js';
import {annualPlanCSV,annualPlanHTML} from '../Web/annual-plan.js';
import {assetDirectoryCSV,conversionFields} from '../Web/assets.js';

test('财务总览的四种明细与选月指标一致，转账冲销与校准保持独立',()=>{
 const state={...seededState(),accounts:[domestic,{...domestic,id:'second'}],logs:[
   {...logs[1],occurredAt:'2026-11-30T15:59:59.999Z'},
   {...logs[3],entries:[entry('local',72.86)],occurredAt:'2026-11-30T16:00:00Z'},
   {...logs[0],entries:[entry('local',-100),entry('second',100)]},logs[2],
   {kind:'balanceAdjustment',occurredAt:'2026-12-03',entries:[entry('local',20)]}
 ]};
 const current=dashboardMonth(state,'2026-12'),prior=dashboardMonth(state,'2026-11');
 assert.equal(current.logCount,4);assert.equal(current.adjustment,20);assert.equal(prior.logCount,1);
 assert.equal(current.cashChange,78.89);assert.equal(current.expense,-6.03);assert.equal(current.income,72.86);
 for(const flow of ['income','expense','net','cashChange']){
   const rows=state.logs.slice(1).filter(r=>inCashFlow(state,r,flow));
   assert.equal(summarizeLogs(state,rows)[flow],current[flow]);
   assert.equal(rows.some(r=>['balanceAdjustment','transfer'].includes(r.kind)),false);
   const url=workspaceHash('logs',{flow,month:'2026-12'});
   assert.deepEqual(workspaceRoute(url).context,{month:'2026-12',flow});
   assert.ok(dashboardFigures('2026-12',current,prior).includes(url));
 }
 assert.equal(workspaceRoute('#logs?flow=__proto__').context.flow,undefined);
});
test('年度目标支持单独上限、修改与移除，不改月度和账本',()=>{
 const initial={...seededState(),annualBudgets:[]},settings={recordType:'annualBudget',year:2026,id:'plan'};
 const first=applyRecord(initial,{...settings,expenseBudget:'900.64',notes:'<计划>'});
 const second=applyRecord(first,{...settings,savingsGoal:'330.15'});
 assert.equal(second.annualBudgets[0].expenseBudget,900.64);
 const data=annualBudgetSummary(second,2026,new Date('2026-12-01'));
 assert.match(annualPlanHTML(data),/&lt;计划&gt;/);assert.equal(annualPlanCSV(data).split('\n').length,13);
 assert.throws(()=>applyRecord(second,{...settings,year:2027}),/其他年份/);
 for(const bad of [-1,'Infinity','abc'])assert.throws(()=>applyRecord(first,{...settings,savingsGoal:bad}),/非负/);
 const end=applyRecord(second,{...settings,recordType:'annualBudgetDelete'});
 assert.deepEqual(end.annualBudgets,[]);assert.deepEqual(end.monthlyBudgets,first.monthlyBudgets);assert.deepEqual(end.logs,first.logs);
});
test('未来的预算月份与未发生流水都不算成实际，年度目标按选年核算',()=>{
 const state={...seededState(),accounts:[domestic],annualBudgets:[{year:2027,savingsGoal:1200}],logs:[
   {...logs[1],occurredAt:'2026-12-04T15:59:59Z'},
   {...logs[1],occurredAt:'2026-12-04T16:00:00Z'},
   {...logs[1],occurredAt:'2026-12-31T16:00:00Z'}]};
 const reference=new Date('2026-12-04T14:00:00Z'),current=annualBudgetSummary(state,2026,reference),future=annualBudgetSummary(state,2027,reference);
 assert.equal(current.ytd.expense,11.2);assert.equal(current.months[11].logCount,1);
 assert.equal(future.monthsElapsed,0);assert.equal(future.ytd.expense,0);assert.equal(future.requiredMonthly,100);
 assert.ok(future.months.every(row=>!row.happened));
});
test('建议预算精确分完每一分，只允许复制较早且有金额的预算',()=>{
 for(const value of [.01,.02,.03,.05,881.19,83333.57]){
   const parts=Object.values(suggestedBudget(value));assert(parts.every(n=>n>=0));
   assert.equal(parts.reduce((n,p)=>n+Math.round(100*p),0),Math.round(value*100));
 }
 const monthlyBudgets=[{month:'2026-04',income:5000},{month:'2026-08',income:0},{month:'2026-10',income:4000}];
 assert.equal(budgetCopySource({monthlyBudgets},'2026-09').month,'2026-04');assert.equal(budgetCopySource({monthlyBudgets},'2026-03'),null);
});
test('实物表只导出选中记录及价值信息，缺汇率的账户保留币种提示',()=>{
 const item={id:'tool',name:'=公式',serialNumber:'不可导出',memo:'保密备注',purchaseStatus:'purchased',purchasePrice:95};
 const other={...item,id:'other',name:'另一项'};
 const state={possessions:[item,other],accounts:[usd,{id:'s',currency:'SGD'}],exchangeRates:{美元:6.95}};
 const report={possessions:[{item,value:67,dailyCost:{amount:1.05}}]};
 const csv=assetDirectoryCSV(state,report,'possessions',['tool']);
 assert.match(csv,/'=公式/);assert.match(csv,/1\.05/);assert.doesNotMatch(csv,/另一项|不可导出|保密备注/);
 const fields=conversionFields(state);assert.match(fields,/SGD 缺少汇率/);assert.doesNotMatch(fields,/USD 缺少汇率/);
});


import {benefitPeriod,benefitQuantity,redeemableBenefit} from '../Web/model.js';
import {benefitReport,benefitCSV} from '../Web/benefit-desk.js';
import {incomePreset} from '../Web/income-desk.js';

test('工资到账仅回填有据可查的实发金额，未确认的历史日期、估算与已有流水保持空白',()=>{
 const state={accounts:[domestic,usd],monthlyReview:{day:31,accountID:'local'}};
 const confirmed={statements:[{}],estimatedNet:false,salary:{netCash:{complete:true,value:12345.67}},salaryLogs:[]};
 const preset=(summary,month='2026-02')=>incomePreset(state,month,summary,'2026-03-05');
 assert.deepEqual(preset(confirmed),{accountID:'local',title:'2026-02 工资到账',date:'2026-02-28',amount:12345.67});
 assert.equal(preset({...confirmed,estimatedNet:true}).amount,undefined);
 assert.equal(preset({...confirmed,salaryLogs:[{}]}).amount,undefined);
 assert.deepEqual(preset(null),{date:''});
 assert.deepEqual(preset(null,'2026-03'),{date:'2026-03-05'});
 state.monthlyReview={accountID:'usd'};
 assert.equal(preset(confirmed).date,'');assert.equal(preset(confirmed).accountID,undefined);
});

test('权益按上海日历分期，到期当天仍可使用，跨期不会恢复过期余量',()=>{
 const card={id:'rail-1',recordType:'benefit',name:'出行服务',openingQuantity:3,unitValue:19.65,resetCycle:'每季度',expiresAt:'2026-07-04',linkedAccountID:'local'};
 let state=applyRecord({...seededState(),accounts:[domestic],logs:[],benefits:[]},card);
 const benefit=state.benefits[0];
 const use=(time,amount)=>applyLog(state,{kind:'benefitRedemption',benefitID:card.id,amount,occurredAt:time});
 assert.equal(benefitPeriod(benefit,'2026-06-30T15:59:00Z').nextReset,'2026-07-01');
 state=use('2026-06-30T15:59:00Z',3);
 assert.equal(redeemableBenefit(state,benefit,'2026-06-30T16:00:00Z'),3);
 state=use('2026-07-04T15:59:59Z',2);
 assert.throws(()=>use('2026-07-04T16:00:00Z',1),/过期/);
 assert.throws(()=>use('2026-07-01',2),/不足|超出|剩余/);
 assert.equal(benefitQuantity(state,card.id,'2026-07-01'),3);
 assert.equal(benefitQuantity(state,card.id,'2027-01-01'),1);
 assert.equal(redeemableBenefit(state,benefit,'2026-07-01'),1);
 const report=benefitReport(state,{filter:'soon',query:'0192'},'2026-07-04');
 assert.equal(report.monthly,2);assert.equal(report.value,19.65);assert.equal(report.total,1);
 assert.equal(report.rows[0].nextReset,'');assert.equal(report.rows[0].status,'今天到期');
 assert.match(benefitCSV(report),/出行服务/);
 const expired=benefitReport(state,{filter:'expired'},'2026-10-01');
 assert.equal(expired.value,0);assert.equal(expired.rows[0].quantity,1);
 state=use('2026-07-02',1);assert.equal(redeemableBenefit(state,benefit,'2026-07-04'),0);
 for(const value of ['a',-1,0.3])assert.throws(()=>applyRecord(state,{...card,openingQuantity:value}),/权益/);
 assert.throws(()=>applyRecord(state,{...card,unitValue:'bad'}),/参考价值/);
});


import {recurringReport,recurringCSV,recurringDesk,movePlanMonth} from '../Web/recurring-desk.js';

test('周期收支按约定周期核对，保留提前付款的原始日期和本次使用账户',()=>{
 const row={id:'weekly',name:'午餐',amount:60,kind:'fixedCost',cashAccountID:'cmb_debit',frequency:'weekly',weekday:5,isActive:true,skippedPeriods:['week:2026-12-14']};
 const clean={...seededState(),commitments:[row],logs:[]};
 const input={kind:'commitmentTrigger',commitmentID:row.id,amount:53.2,paymentAccountID:'alipay',occurredAt:'2026-11-30T09:01:00+08:00'};
 const s=applyLog(clean,input),today='2026-12-20';
 assert.throws(()=>applyLog(s,{...input,occurredAt:'2026-12-04'}),/已经记账/);
 const report=recurringReport(s,{month:'2026-12'},today);
 assert.deepEqual(report.count,{recorded:1,due:1,skipped:1,next:1});
 assert.equal(report.total.expense,180);
 assert.equal(report.rows[0].events[0].amount,53.2);
 assert.equal(report.rows[0].events[0].payer.id,'alipay');
 assert.equal(s.commitments[0].cashAccountID,'cmb_debit');
 assert.match(recurringCSV(report),/2026-12-04.*2026-11-30/);
 assert.equal(recurringReport(s,{month:'2026-11'},today).count.recorded,0);
 assert.equal(recurringReport(s,{filter:'due',query:'餐'},today).rows.length,1);
 assert.equal(recurringReport(s,{filter:'income'},today).rows.length,0);
 assert.doesNotMatch(recurringDesk(s,{month:'2026-12'},false).content,/data-(defer-commitment|recurring-record|edit-record)/);
 assert.equal(movePlanMonth('2026-01',-1),'2025-12');
 assert.equal(movePlanMonth('1900-01',-1),'');
});

test('周期月报不重复预估剩余期数，不按一比一折算缺汇率账户',()=>{
 const row={id:'week',name:'补贴',amount:300,kind:'income',cashAccountID:'usd',frequency:'weekly',weekday:3,isActive:true,totalTerms:5,paidTerms:4};
 const state={accounts:[usd],commitments:[row],logs:[]};
 const report=recurringReport(state,{},'2026-12-29');
 assert.equal(report.rows[0].events.length,1);
 assert.equal(report.total.unknown,1);assert.equal(report.total.income,0);
 const paid=recurringReport({...state,exchangeRates:{美元:7}}, {},'2026-12-29');
 assert.equal(paid.total.income,2100);
});

import {rangeReport,reportTimeSeries,annualReport,monthlyStats,cashFlowSeries} from '../Web/model.js';
test('账本、月报、年报与区间趋势按北京时间对齐到月末最后一毫秒',()=>{
 let state={...seededState(),logs:[]};
 for(const [index,time] of ['2026-11-30T15:59:59.999Z','2026-11-30T16:00:00.000Z','2026-12-31T15:59:59.999Z','2026-12-31T16:00:00.000Z'].entries())
   state=applyLog(state,{id:'boundary'+index,kind:'expense',accountID:'cmb_debit',amount:[1,10,100,1000][index],occurredAt:time});
 const range=rangeReport(state,'2026-12-01','2026-12-31');
 assert.equal(range.expense,110);
 assert.equal(annualReport(state,2026).expense,111);
 assert.equal(annualReport(state,2026).months[11].expense,110);
 assert.equal(cashFlowSeries(state,'2026-12-01',6).at(-1).expense,110);
 assert.equal(monthlyStats(state,'2026-11-30T16:00:00Z').expense,110);
 const points=reportTimeSeries(state,'2026-12-01','2026-12-31');
 assert.equal(points.reduce((n,r)=>n+r.expense,0),110);
 assert.equal(points[0].startDate,range.startDate);assert.equal(points.at(-1).endDate,range.endDate);
 assert.throws(()=>rangeReport(state,'2026-02-30','2026-03-01'),/日期区间/);
 const url=workspaceHash('logs',{flow:'expense',category:'日用&家居',from:'2026-12-01',to:'2026-12-31'});
 assert.equal(workspaceRoute(url).context.category,'日用&家居');
});

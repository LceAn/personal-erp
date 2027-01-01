// Read-only benchmark. Generate a deterministic ledger in memory, never load a user's state.
// Run in each checkout on the same machine. Median and p90 are milliseconds.
import {performance} from 'node:perf_hooks';
import {seededState,monthlyBudgetPlan,summarizeLogs,annualBudgetSummary,reportTimeSeries} from '../Web/model.js';
import {inCashFlow,dashboardMonth} from '../Web/dashboard.js';
import {financeDay} from '../Web/recurrence.js';
import {recurringReport} from '../Web/recurring-desk.js';
import {PRODUCT} from '../Web/product-config.js';

const month='2026-12',end='2026-12-31';
const size=12000;
const state=seededState();
state.commitments=Array.from({length:60},(_,i)=>({id:'rec-'+i,name:'Test '+i,kind:i%3?'fixedCost':'income',cashAccountID:'cmb_debit',isActive:true,amount:12+i,dueDay:1+i%28}));
const categories=['餐饮','水电燃气','购物','电影','居住','交通','通讯网络','数码','生鲜买菜','游戏'];
state.logs=Array.from({length:size},(_,i)=>{
  const income=i%13===0,transfer=i%19===1&&!income,card=i%4===0&&!transfer&&!income;
  const amount=1+(i%2000)/100;
  const occurredAt=new Date(Date.UTC(2026,i%12,1+Math.floor(i/12)%28,1)).toISOString();
  return {id:'row-'+i,kind:income?'income':transfer?'transfer':'expense',category:income?'工资':categories[Math.floor(i/12)%10],
    occurredAt,entries:[{accountID:card?'cmb_credit_main':'cmb_debit',monetaryDelta:income||card?amount:-amount},
    ...(transfer?[{accountID:'alipay',monetaryDelta:amount}]:[])]};
});
const selection=state.logs.filter(row=>financeDay(row.occurredAt).startsWith(month));
function bench(name,fn){
  let check;for(let n=0;n<3;n++)check=fn();
  const samples=Array.from({length:15},()=>{const t=performance.now();const result=fn();if(result!==check)throw Error(name+' changed');return performance.now()-t}).sort((a,b)=>a-b);
  console.log(name, samples[7].toFixed(2),samples[13].toFixed(2),check);
}
console.log(PRODUCT.version,PRODUCT.build,process.version,size,'median p90 checksum');
bench('expense-filter-12k',()=>state.logs.filter(log=>inCashFlow(state,log,'expense')).length);
bench('month-summary-1k',()=>summarizeLogs(state,selection).net);
bench('dashboard-12k',()=>dashboardMonth(state,month).expense);
bench('annual-12k',()=>annualBudgetSummary(state,2026,end).ytd.expense);
bench('chart-12k',()=>reportTimeSeries(state,'2026-01-01',end).length);
bench('budget-12k',()=>monthlyBudgetPlan(state,month,null,{financeTime:true}).actualBalance);


// New root, row objects and arrays for cold runs. Exclude synthetic construction.
const fresh=()=>({...state,logs:state.logs.map(log=>({...log})),commitments:state.commitments.map(plan=>({...plan}))});
function cold(name,fn){
  let check=fn(fresh());
  const samples=[];
  for(let n=0;n<15;n++){
    const s=fresh();
    const start=performance.now(),value=fn(s);
    samples.push(performance.now()-start);
    if(value!==check)throw Error(name+' changed');
  }
  samples.sort((a,b)=>a-b);
  console.log(name,samples[7].toFixed(2),samples[13].toFixed(2),check);
}
cold('dashboard-cold',s=>dashboardMonth(s,month).expense);
cold('annual-cold',s=>annualBudgetSummary(s,2026,end).ytd.expense);
cold('plans-cold',s=>recurringReport(s,{month},end).cards.length);
bench('plans-warm',()=>recurringReport(state,{month},end).cards.length);

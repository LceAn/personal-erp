import {tripActivity} from './trip-activity.js?v=20270101.12';
import {formatMoney,ledgerSpan,summarizeLogs,incomeMonthSummary,incomeYearSummary} from './model.js?v=20270101.12';
import {financeDay,addFinanceDays} from './recurrence.js?v=20270101.12';
import {reviewPeriod,reviewMatches,shiftReviewPeriod,validReviewDay,postingDay} from './review-period.js?v=20270101.12';

// Use the completion date, including for records moved to the archive later.
export const reviewCollections = [
  {key:'books',date:'finishedAt',label:'读完的书',unit:'本书',icon:'book',target:'books'},
  {key:'movies',date:'watchedAt',label:'看过的影视',unit:'部影视作品',icon:'film',target:'movies',status:'watched'},
  {key:'trips',date:'endDate',label:'完成的旅行',unit:'次旅行',icon:'travel',target:'travel'},
  {key:'visions',date:'completedAt',label:'实现的愿景',unit:'个愿景',icon:'target',target:'visions'},
  {key:'games',date:'finishedAt',label:'通关的游戏',unit:'款游戏',icon:'game',target:'games'},
];

function priorPeriod(p){
  if(p.start==='1900-01-01'||p.future||p.period==='week')return null;
  const previous=shiftReviewPeriod(p,-1,p.today);
  // A month in progress compares with the same dates last month. Use the
  // whole preceding period on the last day, even when lengths differ.
  const partial=p.cutoff<p.end;
  let cutoff=previous.end;
  if(partial){
    const month=p.period==='month'?previous.month:previous.year+p.cutoff.slice(4,7);
    const candidate=month+p.cutoff.slice(7);
    cutoff=validReviewDay(candidate)?candidate:reviewPeriod({period:'month',month},p.today).end;
  }
  return {...previous,cutoff,compareLabel:(p.period==='month'?'上月':'上年')+(partial?'同期':'')};
}

function makeBuckets(p){
  if(p.period==='year')return Array.from({length:12},(_,i)=>({
    key:p.year+'-'+String(i+1).padStart(2,'0'),label:(i+1)+'月'
  }));
  const buckets=[];
  for(let day=p.start; ;day=addFinanceDays(day,1)){
    buckets.push({key:day,label:p.period==='week'?'一二三四五六日'[buckets.length]:String(Number(day.slice(8)))});
    if(day===p.end)break;
  }
  return buckets;
}

function payrollFor(state,p,logs){
  if(p.period==='week')return null;
  const belongs=r=>r.month>=p.start.slice(0,7)&&r.month<=p.cutoff.slice(0,7);
  const actual={...state,logs,payrollStatements:(state.payrollStatements||[]).filter(belongs),
    socialSecurity:(state.socialSecurity||[]).filter(belongs)};
  if(p.period==='year')return incomeYearSummary(actual,p.year);
  const m=incomeMonthSummary(actual,p.month);
  return {netSalary:m.salary.netCash.value,personalBenefits:m.personalBenefits,
    employerBenefits:m.employerBenefits,actualTax:m.tax.actual,estimatedNetMonths:m.estimatedNet?1:0,
    hasUnknownBenefits:m.socialRecords.length>0&&m.hasUnknownBenefits};
}

function recordDay(value){
  // financeDay() defaults to today. An undated achievement is not one from today.
  if(value==null||value==='')return '';
  const day=financeDay(value);
  return validReviewDay(day)?day:'';
}

function longestRun(days){
  let best=0,run=0,previous;
  for(const day of [...days].sort()){
    run=previous&&addFinanceDays(previous,1)===day?run+1:1;
    best=Math.max(best,run);
    previous=day;
  }
  return best;
}

function reviewBudget(state,p){
  if(p.future||p.period==='week')return null;
  const annual=p.period==='year';
  const plan=annual?state.annualBudgets?.find(r=>Number(r.year)===p.year)
    :state.monthlyBudgets?.find(r=>r.month===p.month);
  if(!plan)return null;
  const limit=Number(annual?plan.expenseBudget:plan.totalBudget),goal=Number(plan.savingsGoal);
  return limit>0||goal>0?{limit:limit>0?limit:null,goal:goal>0?goal:null}:null;
}

// 生活档案金额可能已在账本中登记，只在独立区域汇总，不再改变收支。
function lifeSummary(state,p){
  const sections=[
    ['次卡核销','hobbies','ticket','hobbyPassUses','day','count'],
    ['医疗自付','health','health','healthRecords','date','costSelf'],
    ['养宠费用','pets','paw','petCosts','date','amount'],
    ['用车费用','vehicles','car','vehicleCosts','date','amount'],
    ['公益捐赠','donations','heart','donations','date','amount']
  ];
  return sections.flatMap(([label,target,icon,name,date,key])=>{
    const rows=(state[name]||[]).filter(r=>{
      const when=recordDay(r[date]);
      return when>=p.start&&when<=p.cutoff&&r[key]!=null&&Number.isFinite(Number(r[key]));
    });
    if(!rows.length)return [];
    const total=rows.reduce((sum,r)=>sum+Math.round(Number(r[key])*100),0)/100;
    return [{label,target,icon,count:rows.length,value:key==='count'?total+' 次':formatMoney(total)}];
  });
}

export function reviewData(state,input={},reference=new Date()){
  const p=reviewPeriod(input,reference),prior=priorPeriod(p);
  const logs=[],previousLogs=[],groups=new Map(),days=new Set();
  // Only resolve days inside the comparison window. The date index also
  // supplies the latest earlier entry when multiple months were skipped.
  const span=ledgerSpan(state,prior?.start||p.start,p.cutoff);
  let latestEarlierDay=postingDay(span.previous);
  for(const log of span.logs){
    const day=postingDay(log);
    if(!day||day>p.cutoff)continue;
    if(day<p.start){
      latestEarlierDay=day;
      if(prior&&day>=prior.start&&day<=prior.cutoff)previousLogs.push(log);
      continue;
    }
    const key=p.period==='year'?day.slice(0,7):day;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(log);
    logs.push(log);
    days.add(day);
  }
  const buckets=makeBuckets(p).map(bucket=>({...bucket,...summarizeLogs(state,groups.get(bucket.key)||[])}));
  const summary=summarizeLogs(state,logs);
  const comparison=prior&&previousLogs.length&&logs.length
    ? {...prior,summary:summarizeLogs(state,previousLogs)}:null;
  const life={},moments=[];
  for(const group of reviewCollections){
    life[group.key]=(state[group.key]||[]).filter(row=>{
      const status=row.status==='archived'?row.archivedFrom:row.status;
      if(status!==(group.status||'completed'))return false;
      const day=recordDay(row[group.date]);
      if(!day||day<p.start||day>p.cutoff)return false;
      moments.push({day,id:row.id,title:row.title,group:group.key});
      return true;
    });
  }
  moments.sort((a,b)=>a.day.localeCompare(b.day));
  const notes=state.annualReviews||[];
  const review=notes.find(row=>reviewMatches(row,p))||{};
  const previousPlan=prior&&notes.find(row=>reviewMatches(row,prior))?.nextYear;
  const monthlyNotes=[];
  if(p.period==='year'){
    for(const {key} of buckets){
      if(key>p.cutoff.slice(0,7))break;
      const note=notes.find(row=>row.periodKey==='month:'+key);
      if(typeof note?.wins==='string'&&note.wins.trim())monthlyNotes.push({month:key,text:note.wins});
    }
  }
  return {...p,summary,logs,buckets,comparison,activeDays:days.size,longestRun:longestRun(days),latestEarlierDay,
    budget:reviewBudget(state,p),
    activeMonths:p.period==='year'?groups.size:undefined,payroll:payrollFor(state,p,logs),
    ...life,moments,travel:tripActivity(state,p),milestones:p.future?[]:lifeSummary(state,p),review,monthlyNotes,previousPlan:previousPlan||''};
}

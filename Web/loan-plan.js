import {financeDay} from './recurrence.js?v=20270101.12';

// 全国银行间同业拆借中心 5 年期以上 LPR，表中只保留发生变化的报价日，单位 BP。
export const lprSource='https://www.boc.cn/fimarkets/lilv/fd32/201310/t20131031_2591219.html';
export const lprThrough='2026-11-20';
const quotes=[
  ['2020-04-20',465],['2022-01-20',460],['2022-05-20',445],['2022-08-22',430],
  ['2023-06-20',420],['2024-02-20',395],['2024-07-22',385],['2024-10-21',360],['2025-05-20',350]
];
export const loanPricing={fixed:'固定利率',lpr:'5 年以上 LPR 浮动',firstHome:'存量首套 · 两次调息'};
export const repricingDays={january:'每年 1 月 1 日',anniversary:'每年放款日'};
const cents=x=>Math.round(x*100)/100;
const pad=n=>String(n).padStart(2,'0');
function monthFrom(day,offset){
  const [y,m,d]=day.split('-').map(Number);
  const end=new Date(Date.UTC(y,m+offset,0));
  return end.getUTCFullYear()+'-'+pad(end.getUTCMonth()+1)+'-'+pad(Math.min(d,end.getUTCDate()));
}
const days=(a,b)=>(Date.parse(b)-Date.parse(a))/86400000;
const valid=day=>/^\d{4}-\d\d-\d\d$/.test(day)&&Number.isFinite(Date.parse(day))&&monthFrom(day,0)===day;
const baseAt=day=>quotes.filter(([date])=>date<=day).at(-1)?.[1];
export function loanTerms(input,current,loan,fail){
  const field=key=>String(input[key]??current?.[key]??'').trim();
  const pricing=field('pricing')||'fixed',resetDay=field('resetDay')||'january';
  const firstDue=field('firstDue'),checkpointDate=field('checkpointDate'),balance=field('checkpointBalance');
  const checkpointBalance=balance===''?null:Number(balance);
  if(!Object.hasOwn(loanPricing,pricing)||!Object.hasOwn(repricingDays,resetDay))fail('请选择有效的计息规则');
  if(firstDue&&(!valid(firstDue)||!loan.startDate||firstDue<=loan.startDate||firstDue>monthFrom(loan.startDate,3)))fail('首期还款日应在放款后 3 个月内');
  if(pricing!=='fixed'&&(!loan.startDate||loan.startDate<quotes[0][0]||loan.termMonths<=60||loan.loanType!=='mortgage'))fail('浮动测算适用于 2020 年 4 月 20 日起发放、期限超过 5 年的商业房贷');
  if(pricing==='firstHome'&&loan.startDate>='2022-05-15')fail('该首套调整方案仅适用于 2022 年 5 月 15 日之前的贷款');
  if(Boolean(checkpointDate)!==(checkpointBalance!==null)||checkpointDate&&(!valid(checkpointDate)||checkpointDate<(firstDue||monthFrom(loan.startDate,1))||checkpointDate>financeDay()||!Number.isFinite(checkpointBalance)||checkpointBalance<=0||checkpointBalance>=loan.principal))fail('请同时填写已还款后的核对日期与银行剩余本金，余额应小于本金');
  if(pricing!=='fixed'&&!loan.rate&&!checkpointDate)fail('请填初始年利率，或提供一期银行剩余本金用于反推');
  return {pricing,resetDay,firstDue,checkpointDate,checkpointBalance,location:field('location').slice(0,80)};
}

// Rate resets and policy changes are independent. Changing a spread never refreshes the LPR.
function events(loan,initial,through){
  const {startDate:start,pricing,resetDay}=loan;
  let base=baseAt(start),spread=initial-base;
  const floating=pricing==='firstHome'||pricing==='lpr';
  const rows=[{date:start,rate:initial,base:floating?base:null,spread:floating?spread:0,reason:'放款'}];
  if(!floating)return rows;
  const keys=[];
  for(let y=Number(start.slice(0,4))+1;y<=Number(through.slice(0,4));y++){
    keys.push([resetDay==='anniversary'?monthFrom(start,(y-Number(start.slice(0,4)))*12):y+'-01-01','年度重定价']);
  }
  if(pricing==='firstHome')keys.push(['2023-09-25','首套加点调整',0],['2024-10-25','存量加点调整',-30]);
  for(const [date,reason,cap] of keys.sort(([a],[b])=>a.localeCompare(b))){
    if(date<=start||date>through)continue;
    if(cap===undefined)base=baseAt(date);
    else spread=Math.min(spread,cap);
    if(base+spread!==rows.at(-1).rate)rows.push({date,base,spread,rate:base+spread,reason});
  }
  return rows;
}

function amortize(loan,dates,initial,through,anchor=0){
  const phases=events(loan,initial,through);
  let balance=loan.principal,previous=loan.startDate,index=0,payment,priorRate;
  const rows=[];
  for(const [i,date] of dates.entries()){
    const term=loan.termMonths-i;
    // Accrue [previous, date). An adjustment on the due day affects the following period.
    while(phases[index+1]?.date<=previous)index++;
    let start=previous,weighted=0;
    while(phases[index+1]?.date<date){
      const change=phases[index+1].date;
      weighted+=phases[index].rate*days(start,change);
      start=change;
      index++;
    }
    const phase=phases[index],rate=phase.rate,monthly=rate/120000;
    weighted+=rate*days(start,date);
    const stub=!i&&date!==monthFrom(loan.startDate,1);
    const interest=cents(balance*weighted/(stub?360:days(previous,date)*12)/10000);
    if(rate!==priorRate){
      payment=cents(monthly?balance*monthly/(1-(1+monthly)**(-term)):balance/term);
      priorRate=rate;
    }
    const principal=term===1?balance:Math.min(balance,cents(payment-cents(balance*monthly)));
    balance=cents(balance-principal);
    const row={date,no:i+1,rate,principal,interest,payment:cents(principal+interest),balance,regular:payment};
    if(i+1===anchor&&term>1){
      row.adjustment=cents(balance-loan.checkpointBalance);
      row.balance=balance=loan.checkpointBalance;
      priorRate=undefined;
    }
    if(!phase.row)phase.row=row;
    rows.push(row);
    previous=date;
  }
  return {rows,phases};
}

export function loanPlan(loan,asOf=financeDay()){
  const {principal,startDate,termMonths,checkpointDate,checkpointBalance}=loan;
  const first=loan.firstDue||(valid(startDate)?monthFrom(startDate,1):'');
  const floating=loan.pricing==='firstHome'||loan.pricing==='lpr';
  if(!valid(startDate)||!valid(first)||first<=startDate||!(principal>0)||!Number.isInteger(termMonths)||termMonths<1||termMonths>600||floating&&!baseAt(startDate))return null;
  const dates=Array.from({length:termMonths},(_,i)=>monthFrom(first,i));
  const passed=dates.filter(date=>date<=asOf).length;
  const at=checkpointDate&&checkpointDate<=asOf?dates.filter(date=>date<=checkpointDate).length:0;
  const fitting=!loan.rate;
  let initial=Math.round(loan.rate*100);
  if(fitting){
    if(!floating||!at||at>=termMonths||!(checkpointBalance>0))return null;
    // Solve the historical balance at whole basis points. The manually entered payment
    // is deliberately excluded from the fit, including the choice of initial rate.
    const sample=dates.slice(0,at);
    const diff=bp=>amortize(loan,sample,bp,checkpointDate).rows.at(-1).balance-checkpointBalance;
    let low=loan.pricing==='firstHome'?baseAt(startDate):150,high=1200;
    if(diff(low)>0||diff(high)<0)return null;
    while(high-low>1){
      const mid=Math.floor((low+high)/2);
      if(diff(mid)<0)low=mid;
      else high=mid;
    }
    initial=Math.abs(diff(low))<Math.abs(diff(high))?low:high;
  }
  if(!(initial>0&&initial<=3600))return null;
  const {rows,phases}=amortize(loan,dates.slice(0,passed+1),initial,asOf,at);
  const paid=rows.slice(0,passed),last=paid.at(-1),next=rows[passed];
  const interest=cents(paid.reduce((sum,row)=>sum+row.interest,0));
  const paidPrincipal=cents(principal-(last?.balance??principal));
  const checkpointDiff=at?rows[at-1].adjustment??null:null;
  return {first,last,next,paid,interest,paidPrincipal,total:cents(interest+paidPrincipal),initial,fitting,phases,
    rate:phases.at(-1).rate,checkpointDiff,floating,asOf};
}

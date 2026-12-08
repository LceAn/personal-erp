import {monthlySalaryDraft,monthlySecurityDraft} from './monthly-review.js?v=20261208.12';
// A payday is a comparison point, never an income transaction. Only the
// authenticated template preview and the bound private channel request this data.
import {annualCumulativeTax,incomeMonthSummary,roundMoney,socialContributionTotals} from './model.js?v=20261208.12';

const period=m=>Number(m.slice(0,4))*12+Number(m.slice(5,7))-1;
const monthOf=i=>Math.floor(i/12)+'-'+String(i%12+1).padStart(2,'0');
const known=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const total=field=>field.complete?field.value:null;
const baseKeys=['grossSalary','personalSocial','providentFund','otherDeductions'];
const one=(rows,month)=>{
  const matches=rows.filter(r=>r.month===month);
  return matches.length===1?matches[0]:null;
};
const sameBase=(a,b)=>a&&b&&a.employer===b.employer&&baseKeys.every(k=>known(a[k])&&a[k]===b[k]);

// Roll forward only a stable, single-employer salary. Check earlier withholding
// against this year's model before extending it. Never roll December tax into January.
function project(state,month,benefits){
  const rows=state.payrollStatements||[];
  const latest=rows.filter(r=>r.month<month).map(r=>r.month).sort().at(-1);
  if(!latest||period(month)-period(latest)>12)return null;
  const base=one(rows,latest),previous=one(rows,monthOf(period(latest)-1));
  if(!sameBase(base,previous)||!base.grossSalary)return null;
  const current={...base};
  const fund=benefits.contributions.find(r=>r.id==='providentFund').personal;
  if(benefits.personalSocial.complete)current.personalSocial=benefits.personalSocial.value;
  if(fund.complete)current.providentFund=fund.value;
  if(benefits.personalSocial.count&&!benefits.personalSocial.complete&&benefits.personalSocial.value!==base.personalSocial)return null;
  let taxable=0,priorTax=0;
  const first=period(month.slice(0,4)+'-01');
  for(let i=first;i<=period(month);i++){
    const key=monthOf(i),historical=key<=latest;
    const row=historical?one(rows,key):key===month?current:base;
    if(!row||row.employer!==base.employer||!baseKeys.every(k=>known(row[k])))return null;
    taxable=roundMoney(taxable+row.grossSalary-row.personalSocial-row.providentFund-5000);
    const tax=roundMoney(Math.max(0,annualCumulativeTax(taxable)-priorTax));
    if(historical&&(!known(row.incomeTax)||Math.abs(tax-row.incomeTax)>.011))return null;
    if(key===month){
      const net=roundMoney(row.grossSalary-row.personalSocial-row.providentFund-row.otherDeductions-tax);
      if(net<0)return null;
      return {sourceMonth:latest,gross:row.grossSalary,social:row.personalSocial,fund:row.providentFund,other:row.otherDeductions,tax,net};
    }
    priorTax=roundMoney(priorTax+(historical?row.incomeTax:tax));
  }
}

function cashRecorded(state,summary,reference){
  const linked=new Set(summary.statements.map(s=>s.linkedLogID).filter(Boolean));
  const logs=summary.salaryLogs.filter(row=>{
    if(new Date(row.occurredAt).getTime()>reference.getTime()||row.payrollSnapshot||row.tags?.includes('salary-estimate'))return false;
    if(linked.size)return linked.has(row.id);
    return row.category!=='奖金'&&['payroll','income'].includes(row.kind);
  });
  if(!logs.length)return null;
  const cash=incomeMonthSummary({...state,logs},summary.month).salaryCash;
  return cash>0?cash:null;
}

export function paydayBreakdown(state,month,reference=new Date(),summary=incomeMonthSummary(state,month)){
  const {salary,statements,socialRecords}=summary;
  const plan=socialRecords.length?null:monthlySecurityDraft(state,month);
  const records=plan?[plan]:socialRecords;
  const contributions=socialContributionTotals(records);
  const draft=!summary.payslips.length?monthlySalaryDraft(state,month):null;
  const projected=draft?{sourceMonth:'月度方案',gross:draft.grossSalary,social:draft.personalSocial,fund:draft.providentFund,other:draft.otherDeductions,
    tax:draft.incomeTax,net:draft.netCash,scheduled:true,extraDeduction:state.monthlyReview.extraDeduction,issue:draft.issue}:
    !summary.payslips.length?project(state,month,contributions):null;
  const cash=cashRecorded(state,summary,reference);
  const actual=!!statements.length&&!summary.estimatedNet&&salary.netCash.complete;
  let source='工资单';
  if(draft)source=draft.issue||'月度方案 · 累计预扣';
  else if(projected)source='沿用 '+projected.sourceMonth+' 薪资 · 累计预扣';
  else if(!summary.payslips.length)source='本月工资单待补充';
  else if(!actual)source='本月薪税测算';
  const figures=projected||{
    gross:total(salary.grossSalary),social:total(salary.personalSocial)??total(contributions.personalSocial),
    fund:total(salary.providentFund)??total(contributions.contributions.find(r=>r.id==='providentFund').personal),
    tax:total(salary.incomeTax),other:total(salary.otherDeductions),net:total(salary.netCash)??summary.expectedNet
  };
  const {social,fund,net}=figures;
  const personal=known(social)&&known(fund)?roundMoney(social+fund):null;
  let company=contributions,companyEstimated=records.some(r=>!['confirmed','paid'].includes(r.status));
  if(!records.length&&projected&&!draft){
    const prior=(state.socialSecurity||[]).filter(row=>row.month===projected.sourceMonth);
    const prev=(state.socialSecurity||[]).filter(row=>row.month===monthOf(period(projected.sourceMonth)-1));
    if(prior.length===1&&prev.length===1&&prior[0].employer===prev[0].employer&&prior[0].providentFundEmployer===prev[0].providentFundEmployer){
      // A stable employer fund is useful even when the employer's five insurance contributions are missing.
      company=socialContributionTotals([{providentFundEmployer:prior[0].providentFundEmployer,missingFields:prior[0].missingFields}]);
      companyEstimated=true;
    }
  }
  const companyFund=total(company.contributions.find(r=>r.id==='providentFund').company);
  const taxLabel=figures.tax==null?'个税':projected||!salary.incomeTax.complete||summary.tax.estimated.count?'预计个税':
    summary.tax.paid.count===summary.payslips.length?'已缴个税':summary.tax.withheld.count===summary.payslips.length?'已扣个税':'已扣或已缴个税';
  const difference=cash!=null&&net!=null?roundMoney(cash-net):null;
  return {month,...figures,personal,cash,difference,actual,source,taxLabel,companyFund,companyEstimated,
    companyTotal:total(company.company),fundTotal:known(fund)&&known(companyFund)?roundMoney(fund+companyFund):null,
    equationDifference:summary.payslipDifference,benefitDifference:summary.benefitDifference,
    hasDetails:!!projected||!!summary.payslips.length||!!records.length||cash!=null};
}

export function comparePayday(cash,net){
  const difference=roundMoney(cash-net);
  if(difference===0)return '金额一致';
  return (difference>0?'多到账 ':'少到账 ')+'¥'+Math.abs(difference).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2});
}

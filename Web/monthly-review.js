// A review is derived from the ledger and its effective plan. Pending items never
// contribute to balances. Confirmation writes the record and its receipt together.
import {annualCumulativeTax,roundMoney,applyRecord,applyLog,ValidationError,socialContributionTotals} from './model.js?v=20261208.12';
import {securityPlanDraft,SECURITY_BASES,SOCIAL_CONTRIBUTIONS} from './security-plan.js?v=20261208.12';
import {financeDay,addFinanceDays} from './recurrence.js?v=20261208.12';

const validMonth=m=>/^\d{4}-(0[1-9]|1[0-2])$/.test(m)&&m>='1900-01';
const monthShift=(m,n)=>new Date(Date.UTC(+m.slice(0,4),+m.slice(5)-1+n,1)).toISOString().slice(0,7);
const rowsFor=(rows,m)=>(rows||[]).filter(r=>r.month===m);
const contributionKeys=SOCIAL_CONTRIBUTIONS.flatMap(c=>[c.employee,c.employer]);
const securityKeys=[...SECURITY_BASES,...contributionKeys,'providentFundRate'];
const fixed=['grossSalary','personalSocial','providentFund','otherDeductions'];
const known=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
const fail=message=>{throw new ValidationError(message);};
const conflict=()=>{throw Object.assign(Error('本月记录已变化，请刷新后重新核对'),{statusCode:409});};
export const reviewAccounts=s=>(s.accounts||[]).filter(a=>a.kind==='cash'&&['CNY','人民币',''].includes(a.currency||'')&&!a.archived&&!a.archivedAt&&!a.isArchived&&!['closed','archived','cancelled'].includes(a.status));
const unmissing=(r,k)=>r?.missingFields?.includes(k)?null:r?.[k]??null;
export function suggestedReview(s,month=financeDay().slice(0,7)){
  const recent=(s.payrollStatements||[]).filter(r=>r.month<month).sort((a,b)=>b.month.localeCompare(a.month));
  const r=recent[0],p=recent[1],payday=s.notificationSettings?.attention?.payday;
  const account=row=>{
    const lines=row?.linkedLogID&&s.logs.find(l=>l.id===row.linkedLogID)?.entries?.filter(e=>e.monetaryDelta>0&&reviewAccounts(s).some(a=>a.id===e.accountID));
    return lines?.length===1?lines[0].accountID:'';
  };
  const id=account(r);
  return {enabled:false,day:payday?.day||8,time:payday?.time||'08:30',delayDays:3,
    accountID:id&&id===account(p)?id:'',employer:r?.employer||'',extraDeduction:0,
    ...Object.fromEntries(fixed.map(k=>[k,r?.[k]??(k==='otherDeductions'?0:null)])),...s.monthlyReview,...(payday?{day:payday.day,time:payday.time}:{})};
}
export function saveMonthlyPlan(s,input,now=new Date()){
  const old=s.monthlyReview,month=financeDay(now).slice(0,7);
  if(typeof input.enabled!=='boolean'||!Number.isInteger(input.day)||input.day<1||input.day>31||!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time)||![0,1,3,5,7,14].includes(input.delayDays))fail('请检查发薪日、时间和确认期限');
  const accountID=String(input.accountID||'');
  if(accountID&&!reviewAccounts(s).some(a=>a.id===accountID))fail('请选择可用的人民币入账账户');
  const values={};
  for(const k of [...fixed,'extraDeduction']){
    const raw=input[k],n=raw==null||String(raw).trim()===''?null:Number(raw);
    if(n!==null&&(!known(n)||n>1e9))fail('薪资与扣除项须为有效的非负金额');
    values[k]=n===null?null:roundMoney(n);
  }
  if(values.grossSalary!=null&&(!values.grossSalary||[...fixed,'extraDeduction'].some(k=>values[k]==null)))fail('请完整填写工资和扣款，没有的项目填 0');
  if(values.grossSalary!=null&&values.grossSalary<values.personalSocial+values.providentFund+values.otherDeductions)fail('个人扣款不能超过税前工资');
  const plan={...values,enabled:input.enabled,accountID,employer:String(input.employer||'').trim().slice(0,120),day:input.day,time:input.time,delayDays:input.delayDays,
    startMonth:old?.enabled&&old?.startMonth?old.startMonth:month,history:old?.history||{},revision:(old?.revision||0)+1};
  return {...s,monthlyReview:plan};
}

export function monthlySecurityDraft(s,month){
  const plan=securityPlanDraft(s,month);
  if(plan)return {...plan,source:'缴费设置'};
  const current=s.monthlyReview;
  if(!current?.enabled||month<current.startMonth)return null;
  // Only carry stable fields. In particular, unknown employer payments stay unknown.
  const recent=(s.socialSecurity||[]).filter(r=>r.month<month).sort((a,b)=>b.month.localeCompare(a.month));
  const [a,b]=recent;
  if(!a||!b||monthShift(a.month,-1)!==b.month||(a.city||"")!==(b.city||"")||(a.employer||"")!==(b.employer||"")||
    rowsFor(recent,b.month).length!==1||monthShift(a.month,2)<month)return null;
  const values=Object.fromEntries(securityKeys.map(k=>[k,unmissing(a,k)===unmissing(b,k)?unmissing(a,k):null]));
  if(!contributionKeys.some(k=>known(values[k])))return null;
  return {recordType:'socialSecurity',month,city:a.city,employer:a.employer,...values,status:'draft',source:'前两月相同缴费项'};
}
export function reviewSchedule(s,month){
  const plan=s.monthlyReview;
  const payday=s.notificationSettings?.attention?.payday||plan;
  const date=month+'-'+String(Math.min(payday.day,+addFinanceDays(monthShift(month,1)+'-01',-1).slice(8))).padStart(2,'0');
  const stamp=d=>new Date(d+'T'+payday.time+':00+08:00').toISOString();
  return {date,time:payday.time,opens:stamp(date),deadline:plan.delayDays?stamp(addFinanceDays(date,plan.delayDays)):null};
}
function payrollBase(s,m,plan){
  const stored=rowsFor(s.socialSecurity,m);
  const draft=stored.length?null:monthlySecurityDraft(s,m);
  const totals=socialContributionTotals(stored.length?stored:draft?[draft]:[]);
  const fund=totals.contributions.find(r=>r.id==='providentFund').personal;
  // Explicit payroll deductions may include an extra employee-funded portion.
  return {grossSalary:plan.grossSalary,otherDeductions:plan.otherDeductions,
    personalSocial:totals.personalSocial.complete?totals.personalSocial.value:plan.personalSocial,
    providentFund:fund.complete?fund.value:plan.providentFund};
}
export function monthlySalaryDraft(s,month){
  const plan=s.monthlyReview;
  if(!plan?.enabled||month<plan.startMonth||!plan.grossSalary||!validMonth(month))return null;
  let taxable=0,withheld=0,issue='';
  const year=month.slice(0,4);
  for(let n=1;n<=+month.slice(5);n++){
    const m=year+'-'+String(n).padStart(2,'0'),rows=rowsFor(s.payrollStatements,m);
    const row=rows[0]||payrollBase(s,m,plan);
    if(rows.length>1||rows.length&&(row.employer||'')!==plan.employer||!fixed.every(k=>known(row[k]))||(!rows.length&&m<plan.startMonth))issue='年内薪税资料不完整，请核定个税';
    taxable=roundMoney(taxable+(row.grossSalary||0)-(row.personalSocial||0)-(row.providentFund||0)-5000-(row.reviewExtraDeduction??plan.extraDeduction));
    const tax=roundMoney(Math.max(0,annualCumulativeTax(taxable)-withheld));
    if(m===month){
      const net=roundMoney(row.grossSalary-row.personalSocial-row.providentFund-row.otherDeductions-tax);
      if(net<0)issue='扣款超过工资，请核对';
      return {recordType:'payrollStatement',month,employer:plan.employer,...row,incomeTax:issue?null:tax,netCash:issue?null:net,netStatus:'estimated',taxStatus:'estimated',issue};
    }
    if(rows.length&&!known(row.incomeTax))issue='前期个税缺失，请核定个税';
    withheld=roundMoney(withheld+(row.incomeTax??tax));
  }
}
export function salaryCandidates(s,month){
  return s.logs.filter(l=>['income','payroll','commitmentTrigger'].includes(l.kind)&&financeDay(l.occurredAt).slice(0,7)===month&&
    (l.kind==='payroll'||l.category==='工资'||l.category==='薪资'||l.tags?.includes('salary')||/工资|薪资|代发薪/.test(l.title||'')));
}
export function reviewFor(s,month,kind){
  const plan=s.monthlyReview;
  if(!plan?.enabled||!validMonth(month)||month<plan.startMonth||!['salary','security'].includes(kind))return null;
  const salary=kind==='salary';
  if(plan.history?.[month]?.[kind]||rowsFor(salary?s.payrollStatements:s.socialSecurity,month).length)return null;
  const draft=salary?monthlySalaryDraft(s,month):monthlySecurityDraft(s,month);
  if(!draft)return null;
  const totals=salary?null:socialContributionTotals([draft]);
  if(!salary&&!totals.all.count)return null;
  let issue=draft.issue||'';
  const candidates=salary?salaryCandidates(s,month):[];
  if(salary&&candidates.length)issue='已有工资流水，请关联后确认';
  if(salary&&plan.accountID&&!reviewAccounts(s).some(a=>a.id===plan.accountID))issue='入账账户已不可用';
  const schedule=reviewSchedule(s,month);
  return {kind,month,draft,issue,...schedule,amount:salary?draft.netCash:totals.all.value,partial:!salary&&!totals.all.complete,
    token:JSON.stringify([plan.revision,schedule,draft,candidates.map(l=>l.id)])};
}
export function reviewQueue(s,now=new Date()){
  const plan=s.monthlyReview,month=financeDay(now).slice(0,7),out=[];
  if(!plan?.enabled||!validMonth(plan.startMonth))return out;
  for(let m=plan.startMonth;m<=month;m=monthShift(m,1)){
    if(reviewSchedule(s,m).opens>now.toISOString())continue;
    for(const kind of ['salary','security']){
      const row=reviewFor(s,m,kind);
      if(row)out.push(row);
    }
  }
  return out;
}

export function confirmMonthly(s,{month,kind,token,values},now=new Date(),automatic=false){
  const row=reviewFor(s,month,kind);
  if(!row||token!==row.token)conflict();
  if(row.opens>now.toISOString())fail('尚未到本月发薪时间');
  if(automatic&&(row.issue||!row.deadline||row.deadline>now.toISOString()))return s;
  const plan=s.monthlyReview,recordID='review-'+kind+'-'+month;
  const record={...row.draft,...values,id:recordID,month,recordType:row.draft.recordType};
  const salary=kind==='salary',collection=salary?'payrollStatements':'socialSecurity';
  if(s[collection].some(r=>r.id===recordID))conflict();
  let next=s,managedID='';
  if(salary){
    if([...fixed,'incomeTax','netCash'].some(k=>record[k]==null||String(record[k]).trim()===''||!known(Number(record[k]))))fail('请补齐工资及各项扣款，未扣请填 0');
    const computed=roundMoney(record.grossSalary-record.personalSocial-record.providentFund-record.otherDeductions-record.incomeTax);
    if((automatic||!values)&&Math.abs(computed-Number(record.netCash))>.005)fail('实发与应发减扣款不符，请核对金额或其他扣款');
    if(!automatic&&!values)record.netStatus='recorded';
    if(!record.linkedLogID){
      if(salaryCandidates(s,month).length)fail('已有工资流水，请选择关联已有收入，避免重复入账');
      if(plan.accountID&&Number(record.netCash)>0){
        if(!reviewAccounts(s).some(a=>a.id===plan.accountID))fail('请重新选择工资入账账户');
        managedID='review-income-'+month;
        if(s.logs.some(l=>l.id===managedID))conflict();
        next=applyLog(s,{kind:'income',id:managedID,title:month+' 工资',amount:Number(record.netCash),accountID:plan.accountID,
          occurredAt:row.opens,incomeCategory:'工资',tags:['salary','monthly-review',...(record.netStatus==='estimated'?['salary-estimate']:[])],
          memo:automatic?'到期自动确认 · 按测算金额记账，银行到账待核对':'月度薪税确认入账'});
        record.linkedLogID=managedID;
      }
    }
  }else{
    if(!contributionKeys.some(k=>record[k]!=null&&String(record[k]).trim()!==''))fail('请至少填写一项缴费金额');
    if(record.status!=='paid'){record.status='confirmed';record.paidAt='';}
    if(automatic)record.note='按'+row.draft.source+'自动确认，未核验实缴。';
  }
  next=applyRecord(next,record);
  if(salary)next.payrollStatements=next.payrollStatements.map(r=>r.id===recordID?{...r,reviewExtraDeduction:plan.extraDeduction}:r);
  const receipt={id:recordID,mode:automatic?'auto':'manual',at:now.toISOString(),managedID};
  return {...next,monthlyReview:{...plan,revision:plan.revision+1,history:{...plan.history,[month]:{...plan.history[month],[kind]:receipt}}}};
}

// An edited monthly statement can only correct its own generated entry.
// Imported bank transactions and manually linked income remain independent.
export function saveReviewedRecord(s,input,now=new Date()){
  const plan=s.monthlyReview;
  if(!plan||!['payrollStatement','socialSecurity'].includes(input.recordType))return applyRecord(s,input);
  const salary=input.recordType==='payrollStatement',kind=salary?'salary':'security';
  const pair=Object.entries(plan.history||{}).find(([,r])=>r[kind]?.id===input.id&&input.id);
  if(!pair)return applyRecord(s,input);
  const [month,receipts]=pair,receipt=receipts[kind];
  if(month!==input.month)fail('已确认记录不能跨月移动');
  const next=applyRecord(s,input);
  if(salary){
    const previous=s.payrollStatements.find(r=>r.id===input.id);
    const statement=next.payrollStatements.find(r=>r.id===input.id);
    statement.reviewExtraDeduction=previous.reviewExtraDeduction;
    if(receipt.managedID){
      const original=s.logs.find(l=>l.id===receipt.managedID);
      if(!original?.tags?.includes('monthly-review')||original.kind!=='income'||original.entries.length!==1||original.entries[0].monetaryDelta!==previous.netCash)fail('原工资流水已变化，请先核对账本');
      if(input.linkedLogID!==original.id||!(statement.netCash>0))fail('请保留自动生成的关联流水与有效实发金额');
      next.logs=next.logs.map(l=>l.id!==original.id?l:{...l,entries:[{...l.entries[0],monetaryDelta:statement.netCash}],
        memo:'月度薪税修订',tags:['salary','monthly-review',...(statement.netStatus==='estimated'?['salary-estimate']:[])]});
    }
  }
  return {...next,monthlyReview:{...plan,revision:plan.revision+1,history:{...plan.history,[month]:{...receipts,[kind]:{...receipt,mode:'manual',at:now.toISOString()}}}}};
}
export function autoConfirmMonthly(s,now=new Date()){
  if(!s.monthlyReview?.enabled||!s.monthlyReview.delayDays)return s;
  let next=s;
  for(const item of reviewQueue(s,now)){
    if(item.deadline>now.toISOString())continue;
    const live=reviewFor(next,item.month,item.kind);
    if(live&&!live.issue)next=confirmMonthly(next,live,now,true);
  }
  return next;
}

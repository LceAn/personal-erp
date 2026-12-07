// User-maintained bases and rates. No statutory defaults are inferred.
export const SOCIAL_CONTRIBUTIONS = [
 {id:'pension',label:'养老保险',employee:'pensionEmployee',employer:'pensionEmployer'},
 {id:'medical',label:'医疗保险',employee:'medicalEmployee',employer:'medicalEmployer'},
 {id:'unemployment',label:'失业保险',employee:'unemploymentEmployee',employer:'unemploymentEmployer'},
 {id:'injury',label:'工伤保险',employee:'injuryEmployee',employer:'injuryEmployer'},
 {id:'maternity',label:'生育保险',employee:'maternityEmployee',employer:'maternityEmployer'},
 {id:'providentFund',label:'住房公积金',employee:'providentFundEmployee',employer:'providentFundEmployer'},
];
export const SECURITY_BASES=['employeeBase','employerBase','providentFundEmployeeBase','providentFundEmployerBase'];
const isMonth=value=>/^\d{4}-(0[1-9]|1[0-2])$/.test(String(value))&&value>='1900-01';
const numberOrNull=(raw,max,label,ErrorType)=>{
 if(raw===null||raw===undefined||String(raw).trim()==='')return null;
 const value=Number(raw);if(typeof raw==='boolean'||!Number.isFinite(value)||value<0||value>max)throw new ErrorType(label);
 return value;
};
export function normalizeSecurityPlan(input,ErrorType=Error){
 if(!isMonth(input.effectiveMonth))throw new ErrorType('请选择有效的缴费设置生效月份');
 if(input.rates!==undefined&&(!input.rates||typeof input.rates!=='object'||Array.isArray(input.rates)))throw new ErrorType('缴费比例格式无效');
 const bases=Object.fromEntries(SECURITY_BASES.map(key=>[key,numberOrNull(input[key],1e9,'缴纳基数须为 0 至 10 亿，未知请留空',ErrorType)]));
 const rates=Object.fromEntries(SOCIAL_CONTRIBUTIONS.flatMap(item=>[item.employee,item.employer]).map(key=>[key,numberOrNull(input.rates?.[key],1,'缴纳比例须为 0% 至 100%，未知请留空',ErrorType)]));
 return {effectiveMonth:input.effectiveMonth,city:String(input.city||'').trim().slice(0,100),employer:String(input.employer||'').trim().slice(0,200),...bases,rates};
}
export function securityPlanForMonth(state,month){
 if(!isMonth(month))throw Error('请选择有效月份');
 return (state.socialSecurityPlans||[]).filter(plan=>isMonth(plan.effectiveMonth)&&plan.effectiveMonth<=month).sort((a,b)=>b.effectiveMonth.localeCompare(a.effectiveMonth))[0]||null;
}
export function securityPlanDraft(state,month){
 const plan=securityPlanForMonth(state,month);if(!plan)return null;
 const snapshot=normalizeSecurityPlan(plan),amounts={};
 for(const item of SOCIAL_CONTRIBUTIONS)for(const party of ['employee','employer']){
  const key=item[party],baseKey=item.id==='providentFund'?(party==='employee'?'providentFundEmployeeBase':'providentFundEmployerBase'):(party==='employee'?'employeeBase':'employerBase');
  const base=snapshot[baseKey],rate=snapshot.rates[key];
  // An explicitly zero rate needs no base; an unknown rate never means zero.
  amounts[key]=rate===0?0:base===null||rate===null?null:Math.round((base*rate+Number.EPSILON)*100)/100;
 }
 return {recordType:'socialSecurity',month,city:snapshot.city,employer:snapshot.employer,...Object.fromEntries(SECURITY_BASES.map(key=>[key,snapshot[key]])),...amounts,providentFundRate:snapshot.rates.providentFundEmployee===snapshot.rates.providentFundEmployer?snapshot.rates.providentFundEmployee:null,status:'draft',calculation:{...snapshot,sourcePlanID:String(plan.id||'')}};
}

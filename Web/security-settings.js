import {monthlySecurityDraft} from './monthly-review.js?v=20261208.12';
import {SOCIAL_CONTRIBUTIONS,SECURITY_BASES,securityPlanForMonth,securityPlanDraft} from './security-plan.js?v=20261208.12';
import {socialContributionTotals,formatMoney} from './model.js?v=20261208.12';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const securityPercent=value=>value===null||value===undefined?'未设置':`${Number((Number(value)*100).toFixed(6))}%`;
const amount=value=>value===null||value===undefined?'':value;
const input=(name,value,label,max=1e9,step='.01')=>`<label class="security-number-field"><span class="sr-only">${label}</span><input name="${name}" type="number" min="0" max="${max}" step="${step}" value="${esc(amount(value))}" placeholder="未设置" aria-label="${label}" inputmode="decimal"/><span aria-hidden="true">${max===100?'%':'元'}</span></label>`;
export function securitySettingsFormHTML(plan,month){
 return `<div class="security-settings-context"><strong>${month} 起生效</strong><span>设置用于本月及后续月份的预计缴费。</span></div><div class="security-plan-identity"><label>缴纳单位<input name="employer" maxlength="200" value="${esc(plan?.employer)}" placeholder="单位名称"/></label><label>缴纳城市<input name="city" maxlength="100" value="${esc(plan?.city)}" placeholder="城市名称"/></label></div><fieldset class="security-plan-section"><legend>缴纳基数</legend><div class="security-plan-row is-head"><span>类别</span><span>个人基数</span><span>单位基数</span></div><div class="security-plan-row"><strong>社保</strong>${input('employeeBase',plan?.employeeBase,'社保个人缴纳基数')}${input('employerBase',plan?.employerBase,'社保单位缴纳基数')}</div><div class="security-plan-row"><strong>公积金</strong>${input('providentFundEmployeeBase',plan?.providentFundEmployeeBase,'公积金个人缴纳基数')}${input('providentFundEmployerBase',plan?.providentFundEmployerBase,'公积金单位缴纳基数')}</div><p>社保基数用于五项保险，公积金使用独立基数。</p></fieldset><fieldset class="security-plan-section"><legend>缴纳比例</legend><div class="security-plan-row is-head"><span>项目</span><span>个人比例</span><span>单位比例</span></div>${SOCIAL_CONTRIBUTIONS.map(item=>`<div class="security-plan-row"><strong>${item.label}</strong>${[item.employee,item.employer].map((key,i)=>input('rate-'+key,plan?.rates?.[key]===null||plan?.rates?.[key]===undefined?'':Number((plan.rates[key]*100).toFixed(6)),`${item.label}${i===0?'个人':'单位'}缴纳比例`,100,'any')).join('')}</div>`).join('')}<p>按缴费通知填写，例如 8 表示 8%。未知留空，明确不缴填 0。</p></fieldset><div id="security-settings-preview" class="security-settings-preview" aria-live="polite"></div>`;
}
export function createSecuritySettingsUI({getState,getOwner,isReady,commitRecord,onChange,notify}){
 const dialog=document.querySelector('#security-settings-dialog'),form=document.querySelector('#security-settings-form'),body=document.querySelector('#security-settings-body'),error=document.querySelector('#security-settings-error');
 let owner='',month='',saving=false;
 const read=()=>{
  const value=name=>form.elements.namedItem(name).value;
  return {recordType:'socialSecurityPlan',id:form.dataset.planID||undefined,effectiveMonth:month,employer:value('employer'),city:value('city'),...Object.fromEntries(SECURITY_BASES.map(key=>[key,value(key)])),rates:Object.fromEntries(SOCIAL_CONTRIBUTIONS.flatMap(item=>[item.employee,item.employer]).map(key=>[key,value('rate-'+key)===''?null:Number(value('rate-'+key))/100]))};
 };
 const preview=()=>{
  const target=document.querySelector('#security-settings-preview');if(!target)return;
  try{
   const plan=read(),draft=securityPlanDraft({socialSecurityPlans:[plan]},month),totals=socialContributionTotals([draft]);
   const value=field=>field.value===null?'待设置':formatMoney(field.value);
   target.innerHTML=`<div><span>每月预计合计</span><strong>${value(totals.all)}</strong></div><p>个人 ${value(totals.personal)} <span>＋</span> 单位 ${value(totals.company)}</p><small>${totals.all.complete?'已按各项基数 × 比例计算，逐项保留两位小数。':'尚有基数或比例未设置，目前仅汇总可计算项目。'}</small>`;
   error.textContent='';
  }catch(e){target.innerHTML='<p>请检查基数与比例后查看预计金额。</p>';error.textContent=e.message;}
 };
 dialog.addEventListener('click',event=>{if(event.target.closest('[data-close-security-settings]')&&!saving)dialog.close();});
 dialog.addEventListener('cancel',event=>{if(saving)event.preventDefault();});
 form.addEventListener('input',preview);
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(saving||owner!==getOwner()||!isReady())return;
  saving=true;const button=form.querySelector('[type=submit]');button.disabled=true;error.textContent='';
  try{await commitRecord(read());if(owner===getOwner()){dialog.close();onChange();notify('缴费设置已保存，已录入月份保持原金额');}}
  catch(e){error.textContent=e.message||'保存失败，请重试';}
  finally{saving=false;button.disabled=false;}
 });
 return {
  open(selectedMonth){
   if(!isReady())return notify('账本尚未载入，请先恢复连接','error');
   owner=getOwner();month=selectedMonth;const state=getState(),active=securityPlanForMonth(state,month),exact=(state.socialSecurityPlans||[]).find(row=>row.effectiveMonth===month);
   const records=state.socialSecurity.filter(row=>row.month===month),record=records.length===1?records[0]:monthlySecurityDraft(state,month);
   const seed=active||{employer:record?.employer,city:record?.city,employeeBase:record?.missingFields?.includes('employeeBase')?null:record?.employeeBase,employerBase:record?.missingFields?.includes('employerBase')?null:record?.employerBase};
   form.dataset.planID=exact?.id||'';body.innerHTML=securitySettingsFormHTML(seed,month);error.textContent='';preview();dialog.showModal();form.querySelector('input')?.focus();
  },
  clear(){owner='';dialog.close();body.innerHTML='';}
 };
}

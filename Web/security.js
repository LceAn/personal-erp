import {recordCSV} from './record-tools.js?v=20270101.12';
import {monthlySecurityDraft} from './monthly-review.js?v=20270101.12';
import {socialContributionTotals,formatMoney} from './model.js?v=20270101.12';
import {SOCIAL_CONTRIBUTIONS,securityPlanForMonth} from './security-plan.js?v=20270101.12';
import {securityPercent} from './security-settings.js?v=20270101.12';
import {financeDay} from './recurrence.js?v=20270101.12';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const statusNames={draft:'待确认',confirmed:'已核对',paid:'已缴费'};
export const securityAmount=field=>field.value===null?'—':formatMoney(field.value)+(field.complete?'':' *');
const raw=(row,key)=>row.missingFields?.includes(key)||row[key]===undefined||row[key]===null?'—':formatMoney(Number(row[key]));
const monthLabel=month=>`${month.slice(0,4)} 年 ${Number(month.slice(5))} 月`;
export function securityReport(state,month=financeDay().slice(0,7),reference=new Date()){
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||month<'1900-01')throw Error('请选择有效月份');
 const rows=(state.socialSecurity||[]).filter(r=>/^\d{4}-(0[1-9]|1[0-2])$/.test(r.month)&&r.month>='1900-01');
 const current=financeDay(reference).slice(0,7),cutoff=month<current?month:current,year=month.slice(0,4);
 const selected=rows.filter(r=>r.month===month),yearRows=rows.filter(r=>r.month.startsWith(year)&&r.month<=cutoff),lifetimeRows=rows.filter(r=>r.month<=cutoff);
 const months=[...new Set(rows.map(r=>r.month))].sort().reverse();
 const trend=months.filter(m=>m<=cutoff).slice(0,6).reverse().map(m=>({month:m,...socialContributionTotals(rows.filter(r=>r.month===m))}));
 const lifetimeMonths=[...new Set(lifetimeRows.map(r=>r.month))].sort();
 const plan=securityPlanForMonth(state,month),draft=monthlySecurityDraft(state,month),estimated=!selected.length&&!!draft;
 return {plan,draft,estimated,displayTotals:socialContributionTotals(selected.length?selected:draft?[draft]:[]),month,current,cutoff,year,selected,rows,months,trend,yearRows,lifetimeRows,lifetimeMonths,yearMonths:new Set(yearRows.map(r=>r.month)).size,paidRecords:yearRows.filter(r=>r.status==='paid').length,totals:socialContributionTotals(selected),annual:socialContributionTotals(yearRows),lifetime:socialContributionTotals(lifetimeRows),future:month>current};
}
export function securityCSV(report){
 const names=SOCIAL_CONTRIBUTIONS.flatMap(row=>[row.label+' · 个人',row.label+' · 单位']);
 return recordCSV({
   columns:['月份','单位','城市','状态','缴费日期',...names,'个人合计','单位合计','合计','完整性'],
   rows:[...report.yearRows].sort((a,b)=>a.month.localeCompare(b.month)),
   cell:row=>{
     const t=socialContributionTotals([row]);
     return [row.month,row.employer,row.city,statusNames[row.status]||'待确认',row.paidAt?financeDay(row.paidAt):'',
       ...t.contributions.flatMap(r=>[r.personal.value??'',r.company.value??'']),
       t.personal.value??'',t.company.value??'',t.all.value??'',t.all.complete?'完整':'有缺项'];
   }
 });
}

function annualStrip(report){
 const {year,rows,month,current}=report;
 const cells=Array.from({length:12},(_,index)=>{
   const id=year+'-'+String(index+1).padStart(2,'0');
   const matches=rows.filter(r=>r.month===id);
   const field=socialContributionTotals(matches).all;
   const status=matches.length
     ?id>current?'计划':!field.complete?'待补':matches.some(r=>r.status==='draft')?'待确认':'已记'
     :id>current?'未到':'未录';
   return `<button data-security-month="${id}" data-state="${status}" ${month===id?'aria-current="date"':''}
     title="${id} · ${status}${field.value===null?'':' · '+securityAmount(field)}"><b>${index+1} 月</b><span>${status}</span></button>`;
 }).join('');
 return `<section class="sc-year"><header><h3>${year} 年缴费记录</h3>
   <button class="link-button" data-income-month="${month}">查看当月薪税</button></header>
   <div>${cells}</div></section>`;
}

function metric(id,label,totals,note,estimated=false){
 const field=totals.all;
 const pending=field.value===null;
 const split=!pending?`<div class="sc-part"><span>个人 ${securityAmount(totals.personal)}</span><span>单位 ${securityAmount(totals.company)}</span></div>`:
   `<p>${estimated?'补齐缴纳基数和比例后显示预计值':'录入缴费后显示金额'}</p>`;
 return `<article class="security-core-card" data-security-metric="${id}">
  <div><span>${label}</span><small>${esc(note)}</small></div>
  <strong>${pending?'待录入':securityAmount(field)}</strong>${split}</article>`;
}

export function securityHTML(state,month,reference=new Date()){
 const d=securityReport(state,month,reference),t=d.displayTotals;
 const overview=`<div class="security-core-metrics" aria-label="五险一金缴费核心汇总">
  ${metric('month',d.future?'所选月计划入账':d.month===d.current?'本月应入账':'所选月应入账',t,monthLabel(d.month)+(d.estimated?' · 预计':''),d.estimated)}
  ${metric('year',d.year===d.current.slice(0,4)?'本年累计':'所选年累计',d.annual,d.year+' 年 · 已录入 '+d.yearMonths+' 个月')}
  ${metric('lifetime','历年累计',d.lifetime,'截至 '+monthLabel(d.cutoff)+' · '+d.lifetimeMonths.length+' 个月')}</div>`;
 const table=`<div class="security-contribution-table" role="table" aria-label="五险一金个人与单位缴费"><div class="security-contribution-row is-head" role="row"><span role="columnheader">缴费项目</span><span role="columnheader">个人</span><span role="columnheader">单位</span></div>${t.contributions.map(r=>`<div class="security-contribution-row" role="row"><span role="cell">${r.label}</span><strong role="cell">${securityAmount(r.personal)}</strong><strong role="cell">${securityAmount(r.company)}</strong></div>`).join('')}<div class="security-contribution-row is-total" role="row"><span role="cell">合计</span><strong role="cell">${securityAmount(t.personal)}</strong><strong role="cell">${securityAmount(t.company)}</strong></div></div>`;
 const records=d.selected.map(r=>`<div class="security-record-item"><div><strong>${esc(r.employer||'单位待补')}</strong><p>${esc(r.city||'城市待补')} · ${statusNames[r.status]||'待确认'}${r.paidAt?' · '+esc(financeDay(r.paidAt)):''}${r.providentFundRate===null||r.providentFundRate===undefined?'':' · 公积金参考 '+securityPercent(r.providentFundRate)}</p>${r.note?`<p class="security-file-note">${esc(r.note)}</p>`:''}</div><button class="secondary-button" data-edit-record="${esc(r.id)}" data-record-type="socialSecurity">编辑记录</button></div>`).join('');
 const plan=d.plan,legacy=d.selected.length===1?d.selected[0]:d.draft;
 const base=(key)=>plan?raw(plan,key):legacy?raw(legacy,key):'未设置';
 const settings=plan||legacy?`<aside class="security-settings-panel"><div class="security-panel-heading"><h2>缴费设置</h2><button class="secondary-button" data-security-settings>${plan?'调整设置':'设置基数与比例'}</button></div><p class="security-panel-caption">${plan?`${esc(plan.employer||'单位未填写')} · ${esc(plan.city||'城市未填写')}<br>${plan.effectiveMonth} 起生效，沿用至下次调整`:'设置缴纳基数和比例，自动预估每月应缴。'}</p><div class="security-base-summary"><div><span>社保 · 个人基数</span><strong>${base('employeeBase')}</strong></div><div><span>社保 · 单位基数</span><strong>${base('employerBase')}</strong></div><div><span>公积金 · 个人基数</span><strong>${base('providentFundEmployeeBase')}</strong></div><div><span>公积金 · 单位基数</span><strong>${base('providentFundEmployerBase')}</strong></div></div><div class="security-rate-summary" role="table" aria-label="当前设置的个人与单位缴费比例"><div class="security-rate-row is-head" role="row"><span role="columnheader">缴纳比例</span><span role="columnheader">个人</span><span role="columnheader">单位</span></div>${SOCIAL_CONTRIBUTIONS.map(item=>`<div class="security-rate-row" role="row"><span role="cell">${item.label}</span><span role="cell">${securityPercent(plan?.rates?.[item.employee])}</span><span role="cell">${securityPercent(plan?.rates?.[item.employer])}</span></div>`).join('')}</div>${plan?`<p class="security-plan-note">设置预计合计 <strong>${securityAmount(socialContributionTotals([d.draft]).all)}</strong><br>按基数 × 比例计算，月度记录可按实际通知核对。</p>`:`<p class="security-plan-note">${legacy?'上方基数来自本月记录。':''}未设置比例保持为空，明确不缴的项目请设置为 0%。</p>`}</aside>`:`<aside class="security-settings-panel sc-guide"><h2>缴费设置</h2>
   <p>按社保、公积金分别设置个人和单位的基数与比例，自动测算每月应缴金额。</p>
   <button class="secondary-button" data-security-settings>设置基数与比例</button>
   <p>已有缴费凭证也可以直接录入，保存后按实际金额统计。</p>
   <button class="link-button" data-create-record="socialSecurity">录入 ${Number(d.month.slice(5))} 月缴费</button></aside>`;
 const history=d.months.map(m=>{
  const rows=d.rows.filter(r=>r.month===m),total=socialContributionTotals(rows).all;
  return `<button data-security-month="${m}" class="${m===d.month?'active':''}" ${m===d.month?'aria-current="true"':''}><span>${monthLabel(m)}<small>${rows.length} 份记录${m>d.current?' · 计划':''}${total.value!==null&&!total.complete?' · 待补全':''}</small></span><strong>${securityAmount(total)}</strong><span aria-hidden="true">›</span></button>`;
 }).join('');
 const incomplete=[t,d.annual,d.lifetime].some(data=>data.all.value!==null&&!data.all.complete);
 const empty=!d.selected.length&&!d.draft?`${d.month} 尚无档案，当前月份保持为空，不借用其他月份的金额。`:'';
 const monthlyNote=d.estimated?'按'+d.draft.source+'预计，确认后计入累计。':d.selected.length?`${d.selected.length} 份记录汇总，个人与单位金额分别展示。`:'设置基数与比例可预估应缴金额，也可直接录入月度缴费。';
 const monthlyStatus=`<span class="security-month-status ${d.estimated?'is-estimated':''}">${d.estimated?'待确认':d.selected.length?'已录入':'待录入'}</span>`;
 const content=`${annualStrip(d)}<p class="security-summary-note">个人与单位缴费合计至 ${d.cutoff}${incomplete?' · * 有缺项，仅合计已填金额':''}${d.future?' · 未来计划不计入累计':''}</p><div class="security-workspace"><section class="security-month-panel"><div class="security-panel-heading"><h2>月度缴费明细</h2>${monthlyStatus}</div><p class="security-panel-caption">${monthLabel(d.month)} · ${monthlyNote}</p>${empty?`<p class="security-empty-caption">${empty}</p>`:table}<div class="security-record-list" ${empty?'hidden':''}><h3>本月记录 <small>${d.selected.length} 份</small></h3>${records||`<p class="security-panel-caption">${d.estimated?'已预填当月可计算的缴费项目，未知金额保留为空。':'录入后会保留单位、缴费状态和日期，供后续核对。'}</p>`}</div></section>${settings}</div><details class="security-disclosure"><summary><span>历史记录<small>${d.months.length} 个有记录月份</small></span><span class="security-disclosure-action" aria-hidden="true"><i>⌄</i></span></summary><div class="security-disclosure-body"><div class="security-history">${history||'<p class="muted">录入后可在这里切换和查看历史月份。</p>'}</div></div></details><details class="security-disclosure security-methodology"><summary><span>统计口径与补录说明</span><span class="security-disclosure-action" aria-hidden="true"><i>⌄</i></span></summary><div class="security-disclosure-body"><p class="security-data-note">— 表示未录入。* 表示合计仍有缺项。明确没有缴费的项目请填 0。“入账”采用你确认的五险一金缴费总额口径，包含统筹缴费，不等同于个人账户余额。月度有记录时优先展示记录金额。无记录且已有生效设置时展示预计值。累计仅汇总已保存档案（含待确认记录），未录入月份及设置预计值不计入。${d.lifetimeMonths.length?'历史从 '+d.lifetimeMonths[0]+' 起。':''}设置变更不会改写已保存月份。保存记录不会新增账本收支或修改余额。</p></div></details>`;
 return {overview,content,side:'',report:d};
}

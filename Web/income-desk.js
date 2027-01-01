import {formatCompact,formatMoney,ledgerCurrency} from './model.js?v=20270101.12';
import {recordCSV} from './record-tools.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';
import {workspaceHash} from './workspace.js?v=20270101.12';
import {financeDay} from './recurrence.js?v=20270101.12';

const paymentCount=row=>row.salaryLogs.length+row.otherLogs.length;
const money=value=>value==null?'—':formatCompact(value);
const exact=value=>value==null?'未录入':formatMoney(value);
const hasFacts=row=>row.payslips.length||paymentCount(row)||row.socialRecords.length;
function monthlyState(row,today){
  if(!hasFacts(row))return row.month>today.slice(0,7)?'未开始':'暂无记录';
  if(row.estimatedNet)return '含测算';
  if(row.ledgerDifference!==null&&row.ledgerDifference!==0)return '到账待核';
  if(row.payslipDifference!==null&&row.payslipDifference!==0)return '扣款待核';
  if(row.benefitDifference!==null&&row.benefitDifference!==0)return '缴费待核';
  if(row.salaryLogs.length&&!row.statements.length)return '待补工资单';
  if(row.statements.length&&!row.salary.netCash.complete)return '实发待补';
  if(row.ledgerDifference===0)return '金额一致';
  return '已记录';
}

export function incomeYearCSV(data,today=financeDay()){
  return recordCSV({columns:['月份','核对状态','工资现金入账','其他现金收入','现金收入合计','税前应发','工资实发（含标记测算）','实发口径','个人五险一金','单位五险一金','公积金双方合计','已扣或已缴个税','账本工资减去工资单实发'],
    rows:data.months,cell:r=>[
      r.month,monthlyState(r,today),r.salaryLogs.length?r.salaryCash:'',r.otherLogs.length?r.otherCash:'',paymentCount(r)?r.cashIncome:'',
      r.salary.grossSalary.value,r.salary.netCash.value,r.estimatedNet?'含测算':r.salary.netCash.complete?'已录入':r.salary.netCash.count?'部分记录':'',
      r.personalBenefits,r.employerBenefits,r.fundTotal,r.tax.actual,r.estimatedNet?'':r.ledgerDifference
    ]});
}

// 以已选月为准，只用完整且已登记的实发金额。无明确日期时要求核对，不把补记写到今天。
export function incomePreset(state,month,summary,today=financeDay()){
  const salary=!!summary,current=today.startsWith(month);
  if(!salary)return {date:current?today:''};
  const profile=state.monthlyReview;
  const rule=state.notificationSettings?.attention?.payday||profile;
  const valid=Number.isInteger(+rule?.day)&&+rule.day>=1&&+rule.day<=31;
  const last=new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).getUTCDate();
  const scheduled=valid?month+'-'+String(Math.min(last,+rule.day)).padStart(2,'0'):'';
  const preset={date:scheduled&&scheduled<=today?scheduled:current?today:'',title:month+' 工资到账'};
  if(summary.statements.length&&!summary.estimatedNet&&summary.salary.netCash.complete&&summary.salary.netCash.value>0&&!summary.salaryLogs.length)
    preset.amount=summary.salary.netCash.value;
  if(profile?.accountID&&state.accounts.some(r=>r.id===profile.accountID&&!r.archived&&r.kind==='cash'&&ledgerCurrency(r)==='人民币'))preset.accountID=profile.accountID;
  return preset;
}

export function incomeYearHTML(data,openMonths,today=financeDay()){
  const d=data,year=String(d.year);
  const recorded=d.months.filter(hasFacts);
  const issues=recorded.filter(m=>monthlyState(m,today).includes('待'));
  const tick=uiIcon('chevron');
  const max=Math.max(1,...d.months.map(m=>m.cashIncome));
  const amount=d.incomeMonths?d.cashIncome:null;
  const target=year===today.slice(0,4)?today.slice(0,7):recorded.at(-1)?.month||year+'-01';
  const metric=(name,value,note,icon)=>`<article><h4>${uiIcon(icon)} ${name}</h4><strong title="${exact(value)}">${money(value)}</strong><small>${note}</small></article>`;
  const monthlyRow=(m,i)=>{
    const status=monthlyState(m,today);
    const list=[['工资实发',m.salary.netCash.value],['现金入账',paymentCount(m)?m.cashIncome:null],['个人缴费',m.personalBenefits],
      ['单位缴费',m.employerBenefits],['公积金双方',m.fundTotal],['个税',m.tax.actual]];
    return `<button type="button" class="iy-line" data-income-month="${m.month}" data-empty="${!hasFacts(m)}">
      <b>${i+1} 月</b>${list.map(([field,v])=>`<span title="${field} ${exact(v)}"><small>${field}</small>${money(v)}</span>`).join('')}
      <em class="${status.includes('待')?'needs-check':''}">${status}</em>${tick}</button>`;
  };
  return `<div class="iy-overview">
    <section class="iy-total">
      <h3>账本现金收入 <small>${d.incomeMonths} 个月有入账</small></h3>
      <strong title="${exact(amount)}">${money(amount)}</strong>
      <div><span>工资到账 <b>${money(d.months.some(m=>m.salaryLogs.length)?d.salaryCash:null)}</b></span><span>其他收入 <b>${money(d.months.some(m=>m.otherLogs.length)?d.otherCash:null)}</b></span></div>
      <small>只统计现金账户，公积金等受限资产单列。</small>
    </section>
    <section class="iy-chart"><header><h3>每月现金入账</h3><span>工资 <i></i> 其他 <i></i></span></header>
      <div>${d.months.map((m,index)=>{
        const note=`${m.month} · ${monthlyState(m,today)} · 工资到账 ${exact(m.salaryLogs.length?m.salaryCash:null)} · 其他收入 ${exact(m.otherLogs.length?m.otherCash:null)}`;
        return `<button type="button" data-income-month="${m.month}" aria-label="${note}" title="${note}" class="${m.month===today.slice(0,7)?'is-current':''}">
          <span>${m.cashIncome>0?`<b style="height:${m.cashIncome/max*100}%"><i style="height:${m.otherCash/m.cashIncome*100}%"></i></b>`:'<em></em>'}</span>${index+1}</button>`;
      }).join('')}</div>
    </section></div>
    <section class="iy-stats">
      ${metric(d.estimatedNetMonths?'工资实发 · 含测算':'工资单实发',d.netSalary,`${d.netMonths} 个月已填${d.estimatedNetMonths?' · '+d.estimatedNetMonths+' 个月含测算':''}${d.incompleteNetMonths?' · 有缺项':''}`,'wallet')}
      ${metric('税前应发',d.grossSalary,`来自 ${d.grossMonths} 个月的薪资资料`,'incoming')}
      ${metric('已扣 / 已缴个税',d.actualTax,`已缴 ${money(d.paidTax)} · 已扣 ${money(d.withheldTax)}`,'file')}
      ${metric('个人五险一金',d.personalBenefits,`${d.socialMonths} 个月的缴费档案`,'user')}
      ${metric('单位五险一金',d.employerBenefits,'单位承担，单独列示','bank')}
      ${metric('双边公积金',d.providentFund,'已包含在个人和单位缴费中','home')}
    </section>
    <div class="iy-sources">
      ${issues.length?`<span>待核对 ${issues.length} 个月</span>${issues.map(m=>`<button class="secondary-button" data-income-month="${m.month}">${Number(m.month.slice(5))} 月 · ${monthlyState(m,today)} ${tick}</button>`).join('')}`:
        `<button class="secondary-button" data-income-month="${target}">查看 ${Number(target.slice(5))} 月明细 ${tick}</button>`}
      <a href="${workspaceHash('assets',{tab:'security',month:target})}">社保公积金 ${tick}</a>
    </div>
    <p>${d.taxMonths} 个月有实际个税记录，测算税额不计入累计。${d.hasUnknownBenefits?'部分保障项目缺失，合计仅含已填金额。':''}“—” 表示未录入。</p>
    <details id="income-year-months" ${openMonths?'open':''}><summary>逐月明细 <small>${recorded.length} 个月有记录</small></summary>
      <div class="iy-labels"><b>月份</b><span>工资实发</span><span>现金入账</span><span>个人缴费</span><span>单位缴费</span><span>公积金双方</span><span>个税</span><span>核对状态</span><span></span></div>
      ${d.months.map(monthlyRow).join('')}</details>
    <details id="income-year-contributions"><summary>五险一金分项 <small>${d.socialMonths} 个月</small></summary>
      <div class="contribution-table"><div class="contribution-row is-head"><span>项目</span><span>个人全年累计</span><span>单位全年累计</span></div>
      ${d.contributions.map(row=>`<div class="contribution-row"><span>${row.label}</span><strong title="已填 ${row.personalMonths} 个月">${money(row.personal)}</strong><strong title="已填 ${row.companyMonths} 个月">${money(row.company)}</strong></div>`).join('')}
      <div class="contribution-row is-total"><span>五险一金合计</span><strong>${money(d.personalBenefits)}</strong><strong>${money(d.employerBenefits)}</strong></div></div></details>`;
}

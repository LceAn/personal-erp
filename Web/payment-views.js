import { cardPurchaseInstallment, purchaseRefundStatus, formatDate } from './model.js?v=20261209.8';
import {currentBalance,formatMoney,formatCompact,incomeMonthSummary,rateFor,paymentAccountRemoval} from './model.js?v=20261209.8';
import {paymentType,nativeAmount,bankCardSuffix,isBankCard,paymentAccountLabel,paymentRegion,ACCOUNT_REGIONS} from './record-options.js?v=20261209.8';
import {financeDay,addFinanceDays,recurrenceRecorded,pendingOccurrences,recurrenceLabel,recurringMonthAmount,recurrenceRecord} from './recurrence.js?v=20261209.8';
import {workspaceHash} from './workspace.js?v=20261209.8';
import {uiIcon} from './icons.js?v=20261209.8';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function paymentOverviewHTML(state){
  const groups=[
    ['credit','信用卡','待还金额','cards'],
    ['debit','储蓄卡','银行账户余额','payment-debit'],
    ['virtual','虚拟账户','支付账户余额','payment-virtual']
  ];
  const panels=groups.map(([type,title,amountLabel,view])=>{
    const rows=state.accounts.filter(account=>paymentType(account)===type);
    const total=rows.reduce((sum,account)=>{
      const balance=currentBalance(state,account.id);
      return sum+(type==='credit'?Math.max(0,balance):balance)*rateFor(state,account.currency);
    },0);
    const missing=rows.filter(account=>isBankCard(account)&&!bankCardSuffix(account)).length;
    return `<article class="card payment-group"><div class="payment-group-icon">${uiIcon(type==='virtual'?'wallet':'card')}</div>
      <h2>${title}</h2><small>${amountLabel} · 折合人民币</small><strong>${formatMoney(total)}</strong>
      <footer><span>${rows.length} 个账户${missing?' · '+missing+' 个尾号待补':''}</span><a class="secondary-button" href="#${view}">管理${title} →</a></footer></article>`;
  });
  return `<div class="payment-overview">${panels.join('')}</div>`;
}

export function paymentAccountsHTML(state,type,sort='original'){
  const virtual=type==='virtual';
  const title=virtual?'虚拟账户':'储蓄卡';
  const rows=state.accounts.filter(account=>paymentType(account)===type).map(account=>({
    account,balance:currentBalance(state,account.id),name:paymentAccountLabel(account)
  }));
  if(sort==='name')rows.sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));
  if(sort==='balance')rows.sort((a,b)=>b.balance*rateFor(state,b.account.currency)-a.balance*rateFor(state,a.account.currency));
  const active=rows.filter(({account})=>account.archived!==true);
  const archived=rows.filter(({account})=>account.archived===true);
  const missing=virtual?0:active.filter(({account})=>!bankCardSuffix(account)).length;
  const total=rows.reduce((sum,{account,balance})=>sum+balance*rateFor(state,account.currency),0);
  function rowHTML({account:a,balance,name}){
    const suffix=virtual?'':bankCardSuffix(a);
    const hasDuplicate=rows.some(row=>row.account.id!==a.id&&row.name===name);
    const institution=a.institution||a.bankName||'';
    const details=[institution!==a.name?institution:'',hasDuplicate?'档案 '+a.id.slice(-6):''].filter(Boolean).join(' · ');
    const id=esc(a.id);
    const canDelete=!a.archived&&paymentAccountRemoval(state,a)==='delete';
    return `<article class="payment-account payment-account-row" data-payment-search="${esc([name,institution,a.bankName,suffix].filter(Boolean).join(' '))}">
      <span class="payment-account-icon">${uiIcon(virtual?'wallet':'card')}</span>
      <div class="payment-identity"><h3>${esc(a.name)}</h3>
        <div class="payment-account-meta">${virtual?'':`<span class="payment-tail${suffix?'':' is-missing'}">${suffix?'•••• '+esc(suffix):'尾号待补'}</span>`}
        <span>${ACCOUNT_REGIONS[paymentRegion(a)]}</span>${details?`<span>${esc(details)}</span>`:''}</div></div>
      <div class="payment-row-balance"><small>账本余额</small><strong>${nativeAmount(balance,a.currency)}</strong></div>
      <div class="payment-actions">${virtual?'':`<button type="button" class="link-button" data-card-number="${id}">卡片资料</button>`}<button type="button" class="link-button" data-account-ledger="${id}">流水</button>
        ${a.archived? `<button type="button" class="secondary-button" data-payment-restore="${id}">恢复使用</button>` :
        `<button type="button" class="link-button" data-edit-record="${id}" data-record-type="account">编辑</button>
        <button type="button" class="link-button danger-text" data-payment-remove="${id}">${canDelete?'删除':'归档'}</button>`}</div></article>`;
  }
  return `<div class="card payment-registry">
    <div class="payment-summary"><div><span>总余额 · 折合人民币${archived.length?' · 含已归档':''}</span><strong>${formatMoney(total)}</strong></div>
      <p>${active.length} 个在用账户${missing?' · '+missing+' 个尾号待补':''}</p></div>
    <div class="payment-toolbar">${rows.length?`<label class="payment-filter"><span class="sr-only">查找账户</span><input type="search" data-payment-filter placeholder="${virtual?'查找名称或机构':'查找银行、账户或尾号'}"></label>`:''}
    </div>
    <div class="payment-account-list">${active.map(rowHTML).join('')||`<p class="payment-no-results">还没有在用的${title}。</p>`}</div>
    <p class="payment-no-results" data-payment-empty hidden>没有匹配的账户。</p>
    ${archived.length?`<details class="payment-archive"><summary>已归档 · ${archived.length}</summary>${archived.map(rowHTML).join('')}</details>`:''}
  </div>`;
}
export function cardInstallmentListHTML(state,openLogID=''){
 const plans=state.logs.map(log=>cardPurchaseInstallment(state,log)).filter(Boolean);
 return plans.map(({log,card,terms,total,amounts,schedule})=>{
   const refund=purchaseRefundStatus(state,log), suffix=bankCardSuffix(card);
   const status=refund?.refunded&&!refund.remaining?'已全额退款':refund?.refunded?'有退款 · 按银行账单核对':'随信用卡账单结算';
   const rows=amounts.map((amount,index)=>{
     const date=schedule[index]?.due;
     return `<li><span>第 ${index+1} 期</span>${date?`<time datetime="${financeDay(date)}">${esc(formatDate(date))}</time>`:'<span></span>'}<strong>${formatMoney(amount)}</strong></li>`;
   }).join('');
   return `<details class="card-installment-plan" data-installment-log="${esc(log.id)}" ${openLogID===log.id?'open':''}><summary class="installment-row"><div class="installment-copy"><strong>${esc(log.title)}</strong>
      <small>${esc(card.bankName||card.name)}${suffix?` · 尾号 ${esc(suffix)}`:''} · ${status}</small></div>
      <div class="installment-terms"><strong>${formatMoney(total)}</strong><small>${terms} 期 · 展开</small></div></summary>
      <div class="card-installment-detail"><p class="muted">${schedule.length?'预计本金和还款日，实际出账与手续费以银行账单为准。':'预计本金。补齐账单日和还款日后可估算每期日期。'}</p>
        <ol class="card-installment-schedule">${rows}</ol><button type="button" class="link-button" data-log-id="${esc(log.id)}">查看原流水 ↗</button></div></details>`;
 }).join('');
}

export function recurringView(state,filter='all'){
 const today=financeDay(),month=today.slice(0,7),start=month+'-01';
 const active=state.commitments.filter(r=>r.isActive!==false&&!(r.totalTerms>0&&r.paidTerms>=r.totalTerms));
 const monthly=direction=>active.filter(r=>(r.kind==='income')===direction).reduce((n,r)=>n+recurringMonthAmount(r,month)*rateFor(state,state.accounts.find(a=>a.id===r.cashAccountID)?.currency),0);
 const rows=state.commitments.filter(r=>filter==='all'||filter==='income'&&r.kind==='income'||filter==='expense'&&r.kind!=='income');
 const salary=incomeMonthSummary(state,month);
 const net=salary.salary.netCash.value;
 const wages=filter==='expense'?'':`<article class="recurring-payroll">
   <div><h3>本月工资</h3><p>${month} · 来自收入与薪税</p></div>
   <dl>
     <div><dt>税前应发</dt><dd>${salary.salary.grossSalary.value==null?'待录入':formatCompact(salary.salary.grossSalary.value)}</dd></div>
     <div><dt>${salary.estimatedNet?'税后测算':'工资资料实发'}</dt><dd>${net==null?'待录入':formatCompact(net)}</dd></div>
     <div><dt>账本工资${salary.estimatedNet?' · 待核对':''}</dt><dd>${salary.salaryLogs.length?formatCompact(salary.salaryCash):'暂无记录'}</dd></div>
   </dl>
   <button class="secondary-button" data-income-month="${month}">核对本月薪税</button>
 </article>`;
 const metrics=`<div class="life-metrics"><article><small>本月其他固定收入计划</small><strong class="tone-green">${formatCompact(monthly(true))}</strong><span>按本月每周 / 每月的计划次数</span></article><article><small>本月固定支出计划</small><strong>${formatCompact(monthly(false))}</strong><span>含分期与月供</span></article><article><small>启用的周期档案</small><strong>${active.length}</strong><span>工资资料见下方</span></article></div>`;
 const content=`<div class="life-tabs recurring-tabs">${[['all','全部'],['income','固定收入'],['expense','固定支出与分期']].map(([v,l])=>`<button data-recurring-filter="${v}" class="${filter===v?'active':''}">${l}</button>`).join('')}<button class="secondary-button" data-new-recurring="income">＋ 固定收入</button><button class="secondary-button" data-new-recurring="fixedCost">＋ 固定支出</button></div>${wages}<div class="recurring-list">${rows.map(row=>{const pending=pendingOccurrences(state,row,start,addFinanceDays(today,370)),on=pending[0],done=row.totalTerms>0&&row.paidTerms>=row.totalTerms,actual=recurrenceRecord(state,row,today,{through:today});return `<article class="recurring-row"><div class="recurring-direction ${row.kind==='income'?'is-income':''}">${row.kind==='income'?'↗':'↙'}</div><div class="recurring-main"><div><h3>${esc(row.name)}</h3><span class="status-tag">${row.kind==='income'?'固定收入':row.kind==='debtService'?'分期还款':'固定支出'}</span></div><p>${recurrenceLabel(row)} · ${esc(state.accounts.find(a=>a.id===row.cashAccountID)?.name||'未关联账户')}</p><small>${row.isActive===false?'已暂停':done?'全部期数已完成':on?`${on<today?'待核对':'下次计划'} ${on}`:'暂无待处理日期'}${row.totalTerms>0?' · 已完成 '+row.paidTerms+' / '+row.totalTerms+' 期':''}</small>${on?` <a class="link-button" href="${workspaceHash('calendar',{month:on.slice(0,7),day:on})}">计划日历 ↗</a>`:''}</div><div class="recurring-money"><strong>${nativeAmount(row.amount,state.accounts.find(a=>a.id===row.cashAccountID)?.currency)}</strong><small>每次${row.kind==='income'?'收入':'支出'}</small></div><div class="recurring-actions">${actual?`<button class="secondary-button" data-log-id="${esc(actual.id)}">本期流水</button>`:row.isActive!==false&&!done?`<button class="primary-button" data-recurring-record="${esc(row.id)}" ${recurrenceRecorded(state,row,today)?'disabled':''}>${recurrenceRecorded(state,row,today)?'本期已入账':'记本期'+(row.kind==='income'?'收入':'支出')}</button>`:''}<button class="secondary-button" data-edit-record="${esc(row.id)}" data-record-type="commitment">编辑档案</button></div></article>`;}).join('')||'<p class="muted">还没有周期收支，添加一项固定收入或支出开始。</p>'}</div>`;
 const creditPlans=filter==='income'?'':cardInstallmentListHTML(state);
 const installments=creditPlans?`<article class="card recurring-installments"><div class="panel-heading"><div><h3>信用卡分期</h3><p>本金按账期测算，实付消费记在原流水。</p></div><a class="link-button" href="#cards-billing?section=installments">打开账单分期 →</a></div>${creditPlans}</article>`:'';
 return {metrics,content:content+installments,side:`<h3>周期收支规则</h3><p class="muted">每周项目按周核对，每月项目按月核对。已关联的实际账单会标记本期已入账。</p><button class="side-cta" data-view="calendar">去日历查看计划 →</button>`};
}

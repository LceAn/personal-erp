import {faceHTML,isPrintedFace} from './card-faces.js?v=20261220.6';
import {cardJournalHTML} from './credit-limit.js?v=20261220.6';
import { cardPurchaseInstallment, purchaseRefundStatus, formatDate } from './model.js?v=20261220.6';
import {mealCardSummary,bankProfileOf,creditCardSnapshots,currentBalance,formatMoney,formatCompact,incomeMonthSummary,rateFor,paymentAccountRemoval} from './model.js?v=20261220.6';
import {paymentType,nativeAmount,bankCardSuffix,isBankCard,paymentAccountLabel,paymentRegion,ACCOUNT_REGIONS} from './record-options.js?v=20261220.6';
import {financeDay,addFinanceDays,periodOccurrence,pendingOccurrences,recurrenceLabel,recurringMonthAmount,recurrenceRecord} from './recurrence.js?v=20261220.6';
import {workspaceHash} from './workspace.js?v=20261220.6';
import {uiIcon} from './icons.js?v=20261220.6';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const kinds = {
  credit:['信用卡','当前待还','cards','card'],
  debit:['储蓄卡','账户余额','payment-debit','bank'],
  meal:['饭卡','可用餐费','payment-meal','meal'],
  virtual:['虚拟账户','账户余额','payment-virtual','wallet']
};

function paymentRows(state, type, sort) {
  const rows = state.accounts.filter(account => paymentType(account) === type).map(account => {
    const balance = type==='meal'?mealCardSummary(state,account).available:currentBalance(state, account.id);
    return {account, balance, cny:(type === 'credit' ? Math.max(0,balance) : balance) * rateFor(state, account.currency)};
  });
  if(sort === 'name') rows.sort((a,b) => a.account.name.localeCompare(b.account.name,'zh-CN'));
  if(sort === 'balance') rows.sort((a,b) => b.cny - a.cny);
  return rows;
}

function miniCard(account, themeOf) {
  const theme = themeOf?.(account);
  const bank = bankProfileOf(account);
  const tail = bankCardSuffix(account);
  const style = theme ? `style="--from:${theme.from};--to:${theme.to}"` : '';
  if(!isBankCard(account)) return `<span class="pay-wallet-icon" aria-hidden="true">${uiIcon('wallet')}</span>`;
  return `<span class="pay-mini${isPrintedFace(account) ? ' is-print' : ''}" ${style} aria-hidden="true">${faceHTML(account)}<b>${esc(bank?.abbr || 'CARD')}</b><i></i>
    <span>${tail ? '•••• ' + esc(tail) : '尾号待补'}</span></span>`;
}

function paymentRow({account:a, balance}, {state, overview, writable, themeOf, snapshot, duplicate}) {
  const id = esc(a.id), type = paymentType(a), bank = isBankCard(a), credit = type === 'credit';
  if(type==='meal'){
    const m=mealCardSummary(state,a);
    return '<article class="pay-row payment-account-row" data-kind="meal" data-payment-search="'+esc(a.name+' 饭卡 食堂')+'"><div class="pay-id"><span class="pay-wallet-icon">'+uiIcon('meal')+'</span><div><h3>'+esc(a.name)+'</h3><small>押金 '+formatMoney(m.deposit+m.pending)+(m.pending?' · 待核对':'')+'</small></div></div><div class="pay-balance pay-amount"><small>可用餐费</small><strong>'+formatMoney(balance)+'</strong></div><div class="pay-actions">'+(writable?'<button data-meal-action="charge" data-meal-id="'+id+'">充值</button><button data-meal-action="spend" data-meal-id="'+id+'">记用餐</button>':'')+'<a class="link-button" href="#payment-meal">明细</a></div></article>';
  }
  const tail = bank ? bankCardSuffix(a) : '';
  const institution = a.bankName || a.institution;
  const region = paymentRegion(a);
  const partner = a.pairedCardID && state.accounts.find(item=>item.id===a.pairedCardID);
  const pairInfo = partner ? '套卡 · '+ (partner.cardNetwork||'')+' '+(bankCardSuffix(partner)||partner.name) : '';
  const meta = [institution && !a.name.includes(institution) ? institution : '', bank ? a.cardNetwork : '',
    credit ? (a.parentCardID ? '附属卡' : a.cardTier) : region === 'unknown' ? '' : ACCOUNT_REGIONS[region],
    duplicate ? '档案 ' + a.id.slice(-6) : ''].filter(v => v && v !== '无').join(' · ');
  const keywords = [a.name, institution, a.bankCode, bankProfileOf(a)?.shortName, kinds[type][0], tail, meta].filter(Boolean).join(' ');
  const amount = value => esc(nativeAmount(value, a.currency));
  const due = credit && a.dueDay ? '每月 ' + esc(a.dueDay) + ' 日还款' : '';
  const info = credit ? `<div class="pay-line pay-amount"><small>${snapshot.poolSize>1 ? '同银行额度' : '信用额度'}</small>
    <strong>${snapshot.poolLimit ? amount(snapshot.poolLimit) : '待登记'}</strong>
    ${snapshot.poolLimit ? `<meter min="0" max="1" value="${snapshot.usageRatio}" aria-label="额度使用率"></meter>` : ''}</div>` : '';
  const edit = credit ? `data-edit-card="${id}"` : `data-edit-record="${id}" data-record-type="account"`;
  const management = !writable || overview || credit ? '' : a.archived
    ? `<button type="button" data-payment-restore="${id}">恢复使用</button>`
    : `<button type="button" class="danger-text" data-payment-remove="${id}">${a.canDelete ? '删除' : '归档'}</button>`;
  return `<article class="pay-row payment-account-row" data-kind="${type}" data-payment-search="${esc(keywords)}"
    ${bank && !tail ? 'data-no-tail' : ''} ${credit && !snapshot.poolLimit ? 'data-no-limit' : ''}>
    <div class="pay-id">${bank ? `<button type="button" class="pay-face" data-card-number="${id}" aria-label="查看 ${esc(paymentAccountLabel(a))} 卡片资料">${miniCard(a,themeOf)}</button>` : miniCard(a,themeOf)}<div><h3>${esc(a.name)}</h3>
      ${bank ? '<b class="pay-tail">'+(tail?'•••• '+esc(tail):'尾号待补')+'</b>':''}
      <small>${esc(meta || (bank ? kinds[type][0] : credit ? '信用账户' : '支付余额'))}</small>${pairInfo?'<small class="pair-info">'+esc(pairInfo)+'</small>':''}</div></div>
    ${info}
    <div class="pay-balance pay-amount"><small>${credit ? balance < 0 ? '溢缴款' : '当前待还' : '账本余额'}</small>
      <strong>${amount(credit ? Math.abs(balance) : balance)}</strong>${due ? '<small>' + due + '</small>' : ''}</div>
    <div class="pay-actions">
      ${bank ? `<button type="button" class="pay-key" data-card-number="${id}">${writable ? '完整卡号' : '卡片资料'}</button>` : ''}
      ${credit ? `<button type="button" class="pay-key" data-credit-limit="${id}">${writable ? '调额度' : '调额记录'}</button>` : ''}
      ${bank && writable ? `<button type="button" data-card-face="${id}">换卡面</button>` : ''}
      <button type="button" data-account-ledger="${id}">流水</button>
      ${writable && !a.archived ? `<button type="button" ${edit}>编辑</button>` : ''}${management}
    </div>${credit?cardJournalHTML(state,a,writable):''}</article>`;
}

function searchBox(){
  return `<label class="pay-search">${uiIcon('search')}<input type="search" aria-label="搜索支付账户" data-payment-filter placeholder="搜索名称、银行或尾号" autocomplete="off"></label>`;
}

export function paymentOverviewHTML(state, {writable=true, themeOf, sort='original'}={}) {
  const snapshots = new Map(creditCardSnapshots(state).map(card => [card.id,card]));
  const groups = Object.entries(kinds).map(([type, [title, label, view, icon]]) => {
    const rows = paymentRows(state,type,sort).filter(({account}) => !account.archived);
    if(type==='credit' && sort==='original'){
      const order=new Map();
      for (const row of rows) {
        const key=snapshots.get(row.account.id).poolKey;
        if(!order.has(key))order.set(key,order.size);
      }
      const group=row=>order.get(snapshots.get(row.account.id).poolKey);
      rows.sort((a,b)=>group(a)-group(b));
    }
    const total = rows.reduce((sum,row) => sum + row.cny, 0);
    const panel = `<a href="#${view}" class="pay-summary card" data-kind="${type}">
      <div><span>${uiIcon(icon)}</span><h2>${title}<small class="pay-amount">${label}</small></h2>${uiIcon('chevron')}</div>
      <strong class="pay-amount">${formatMoney(total)}</strong>
      <footer><span class="pay-amount">${label} · 人民币</span><span>${rows.length} 个在用</span></footer></a>`;
    const html = rows.map(row => paymentRow(row,{state,overview:true,writable,themeOf,snapshot:snapshots.get(row.account.id),
      duplicate:rows.some(other => other !== row && paymentAccountLabel(other.account) === paymentAccountLabel(row.account))})).join('');
    return {panel,html,rows,type,title};
  });
  const count = groups.reduce((sum,group) => sum + group.rows.length,0);
  return `<div class="pay-overview">${groups.map(group => group.panel).join('')}</div>
    <section class="card pay-directory">
      <header class="pay-tools"><h2>我的卡包 <span data-payment-count>${count}</span></h2>
        ${groups[0].rows.length ? `<button type="button" class="pay-history" data-credit-limit="">${uiIcon('clock')}调额记录</button>` : ''}
        ${count ? `<div>${searchBox()}<select aria-label="筛选支付方式" data-pay-type><option value="">全部账户</option>
          ${groups.map(g => '<option value="' + g.type + '">' + g.title + '</option>').join('')}
          <option value="no-tail">尾号待补</option><option value="no-limit">额度待补</option></select></div>` : ''}
      </header>
      ${groups.map(group => group.html ? `<section class="pay-section" data-group="${group.type}"><header>${group.title} <span>${group.rows.length}</span></header><div class="pay-collection">${group.html}</div></section>` : '').join('')}
      <p class="payment-no-results" data-payment-empty ${count ? 'hidden' : ''}>${count ? '没有匹配的账户，请更换筛选条件或关键词。' : '添加第一张银行卡或常用的支付账户。'}</p>
      ${writable && !count ? '<footer class="pay-add"><button data-add-payment>＋ 新增支付方式</button></footer>' : ''}
    </section>`;
}

export function paymentAccountsHTML(state, type, sort='original', {writable=true, themeOf}={}) {
  const rows = paymentRows(state,type,sort);
  const active = rows.filter(({account}) => !account.archived);
  const archived = rows.filter(({account}) => account.archived);
  const missing = active.filter(({account}) => isBankCard(account) && !bankCardSuffix(account)).length;
  const total = active.reduce((sum,row) => sum + row.cny,0);
  function renderRow(row){
    const account = {...row.account,canDelete:writable && !row.account.archived && paymentAccountRemoval(state,row.account)==='delete'};
    const duplicate = rows.some(other => other !== row && paymentAccountLabel(other.account) === paymentAccountLabel(row.account));
    return paymentRow({...row, account}, {state,themeOf,writable,duplicate});
  }
  return `<section class="card pay-directory">
    <header class="pay-tools"><div class="pay-amount"><small>在用余额 · 折合人民币</small><strong>${formatMoney(total)}</strong></div>
      <small>${active.length} 个在用账户${missing?' · '+missing+' 个尾号待补':''}</small>${rows.length ? searchBox() : ''}</header>
    <div class="payment-account-list">${active.map(renderRow).join('') || '<p class="payment-no-results">还没有在用的'+kinds[type][0]+'。</p>'}</div>
    <p class="payment-no-results" data-payment-empty hidden>没有匹配的账户。</p>
    ${archived.length ? `<details class="payment-archive"><summary>已归档 · ${archived.length} 个账户 · 余额 ${formatMoney(archived.reduce((sum,row)=>sum+row.cny,0))}</summary>${archived.map(renderRow).join('')}</details>` : ''}
  </section>`;
}

export function filterPaymentRows(view) {
  const text = view.querySelector('[data-payment-filter]')?.value.normalize('NFKC').trim().toLowerCase() || '';
  const query = text.split(/\s+/);
  const type = view.querySelector('[data-pay-type]')?.value;
  let matches = 0;
  view.querySelectorAll('[data-payment-search]').forEach(card => {
    const keywords = card.dataset.paymentSearch.normalize('NFKC').toLowerCase();
    const valid = !type || card.dataset.kind===type || (type==='no-tail' && card.hasAttribute('data-no-tail')) ||
      (type==='no-limit' && card.hasAttribute('data-no-limit'));
    card.hidden = !valid || !query.every(part => keywords.includes(part));
    if(!card.hidden) matches++;
  });
  view.querySelectorAll('.pay-section').forEach(section => {
    const total = section.querySelectorAll('[data-payment-search]:not([hidden])').length;
    section.hidden = !total;
    section.querySelector('header span').textContent = total;
  });
  const count = view.querySelector('[data-payment-count]');
  if(count) count.textContent = matches;
  view.querySelector('[data-payment-empty]').hidden = matches>0 || !(text || type);
  if(text && view.querySelector('.payment-archive [data-payment-search]:not([hidden])')) view.querySelector('.payment-archive').open=true;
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

export function recurringView(state,filter='all',writable=true){
 const today=financeDay(),month=today.slice(0,7);
 const active=state.commitments.filter(r=>r.isActive!==false&&!(r.totalTerms>0&&r.paidTerms>=r.totalTerms));
 const monthly=direction=>active.filter(r=>(r.kind==='income')===direction).reduce((n,r)=>n+recurringMonthAmount(r,month)*rateFor(state,state.accounts.find(a=>a.id===r.cashAccountID)?.currency),0);
 const salary=incomeMonthSummary(state,month);
 const net=salary.salary.netCash.value;
 const wages=['all','income'].includes(filter)?`<article class="recurring-payroll">
   <div class="recurring-payroll-title">${uiIcon('wallet')}<h3>本月工资</h3></div>
   <dl>
     <div><dt>税前应发</dt><dd>${salary.salary.grossSalary.value==null?'待录入':formatCompact(salary.salary.grossSalary.value)}</dd></div>
     <div><dt>${salary.estimatedNet?'预计实发':'工资实发'}</dt><dd>${net==null?'待录入':formatCompact(net)}</dd></div>
     <div><dt>账本已记</dt><dd>${salary.salaryLogs.length?formatCompact(salary.salaryCash):'暂无记录'}</dd></div>
   </dl>
   <button class="link-button" data-income-month="${month}">核对薪税 ↗</button>
 </article>`:'';
 const cards = state.commitments.map(row => {
   const inactive = row.isActive === false;
   const done = row.totalTerms > 0 && row.paidTerms >= row.totalTerms;
   const actual = recurrenceRecord(state,row,today);
   const {due,skipped} = periodOccurrence(row,today);
   const eligible = !inactive && !done && !actual && due;
   const pending = eligible && !skipped;
   const next = pending ? due : pendingOccurrences(state,row,today,addFinanceDays(today,370))[0];
   const cash = state.accounts.find(a=>a.id===row.cashAccountID);
   const income = row.kind === 'income';
   const id = esc(row.id);
   const stateLabel = inactive?'已暂停':done?'已完成':actual?'本期已入账':skipped?'本期已暂缓':
     pending && due <= today ? (due === today?'今天到期':'待核对') : (next?'下次计划':'暂无计划');
   const actions = [];
   if (actual) actions.push(`<button class="secondary-button" data-log-id="${esc(actual.id)}">本期流水</button>`);
   if (writable) {
     if (pending && (!row.startDate || financeDay(row.startDate)<=today) && (!row.endDate || financeDay(row.endDate)>=today))
       actions.push(`<button class="primary-button" data-recurring-record="${id}">记本期${income?'收入':'支出'}</button>`);
     if (eligible) actions.push(`<button class="secondary-button" data-defer-commitment="${id}" data-period-day="${due}" data-resume="${skipped}">${skipped?'恢复本期':'暂缓本期'}</button>`);
     actions.push(`<button class="secondary-button" data-edit-record="${id}" data-record-type="commitment">编辑档案</button>`);
   }
   const calendar = next ? `<a class="link-button" href="${workspaceHash('calendar',{month:next.slice(0,7),day:next})}">${pending?'计划':'下次'} ${next} ↗</a>` : '';
   const html = `<article class="recurring-row">
     <div class="recurring-direction ${income?'is-income':''}">${uiIcon(income?'incoming':'outgoing')}</div>
     <div class="recurring-main">
       <div><h3>${esc(row.name)}</h3><span class="status-tag ${pending && due<=today?'due':''}">${stateLabel}</span></div>
       <p>${recurrenceLabel(row)} · ${cash?`<button class="link-button" data-account-ledger="${esc(cash.id)}">${esc(paymentAccountLabel(cash))}</button>`:'未关联账户'}${row.totalTerms>0?' · 已完成 '+Number(row.paidTerms||0)+' / '+Number(row.totalTerms)+' 期':''}</p>
       <div class="recurring-links">${calendar}<a class="link-button" href="${workspaceHash('logs',{plan:row.id})}">历史流水 ↗</a></div>
     </div>
     <div class="recurring-money"><strong class="${income?'tone-green':''}">${nativeAmount(row.amount,cash?.currency)}</strong><small>${income?'固定收入':row.kind==='debtService'?'分期还款':'固定支出'}</small></div>
     ${actions.length?`<div class="recurring-actions">${actions.join('')}</div>`:''}
   </article>`;
   return {html,income,order:pending && due<=today?0:pending?1:inactive||done?3:2,day:next||'9999'};
 }).sort((a,b)=>a.order-b.order||a.day.localeCompare(b.day));
 const dueCount = cards.filter(card=>card.order===0).length;
 const visible = cards.filter(card=>filter==='all'||(filter==='due'?card.order===0:card.income===(filter==='income')));
 const metrics=`<div class="recurring-metrics">
   <div><small>${uiIcon('incoming')}本月固定收入</small><strong class="tone-green">${formatCompact(monthly(true))}</strong><span>不含工资</span></div>
   <div><small>${uiIcon('outgoing')}本月固定支出</small><strong>${formatCompact(monthly(false))}</strong><span>含分期与月供</span></div>
   <div><small>${uiIcon('repeat')}启用计划</small><strong>${active.length} 项</strong><span>每周或每月</span></div>
 </div>`;
 const tabs = [['all','全部'],['due','待核对 '+dueCount],['income','固定收入'],['expense','支出与分期']];
 const content=`<div class="recurring-tabs" role="group" aria-label="筛选周期收支">${tabs.map(([v,l])=>`<button data-recurring-filter="${v}" aria-pressed="${filter===v}" class="${filter===v?'active':''}">${l}</button>`).join('')}</div>
 ${wages}<div class="recurring-list">${visible.map(card=>card.html).join('')||`<p class="recurring-empty">${filter==='due'?'本期到期计划已全部核对':'当前分类暂无周期收支'}</p>`}</div>`;
 const creditPlans=['due','income'].includes(filter)?'':cardInstallmentListHTML(state);
 const installments=creditPlans?`<article class="card recurring-installments"><div class="panel-heading"><div><h3>信用卡分期</h3><p>本金按账期测算，实付消费记在原流水。</p></div><a class="link-button" href="#cards-billing?section=installments">打开账单分期 →</a></div>${creditPlans}</article>`:'';
 return {metrics,content:content+installments};
}

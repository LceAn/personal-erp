import {localText} from './locale.js?v=20270101.12';
import {faceHTML,isPrintedFace} from './card-faces.js?v=20270101.12';
import {cardJournalHTML} from './credit-limit.js?v=20270101.12';
import { cardPurchaseInstallment, purchaseRefundStatus, formatDate } from './model.js?v=20270101.12';
import {mealCardSummary,bankProfileOf,creditCardSnapshots,currentBalance,formatMoney,formatCompact,paymentAccountRemoval} from './model.js?v=20270101.12';
import {isWalletBalanceAccount,paymentType,nativeAmount,bankCardSuffix,isBankCard,paymentAccountLabel,paymentRegion,ACCOUNT_REGIONS} from './record-options.js?v=20270101.12';
import {financeDay} from './recurrence.js?v=20270101.12';
import {workspaceHash} from './workspace.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';
import {accountDashboard,accountStrip,knownPaymentRate} from './account-activity.js?v=20270101.12';
import {recurringDesk} from './recurring-desk.js?v=20270101.12';
import {starterHTML} from './record-scenes.js?v=20270101.12';
import {cardStackHTML} from './card-stack.js?v=20270101.12';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const kinds = {
  credit:['信用卡','当前待还','cards','card'],
  debit:['储蓄卡','账户余额','payment-debit','bank'],
  meal:['饭卡','可用餐费','payment-meal','meal'],
  virtual:['虚拟账户','账户余额','payment-virtual','wallet'],
  cash:['现金','现金余额','accounts','wallet']
};

function paymentRows(state, type, sort) {
  const rows = state.accounts.filter(account => paymentType(account) === type).map(account => {
    const balance = type==='meal'?mealCardSummary(state,account).available:currentBalance(state, account.id);
    const rate=knownPaymentRate(state,account);
    return {account,balance,cny:rate==null?null:(type==='credit'?Math.max(0,balance):balance)*rate};
  });
  if(sort === 'name') rows.sort((a,b) => a.account.name.localeCompare(b.account.name,'zh-CN'));
  if(sort === 'balance') rows.sort((a,b) => (b.cny??-Infinity)-(a.cny??-Infinity));
  return rows;
}

function miniCard(account, themeOf) {
  const theme = themeOf?.(account);
  const bank = bankProfileOf(account);
  const tail = bankCardSuffix(account);
  const style = theme ? `style="--from:${theme.from};--to:${theme.to}"` : '';
  if(!isBankCard(account)) return `<span class="pay-wallet-icon" aria-hidden="true">${uiIcon('wallet')}</span>`;
  return `<span class="pay-mini${isPrintedFace(account) ? ' is-print' : ''}" ${style} aria-hidden="true">${faceHTML(account)}<b>${esc(bank?.abbr || 'CARD')}</b><i></i>
    <span>${tail ? '•••• ' + esc(tail) : localText('尾号待补','•••• —')}</span></span>`;
}

function paymentRow({account:a, balance}, {state, overview, writable, themeOf, snapshot, duplicate, showBalance=true}) {
  const id = esc(a.id), type = paymentType(a), bank = isBankCard(a), credit = type === 'credit';
  if(type==='meal'){
    const m=mealCardSummary(state,a);
    return `<article class="pay-row payment-account-row" data-kind="meal" data-payment-search="${esc(a.name+' 饭卡 食堂')}">
      <div class="pay-id"><span class="pay-wallet-icon">${uiIcon('meal')}</span><div><h3>${esc(a.name)}</h3>
        ${showBalance?`<small class="pay-amount">押金 ${formatMoney(m.deposit+m.pending)}${m.pending?' · 待核对':''}</small>`:''}</div></div>
      ${showBalance?`<div class="pay-balance pay-amount"><small>可用餐费</small><strong>${formatMoney(balance)}</strong></div>`:''}
      <div class="pay-actions">${writable?`<button data-meal-action="charge" data-meal-id="${id}">充值</button><button data-meal-action="spend" data-meal-id="${id}">记用餐</button>`:''}
        <a class="link-button" href="#payment-meal">明细</a></div></article>`;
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
  const bill=credit&&snapshot.statement;
  const due = credit && bill.configured ? (bill.dueAmount>0?'本期应还 '+amount(bill.dueAmount):'本期无应还') : credit && a.dueDay ? '每月 ' + esc(a.dueDay) + ' 日还款' : '';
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
    ${showBalance?`${info}
    <div class="pay-balance pay-amount"><small>${credit ? balance < 0 ? '溢缴款' : '当前待还' : '账本余额'}</small>
      <strong>${amount(credit ? Math.abs(balance) : balance)}</strong>${due ? '<small>' + due + '</small>' : ''}</div>`:''}
    <div class="pay-actions">
      ${bank ? `<button type="button" class="pay-key" data-card-number="${id}">${writable ? '完整卡号' : '卡片资料'}</button>` : ''}
      ${credit ? `<button type="button" class="pay-key" data-credit-limit="${id}">${writable ? '调额度' : '调额记录'}</button>` : ''}
      ${bank && writable ? `<button type="button" data-card-face="${id}">换卡面</button>` : ''}
      ${writable&&!a.archived?`<button type="button" data-spend-account="${id}">记支出</button>`:''}
      ${credit?`<a class="link-button" href="${esc(workspaceHash('cards-billing',{card:a.id}))}">账单与分期</a>`:''}
      <button type="button" data-account-ledger="${id}">流水</button>
      ${writable && !a.archived ? `<button type="button" ${edit}>编辑</button>` : ''}${management}
    </div>${credit?cardJournalHTML(state,a,writable):''}</article>`;
}

function searchBox(){
  return `<label class="pay-search">${uiIcon('search')}<input type="search" aria-label="搜索支付账户" data-payment-filter placeholder="搜索名称、银行或尾号" autocomplete="off"></label>`;
}

// 卡包里的每张卡：正面、金额和抽出后能做的事。只读账本，不改任何数据。
export function stackCards(state,{writable=true,themeOf,showBalance=true}={}) {
  return ['credit','debit'].flatMap(type=>paymentRows(state,type,'original').filter(({account})=>!account.archived&&isBankCard(account)).map(({account,balance})=>{
    const id=esc(account.id),credit=type==='credit',tail=bankCardSuffix(account),theme=themeOf?.(account);
    return {id:account.id,name:account.name,tail:tail?'•••• '+tail:'尾号待补',from:theme?.from||'#2f5d54',to:theme?.to||'#12332e',face:faceHTML(account),
      label:!showBalance?(credit?'信用卡':'储蓄卡'):credit?(balance<0?'溢缴款':'待还'):'余额',amount:showBalance?nativeAmount(credit?Math.abs(balance):balance,account.currency):'••••',
      actions:[['查看流水',`data-account-ledger="${id}"`],...(credit&&writable&&balance>0?[['去还款',`data-repay-card="${id}"`]]:[]),[writable?'完整卡号':'卡片资料',`data-card-number="${id}"`]]};
  })).slice(0,8);
}
export function paymentOverviewHTML(state, {writable=true, showBalance=true, themeOf, sort='original'}={}) {
  const snapshots = new Map(creditCardSnapshots(state).map(card => [card.id,card]));
  const groups = Object.entries(kinds).filter(([type])=>type!=='cash'||state.accounts.some(a=>!a.archived&&paymentType(a)==='cash')).map(([type, [title, label, view, icon]]) => {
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
    const missing=rows.filter(r=>r.cny==null).length;
    const total=rows.reduce((sum,row)=>sum+(row.cny??0),0);
    const panel = `<a href="#${view}" class="pay-summary card" data-kind="${type}">
      <div><span>${uiIcon(icon)}</span><h2>${title}${showBalance?`<small class="pay-amount">${label}</small>`:''}</h2>${uiIcon('chevron')}</div>
      ${showBalance?`<strong class="pay-amount">${missing&&missing===rows.length?'汇率待补':formatMoney(total)}${missing&&missing<rows.length?`<small> ${missing} 个缺汇率</small>`:''}</strong>
      <footer><span class="pay-amount">${label} · 人民币</span><span>${rows.length} 个在用</span></footer>`:`<strong class="pay-count-only">${rows.length} 个在用</strong>`}</a>`;
    const html = rows.map(row => paymentRow(row,{state,overview:true,showBalance,writable,themeOf,snapshot:snapshots.get(row.account.id),
      duplicate:rows.some(other => other !== row && paymentAccountLabel(other.account) === paymentAccountLabel(row.account))})).join('');
    return {panel,html,rows,type,title};
  });
  const count = groups.reduce((sum,group) => sum + group.rows.length,0);
  return `<div class="pay-overview">${groups.filter(group=>group.type!=='cash').map(group => group.panel).join('')}</div>${cardStackHTML(stackCards(state,{writable,themeOf,showBalance}))}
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

function paymentStart(type) {
  const debit=type==='debit';
  const options=debit?
    [['bank','境内储蓄卡','人民币账户','mainland'],['globe','境外储蓄卡','可选择外币','overseas']]:
    [['wallet','支付宝余额','支付宝','mainland'],['phone','微信零钱','微信支付','mainland'],['globe','其他账户','储值卡、电子钱包','']];
  return starterHTML({
    tone:type,title:debit?'登记第一张储蓄卡':'添加常用的支付余额',
    note:debit?'用卡片尾号区分同一家银行的账户，按月核对入账和付款。':'分别管理余额、转入和付款。绑定的银行卡仍在储蓄卡或信用卡里管理。',
    heading:'选择账户类型',
    options:options.map(([icon,label,hint,region])=>({icon,label,hint,attrs:`data-new-payment="${type}" data-pay-region="${region}"${!debit&&region?` data-pay-name="${label}" data-pay-institution="${hint}"`:''}`})),
  });
}
function recentAccountHTML(account,metrics){
  const rows=metrics.recent;
  if(!rows.length)return '';
  return `<section class="pa-recent">
    <header><h3>最近流水</h3><button type="button" class="link-button" data-account-ledger="${esc(account.id)}">查看全部 ${uiIcon('chevron')}</button></header>
    ${rows.map(({day,log,delta})=>`<button type="button" class="pa-latest" data-log-id="${esc(log.id)}">
      <time>${day}</time><span>${esc(log.title||'未命名事项')}</span><b>${delta>0?'+':''}${esc(nativeAmount(delta,account.currency))}</b>
    </button>`).join('')}
  </section>`;
}
function activityCard({account:a,balance},metrics,options){
  const {themeOf,writable,month,multiple,duplicate,solo}=options;
  const id=esc(a.id),bank=isBankCard(a),tail=bankCardSuffix(a),region=paymentRegion(a);
  const institution=a.bankName||a.institution;
  const meta=[institution&&!a.name.includes(institution)?institution:'',region==='unknown'?'':ACCOUNT_REGIONS[region],
    a.currency||'人民币',duplicate?'档案 '+a.id.slice(-6):''].filter(Boolean).join(' · ');
  const keywords=[a.name,institution,a.bankCode,bankProfileOf(a)?.shortName,kinds[paymentType(a)][0],tail,meta].filter(Boolean).join(' ');
  const amount=n=>esc(nativeAmount(n,a.currency));
  const accessibility=esc(paymentAccountLabel(a));
  const brand=/微信|wechat/iu.test(a.name)?'wechat':/支付宝|alipay/iu.test(a.name)?'ali':'wallet';
  const last=metrics.last;
  const monthLabel=Number(month.slice(5))+' 月';
  return `<article class="pa-card" data-brand="${brand}" data-kind="${paymentType(a)}" data-payment-search="${esc(keywords)}"
    ${bank&&!tail?'data-no-tail':''} ${metrics.count?'data-has-movements':''}>
    <div class="pa-head">
      ${bank?`<button type="button" class="pay-face" data-card-number="${id}" aria-label="查看 ${accessibility} 卡片资料">${miniCard(a,themeOf)}</button>`:
      `<span class="pa-wallet" aria-hidden="true">${uiIcon(brand==='wechat'?'chat':'wallet')}</span>`}
      <div><h3>${esc(a.name)}${bank?` <span class="pay-tail">${tail?'•••• '+tail:'尾号待补'}</span>`:''}</h3><small>${esc(meta)}</small></div>
    </div>
    <div class="pa-balance"><small>账本余额</small><strong class="${balance<0?'tone-red':''}">${amount(balance)}</strong>
      ${metrics.rate==null?'<small>待补汇率</small>':metrics.rate!==1?`<small>约 ${formatMoney(balance*metrics.rate)}</small>`:''}</div>
    <button type="button" class="pa-moves" data-account-ledger="${id}" data-ledger-month="${month}" aria-label="查看${accessibility} ${month} 的 ${metrics.count} 笔流水">
      <span><small>${monthLabel}流入</small><b>${amount(metrics.up)}</b></span>
      <span><small>${monthLabel}流出</small><b>${amount(metrics.down)}</b></span>
      <span class="pa-count">${metrics.count} 笔 ${uiIcon('chevron')}</span>
    </button>
    ${solo&&last?`<p class="pa-quiet">当月净变动 ${metrics.net>0?'+':''}${amount(metrics.net)}</p>`:last?`<button type="button" class="pa-latest"  data-log-id="${esc(last.log.id)}"><time>${last.day.slice(5)}</time><span>${esc(last.log.title||'未命名事项')}</span><b>${last.delta>0?'+':''}${amount(last.delta)}</b></button>`:
      `<p class="pa-quiet">${monthLabel}没有流水</p>`}
    <footer><button type="button" class="link-button" data-account-ledger="${id}">全部流水</button>
      ${writable?`<button type="button" class="link-button" data-spend-account="${id}">记支出</button>
        ${multiple?`<button type="button" class="link-button" data-pay-transfer="${id}">转账</button>`:''}`:''}
      ${bank?`<button type="button" class="link-button" data-card-number="${id}">${writable?'完整卡号':'卡片资料'}</button>`:''}
      ${writable?`<button type="button" class="link-button" data-edit-record="${id}" data-record-type="account">编辑</button>`:''}
    </footer>
    ${writable?`<details class="pa-more">
      <summary aria-label="管理 ${accessibility}"><span aria-hidden="true">•••</span></summary>
      <div>
        ${bank?`<button type="button" data-card-face="${id}">更换卡面</button>`:''}
        <button type="button" data-calibrate-id="${id}">校准余额</button>
        <button type="button" class="danger-text" data-payment-remove="${id}">${a.canDelete?'删除账户':'归档账户'}</button>
      </div></details>`:''}
  </article>`;
}
export function paymentAccountsHTML(state,type,sort='original',{writable=true,themeOf,month}={}){
  const rows=paymentRows(state,type,sort);
  const active=rows.filter(({account})=>!account.archived);
  const archived=rows.filter(({account})=>account.archived);
  const missing=active.filter(({account})=>isBankCard(account)&&!bankCardSuffix(account)).length;
  const data=accountDashboard(state,active,month);
  const archivedTotal=archived.some(r=>r.cny==null)?'':(' · 余额 '+formatMoney(archived.reduce((sum,row)=>sum+row.cny,0)));
  const multiple=state.accounts.filter(a=>!a.archived&&(a.kind==='cash'||isWalletBalanceAccount(a))).length>1;
  function renderRow(row){
    const account={...row.account,canDelete:writable&&!row.account.archived&&paymentAccountRemoval(state,row.account)==='delete'};
    const duplicate=rows.some(other=>other!==row&&paymentAccountLabel(other.account)===paymentAccountLabel(row.account));
    if(account.archived)return paymentRow({...row,account},{state,themeOf,writable,duplicate});
    return activityCard({...row,account},data.metrics.get(account.id),{writable,themeOf,duplicate,multiple,solo:active.length===1,month:data.month});
  }
  return `<section class="pay-directory pa-directory">
    ${active.length?accountStrip(data,active.length,missing):paymentStart(type)}
    ${rows.length?`<header class="pay-tools"><h2>账户清单 <span data-payment-count>${rows.length}</span></h2><div>${searchBox()}
      <select aria-label="筛选账户" data-pay-type><option value="">全部账户</option>
        <option value="used">当月有流水</option><option value="idle">当月无流水</option>
        ${type==='debit'?'<option value="no-tail">尾号待补</option>':''}
        ${archived.length?'<option value="archive">已归档</option>':''}
      </select></div></header>`:''}
    <div class="pa-grid">${active.map(renderRow).join('')}${active.length===1?recentAccountHTML(active[0].account,data.metrics.get(active[0].account.id)):''}</div>
    <p class="payment-no-results" data-payment-empty hidden>没有匹配的账户。<button class="link-button" type="button" data-pay-reset>清除筛选</button></p>
    ${archived.length?`<details class="payment-archive"><summary>已归档 · ${archived.length} 个账户${archivedTotal}</summary>${archived.map(renderRow).join('')}</details>`:''}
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
      (type==='no-limit' && card.hasAttribute('data-no-limit')) ||
      (type==='used' && card.hasAttribute('data-has-movements'))||
      (type==='idle' && !card.hasAttribute('data-has-movements')&&!card.closest('.payment-archive'))||
      (type==='archive' && card.closest('.payment-archive'));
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
  const archive=view.querySelector('.payment-archive');
  if(archive){
    archive.hidden=!archive.querySelector('[data-payment-search]:not([hidden])');
    if((text||type)&&!archive.hidden)archive.open=true;
  }
}
export function cardInstallmentListHTML(state,openLogID='',filterID='',writable=true){
 const now=new Date();
 const plans=state.logs.filter(log=>log.cardInstallmentTerms&&(!filterID||log.entries[0]?.accountID===filterID))
   .map(log=>cardPurchaseInstallment(state,log,now)).filter(Boolean);
 return plans.map(({log,card,terms,total,amounts,schedule,sameCardRefund})=>{
   const refund=purchaseRefundStatus(state,log), suffix=bankCardSuffix(card);
   const currency=n=>esc(nativeAmount(n,card.currency));
   const billed=schedule.filter(row=>row.statement<=now).length;
   const upcoming=schedule.filter(row=>row.statement>now&&row.amount>0);
   const deferred=upcoming.reduce((sum,row)=>sum+row.amount,0);
   const status=!schedule.length?'账期未设置':sameCardRefund>=total?'原卡已全退':upcoming.length?'预计已出账 '+billed+' / '+terms+' 期':'无待出账本金';
   const rows=amounts.map((amount,index)=>{
     const row=schedule[index];
     const reduced=row&&row.amount!==amount;
     const day=row?financeDay(row.due):'';
     return `<li class="${row===upcoming[0]&&row?'next-term':''}"><span>第 ${index+1} 期</span>${day?`<time datetime="${day}">${day} 到期</time>`:'<span>日期待补</span>'}<strong>${reduced?'<s>'+currency(amount)+'</s> ':''}${row?.amount===0?'已冲减':currency(row?.amount??amount)}</strong></li>`;
   }).join('');
   const note=schedule.length?'本金按账期估算，已出账不代表已还款，手续费以银行账单为准。':'补齐账单日与还款日后可估算各期日期。';
   return `<details class="card-installment-plan" data-installment-log="${esc(log.id)}" ${openLogID===log.id?'open':''}>
     <summary class="installment-row"><div class="installment-copy"><strong>${esc(log.title)}</strong>
      <small>${esc(card.bankName||card.name)}${suffix?` · 尾号 ${esc(suffix)}`:''} · ${status}</small>
      ${upcoming.length?`<small>下期 ${financeDay(upcoming[0].due)} · ${currency(upcoming[0].amount)}　待出账 ${currency(deferred)}</small>`:''}</div>
      <div class="installment-terms"><strong>${currency(total)}</strong><small>${terms} 期 · <span class="plan-expand">展开</span><span class="plan-collapse">收起</span></small></div></summary>
      <div class="card-installment-detail"><p class="muted">${note}</p>
      ${refund?.refunded?`<p>已退 ${currency(refund.refunded)}${sameCardRefund?' · 原卡退款先冲减末期未出账本金。':''}${refund.refunded>sameCardRefund?' · 异账户退款不抵扣本卡分期。':''}</p>`:''}
      <ol class="card-installment-schedule">${rows}</ol><div class="plan-actions">
        <button type="button" class="link-button" data-log-id="${esc(log.id)}">查看原流水</button>
        ${writable?`<button type="button" class="link-button" data-edit-plan="${esc(log.id)}">修改分期</button>`:''}
        ${!schedule.length&&writable?`<button type="button" class="link-button" data-edit-card="${esc(card.id)}">设置账期</button>`:''}
        ${!filterID?`<a class="link-button" href="${esc(workspaceHash('cards-billing',{card:card.id}))}">查看本卡账单</a>`:''}
      </div></div></details>`;
 }).join('');
}

export function recurringView(state,filter='all',writable=true,options={}){
 const rendered=recurringDesk(state,{...options,filter},writable);
 const creditPlans=options.query||options.month&&options.month!==financeDay().slice(0,7)||['due','income','inactive'].includes(filter)?'':cardInstallmentListHTML(state,'','',writable);
 const installments=creditPlans?`<article class="card recurring-installments"><div class="panel-heading"><div><h3>信用卡分期</h3><p>本金按账期测算，实付消费记在原流水。</p></div><a class="link-button" href="#cards-billing?section=installments">打开账单分期</a></div>${creditPlans}</article>`:'';
 return {metrics:rendered.metrics,content:rendered.content+installments};
}

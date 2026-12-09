import { digitalSnapshot } from './digital-model.js?v=20261209.8';
import { DIGITAL_BILLING, DIGITAL_KINDS, DIGITAL_STATUS } from './life-model.js?v=20261209.8';
import { formatMoney } from './model.js?v=20261209.8';
import { purchasePanel } from './purchase-views.js?v=20261209.8';
import { uiIcon } from './icons.js?v=20261209.8';
import { esc } from './life.js?v=20261209.8';
import { phoneFee } from './phones.js?v=20261209.8';
import {phonePlanRows,phoneIsUsable,phoneMonthly} from './phone-plans.js?v=20261209.8';

import { workspaceHash } from './workspace.js?v=20261209.8';

const memberStates = {active:'使用中', paused:'已暂停', cancelled:'已取消'};
const kindIcons = {cloud:'cloud',storage:'cloud',game:'game',ebook:'book',credit:'wallet',domain:'shield',course:'book'};
const cycleLabels = {monthly:'月', yearly:'年', once:'次'};
const addMember = '<button type="button" class="dc-action" data-create-record="membership">＋ 新增会员</button>';
const addRight = '<button type="button" class="dc-action" data-life-add="digitalAsset">＋ 新增资产</button>';
const editRight = asset => `<button type="button" class="dc-edit" data-life-edit="digitalAsset" data-life-id="${esc(asset.id)}">授权资料</button>`;
const badge = (label,active) => `<span class="dc-status ${active?'is-active':''}">${esc(label)}</span>`;

function summary(report) {
  const upcoming = report.due.map(r => `<li><time datetime="${esc(r.date)}">${esc(r.date)}</time><span>${esc(r.title)}</span><small>${r.dateLabel}</small></li>`).join('');
  const schedule = upcoming ? `<details class="dc-upcoming"><summary>查看日期安排</summary><ul>${upcoming}</ul></details>` : '<small>近期没有已登记的到期安排</small>';
  return `<section class="dc-summary" aria-label="虚拟资产概况">
    <article class="dc-metric dc-lead"><span>${uiIcon('repeat')}月均订阅预算</span><strong>${formatMoney(report.monthly)}</strong><small>${report.recurringCount} 项周期订阅 · 折合每年 ${formatMoney(report.annual)}</small></article>
    <article class="dc-metric"><span>${uiIcon('wallet')}授权估值与余额</span><strong>${formatMoney(report.valuation + report.balance)}</strong><small>授权 ${formatMoney(report.valuation)} · 预付 ${formatMoney(report.balance)}</small></article>
    <article class="dc-metric"><span>${uiIcon('calendar')}30 天内续费与到期</span><strong>${report.due.length}<em>项</em></strong>${schedule}</article>
  </section>`;
}

function subscriptionList(report, state) {
  const accounts = new Map((state.accounts || []).map(a => [a.id, a.name]));
  const receipts = new Map();
  for(const log of state.logs||[]){
    const ref=log.purchaseAutomation;
    if(ref?.kind!=='membership'||!ref.profileID)continue;
    const latest=receipts.get(ref.profileID);
    if(!latest||Date.parse(log.occurredAt)>Date.parse(latest.occurredAt))receipts.set(ref.profileID,log);
  }
  const planNumbers=new Set(phonePlanRows(state).flatMap(plan=>plan.members.map(row=>String(row.number||'').replace(/\s/g,''))));
  const rows = report.subscriptions.map(s => {
    const {member,asset} = s;
    const status = member ? member.status==='active'&&!s.active?'已到期':memberStates[member.status] : asset.status === 'active' && !s.active ? '已到期' : DIGITAL_STATUS[asset.status];
    const details = [member?.provider || asset?.platform, member?.plan, member?.category || DIGITAL_KINDS[asset?.kind]].filter(Boolean);
    // 只有「会员绑定的号码」和「手机号套餐里的号码」真的重叠才算重复，
    // 单号年付（例如广电那个号）不参与套餐，不该被误标。
    const dup = member?.linkedNumbers?.some((n) => planNumbers.has(String(n).replace(/\s/g, '')));
    const phoneDup = dup ? ' <b class="dc-dup">与手机套餐重复</b>' : '';
    const payment = accounts.get(member?.paymentAccountID);
    const receipt=receipts.get(member?.id);
    const dateLabel = s.date < report.today && s.active && s.dateLabel === '下次续费' ? '待核对续费日' : s.dateLabel;
    const schedule = member ? (member.autoRenew ? '自动续费' : '手动续费') : '授权到期';
    const term=s.purchaseTerm;
    const period=term?(term.unit==='day'?`${term.count} 天`:`${term.count} 个月`)+(term.estimated?'（估）':''):cycleLabels[s.cycle];
    const price = period ? `${formatMoney(s.price || 0)}<small> / ${esc(period)}</small>` : '周期待补';
    return `<li class="dc-sub"><div class="dc-identity"><i aria-hidden="true">${uiIcon(kindIcons[asset?.kind] || 'repeat')}</i><div><b>${esc(s.title)}</b>${badge(status || '待补状态',s.active)}<small>${esc(details.join(' · ') || '会员订阅')}${phoneDup}${member?.linkedNumbers?.length?` · ${esc(member.linkedNumbers.join(' / '))}`:''}</small></div></div>
      <div class="dc-term"><b>${price}</b><small>${schedule}${payment?' · '+esc(payment):''}</small></div>
      <div class="dc-term"><b>${esc(s.date || '日期待补')}</b><small>${s.date ? dateLabel : '续费或到期日'}${member?.purchaseCoverage?.start?` · 自 ${esc(member.purchaseCoverage.start)}`:''}${member && asset?.expiresAt && asset.expiresAt !== s.date ? ' · 授权至 <time>'+esc(asset.expiresAt)+'</time>' : ''}</small></div>
      <div class="dc-actions">${member?`<button type="button" class="dc-edit" data-edit-record="${esc(member.id)}" data-record-type="membership">订阅设置</button>`:''}${asset?editRight(asset):''}${receipt?`<button type="button" class="dc-edit" data-log-id="${esc(receipt.id)}">最近购买流水</button>`:''}${s.date&&member?`<a class="dc-edit" href="${workspaceHash('calendar',{month:s.date.slice(0,7),day:s.date})}">到期日历</a>`:''}</div></li>`;
  });
  return `<section class="dc-section"><header><h3>订阅会员 <small>${rows.length}</small></h3>${addMember}</header>${rows.length ? '<ul class="dc-subs">'+rows.join('')+'</ul>' : '<p class="dc-empty">还没有订阅档案。添加会员后，可以在这里核对每期费用和续费日期。</p>'}</section>`;
}


/** 手机套餐：从手机号档案汇总，保证「虚拟资产」和「手机号」两处口径一致。 */
function phonePlanSection(state) {
  const plans=phonePlanRows(state);
  if(!plans.length)return '';
  const total=plans.filter(plan=>plan.members.some(phoneIsUsable)).reduce((sum,plan)=>sum+phoneMonthly({amount:plan.billingAmount,cycle:plan.billingCycle,currency:plan.billingCurrency}),0);
  const rows=plans.map(plan=>`<li class="dc-sub"><div class="dc-identity"><i aria-hidden="true">${uiIcon('chip')}</i><div><b>${esc(plan.title)}</b><small>${esc(plan.carrier||'运营商待补')} · ${plan.members.length} 个号码</small></div></div><div class="dc-term"><b>${esc(phoneFee(plan)||'费用待补')}</b><small>${esc(plan.nextBillingDate||'')}</small></div><div class="dc-term"><b>${plan.members.filter(row=>row.status==='active').length} / ${plan.members.length} 在用</b></div><div class="dc-actions"><a class="dc-edit" href="#phones">管理号码</a></div></li>`).join('');
  return `<section class="dc-section"><header><h3>手机套餐 <small>${plans.length}</small></h3><a class="dc-action" href="#phones?tab=plans">查看套餐</a></header><ul class="dc-subs">${rows}</ul>${total>0?`<p class="dc-note">人民币套餐月均 ${formatMoney(total)}</p>`:''}</section>`;
}

function rightsList(report) {
  const cards = report.rights.map(asset => {
    const prepaid = asset.billing === 'prepaid';
    const valid = !['expired','transferred'].includes(asset.status) && (!asset.expiresAt || asset.expiresAt >= report.today);
    const status = !valid && ['active','idle'].includes(asset.status) ? '已到期' : DIGITAL_STATUS[asset.status];
    const cost = prepaid ? formatMoney(asset.balance || 0) : Number(asset.marketValue) ? formatMoney(asset.marketValue) : '未估值';
    return `<li class="dc-right"><div class="dc-art">${uiIcon(kindIcons[asset.kind] || 'box')}${badge(status || '待补状态',valid && asset.status==='active')}</div>
      <h4>${esc(asset.title)}</h4><small>${esc([DIGITAL_BILLING[asset.billing],asset.platform || DIGITAL_KINDS[asset.kind]].filter(Boolean).join(' · '))}</small>
      ${asset.expiresAt?`<small>有效期至 ${esc(asset.expiresAt)}</small>`:''}<footer><div><small>${prepaid?'预付余额':'参考估值'}</small><b>${cost}</b></div>${editRight(asset)}</footer></li>`;
  });
  return `<section class="dc-section"><header><h3>授权与余额 <small>${cards.length}</small></h3>${addRight}</header>${cards.length ? '<ul class="dc-rights">'+cards.join('')+'</ul>' : '<p class="dc-empty">买断的软件、获赠授权和预付余额都可以登记在这里。</p>'}</section>`;
}

export function digitalCenterHTML(state, tab='all') {
  const report = digitalSnapshot(state);
  const tabs = [['all','全部档案'],['subscriptions','订阅会员'],['rights','授权与余额'],['purchases','账单实付']];
  const nav = tabs.map(([id,label]) => `<a href="#digital${'?tab='+id}" ${tab===id?'aria-current="page"':''}>${label}</a>`).join('');
  const purchases = tab === 'purchases' ? purchasePanel(state,'digital') || '<section class="dc-section"><header><h3>账单实付</h3></header><p class="dc-empty">目前没有识别到数字购买。可以在收支账本的流水详情中调整「账单联动」归类。</p></section>' : '';
  return `<div class="digital-center">${summary(report)}<nav class="dc-tabs" aria-label="虚拟资产分类">${nav}</nav>
    ${tab==='all'||tab==='subscriptions'?subscriptionList(report,state):''}
    ${tab==='all'||tab==='subscriptions'?phonePlanSection(state):''}
    ${tab==='all'||tab==='rights'?rightsList(report):''}${purchases}</div>`;
}

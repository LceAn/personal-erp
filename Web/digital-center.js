import { softwareReceipts } from './software-receipts.js?v=20261212.1';
import { digitalSnapshot } from './digital-model.js?v=20261212.1';
import { DIGITAL_BILLING, DIGITAL_KINDS, DIGITAL_STATUS } from './life-model.js?v=20261212.1';
import { formatMoney } from './model.js?v=20261212.1';
import { purchasePanel } from './purchase-views.js?v=20261212.1';
import { uiIcon } from './icons.js?v=20261212.1';
import { esc } from './life.js?v=20261212.1';
import { phoneFee } from './phones.js?v=20261212.1';
import { phonePlanRows, phoneIsUsable, phoneMonthly } from './phone-plans.js?v=20261212.1';
import { workspaceHash } from './workspace.js?v=20261212.1';
import { financeDay } from './recurrence.js?v=20261212.1';

const tabs = [
  ['all','资产概览','grid'], ['subscriptions','订阅会员','ticket'],
  ['rights','授权与余额','shield'], ['purchases','账单实付','file'],
];
const memberStates={active:'使用中',paused:'已暂停',cancelled:'已取消'};
const cycles={monthly:'月',yearly:'年',once:'次'};
const calendarURL=day=>workspaceHash('calendar',{month:day.slice(0,7),day});
const daysLeft=(day,today)=>Math.round((Date.parse(day)-Date.parse(today))/86400000);
const joined=parts=>[...new Set(parts.filter(Boolean))].join(' · ');
const tabLink=(tab,text)=>`<a class="dc-more" href="#digital?tab=${tab}">${text}${uiIcon('chevron')}</a>`;
const addMember='<button type="button" class="dc-action" data-create-record="membership">'+uiIcon('plus')+'新增会员</button>';
const addRight='<button type="button" class="dc-action" data-life-add="digitalAsset">'+uiIcon('plus')+'新增资产</button>';
const editRight=asset=>`<button type="button" class="dc-edit" data-life-edit="digitalAsset" data-life-id="${esc(asset.id)}">授权资料${uiIcon('chevron')}</button>`;

function serviceIcon(category){
  if(/网盘|存储|云服务|cloud|storage/i.test(category))return 'cloud';
  if(/视频|电视|哔哩|观影|电影/.test(category))return 'film';
  if(/影音|娱乐|音乐/.test(category))return 'headphones';
  if(/阅读|教育|课程|ebook|course/.test(category))return 'book';
  if(/购物|生活/.test(category))return 'ticket';
  if(/通信|通讯/.test(category))return 'phone';
  if(/游戏|game/.test(category))return 'game';
  if(/余额|credit/.test(category))return 'wallet';
  if(/软件|工具|software/.test(category))return 'chip';
  return 'badge';
}
function mark(category){
  const icon=serviceIcon(category);
  return `<span class="dc-mark dc-mark-${icon}">${uiIcon(icon)}</span>`;
}
function statusBadge(text,active){
  return `<span class="dc-status${active?' is-active':''}">${esc(text||'待补状态')}</span>`;
}
function remaining(day,today){
  const n=daysLeft(day,today);
  return n<0?'已到期':n===0?'今天到期':`剩 ${n} 天`;
}
function passArt(){
  return `<div class="dc-pass-art" aria-hidden="true"><i></i><i></i><i><b></b>${uiIcon('badge')}<em></em></i></div>`;
}
function agenda(report){
  const list=items=>`<ul class="dc-agenda-list">${items.map(r=>`<li><a href="${calendarURL(r.date)}"><time datetime="${esc(r.date)}">${esc(r.date.slice(5).replace('-','/'))}</time><span>${esc(r.title)}<small>${esc(joined([r.dateLabel,r.time]))}</small></span>${uiIcon('chevron')}</a></li>`).join('')}</ul>`;
  const rows=report.schedule;
  return `<section class="dc-agenda"><header><h3>${uiIcon('calendar')}近期安排</h3><small>未来 30 天</small></header>
    ${rows.length?list(rows.slice(0,2)):'<p class="dc-agenda-empty">未来 30 天暂无已登记的续费或到期</p>'}
    ${rows.length>2?`<details><summary>其余 ${rows.length-2} 项安排</summary>${list(rows.slice(2))}</details>`:''}</section>`;
}
function summary(report,tab){
  if(tab==='purchases')return '';
  if(tab==='rights'){
    const metrics=[['授权档案',report.rights.length+' 项','archive'],['预付余额',formatMoney(report.balance),'wallet'],['授权参考估值',formatMoney(report.valuation),'shield']];
    return `<div class="dc-metrics">${metrics.map(([label,value,icon])=>`<div>${uiIcon(icon)}<span>${label}</span><strong>${value}</strong></div>`).join('')}</div>`;
  }
  const future=report.subscriptions.filter(s=>s.active).flatMap(s=>s.terms.filter(t=>t.end>=report.today).map(t=>({...t,title:s.title})));
  future.sort((a,b)=>a.end.localeCompare(b.end)||(a.time||'23:59').localeCompare(b.time||'23:59'));
  const next=future[0];
  return `<div class="dc-overview"><section class="dc-feature">
    <div class="dc-feature-copy"><span class="dc-feature-label">${uiIcon('ticket')}最近权益到期</span>
    <h2>${esc(next?.title||'暂无已知到期日')}</h2>
    ${next?`<p>${esc(next.name)}<i></i>${remaining(next.end,report.today)}</p>
    <a class="dc-feature-date" href="${calendarURL(next.end)}" aria-label="查看 ${esc(next.end)} 到期日历"><time>${esc(next.end+(next.time?' '+next.time:''))}</time>${uiIcon('outgoing')}</a>`:'<p>在会员档案里添加权益有效期</p>'}</div>${passArt()}
    </section><div class="dc-side"><section class="dc-budget"><div><h3>月均订阅预算</h3><small>年预算 ${formatMoney(report.annual)}</small></div><strong>${formatMoney(report.monthly)}</strong></section>${agenda(report)}</div></div>`;
}
function directoryHead(title,count,actions){
  return `<header class="dc-section-head"><h3>${title}<span>${count}</span></h3><div>${actions}</div></header>`;
}
function searchBox(label){
  return `<label class="dc-search">${uiIcon('search')}<input type="search" data-dc-search aria-label="${label}" placeholder="${label}"></label>`;
}
const noMatches='<p class="dc-empty" data-dc-no-match role="status" hidden>没有匹配的档案</p>';
function termRow(term,today){
  const urgency=daysLeft(term.end,today);
  return `<div class="dc-deadline"><span>${esc(term.name)}</span><a href="${calendarURL(term.end)}" title="打开到期日历"><time datetime="${esc(term.end+(term.time?'T'+term.time+':00+08:00':''))}">${esc(term.end+(term.time?' '+term.time:''))}</time></a><small class="${urgency>=0&&urgency<=30?'dc-soon':''}">${remaining(term.end,today)}</small></div>`;
}
function subscriptionList(report,state,preview){
  const accounts=new Map((state.accounts||[]).map(a=>[a.id,a.name]));
  const receipts=new Map();
  for(const log of state.logs||[]){
    const ref=log.purchaseAutomation;
    if(ref?.kind!=='membership'||!ref.profileID)continue;
    const last=receipts.get(ref.profileID);
    if(!last||Date.parse(log.occurredAt)>Date.parse(last.occurredAt))receipts.set(ref.profileID,log);
  }
  const numbers=new Set(phonePlanRows(state).flatMap(p=>p.members.map(row=>String(row.number||'').replace(/\s/g,''))));
  const first=s=>s.terms.find(t=>t.end>=report.today)?.end||'9999';
  const ordered=report.subscriptions.slice().sort((a,b)=>Number(b.active)-Number(a.active)||first(a).localeCompare(first(b))||a.title.localeCompare(b.title,'zh-CN'));
  const cards=(preview?ordered.slice(0,3):ordered).map(s=>{
    const {member,asset}=s;
    const status=member?memberStates[member.status]:DIGITAL_STATUS[asset.status];
    const staleTerm=s.active&&s.terms.length>0&&s.terms.every(t=>t.end<report.today);
    const label=staleTerm?'期限待核对':(member||asset).status==='active'&&!s.active?'已到期':status;
    const category=member?.category||DIGITAL_KINDS[asset?.kind]||'会员';
    const source=member?.provider||asset?.platform;
    const subline=joined([category,member?.level,source&&!s.title.includes(source)&&source]);
    const renewal=member?.autoRenew?'自动续费':member&&!member.renewUnknown?'手动续费':'续费方式待确认';
    const billing=member?.nextBillingDate?s.date:'';
    const term=s.purchaseTerm;
    const period=term?(term.unit==='day'?`${term.count} 天`:`${term.count} 个月`)+(term.estimated?'（估）':''):cycles[s.cycle];
    const price=Number(s.price)>0&&period?formatMoney(s.price)+' / '+period:'';
    const account=accounts.get(member?.paymentAccountID);
    const receipt=receipts.get(member?.id);
    const duplicate=member?.linkedNumbers?.some(n=>numbers.has(String(n).replace(/\s/g,'')));
    const details=joined([member?.memberAccount&&'账号 '+member.memberAccount,...(member?.benefits||[]),duplicate&&'与手机套餐重复']);
    const keywords=joined([s.title,source,member?.plan,subline,details,renewal,...s.terms.map(t=>t.name)]);
    return `<li class="dc-pass dc-tile" data-dc-key="${esc(keywords)}">
      <header class="dc-card-head">${mark(joined([category,s.title,source]))}<div><h4>${esc(s.title)}</h4><small>${esc(subline)}</small></div>${statusBadge(label,s.active&&!staleTerm)}</header>
      ${details?`<p class="dc-meta">${esc(details)}</p>`:''}
      <div class="dc-expiries"><small class="dc-caption">权益到期</small>${s.terms.length?s.terms.map(t=>termRow(t,report.today)).join(''):'<p class="dc-missing">尚未填写到期日</p>'}</div>
      <div class="dc-renewal"><span>${uiIcon('repeat')}${renewal}</span><b>${esc(price)}</b>
        ${billing?`<small>下次扣费 <a href="${calendarURL(billing)}">${esc(billing)}</a></small>`:member?.autoRenew?'<small>扣费日待确认</small>':''}
        ${account?`<small>扣费账户 ${esc(account)}</small>`:''}
        ${member?.acquisitionPrice!=null?`<small>购入实付 <b>${formatMoney(member.acquisitionPrice)}</b></small>`:''}</div>
      <footer>${receipt?`<button type="button" class="dc-edit" data-log-id="${esc(receipt.id)}">购买流水</button>`:''}${asset?editRight(asset):''}${member?`<button type="button" class="dc-edit" data-edit-record="${esc(member.id)}" data-record-type="membership">订阅设置${uiIcon('chevron')}</button>`:''}</footer></li>`;
  });
  const actions=preview&&ordered.length?tabLink('subscriptions','查看全部'):addMember;
  return `<section class="dc-section">${directoryHead('订阅会员',ordered.length,actions)}
    ${!preview&&cards.length?searchBox('搜索会员、账号或等级'):''}
    ${cards.length?`<ul class="dc-grid">${cards.join('')}</ul>${noMatches}`:'<p class="dc-empty">还没有会员档案</p>'}</section>`;
}
function phonePlanSection(state){
  const plans=phonePlanRows(state);
  if(!plans.length)return '';
  const total=plans.filter(p=>p.members.some(phoneIsUsable)).reduce((sum,p)=>sum+phoneMonthly({amount:p.billingAmount,cycle:p.billingCycle,currency:p.billingCurrency}),0);
  return `<details class="dc-disclosure"><summary>${uiIcon('phone')}手机套餐 <small>${plans.length} 项</small>${uiIcon('expand')}</summary><ul>${plans.map(p=>`<li><span>${esc(p.title)}<small>${esc(joined([p.carrier,p.members.length+' 个号码',p.members.filter(r=>r.status==='active').length+' 个在用']))}</small></span><b>${esc(phoneFee(p)||'费用待补')}<small>${esc(p.nextBillingDate||'')}</small></b></li>`).join('')}</ul><footer>${total>0?'人民币套餐月均 '+formatMoney(total):''}<a class="dc-more" href="#phones?tab=plans">管理套餐${uiIcon('chevron')}</a></footer></details>`;
}
function rightsList(report,state,preview){
  const logs=new Map((state.logs||[]).map(row=>[row.id,row]));
  const cards=(preview?report.rights.slice(0,3):report.rights).map(asset=>{
    const prepaid=asset.billing==='prepaid',purchase=Number(asset.price)>0;
    const valid=!['expired','transferred'].includes(asset.status)&&(!asset.expiresAt||asset.expiresAt>=report.today);
    const status=!valid&&['active','idle'].includes(asset.status)?'已到期':asset.billing==='unknown'&&!asset.expiresAt?'期限待核对':DIGITAL_STATUS[asset.status];
    const label=prepaid?'预付余额':purchase?'购入实付':'参考估值';
    const cost=prepaid?formatMoney(asset.balance||0):purchase?formatMoney(asset.price):Number(asset.marketValue)?formatMoney(asset.marketValue):'未估值';
    const sources=(asset.sourceLogIDs||[]).map(id=>logs.get(id)).filter(Boolean);
    const category=DIGITAL_KINDS[asset.kind]||'授权';
    const keywords=joined([asset.title,asset.platform,asset.account,category,DIGITAL_BILLING[asset.billing]]);
    return `<li class="dc-right dc-tile" data-dc-key="${esc(keywords)}"><header class="dc-card-head">${mark(category)}<div><h4>${esc(asset.title)}</h4><small>${esc(joined([asset.platform,category]))}</small></div>${statusBadge(status,valid&&asset.status==='active'&&asset.billing!=='unknown')}</header>
    <p class="dc-license">${uiIcon('shield')}${esc(DIGITAL_BILLING[asset.billing]||'授权方式待补')}${asset.expiresAt?' · '+esc(asset.expiresAt):''}</p>
    <div class="dc-right-value"><small>${label}</small><strong>${cost}</strong>${purchase&&!prepaid&&Number(asset.marketValue)>0?`<small>参考估值 ${formatMoney(asset.marketValue)}</small>`:''}</div>
    <footer>${sources.length?`<details class="dc-sources"><summary>${sources.length} 笔购买流水</summary>${sources.map(l=>`<button type="button" class="dc-edit" data-log-id="${esc(l.id)}">${esc(financeDay(l.occurredAt))} ${uiIcon('chevron')}</button>`).join('')}</details>`:''}${editRight(asset)}</footer></li>`;
  });
  return `<section class="dc-section">${directoryHead('授权与余额',report.rights.length,preview&&cards.length?tabLink('rights','查看全部'):addRight)}
    ${!preview&&cards.length?searchBox('搜索软件、平台或授权类型'):''}
    ${cards.length?`<ul class="dc-grid">${cards.join('')}</ul>${noMatches}`:'<p class="dc-empty">还没有软件授权或储值余额</p>'}</section>`;
}
function softwareHistory(state){
  const {groups,unresolved}=softwareReceipts(state);
  if(!groups.length&&!unresolved.length)return '';
  const links=rows=>rows.map(r=>`<button class="dc-receipt-line" type="button" data-log-id="${esc(r.id)}"><time>${esc(r.day)}</time><span>${esc(r.title)}</span><b>${formatMoney(r.net)}</b></button>`).join('');
  return `<section class="dc-section">${directoryHead('从账单识别的软件',groups.length,'')}
    <div class="dc-evidence-list">${groups.map(g=>`<details class="dc-evidence"><summary>${uiIcon('chip')}<strong>${esc(g.name)}</strong><small>${g.receipts.length} 笔</small><b>${formatMoney(g.net)}</b>${uiIcon('expand')}</summary>${links(g.receipts)}</details>`).join('')}
    ${unresolved.length?`<details class="dc-evidence"><summary>${uiIcon('info')}<strong>品名或分摊待核对</strong><small>${unresolved.length} 笔</small>${uiIcon('expand')}</summary>${links(unresolved)}</details>`:''}</div></section>`;
}
export function digitalCenterHTML(state,tab='all'){
  const report=digitalSnapshot(state),preview=tab==='all';
  const nav=tabs.map(([id,label,icon])=>`<a href="#digital?tab=${id}" ${tab===id?'aria-current="page"':''}>${uiIcon(icon)}${label}</a>`).join('');
  const purchases=tab==='purchases'?purchasePanel(state,'digital')||'<p class="dc-empty">还没有关联的数字购买流水</p>':'';
  return `<div class="digital-center"><nav class="dc-tabs" aria-label="虚拟资产分类">${nav}</nav>${summary(report,tab)}
    ${preview||tab==='subscriptions'?subscriptionList(report,state,preview):''}
    ${preview||tab==='rights'?rightsList(report,state,preview):''}
    ${preview||tab==='subscriptions'?phonePlanSection(state):''}
    ${purchases}${tab==='rights'||tab==='purchases'?softwareHistory(state):''}</div>`;
}
export function filterDigitalCards(root,value){
  const query=value.trim().normalize('NFKC').toLocaleLowerCase();
  let visible=0;
  for(const card of root.querySelectorAll('[data-dc-key]')){
    card.hidden=!card.dataset.dcKey.normalize('NFKC').toLocaleLowerCase().includes(query);
    if(!card.hidden)visible++;
  }
  const empty=root.querySelector('[data-dc-no-match]');
  if(empty)empty.hidden=visible>0||!query;
}

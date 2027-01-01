import {renewalButton} from './renewal-check.js?v=20270101.12';
import {paymentAccountLabel} from './record-options.js?v=20270101.12';
import {localText as say} from './locale.js?v=20270101.12';
import { aiSpending } from './ai-spending.js?v=20270101.12';
import { softwareReceipts } from './software-receipts.js?v=20270101.12';
import { digitalSnapshot } from './digital-model.js?v=20270101.12';
import { DIGITAL_BILLING, DIGITAL_KINDS, DIGITAL_STATUS } from './life-model.js?v=20270101.12';
import { formatMoney } from './model.js?v=20270101.12';
import { receiptCenterHTML } from './digital-receipts.js?v=20270101.12';
import { uiIcon } from './icons.js?v=20270101.12';
import { esc } from './life.js?v=20270101.12';
import { nudgeHTML } from './record-scenes.js?v=20270101.12';
import { nativeAmount } from './record-options.js?v=20270101.12';
import { phoneSnapshot, phonesHTML } from './phones.js?v=20270101.12';
import {billingSources,isPhoneBill} from './billing-sources.js?v=20270101.12';
import { workspaceHash } from './workspace.js?v=20270101.12';
import { financeDay } from './recurrence.js?v=20270101.12';

const tabs = [
  ['all','资产概览','grid'], ['subscriptions','订阅会员','ticket'],
  ['phones','手机号','phone'], ['rights','授权与余额','shield'], ['purchases','账单实付','file'],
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
function passArt(next,report){
  const tag=next?'a':'div';
  const attrs=next?`href="${calendarURL(next.end)}" aria-label="查看 ${esc(next.title)} ${esc(next.end)} 的到期日历"`:'';
  return `<div class="dc-wallet" data-depth><${tag} class="dc-fan" ${attrs}>
    <i aria-hidden="true"></i><i aria-hidden="true"></i>
    <div class="dc-laminate">
      <div class="dc-pass-name">${uiIcon('badge')}${next?'最近权益到期':'订阅会员'}</div>
      <h2>${esc(next?.title||(report.subscriptions.length?'暂无到期日':'尚无会员'))}</h2>
      <p>${next?esc(next.name):'在会员档案中设置有效期'}</p>
      ${next?`<div class="dc-pass-date"><time>${esc([next.end,next.time].filter(Boolean).join(' '))}</time><b>${remaining(next.end,report.today)}</b></div>`:''}
    </div>
  </${tag}></div>`;
}
function agenda(report){
  const list=items=>`<ul class="dc-agenda-list">${items.map(r=>`<li><a href="${calendarURL(r.date)}"><time datetime="${esc(r.date)}">${esc(r.date.slice(5).replace('-','/'))}</time><span>${esc(r.title)}<small>${esc(joined([r.dateLabel,r.time]))}</small></span>${uiIcon('chevron')}</a></li>`).join('')}</ul>`;
  const rows=report.schedule;
  return `<section class="dc-agenda"><header><h3>${uiIcon('calendar')}近期安排</h3><small>未来 30 天</small></header>
    ${rows.length?list(rows.slice(0,2)):'<p class="dc-agenda-empty">未来 30 天暂无已登记的续费或到期</p>'}
    ${rows.length>2?`<details><summary>其余 ${rows.length-2} 项安排</summary>${list(rows.slice(2))}</details>`:''}</section>`;
}
const aiPeriods={all:'累计',year:'本年',month:'本月'};
const yuan=cents=>formatMoney(cents/100);
const aiStar='<svg class="dc-ai-star" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M10 2C9 9 7 11 1 12c6 1 8 3 9 10 1-7 3-9 9-10-6-1-8-3-9-10Zm9-2c-.5 3-1 4-4 4.5C18 5 18.5 6 19 9c.5-3 1-4 4-4.5C20 4 19.5 3 19 0Z"/></svg>';
function aiCard(report,expanded){
  const {month,year,all}=report;
  return `<button type="button" class="dc-ai-card" aria-expanded="${expanded}" aria-controls="dc-ai-detail" data-ai-toggle>
    <span class="dc-ai-heading"><span>${aiStar}AI 开销</span><span><span data-ai-toggle-label>${expanded?'收起':'明细'}</span>${uiIcon('expand')}</span></span>
    <span class="dc-ai-primary"><small>累计实付${all.count?' · '+all.count+' 笔':''}</small><strong>${yuan(all.net)}</strong></span>
    <span class="dc-ai-metrics"><span><small>本月</small><b>${yuan(month.net)}</b></span><span><small>本年</small><b>${yuan(year.net)}</b></span></span>
  </button>`;
}

function aiDetail(report,{period,openServices=[],readOnly}){
  const focus=report[period],largest=Math.max(1,...focus.groups.map(g=>g.net));
  const controls=Object.entries(aiPeriods).map(([key,label])=>
    `<button type="button" data-ai-period="${key}" aria-pressed="${key===period}">${label}</button>`).join('');
  const groups=focus.groups.map(g=>{
    const receipts=g.rows.map(r=>`<button type="button" class="dc-ai-line" data-log-id="${esc(r.id)}">
      <time datetime="${r.day}">${r.day}</time><span>${esc(r.title)}<small>${r.refund?'原单退款':r.type}${r.manual?' · 手动标记':''}</small></span>
      <b${r.refund?' class="is-refund"':''}>${yuan(r.cents)}</b>${uiIcon('chevron')}</button>`).join('');
    return `<details class="dc-ai-service" data-ai-service="${esc(g.service)}"${openServices.includes(g.service)?' open':''}>
      <summary><strong>${esc(g.service)}</strong><small>${g.rows.length} 条</small>
      <span class="dc-ai-track" aria-hidden="true"><i style="width:${Math.max(0,g.net)*100/largest}%"></i></span>
      <b>${yuan(g.net)}</b>${uiIcon('expand')}</summary>${receipts}</details>`;
  }).join('');
  const totals=focus.types.map(t=>`<span>${t.type} <b>${yuan(t.net)}</b></span>`).join('');
  return `<header><h3>AI 开销明细</h3><div class="dc-ai-period" role="group" aria-label="AI 开销统计范围">${controls}</div>
    ${readOnly?'':'<button type="button" class="dc-action" data-ai-add>'+uiIcon('plus')+'记 AI 开销</button>'}</header>
    <div class="dc-ai-breakdown" aria-live="polite"><span>${aiPeriods[period]}实付 <strong>${yuan(focus.net)}</strong></span>${totals}
    ${focus.refunds?`<small>付款 ${yuan(focus.paid)} · 已退 ${yuan(focus.refunds)}</small>`:''}</div>
    ${groups||'<p class="dc-ai-empty">这段时间没有已识别的 AI 付款或退款</p>'}
    <footer>按账本折合人民币，退款在到账当期扣除。会员标价和续费计划不重复计算。<br>点服务名查看流水。在流水里添加「AI开销」可补计，添加「不计AI开销」可排除。</footer>`;
}

function summary(report,tab,ai,options,state){
  if(tab==='purchases')return '';
  if(tab==='rights'){
    const metrics=[['授权档案',report.rights.length+' 项','archive'],['预付余额',formatMoney(report.balance),'wallet'],['授权参考估值',formatMoney(report.valuation),'shield']];
    return `<div class="dc-metrics">${metrics.map(([label,value,icon])=>`<div>${uiIcon(icon)}<span>${label}</span><strong>${value}</strong></div>`).join('')}</div>`;
  }
  const future=report.subscriptions.filter(s=>s.active).flatMap(s=>s.terms.filter(t=>t.end>=report.today).map(t=>({...t,title:s.title})));
  future.sort((a,b)=>a.end.localeCompare(b.end)||(a.time||'23:59').localeCompare(b.time||'23:59'));
  const next=future[0];
  const expanded=Object.hasOwn(aiPeriods,options.period);
  return `<div class="dc-overview">
    <section class="dc-amount"><h3>月均订阅预算</h3><strong>${formatMoney(report.monthly)}</strong>
      <small>全年预估 ${formatMoney(report.annual)}</small>
      <div>使用中 <b>${report.subscriptions.filter(s=>s.active).length}</b> <span> / ${report.subscriptions.length}</span></div>
    </section>
    ${passArt(next,report)}${agenda(report)}
    </div>
    <div class="dc-highlights">${tab==='all'?phoneSection(state,report):''}${aiCard(ai,expanded)}</div>
    <section id="dc-ai-detail" class="dc-ai-detail" aria-label="AI 开销明细" ${expanded?'':'hidden'}>${expanded?aiDetail(ai,options):''}</section>`;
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
function subscriptionList(report,state,preview,readOnly){
  const accounts=new Map((state.accounts||[]).map(a=>[a.id,paymentAccountLabel(a)]));
  const receipts=new Map();
  for(const log of state.logs||[]){
    const ref=log.purchaseAutomation;
    if(ref?.kind!=='membership'||!ref.profileID)continue;
    const last=receipts.get(ref.profileID);
    if(!last||Date.parse(log.occurredAt)>Date.parse(last.occurredAt))receipts.set(ref.profileID,log);
  }
  const phones=new Map();
  for(const subject of billingSources(state).values()){
    if(!isPhoneBill(subject)||!subject.alias||subject.conflict)continue;
    const member=billingSources(state).get(subject.alias);
    if(member&&!isPhoneBill(member))phones.set(member.id,subject.sourceType);
  }
  const first=s=>s.terms.find(t=>t.end>=report.today)?.end||'9999';
  const ordered=report.subscriptions.slice().sort((a,b)=>Number(Boolean(b.window?.pending))-Number(Boolean(a.window?.pending))||Number(b.active)-Number(a.active)||first(a).localeCompare(first(b))||a.title.localeCompare(b.title,'zh-CN'));
  const cards=(preview?ordered.slice(0,3):ordered).map(s=>{
    const {member,asset}=s;
    const status=member?memberStates[member.status]:DIGITAL_STATUS[asset.status];
    const staleTerm=s.active&&s.terms.length>0&&s.terms.every(t=>t.end<report.today);
    const label=staleTerm?'期限待核对':(member||asset).status==='active'&&!s.active?'已到期':status;
    const category=member?.category||DIGITAL_KINDS[asset?.kind]||'会员';
    const source=member?.provider||asset?.platform;
    const subline=joined([category,member?.level,source&&!s.title.includes(source)&&source]);
    const renewal=member?.autoRenew?'自动续费':member&&!member.renewUnknown?'手动续费':'续费方式待确认';
    const billing=member?.nextBillingDate&&member.status==='active'?s.date:'';
    const review=s.window,latest=s.billing?.payments[0];
    const due=review?.pending;
    const checkDay=due?review.focus:latest?.day||review?.first;
    const checkLabel=due?say('核对扣费','Review'):latest?say('扣费记录','Payments'):say('扣费核对','Matching');
    const check=checkDay?renewalButton(member.id,checkDay,checkLabel,'dc-edit dc-check'+(due?' is-pending':'')):'';
    const payment=latest?`<button class="dc-payment-log" type="button" data-log-id="${esc(latest.log.id)}">
      <span>${latest.refund?say('退款后净额','After refund'):say('最近实付','Last paid')}</span>
      <time>${esc(latest.actual)}</time><strong>${esc(nativeAmount(latest.net,latest.account.currency))}</strong>${uiIcon('chevron')}</button>`:'';
    const term=s.purchaseTerm;
    const period=term?(term.unit==='day'?`${term.count} 天`:`${term.count} 个月`)+(term.estimated?'（估）':''):cycles[s.cycle];
    const price=Number(s.price)>0&&period?formatMoney(s.price)+' / '+period:'';
    const account=accounts.get(member?.paymentAccountID);
    const receipt=receipts.get(member?.id);
    const phone=phones.get(member?.id);
    const details=joined([member?.memberAccount&&'账号 '+member.memberAccount,...(member?.benefits||[]),
      phone&&say('与手机号共用缴费记录','Payments shared with phone directory')]);
    const keywords=joined([s.title,source,member?.plan,subline,details,renewal,...s.terms.map(t=>t.name)]);
    return `<li class="dc-pass dc-tile" data-dc-key="${esc(keywords)}">
      <div class="dc-identity"><header class="dc-card-head">${mark(joined([category,s.title,source]))}<div><h4>${esc(s.title)}</h4><small>${esc(subline)}</small></div>${statusBadge(label,s.active&&!staleTerm)}</header>
      ${details?`<p class="dc-meta">${esc(details)}</p>`:''}</div>
      <div class="dc-expiries"><small class="dc-caption">权益到期</small>${s.terms.length?s.terms.map(t=>termRow(t,report.today)).join(''):'<p class="dc-missing">尚未填写到期日</p>'}</div>
      <div class="dc-renewal"><span>${uiIcon('repeat')}${renewal}</span><b>${esc(price)}</b>
        ${payment}
        ${due?`<small class="dc-review-due"><span>${review.period?.candidates.length?say('已有流水待核对','Check existing payment'):say('扣费待核对','Review charge')}</span> <time>${esc(review.focus)}</time></small>`:''}
        ${billing?due&&billing===review.focus?'':`<small><span>${member.autoRenew?say('预计下次扣费','Next projected charge'):say('续费提醒','Renewal reminder')}</span> <a href="${calendarURL(billing)}">${esc(billing)}</a></small>`:member?.autoRenew&&member.status==='active'?'<small>扣费日待确认</small>':''}
        ${account?`<small>扣费账户 ${esc(account)}</small>`:''}
        ${member?.acquisitionPrice!=null?`<small>购入实付 <b>${formatMoney(member.acquisitionPrice)}</b></small>`:''}</div>
      <footer>${check}${receipt?`<button type="button" class="dc-edit" data-log-id="${esc(receipt.id)}">购买流水</button>`:''}${asset&&!readOnly?editRight(asset):''}${member&&!readOnly?`<button type="button" class="dc-edit" data-edit-record="${esc(member.id)}" data-record-type="membership">订阅设置${uiIcon('chevron')}</button>`:''}</footer></li>`;
  });
  const actions=preview&&ordered.length?tabLink('subscriptions','查看全部'):readOnly?'':addMember;
  return `<section class="dc-section">${directoryHead('订阅会员',ordered.length,actions)}
    ${!preview&&cards.length?searchBox('搜索会员、账号或等级'):''}
    ${cards.length?`<ul class="dc-grid">${cards.join('')}</ul>${noMatches}`:nudgeHTML({icon:'ticket',title:'还没有会员档案',note:'视频、音乐、网盘会员都可以放进来，按月摊开看每年花多少，扣费前会提醒。'})}</section>`;
}
export function digitalNavigation(tab){
  return `<nav class="dc-tabs" aria-label="虚拟资产分类">${tabs.map(([id,label,icon])=>`<a href="#digital?tab=${id}" aria-label="${label}" ${tab===id?'aria-current="page"':''}>${uiIcon(icon)}<span>${label}</span></a>`).join('')}</nav>`;
}

function phoneSection(state,report){
  const {records,active,billing,plans,schedule,missing,mismatches}=phoneSnapshot(state,report.today,report);
  const total=billing.totals.map(([currency,sum])=>nativeAmount(sum,currency)).join(' · ');
  const hasData=records.length||plans.length;
  const next=schedule.find(row=>row.review)||schedule[0];
  const action=next?.billingID?renewalButton(next.billingID,next.date,
    esc(next.label)+' · '+(next.review?say('核对流水','Review receipt'):say('核对缴费','Review bill')),'link-button'):'';
  return `<section class="dc-sim" aria-label="手机号与套餐">
    <a class="dc-sim-main" href="${workspaceHash('phones')}"><i aria-hidden="true" class="dc-phone-chip"></i><div><b>手机号</b><small>${hasData?`${active} 在用 · 共 ${records.length} 个`:'管理独立号码和共享套餐'}</small></div>${uiIcon('chevron')}</a>
    ${hasData?`<div class="dc-sim-cost"><small>月均通信费${missing?' · 已登记':''}</small><b>${esc(total||'暂无周期费用')}</b></div>
    <div class="dc-sim-next"><small>近期事项</small><b>${action|| (next?`${schedule.length} 项 · ${esc(next.label)} ${next.kind}`:mismatches?mismatches+' 个费用差异待核对':missing?missing+' 个号码未填费用':'暂无近期安排')}</b></div>`:''}
    <a class="dc-more" href="${workspaceHash('phones',{tab:'plans'})}">套餐管理 ${plans.length||''}${uiIcon('chevron')}</a></section>`;
}
function rightsList(report,state,preview,readOnly){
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
    <footer>${sources.length?`<details class="dc-sources"><summary>${sources.length} 笔购买流水</summary>${sources.map(l=>`<button type="button" class="dc-edit" data-log-id="${esc(l.id)}">${esc(financeDay(l.occurredAt))} ${uiIcon('chevron')}</button>`).join('')}</details>`:''}${readOnly?'':editRight(asset)}</footer></li>`;
  });
  return `<section class="dc-section">${directoryHead('授权与余额',report.rights.length,preview&&cards.length?tabLink('rights','查看全部'):readOnly?'':addRight)}
    ${!preview&&cards.length?searchBox('搜索软件、平台或授权类型'):''}
    ${cards.length?`<ul class="dc-grid">${cards.join('')}</ul>${noMatches}`:nudgeHTML({icon:'chip',title:'还没有软件授权或储值余额',note:'买断的软件、云服务额度和充值余额记在这里，到期或余额变化时好核对。'})}</section>`;
}
function softwareHistory(state){
  const {groups,unresolved}=softwareReceipts(state);
  if(!groups.length&&!unresolved.length)return '';
  const links=rows=>rows.map(r=>`<button class="dc-receipt-line" type="button" data-log-id="${esc(r.id)}"><time>${esc(r.day)}</time><span>${esc(r.title)}</span><b>${formatMoney(r.net)}</b></button>`).join('');
  return `<section class="dc-section">${directoryHead('从账单识别的软件',groups.length,'')}
    <div class="dc-evidence-list">${groups.map(g=>`<details class="dc-evidence"><summary>${uiIcon('chip')}<strong>${esc(g.name)}</strong><small>${g.receipts.length} 笔</small><b>${formatMoney(g.net)}</b>${uiIcon('expand')}</summary>${links(g.receipts)}</details>`).join('')}
    ${unresolved.length?`<details class="dc-evidence"><summary>${uiIcon('info')}<strong>品名或分摊待核对</strong><small>${unresolved.length} 笔</small>${uiIcon('expand')}</summary>${links(unresolved)}</details>`:''}</div></section>`;
}
export function digitalCenterHTML(state,tab='all',options={}){
  if(tab==='phones'){
    const {filter,query,...directory}=options.directory||{};
    return `<div class="digital-center">${digitalNavigation(tab)}</div>`+phonesHTML(state,filter,query,{...directory,writable:!options.readOnly});
  }
  const report=digitalSnapshot(state),preview=tab==='all';
  const ai=(preview||tab==='subscriptions')?(options.ai||aiSpending(state,report.today)):null;
  const purchases=tab==='purchases'?receiptCenterHTML(state,options.receipts,options.readOnly):'';
  return `<div class="digital-center">${digitalNavigation(tab)}${summary(report,tab,ai,options,state)}
    ${preview||tab==='subscriptions'?subscriptionList(report,state,preview,options.readOnly):''}
    ${preview||tab==='rights'?rightsList(report,state,preview,options.readOnly):''}
    ${purchases}${tab==='rights'?softwareHistory(state):''}</div>`;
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

export function bindAISpending(root,{ai,readOnly},onAdd){
  const toggle=root.querySelector('[data-ai-toggle]'),panel=root.querySelector('#dc-ai-detail');
  if(!toggle||!panel)return;
  const draw=period=>{
    const openServices=[...panel.querySelectorAll('[data-ai-service][open]')].map(d=>d.dataset.aiService);
    panel.innerHTML=aiDetail(ai,{period,readOnly,openServices});
  };
  toggle.onclick=()=>{
    const show=panel.hidden;
    toggle.setAttribute('aria-expanded',String(show));
    toggle.querySelector('[data-ai-toggle-label]').textContent=show?'收起':'明细';
    panel.hidden=!show;
    if(show){
      draw('all');
      if(panel.getBoundingClientRect().top>window.innerHeight-130)toggle.scrollIntoView({block:'start'});
    }else panel.replaceChildren();
  };
  panel.onclick=event=>{
    const button=event.target.closest('[data-ai-period]');
    if(button){
      draw(button.dataset.aiPeriod);
      panel.querySelector('[data-ai-period][aria-pressed=true]').focus({preventScroll:true});
    }else if(!readOnly&&event.target.closest('[data-ai-add]'))onAdd();
  };
}

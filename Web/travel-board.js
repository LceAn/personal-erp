import {localText as say} from './locale.js?v=20270101.12';
import {tripReceiptBook} from './trip-receipts.js?v=20270101.12';
import {tripLedgerIndex} from './trip-ledger.js?v=20270101.12';
import {travelRoute,scopedRoute,dayOptions,LEG_MODES,validVisitDate} from './travel-route.js?v=20270101.12';
import {summarizeLogs,formatMoney} from './model.js?v=20270101.12';
import {financeDay} from './recurrence.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';

export const quote=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const short=day=>day?.slice(5).replace('-','/')||'待安排';
export const dayTitle=(trip,day)=>!day?'全程':day==='pending'?'待安排':`第 ${Math.round((Date.parse(day)-Date.parse(trip.startDate))/86400000)+1} 天`;
const label=d=>d==='pending'?'待安排':d?'周'+'日一二三四五六'[new Date(d+'T12:00:00Z').getUTCDay()]:'全程';
const precision=s=>s.confirmedPin?'已标点':({pin:'坐标待确认',center:'地点中心',region:'区域定位',unlocated:'未定位'})[s.precision];
export const roadMode=m=>({drive:'drive',taxi:'drive',walk:'walk',bike:'bike'})[m];
export function legKey(a,b){
  return a&&b&&a.confirmedPin&&b.confirmedPin&&roadMode(b.mode)&&a.number+1===b.number&&
    (a.lng!==b.lng||a.lat!==b.lat)?[a.lng,a.lat,b.lng,b.lat,roadMode(b.mode)].join('/'):'';
}
export function journey(trip,ui){
  const full=travelRoute(trip),dates=dayOptions(trip,full);
  // Numeric positions change on route edits. Explicit navigation tracks a
  // confirmed visit id, including two calls at the same place on one day.
  const focus=ui.focusVisit&&full.stops.find(s=>s.visitID===ui.focusVisit);
  const wanted=focus&&ui.day?focus.day||'pending':ui.day;
  const day=dates.includes(wanted)?wanted:'';
  const route=scopedRoute(full,day);
  const current=route.stops.find(s=>focus?s.visitID===focus.visitID:s.number===ui.stop)||route.stops[0];
  const lines=[];
  for(let i=1;i<route.stops.length;i++){
    const a=route.stops[i-1],b=route.stops[i];
    if(!a.point?.exact||!b.point?.exact||a.number+1!==b.number||a.point.lng===b.point.lng&&a.point.lat===b.point.lat)continue;
    const result=ui.routes?.get(legKey(a,b));
    lines.push({road:!!result,coords:result?.geometry||[[a.point.lng,a.point.lat],[b.point.lng,b.point.lat]]});
  }
  route.lines=lines;
  route.paths=lines.map(l=>l.coords);
  return {route,full,dates,day,current};
}

// A receipt belongs to one trip. An optional visit selects a service day, never a new posting date.
// Refunds always follow their original receipt, including a refund received after the return.
export function travelCosts(state,trip){
  const {payments:groups,refunds}=tripLedgerIndex(state);
  const payments=groups.get(trip.id)||[];
  const links=new Map((trip.spendLinks||[]).map(l=>[l.logID,l.visitID]));
  const visits=new Map((trip.routeStops||[]).filter(v=>v.visitID).map(v=>[v.visitID,v]));
  return payments.map(log=>{
    const visit=visits.get(links.get(log.id)),paid=financeDay(log.occurredAt);
    const stats=summarizeLogs(state,[log,...(refunds.get(log.id)||[])]);
    const outside=!!(trip.startDate&&paid<trip.startDate||trip.endDate&&paid>trip.endDate);
    return {id:log.id,title:log.title,paid,visit,day:visit?(visit.day||'pending'):paid,outside,amount:stats.expense,refunded:stats.refunded};
  }).sort((a,b)=>a.paid.localeCompare(b.paid));
}
const total=rows=>Math.round(rows.reduce((n,l)=>n+l.amount,0)*100)/100;
const colors=['#087d6a','#545ac8','#bd642c','#8e4d93','#286d9a'];
export function dayBar(trip,model,costs=[]){
  const {day,dates,full}=model;
  return `<nav class="tp-days" aria-label="行程日期">${['',...dates].map(d=>{
    const count=d?full.stops.filter(s=>(s.day||'pending')===d).length:full.stops.length;
    const group=d?costs.filter(r=>r.day===d):costs;
    const summary=group.length?group.length+' 笔 · '+formatMoney(total(group)):'未关联账单';
    return `<button type="button" title="${count} 站 · ${quote(summary)}" data-tp-day="${quote(d)}" aria-pressed="${d===day}">${validVisitDate(d)?`<b>${short(d)}</b> ${label(d)}`:dayTitle(trip,d)}<span>${!count&&group.length?group.length+' 笔':count+' 站'}</span></button>`;
  }).join('')}</nav><button type="button" class="tp-shelf" data-tp="ideas">${uiIcon('star')} 候选地点 <b>${trip.tripIdeas?.length||0}</b></button>`;
}
const dist=r=>`${r.distance<1000?Math.round(r.distance)+' 米':(r.distance/1000).toFixed(1)+' 公里'} · ${Math.max(1,Math.round(r.duration/60))} 分钟`;
export function timeline(trip,model,ui){
  const {route,current,full,day,dates}=model;
  let last;
  return `<section class="tp-timeline travel-route-panel" aria-label="分日行程"><div class="tp-row tp-cap"><h3>行程路线 <small>${route.stops.length} 站${route.loop?' · 往返':''}</small></h3><button type="button" class="tp-link" data-edit-route="${quote(trip.id)}">编辑路线</button></div>
  <div class="tp-scroller">${route.stops.map((s,i)=>{
    const d=s.day||'pending',previous=route.stops[i-1],changed=d!==last;
    last=d;
    const road=ui.routes?.get(legKey(previous,s));
    const timing=previous?.time&&s.time&&previous.day===s.day&&((parseInt(previous.time)*60+Number(previous.time.slice(3))+(previous.stay||0)+Math.ceil((road?.duration||0)/60))>parseInt(s.time)*60+Number(s.time.slice(3)));
    const info=[s.locked?'固定':'',s.remind?'提醒':'',s.stay?s.stay+' 分钟':'',s.memo||precision(s)].filter(Boolean).join(' · ');
    return `${changed?`<div class="tp-section"><b>${dayTitle(trip,d)}</b><span>${s.day?short(s.day)+' · '+label(s.day):'日期待定'}</span></div>`:''}
    ${previous&&!changed&&previous.number+1===s.number?`<div class="tp-leg">${LEG_MODES[s.mode]||'交通待定'}${road?' · '+dist(road):''}${timing?'<b> 时间冲突</b>':''}</div>`:''}
    <button type="button" class="tp-step" style="--tp-color:${colors[Math.max(0,dates.indexOf(d))%colors.length]}" data-route-stop="${s.number}" aria-pressed="${s===current}">
       <i>${s.number}</i><span><strong>${quote(s.name)}</strong><small>${quote(info)}</small></span>
       <time>${s.time||(!s.point?'待定位':s.number===1?'出发':s.number===full.stops.length&&full.loop?'返抵':'')}</time>
    </button>`;
  }).join('')||`<p class="tp-empty">当天尚未安排站点。${full.stops.some(s=>!s.day)?'<button data-tp-day="pending">从待安排中选择</button>':''}</p>`}</div>
  <div class="tp-foot"><button type="button" class="tp-add" data-tp="new">＋ 添加站点</button>${ui.undo?.id===trip.id?'<button class="tp-link" data-tp="undo">撤销</button>':''}</div></section>`;
}
function bookingSummary(state,costs,model,trip,ui){
  const {current,day}=model;
  const pending=day==='pending',outside=costs.filter(c=>c.outside);
  const list=day?costs.filter(c=>c.day===day):costs;
  const linked=current?.visitID?costs.filter(r=>r.visit?.visitID===current.visitID):[];
  const spent=total(list);
  const focused=current?.visitID&&ui.focusVisit===current.visitID;
  const inUse=['planned','booked','travelling','completed'].includes(trip.status);
  const target=focused?` data-trip-visit="${quote(current.visitID)}"`:'';
  const checks=tripReceiptBook(state).byTrip.get(trip.id)?.filter(r=>r.candidates.length);
  return `<section class="tp-budget">
    <div class="tp-row"><span>${pending?'待安排站点':day?'当日':'全程'}开销</span>${day?'<button type="button" data-tp="daily">查看明细</button>':`<button type="button" data-travel-detail="${quote(trip.id)}" data-trip-costs>全部明细</button>`}</div>
    <div class="tp-money">${list.length?formatMoney(spent):'未关联账单'}</div>
    ${list.length?`<small>${list.length} 笔消费${list.some(c=>c.refunded)?' · 已扣退款':''}${!day&&trip.budget?' · 预算 '+formatMoney(trip.budget):''}</small>`:''}
    ${!day&&outside.length?`<small>含行程外付款 ${outside.length} 笔 · ${formatMoney(total(outside))}</small>`:''}
    ${current?`<div class="tp-row tp-at"><span>本站</span>${linked.length?`<button type="button" data-tp="station">${linked.length} 笔 · ${formatMoney(total(linked))}</button>`:'<b>未关联</b>'}</div>`:''}
    ${checks?.length?`<div class="tp-row"><span>待核对票据</span><button type="button" data-trip-receipt="${quote(trip.id)}" aria-haspopup="dialog">${checks.length} 张 ›</button></div>`:''}
    ${inUse?`<button type="button" class="tp-attach" data-tp="cost">分配账单到站点</button>
    <div class="tp-row tp-entry-buttons"><button type="button" data-trip-expense="${quote(trip.id)}"${target}>＋ ${focused?say('记本站开销','Add at stop'):say('记开销','Add cost')}</button>
    <button type="button" data-trip-link="${quote(trip.id)}"${target}>${say('关联已有支出','Link payment')}</button></div>`:''}</section>`;
}
export function boardDetails(state,trip,model,ui,costs=travelCosts(state,trip)){
  const {current:s,full,day}=model;
  const prev=s&&full.stops[s.number-2],key=legKey(prev,s),road=key&&ui.routes?.get(key);
  const canRoad=prev&&roadMode(s.mode);
  return `<section class="tp-focus">
  ${s?`<div class="tp-row"><span class="tp-kicker">第 ${s.number} 站 · ${precision(s)}</span><button type="button" class="tp-link" data-tp="edit">编辑本站</button></div>
  <h3>${quote(s.name)}</h3><p>${[short(s.day),s.time,s.stay?'停留 '+s.stay+' 分钟':'',s.mode?LEG_MODES[s.mode]:''].filter(Boolean).map(quote).join(' · ')}</p>
  ${s.memo?`<p class="tp-note">${quote(s.memo)}</p>`:''}
  <div class="tp-pair"><button data-tp="pin">${uiIcon('target')}地图选点</button><button data-tp="saveIdea">收藏地点</button></div>
  ${canRoad?`<div class="tp-road"><small>${quote(prev.name)} → ${quote(s.name)}</small>
    ${key?`<button class="tp-link" type="button" data-tp="route">${road?dist(road)+' · 重新规划':'联网规划此段 ↗'}</button>`:'<small>两站标点后可规划道路</small>'}</div>`:''}`:
  `<div class="tp-kicker">${dayTitle(trip,day)}</div><h3>安排下一站</h3><button class="tp-link" data-tp="new">添加地点</button>`}
  </section>
  ${bookingSummary(state,costs,model,trip,ui)}
  <div class="tp-resource"><button data-tp="ideas">候选地点 <b>${trip.tripIdeas?.length||0} ›</b></button>${['cancelled','archived'].includes(trip.status)?'':'<button data-tp="suggestions">账单待核对 <b>查看 ›</b></button>'}
  <button data-travel-detail="${quote(trip.id)}">行程资料与出行权益 <b>›</b></button></div>`;
}

export function boardHTML(state,trip,ui){
  const model=journey(trip,ui),costs=travelCosts(state,trip);
  return `<div class="tp-bar">${dayBar(trip,model,costs)}</div><div class="tp-left">${timeline(trip,model,ui)}</div>
    <aside class="tp-right" aria-label="站点资料与开销">${boardDetails(state,trip,model,ui,costs)}</aside>`;
}

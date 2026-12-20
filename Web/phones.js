import { calendarDate } from './calendar.js?v=20261220.6';
import { uiIcon } from './icons.js?v=20261220.6';
import { PHONE_KINDS, PHONE_STATUS } from './life-model.js?v=20261220.6';
import { esc } from './life.js?v=20261220.6';
import { nativeAmount } from './record-options.js?v=20261220.6';
import { inferCarrier } from './phone-carrier.js?v=20261220.6';
import { PHONE_PERIODS,phoneCountry,phoneCity,phonePrice,phonePlanID,phonePlanRows,phoneIsUsable,planRole } from './phone-plans.js?v=20261220.6';

const filters=[['all','全部'],['active','在用'],['idle','闲置'],['attention','待处理'],['inactive','已停用']];
const inactive=new Set(['expired','unpaid','sold','retired']);
const ended=new Set(['sold','retired']);
const statusOrder={active:0,idle:1,unpaid:2,expired:3,sold:4,retired:5};
const dateValue=value=>/^\d{4}-\d{2}-\d{2}$/.test(value||'')?Date.parse(value):NaN;
export const phoneRegionName=phoneCountry;
export function phoneFee(row){
  const {amount,cycle,currency}=phonePrice(row);
  return amount>0?nativeAmount(amount,currency)+' / '+(PHONE_PERIODS[cycle]||'期'):'';
}

function phoneDeadline(row,today){
  const date=String(row.expiresAt||'').slice(0,10);
  const days=(dateValue(date)-dateValue(today))/86400000;
  if(!Number.isFinite(days))return {text:'',attention:false};
  if(ended.has(row.status))return {text:`原到期日 ${date}`,attention:false};
  if(days<0)return {text:`${date} 已到期`,attention:true};
  if(days===0)return {text:'今天到期',attention:true};
  if(days<=30)return {text:`${days} 天后到期`,attention:true};
  return {text:`${date} 到期`,attention:false};
}

function phoneMatches(row,plan,query){
  if(!query)return true;
  const carrier=row.carrier||inferCarrier(row.number,phoneCountry(row));
  const text=[row.number,row.title,carrier,phoneCountry(row),phoneCity(row),row.notes,row.iccid,PHONE_KINDS[row.kind],plan?.title,plan?.carrier,plan&&planRole(row,plan)].join(' ').normalize('NFKC').toLowerCase();
  if(text.includes(query))return true;
  const digits=query.replace(/\D/g,'');
  return Boolean(digits&&/^[+\d()\s.-]+$/.test(query)&&String(row.number||'').replace(/\D/g,'').includes(digits));
}

const joined=parts=>parts.filter(Boolean).join(' · ');
const monthsPerCycle={monthly:1,quarterly:3,yearly:12};
const simIcon=kind=>uiIcon(kind==='virtual'?'cloud':kind==='esim'?'wifi':'chip');

function billingSummary(independent,plans){
  const charges=[];
  const totals=new Map();
  function include(row,title,context){
    const {amount,cycle,currency}=phonePrice(row),months=monthsPerCycle[cycle];
    if(!(amount>0)||!months)return;
    const monthly=amount/months;
    totals.set(currency,(totals.get(currency)||0)+monthly);
    charges.push({title,context,fee:phoneFee(row),currency,monthly});
  }
  for(const p of plans)include(p,p.title,'共享套餐 · '+p.members.length+' 个号码');
  for(const row of independent)include(row,row.number,joined(['独立计费',row.carrier]));
  return {charges,totals:[...totals].sort(([a],[b])=>Number(b==='CNY')-Number(a==='CNY')||a.localeCompare(b))};
}
function overview(records,groups,billing,attention){
  const {charges,totals}=billing;
  const amounts=totals.map(([currency,sum])=>nativeAmount(sum,currency));
  const count=records.filter(x=>x.row.status==='active').length;
  const sums=totals.map(([currency,sum])=>`<span>${esc(currency)}<b>${esc(nativeAmount(sum,currency))}</b></span>`).join('');
  return `<section class="phone-overview" aria-label="号码概览">
    <button class="ph-spend" type="button" data-phone-fees aria-haspopup="dialog">
      <span class="ph-eyeline">${uiIcon('wallet')}月均通讯费用</span>
      <strong>${esc(amounts[0]||'待录入')}</strong><small>${esc(amounts.slice(1).join(' · ')||'查看费用明细')} ${uiIcon('chevron')}</small>
      <span class="ph-sim-art" aria-hidden="true"><i></i><i><b></b></i></span>
    </button>
    <div class="ph-stat"><span class="ph-eyeline">${uiIcon('phone')}在用号码</span><strong>${count}<small> / ${records.length}</small></strong><small>覆盖 ${groups.size} 个国家或地区</small></div>
    <button type="button" class="ph-stat ph-alert${attention?' is-warn':''}" data-phone-attention><span class="ph-eyeline">${uiIcon('bell')}待处理号码</span><strong>${attention}<small> 个</small></strong><small>${attention?'查看到期、临期或欠费号码':'暂无到期或欠费号码'} ${uiIcon('chevron')}</small></button>
  </section>
  <dialog class="ph-fee-dialog" aria-labelledby="phone-fee-title"><header><h2 id="phone-fee-title">月均通讯费用</h2><form method="dialog"><button type="submit" aria-label="关闭费用明细">关闭</button></form></header>
  ${charges.length?`<div class="ph-fee-totals">${sums}</div><p>按已登记的周期费用折算，共享套餐整组计一次。</p>
    <ul>${charges.map(r=>`<li><div><b>${esc(r.title)}</b><small>${esc(r.context)}</small></div><div><b>${esc(nativeAmount(r.monthly,r.currency))} / 月</b><small>${esc(r.fee)}</small></div></li>`).join('')}</ul>`:'<p>为在用或闲置号码、关联套餐登记周期费用后，可在这里核对。</p>'}</dialog>`;
}
function phoneRowHTML({row,plan,deadline,attention},writable){
  const label=row.title&&row.title!==row.number?row.title:'';
  const carrier=row.carrier||inferCarrier(row.number,phoneCountry(row));
  const iccid=String(row.iccid||'');
  const fee=phoneFee(row);
  let charge='<span class="ph-muted">费用待补</span>';
  if(plan){
    charge=`<button type="button" class="ph-plan-link" data-phone-view-plan="${esc(plan.id)}"><span>${esc(plan.title)}</span>${uiIcon('chevron')}</button><small>${esc(joined([planRole(row,plan),phoneFee(plan)&&'全组 '+phoneFee(plan)]))}</small>`;
  }else if(row.membershipID)charge='<strong>含在会员内</strong>';
  else if(fee||row.nextBillingDate)charge=`<strong>${esc(fee||'费用待补')}</strong>${row.nextBillingDate?`<small>${esc(row.nextBillingDate)} 付款</small>`:''}`;
  return `<div class="phone-row${attention?' is-attention':''}" data-phone-row="${esc(row.id)}">
    <div class="phone-main"><span class="phone-sim" data-sim-kind="${esc(row.kind||'physical')}">${simIcon(row.kind)}</span>
    <div><button class="ph-copy" type="button" data-phone-copy="${esc(row.id)}" title="复制号码" aria-label="复制号码 ${esc(row.number)}"><bdi class="phone-number">${esc(row.number)}</bdi></button>
    ${label?`<small class="phone-line-label">${esc(label)}</small>`:''}</div></div>
    <div class="phone-plan"><strong>${esc(carrier||'运营商待补')}</strong><small>${esc(PHONE_KINDS[row.kind]||'实体卡')}${!row.carrier&&carrier?' · 号段推测':''}${iccid?` · <span class="phone-iccid" title="ICCID ${esc(iccid)}">尾号 ${esc(iccid.slice(-4))}</span>`:''}</small></div>
    <div class="phone-cost">${charge}</div>
    <div class="phone-status"><span class="phone-badge" data-phone-tone="${esc(row.status||'idle')}">${esc(PHONE_STATUS[row.status]||'状态待补')}</span>${deadline.text?`<small class="${deadline.attention?'is-due':''}" title="${esc(row.expiresAt)}">${esc(deadline.text)}</small>`:''}</div>
    ${writable?`<button type="button" class="phone-edit" aria-label="编辑号码 ${esc(row.number)}" data-life-edit="phone" data-life-id="${esc(row.id)}">编辑</button>`:''}
  </div>`;
}
function planCard(plan,writable){
  const members=plan.members.slice().sort((a,b)=>Number(b.id===plan.mainNumberID)-Number(a.id===plan.mainNumberID));
  const included=[['流量',plan.dataAllowance],['通话',plan.voiceAllowance],['短信',plan.smsAllowance]].filter(([,value])=>value);
  const content=members.map(row=>{
    const body=`<bdi>${esc(row.number)}</bdi><small>${planRole(row,plan)}</small>`;
    return writable?`<button type="button" data-life-edit="phone" data-life-id="${esc(row.id)}">${body}${uiIcon('chevron')}</button>`:`<span>${body}</span>`;
  }).join('');
  return `<article class="phone-plan-card" data-phone-plan-card="${esc(plan.id)}" tabindex="-1">
    <header><span class="ph-plan-emblem">${uiIcon('wifi')}</span><div><small>${esc(plan.carrier||'运营商待补')}</small><h3>${esc(plan.title)}</h3></div></header>
    <div class="ph-plan-price"><strong>${esc(phoneFee(plan)||'费用待补')}</strong>${plan.nextBillingDate?`<small>下次付款 ${esc(plan.nextBillingDate)}</small>`:''}</div>
    ${included.length?`<dl>${included.map(([label,value])=>`<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`:''}
    ${plan.notes?`<p class="phone-plan-notes">${esc(plan.notes)}</p>`:''}
    <div class="ph-members-label">绑定号码 <b>${members.length}</b></div><div class="phone-plan-members">${content||'<small>尚未绑定号码</small>'}</div>
    ${writable?`<footer><button type="button" class="ph-danger" data-phone-delete-plan="${esc(plan.id)}">删除套餐</button><button type="button" class="ph-manage" data-phone-edit-plan="${esc(plan.id)}">编辑套餐与绑定${uiIcon('chevron')}</button></footer>`:''}
  </article>`;
}
export function phonesHTML(state,filter='all',query='',{region='',city='',tab='numbers',collapsed=new Set(),today=calendarDate(),writable=true}={}){
  const plans=phonePlanRows(state),planByID=new Map(plans.map(p=>[p.id,p]));
  const groups=new Map();
  const records=(state.phones||[]).map(row=>{
    const deadline=phoneDeadline(row,today),country=phoneCountry(row);
    if(!groups.has(country))groups.set(country,[]);
    groups.get(country).push(row);
    return {row,plan:planByID.get(phonePlanID(row)),region:country,deadline,attention:['unpaid','expired'].includes(row.status)||deadline.attention};
  });
  const regionList=[...groups].sort(([a,as],[b,bs])=>Number(b==='中国')-Number(a==='中国')||bs.length-as.length||a.localeCompare(b,'zh'));
  const independent=records.filter(({row,plan})=>phoneIsUsable(row)&&!plan&&!row.membershipID).map(r=>r.row);
  const billedPlans=plans.filter(p=>p.members.some(phoneIsUsable));
  const summary=overview(records,groups,billingSummary(independent,billedPlans),records.filter(r=>r.attention).length);
  const tabs=`<nav class="phone-view-tabs" aria-label="手机号视图">${[['numbers','phone','号码目录',records.length],['plans','wifi','套餐管理',plans.length]].map(([id,icon,title,n])=>`<button type="button" data-phone-tab="${id}" aria-pressed="${tab===id}">${uiIcon(icon)}${title}<small>${n}</small></button>`).join('')}</nav>`;
  if(tab==='plans')return tabs+summary+`<section class="phone-plans-wrap"><header><h2>我的套餐</h2>${writable?'<button type="button" class="primary-button phone-add" data-phone-new-plan data-primary-inline>新增套餐</button>':''}</header>
    ${plans.length?`<div class="phone-plans">${plans.map(p=>planCard(p,writable)).join('')}</div>`:'<div class="phone-empty"><h3>还没有手机套餐</h3><p>添加套餐后，可登记费用、流量和主副卡关系。</p></div>'}</section>`;
  const term=String(query||'').trim().normalize('NFKC').toLowerCase();
  const visible=new Map();
  let count=0;
  for(const r of records){
    if((region&&region!==r.region)||(city&&city!==phoneCity(r.row))||!phoneMatches(r.row,r.plan,term))continue;
    if(filter==='attention'&&!r.attention||filter==='inactive'&&!inactive.has(r.row.status)||
      (filter==='active'||filter==='idle')&&r.row.status!==filter)continue;
    if(!visible.has(r.region))visible.set(r.region,[]);
    visible.get(r.region).push(r);
    count++;
  }
  const cities=[...new Set((groups.get(region)||[]).map(phoneCity).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh'));
  const cityFilter=cities.length?`<select id="phone-city-filter" aria-label="城市或省份"><option value="">全部城市</option>${cities.map(name=>`<option value="${esc(name)}" ${city===name?'selected':''}>${esc(name)}</option>`).join('')}</select>`:'';
  const toolbar=`<header class="phone-book-head"><h2>号码簿 <small>${count}</small></h2>${writable?'<button class="primary-button phone-add" type="button" data-life-add="phone" data-primary-inline>添加号码</button>':''}</header>
    <div class="phone-tools"><label class="phone-search">${uiIcon('search')}<input type="search" data-life-search="phones" aria-label="搜索号码、标签或运营商" placeholder="搜索号码、标签、运营商或套餐" value="${esc(query)}"></label>
    <div class="ph-location"><select id="phone-country-filter" aria-label="国家或地区"><option value="">全部国家或地区</option>${regionList.map(([name,rows])=>`<option value="${esc(name)}" ${name===region?'selected':''}>${esc(name)}（${rows.length}）</option>`).join('')}</select>${cityFilter}</div></div>
    <div class="phone-filters" role="group" aria-label="号码状态">${filters.map(([key,label])=>`<button type="button" data-phone-filter="${key}" aria-pressed="${key===filter}">${label}</button>`).join('')}</div>`;
  const rows=regionList.filter(([name])=>visible.has(name)).map(([name])=>{
    const list=visible.get(name),open=term||filter!=='all'||region||!collapsed.has(name);
    list.sort((a,b)=>phoneCity(a.row).localeCompare(phoneCity(b.row),'zh')||(statusOrder[a.row.status]??9)-(statusOrder[b.row.status]??9)||String(a.row.number).localeCompare(String(b.row.number)));
    const places=new Map();
    for(const r of list){
      const place=phoneCity(r.row);
      if(!places.has(place))places.set(place,[]);
      places.get(place).push(r);
    }
    return `<section class="phone-group" data-phone-country="${esc(name)}"><details ${open?'open':''}><summary class="phone-group-head">${uiIcon('globe')}<strong>${esc(name)}</strong><small>${list.length} 个号码</small>${uiIcon('expand')}</summary>
      <div class="phone-list">${[...places].map(([place,items])=>`${place?`<h3 class="phone-city-heading">${esc(place)}</h3>`:''}${items.map(r=>phoneRowHTML(r,writable)).join('')}`).join('')}</div></details></section>`;
  }).join('');
  return tabs+summary+`<section class="phone-book">${toolbar}${count?`<div class="phone-column-head" aria-hidden="true"><span>手机号码</span><span>运营商 / SIM</span><span>费用与套餐</span><span>状态与有效期</span></div><div class="phone-groups">${rows}</div>`:
    `<div class="phone-empty">${uiIcon('search')}<h3>${records.length?'没有匹配的号码':'还没有手机号档案'}</h3>${records.length?'<button type="button" class="secondary-button" data-phone-reset>清除筛选</button>':''}</div>`}</section>`;
}

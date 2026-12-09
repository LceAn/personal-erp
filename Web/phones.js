import { calendarDate } from './calendar.js?v=20261209.8';
import { uiIcon } from './icons.js?v=20261209.8';
import { PHONE_KINDS, PHONE_STATUS } from './life-model.js?v=20261209.8';
import { esc } from './life.js?v=20261209.8';
import { nativeAmount } from './record-options.js?v=20261209.8';
import { inferCarrier } from './phone-carrier.js?v=20261209.8';
import { PHONE_CYCLES,PHONE_PERIODS,phoneCountry,phoneCity,phonePrice,phonePlanID,phonePlanRows,phoneIsUsable,planRole } from './phone-plans.js?v=20261209.8';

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
  const text=[row.number,row.title,row.carrier,phoneCountry(row),phoneCity(row),row.notes,plan?.title].join(' ').normalize('NFKC').toLowerCase();
  if(text.includes(query))return true;
  const digits=query.replace(/\D/g,'');
  return Boolean(digits&&/^[+\d()\s.-]+$/.test(query)&&String(row.number||'').replace(/\D/g,'').includes(digits));
}

function phoneRowHTML({row,plan,deadline,attention}){
  const label=row.title&&row.title!==row.number?row.title:'';
  const where=[label,phoneCity(row)].filter(Boolean).join(' · ');
  const iccid=String(row.iccid||'');
  const masked=iccid.length>10?`${iccid.slice(0,4)}…${iccid.slice(-4)}`:iccid;
  const fee=phoneFee(row);
  return `<div class="phone-row${attention?' is-attention':''}" data-phone-row="${esc(row.id)}">
    <div class="phone-main"><span class="phone-sim" aria-hidden="true">${uiIcon('chip')}</span><div><bdi class="phone-number">${esc(row.number)}</bdi>${where?`<small class="phone-line-label">${esc(where)}</small>`:''}</div></div>
    <div class="phone-plan"><strong>${esc(row.carrier||inferCarrier(row.number)||'运营商未录入')}</strong><span>${esc(PHONE_KINDS[row.kind]||'实体卡')}</span>${iccid?`<span class="phone-iccid" title="ICCID ${esc(iccid)}">${esc(masked)}</span>`:''}</div>
    <div class="phone-status"><span class="phone-badge" data-phone-tone="${Object.hasOwn(PHONE_STATUS,row.status)?row.status:'idle'}">${esc(PHONE_STATUS[row.status]||'状态未标注')}</span>${deadline.text?`<small class="${deadline.attention?'is-due':''}" title="${esc(row.expiresAt)}">${esc(deadline.text)}</small>`:''}</div>
    <div class="phone-cost">${plan?`<button type="button" class="link-button phone-plan-share" data-phone-edit-plan="${esc(plan.id)}">${esc(plan.title)}</button><small>${planRole(row,plan)}</small>`:row.membershipID?`<span class="phone-plan-share">含在会员</span>`:fee?`<strong>${esc(fee)}</strong>${row.nextBillingDate?`<small>${esc(row.nextBillingDate)} 付款</small>`:''}`:'<span aria-label="费用未录入">—</span>'}</div>
    <button type="button" class="phone-edit secondary-button" aria-label="编辑号码 ${esc(row.number)}" data-life-edit="phone" data-life-id="${esc(row.id)}">编辑</button>
  </div>`;
}

function planCard(plan,writable){
  const members=plan.members;
  const included=[['流量',plan.dataAllowance],['通话',plan.voiceAllowance],['短信',plan.smsAllowance]].filter(([,value])=>Boolean(value));
  const fee=phoneFee(plan);
  return `<article class="card phone-plan-card" data-phone-plan-card="${esc(plan.id)}">
    <header><div><h3>${esc(plan.title)}</h3><span>${esc(plan.carrier||'运营商待补')} · ${members.length} 个号码</span></div><div><b>${esc(fee||'费用待补')}</b><span>${esc(PHONE_CYCLES[plan.billingCycle]||'')}${plan.nextBillingDate?' · '+esc(plan.nextBillingDate)+' 付款':''}</span></div></header>
    ${included.length?`<dl>${included.map(([label,value])=>`<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`:''}
    ${plan.notes?`<p class="phone-plan-notes">${esc(plan.notes)}</p>`:''}
    <div class="phone-plan-members" aria-label="绑定号码">${members.length?members.map(row=>`<button type="button" class="secondary-button" data-life-edit="phone" data-life-id="${esc(row.id)}">${esc(row.number)} <small>${planRole(row,plan)}</small></button>`).join(''):'<span>待绑定号码</span>'}</div>
    ${writable?`<footer><button type="button" class="secondary-button" data-phone-edit-plan="${esc(plan.id)}">编辑套餐与绑定</button><button type="button" class="link-button danger-text" data-phone-delete-plan="${esc(plan.id)}">删除套餐</button></footer>`:''}
    </article>`;
}

function monthlyPhoneCosts(rows){
  const months={monthly:1,quarterly:3,yearly:12};
  const sums=new Map();
  for(const row of rows){
    const {amount,cycle,currency}=phonePrice(row);
    if(amount>0&&months[cycle])sums.set(currency,(sums.get(currency)||0)+amount/months[cycle]);
  }
  return [...sums].sort(([a],[b])=>Number(b==='CNY')-Number(a==='CNY')||a.localeCompare(b)).map(([currency,amount])=>nativeAmount(amount,currency));
}

export function phonesHTML(state,filter='all',query='',{region='',city='',tab='numbers',collapsed=new Set(),today=calendarDate(),writable=true}={}){
  const plans=phonePlanRows(state), planByID=new Map(plans.map(row=>[row.id,row]));
  const groups=new Map();
  const records=(state.phones||[]).map(row=>{
    const deadline=phoneDeadline(row,today);
    const country=phoneCountry(row);
    if(!groups.has(country))groups.set(country,[]);
    groups.get(country).push(row);
    return {row,plan:planByID.get(phonePlanID(row)),region:country,deadline,attention:row.status==='unpaid'||row.status==='expired'||deadline.attention};
  });
  const regionList=[...groups].sort(([a,groupA],[b,groupB])=>Number(b==='中国')-Number(a==='中国')||groupB.length-groupA.length||a.localeCompare(b,'zh'));
  const attention=records.filter(record=>record.attention).length;
  const independent=records.filter(({row,plan})=>phoneIsUsable(row)&&!plan&&!row.membershipID&&phonePrice(row).amount>0).map(({row})=>row);
  const billedPlans=plans.filter(plan=>plan.members.some(phoneIsUsable));
  const monthly=monthlyPhoneCosts([...independent,...billedPlans]);
  const term=String(query||'').trim().normalize('NFKC').toLowerCase();
  const visible=new Map();
  let count=0;
  for(const record of records){
    const {row,plan}=record;
    if((region&&region!==record.region)||(city&&city!==phoneCity(row))||!phoneMatches(row,plan,term))continue;
    if(filter==='attention'&&!record.attention||filter==='inactive'&&!inactive.has(row.status)||
       (filter==='active'||filter==='idle')&&filter!==row.status)continue;
    if(!visible.has(record.region))visible.set(record.region,[]);
    visible.get(record.region).push(record);
    count++;
  }
  const metric=(icon,title,value,detail)=>`<span class="phone-metric-icon">${uiIcon(icon)}</span><div><span class="phone-metric-label">${title}</span><strong>${value}</strong><small>${detail}</small></div>`;
  const overview=`<section class="phone-overview" aria-label="号码概览">
    <div class="card phone-metric phone-metric-active">${metric('chip','在用号码',`${records.filter(({row})=>row.status==='active').length}<span> / ${records.length}</span>`,`覆盖 ${groups.size} 个国家或地区`)}</div>
    <div class="card phone-metric">${metric('wallet','月均通讯费用',esc(monthly[0]||'—'),monthly.length>1?esc(monthly.slice(1).join(' · ')):'按月折算 · 套餐计一次')}</div>
    <button class="card phone-metric phone-metric-attention${attention?' is-warn':''}" type="button" data-phone-attention>${metric('bell','待处理号码',`${attention}<span> 个</span>`,attention?'到期、临期或欠费':'暂无待处理号码')}${uiIcon('chevron')}</button>
  </section>`;
  const actions=`<div class="phone-view-tabs" role="group" aria-label="手机号视图"><button type="button" data-phone-tab="numbers" aria-pressed="${tab==='numbers'}">号码目录 <small>${records.length}</small></button><button type="button" data-phone-tab="plans" aria-pressed="${tab==='plans'}">套餐管理 <small>${plans.length}</small></button></div>`;
  if(tab==='plans')return overview+actions+`<section class="phone-plans-wrap"><header><h2>套餐管理</h2>${writable?'<button type="button" class="primary-button phone-add" data-phone-new-plan>新增套餐</button>':''}</header>
    ${plans.length?`<div class="phone-plans">${plans.map(plan=>planCard(plan,writable)).join('')}</div>`:'<div class="card phone-empty"><h3>还没有手机套餐</h3><p>添加套餐后，可登记费用、流量和主副卡关系。</p></div>'}</section>`;
  const regionButton=(name,total)=>`<button class="phone-region-button" data-phone-region="${esc(name)}" type="button" aria-pressed="${region===name}"><span>${esc(name||'全部地区')}</span><b>${total}</b></button>`;
  const cities=[...new Set((groups.get(region)||[]).map(phoneCity).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh'));
  const cityFilter=cities.length?`<label class="phone-city-filter">城市<select id="phone-city-filter"><option value="">全部城市</option>${cities.map(name=>`<option value="${esc(name)}" ${city===name?'selected':''}>${esc(name)}</option>`).join('')}</select></label>`:'';
  const sidebar=`<aside class="card phone-regions" aria-label="按国家或地区筛选"><h2>${uiIcon('globe')}国家 / 地区</h2><div class="phone-region-list">${regionButton('',records.length)}${regionList.map(([name,rows])=>regionButton(name,rows.length)).join('')}</div>${cityFilter}</aside>`;
  const toolbar=`<header class="phone-book-head"><div><h2>号码目录</h2><p>${esc([region||'全部地区',city].filter(Boolean).join(' / '))} · ${count} 个号码</p></div>${writable?'<button class="primary-button phone-add" type="button" data-life-add="phone" data-primary-inline>添加号码</button>':''}</header>
    <div class="phone-tools"><label class="phone-search">${uiIcon('search')}<input type="search" data-life-search="phones" aria-label="搜索号码、标签或运营商" placeholder="搜索号码、地区、套餐" value="${esc(query)}"></label>
    <div class="phone-filters" role="group" aria-label="号码状态">${filters.map(([key,label])=>`<button type="button" data-phone-filter="${key}" aria-pressed="${key===filter}">${label}</button>`).join('')}</div></div>`;
  const rows=regionList.filter(([name])=>visible.has(name)).map(([name])=>{
    const list=visible.get(name);
    const open=term||filter!=='all'||region||!collapsed.has(name);
    list.sort((a,b)=>phoneCity(a.row).localeCompare(phoneCity(b.row),'zh')||(statusOrder[a.row.status]??9)-(statusOrder[b.row.status]??9)||String(a.row.number).localeCompare(String(b.row.number)));
    const places=new Map();
    for(const item of list){
      const place=phoneCity(item.row);
      if(!places.has(place))places.set(place,[]);
      places.get(place).push(item);
    }
    return `<section class="phone-group" data-phone-country="${esc(name)}"><details ${open?'open':''}>
      <summary class="phone-group-head"><span><strong>${esc(name)}</strong><small>${list.length} 个号码</small></span>${uiIcon('expand')}</summary>
      <div class="phone-list">${[...places].map(([place,items])=>`${place?`<h3 class="phone-city-heading">${esc(place)} <small>${items.length} 个</small></h3>`:''}${items.map(phoneRowHTML).join('')}`).join('')}</div></details></section>`;
  }).join('');
  return `${overview}${actions}<div class="phone-directory">${sidebar}<section class="card phone-book">${toolbar}
    ${count?`<div class="phone-column-head" aria-hidden="true"><span>手机号</span><span>运营商与 SIM</span><span>状态</span><span>费用 / 套餐</span><span></span></div><div class="phone-groups">${rows}</div>`:
     `<div class="phone-empty phone-empty-filter">${uiIcon('search')}<h3>${records.length?'没有匹配的号码':'还没有手机号档案'}</h3>${records.length?'<button type="button" class="secondary-button" data-phone-reset>清除筛选</button>':''}</div>`}
    </section></div>`;
}

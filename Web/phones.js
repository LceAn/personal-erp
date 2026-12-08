import { calendarDate } from './calendar.js?v=20261208.12';
import { uiIcon } from './icons.js?v=20261208.12';
import { PHONE_KINDS, PHONE_STATUS } from './life-model.js?v=20261208.12';
import { esc } from './life.js?v=20261208.12';
import { formatMoney } from './model.js?v=20261208.12';
import { inferCarrier } from './phone-carrier.js?v=20261208.12';

const filters=[['all','全部'],['active','在用'],['idle','闲置'],['attention','待处理'],['inactive','已停用']];
const usable=new Set(['active','idle']);
const inactive=new Set(['expired','unpaid','sold','retired']);
const ended=new Set(['sold','retired']);
const statusOrder={active:0,idle:1,unpaid:2,expired:3,sold:4,retired:5};
const dateValue=value=>/^\d{4}-\d{2}-\d{2}$/.test(value||'')?Date.parse(value):NaN;
export const phoneRegionName=row=>String(row.region||'').trim()||String(row.country||'').trim()||'未标注地区';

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

function phoneMatches(row,query){
  if(!query)return true;
  const text=[row.number,row.title,row.carrier,row.country,row.notes].join(' ').normalize('NFKC').toLowerCase();
  if(text.includes(query))return true;
  const digits=query.replace(/\D/g,'');
  return Boolean(digits&&/^[+\d()\s.-]+$/.test(query)&&String(row.number||'').replace(/\D/g,'').includes(digits));
}

function phoneRowHTML({row,deadline,attention}){
  const label=row.title&&row.title!==row.number?`<small class="phone-line-label">${esc(row.title)}</small>`:'';
  const iccid=String(row.iccid||'');
  const masked=iccid.length>10?`${iccid.slice(0,4)}…${iccid.slice(-4)}`:iccid;
  return `<div class="phone-row${attention?' is-attention':''}" data-phone-row="${esc(row.id)}">
    <div class="phone-main"><span class="phone-sim" aria-hidden="true">${uiIcon('chip')}</span><div><bdi class="phone-number">${esc(row.number)}</bdi>${label}</div></div>
    <div class="phone-plan"><strong>${esc(row.carrier||inferCarrier(row.number)||'运营商未录入')}</strong><span>${esc(PHONE_KINDS[row.kind]||'实体卡')}</span>${iccid?`<span class="phone-iccid" title="ICCID ${esc(iccid)}">${esc(masked)}</span>`:''}</div>
    <div class="phone-status"><span class="phone-badge" data-phone-tone="${Object.hasOwn(PHONE_STATUS,row.status)?row.status:'idle'}">${esc(PHONE_STATUS[row.status]||'状态未标注')}</span>${deadline.text?`<small class="${deadline.attention?'is-due':''}" title="${esc(row.expiresAt)}">${esc(deadline.text)}</small>`:''}</div>
    <div class="phone-cost">${row.planGroup?`<span class="phone-plan-share">套餐内</span>`:row.membershipID?`<span class="phone-plan-share">含在会员</span>`:Number(row.monthlyCost)>0?`<strong>${formatMoney(row.monthlyCost)}</strong><small> / 月</small>`:'<span aria-label="月租未录入">—</span>'}</div>
    <button type="button" class="phone-edit secondary-button" aria-label="编辑号码 ${esc(row.number)}" data-life-edit="phone" data-life-id="${esc(row.id)}">编辑</button>
  </div>`;
}

export function phonesHTML(state,filter='all',query='',{region='',collapsed=new Set(),today=calendarDate()}={}){
  const groups=new Map();
  const records=(state.phones||[]).map(row=>{
    const deadline=phoneDeadline(row,today);
    const name=phoneRegionName(row);
    groups.set(name,(groups.get(name)||0)+1);
    return {row,region:name,deadline,attention:row.status==='unpaid'||row.status==='expired'||deadline.attention};
  });
  if(!records.length)return `<section class="card phone-empty">${uiIcon('chip')}<h2>添加第一个号码</h2><p>记录运营商、SIM 类型、使用状态和月租。</p><button class="primary-button" type="button" data-life-add="phone" data-primary-inline>${uiIcon('plus')}添加号码</button></section>`;

  const regionList=[...groups].sort(([a,countA],[b,countB])=>Number(b==='中国')-Number(a==='中国')||countB-countA||a.localeCompare(b,'zh'));
  const active=records.filter(({row})=>row.status==='active').length;
  const attention=records.filter(record=>record.attention).length;
  // 套餐里几张卡共用一个月费：总额只算一次，号码行标「套餐内」，避免重复计费。
  const plans=new Map();
  for(const {row} of records){
    const key=String(row.planGroup||'').trim();
    if(!key)continue;
    if(!plans.has(key))plans.set(key,{name:key,cost:Number(row.planCost)||0,rows:[]});
    plans.get(key).rows.push(row);
  }
  const planMeter=records.filter(({row})=>usable.has(row.status)&&!String(row.planGroup||'').trim()&&Number(row.monthlyCost)>0);
  const monthly=planMeter.reduce((sum,{row})=>sum+Number(row.monthlyCost),0)+[...plans.values()].reduce((sum,plan)=>sum+plan.cost,0);
  const billed={length:planMeter.length+[...plans.values()].filter(plan=>plan.cost>0).length};
  const costDetail=[plans.size?`${plans.size} 个套餐（月费只计一次）`:'',planMeter.length?`${planMeter.length} 个单独计费号码`:''].filter(Boolean).join(' · ')||'暂无月租记录';
  const term=String(query||'').trim().normalize('NFKC').toLowerCase();
  const visible=new Map();
  let count=0;
  for(const record of records){
    const {row}=record;
    if((region&&region!==record.region)||!phoneMatches(row,term))continue;
    if(filter==='attention'&&!record.attention||filter==='inactive'&&!inactive.has(row.status)||
       (filter==='active'||filter==='idle')&&filter!==row.status)continue;
    if(!visible.has(record.region))visible.set(record.region,[]);
    visible.get(record.region).push(record);
    count++;
  }
  const metric=(icon,title,value,detail)=>`<span class="phone-metric-icon">${uiIcon(icon)}</span><div><span class="phone-metric-label">${title}</span><strong>${value}</strong><small>${detail}</small></div>`;
  const overview=`<section class="phone-overview" aria-label="号码概览">
    <div class="card phone-metric phone-metric-active">${metric('chip','在用号码',`${active}<span> / ${records.length}</span>`,`覆盖 ${groups.size} 个地区`)}</div>
    <div class="card phone-metric">${metric('wallet','已录入月租',monthly>0?formatMoney(monthly):'—',costDetail)}</div>
    <button class="card phone-metric phone-metric-attention${attention?' is-warn':''}" type="button" data-phone-attention>${metric('bell','待处理号码',`${attention}<span> 个</span>`,attention?'到期、临期或欠费':'暂无待处理号码')}${uiIcon('chevron')}</button>
  </section>`;
  const regionButton=(name,total)=>`<button class="phone-region-button" data-phone-region="${esc(name)}" type="button" aria-pressed="${region===name}"><span>${esc(name||'全部地区')}</span><b>${total}</b></button>`;
  const sidebar=`<aside class="card phone-regions" aria-label="按地区筛选"><h2>${uiIcon('globe')}地区</h2><div class="phone-region-list">${regionButton('',records.length)}${regionList.map(([name,total])=>regionButton(name,total)).join('')}</div></aside>`;
  const toolbar=`<header class="phone-book-head"><div><h2>号码目录</h2><p>${region?esc(region):'全部地区'} · ${count} 个号码</p></div><button class="primary-button phone-add" type="button" data-life-add="phone" data-primary-inline>${uiIcon('plus')}添加号码</button></header>
    <div class="phone-tools"><label class="phone-search">${uiIcon('search')}<input type="search" data-life-search="phones" aria-label="搜索号码、标签或运营商" placeholder="搜索号码、标签或运营商" value="${esc(query)}"></label>
    <div class="phone-filters" role="group" aria-label="号码状态">${filters.map(([key,label])=>`<button type="button" data-phone-filter="${key}" aria-pressed="${key===filter}">${label}</button>`).join('')}</div></div>`;
  const rows=regionList.filter(([name])=>visible.has(name)).map(([name])=>{
    const list=visible.get(name);
    const open=term||filter!=='all'||region||!collapsed.has(name);
    list.sort((a,b)=>(statusOrder[a.row.status]??9)-(statusOrder[b.row.status]??9)||String(a.row.number).localeCompare(String(b.row.number)));
    return `<section class="phone-group" data-phone-country="${esc(name)}"><details ${open?'open':''}>
      <summary class="phone-group-head"><span><strong>${esc(name)}</strong><small>${list.length} 个号码</small></span>${uiIcon('expand')}</summary>
      <div class="phone-list">${list.map(phoneRowHTML).join('')}</div></details></section>`;
  }).join('');
  const planCards=[...plans.values()].map(plan=>{
    const carrierName=plan.rows[0]?.carrier||inferCarrier(plan.rows[0]?.number)||'运营商未标注';
    return `<article class="card phone-plan-card"><header><div><strong>${esc(plan.name)}</strong><span>${esc(carrierName)} · ${plan.rows.length} 个号码</span></div>${plan.cost>0?`<b>${formatMoney(plan.cost)}<small>/月</small></b>`:'<b class="is-empty">未填月费</b>'}</header><div class="phone-plan-members">${plan.rows.map(row=>`<span>${esc(row.number)}</span>`).join('')}</div></article>`;
  }).join('');
  const planSection=plans.size?`<section class="phone-plans" aria-label="套餐">${planCards}</section>`:'';
  return `${overview}${planSection}<div class="phone-directory">${sidebar}<section class="card phone-book">${toolbar}
    ${count?`<div class="phone-column-head" aria-hidden="true"><span>手机号</span><span>运营商与 SIM</span><span>状态</span><span>月租</span><span></span></div><div class="phone-groups">${rows}</div>`:
     `<div class="phone-empty phone-empty-filter">${uiIcon('search')}<h3>没有匹配的号码</h3><button type="button" class="secondary-button" data-phone-reset>清除筛选</button></div>`}
    </section></div>`;
}

/** 手机套餐汇总：给「虚拟资产」页复用，保证两处口径一致（月费只算一次）。 */
export function phonePlans(state) {
  const plans = new Map();
  for (const row of state.phones || []) {
    const key = String(row.planGroup || '').trim();
    if (!key) continue;
    if (!plans.has(key)) plans.set(key, { name: key, carrier: row.carrier || inferCarrier(row.number), cost: Number(row.planCost) || 0, numbers: [], active: 0 });
    const plan = plans.get(key);
    plan.numbers.push(row.number);
    if (row.status === 'active') plan.active += 1;
    if (!plan.cost) plan.cost = Number(row.planCost) || 0;
  }
  return [...plans.values()];
}

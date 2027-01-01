import {benefitPeriod,benefitQuantity,redeemableBenefit,formatMoney,formatCompact,roundMoney} from './model.js?v=20270101.12';
import {financeDay,addFinanceDays} from './recurrence.js?v=20270101.12';
import {recordCSV} from './record-tools.js?v=20270101.12';
import {starterHTML} from './record-scenes.js?v=20270101.12';
import {BENEFIT_SCENES} from './attention-rules.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const modes=[['all','全部'],['usable','可使用'],['soon','即将到期'],['empty','已用完'],['expired','已过期']];
const normalize=s=>String(s??'').trim().normalize('NFKC').toLowerCase();
const sum=(rows,key)=>roundMoney(rows.reduce((n,r)=>n+r[key],0));

export function benefitReport(state,filters={},today=financeDay()){
  const month=today.slice(0,7), end=addFinanceDays(today,30);
  const history=new Map(),accounts=new Map(state.accounts.map(r=>[r.id,r]));
  const current=[];
  for(const row of state.logs){
    if(row.kind!=='benefitRedemption'||!row.occurredAt)continue;
    const day=financeDay(row.occurredAt);
    if(day>today)continue;
    for(const entry of row.entries){
      if(!entry.benefitID||!(entry.quantityDelta<0))continue;
      const id=entry.benefitID;
      const line={day,id:row.id,quantity:-entry.quantityDelta,title:row.title,time:Date.parse(row.occurredAt)};
      if(!history.has(id))history.set(id,[]);
      history.get(id).push(line);
      if(day.startsWith(month))current.push(line);
    }
  }
  const all=(state.benefits||[]).map(item=>{
    const {expires,expired,nextReset}=benefitPeriod(item,today);
    const linked=accounts.get(item.linkedAccountID);
    const owner=linked?[linked.name,linked.lastFour&&!linked.name?.includes(linked.lastFour)?'尾号 '+linked.lastFour:''].filter(Boolean).join(' · '):'';
    const quantity=expired?benefitQuantity(state,item.id,today):redeemableBenefit(state,item,today);
    const value=roundMoney(quantity*Number(item.unitValue||0));
    const usable=!expired&&quantity>0;
    const soon=!!(usable&&expires&&expires<=end);
    const status=expired?'已过期':!quantity?'已用完':soon?expires===today?'今天到期':'即将到期':'可使用';
    const uses=(history.get(item.id)||[]).sort((a,b)=>b.time-a.time);
    return {item,owner,expires,expired,nextReset,quantity,value,usable,soon,status,uses,monthly:sum(uses.filter(r=>r.day.startsWith(month)),'quantity')};
  }).sort((a,b)=>Number(b.usable)-Number(a.usable)||Number(a.expired)-Number(b.expired)||
    (a.expires||'9999-12-31').localeCompare(b.expires||'9999-12-31')||a.item.name.localeCompare(b.item.name,'zh-CN'));
  const lists={all,usable:all.filter(r=>r.usable),soon:all.filter(r=>r.soon),empty:all.filter(r=>!r.expired&&!r.quantity),expired:all.filter(r=>r.expired)};
  const filter=Object.hasOwn(lists,filters.filter)?filters.filter:'all',query=filters.query||'';
  const rows=lists[filter].filter(r=>[r.item.name,r.item.category,r.owner,...(r.item.travelRule?.locations||[])].some(v=>normalize(v).includes(normalize(query))));
  return {filter,query,rows,lists,monthly:sum(current,'quantity'),total:sum(lists.usable,'quantity'),value:sum(lists.usable,'value')};
}

export function benefitCSV({rows}){
  return recordCSV({columns:['名称','类型','关联账户','状态','总次数 / 每期','剩余次数','本月使用','单次参考价值','当前可用价值','有效期至','重置周期','下次重置'],
    rows,cell:r=>[r.item.name,r.item.category,r.owner,r.status,r.item.openingQuantity,r.quantity,r.monthly,r.item.unitValue,r.usable?r.value:0,r.expires,r.item.resetCycle,r.nextReset]});
}

function benefitCard(r,writable){
  const {item,owner,expires,nextReset,quantity,uses,status,usable}=r;
  const id=esc(item.id),rule=item.travelRule;
  const travel=rule?.scene&&rule.scene!=='none'&&BENEFIT_SCENES[rule.scene];
  const icon=travel?rule.scene==='rail'?'train':'travel':'ticket';
  const latest=uses.length?`<details><summary>核销记录 · ${uses.length} 笔</summary>
    ${uses.map(entry=>`<button type="button" data-log-id="${esc(entry.id)}"><time>${entry.day}</time><span>${esc(entry.title)}</span><strong>${entry.quantity} 次</strong>${uiIcon('chevron')}</button>`).join('')}</details>`:'';
  return `<article class="bd-ticket" data-benefit-card="${id}" tabindex="-1" data-state="${r.expired?'expired':r.soon?'soon':!quantity?'empty':'usable'}">
    <header><i>${uiIcon(icon)}</i><div><h3>${esc(item.name)}</h3><p>${esc([item.category,owner].filter(Boolean).join(' · '))}</p></div><span>${status}</span></header>
    <div class="bd-balance"><strong>${r.expired?'过期余量':'剩余'} ${quantity} <small>/ ${item.openingQuantity} 次</small></strong><span>${expires?expires+' 到期':'长期有效'}</span></div>
    <div class="bd-meter" aria-hidden="true"><i style="width:${item.openingQuantity>0?Math.min(100,quantity/item.openingQuantity*100):0}%"></i></div>
    <div class="bd-details"><span>单次 ${formatMoney(item.unitValue||0)}</span>
      ${r.monthly?`<span>本月已用 ${r.monthly} 次</span>`:''}
      ${nextReset?`<span>${nextReset} 重置</span>`:!r.expired?`<span>${esc(item.resetCycle||'不重置')}</span>`:''}</div>
    ${travel?`<p class="bd-travel">${esc(travel)} · ${esc((rule.locations||[]).join('、')||'未指定站点')} · ${rule.verified?'规则已核对':'规则待核对'}</p>`:''}
    ${writable?`<footer>${usable?`<button class="primary-button" data-redeem-benefit="${id}">用 1 次</button>`:''}
      ${Number(item.openingQuantity)>0&&quantity>0?`<button class="secondary-button" data-benefit-custom="${id}">${usable?'登记核销':'补记历史'}</button>`:''}
      <button class="link-button" data-edit-record="${id}" data-record-type="benefit">编辑</button></footer>`:''}
    ${latest}</article>`;
}

export function benefitDesk(state,filters,writable){
  const {rows,lists,filter,query,monthly,total,value}=benefitReport(state,filters);
  if(!lists.all.length)return {metrics:'',side:'',content:starterHTML({tone:'perks',title:'登记能使用的权益',note:'记录使用次数、有效期和重置周期。贵宾厅可按站点和旅行计划匹配。',options:[
    {icon:'train',label:'高铁贵宾厅',hint:'填写车站和使用规则',attrs:'data-benefit-template="rail"'},
    {icon:'travel',label:'机场贵宾厅',hint:'添加机场与预约时间',attrs:'data-benefit-template="flight"'},
    {icon:'ticket',label:'生活券与其他',hint:'餐饮、饮品或其他服务',attrs:'data-benefit-template="none"'}
  ]})};
  const stats=[['可用次数',total+' 次',lists.usable.length+' 项权益'],['剩余参考价值',formatCompact(value),'不计入净资产'],['30 天内到期',lists.soon.length+' 项','含到期当日'],['本月已核销',monthly+' 次','按实际使用日']];
  const content=`<div class="bd-tools">
      <input type="search" data-benefit-search aria-label="搜索权益" placeholder="搜索权益、账户、站点" value="${esc(query)}">
      <select data-benefit-filter aria-label="权益状态">${modes.map(([key,label])=>`<option value="${key}" ${key===filter?'selected':''}>${label} · ${lists[key].length}</option>`).join('')}</select>
      <button class="secondary-button" data-benefit-export ${!rows.length?'disabled':''}>导出 CSV</button></div>
    ${rows.length?`<div class="bd-grid">${rows.map(r=>benefitCard(r,writable)).join('')}</div>`:`<div class="asset-no-results"><h3>没有符合条件的权益</h3><button class="secondary-button" data-benefit-reset>清除筛选</button></div>`}`;
  const due=lists.soon;
  const renewing=lists.all.filter(r=>r.nextReset&&!r.expired).sort((a,b)=>a.nextReset.localeCompare(b.nextReset));
  const group=(title,list,key)=>list.length?`<section><h3>${title}</h3>${list.slice(0,5).map(r=>`<button data-benefit-jump="${esc(r.item.id)}"><span>${esc(r.item.name)}</span><time>${r[key]}</time></button>`).join('')}</section>`:'';
  const side=`<div class="bd-side">${group('即将到期',due,'expires')}${group('下次重置',renewing,'nextReset')}
    ${lists.all.some(r=>r.item.travelRule?.scene&&r.item.travelRule.scene!=='none')?' <a href="#travel">查看旅行计划 '+uiIcon('chevron')+'</a>':''}
    ${lists.all.some(r=>r.item.linkedAccountID)?'<a href="#cards-strategy">查看信用卡权益回收 '+uiIcon('chevron')+'</a>':''}
    <a href="#notifications">查看待办与提醒 ${uiIcon('chevron')}</a></div>`;
  return {metrics:stats.map(([title,figure,note])=>`<article class="bd-metric"><span>${title}</span><strong>${figure}</strong><small>${note}</small></article>`).join(''),content,side};
}

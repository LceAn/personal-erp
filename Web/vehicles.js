import {recordSelection,recordToolbar} from './record-tools.js?v=20270101.12';
import { financeDay } from './recurrence.js?v=20270101.12';
import { VEHICLE_ENERGY, VEHICLE_COST_TYPES } from './life-model.js?v=20270101.12';
import { formatMoney } from './model.js?v=20270101.12';
import { uiIcon } from './icons.js?v=20270101.12';
import { esc } from './life.js?v=20270101.12';
import { presetAttrs, templatesHTML } from './record-scenes.js?v=20270101.12';
import { VEHICLE_PLATE_STYLES, vehiclePlate } from './vehicle-plates.js?v=20270101.12';

const periods=[['all','全部记录'],['month','本月'],['year','本年']];
const typeIcons={fuel:'wallet',maintenance:'sliders',insurance:'shield',parking:'grid',toll:'target',fine:'bell',inspection:'calendar',wash:'sparkles',other:'file'};
const typeLabel=key=>VEHICLE_COST_TYPES[key]||'其他';
const energyLabel=vehicle=>VEHICLE_ENERGY[vehicle.energy]||'类型待补';
const bike=vehicle=>vehicle.energy==='human'||/自行车|公路车|山地车|砾石|单车|\bbike\b/iu.test(vehicle.title||'');
const vehicleIcon=vehicle=>bike(vehicle)?'bike':'car';
const sum=costs=>costs.reduce((total,row)=>total+Number(row.amount||0),0);
const stat=(label,value,detail,icon)=>`<article class="card garage-stat"><span>${uiIcon(icon)}</span><div><small>${label}</small><strong>${value}</strong><p>${detail}</p></div></article>`;

function garageSelector(vehicles,selected){
  const button=(id,title,secondary,icon,active)=>`<button type="button" data-garage-vehicle="${esc(id)}" aria-pressed="${active}">
    <span class="garage-selector-icon">${uiIcon(icon)}</span><span><strong>${esc(title)}</strong><small>${esc(secondary)}</small></span>${uiIcon('chevron')}</button>`;
  return `<aside class="card garage-sidebar" aria-label="选择车辆"><header><h2>我的车库</h2><button type="button" class="secondary-button garage-add" data-life-add="vehicle" data-primary-inline aria-label="新增车辆">${uiIcon('plus')}<span>新增车辆</span></button></header>
    <div class="garage-vehicle-list">${button('all','全部车辆',vehicles.length+' 辆车','grid',!selected)}${vehicles.map(vehicle=>button(vehicle.id,vehicle.title,[energyLabel(vehicle),vehicle.plate].filter(Boolean).join(' · '),vehicleIcon(vehicle),selected?.id===vehicle.id)).join('')}</div></aside>`;
}

function garagePlateHTML(plate){
  const {style,original,number,parts,compact}=plate;
  const heading=style==='shanghai-ebike'?'<span class="garage-plate-heading">上海电动自行车</span>':'';
  const digits=parts
    ? `<span>${esc(parts[0])}</span><i class="garage-plate-divider"></i><span>${esc(parts[1])}</span>`
    : esc(number);
  return `<div class="garage-plate-wrap"><div class="garage-plate" data-plate-style="${style}" role="img" aria-label="${esc(style==='plain'?'车牌号':VEHICLE_PLATE_STYLES[style])} ${esc(original)}">
    <div class="garage-plate-content" aria-hidden="true">${heading}<span class="garage-plate-number${parts||compact?'':' is-unformatted'}">${digits}</span></div>
  </div></div>`;
}

function garageHero(vehicles,selected,costs){
  const plate=vehiclePlate(selected);
  const mileage=Number(selected?.mileageKm||0);
  const facts=selected?[
    selected.purchaseDate&&['购入日期',financeDay(selected.purchaseDate)],
    Number(selected.purchasePrice)>0&&['购入价',formatMoney(selected.purchasePrice)],
    ['当前里程',mileage?mileage.toLocaleString('zh-CN')+' 公里':'待录入'],
    mileage&&costs.length&&['每公里费用（估算）',formatMoney(sum(costs)/mileage)],
  ].filter(Boolean):[];
  return `<section class="garage-hero${!selected&&vehicles.every(bike)?' has-garage-photo':''}${plate?' has-plate':''}">
    ${plate?'':`<span class="garage-hero-mark" aria-hidden="true">${uiIcon(selected?vehicleIcon(selected):'car')}</span>`}
    <div class="garage-hero-copy"><span class="garage-hero-type">${esc(selected?energyLabel(selected):vehicles.length+' 辆车')}</span><h2>${esc(selected?.title||'车库总览')}</h2></div>
    ${plate?garagePlateHTML(plate):''}
    ${facts.length?`<dl class="garage-facts">${facts.map(([label,value])=>`<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`:''}
    <div class="garage-hero-actions"><button type="button" class="primary-button" data-life-add="vehicleCost">${uiIcon('plus')}记用车费用</button>${selected?`<button type="button" class="secondary-button" data-life-edit="vehicle" data-life-id="${esc(selected.id)}">编辑档案</button>`:''}</div>
  </section>`;
}

function garageExpenses(vehicles,selected,rows,period){
  const names=new Map(vehicles.map(vehicle=>[vehicle.id,vehicle.title]));
  return `<section class="card garage-expenses"><header class="garage-panel-heading"><div><h3>费用记录</h3><p>${rows.length} 笔 · ${formatMoney(sum(rows))}</p></div>
    <div class="garage-periods" role="group" aria-label="费用统计范围">${periods.map(([id,label])=>`<button type="button" data-garage-period="${id}" aria-pressed="${period===id}">${label}</button>`).join('')}</div></header>
    ${rows.length?`<ul class="garage-expense-list">${rows.map(row=>`<li><button class="garage-expense-row" type="button" data-life-edit="vehicleCost" data-life-id="${esc(row.id)}" aria-label="编辑费用 ${esc(row.title)}">
      <span class="garage-expense-icon" data-cost-type="${esc(row.costType)}">${uiIcon(typeIcons[row.costType]||'file')}</span>
      <span class="garage-expense-text"><strong>${esc(row.title)}</strong><small>${esc([financeDay(row.date),!selected&&(names.get(row.vehicleID)||'车辆未归档'),typeLabel(row.costType)].filter(Boolean).join(' · '))}</small></span>
      <b>${formatMoney(row.amount)}</b>${uiIcon('chevron')}</button></li>`).join('')}</ul>`:
      '<div class="garage-expense-empty"><p>这个范围内没有用车费用。</p><button class="secondary-button" type="button" data-life-add="vehicleCost">添加费用</button></div>'}
    <p class="garage-expense-caption">用车费用在这里单独统计。</p></section>`;
}

function garageBreakdown(rows){
  const total=sum(rows),types=new Map();
  for(const row of rows){
    const key=Object.hasOwn(VEHICLE_COST_TYPES,row.costType)?row.costType:'other';
    types.set(key,(types.get(key)||0)+Number(row.amount||0));
  }
  const parts=[...types].sort((a,b)=>b[1]-a[1]);
  return `<section class="card garage-breakdown"><header class="garage-panel-heading"><h3>费用构成</h3></header>${total>0?`<ul>${parts.map(([key,amount])=>`<li data-cost-type="${key}"><div><span>${typeLabel(key)}</span><strong>${formatMoney(amount)}</strong></div><span class="garage-bar" role="img" aria-label="占比 ${Math.round(amount/total*100)}%"><i style="width:${Math.min(100,Math.max(0,amount/total*100))}%"></i></span></li>`).join('')}</ul>`:'<p class="garage-breakdown-empty">有费用记录后显示分类占比。</p>'}</section>`;
}

export function vehiclesHTML(state,selection='all',period='all',today=financeDay(),opts={}){
  const vehicles=state.vehicles||[];
  if(!vehicles.length)return `<section class="garage-hero garage-onboarding has-garage-photo"><div class="garage-hero-copy"><h2>添加第一辆车</h2><p>建档后可记录充电、保养和停车等费用。</p></div><div class="garage-hero-actions"><button type="button" class="primary-button" data-life-add="vehicle" data-primary-inline>${uiIcon('plus')}新增车辆</button></div></section>${templatesHTML('家里有哪种车',[
    ['electric','纯电车','car','充电、保养和保险'],['fuel','燃油车','car','加油、保养和年检'],['hybrid','混动车','car','油电两种费用都能记'],['human','自行车','bike','配件、保养和骑行装备'],
  ].map(([energy,label,icon,hint])=>({icon,label,hint,attrs:presetAttrs('vehicle',{energy})})))}`;
  const selected=selection==='all'?null:vehicles.find(vehicle=>vehicle.id===selection);
  const costs=(state.vehicleCosts||[]).filter(row=>!selected||row.vehicleID===selected.id);
  const month=costs.filter(row=>String(row.date).startsWith(today.slice(0,7)));
  const year=costs.filter(row=>String(row.date).startsWith(today.slice(0,4)));
  const desk=recordSelection('vehicles',state,selection,{...opts,period},today),rows=desk.rows;
  return `<div class="garage-workspace">${garageSelector(vehicles,selected)}<div class="garage-main">
    ${garageHero(vehicles,selected,costs)}
    <section class="garage-stats" aria-label="用车费用概览">${stat('本月用车',formatMoney(sum(month)),month.length+' 笔记录','calendar')}${stat('本年用车',formatMoney(sum(year)),year.length+' 笔记录','chart')}${stat('累计用车',formatMoney(sum(costs)),costs.length+' 笔记录','wallet')}</section>
    ${selected?.notes?`<details class="card garage-notes"><summary>${uiIcon('file')}车辆备注</summary><p>${esc(selected.notes)}</p></details>`:''}
    ${costs.length?recordToolbar(desk):''}<div class="garage-costs">${garageExpenses(vehicles,selected,rows,period)}${garageBreakdown(rows)}</div>
  </div></div>`;
}

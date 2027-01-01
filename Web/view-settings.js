import {toEnglish} from './ui-copy.js?v=20270101.12';
import { RECORD_ORDERS } from './record-orders.js?v=20270101.12';
import { uiIcon } from './icons.js?v=20270101.12';
import { chinaHolidayYears } from './china-holidays.js?v=20270101.12';
import { calendarDateLabel, supportsLunar } from './calendar-labels.js?v=20270101.12';
import { financeDay, addFinanceDays } from './recurrence.js?v=20270101.12';

const select = (key,label,options,initial='all') => ({key,label,options,default:initial});
const toggle = (key,label,initial=true) => ({key,label,type:'check',default:initial});
const filter = options => select('defaultFilter','默认显示',options);
const summary = label => toggle('showSummary',label);
const group = (id,label,icon,fields) => ({
  id,label,icon,fields:RECORD_ORDERS[id]?[...fields,select('order','默认排序',RECORD_ORDERS[id],'default')]:fields
});
const poster = label => select('posterSource',label,{douban:'自动获取豆瓣图片',off:'仅用本地插画'},'douban');

export const INVENTORY_SORTS = {
  recent: '日期从新到旧', oldest: '日期从旧到新', daily: '日均成本从高到低',
  value: '价值从高到低', warranty: '保修到期由近到远', name: '名称顺序',
};

export const VIEW_CATEGORIES = [
  {label:'日常财务',groups:[
    group('calendar','全景日历','calendar',[
      select('dateStyle','主日期样式',{digits:'公历数字 · 21',chinese:'公历汉字 · 二十一',...(supportsLunar?{lunar:'农历 · 初九'}:{})},'digits'),
      ...(supportsLunar?[toggle('showLunar','公历下方显示农历',false)]:[]),
      toggle('showChinaHolidays','显示中国节假日',false),
      select('weekStart','一周从哪天开始',{'1':'星期一','0':'星期日'},'1'),
      filter({all:'全部事项',records:'已记录',plans:'计划与预计'}),
      toggle('showWeather','显示天气和温度'),toggle('showVitals','显示每日健康数据')]),
    group('character','角色档案','user',[summary('显示已穿戴数量和已点亮技能概览'),select('sort','背包排序',{quality:'按品质',recent:'最近添置',name:'按名称'},'quality'),select('mode','背包范围',{all:'全部物品',gear:'可穿戴',worn:'已穿戴'})]),
    group('achievements','成就系统','badge',[toggle('showNear','显示即将解锁的勋章'),select('status','勋章墙默认显示',{all:'全部',earned:'已获得',locked:'待解锁'})]),
    group('progress','时间与进度','target',[select('layout','日期布局',{auto:'电脑全年、手机按月',year:'全年热力图',month:'月历'},'auto'),summary('显示年度统计、进度环和还款进度条')]),
    group('assistant','工作台助手','chat',[toggle('showLogShortcut','显示 AI 记账日志入口')]),
    group('dashboard','财务总览','chart',[toggle('showQuick','显示快速记账面板'),toggle('showFlow','展开月度资金流向图',false),
      select('metric','趋势默认指标',{net:'净资产',cash:'现金'},'net'),select('days','趋势时间范围',{'30':'近 30 天','90':'近 90 天'},'30')]),
    group('notifications','待办与提醒','bell',[select('period','默认查看周期',{week:'本周',month:'本月'},'week')]),
  ]},
  {label:'收支与复盘',groups:[
    group('logs','收支账本','wallet',[select('sort','流水排序',{newest:'最新优先',oldest:'最早优先',amount:'金额最高'},'newest'),summary('显示所选范围收支汇总'),toggle('showScene','显示立体流水图')]),
    group('review','回顾','chart',[select('period','默认回顾周期',{week:'周回顾',month:'月度回顾',year:'年度回顾'},'month')]),
    group('income','年度收入','incoming',[toggle('openMonths','默认展开逐月汇总',false)]),
    group('budget-annual','年度预算','calendar',[summary('显示年度储蓄与预算指标')]),
    group('income-monthly','月度薪税','incoming',[summary('显示本月薪税指标')]),
    group('insights','收支分析','chart',[summary('显示收支指标摘要'),toggle('showFlow','默认展开资金流向图',false)]),
    group('budget','月度预算','target',[summary('显示月度预算摘要'),toggle('showScene','显示可拖动的立体预算图',false)])
  ]},
  {label:'账户与保障',groups:[
    group('assets','账户、实物与周期收支','box',[toggle('showAccountScene','展开账户抽屉',false),toggle('showInventoryScene','展开物品展示架',false),select('accountSort','账户明细默认排序',{value:'金额从高到低',name:'按名称'},'value'),select('inventoryLayout','实物资产布局',{list:'列表',cards:'卡片'},'list'),select('inventorySort','实物资产默认排序',INVENTORY_SORTS,'recent'),select('recurring','周期收支默认筛选',{all:'全部',income:'固定收入',expense:'固定支出与分期'})]),
    group('payments','支付方式','card',[toggle('showBalance','总览显示各类账户金额'),select('accountSort','储蓄卡与虚拟账户排序',{original:'登记顺序',name:'按名称',balance:'折合余额从高到低'},'original')]),
    group('cards-manage','卡片管理','card',[select('group','卡片默认分组',{bank:'按银行',status:'按状态',none:'不分组'},'bank')]),
    group('cards-billing','账单与还款','calendar',[toggle('showCalendar','显示还款日历')]),
    group('cards-strategy','用卡与权益','ticket',[toggle('showScore','显示权益评估面板')]),
    group('insurance','保险中心','shield',[filter({all:'全部保单',active:'生效中',lapsed:'停缴',expired:'已到期'})]),
    group('cards','信用卡总览','card',[summary('显示信用额度与待还摘要')]),
    group('investments','投资理财','chart',[summary('显示持仓与估值摘要')]),
    group('loans','贷款档案','wallet',[summary('显示贷款本息与还款进度摘要')])
  ]},
  {label:'资产与设备',groups:[
    group('digital','虚拟资产','cloud',[select('defaultTab','默认分区',{all:'资产概览',subscriptions:'订阅会员',phones:'手机号',rights:'授权与余额',purchases:'账单实付'})]),
    group('phones','虚拟资产 · 手机号','phone',[filter({all:'全部号码',active:'在用',attention:'待处理',missing:'费用待补',idle:'闲置',inactive:'已停用'}),toggle('maskNumbers','进入号码目录时隐藏完整号码',false)]),
    group('vehicles','车辆','car',[select('defaultPeriod','费用统计周期',{all:'全部时间',month:'本月',year:'本年'})]),
    group('network','网络拓扑','server',[toggle('showAddress','显示网络地址与网段')]),
    group('bot-list','元器件库存','chip',[select('defaultTab','打开插件时显示',{stock:'总库存',bom:'项目 BOM',shopping:'待购',history:'出入库'},'stock')])
  ]},
  {label:'兴趣与计划',groups:[
    group('travel','旅行','travel',[select('mapSource','默认底图',{overview:'离线地图',street:'街道地图'},'overview')]),
    group('games','游戏库','game',[select('layout','收藏布局',{grid:'封面墙',list:'列表'},'grid'),toggle('covers','加载 Steam 封面'),select('sort','游戏排序',{recent:'最近更新',cost:'开销最高',hours:'游玩最久',title:'按名称'},'recent')]),
    group('movies','影视','film',[filter({all:'全部',watched:'看过',wishlist:'想看',archived:'已归档'}),poster('影视海报'),select('order','片单排序',{latest:'最近观看',score:'我的高分',title:'片名排序'},'latest'),select('layout','片单布局',{grid:'海报墙',list:'列表'},'grid'),toggle('showDoubanRating','未打分时显示豆瓣评分')]),
    group('books','书架','book',[filter({all:'全部',reading:'在读',planned:'想读',completed:'读完',paused:'暂放',archived:'归档'}),poster('书籍封面'),select('layout','书架布局',{shelf:'立体书架',list:'列表'},'shelf')]),
    group('visions','愿景','target',[filter({all:'全部愿景',shopping:'购物愿望',subscription:'计划订阅',goal:'生活目标',experience:'想体验',archived:'归档'})]),
    group('hobbies','兴趣爱好','target',[summary('显示兴趣投入摘要'),
      select('order','默认排序',{recent:'最近活动',cost:'累计投入最高',month:'本月开销最高',name:'名称'},'recent'),
      filter({all:'全部状态',active:'进行中',paused:'已暂停',completed:'已完成'})])
  ]},
  {label:'工作台',groups:[
    group('status','运行状态','signal',[summary('显示服务探测摘要')]),
  ]},
  {label:'家庭事务',groups:[
    group('documents','证件档案','file',[
      select('layout','浏览方式',{list:'列表与详情',grid:'卡片浏览'},'list'),
      select('order','档案排序',{newest:'年份从新到旧',oldest:'年份从旧到新',expiry:'临近到期优先',name:'按名称排序'},'newest'),
      filter({all:'全部在册',identity:'个人证件',qualification:'资格与等级',competition:'赛事获奖',honor:'荣誉表彰',appointment:'聘书',due:'到期关注',archived:'已归档'}),
      toggle('preview','自动预览证书和奖项原件',true)
    ]),
    group('medications','药物管理','pill',[filter({all:'全部药物',active:'服用中',low:'该补药了',soon:'临近过期',expired:'已过期',finished:'暂停或停用'})]),
    group('health','健康医疗','health',[summary('显示就诊与报销摘要')]),
    group('pets','宠物','heart',[select('period','费用统计周期',{all:'全部时间',month:'本月',year:'本年'}),summary('显示宠物与开销摘要')]),
    group('donations','公益捐赠','heart',[summary('显示捐赠金额摘要')])
  ]}
];
export const VIEW_SETTING_GROUPS = VIEW_CATEGORIES.flatMap(c => c.groups);
export const settingsForView = view => ['payment-debit','payment-virtual','payment-meal'].includes(view)?'payments':view;
export const VIEW_SETTING_IDS = VIEW_SETTING_GROUPS.map(g => g.id);

function validated(field,value) {
  if (field.type==='check') return typeof value==='boolean'?value:field.default;
  return typeof value==='string' && Object.hasOwn(field.options,value)?value:field.default;
}
export function viewSetting(prefs,id,key) {
  const field = VIEW_SETTING_GROUPS.find(g=>g.id===id)?.fields.find(f=>f.key===key);
  if (!field) return undefined;
  if (id==='calendar' && key==='weekStart') return Number(prefs?.weekStart)===0?'0':'1';
  return validated(field,prefs?.viewSettings?.[id]?.[key]);
}
export function readViewSettings(stored={}) {
  const clean = {};
  for (const group of VIEW_SETTING_GROUPS) {
    const raw = stored.viewSettings?.[group.id] || {};
    for (const field of group.fields) {
      let value = raw[field.key];
      if(group.id==='calendar'&&['showWeather','showVitals'].includes(field.key))value??=stored[field.key];
      if(field.key==='defaultFilter'&&group.id==='visions'){
        if(value==='subscriptions')value='subscription';
        if(value==='goals')value='goal';
      }
      if(field.key==='defaultFilter'&&group.id==='documents'&&['soon','expired'].includes(value))value='due';
      if (group.id==='books' && value==='wishlist' && field.key==='defaultFilter') value='planned';
      if (group.id==='travel' && field.key==='mapSource') {
        value = value === 'route' ? 'street' : value ?? stored.travelMapSource;
      }
      if (field.key!=='weekStart' && value!==undefined) (clean[group.id] ||= {})[field.key] = validated(field,value);
    }
  }
  return clean;
}
export function setViewSetting(prefs,id,key,value) {
  const field = VIEW_SETTING_GROUPS.find(g=>g.id===id)?.fields.find(f=>f.key===key);
  if (!field) return;
  if (id==='calendar' && key==='weekStart') { prefs.weekStart=Number(validated(field,value)); return; }
  prefs.viewSettings ||= {};
  (prefs.viewSettings[id] ||= {})[key]=validated(field,value);
}
export function resetViewSettings(prefs,group) {
  for(const field of group.fields)setViewSetting(prefs,group.id,field.key,field.default);
}
const route = id => '#settings?tab=views&section='+id;
const esc = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const valueLabel=(field,value)=>field.type==='check'?(value?'开启':'关闭'):field.options[value];
const changedFields=(prefs,group)=>group.fields.filter(f=>viewSetting(prefs,group.id,f.key)!==f.default);
const normalize=text=>String(text??'').normalize('NFKC').toLocaleLowerCase().trim();

const searchTerms=names=>normalize(names.flatMap(name=>[name,toEnglish(name)]).join(' '));
export function preferenceResults(prefs,query='',changedOnly=false){
  const words=normalize(query).split(/\s+/).filter(Boolean);
  return VIEW_CATEGORIES.flatMap(({label,groups})=>groups.flatMap(group=>{
    const fields=changedOnly?changedFields(prefs,group):group.fields;
    const index=searchTerms([group.label,label,...fields.flatMap(f=>[f.label,...Object.values(f.options||{})])]);
    if(!fields.length||!words.every(word=>index.includes(word)))return [];
    const matching=fields.filter(field=>words.some(word=>searchTerms([field.label,...Object.values(field.options||{})]).includes(word)));
    return [{label,group,fields:matching.length?matching:fields}];
  }));
}

export function preferenceResultsHTML(prefs,query,changedOnly){
  const groups=preferenceResults(prefs,query,changedOnly);
  const empty=changedOnly&&!query?'所有视图都在使用默认设置':'没有匹配的视图或设置项';
  return `<header><strong role="status">${groups.length?`找到 ${groups.length} 个视图`:empty}</strong><button type="button" class="link-button" data-vs-clear>返回全部</button></header>
    <div class="vs-hits">${groups.map(({group,fields,label})=>{
      const summary=fields.map(f=>f.label+' · '+valueLabel(f,viewSetting(prefs,group.id,f.key))).join('　');
      return `<a href="${route(group.id)}" data-vs-result="${group.id}"><span class="vs-icon">${uiIcon(group.icon)}</span>
        <span><small>${label}</small><strong>${group.label}</strong><span>${esc(summary)}</span></span>${uiIcon('chevron')}</a>`;
    }).join('')}</div>`;
}

function fieldHTML(prefs,group,field) {
  const value=viewSetting(prefs,group.id,field.key);
  const disabled=field.key==='showLunar' && viewSetting(prefs,'calendar','dateStyle')==='lunar';
  const attrs=`data-view-setting="${group.id}" data-view-key="${field.key}"`;
  const hint=disabled?'主日期已是农历，下方显示公历':field.key==='showChinaHolidays'?`放假与调休上班 · ${chinaHolidayYears} 年`:
    field.key==='showScene'&&group.id==='budget'?'配置收入和分配金额后可拖动调整':'';
  const edited=value!==field.default;
  return `<label class="vs-field"${edited?' data-modified':''}><span>${field.label}${hint?`<small>${hint}</small>`:''}
    ${edited?`<small class="vs-diff">默认 · ${valueLabel(field,field.default)}</small>`:''}</span>${field.type==='check'
    ? `<input type="checkbox" role="switch" ${attrs} ${value?'checked':''} ${disabled?'disabled':''}>`
    : `<select ${attrs}>${Object.entries(field.options).map(([k,v])=>`<option value="${k}" ${k===value?'selected':''}>${v}</option>`).join('')}</select>`}</label>`;
}
function preview(prefs) {
  const today=financeDay(),weekday=new Date(today+'T12:00:00Z').getUTCDay();
  const first=addFinanceDays(today,-((weekday-Number(viewSetting(prefs,'calendar','weekStart'))+7)%7));
  const cells=Array.from({length:7},(_,n)=>{
    const day=addFinanceDays(first,n);
    const {primary,secondary}=calendarDateLabel(day,viewSetting(prefs,'calendar','dateStyle'),viewSetting(prefs,'calendar','showLunar'));
    return `<div class="vs-date ${day===today?'today':''}"><small>周${'日一二三四五六'[new Date(day+'T12:00:00Z').getUTCDay()]}</small><b>${esc(primary)}</b>${secondary?`<span>${esc(secondary)}</span>`:''}</div>`;
  });
  return `<section class="vs-preview" aria-label="日历预览"><header><b>日历预览</b><time>${today}</time></header><div>${cells.join('')}</div></section>`;
}
export function viewSettingsHTML(prefs,selected='calendar'){
  const current=VIEW_SETTING_GROUPS.find(g=>g.id===selected)||VIEW_SETTING_GROUPS[0];
  const category=VIEW_CATEGORIES.find(c=>c.groups.includes(current));
  const changes=new Map(VIEW_SETTING_GROUPS.map(g=>[g,changedFields(prefs,g).length]));
  const changed=VIEW_SETTING_GROUPS.filter(g=>changes.get(g)).length;
  const badge=g=>changes.get(g)?`<span class="vs-dot" aria-label="已调整 ${changes.get(g)} 项"></span>`:'';
  return `<div class="vs-shell">
    <div class="vs-tools">
      <label>${uiIcon('search')}<input type="search" maxlength="80" data-vs-search aria-label="搜索视图偏好" placeholder="搜索视图或设置，如 农历、排序、余额" autocomplete="off"></label>
      <button type="button" class="secondary-button" data-vs-modified aria-pressed="false">已调整 <b>${changed}</b></button>
    </div>
    <section class="vs-results" data-vs-results aria-label="查找视图偏好" hidden></section>
    <div class="vs-browse" data-vs-browse>
      <nav class="vs-categories" aria-label="视图设置分类">${VIEW_CATEGORIES.map(c=>`<a href="${route(c===category?current.id:c.groups[0].id)}" ${c===category?'aria-current="true"':''}>${c.label}</a>`).join('')}</nav>
      <div class="vs-compact">
        <select aria-label="视图类别" data-vs-jump>${VIEW_CATEGORIES.map(c=>`<option value="${route(c.groups[0].id)}" ${c===category?'selected':''}>${c.label}</option>`).join('')}</select>
        <select aria-label="选择视图" data-vs-jump>${category.groups.map(g=>`<option value="${route(g.id)}" ${g===current?'selected':''}>${g.label}</option>`).join('')}</select>
      </div>
      <nav class="vs-picker" aria-label="选择视图">${category.groups.map(g=>`<a href="${route(g.id)}" ${g===current?'aria-current="page"':''}>${uiIcon(g.icon)}<span>${g.label}</span>${badge(g)}</a>`).join('')}</nav>
      <section class="vs-editor" data-view-settings="${current.id}">
        <header><span class="vs-icon">${uiIcon(current.icon)}</span><h2>${current.label}</h2><a href="#${current.id}" class="vs-open">打开视图${uiIcon('chevron')}</a></header>
        ${current.id==='calendar'?preview(prefs):''}
        <div class="vs-fields">${current.fields.map(f=>fieldHTML(prefs,current,f)).join('')}</div>
        ${current.id==='calendar'?`<section class="vs-data-source"><div><b>天气与健康数据</b><small data-calendar-source></small></div>
          <button type="button" data-vitals-open class="secondary-button">设置城市与导入</button>
          <a class="link-button" href="#settings?tab=integrations&amp;section=apple">连接 iPhone</a></section>`:''}
        <footer><span>${changes.get(current)?`已调整 ${changes.get(current)} 项 · 此浏览器`:'当前使用默认设置'}</span>
          <button type="button" data-reset-view="${current.id}" ${changes.get(current)?'':'disabled'}>恢复默认</button></footer>
      </section>
    </div>
  </div>`;
}

// 搜索时保留编辑区域，输入框不会随筛选失焦；视图仍通过统一路由打开。
export function bindViewPreferences(host,getPreferences){
  const el=key=>host.querySelector('[data-vs-'+key+']');
  function showResults(clear=false){
    const search=el('search'),modified=el('modified');
    if(!search||!modified)return;
    if(clear){search.value='';modified.setAttribute('aria-pressed','false');}
    const changedOnly=modified.getAttribute('aria-pressed')==='true';
    const active=Boolean(search.value.trim())||changedOnly;
    el('browse').hidden=active;
    el('results').hidden=!active;
    el('results').innerHTML=active?preferenceResultsHTML(getPreferences(),search.value.trim(),changedOnly):'';
  }
  host.addEventListener('input',event=>{if(event.target.matches('[data-vs-search]'))showResults();});
  host.addEventListener('click',event=>{
    const button=event.target.closest('[data-vs-modified]');
    if(button){button.setAttribute('aria-pressed',String(button.getAttribute('aria-pressed')!=='true'));showResults();return;}
    if(event.target.closest('[data-vs-clear]')){showResults(true);el('search').focus();return;}
    const result=event.target.closest('[data-vs-result]');
    if(result&&result.hash===location.hash){event.preventDefault();showResults(true);host.querySelector('[data-view-key]')?.focus();}
  });
  host.addEventListener('keydown',event=>{
    if(!event.target.matches('[data-vs-search]'))return;
    if(event.key==='Escape'){event.preventDefault();showResults(true);}
    if(event.key==='Enter'){event.preventDefault();host.querySelector('[data-vs-result]')?.click();}
  });
  host.addEventListener('change',event=>{if(event.target.matches('[data-vs-jump]'))location.hash=event.target.value;});
}

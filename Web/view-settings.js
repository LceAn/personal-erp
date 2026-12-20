import { uiIcon } from './icons.js?v=20261220.6';
import { chinaHolidayYears } from './china-holidays.js?v=20261220.6';
import { calendarDateLabel, supportsLunar } from './calendar-labels.js?v=20261220.6';
import { financeDay, addFinanceDays } from './recurrence.js?v=20261220.6';

const select = (key,label,options,initial='all') => ({key,label,options,default:initial});
const toggle = (key,label,initial=true) => ({key,label,type:'check',default:initial});
const filter = options => select('defaultFilter','默认显示',options);
const summary = label => toggle('showSummary',label);
const group = (id,label,icon,fields) => ({id,label,icon,fields});
const poster = label => select('posterSource',label,{douban:'自动获取豆瓣图片',off:'仅显示占位图'},'douban');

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
    group('character','角色档案','user',[summary('显示装备与技能摘要')]),
    group('achievements','成就系统','badge',[toggle('showNear','显示「最接近达成」提示')]),
    group('progress','时间与进度','target',[summary('显示年度与还款进度摘要')]),
    group('assistant','工作台助手','chat',[toggle('showLogShortcut','显示 AI 记账日志入口')]),
    group('dashboard','财务总览','chart',[toggle('showQuick','显示快速记账面板')]),
    group('notifications','待办与提醒','bell',[select('period','默认查看周期',{week:'本周',month:'本月'},'week')]),
  ]},
  {label:'收支与复盘',groups:[
    group('logs','收支账本','wallet',[select('sort','流水排序',{newest:'最新优先',oldest:'最早优先',amount:'金额最高'},'newest'),summary('显示所选范围收支汇总')]),
    group('review','回顾','chart',[select('period','默认回顾周期',{week:'本周',month:'本月',year:'本年'},'month')]),
    group('income','年度收入','incoming',[toggle('openMonths','默认展开逐月汇总',false)]),
    group('budget-annual','年度预算','calendar',[summary('显示年度储蓄与预算指标')]),
    group('income-monthly','月度薪税','incoming',[summary('显示本月薪税指标')]),
    group('insights','收支分析','chart',[summary('显示收支指标摘要')]),
    group('budget','月度预算','target',[summary('显示月度预算摘要')])
  ]},
  {label:'账户与保障',groups:[
    group('assets','账户、实物与周期收支','box',[select('accountSort','账户明细默认排序',{value:'金额从高到低',name:'按名称'},'value'),select('inventoryLayout','实物资产布局',{list:'列表',cards:'卡片'},'list'),select('inventorySort','实物资产默认排序',INVENTORY_SORTS,'recent'),select('recurring','周期收支默认筛选',{all:'全部',income:'固定收入',expense:'固定支出与分期'})]),
    group('payments','支付方式','card',[toggle('showBalance','总览显示各类账户金额'),select('accountSort','储蓄卡与虚拟账户排序',{original:'登记顺序',name:'按名称',balance:'折合余额从高到低'},'original')]),
    group('cards-manage','卡片管理','card',[select('group','卡片默认分组',{bank:'按银行',status:'按状态',none:'不分组'},'bank')]),
    group('cards-billing','账单与还款','calendar',[toggle('showCalendar','显示还款日历')]),
    group('cards-strategy','用卡与权益','ticket',[toggle('showScore','显示权益评估面板')]),
    group('insurance','保险中心','shield',[filter({all:'全部保单',active:'生效中',lapsed:'停缴',expired:'已到期'})]),
    group('cards','信用卡总览','card',[summary('显示信用额度与待还摘要')]),
    group('investments','投资理财','chart',[summary('显示持仓与估值摘要')]),
    group('loans','贷款档案','wallet',[summary('显示贷款与月供摘要')])
  ]},
  {label:'资产与设备',groups:[
    group('digital','虚拟资产','cloud',[select('defaultTab','默认分区',{all:'资产概览',subscriptions:'订阅会员',rights:'授权与余额',purchases:'账单实付'})]),
    group('vehicles','车辆','car',[select('defaultPeriod','费用统计周期',{all:'全部时间',month:'本月',year:'本年'})]),
    group('phones','手机号','device',[filter({all:'全部号码',active:'在用',attention:'待处理',idle:'闲置',inactive:'已停用'})]),
    group('network','网络拓扑','server',[toggle('showAddress','显示网络地址与网段')])
  ]},
  {label:'兴趣与计划',groups:[
    group('travel','旅行','travel',[select('mapSource','默认底图',{overview:'离线地图',street:'街道地图'},'overview')]),
    group('games','游戏库','game',[select('layout','收藏布局',{grid:'封面墙',list:'列表'},'grid'),toggle('covers','加载 Steam 封面'),select('sort','游戏排序',{recent:'最近更新',cost:'开销最高',hours:'游玩最久',title:'按名称'},'recent')]),
    group('movies','电影','film',[filter({all:'全部',watched:'看过',wishlist:'想看',archived:'已归档'}),poster('电影海报'),toggle('showDoubanRating','未打分时显示豆瓣评分')]),
    group('books','书架','book',[filter({all:'全部',reading:'在读',planned:'想读',completed:'读完',paused:'暂放',archived:'归档'}),poster('书籍封面')]),
    group('visions','愿景','target',[filter({all:'全部愿景',shopping:'购物愿望',subscriptions:'计划订阅',goals:'生活目标',archived:'归档'})]),
    group('hobbies','兴趣爱好','target',[summary('显示兴趣投入摘要')])
  ]},
  {label:'工作台',groups:[
    group('status','服务状态','signal',[summary('显示服务探测摘要')]),
  ]},
  {label:'家庭事务',groups:[
    group('documents','证件档案','file',[filter({all:'全部证件',soon:'90 天内到期',expired:'已过期',valid:'长期有效'})]),
    group('medications','药物管理','pill',[filter({all:'全部药物',active:'服用中',low:'该补药了',soon:'临近过期',expired:'已过期',finished:'已停用'})]),
    group('health','健康医疗','health',[summary('显示就诊与报销摘要')]),
    group('pets','宠物','heart',[summary('显示宠物与开销摘要')]),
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
function fieldHTML(prefs,group,field) {
  const value=viewSetting(prefs,group.id,field.key);
  const disabled=field.key==='showLunar' && viewSetting(prefs,'calendar','dateStyle')==='lunar';
  const attrs=`data-view-setting="${group.id}" data-view-key="${field.key}"`;
  return `<label class="vs-field"><span>${field.label}${disabled?'<small>农历为主日期时，下方显示公历。</small>':field.key==='showChinaHolidays'?`<small>放假与调休上班 · ${chinaHolidayYears} 年</small>`:''}</span>${field.type==='check'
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
export function viewSettingsHTML(prefs,selected='calendar') {
  const current=VIEW_SETTING_GROUPS.find(g=>g.id===selected)||VIEW_SETTING_GROUPS[0];
  const category=VIEW_CATEGORIES.find(c=>c.groups.includes(current));
  const customized=current.fields.some(f=>viewSetting(prefs,current.id,f.key)!==f.default);
  return `<div class="vs-shell"><nav class="vs-categories" aria-label="视图设置分类">${VIEW_CATEGORIES.map(c=>`<a href="${route(c===category?current.id:c.groups[0].id)}" ${c===category?'aria-current="true"':''}>${c.label}</a>`).join('')}</nav>
    <nav class="vs-picker" aria-label="选择视图">${category.groups.map(g=>`<a href="${route(g.id)}" ${g===current?'aria-current="page"':''}>${uiIcon(g.icon)}${g.label}</a>`).join('')}</nav>
    <section class="vs-editor" data-view-settings="${current.id}"><header><div class="vs-icon">${uiIcon(current.icon)}</div><h2>${current.label}</h2><a href="#${current.id}" class="vs-open">打开视图 ↗</a></header>
    ${current.id==='calendar'?preview(prefs):''}
    <div class="vs-fields">${current.fields.map(f=>fieldHTML(prefs,current,f)).join('')}</div>
    ${current.id==='calendar'?`<section class="vs-data-source"><div><b>天气与健康数据</b><small data-calendar-source></small></div>
      <button type="button" data-vitals-open class="secondary-button">设置城市与导入</button>
      <a class="link-button" href="#settings?tab=integrations&amp;section=apple">连接 iPhone ↗</a></section>`:''}
    <footer><span>偏好保存在此浏览器</span><button type="button" data-reset-view="${current.id}" ${customized?'':'disabled'}>恢复此视图默认值</button></footer></section></div>`;
}

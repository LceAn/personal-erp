import {toEnglish} from './ui-copy.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';
import {WORKSPACE_VIEWS,WORKSPACE_GROUPS,workspacePage,workspaceHash} from './workspace.js?v=20270101.12';

// Tasks share a home in the sidebar; page-local tabs retain detailed controls.
export const NAVIGATION_GROUPS = [
  {id:'finance',label:'收支与复盘',icon:'wallet',description:'账本、薪税、预算与回顾',items:[
    {id:'ledger',label:'收支账本',view:'logs',badge:true},
    {id:'income',label:'收入与薪税',view:'income',views:['income','income-monthly']},
    {id:'recurring',label:'周期收支',view:'assets',tab:'commitments'},
    {id:'budget',label:'月度预算',view:'budget'},
    {id:'annual',label:'年度预算',view:'budget-annual'},
    {id:'analysis',label:'收支分析',view:'insights'},
    {id:'review',label:'回顾',view:'review'},
  ]},
  {id:'wealth',label:'账户与保障',icon:'shield',description:'资金、负债、保险与权益',items:[
    {id:'accounts',label:'账户明细',view:'assets',tab:'accounts'},
    {id:'payments',label:'支付方式',view:'payments',views:['payments','payment-debit','payment-virtual','payment-meal','cards','cards-manage','cards-billing','cards-strategy']},
    {id:'investments',label:'投资理财',view:'investments'},
    {id:'loans',label:'贷款档案',view:'loans'},
    {id:'insurance',label:'保险中心',view:'insurance'},
    {id:'security',label:'社保公积金',view:'assets',tab:'security'},
    {id:'benefits',label:'生活权益',view:'assets',tab:'benefits'},
  ]},
  {id:'inventory',label:'资产与设备',icon:'box',description:'实物、数字资产与家庭设备',items:[
    {id:'possessions',label:'实物资产',view:'assets',tab:'possessions'},
    {id:'digital',label:'虚拟资产',view:'digital',views:['digital','phones']},
    {id:'vehicles',label:'车辆',view:'vehicles'},
    {id:'network',label:'网络拓扑',view:'network'},
    {id:'bot-list',label:'元器件库存',view:'bot-list'},
  ]},
  {id:'life',label:'兴趣与计划',icon:'compass',description:'兴趣收藏、出行与愿景',items:[
    {id:'hobbies',label:'兴趣爱好',view:'hobbies'},
    {id:'games',label:'游戏库',view:'games'},
    {id:'movies',label:'影视',view:'movies'},
    {id:'books',label:'书架',view:'books'},
    {id:'travel',label:'旅行',view:'travel'},
    {id:'visions',label:'愿景',view:'visions'},
  ]},
  {id:'family',label:'家庭事务',icon:'home',description:'证件、健康、宠物与捐赠',items:[
    {id:'documents',label:'证件档案',view:'documents'},
    {id:'health',label:'健康医疗',view:'health'},
    {id:'medications',label:'药物管理',view:'medications'},
    {id:'pets',label:'宠物',view:'pets'},
    {id:'donations',label:'公益捐赠',view:'donations'},
  ]},
];
export function navigationSelection(view,context={}){
  if(view==='assets'&&['money','overview'].includes(context.tab))return navigationSelection('dashboard');
  if(view==='assets' && context.tab==='memberships')return navigationSelection('digital');
  for(const group of NAVIGATION_GROUPS)for(const item of group.items){
    if(!(item.views||[item.view]).includes(view))continue;
    if(view==='assets'&&item.tab!==(context.tab||'accounts'))continue;
    return {group:group.id,item:item.id};
  }
  return {group:['settings','about','activity','admin'].includes(view)?'system':'',item:view};
}
export const personalViews=['character','achievements','progress'];
const dailyIcons={calendar:'calendar',dashboard:'chart',notifications:'bell',assistant:'sparkles',progress:'clock',character:'person',achievements:'medal'};
export const PRIMARY_NAVIGATION=WORKSPACE_GROUPS.home.map(([view,label])=>({
  id:view,label,view,icon:dailyIcons[view],description:WORKSPACE_VIEWS[view].description,
}));
const details={
  'bot-list':['chip','BOT_list botlist BOM 电子元件 器件 零件 项目 待购 采购 领用 入库 补货 插件'],
  activity:['file','日志 机器人 模型 安全 审计 通知 记账 交互'],
  ledger:['wallet','流水 明细 记录 记账'],income:['incoming','工资 个税 税前 实发 年收入'],recurring:['repeat','固定收入 固定支出 每周 每月 分期'],budget:['target','月度 预算 储蓄'],annual:['calendar','年度 预算 计划'],analysis:['chart','消费 趋势 统计'],dashboard:['chart','净资产 总资产 资产总览 我的钱 现金余量 应急金 负债结构'],payments:['card','信用卡 储蓄卡 支付宝 微信'],accounts:['wallet','账户余额 核对 负余额 溢缴 银行 欠款 负债 校准'],possessions:['box','固资 物品 设备 购买'],insurance:['shield','保单 续保 保障'],loans:['bank','贷款 房贷 车贷'],investments:['trend','股票 基金 理财 持仓'],security:['badge','五险一金 缴费 公积金 基数 比例 社保'],benefits:['ticket','福利 贵宾室 次数 到期'],hobbies:['target','爱好 装备 课程'],games:['game','Steam Epic UPLAY 游戏 花费'],movies:['film','影视 电影 剧集 纪录片 看片 观影 评分 观后感 影单'],
  books:['book','阅读 读书 书架'],travel:['travel','行程 出行 旅行 预算'],visions:['sparkles','愿景 购物 心愿 计划'],vehicles:['car','车辆 用车 保养'],network:['router','局域网 设备 路由器 网络拓扑'],phones:['phone','手机号 号码 手机卡 SIM eSIM 电话 运营商 实体卡 虚拟卡 手机套餐 话费 通信费'],pets:['paw','宠物 养宠'],documents:['file','证件 护照 合同 到期 证书 获奖 资格 表彰 聘书 荣誉'],digital:['cloud','虚拟资产 软件 游戏 授权 订阅会员 自动续费 套餐 预付余额 云 域名 网盘 数字'],health:['health','医疗 就诊 报销 体检'],medications:['pill','药物 药品 吃药 用药 剂量 库存 过期 药箱'],donations:['heart','公益 捐款'],review:['archive','回顾 周回顾 月度回顾 年度回顾 月报 年报 复盘 年终总结'],
};
const enrich=(item,group)=>{
  const meta=workspacePage(item.view,{tab:item.tab}),[icon,keywords]=details[item.id]||[item.icon||'sliders',''];
  return {...item,group,icon:item.icon||icon,description:item.description||meta.description,aliases:keywords,keywords:`${item.label} ${group} ${meta.description} ${keywords}`,route:workspaceHash(item.view,{tab:item.tab})};
};

// ── 侧边栏「专注模式」 ─────────────────────────────────────────────
// 用户在 设置 · 侧边栏与视图 里关掉的模块，不再出现在侧边栏、移动端
// 全部功能、命令面板与关于页的功能地图里。数据本身不受影响，随时可恢复。
// 存的是 item.id 而不是 view：同一个 view 可能对应多个入口
// （assets 就被拆成 账户明细 / 实物资产 / 社保公积金 / 生活权益）。
const hiddenSet=(hidden=[])=>new Set(Array.isArray(hidden)?hidden.filter(value=>typeof value==='string'):[]);
export const NAVIGATION_ITEM_IDS=[
  ...PRIMARY_NAVIGATION.map(item=>item.id),
  ...NAVIGATION_GROUPS.flatMap(group=>group.items.map(item=>item.id)),
];
export function visiblePrimaryNavigation(hidden=[]){
  const set=hiddenSet(hidden);
  return PRIMARY_NAVIGATION.filter(item=>!set.has(item.id));
}
export function dailyHomeView(hidden=[],preferred='calendar'){
  const items=visiblePrimaryNavigation(hidden);
  return items.find(item=>item.view===preferred)?.view||items[0]?.view;
}
export function visibleNavigationGroups(hidden=[]){
  const set=hiddenSet(hidden);
  return NAVIGATION_GROUPS.map(group=>({...group,items:group.items.filter(item=>!set.has(item.id))}))
    .filter(group=>group.items.length);
}
// 使用场景预设：30 个勾选框对一个新用户来说是"配置转储"，
// 先给四个起点（记账为主 / 家庭资产 / 生活记录 / 极简），选完再微调。
// keep 为 null 表示全保留；其余为要保留的 item.id，未列出的即隐藏。
export const NAVIGATION_PRESETS=[
  {id:'money',label:'记账为主',description:'日常收支、预算与账户',keep:['calendar','dashboard','assistant','notifications','ledger','income','budget','accounts','payments']},
  {id:'wealth',label:'家庭资产',description:'资产、负债与保障权益',keep:['calendar','dashboard','notifications','accounts','payments','insurance','loans','investments','security','benefits','digital']},
  {id:'life',label:'生活记录',description:'兴趣、旅行与身体健康',keep:['calendar','dashboard','notifications','hobbies','games','books','travel','visions','vehicles','pets','documents','health','medications','donations','review']},
  {id:'minimal',label:'极简',description:'只留日历、总览与待办',keep:['calendar','dashboard','notifications']},
  {id:'tech',label:'技术 / 运维',description:'记账之外，重点管理网络与设备',keep:['calendar','dashboard','notifications','ledger','budget','accounts','payments','network','digital','bot-list']},
];
export function presetHidden(preset){
  if(!preset||!preset.keep)return [];
  return NAVIGATION_ITEM_IDS.filter(id=>!preset.keep.includes(id));
}

// 设置页需要「全部分组 + 条目 + 描述」，与侧边栏同源，避免两处各维护一份清单。
export function navigationCatalog(){
  return [
    {id:'primary',label:'日常财务',description:'日历、财务总览、待办与助手',items:PRIMARY_NAVIGATION.filter(item=>!personalViews.includes(item.id))},
    {id:'personal',label:'头像菜单',description:'角色档案、成就和时间进度',items:PRIMARY_NAVIGATION.filter(item=>personalViews.includes(item.id))},
    ...NAVIGATION_GROUPS.map(group=>({
      id:group.id,label:group.label,description:group.description,
      items:group.items.map(item=>({id:item.id,label:item.label,description:enrich(item,group.label).description})),
    })),
  ];
}

export function navigationDestinations({admin=false,hidden=[]}={}){
  const items=[...visiblePrimaryNavigation(hidden).map(item=>enrich(item,personalViews.includes(item.id)?'个人空间':'日常财务')),...visibleNavigationGroups(hidden).flatMap(group=>group.items.map(item=>enrich(item,group.label))),enrich({id:'settings',view:'settings',label:'设置',icon:'sliders'},'设置与帮助'),enrich({id:'activity',view:'activity',label:'日志中心',icon:'file'},'设置与帮助'),enrich({id:'about',view:'about',label:'关于与指南',icon:'book'},'设置与帮助')];
  const registered=new Set([...PRIMARY_NAVIGATION,...NAVIGATION_GROUPS.flatMap(group=>group.items)].map(item=>item.view));
  for(const group of NAVIGATION_GROUPS)for(const item of group.items)if(hidden.includes(item.id))for(const view of item.views||[])registered.add(view);
  for(const item of items)registered.add(item.view);
  for(const [view,meta] of Object.entries(WORKSPACE_VIEWS))if(!registered.has(view)&&(view!=='admin'||admin))items.push(enrich({id:view,view,label:meta.title,icon:view==='admin'?'shield':view==='phones'?'phone':'card'},meta.group));
  return items;
}
const englishAliases={
  documents:'documents id passport certificate credentials archive',cards:'payment methods wallets debit credit cards',logs:'ledger income expenses transactions',
  phones:'mobile SIM phone numbers',notifications:'alerts reminders tasks to do',calendar:'calendar planner',dashboard:'dashboard overview',
  income:'tax payroll salary',assistant:'assistant chat bot',trips:'travel trips map',assets:'assets inventory',about:'help guide welcome'
};
const searchNames=item=>[item.id,item.view,toEnglish(item.label),toEnglish(item.group),englishAliases[item.view]].filter(Boolean);
export function navigationMatches(item,query=''){
  const words=String(query).normalize('NFKC').toLocaleLowerCase('zh-CN').trim().split(/\s+/).filter(Boolean);
  const haystack=[item.label,item.keywords,item.description,toEnglish(item.description),...searchNames(item)].join(' ').normalize('NFKC').toLocaleLowerCase('zh-CN');
  return words.every(word=>haystack.includes(word));
}
export function navigationSearchScore(item,query=''){
  const normalize=value=>String(value||'').normalize('NFKC').toLocaleLowerCase('zh-CN');
  const words=normalize(query).trim().split(/\s+/).filter(Boolean),labels=[item.label,toEnglish(item.label)].map(normalize),aliases=normalize([item.aliases,...searchNames(item)].join(' '));
  return words.reduce((score,word)=>score+(labels.includes(word)?150:labels.some(label=>label.includes(word))?80:aliases.includes(word)?60:10),0);
}
const attrs=item=>`data-view="${item.view}"${item.tab?` data-asset-target="${item.tab}"`:''}`;

// The directory keeps individual deep links. The rail groups pages that already
// have their own workspace tabs, jumping to the first visible page in that group.
export const planningIDs=['budget','annual','analysis'];
export function railGroups(hidden=[]){
  return visibleNavigationGroups(hidden).map(group=>{
    const merged=group.items.filter(item=>planningIDs.includes(item.id));
    if(merged.length<2)return group;
    const first=merged[0];
    const entry={...first,label:merged.some(item=>item.id==='analysis')?'预算与分析':'预算管理',aliases:merged.map(i=>i.id)};
    return {...group,items:group.items.flatMap(item=>item===first?[entry]:merged.includes(item)?[]:[item])};
  });
}
export function sidebarNavigationHTML({hidden=[]}={}){
  const primary=visiblePrimaryNavigation(hidden).filter(item=>!personalViews.includes(item.id));
  const groups=railGroups(hidden);
  const daily=primary.length ? `<div class="rail-section rail-daily" aria-label="工作台" role="group">
    <p class="nav-label">工作台</p>
    ${primary.map(item=>`<button type="button" class="nav-item" data-rail-page="${item.id}" ${attrs(item)} aria-label="${item.label}">
      ${uiIcon(item.icon)}<span>${item.label}</span>
      ${item.id==='notifications'?'<span class="nav-badge" id="notification-count" hidden>0</span>':''}
    </button>`).join('')}
  </div>`:'';
  const modules=groups.length ? `<div class="rail-section" aria-label="分类管理" role="group">
    <p class="nav-label">分类管理</p>
    ${groups.map(group=>`<div class="nav-group" data-sidebar-group="${group.id}">
      <button type="button" class="nav-item" data-nav-toggle="${group.id}" aria-label="${group.label}" aria-expanded="false" aria-controls="nav-${group.id}">
        ${uiIcon(group.icon)}<span>${group.label}</span><span class="rail-disclosure">${uiIcon('chevron')}</span>
      </button>
      <div class="rail-drawer"><div class="nav-sub" id="nav-${group.id}" role="group" aria-label="${group.label}">
        ${group.items.map(item=>`<button type="button" class="nav-sub-item" data-nav-item="${item.id}" ${item.aliases?`data-rail-aliases="${item.aliases.join(' ')}"`:''} ${attrs(item)}>
          ${uiIcon(details[item.id]?.[0]||group.icon)}<span>${item.label}</span>
          ${item.badge?'<span class="nav-badge" id="nav-log-count" hidden></span>':''}
        </button>`).join('')}
      </div></div>
    </div>`).join('')}
  </div>`:'';
  return daily+modules;
}

export function mobileNavigationHTML({hidden=[]}={}){
  const primary=visiblePrimaryNavigation(hidden);
  const groups=visibleNavigationGroups(hidden);
  const button=(raw,group)=>{const item=enrich(raw,group);return `<button ${attrs(item)} data-feature-item="${item.id}"${item.id?` data-mobile-nav-item="${item.id}"`:''}${item.admin?' class="admin-only"':''}>${uiIcon(item.icon)}<span><strong>${item.label}</strong><small>${item.description}</small></span></button>`;};
  const section=(items,title)=>items.length?`<section class="mobile-more-section" data-feature-section><h2>${title}</h2><div class="mobile-more-grid">${items.map(item=>button(item,title)).join('')}</div></section>`:'';
  const personalSection=section(primary.filter(item=>personalViews.includes(item.id)),'个人空间');
  const primarySection=section(primary.filter(item=>!personalViews.includes(item.id)),'日常财务');
  return `<div class="mobile-more-title"><div><h2 id="feature-directory-title">全部功能</h2><p>按你要做的事，找到合适的入口。</p></div><button type="button" class="close-button" data-close-mobile-more aria-label="关闭全部功能">×</button></div><label class="feature-search">${uiIcon('search')}<input id="feature-search" type="search" autocomplete="off" maxlength="100" placeholder="搜索功能，如公积金、固定收入、旅行" aria-label="搜索全部功能" /></label><p id="feature-search-status" class="feature-search-status" role="status" aria-live="polite"></p><div class="feature-directory-groups">`+primarySection+groups.map(group=>`<details class="mobile-nav-category" data-mobile-category="${group.id}" data-feature-section open><summary>${uiIcon(group.icon)}<span><strong>${group.label}</strong><small>${group.description}</small></span><i aria-hidden="true">⌄</i></summary><div class="mobile-more-grid">${group.items.map(item=>button(item,group.label)).join('')}</div></details>`).join('')+personalSection+`<section class="mobile-more-section" data-feature-section><h2>设置与帮助</h2><div class="mobile-more-grid">${button({id:'settings',view:'settings',label:'设置',icon:'sliders'},'设置与帮助')}${button({id:'activity',view:'activity',label:'日志中心',icon:'file'},'设置与帮助')}${button({id:'about',view:'about',label:'关于与指南',icon:'book'},'设置与帮助')}${button({id:'admin',view:'admin',label:'管理控制台',admin:true,icon:'shield'},'设置与帮助')}</div></section></div><div class="feature-search-empty" id="feature-search-empty" hidden><strong>没有找到相关功能</strong><p>试试“信用卡”“会员”或“公积金”。</p><button class="secondary-button" data-clear-feature-search>查看全部功能</button></div>`;
}

// ── 首次定位：职业 / 角色 → 推荐的使用场景 ──────────────────
// 只做「推荐」不做强制：引导第二步仍可任选场景或全保留。
export const PROFILE_ROLES=[
  {id:'office',label:'上班族 / 打工人',recommend:'money'},
  {id:'family',label:'家庭主管 / 宝爸宝妈',recommend:'wealth'},
  {id:'freelance',label:'自由职业 / 创作者',recommend:'money'},
  {id:'owner',label:'创业者 / 生意人',recommend:'wealth'},
  {id:'student',label:'学生',recommend:'minimal'},
  {id:'retired',label:'退休 / 银发',recommend:'life'},
  {id:'tech',label:'IT / 运维 / 技术爱好者',recommend:'tech'},
  {id:'other',label:'其他 / 不便分类',recommend:null},
];
export function recommendedPreset(roleID){
  const role=PROFILE_ROLES.find(r=>r.id===roleID);
  return role?role.recommend||null:null;
}

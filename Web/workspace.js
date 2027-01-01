import { VIEW_SETTING_IDS } from './view-settings.js?v=20270101.12';
// Product navigation is shared by the sidebar, contextual navigation and URL history.
export const WORKSPACE_VIEWS = {
  calendar: { title: "全景日历", group: "日常财务", description: "按日期查看已记账的收支、计划和生活记录。", navigation:"home" },
  dashboard: { title: "财务总览", group: "日常财务", description: "查看净资产、月度收支、现金余量与负债结构。", navigation:"home" },
  assistant: { title:"工作台助手", group:"日常财务", description:"查询财务和生活档案、找到功能页面，或用一句话记账。", navigation:"home" },
  logs: { title: "收支账本", group: "收支与复盘", description: "记录与核对每一笔收入、支出和账户变动。" },
  income: { title: "年度收入", group: "收支与复盘", description: "全年工资实发、五险一金和个税累计，按年份查看。", navigation: "income" },
  "income-monthly": { title: "月度薪税", group: "收支与复盘", description: "工资实发、到账核对与个人、单位缴费，按月核对。", navigation: "income" },
  insights: { title: "收支分析", group: "收支与复盘", description: "从趋势、消费分类和现金变动，了解家庭收支。", navigation: "planning" },
  budget: { title: "月度预算", group: "收支与复盘", description: "制定储蓄与支出计划，对照实际记录跟进执行。", navigation: "planning" },
  "budget-annual": { title: "年度预算", group: "收支与复盘", description: "年度储蓄目标与收支节奏，按年对照月度执行。", navigation: "planning" },
  assets: { title: "账户明细", group: "账户与保障", description: "逐户核对余额、流水和折算汇率。" },
  payments: {title:'支付方式',group:'账户与保障',description:'管理银行卡、虚拟账户与饭卡。',navigation:'payments'},
  'payment-debit': {title:'储蓄卡',group:'账户与保障',description:'管理银行账户与存款，核对每笔收付。',navigation:'payments'},
  'payment-meal': {title:'饭卡',group:'账户与保障',description:'查看可用餐费、可退押金和每次用餐。',navigation:'payments'},
  'payment-virtual': {title:'虚拟账户',group:'账户与保障',description:'管理支付宝、微信等支付账户余额。',navigation:'payments'},
  cards: { title: "信用卡总览", group: "账户与保障", description: "额度、待还账单和到期提醒，集中查看。", navigation: "payments", subnavigation: "cards" },
  "cards-manage": { title: "卡片管理", group: "账户与保障", description: "维护卡片资料、共享额度与账单还款日。", navigation: "payments", subnavigation: "cards" },
  "cards-billing": { title: "账单与还款", group: "账户与保障", description: "按到期时间安排还款，跟进账单与分期进度。", navigation: "payments", subnavigation: "cards" },
  "cards-strategy": { title: "用卡与权益", group: "账户与保障", description: "查看账期、年费进度和已有权益的使用情况。", navigation: "payments", subnavigation: "cards" },
  insurance: { title: "保险中心", group: "账户与保障", description: "保单档案、年化保费与续保提醒，集中管理家庭保障。" },
  loans: { title: "贷款档案", group: "账户与保障", description: "管理房贷、车贷等贷款的原始本金、利率和月供。剩余本金读取关联账户余额。" },
  investments: { title: "投资理财", group: "账户与保障", description: "股票、基金与理财持仓快照，看清浮动盈亏。" },
  games: {title:"游戏库",group:"兴趣与计划",description:"跨平台管理游戏收藏、实际花费与游玩进度。"},
  hobbies: { title: "兴趣爱好", group: "兴趣与计划", description: "管理兴趣档案、活动、场馆卡券与开销。" },
  movies: { title: "影视", group: "兴趣与计划", description: "看过什么、给了几分，记下每一部的观后感。" },
  books: { title: "书架", group: "兴趣与计划", description: "从想读到读完，记录阅读进度、评分与笔记。" },
  travel: { title: "旅行", group: "兴趣与计划", description: "规划目的地与行程，核对预算和实际开销。" },
  visions: { title: "愿景", group: "兴趣与计划", description: "整理购物愿望、计划订阅和想实现的生活目标。" },
  digital: { title: "虚拟资产", group: "资产与设备", description: "管理订阅会员、手机号与套餐、软件授权和预付余额。" },
  documents: { title: "证件档案", group: "家庭事务", description: "管理个人证件、资格证书、竞赛获奖与荣誉，按需提醒到期。" },
  health: { title: "健康医疗", group: "家庭事务", description: "就诊、体检与用药记录，自费与报销分开看。" },
  medications: { title: "药物管理", group: "家庭事务", description: "药品库存与有效期：还能吃几天、什么时候该补、什么时候过期。" },
  vehicles: { title: "车辆", group: "资产与设备", description: "查看车辆档案、用车费用和分类明细。" },
  phones: { title: "手机号", group: "资产与设备", description: "虚拟资产中的手机号码、共享套餐与通信费用。" },
  pets: { title: "宠物", group: "家庭事务", description: "宠物档案与日常开销，它的一生也值得一本账。" },
  donations: { title: "公益捐赠", group: "家庭事务", description: "按领域记录每一笔善意，票据齐全可依法抵税。" },
  review: { title: "回顾", group: "收支与复盘", description: "随时按周、月或年回看收支与生活足迹。月末和次月 1–3 日推荐月度回顾，12 月 27–31 日推荐年度回顾。" },
  'bot-list': { title: "元器件库存", group: "资产与设备", description: "从 BOT_list 核对库存、项目 BOM、待购缺口和出入库记录。" },
  network: { title: "网络拓扑", group: "资产与设备", description: "查看各区域的设备拓扑、设备清单与跨区域连接。" },
  notifications: { title: "待办与提醒", group: "日常财务", description: "查看本周、本月的还款、续费和到期事项，管理提醒计划。", navigation:"home" },
  progress: { title: "时间与进度", group: "个人空间", description: "今年还剩多少天、本周还有多久、下个节假日，以及还款进度。", navigation: "home" },  character: { title: "角色档案", group: "个人空间", description: "一个人、六个装备位和一张技能表：会什么、有什么，一眼看清。", navigation: "home" },
  achievements: { title: "成就系统", group: "个人空间", description: "从账本和生活档案获得勋章，查看各系列的解锁条件与进度。", navigation: "home" },
  settings: { title: "设置", group: "工作台", description: "管理账户、外观、提醒和数据备份。" },
  activity: { title: "日志中心", group: "设置与帮助", description: "核对机器人交互、AI 记账、模型调用、通知发送和安全事件。" },
  about: { title: "关于与指南", group: "工作台", description: "平台的设计理念、功能地图与上手节奏。" },
  admin: { title: "管理控制台", group: "系统管理", description: "管理用户权限与登录设备，查看安全事件。" },
};

export const WORKSPACE_GROUPS = {
  home: [["calendar","全景日历"],["dashboard","财务总览"],["notifications","待办与提醒"],["assistant","工作台助手"],["progress","时间与进度"],["character","角色档案"],["achievements","成就系统"]],
  income: [["income", "年度总览"], ["income-monthly", "月度明细"]],
  planning: [["insights", "收支分析"], ["budget", "月度预算"], ["budget-annual", "年度预算"]],
  payments:[["payments","支付总览"],["cards","信用卡"],["payment-debit","储蓄卡"],["payment-virtual","虚拟账户"],["payment-meal","饭卡"]],
  cards: [["cards", "卡片总览"], ["cards-manage", "卡片管理"], ["cards-billing", "账单与还款"], ["cards-strategy", "用卡与权益"]],
};

const logAction={label:'记一笔',attribute:'data-open-log',value:''};
const lifeAction=(label,value)=>({label,attribute:'data-life-add',value});
const cardAction={label:'新增卡片',attribute:'data-new-credit-card',value:''};
const actions={
  calendar:logAction,dashboard:logAction,logs:logAction,
  network:lifeAction('新增设备','networkDevice'),
  travel:lifeAction('新增行程','trip'),
  books:lifeAction('新增书籍','book'),
  visions:lifeAction('新增愿景','vision'),
  games:{label:'新增游戏',attribute:'data-game-add',value:''},
  movies:lifeAction('新增影视','movie'),
  phones:lifeAction('新增号码','phone'),
  vehicles:lifeAction('新增车辆','vehicle'),
  insurance:lifeAction('新增保单','policy'),
  investments:lifeAction('新增持仓','holding'),
  documents:lifeAction('新增档案','document'),
  health:{...lifeAction('新增健康记录','healthRecord'),compact:'记健康'},
  medications:lifeAction('新增药品','medication'),
  pets:lifeAction('新增宠物','pet'),
  donations:lifeAction('新增捐赠','donation'),
  hobbies:{label:'新增兴趣',attribute:'data-create-record',value:'hobby'},
  payments:{label:'新增支付方式',compact:'新增',attribute:'data-add-payment',value:''},
  cards:cardAction,'cards-manage':cardAction,
  'cards-billing':{label:'记还款',attribute:'data-quick-kind',value:'creditRepayment'},
  'payment-debit':{label:'新增储蓄卡',compact:'储蓄卡',attribute:'data-new-payment',value:'debit'},
  'payment-meal':{label:'新增饭卡',compact:'饭卡',attribute:'data-meal-action',value:'add'},
  'payment-virtual':{label:'新增虚拟账户',compact:'虚拟账户',attribute:'data-new-payment',value:'virtual'},
  income:{label:'记收入',attribute:'data-quick-kind',value:'income'},
  'income-monthly':{label:'录入工资单',compact:'工资单',attribute:'data-open-payslip',value:''},
  'budget-annual':{label:'编辑预算',attribute:'data-annual-edit',value:''},
};
const assetActions={
  commitments:{label:'新增计划',attribute:'data-new-recurring',value:'auto'},
  accounts:{label:'新增账户',attribute:'data-create-record',value:'account'},
  benefits:{label:'新增权益',attribute:'data-create-record',value:'benefit'},
  possessions:{label:'添加物品',attribute:'data-open-possession-add',value:''},
  security:{label:'录入缴费',attribute:'data-create-record',value:'socialSecurity'},
};
export function workspacePrimaryAction(view,{tab}={}){
  if(view==='assets')return assetActions[tab]||null;
  if(view==='phones'&&tab==='plans')return lifeAction('新增套餐','phonePlan');
  return actions[view]||null;
}

export const ACCOUNT_KINDS = ['cash','restrictedAsset','debt','liability','creditCard','negative','prepaid','missing'];
export const ASSET_TABS = ["accounts", "benefits", "possessions", "commitments", "security"];
export const SETTINGS_SECTIONS = ["account","appearance","views","notifications","data","integrations"];
export const SETTINGS_SUBSECTIONS = {
  account:["profile","security","devices"],
  views:VIEW_SETTING_IDS,
  appearance:["theme","device","navigation","shortcuts"],
  notifications:["browser","rhythm","channels","templates"],
  data:["storage","backup","recycle","runtime"],
  integrations:["access","plugins","rules","bots","models","tokens","apple","api"],
};
export const ACTIVITY_TABS = ["bots","entries","models","delivery","security","admin","screenshots"];
const legacySettings={
  api:["integrations","api"],navigation:["appearance","navigation"],shortcuts:["appearance","shortcuts"],
  rules:["integrations","rules"],models:["integrations","models"],runtime:["data","runtime"],
};
export const ABOUT_SECTIONS = ["intro", "guide", "features", "platform", "connectivity", "manual", "roadmap", "changelog"];

const ASSET_PAGES={
  accounts:['账户明细','按账户核对余额、流水、负余额和溢缴款。'],
  benefits:['生活权益','整理可用次数、适用场景与到期时间。'],
  possessions:['实物资产','查看购买成本、参考估值与物品档案。'],
  commitments:['周期收支','统一管理每周与每月的固定收入、支出和分期。'],
  security:['社保公积金','查看本月应入账、本年累计与历年累计。'],
};
export const SETTINGS_LABELS={views:'视图偏好',account:'账号与安全',appearance:'显示与操作',notifications:'提醒与通知',data:'数据与备份',integrations:'连接与自动化'};
const SETTINGS_PAGES={
  notifications:{templates:['推送模板','按提醒类型编辑消息，预览钉钉和纯文本效果。']},
  integrations:{
    plugins:['扩展插件','为当前账号启用独立服务，在工作台内使用。'],
    access:['数据导入','导入账单、补录历史收支和设置自动入账。'],
    rules:['规则整理','查看系统规则，管理账单导入和助手共用的分类规则。'],
    bots:['机器人','配置聊天渠道与机器人的记账权限。'],
    models:['AI 模型','为工作台助手和机器人配置本地或云端模型。'],
    apple:['账号与日历','连接 Apple、Google、iCloud 云盘和日历，管理 iPhone 健康、提醒事项与备忘录。'],
    tokens:['快捷指令','设置 iPhone 快捷指令的账本访问权限。'],
    api:['API 与 MCP','查看接口、授权应用并管理 MCP 令牌。'],
  },
  data:{runtime:['运行状态','查看当前连接、服务与在线会话。']},
};
export const ABOUT_LABELS={intro:'关于家底册',guide:'快速上手',features:'功能地图',platform:'平台与版本',connectivity:'离线与外连',manual:'使用手册',roadmap:'未来规划',changelog:'更新记录'};

function settingsLocation(tab,section){
  if(Object.hasOwn(legacySettings,tab))return legacySettings[tab];
  if(tab==='data'&&section==='statement')return ['integrations','access'];
  if(!SETTINGS_SECTIONS.includes(tab))return [];
  return [tab,SETTINGS_SUBSECTIONS[tab]?.includes(section)?section:undefined];
}

export function workspacePage(view,context={}){
  if(view==='phones')return {...WORKSPACE_VIEWS.phones,title:WORKSPACE_VIEWS.digital.title};
  if(view==='assets'&&['overview','money'].includes(context.tab))return workspacePage('dashboard');
  if(view==='assets' && context.tab==='memberships')return workspacePage('digital');
  const meta={...(WORKSPACE_VIEWS[view]||WORKSPACE_VIEWS.dashboard)};
  if(view==='assets'){
    const [title,description]=ASSET_PAGES[context.tab]||ASSET_PAGES.accounts;
    Object.assign(meta,{title,description,group:context.tab==='commitments'?'收支与复盘':context.tab==='possessions'?'资产与设备':meta.group});
  }
  if(view==='settings'){
    const [tab,section]=settingsLocation(context.tab,context.section);
    const title=SETTINGS_LABELS[tab]||SETTINGS_LABELS.account;
    const page=SETTINGS_PAGES[tab]?.[section];
    Object.assign(meta,page?{title:page[0],description:page[1],group:'设置 / '+title}:{title,group:'设置'});
    if(tab==='integrations'&&!page)meta.description='管理账单、助手模型、机器人、自动化规则和外部接口。';
  }
  if(view==='about')Object.assign(meta,{title:ABOUT_LABELS[context.tab]||ABOUT_LABELS.intro,group:'关于与指南',description:'产品、使用指南、部署与更新记录。'});
  return meta;
}

// A subpage change gets a fresh reading position; period/filter changes do not.
export function workspaceSectionKey(view,context={}){
  if(view==='settings')return ['settings',context.tab||'account',context.section].filter(Boolean).join(':');
  return ['assets','settings','about','activity'].includes(view)?`${view}:${context.tab||({assets:'accounts',settings:'account',about:'intro',activity:'bots'})[view]}`:view;
}

function validMonth(value) { return /^\d{4}-(0[1-9]|1[0-2])$/.test(value || "") && value >= "1900-01"; }
function validYear(value) { return /^\d{4}$/.test(String(value || "")) && Number(value) >= 1900; }
function validDay(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "") || value < "1900-01-01") return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value;
}

export function workspaceRoute(hash = "", defaults = {}) {
  const [path, query = ""] = String(hash).replace(/^#/, "").split("?");
  const input = new URLSearchParams(query);
  if(path==="status")return {view:"settings",context:{tab:"data",section:"runtime"}};
  if(path==="settings"&&input.get("tab")==="chat")return {view:"assistant",context:{}};
  if(path==="settings"&&input.get("tab")==="models"&&input.get("section")==="history")return {view:"activity",context:{tab:"models"}};
  // Keep the phone editor and its handlers behind a single virtual asset destination.
  if(path==='digital'&&input.get('tab')==='phones')return {view:'phones',context:input.get('section')==='plans'?{tab:'plans'}:{}};
  if(path==='memberships' || (path==='assets' && input.get('tab')==='memberships'))return {view:'digital',context:{tab:'subscriptions'}};
  if(path==='assets'&&['overview','money'].includes(input.get('tab')))return workspaceRoute('#dashboard?month='+encodeURIComponent(input.get('month')||''));
  const legacyReview=path==="year-review";
  const view = legacyReview ? "review" : Object.hasOwn(WORKSPACE_VIEWS, path) ? path : path ? "dashboard" : "calendar";
  const context = {};
  if(view==='activity'){
    const draft=input.get('draft');
    context.tab=ACTIVITY_TABS.includes(input.get('tab'))?input.get('tab'):'bots';
    if(context.tab==='bots'&&['dingtalk','wecom','feishu','telegram'].includes(input.get('channel')))context.channel=input.get('channel');
    if(context.tab==='entries'&&/^msg-[0-9a-f]{64}$/.test(draft||''))context.draft=draft;
  }
  if(view==='digital' && ['all','subscriptions','rights','purchases'].includes(input.get('tab')))context.tab=input.get('tab');
  if(view==='phones'&&input.get('tab')==='plans')context.tab='plans';
  if(view==='cards-billing'){
    const section=input.get('section');
    const key=section==='installments'?'installment':'card';
    const id=input.get(key);
    if(section==='installments')context.section=section;
    if(id&&id.length<=160&&!/[\p{C}]/u.test(id))context[key]=id;
  }
  if(view==='notifications'){
    context.period=['week','month'].includes(input.get('period'))?input.get('period'):(defaults.notifications||'week');
    if(validDay(input.get('day')))context.day=input.get('day');
    if(['review','messages'].includes(input.get('tab')))context.tab=input.get('tab');
  }
  if (["calendar", "dashboard", "logs", "income-monthly", "budget", "assets", "insights"].includes(view) && validMonth(input.get("month"))) context.month = input.get("month");
  if(view==='logs'){
    const flow=input.get('flow');
    if(['income','expense','net','cashChange'].includes(flow))context.flow=flow;
    for(const field of ['account','plan','category','trip']) {
      const id=input.get(field);
      if(id&&id.length<=160&&!/[\p{C}]/u.test(id))context[field]=id;
    }
    const bucket=input.get('bucket');
    if(['essential','lifestyle'].includes(bucket)&&(!context.flow||context.flow==='expense')){
      context.flow='expense';context.bucket=bucket;
    }
    const source=input.get('source');
    if(['wechat','alipay','table'].includes(source))context.source=source;
    const from=input.get('from'),to=input.get('to');
    if(validDay(from)&&validDay(to)&&from<=to){
      delete context.month;
      Object.assign(context,{from,to});
      const days=(input.get('days')||'').split(',').filter(day=>validDay(day)&&day>=from&&day<=to);
      if(days.length&&days.length<=31)context.days=[...new Set(days)].sort().join(',');
    }
  }
  if (["income", "insights", "budget-annual"].includes(view) && validYear(input.get("year"))) context.year = input.get("year");
  if(view==="review"){
    const period=legacyReview?'year':['week','month','year'].includes(input.get('period'))?input.get('period'):(defaults.review||'month');context.period=period;
    if(period==='year'&&validYear(input.get('year')))context.year=input.get('year');
    if(period==='month'&&validMonth(input.get('month')))context.month=input.get('month');
    if(period==='week'&&validDay(input.get('week')))context.week=input.get('week');
  }
  if (view === "calendar" && validDay(input.get("day"))) {
    context.day = input.get("day");
    if(input.get('detail')==='day'&&(!context.month||context.day.startsWith(context.month)))context.detail='day';
  }
  if(view==='network'){
    const site=input.get('site'),device=input.get('device');
    if(site&&site.length<=200&&!/[\p{C}]/u.test(site))context.site=site;
    if(['sites','list'].includes(input.get('mode')))context.mode=input.get('mode');
    if(device&&device.length<=160&&!/[\p{C}]/u.test(device))context.device=device;
  }
  const trip=input.get('trip');
  if(view==='travel'&&trip&&trip.length<=160&&!/[\p{C}]/u.test(trip))context.trip=trip;
  if(view==='travel'&&context.trip&&(validDay(input.get('day'))||input.get('day')==='pending'))context.day=input.get('day');
  const visit=input.get('visit');
  if(context.trip&&visit&&/^[\w-]{1,80}$/.test(visit))context.visit=visit;
  const loan=input.get('loan');
  if(view==='loans'&&loan&&loan.length<=160&&!/[\p{C}]/u.test(loan))context.loan=loan;
  if (view === "assets" && ASSET_TABS.includes(input.get("tab"))) context.tab = input.get("tab");
  if(view==='assets'&&context.tab==='accounts'&&ACCOUNT_KINDS.includes(input.get('kind')))context.kind=input.get('kind');
  if (view === "settings"){
    const [tab,section]=settingsLocation(input.get("tab"),input.get("section"));
    if(tab)context.tab=tab;
    if(section)context.section=section;
  }
  if(view==='about'&&ABOUT_SECTIONS.includes(input.get('tab'))){
    context.tab=input.get('tab');
    const doc=input.get('doc')||'';
    if(context.tab==='manual'&&/^[a-z0-9-]{1,80}$/.test(doc))context.doc=doc;
    const version=input.get('version')||'';
    if(context.tab==='changelog'&&/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(version))context.version=version;
  }
  if (view === "insights") {
    if (["month", "year", "range"].includes(input.get("mode"))) context.mode = input.get("mode");
    if (validDay(input.get("from"))) context.from = input.get("from");
    if (validDay(input.get("to"))) context.to = input.get("to");
  }
  return { view, context };
}

export function workspaceHash(view, context = {}) {
  const input = new URLSearchParams(Object.entries(context).filter(([, value]) => value !== "" && value !== null && value !== undefined));
  const normalized = workspaceRoute(`#${view}?${input}`);
  if(normalized.view==='phones')return '#digital?tab=phones'+(normalized.context.tab==='plans'?'&section=plans':'');
  const params = new URLSearchParams(normalized.context).toString();
  return `#${normalized.view}${params ? `?${params}` : ""}`;
}

export function setupProgress(state) {
  const balances = state.accounts.some((row) => Number(row.openingBalance || 0) !== 0) || state.logs.some((row) => row.kind === "balanceAdjustment");
  const records = state.logs.some((row) => row.kind !== "balanceAdjustment");
  const budget = (state.monthlyBudgets || []).some((row) => Number(row.income || 0) > 0);
  return { balances, records, budget, completed: Number(balances) + Number(records) + Number(budget) };
}

// Drafts last for this tab's lifetime and never cross account boundaries.
export class WorkspaceDrafts {
  #owners = new Map();
  remember(owner, period, draft) {
    if (!this.#owners.has(owner)) this.#owners.set(owner, new Map());
    this.#owners.get(owner).set(period, structuredClone(draft));
  }
  read(owner, period) { return structuredClone(this.#owners.get(owner)?.get(period) || null); }
  remove(owner, period) { this.#owners.get(owner)?.delete(period); }
  values(owner) { return [...(this.#owners.get(owner)?.values() || [])].map((draft) => structuredClone(draft)); }
}

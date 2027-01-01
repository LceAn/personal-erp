import {LIFE_FIELDS} from './life-fields.js?v=20270101.12';

export const API_GRANTS = {
  read: {label:'只读', note:'查询档案、流水和汇总'},
  'api-write': {label:'读写', note:'查询、新增、修改和执行业务动作'},
  'api-manage': {label:'完整管理', note:'读写，以及资源支持的归档、恢复和删除'},
};
export function grantAllows(scope,permission) {
  if (!Object.hasOwn(API_GRANTS,scope)) return false;
  return permission==='read' || permission==='write' && scope!=='read' || permission==='manage' && scope==='api-manage';
}
export const apiPermission = action => action==='read'?'read':['archive','restore','delete'].includes(action)?'manage':'write';
const archived=['documents','books','movies','trips','visions','games','game-costs','accounts'];
const removable=['transactions','hobbies','phone-plans','accounts'];
function resourceActions(id,type) {
  return ['read', ...(type ? ['save'] : []), ...(id==='transactions'?['edit']:[]),
    ...(archived.includes(id)?['archive','restore']:[]), ...(removable.includes(id)?['delete']:[])];
}
const coreFields={
  goal:'netWorth',rates:'rates',character:'equipmentChange skillChange',importRules:'rules expectedRules',
  log:'kind title occurredAt accountID amount memo tags transactionCategory fromAccountID toAccountID mealDeposit commitmentID benefitID',
  account:'name kind openingBalance currency paymentType lastFour institution bankName creditLimit statementDay dueDay',
  commitment:'name kind amount dueDay cashAccountID liabilityAccountID frequency weekday startDate endDate',
  budget:'month income essential lifestyle savings categoryBudgets',annualBudget:'year expenseBudget savingsGoal notes',
  payrollStatement:'month employer grossSalary personalSocial providentFund netCash incomeTax otherDeductions linkedLogID taxStatus netStatus',
  socialSecurity:'month employer city employeeBase employerBase pensionEmployee pensionEmployer providentFundEmployee providentFundEmployer',
  socialSecurityPlan:'effectiveMonth city employer employeeBase employerBase rates',
  possession:'name category purchaseStatus purchaseDate purchasePrice accountID acquisitionMode',
  benefit:'name category openingQuantity unitValue expiresAt linkedAccountID',
  membership:'name provider plan level memberAccount benefits acquisitionPrice entitlements price billingCycle nextBillingDate renewalDate autoRenew renewUnknown paymentAccountID',
  hobby:'name category goal status startedAt monthlyBudget notes',game:'title platform status ownership externalID purchasePrice',
  steamHistory:'orders licenses',gameCost:'gameID costKind source amount date logID',review:'period year month week wins lessons nextYear',task:'title due time repeat important note',
};
function fieldsFor(type){
  if(LIFE_FIELDS[type])return LIFE_FIELDS[type].map(([key,label,kind])=>({key,label,...(typeof kind==='object'?{options:Object.keys(kind).filter(v=>v!=='archived')}:{} )}));
  return (coreFields[type]||'').split(' ').filter(Boolean).map(key=>({key}));
}
const domain=(label,rows)=>({label,resources:rows.map(([id,label,collection,recordType])=>({id,label,collection,recordType,actions:resourceActions(id,recordType),fields:fieldsFor(recordType)}))});
export const API_DOMAINS=[
  domain('收支与计划',[
    ['transactions','收支流水','logs','log'],['commitments','周期收支与分期','commitments','commitment'],
    ['budgets','月度预算','monthlyBudgets','budget'],['annual-budgets','年度预算','annualBudgets','annualBudget'],
    ['payslips','工资单','payrollStatements','payrollStatement'],['social-security','社保公积金','socialSecurity','socialSecurity'],
    ['social-security-plans','社保缴费配置','socialSecurityPlans','socialSecurityPlan'],
  ]),
  domain('账户与资产',[
    ['accounts','账户与支付方式','accounts','account'],['loans','贷款','loans','loan'],['possessions','实物资产','possessions','possession'],
    ['digital-assets','虚拟资产','digitalAssets','digitalAsset'],['memberships','订阅会员','memberships','membership'],
    ['benefits','生活权益','benefits','benefit'],['policies','保单','insurancePolicies','policy'],['investments','投资持仓','investments','holding'],
    ['pensions','养老记录','pensions','pensionRecord'],['network-devices','网络设备','networkDevices','networkDevice'],
    ['network-sites','网络站点','networkSites','networkSite'],['phones','手机号','phones','phone'],['phone-plans','手机套餐','phonePlans','phonePlan'],
    ['vehicles','车辆','vehicles','vehicle'],['vehicle-costs','用车开销','vehicleCosts','vehicleCost'],
  ]),
  domain('生活与兴趣',[
    ['hobbies','兴趣爱好与次卡','hobbies','hobby'],['hobby-pass-uses','次卡核销记录','hobbyPassUses'],
    ['books','书架','books','book'],['movies','观影','movies','movie'],['games','游戏库','games','game'],
    ['game-costs','游戏开销','gameCosts','gameCost'],['tasks','个人待办','tasks','task'],['trips','旅行','trips','trip'],['visions','愿景','visions','vision'],['reviews','周月年回顾','annualReviews','review'],
    ['documents','证件','documents','document'],['health','健康记录','healthRecords','healthRecord'],['medications','药品','medications','medication'],
    ['pets','宠物','pets','pet'],['pet-costs','宠物开销','petCosts','petCost'],['donations','公益捐赠','donations','donation'],
  ]),
  domain('账本配置与核对',[
    ['financial-goal','净资产目标','goal','goal'],['exchange-rates','账本汇率','exchangeRates','rates'],
    ['classification-rules','账单归类规则','importRules','importRules'],['character','个人装备与技能','character','character'],
    ['monthly-confirmations','薪税与缴费待确认项','monthlyReview'],
  ]),
];
export const API_SINGLETONS=new Set(['financial-goal','exchange-rates','classification-rules','character']);
export const API_RESOURCES=new Map(API_DOMAINS.flatMap(domain=>domain.resources).map(row=>[row.id,row]));
// Business commands reuse the model operations used by their corresponding views.
export const API_COMMANDS = [
  ['hobby-visit','次卡核销及关联消费','hobbyVisit'],
  ['hobby-card','登记场馆卡券','hobbyCard'],['hobby-activity','登记兴趣活动','hobbyActivity'],
  ['hobby-skills','更新兴趣技能','hobbySkills'],['hobby-status','修改兴趣状态','hobbyStatus'],
  ['asset-valuation','登记资产估值','assetValuation'],['possession-check','实物盘点','possessionCheck'],
  ['purchase-link','设置消费与资产的关联','purchaseLink'],['sync-purchase-profile','同步购买档案','syncPurchaseProfile'],
  ['trip-route','更新旅行路线','tripRoute'],['trip-ticket','登记或修改机票、车票','tripTicket'],['trip-ticket-delete','删除机票、车票','tripTicketDelete'],['trip-expense','关联旅行流水','tripLogLink'],
  ['trip-benefit','安排旅行权益','tripBenefitPlan'],['game-import','导入游戏库','gameImport'],['steam-history','同步 Steam 购买记录','steamHistory'],
  ['statement-import','导入已解析的微信、支付宝账单行','statementImport'],['monthly-confirm','确认月度工资或社保缴费','monthlyConfirm'],
].map(([id,label,type])=>({id,label,type,permission:'write'}));
export const API_OPERATIONS=[
  ['GET','/api/v1/possession-screenshots','钉钉图片存档及原图（仅本人会话）'],
  ['POST','/api/integrations/purchase-screenshots','识图核对、收支草稿、待买与想去收藏（钉钉机器人令牌）'],
  ['GET','/api/v1/catalog','业务资源、操作与当前授权'],
  ['POST','/api/log','登记支出、收入、转账、信用卡还款等（可写会话）'],
  ['POST','/api/account','建立或更新账户（可写会话）'],
  ['GET','/api/attention','周度或月度待办与提醒（会话）'],
  ['PUT','/api/notification-settings','提醒规则和渠道（可写会话）'],
  ['POST','/api/import/transactions','导入账单（可写会话）'],
  ['POST','/api/integrations/transactions','外部单笔记账（绑定账户的写入令牌）'],
  ['POST','/api/integrations/messages','私聊助手（绑定渠道和发送者的机器人令牌）'],
  ['GET','/api/integrations/bots/activity','机器人交互元数据（会话）'],
  ['GET','/api/integrations/model-history','模型调用日志（会话）'],
  ['POST','/mcp','发现及调用当前令牌授权的工具'],
];

export const API_ACTIONS = {
  read:['GET','','读取'],save:['POST','','保存'],edit:['PATCH','/{id}','修改流水描述'],
  archive:['POST','/{id}/archive','归档'],restore:['POST','/{id}/restore','恢复'],delete:['DELETE','/{id}','删除'],
};
export const API_EXAMPLES={
  'steam-history':{id:'orders-sample',orders:[['2026-01-01','示例游戏','购买\n支付宝','¥ 28.00']]},
  'financial-goal':{id:'current',netWorth:100000},'exchange-rates':{id:'current',rates:{USD:7}},
  'monthly-confirm':{id:'salary-review-001',month:'YYYY-MM',kind:'salary',revisionKey:'从待确认项读取'},
  books:{id:'book-001',title:'设计心理学',status:'planned'},
  transactions:{id:'expense-001',kind:'expense',amount:28.5,title:'午餐',accountID:'YOUR_ACCOUNT_ID'},
  accounts:{id:'cash-001',kind:'cash',name:'现金',openingBalance:0},
  'network-sites':{id:'office-network',title:'公司',kind:'office'},
  'hobby-card':{id:'card-001',hobbyID:'YOUR_HOBBY_ID',name:'游泳年卡',kind:'yearly',startsAt:'2026-12-01',price:698},
  'hobby-status':{id:'YOUR_HOBBY_ID',status:'paused'},
  'asset-valuation':{id:'valuation-001',possessionID:'YOUR_POSSESSION_ID',date:'2026-12-01',value:350},
  'trip-ticket':{id:'YOUR_TRIP_ID',mode:'rail',code:'G7',from:'北京南',to:'上海虹桥',departAt:'2026-12-25T08:00',arriveAt:'2026-12-25T12:29',seat:'05车12F'},
  'trip-expense':{id:'link-001',tripID:'YOUR_TRIP_ID',logID:'YOUR_EXPENSE_ID'},
  'hobby-visit':{id:'visit-001',hobbyID:'YOUR_HOBBY_ID',passID:'YOUR_PASS_ID',day:'YYYY-MM-DD',count:1},
};

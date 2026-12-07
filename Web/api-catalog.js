const domain=(label,rows)=>({label,resources:rows.map(([id,label,collection,recordType])=>({id,label,collection,recordType}))});
export const API_DOMAINS=[
  domain('收支与计划',[
    ['transactions','收支流水','logs'],['commitments','周期收支与分期','commitments','commitment'],
    ['budgets','月度预算','monthlyBudgets','budget'],['annual-budgets','年度预算','annualBudgets','annualBudget'],
    ['payslips','工资单','payrollStatements','payrollStatement'],['social-security','社保公积金','socialSecurity','socialSecurity'],
    ['social-security-plans','社保缴费配置','socialSecurityPlans','socialSecurityPlan'],
  ]),
  domain('账户与资产',[
    ['accounts','账户与支付方式','accounts'],['loans','贷款','loans','loan'],['possessions','实物资产','possessions','possession'],
    ['digital-assets','虚拟资产','digitalAssets','digitalAsset'],['memberships','订阅会员','memberships','membership'],
    ['benefits','生活权益','benefits','benefit'],['policies','保单','insurancePolicies','policy'],['investments','投资持仓','investments','holding'],
    ['pensions','养老记录','pensions','pensionRecord'],['network-devices','网络设备','networkDevices','networkDevice'],
    ['network-sites','网络站点','networkSites','networkSite'],['phones','手机号','phones','phone'],
    ['vehicles','车辆','vehicles','vehicle'],['vehicle-costs','用车开销','vehicleCosts','vehicleCost'],
  ]),
  domain('生活与兴趣',[
    ['hobbies','兴趣爱好与次卡','hobbies','hobby'],['hobby-pass-uses','次卡核销记录','hobbyPassUses'],
    ['books','书架','books','book'],['movies','观影','movies','movie'],['games','游戏库','games','game'],
    ['game-costs','游戏开销','gameCosts','gameCost'],['trips','旅行','trips','trip'],['visions','愿景','visions','vision'],
    ['documents','证件','documents','document'],['health','健康记录','healthRecords','healthRecord'],['medications','药品','medications','medication'],
    ['pets','宠物','pets','pet'],['pet-costs','宠物开销','petCosts','petCost'],['donations','公益捐赠','donations','donation'],
  ]),
];
export const API_RESOURCES=new Map(API_DOMAINS.flatMap(domain=>domain.resources).map(row=>[row.id,row]));
export const API_OPERATIONS=[
  ['GET','/api/v1/possession-screenshots','购物截图存档及原图（仅本人会话）'],
  ['POST','/api/integrations/purchase-screenshots','购物截图识别与待买归档（钉钉机器人令牌）'],
  ['GET','/api/v1/catalog','业务接口目录（会话或只读令牌）'],
  ['POST','/api/v1/commands/hobby-visit','提交次卡核销，可同时登记并关联场地费用（可写会话）'],
  ['POST','/api/log','登记支出、收入、转账、信用卡还款等（可写会话）'],
  ['POST','/api/account','建立或更新账户（可写会话）'],
  ['GET','/api/attention','周度或月度待办与提醒（会话）'],
  ['PUT','/api/notification-settings','提醒规则和渠道（可写会话）'],
  ['POST','/api/import/transactions','导入账单（可写会话）'],
  ['POST','/api/integrations/transactions','外部单笔记账（绑定账户的写入令牌）'],
  ['POST','/api/integrations/messages','私聊助手（绑定渠道和发送者的机器人令牌）'],
  ['GET','/api/integrations/bots/activity','机器人交互元数据（会话）'],
  ['GET','/api/integrations/model-history','模型调用日志（会话）'],
  ['POST','/mcp','可发现的工具与自然语言记账（MCP 令牌）'],
];

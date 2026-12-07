export const ASSISTANT_RULES_VERSION = 2;

export const BUILTIN_ASSISTANT_RULES = Object.freeze([
  { id:'payment-account', group:'记账与导入', title:'核对实际付款账户', terms:['账户','银行卡','信用卡','尾号','扣款'],
    policy:'按银行、卡种和尾号匹配。出现多个候选或付款方式不清楚时，先生成待确认记录。' },
  { id:'classification', group:'记账与导入', title:'支出分类优先级', terms:['分类','商户','关键词','导入'],
    policy:'聊天消息明确指定的分类优先。然后按顺序匹配自定义关键词，最后使用原分类或助手建议。账单按交易对方和说明匹配，聊天按识别出的商户和用途匹配。' },
  { id:'purchase-profiles', group:'记账与导入', title:'消费关联资产档案', terms:['音箱','实物','权益','订阅','会员','联动','消费'],
    policy:'明确的耐用品购买关联实物，明确的订阅登记到虚拟资产。未写订阅时长时按一个月估算，可编辑核实；消费只入账一次。' },
  { id:'hobby-visit', group:'记账与导入', title:'次卡核销与关联支出', terms:['次卡','游泳','核销','超时费','兴趣爱好'],
    policy:'核对活动日期、次卡和使用次数，再核对附加费用的金额和付款账户。账户不明时保留支出草稿，已完成的核销会在同一回执中注明。' },
  { id:'installment', group:'金额口径', title:'信用卡分期购买', terms:['分期','本金','期数'],
    policy:'有明确订单总额、期数和付款卡时，整笔消费只记一次。按期测算本金，实际手续费和出账以银行账单为准。' },
  { id:'cashflow', group:'金额口径', title:'还款、转账与退款', terms:['还款','转账','退款','支出'],
    policy:'本人转账与信用卡还款不计消费。已关联的消费退款冲减原消费。' },
  { id:'duplicate', group:'记账与导入', title:'重复消息与流水', terms:['重复','重试','重复入账'],
    policy:'同一消息 ID 重试复用结果。同日、同账户、同用途和同金额的收支会检查已有流水，需时请用户确认。' },
  { id:'dates', group:'金额口径', title:'日期与已发生交易', terms:['日期','今天','明天','时间','未来'],
    policy:'按北京时间计算账本日期。聊天记账缺少日期时用消息当天，未来计划不按已发生交易入账。' },
  { id:'workspace-data', group:'查询与权限', title:'数据来源与操作权限', terms:['来源','权限','能做什么','修改','档案'],
    policy:'查询使用当前账户能访问的档案和账本。助手可查询各模块与定位页面，记账按当前会话权限执行，其他档案修改到对应页面完成。' },
]);

const normalize = value => String(value ?? '').normalize('NFKC').trim().toLowerCase();
export const classificationKeyword = normalize;

export function matchingClassificationRule(rules, ...fields) {
  const text = normalize(fields.filter(Boolean).join(' '));
  return (Array.isArray(rules) ? rules : []).find(rule => {
    const keyword = normalize(rule?.match);
    return keyword && normalize(rule?.category) && text.includes(keyword);
  });
}

export function assistantRulesSnapshot(state) {
  const rules = (Array.isArray(state.importRules) ? state.importRules : [])
    .filter(rule => normalize(rule?.match) && normalize(rule?.category))
    .map(({match,category,link},index) => ({keyword:match,category,priority:index+1,...(link?{link}:{})}));
  return {
    version: ASSISTANT_RULES_VERSION,
    builtIn: BUILTIN_ASSISTANT_RULES.map(({id,group,title,policy}) => ({id,group,title,policy})),
    expenseClassification: {mode:'first_match',channels:['statement','assistant'],rules},
  };
}

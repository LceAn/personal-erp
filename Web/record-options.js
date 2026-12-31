export const SYSTEM_TAGS={'mandatory-saving':'强制储蓄',family:'家庭',manual:'手动记录','salary-estimate':'工资测算待核对','monthly-review':'月度核对','fixed-asset':'固资购买','credit-card':'信用卡',repayment:'还款',income:'固定收入',fixedCost:'固定支出',debtService:'分期还款',benefit:'权益核销',payroll:'工资测算','balance-adjustment':'余额校准',transfer:'账户转账',salary:'工资',shortcuts:'快捷指令',wechat:'微信账单',alipay:'支付宝账单','AI记账':'AI记账'};
export const AI_SPEND_TAG='AI开销';
export const AI_SKIP_TAG='不计AI开销';
export const TAG_GROUPS={
  '对象与场景':['家庭','工作','日常','通勤','出差','旅行','聚会','礼物','节日','育儿','宠物','兴趣','运动','学习','教育','医疗','餐饮','交通','个人','朋友','约会'],
  '费用特点':['报销','待报销','已报销','垫付','AA','分期','订阅','续费','一次性','定期','大件','刚需','非必需'],
  '购买方式':['网购','线下','团购','优惠','二手','预订','海淘'],
  'AI 服务统计':[AI_SPEND_TAG,AI_SKIP_TAG]
};
export const COMMON_TAGS=Object.values(TAG_GROUPS).flat();
export const EXPENSE_GROUPS={
  '日常生活':['餐饮','生鲜买菜','日用','购物','服饰','美妆个护','居住','水电燃气','通讯网络','家居家电','家政清洁','快递邮寄'],
  '出行休闲':['交通','用车','旅行','住宿','娱乐','运动健身','兴趣爱好','订阅会员','游戏','演出展览'],
  '个人与家庭':['医疗','教育','育儿','养老','宠物','人情礼赠','公益捐赠','图书文具'],
  '财物与服务':['数码','保险','金融手续费','税费','生活服务','办公','维修保养','证照办事','其他']
};
export const EXPENSE_CATEGORIES=Object.values(EXPENSE_GROUPS).flat();
export const INCOME_CATEGORIES=['其他收入','工资','奖金','兼职','经营','租金','利息','投资收益','报销','投资','退款','其他'];

// Everyday search terms resolve to the existing reporting category.
export const CATEGORY_TERMS={
  '餐饮':'早餐 午饭 晚餐 外卖 咖啡 奶茶 饭店', '生鲜买菜':'菜场 蔬菜 肉类 水果 超市买菜',
  '交通':'地铁 打车 公交 高铁 机票 滴滴 通勤','用车':'油费 加油 停车 高速 充电桩',
  '居住':'房租 租房 物业费 租金','水电燃气':'水费 电费 燃气费 煤气','通讯网络':'手机话费 宽带 流量',
  '日用':'纸巾 洗衣液 生活用品','订阅会员':'VIP 月卡 年费会员 iCloud 云存储 续费',
  '服饰':'衣服 鞋 袜','数码':'电脑 耳机 手机 键盘 硬盘','运动健身':'游泳 球馆 健身房',
  '医疗':'买药 挂号 体检 医院','教育':'培训 学费 课程','购物':'网购 百货 淘宝 拼多多',
  '住宿':'酒店 民宿 宾馆','游戏':'Steam Epic 主机 充值点卡','图书文具':'买书 书店 笔记本纸',
  '快递邮寄':'运费 邮费 寄件','维修保养':'修理 维修费 保养','证照办事':'护照 签证 工本费',
  '演出展览':'演唱会 音乐节 博物馆 门票','家政清洁':'保洁 家政 阿姨','娱乐':'电影 KTV',
  '人情礼赠':'红包 礼金 份子钱 礼品','办公':'打印 复印 办公用品','宠物':'猫粮 狗粮 宠物医院',
  '保险':'保费 车险 医疗险','金融手续费':'手续费 跨境汇款费','美妆个护':'护肤 理发 化妆品'
};
export function matchesExpenseCategory(name,query){
  const normalize=value=>String(value||'').normalize('NFKC').trim().toLowerCase();
  const term=normalize(query);
  return !term||normalize(name).includes(term)||normalize(Object.hasOwn(CATEGORY_TERMS,name)?CATEGORY_TERMS[name]:'').includes(term);
}
export function frequentExpenseCategories(logs,recent,groups){
  const allowed=new Set(Object.values(groups).flat());
  const counts=new Map();
  for(const row of logs||[])if(row.kind==='expense'&&allowed.has(row.category))counts.set(row.category,(counts.get(row.category)||0)+1);
  const ranked=[...counts.keys()].sort((a,b)=>counts.get(b)-counts.get(a));
  return [...new Set([...(recent||[]),...ranked,'餐饮','交通','日用','购物'])].filter(name=>name!=='其他'&&allowed.has(name)).slice(0,4);
}
export function dailyPayment(account){
  return paymentRegion(account)==='mainland'&&['debit','virtual'].includes(paymentType(account))
    &&[undefined,'','人民币','CNY'].includes(account.currency);
}

export function expenseCategoryGroups(state={}){
  const custom=new Set();
  const include=value=>{if(typeof value==='string'&&value.trim()&&!EXPENSE_CATEGORIES.includes(value))custom.add(value);};
  for(const log of state.logs||[])if(log.kind==='expense')include(log.category);
  for(const rule of state.importRules||[])include(rule.category);
  for(const budget of state.monthlyBudgets||[])Object.keys(budget.categoryBudgets||{}).forEach(include);
  return custom.size?{...EXPENSE_GROUPS,'我的分类':[...custom].sort((a,b)=>a.localeCompare(b,'zh-CN'))}:EXPENSE_GROUPS;
}

export function isRecordTag(tag){
  if(typeof tag!=='string'||tag.trim()!==tag||!tag||tag.length>24||/[、,，\p{C}]/u.test(tag)||Object.hasOwn(SYSTEM_TAGS,tag))return false;
  const key=tag.normalize('NFKC').replace(/\s+/gu,'');
  if(!/[\p{L}\p{Extended_Pictographic}]/u.test(key)||/\d{8,}/u.test(key)||['消息记账','钉钉','微信账单','支付宝账单','账单导入','手动记录','网页对话','飞书','企业微信','Telegram','MCP','快捷导入'].includes(key))return false;
  return !/^(?:\d{8,}|[0-9a-f]{16,}|[A-Z]{1,8}[-_]?\d{12,}|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$|-(?:import|transfer|auto)$/iu.test(tag);
}
export function recordTagChoices(logs=[]){
  const usage=new Map();
  for(const log of logs)for(const tag of log.tags||[])if(isRecordTag(tag))usage.set(tag,(usage.get(tag)||0)+1);
  return [...new Set([...Array.from(usage).sort((a,b)=>b[1]-a[1]).map(([tag])=>tag),...COMMON_TAGS])];
}
export const ASSET_CATEGORIES=['一般物品','数码','家电','家具','摄影器材','运动装备','交通工具','其他'];
export function isMealCard(account){
  return account?.kind==='restrictedAsset' && account.paymentType==='meal';
}

export function mealFundingAccount(account){
  return account && !account.archived && !isMealCard(account) && ['人民币','CNY'].includes(account.currency||'人民币')
    && (['cash','creditCard'].includes(account.kind)||isWalletBalanceAccount(account));
}

export function paymentType(account){
  if(isMealCard(account))return 'meal';
  if(account.kind==='creditCard')return 'credit';
  if(isWalletBalanceAccount(account))return 'virtual';
  if(account.kind!=='cash')return '';
  if(['debit','virtual','cash'].includes(account.paymentType))return account.paymentType;
  const label=[account.name,account.institution].join(' ');
  if(account.name==="零钱账户"||/支付宝|微信|余额宝|paypal|云闪付|alipay|wechat/iu.test(label))return 'virtual';
  if(/现金|\bcash\b/iu.test(label))return 'cash';
  return 'debit';
}

export function bankCardSuffix(account){
  const suffix=String(account?.lastFour??'').normalize('NFKC').trim();
  return /^\d{4}$/.test(suffix)?suffix:'';
}

export function isBankCard(account){
  const type=paymentType(account);
  return type==='debit'||type==='credit'&&!/花呗|白条|分付|美团|抖音|支付宝|微信/u.test([account.name,account.bankName].join(' '));
}

export function paymentAccountLabel(account){
  const name=account.name;
  const suffix=isBankCard(account)?bankCardSuffix(account):'';
  const tailAlreadyShown=suffix&&new RegExp('(?:[·（(\\s*•-]|尾号)'+suffix+'[）)\\s]*$','u').test(name);
  return suffix&&!tailAlreadyShown?name+' · '+suffix:name;
}

export function nativeAmount(value,currency='人民币') { const code=({人民币:'CNY',美元:'USD',港币:'HKD',欧元:'EUR',日元:'JPY',英镑:'GBP'})[currency]||currency;try{return new Intl.NumberFormat('zh-CN',{style:'currency',currency:code}).format(value);}catch(_){return Number(value).toFixed(2)+' '+currency;} }
export function isWalletBalanceAccount(account){
  // Older imports stored the spendable wallet balance as restricted assets.
  return account?.kind==='restrictedAsset'&&[account.name,account.institution].some(label=>
    /^(?:支付宝(?:余额)?|微信(?:零钱|钱包|余额|支付)?|alipay|wechat)$/iu.test(String(label??'').normalize('NFKC').replace(/\s/gu,'')));
}

export const ACCOUNT_REGIONS={mainland:'境内',overseas:'境外',unknown:'地区待核对'};
export function paymentRegion(account){
  if(['mainland','overseas'].includes(account.paymentRegion))return account.paymentRegion;
  const country=String(account.country||'').trim().normalize('NFKC');
  if(country&&!/^(未知|未设置|未标注|其他|unknown)$/iu.test(country)){
    return /^(?:中国(?:大陆|内地)?|中华人民共和国|大陆|内地|境内|CN|CHN|China|Mainland China)$/iu.test(country)?'mainland':'overseas';
  }
  const label=[account.name,account.institution,account.bankName].filter(Boolean).join(' ');
  if(/香港|澳门|台湾|新加坡|英国|美国|加拿大|马来西亚|境外|海外|Hong Kong|Singapore|HSBC HK|AlipayHK|ZA Bank/iu.test(label))return 'overseas';
  if(([undefined,'','人民币','CNY'].includes(account.currency))&&/微信|支付宝|余额宝|零钱通|云闪付|农业银行|工商银行|招商银行|建设银行|中国银行|交通银行|浦发|中信银行|平安银行|光大银行|邮储|民生银行|兴业银行|广发银行|华夏银行|北京银行|上海银行|人民币现金/u.test(label))return 'mainland';
  return 'unknown';
}

export function expensePaymentChoices(state){
  const accounts=(state.accounts||[]).filter(a=>!a.archived&&(['cash','creditCard'].includes(a.kind)||isWalletBalanceAccount(a)||isMealCard(a)));
  const groups={mainland:[],overseas:[],unknown:[]};
  for(const a of accounts)groups[paymentRegion(a)].push(a);
  const daily=groups.mainland.filter(dailyPayment);
  const ids=new Set(daily.map(a=>a.id));
  let lastTime=-Infinity,lastID='';
  for(const row of state.logs||[]){
    if(row.kind!=='expense')continue;
    const entry=row.entries?.find(e=>ids.has(e.accountID)&&e.monetaryDelta<0);
    if(entry){const time=Date.parse(row.occurredAt);if(time>lastTime){lastTime=time;lastID=entry.accountID;}}
  }
  return {groups,defaultID:lastID||daily.find(a=>paymentType(a)==='debit')?.id||daily[0]?.id||''};
}

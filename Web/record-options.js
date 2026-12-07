export const SYSTEM_TAGS={manual:'手动记录','fixed-asset':'固资购买','credit-card':'信用卡',repayment:'还款',income:'固定收入',fixedCost:'固定支出',debtService:'分期还款',benefit:'权益核销',payroll:'工资测算','balance-adjustment':'余额校准',transfer:'账户转账',salary:'工资',shortcuts:'快捷指令',wechat:'微信账单',alipay:'支付宝账单','AI记账':'AI记账'};
export const COMMON_TAGS=['报销','大件','旅行','家庭','工作','订阅','教育','医疗','餐饮','交通'];
export const EXPENSE_CATEGORIES=['餐饮','交通','数码','居住','日用','医疗','娱乐','教育','其他'];
export const INCOME_CATEGORIES=['工资','奖金','兼职','经营','租金','投资','退款','其他'];
export const ASSET_CATEGORIES=['一般物品','数码','家电','家具','摄影器材','运动装备','交通工具','其他'];
export function paymentType(account){
  if(account.kind==='creditCard')return 'credit';
  if(isWalletBalanceAccount(account))return 'virtual';
  if(account.kind!=='cash')return '';
  if(['debit','virtual','cash'].includes(account.paymentType))return account.paymentType;
  const label=[account.name,account.institution].join(' ');
  if(/支付宝|微信|余额宝|paypal|云闪付|alipay|wechat/iu.test(label))return 'virtual';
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

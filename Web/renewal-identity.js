// Provider aliases help *find* a payment. Only an exact, distinctive name can
// authorize an automatic association. A plan's term is never inferred here.
const generic=/^(?:会员|订阅|消费|扣费|续费|支出|其他|自动续费|年卡|季卡|月卡|月付|年付|[sv]*vip|payment|subscription|membership|现金|余额|微信|支付宝|apple|苹果|腾讯|淘宝|京东|拼多多|超市|商店|付款|平台|未知|信用卡|交易|订单|账单|数字商品|网络服务|费用|服务|商户|test|\d+)$/iu;
export function renewalName(value){
  const key=String(value||'').normalize('NFKC').toLowerCase().trim().replace(/\s+/gu,' ');
  return key.length>=2&&!generic.test(key)?key:'';
}
const compact=value=>renewalName(value).replace(/\s+/gu,'');
export function serviceName(value){
  return renewalName(compact(value)
    .replace(/^(?:自动|连续)?(?:续费|续订|购买|开通|订阅)+/u,'')
    .replace(/(?:[-·_]|自动续费|订阅|续订|续费|扣费|服务费|连续|月付|年付|会员|年卡|季卡|月卡|包月|包年|包季|超级|年度|[s]?vip)+$/iu,''));
}
export function serviceKeys(member){
  return new Set([member?.name,member?.provider].flatMap(name=>[compact(name),serviceName(name)]).filter(Boolean));
}
export function belongsToService(member,...evidence){
  const names=serviceKeys(member);
  return evidence.some(value=>names.has(compact(value))||names.has(serviceName(value)));
}
export const distinctNameMatch=(row,log)=>{
  const name=renewalName(row?.name);
  return Boolean(name&&(renewalName(log?.title)===name||renewalName(log?.counterparty)===name));
};
// User-entered contracts and explicitly managed dates outrank purchase guesses.
export const protectedSubscription=row=>Boolean(row&&(row.purchaseOrigin!=='expense'||row.autoRenew||
  row.nextBillingDate||row.entitlements?.length||row.purchaseManagedDates===false||row.status==='paused'));


// Quickly discard unrelated titles before allocating candidate sets or running
// full Unicode normalization. Unusual Unicode and prefixes take the slow path.
const prefix=/^[自连续购开订\s]/u;
const asciiOrHan=/^[\x20-\x7e\u4e00-\u9fff]/u;
export function titleHits(index,initials,value){
  if(!value||typeof value!=='string')return null;
  if(asciiOrHan.test(value)&&!prefix.test(value)&&!initials.has(value[0].toLowerCase()))return null;
  const name=compact(value);
  if(!name)return null;
  const direct=index.get(name),alias=index.get(serviceName(name));
  if(!direct||direct===alias)return alias||direct;
  return alias?[...direct,...alias]:direct;
}

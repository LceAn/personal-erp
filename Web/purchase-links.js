// Historical imports keep the shop in title and the purchased item in memo.
import {spendingAmount, refundAmount} from './model.js?v=20270101.12';
import {purchaseBrands as brands} from './purchase-automation.js?v=20270101.12';
import {financeDay} from './recurrence.js?v=20270101.12';

export const purchaseKinds = {membership:'会员购买', digital:'数字购买', game:'游戏平台', movie:'电影票'};
const subscription = /会员|订阅|[sv]*vip\b|连续包[年月季]|超级年卡|年费套餐|月费套餐|续费/i;
const durable = /终[身生]|永久|买断/i;
const license = /激活码|序列号|软件授权|购买授权|软件许可|license key/i;
const retail = /会员价|会员折扣|会员优惠|会员积分|会员抵扣|会员购商品|会员商店|专属折扣|转让费/;
const platforms = [['Steam',/\bsteam\b/i],['Epic Games',/\bepic games\b/i],['PlayStation',/\bplaystation\b/i],['Nintendo',/\bnintendo\b/i]];
const cache = new WeakMap();
const normalize = value => String(value || '').normalize('NFKC').trim();
const keyOf = value => normalize(value).toLowerCase().replace(/[\s·_-]/gu,'');
const signal = (kind,name,billing='') => ({kind,name,billing});

function profileHints(state){
  const rows=[
    ...(state.memberships||[]).map(r=>signal('membership',r.name,'subscription')),
    ...(state.digitalAssets||[]).map(r=>signal(r.billing==='subscription'?'membership':'digital',r.title,r.billing)),
  ];
  return rows.filter(r=>r.name && keyOf(r.name).length>=3 && !/^(超级|高级|普通|家庭)?(会员|年卡|月卡|订阅|软件授权)$/u.test(r.name));
}

function identify(log,hints) {
  if(log.purchaseLink) return log.purchaseLink.kind === 'ignore' ? null : log.purchaseLink;
  const title = normalize(log.title);
  const memo=log.statementMemo || log.memo;
  const text = [title, memo, log.counterparty].map(normalize).join(' · ');
  const film = text.match(/《([^《》]{1,70})》/u);
  if(film && /影城|电影票|影院/.test(text)) return signal('movie',film[1]);
  const membershipFee=/会员费|会籍费|会员续费|会员年费|会员卡开卡/u.test(text);
  if((retail.test(text) && !membershipFee) || /(?:影城|影院)/.test(text) && !/(开卡|季卡续费|年卡续费)/.test(text)) return null;
  if(membershipFee && /山姆/.test(text))return signal('membership','山姆会员','subscription');
  const brand = brands.find(([,pattern])=>pattern.test(text))?.[0];
  const isMembership = subscription.test(text);
  // Storefront alone does not establish a product purchase or a game title.
  for(const [name,pattern] of platforms){
    if(pattern.test(text) && /purchase|游戏购买|商店购买|购买游戏|游戏消费|游戏充值/i.test(text)) return signal('game',name);
  }
  if((/\bicloud\b/i.test(text) && !/解锁|解id|绕过|维修|解锁服务|账号回收/i.test(text)) || brand && isMembership) return signal('membership',brand || 'iCloud+',durable.test(text)?'perpetual':'subscription');
  const fields=[title,...normalize(memo).split(' · ')].map(keyOf);
  const matches=hints.filter(hint=>fields.includes(keyOf(hint.name)));
  if(matches.length===1)return matches[0];
  if(license.test(text) || /软件买断|永久空间/.test(text)){
    const product=[title,...normalize(memo).split(' · ')].find(v=>license.test(v)||/软件买断|永久空间/.test(v));
    return signal('digital',brand || (product||title).slice(0,64),durable.test(text)?'perpetual':'');
  }
  if(isMembership && !/优惠券|享折扣|赠送会员|赠会员|会员专享价/.test(text)){
    // Avoid collapsing unnamed plans from unrelated shops into a single service.
    const detail = [title,...normalize(memo).split(' · ')].find(v=>subscription.test(v) && !/^(超级|高级)?会员$/.test(v));
    if(detail) return signal('membership',detail.replace(/[\s-]*\d{8,}.*$/u,'').slice(0,64),durable.test(detail)?'perpetual':'subscription');
  }
  return null;
}

export function purchaseSnapshot(state){
  if(cache.has(state))return cache.get(state);
  const refunds=new Map(), byLog=new Map(), groups=new Map();
  const hints=profileHints(state),members=new Map((state.memberships||[]).map(m=>[m.id,m]));
  for(const log of state.logs || []){
    if(log.kind==='purchaseRefund' && log.refundOfID){
      refunds.set(log.refundOfID,(refunds.get(log.refundOfID)||0)+refundAmount(state,log));
    }
  }
  for(const log of state.logs || []){
    if(!['expense','fixedAssetPurchase','commitmentTrigger'].includes(log.kind))continue;
    const member=members.get(log.renewalReceipt?.memberID);
    const hit=member?{...signal('membership',member.name,'subscription'),memberID:member.id}:identify(log,hints);
    if(!hit || !hit.name || !Object.hasOwn(purchaseKinds,hit.kind))continue;
    const paid=spendingAmount(state,log);
    if(!(paid>0))continue;
    const refunded=Math.min(paid,refunds.get(log.id)||0);
    const net=Math.round((paid-refunded)*100)/100;
    const key=member?'membership|receipt|'+member.id:[hit.kind,hit.billing||'',keyOf(hit.name)].join('|');
    if(!groups.has(key))groups.set(key,{...hit,key,net:0,rows:[]});
    const group=groups.get(key);
    group.rows.push({id:log.id,title:log.title,time:new Date(log.occurredAt).getTime(),day:financeDay(log.occurredAt),paid,refunded,net,accountID:log.entries[0]?.accountID});
    group.net+=net;
    byLog.set(log.id,group);
  }
  for(const group of groups.values())group.rows.sort((a,b)=>b.time-a.time||a.id.localeCompare(b.id));
  const result={byLog,groups:[...groups.values()].sort((a,b)=>b.rows[0].day.localeCompare(a.rows[0].day)||a.name.localeCompare(b.name,'zh-CN'))};
  cache.set(state,result);
  return result;
}

export function linkedProfile(state,group,type){
  const rows=(type==='membership'?state.memberships:state.digitalAssets)||[];
  if(group.memberID)return type==='membership'?rows.find(r=>r.id===group.memberID):null;
  const linked=rows.find(row=>row.purchaseGroupKey===group.key);
  if(linked)return linked;
  const name=keyOf(group.name);
  const candidates=rows.filter(row=>{
    const label=keyOf(row.name||row.title);
    return !row.purchaseGroupKey && (label===name || brands.some(([brand,re])=>keyOf(brand)===name && re.test(row.name||row.title)));
  });
  return candidates.length===1?candidates[0]:null;
}

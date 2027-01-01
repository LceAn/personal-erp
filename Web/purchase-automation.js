import {canTrackRenewal,nearCharge} from './renewal-match.js?v=20270101.12';
import {belongsToService,protectedSubscription} from './renewal-identity.js?v=20270101.12';
import { addFinanceDays, financeDay } from './recurrence.js?v=20270101.12';

const clean=value=>String(value??'').normalize('NFKC').replace(/[\p{C}]/gu,' ').trim();
export const purchaseNameKey=value=>clean(value).toLowerCase().replace(/[\s·_\-—]/gu,'');
export const purchaseBrands=[
 ['UU远程',/uu\s*远程/iu],['iCloud+',/\bicloud\b/iu],['百度网盘',/百度网盘|百度超级年卡/u],['夸克网盘',/夸克网盘/u],
 ['迅雷',/迅雷/u],['网易云音乐',/网易云音乐/u],['WPS',/\bwps|金山文档/iu],['京东 PLUS',/京东.{0,6}plus|plus.{0,6}京东/iu],
 ['88VIP',/88\s*vip/iu],['爱奇艺',/爱奇艺/u],['腾讯视频',/腾讯视频/u],['哔哩哔哩',/哔哩哔哩|bilibili/iu],
 ['Kimi',/\bkimi\b/iu],['uTools',/utools/iu],['Aimlabs',/aimlabs/iu],['拦截猫',/拦截猫/u],['Xterminal',/xterminal/iu],
 ['Shodan',/shodan/iu],['丰巢',/丰巢/u],['肯德基大神卡',/大神卡/u],['115网盘',/115\s*(网盘|云盘)/u],
 ['喜马拉雅',/喜马拉雅/u],['QQ音乐',/qq音乐/iu],['优酷',/优酷/u],
];
const service=value=>purchaseBrands.find(([,pattern])=>pattern.test(clean(value)))?.[0]||'';
const membershipCue=/会员|订阅|[sv]*vip\b|包月|包季|包年|年卡|季卡|月卡|续费|会籍/iu;
const durable=/终[身生]|永久|买断|激活码|软件授权/u;
const membershipsExcluded=/会员价|会员(?:折扣|优惠|积分|抵扣|专享|商店|购商品)|赠送?会员|优惠券|体验卡赠送|解锁|解id|账号回收/iu;
const equipment=/音箱|(?:AirPods|耳机)|显示器|投影仪|摄像机|相机|音响|麦克风|机械键盘|键盘|鼠标|路由器|交换机|(?:NAS|硬盘)|打印机|电动牙刷|吸尘器|洗衣机|冰箱|电视机|空调|(?:智能|机械|运动)手表|Apple\s*Watch|平板电脑|iPad|笔记本电脑|MacBook|手机|人体工学椅|办公椅|升降桌|行李箱/iu;
const equipmentExcluded=/维修|修理|保修费|租赁|租金|租用|二手卖出|配件|保护壳|手机壳|耳机套|保护膜|贴膜|键帽|维修包|延保|电池|支架|外壳|清洗|干洗|回收|话费|流量|充值|送人|送给|送朋友|代购|还了.{0,14}分期|已还.{0,8}分期|分期还款|计划购买|打算购买/u;
const plainName=value=>clean(value).replace(/^(?:我|帮我记|刚刚?|购买了?|买了|购入了?|开通了?|续费了?|续订了?)+\s*(?:一个|一台|一份|个)?\s*/u,'').replace(/[，,。！？!]+$/u,'').trim().slice(0,80);
const termNumber=value=>{
  if(/^\d+$/u.test(value))return Number(value);
  const text=value.replace(/两/gu,'二'), digits='零一二三四五六七八九';
  if(text==='十')return 10;
  if(text.length===1)return digits.indexOf(text);
  if(!/^[一二三四五六七八九]?十[一二三四五六七八九]?$/u.test(text))return 0;
  const [a,b]=text.split('十');
  return (a?digits.indexOf(a):1)*10+(b?digits.indexOf(b):0);
};
function coverage(text){
  const terms=[...text.matchAll(/([\d一二两三四五六七八九十]{1,4})\s*(?:个\s*)?(年|月|周|天)\s*(?:的\s*)?(?:期|会员|vip|订阅|有效期|[，,。；; ]|$)/giu)]
    .map(([,value,unit])=>({unit:unit==='天'||unit==='周'?'day':'month', count:termNumber(value)*(unit==='年'?12:unit==='周'?7:1)}))
    .filter(item=>item.count>0&&item.count<=(item.unit==='month'?120:3660));
  const distinct=new Set(terms.map(item=>item.unit+item.count));
  if(distinct.size>1)return null;
  if(terms.length)return {...terms[0],estimated:false};
  for(const [re,count] of [[/半年/u,6],[/年卡|包年|年会员|年度会员|年费会员/u,12],[/季卡|包季|季度会员/u,3],[/月卡|包月|月会员|月度会员/u,1]])if(re.test(text))return {unit:'month',count,estimated:false};
  return {unit:'month',count:1,estimated:true};
}
function endDate(day,term){
  if(term.unit==='day')return addFinanceDays(day,term.count);
  const [year,month,date]=day.split('-').map(Number);
  const next=new Date(Date.UTC(year,month-1+term.count,1));
  const end=new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth()+1,0)).getUTCDate();
  next.setUTCDate(Math.min(date,end));
  return next.toISOString().slice(0,10);
}
const isGeneric=value=>/^(?:开通|续费)?(?:高级|超级|普通|家庭)?(?:会员|订阅|vip|svip|年卡|月卡)$/iu.test(value);

export function describePurchase(log,{description='',hint=null,rule=null}={}){
  const title=plainName(log.title);
  if(!title||rule==='none'||log.purchaseLink?.kind==='ignore'||/[\p{C}]/u.test(log.title))return null;
  const evidence=[clean(log.title),clean(description).slice(0,440),clean(log.statementMemo||log.memo).slice(0,220)].filter(Boolean).join(' · ');
  const declared=hint&&['physical','subscription'].includes(hint.kind)&&typeof hint.name==='string'&&hint.name.length<=80
    && clean(description).includes(clean(hint.name))?plainName(hint.name):'';
  const physical=equipment.test(title);
  if(rule!=='membership'&&!equipmentExcluded.test(evidence)&&!membershipCue.test(title)&&
    (physical||rule==='possession'||(hint?.kind==='physical'&&declared&&/数码|日用|居住/u.test(log.category||'')&&/购买|买了|买入|购入|下单|入手/u.test(description)))){
    return {kind:'possession',name:hint?.kind==='physical'&&declared&&!physical?declared:title};
  }
  const brand=service(evidence);
  const namedMembership=brand||(!isGeneric(title)&&membershipCue.test(title)?title:'')||(hint?.kind==='subscription'&&declared&&!isGeneric(declared)?declared:'');
  if(rule!=='possession'&&!membershipsExcluded.test(evidence)&&!durable.test(evidence)
     && (membershipCue.test(evidence)||brand==='iCloud+'||rule==='membership')&&(namedMembership||rule==='membership'&&!isGeneric(title))){
    const term=coverage(evidence);
    const name=namedMembership||title;
    if(term)return {kind:'membership',name,groupKey:'membership|subscription|'+purchaseNameKey(name),
      term,renewal:/续费|续订|续了|延长|续期/u.test(evidence)};
  }
  return null;
}

function replace(rows,row){
  return rows.some(item=>item.id===row.id)?rows.map(item=>item.id===row.id?row:item):[...rows,row];
}
function paymentAmount(log){return Math.abs(Number(log.entries?.[0]?.monetaryDelta||0));}
function fullyRefunded(state,log){
  return state.logs.filter(row=>row.refundOfID===log.id).reduce((sum,row)=>sum+paymentAmount(row),0)>=paymentAmount(log)-0.001;
}
const sameName=(left,right)=>purchaseNameKey(left)===purchaseNameKey(right)||
  Boolean(service(left)&&service(left)===service(right));
const baselineOf=member=>({
  renewalDate:member.renewalDate,nextBillingDate:member.nextBillingDate,status:member.status,price:member.price,
  billingCycle:member.billingCycle,purchaseTerm:member.purchaseTerm,
});

function rerenderMember(state,profileID){
  const member=state.memberships.find(row=>row.id===profileID);
  if(!member||member.purchaseManagedDates===false||member.billingAnchor)return;
  const source=state.logs.filter(row=>row.purchaseAutomation?.profileID===member.id&&!fullyRefunded(state,row))
    .sort((a,b)=>a.occurredAt.localeCompare(b.occurredAt));
  const base=member.purchaseBaseline||{};
  let date=financeDay(base.renewalDate||base.nextBillingDate||''),activePeriod=null;
  for(const item of source){
    const {term,renewal}=item.purchaseAutomation;
    const paid=financeDay(item.occurredAt);
    const start=renewal&&date>paid?date:paid;
    const until=endDate(start,term);
    if(!activePeriod||until>=activePeriod.until)activePeriod={start,until,term,price:paymentAmount(item)};
    if(!date||until>date)date=until;
  }
  if(!activePeriod){
    state.memberships=replace(state.memberships,{...member,...base,status:base.status||'cancelled',
      purchaseTerm:base.purchaseTerm||null,renewalDate:base.renewalDate,nextBillingDate:base.nextBillingDate,purchaseCoverage:null});
    return;
  }
  // A one-time purchase is an entitlement. Only an already-configured automatic
  // renewal should inherit a future charge date.
  const {term}=activePeriod;
  state.memberships=replace(state.memberships,{
    ...member,status:member.status==='paused'?'paused':'active',price:activePeriod.price,
    billingCycle:term.unit==='month'&&term.count===12?'yearly':'monthly',purchaseTerm:term,
    renewalDate:date,nextBillingDate:member.autoRenew?date:undefined,purchaseCoverage:activePeriod,
  });
}

export function reconcilePurchaseAutomation(state,log){
  const link=log?.purchaseAutomation;
  if(!link?.profileID)return state;
  if(link.kind==='membership')rerenderMember(state,link.profileID);
  if(link.kind==='possession'){
    const row=state.possessions.find(value=>value.id===link.profileID);
    if(row){
      const present=state.logs.some(value=>value.id===log.id);
      const invalid=present&&fullyRefunded(state,log);
      const asset={...row,purchaseVoided:invalid?'refund':!present&&row.purchaseOrigin==='expense'?'removed':undefined};
      if(!present)delete asset.sourceLogID;
      else if(!invalid)asset.purchaseDate=log.occurredAt;
      state.possessions=replace(state.possessions,asset);
    }
  }
  return state;
}

export function linkExpensePurchase(state,id,evidence={}){
  const log=state.logs.find(item=>item.id===id);
  if(log?.renewalReceipt||log?.kind!=='expense'||log.entries.length!==1||log.purchaseAutomation||!paymentAmount(log)||fullyRefunded(state,log))return state;
  const account=state.accounts.find(row=>row.id===log.entries[0].accountID);
  if(!account||!['人民币','CNY'].includes(account.currency||'人民币'))return state;
  const signal=describePurchase(log,evidence);
  if(!signal)return state;
  let profileID, status='linked';
  if(signal.kind==='possession'){
    const existing=state.possessions.filter(item=>item.sourceLogID===log.id||!item.sourceLogID&&sameName(item.name,signal.name)&&
      item.purchaseStatus==='purchased'&&financeDay(item.purchaseDate||'')===financeDay(log.occurredAt)&&
      Math.abs(Number(item.purchasePrice)-paymentAmount(log))<.005&&!item.purchaseVoided);
    if(existing.length>1)status='review';
    else {
      const previous=existing[0];
      profileID=previous?.id||'purchase-item-'+log.id;
      state.possessions=replace(state.possessions,previous?{...previous,sourceLogID:log.id}:{
        id:profileID,name:signal.name,category:log.category||'一般物品',purchaseStatus:'purchased',
        purchaseDate:log.occurredAt,purchasePrice:paymentAmount(log),platform:clean(evidence.merchant).slice(0,60),
        hobbyID:log.hobbyID,sourceLogID:log.id,purchaseOrigin:'expense',
      });
    }
  }else {
    const existing=state.memberships.filter(item=>item.purchaseGroupKey===signal.groupKey||!item.purchaseGroupKey&&sameName(item.name,signal.name));
    // A VIP label is not proof of a new term, price, or debit mandate.
    // The renewal desk can reconcile this charge without changing the contract.
    if(existing.some(protectedSubscription)||state.memberships.some(item=>protectedSubscription(item)&&
      belongsToService({name:item.name,provider:canTrackRenewal(item)&&nearCharge(item,financeDay(log.occurredAt))?item.provider:''},signal.name,log.title,log.counterparty)))return state;
    const alternate=state.digitalAssets?.filter(item=>item.billing==='subscription'&&
      (item.purchaseGroupKey===signal.groupKey||!item.purchaseGroupKey&&sameName(item.title,signal.name)))||[];
    if(existing.length>1||!existing.length&&alternate.length>1)status='review';
    else {
      const previous=existing[0],legacy=alternate[0];
      profileID=previous?.id||'purchase-member-'+log.id;
      const accountID=['cash','creditCard'].includes(account.kind)?account.id:undefined;
      state.memberships=replace(state.memberships,previous?{...previous,purchaseGroupKey:signal.groupKey,
        purchaseBaseline:previous.purchaseBaseline||baselineOf(previous)}:{
        id:profileID,name:signal.name,provider:service(signal.name),category:log.category||'其他',status:'active',billingCycle:'monthly',
        purchaseGroupKey:signal.groupKey,paymentAccountID:accountID,autoRenew:false,purchaseOrigin:'expense',
        ...(legacy?{purchaseBaseline:{renewalDate:legacy.expiresAt,status:legacy.status==='active'?'active':'cancelled'}}:{}),
      });
      if(!previous&&legacy&&!legacy.membershipID)state.digitalAssets=replace(state.digitalAssets,{...legacy,membershipID:profileID});
    }
  }
  const linked={...log,purchaseAutomation:{...signal,profileID,status}};
  if(signal.kind==='membership'&&!log.purchaseLink)linked.purchaseLink={kind:'membership',name:signal.name,billing:'subscription'};
  state.logs=replace(state.logs,linked);
  return reconcilePurchaseAutomation(state,linked);
}

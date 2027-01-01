import {financeDay} from './recurrence.js?v=20270101.12';

// Money is in hundredths of the ORIGINAL currency. Never convert foreign receipts 1:1.
const words=s=>String(s??'').replace(/&amp;/gi,'&').replace(/&trade;|[®™©]/gi,'').normalize('NFKC').trim();
export const steamName=s=>words(s).toLowerCase().replace(/&/g,'and').replace(/[^\p{L}\p{N}+]/gu,'');
const tidy=s=>words(s).replace(/\s+/g,' ').trim().slice(0,260);
const dateOf=s=>{
 const p=String(s).trim().match(/^(\d{4})\s*[-年/]\s*(\d{1,2})\s*[-月/]\s*(\d{1,2})\s*日?$/);
 if(!p)return '';
 const day=p[1]+'-'+p[2].padStart(2,'0')+'-'+p[3].padStart(2,'0');
 const ms=Date.parse(day+'T00:00:00Z');
 return day>='2003-01-01'&&Number.isFinite(ms)&&new Date(ms).toISOString().startsWith(day)?day:'';
};
const units=[['ARS',/^ARS\$/i],['BRL',/^R\$/i],['IDR',/^Rp/i],['RUB',/(?:руб\.?|₽)$/i],['TRY',/(?:TL|₺)$/i],['CNY',/^(?:¥|CNY|RMB)/i],['USD',/^(?:US\$|USD)/i],['EUR',/€/],['GBP',/£/]];
export function steamMoney(value){
 let s=words(value).replace(/\s/g,'');
 const currency=units.find(([,re])=>re.test(s));
 if(!currency)return null;
 s=s.replace(currency[1],'');
 if(['ARS','BRL','RUB','TRY','EUR'].includes(currency[0])&&s.includes(',')){
   if(!/^(?:\d+|\d{1,3}(?:\.\d{3})+),\d{1,2}$/.test(s))return null;
   s=s.replace(/\./g,'').replace(',','.');
 }else if(/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(s))s=s.replace(/,/g,'');
 if(!/^\d{1,10}(\.\d{1,2})?$/.test(s))return null;
 return {currency:currency[0],minor:Math.round(Number(s)*100)};
}
export const steamPrice=(minor,currency)=>new Intl.NumberFormat('zh-CN',{style:'currency',currency,currencyDisplay:currency==='CNY'?'symbol':'code',maximumFractionDigits:2}).format(minor/100);
const matches=(name,game)=>steamName(name)===steamName(game.title);
const simpleName=name=>name.replace(/ Limited Free Promotional Package.*/i,'').replace(/(?:\s+-)?\s*(?:\((?:WW|Asia|CN|ROW|China|Rest of World)\)|- (?:CN|ROW|Asia))$/i,'').replace(/\s+- Retail(?: - Digital)?$/i,'').trim();
function identify(games,name,app){
 if(app&&!Array.isArray(app)&&/^\d{1,10}$/.test(String(app)))return games.find(g=>String(g.externalID)===String(app));
 const exact=games.filter(g=>matches(name,g));
 const simple=exact.length?exact:games.filter(g=>matches(simpleName(name),g));
 return simple.length===1?simple[0]:null;
}
const lines=s=>String(s||'').split(/\r?\n/).map(tidy).filter(Boolean);
const payMethod=type=>/支付宝|alipay/i.test(type)?'alipay':/微信|wechat/i.test(type)?'wechat':/万事达|mastercard|visa|银联|信用卡/i.test(type)?'card':/贝宝|paypal/i.test(type)?'paypal':/钱包|wallet/i.test(type)?'wallet':'other';
const keyOf=o=>JSON.stringify([o.day,o.kind,o.currency,o.minor,o.channel,o.items.map(i=>steamName(i.name))]);
const hash=s=>{let a=5381,b=17;for(const c of s){a=Math.imul(a,33)^c.codePointAt(0);b=Math.imul(b,131)^c.codePointAt(0);}return (a>>>0).toString(36)+'-'+(b>>>0).toString(36);};
export const isGift=o=>o.kind==='gift'||o.kind==='giftRefund';
export const isRefund=o=>o.kind==='refund'||o.kind==='giftRefund';
export const steamChannels={alipay:'支付宝',wechat:'微信支付',wallet:'Steam 钱包',card:'银行卡',paypal:'PayPal',other:'其他'};
export const steamKinds={gift:'送礼',giftRefund:'送礼退款',purchase:'购买',refund:'退款',topup:'游戏内消费'};
const licenceTypes={'免费赠送':'free','礼物/玩家通行证':'gift','零售':'retail','Steam 商店':'store'};
function parseOrder(row,games,aliases){
 const [date,desc,type,total,details=[]]=row;
 const day=dateOf(date),parts=lines(type),action=parts[0]?.split(/\s+/)[0],channel=payMethod(type);
 if(!/^(购买|礼物购买|退款|游戏内购买)$/.test(action)||/钱包资金|Steam Wallet|Steam 社区市场/.test(desc))return;
 const money=steamMoney(total);
 if(!day||!money||!money.minor)return false;
 const gift=action==='礼物购买'||/礼物已发送|礼物接收者/.test(desc),refund=action==='退款';
 const kind=refund?(gift?'giftRefund':'refund'):gift?'gift':action==='游戏内购买'?'topup':'purchase';
 let names=lines(String(desc).split(/礼物已发送|礼物接收者/)[0]).filter(n=>n!=='退款');
 if(!names.length||names.length>200)return false;
 const topup=kind==='topup';
 const target=names[0];
 if(topup)names=[names.join(' · ').slice(0,260)];
 const items=names.map((name,i)=>{
   const alias=aliases.get(steamName(topup?target:name));
   const game=gift?null:identify(games,topup?target:name,alias?.[1]);
   const item={name,minor:names.length===1?money.minor:null};
   if(game)item.gameID=game.id;
   else if(!gift&&Array.isArray(alias?.[1])){
     const bundle=games.filter(g=>alias[1].some(id=>String(id)===String(g.externalID))).map(g=>g.id);
     if(bundle.length)item.bundle=bundle;
   }
   if(topup||alias?.[2]==='dlc')item.costKind=topup?'topup':'dlc';
   if(names.length>1&&Array.isArray(details)&&details.length){
     const line=String(details[i]||''),at=line.lastIndexOf(' - '),p=steamMoney(line.slice(at+3));
     if(at<0||steamName(line.slice(0,at))!==steamName(name)||p?.currency!==money.currency)throw Error('收据分项的物品或币种与订单不符');
     item.minor=p.minor;
   }
   return item;
 });
 if(items[0].minor!==null&&items.reduce((a,i)=>a+i.minor,0)!==money.minor)throw Error('收据分项合计与订单总额不符');
 let external=channel==='wallet'?0:money.minor;
 if(channel!=='wallet'&&/钱包|wallet/i.test(type)){
   const leg=parts.find(p=>payMethod(p)===channel),paid=steamMoney(leg?.replace(/支付宝|微信支付|alipay|wechat pay|万事达卡|贝宝/ig,''));
   const wallet=steamMoney(parts.find(p=>payMethod(p)==='wallet')?.replace(/钱包资金|钱包|wallet/ig,''));
   if(paid?.currency!==money.currency||wallet?.currency!==money.currency||paid.minor+wallet.minor!==money.minor)return false;
   external=paid.minor;
 }
 return {day,kind,channel,...money,external,items};
}
const sameItems=(a,b)=>a.items.length===b.items.length&&a.items.every((it,i)=>steamName(it.name)===steamName(b.items[i].name));
function pairRefunds(orders){
 const used=new Set();
 for(const r of orders.filter(isRefund).sort((a,b)=>a.day.localeCompare(b.day))){
   const parent=orders.filter(o=>!isRefund(o)&&!used.has(o.id)&&isGift(o)===isGift(r)&&o.day<=r.day&&o.currency===r.currency&&sameItems(o,r)&&o.minor===r.minor)
     .sort((a,b)=>b.day.localeCompare(a.day))[0];
   if(!parent)continue;
   used.add(parent.id);r.original=parent.id;
   r.items=parent.items.map(i=>({...i}));
 }
}
export function mergeSteamHistory(state,input){
 const prior=state.steamHistory||{},games=state.games.filter(g=>g.platform==='steam'&&!g.archived&&g.status!=='wishlist');
 const orders=new Map((prior.orders||[]).map(o=>[o.id,{...o}]));
 const licences=new Map((prior.licenses||[]).map(l=>[l.gameID,l]));
 const aliases=new Map((input.aliases||[]).map(v=>[steamName(v[0]),v]));
 const count=new Map();let ignored=0,invalid=0,seen=0;
 if(!Array.isArray(input.orders)||input.orders.length>3000||!Array.isArray(input.licenses||[])||(input.licenses||[]).length>6000)throw Error('请选择有效的 Steam 购买记录或许可清单');
 for(const row of input.orders){
   if(!Array.isArray(row))throw Error('Steam 交易格式无效');
   const order=parseOrder(row,games,aliases);
   if(!order){order===false?invalid++:ignored++;continue;}
   const key=keyOf(order),seq=(count.get(key)||0)+1;count.set(key,seq);
   order.id='st-'+hash(key)+'-'+seq;
   const old=orders.get(order.id);
   if(old){
     if(keyOf(old)!==key)throw Error('订单标识冲突');
     order.items=order.items.map((it,i)=>({...old.items[i],...it,minor:it.minor??old.items[i].minor}));
     if(old.paid!=null)order.paid=old.paid;
   }
   // A reduced statement amount can be confirmed separately from the Steam price.
   const proof=row[5];
   if(Number.isSafeInteger(proof)&&proof>0&&proof<order.external&&order.currency==='CNY'&&!isRefund(order))order.paid=proof;
   orders.set(order.id,order);seen++;
 }
 for(const row of input.licenses||[]){
   const day=dateOf(row[0]),name=tidy(String(row[1]).replace(/^移除\s*/,''));
   const type=Object.hasOwn(licenceTypes,row[2])&&licenceTypes[row[2]];
   if(!day||!type||!name||/free weekend|试玩周末/i.test(name))continue;
   const alias=aliases.get(steamName(name));if(alias?.[2]==='dlc')continue;
   const g=identify(games,name,alias?.[1]);if(!g)continue;
   const old=licences.get(g.id);
   if(!old||old.day<day)licences.set(g.id,{gameID:g.id,day,name,type});
   seen++;
 }
 for(const [name,[,ids]] of aliases){
   if(!Array.isArray(ids))continue;
   const row=(input.licenses||[]).find(v=>steamName(v?.[1])===name);
   if(!row||!dateOf(row[0])||!Object.hasOwn(licenceTypes,row[2]))continue;
   for(const g of games.filter(g=>ids.some(id=>String(id)===String(g.externalID)))){
     if(!licences.has(g.id))licences.set(g.id,{gameID:g.id,day:dateOf(row[0]),name:tidy(row[1]),type:licenceTypes[row[2]]});
   }
 }
 if(!seen)throw Error('未识别到有效记录。请复制 Steam 简体中文消费历史或许可表格，包含日期、物品和金额。');
 if(orders.size>6000)throw Error('购买历史超出容量');
 const list=[...orders.values()].sort((a,b)=>b.day.localeCompare(a.day));
 pairRefunds(list);
 return {history:{orders:list,licenses:[...licences.values()]},added:list.length-(prior.orders?.length||0),invalid,ignored};
}

function paymentKey(day,channel,minor,refund){return [day,channel,minor,refund?'income':'expense'].join('/');}
// One payment can cover several games. Allocate a ledger ID to the ORDER only.
// Run both uniqueness checks on every render, including after statement corrections.
export function steamReconcile(state,getAmount){
 const history=state.steamHistory||{},manual=new Set((state.gameCosts||[]).filter(c=>c.source!=='steam'&&!c.archived).map(c=>c.logID));
 const orders=history.orders||[];
 const payments=new Map(),claims=new Map(),links=new Map(),conflicts=new Set(),candidates=[];
 if(!orders.length)return {orders,links,conflicts,candidates};
 const append=(m,k,v)=>{if(!m.has(k))m.set(k,[]);m.get(k).push(v);};
 for(const log of state.logs||[]){
   if(!['expense','income'].includes(log.kind)||manual.has(log.id)||log.purchaseLink?.kind&&log.purchaseLink.kind!=='auto'&&log.purchaseLink.kind!=='game')continue;
   const channel=/^(wechat|alipay):/.exec(log.importKey||'')?.[1];
   if(!channel||!(/^(Steam|Valve|Valve Corporation|蒸汽平台)$/i.test(log.counterparty?.trim())||/\bSteam Purchase\b/i.test(log.title)))continue;
   const minor=Math.round(getAmount(state,log,log.kind==='income'?'refund':'purchase')*100);
   if(!(minor>0))continue;
   const day=financeDay(log.occurredAt),key=paymentKey(day,channel,minor,log.kind==='income');
   append(payments,key,log.id);
   candidates.push({day,channel,minor,logID:log.id,kind:log.kind});
 }
 for(const o of orders){
   if(o.currency!=='CNY'||!['wechat','alipay'].includes(o.channel)||!o.external)continue;
   append(claims,paymentKey(o.day,o.channel,o.paid??o.external,isRefund(o)),o);
 }
 for(const [key,rows] of claims){
   const logs=payments.get(key)||[];
   if(rows.length===1&&logs.length===1)links.set(rows[0].id,logs[0]);
   else if(logs.length)for(const o of rows)conflicts.add(o.id);
 }
 return {orders,links,conflicts,candidates};
}
export function installHistory(state,input,getAmount){
 const {history}=mergeSteamHistory(state,input);
 const manual=state.gameCosts.filter(c=>c.source!=='steam');
 const costs=[...manual],occupied=new Set(manual.filter(c=>!c.archived&&c.costKind==='purchase').map(c=>c.gameID));
 const games=new Map(state.games.map(g=>[g.id,g]));
 const {links}=steamReconcile({...state,gameCosts:manual,steamHistory:history},getAmount);
 const refunded=new Set(history.orders.map(r=>r.original).filter(Boolean));
 const existing=new Set(manual.filter(c=>!c.archived).map(c=>[c.gameID,c.costKind,c.date,c.amount].join('/')));
 for(const o of history.orders){
   if(isGift(o)||o.currency!=='CNY'||(isRefund(o)&&!o.original))continue;
   for(const [i,it] of o.items.entries()){
     const g=games.get(it.gameID);
     if(!g||it.minor==null||g.status==='wishlist')continue;
     const kind=it.costKind||'purchase',amount=it.minor/100;
     if(kind==='purchase'&&(occupied.has(g.id)||['free','gift','shared'].includes(g.ownership)))continue;
     if(existing.has([g.id,kind,o.day,amount].join('/')))continue;
     if(manual.some(c=>!c.archived&&c.gameID===g.id&&c.costKind===kind&&c.source==='ledger'))continue;
     const memo=[it.name, o.items.length>1?'合购分项':'',o.external<o.minor&&o.external>0?'组合支付':''].filter(Boolean).join(' · ');
     costs.push({id:'steam:'+o.id+':'+i,source:'steam',orderID:o.id,gameID:g.id,amount,date:o.day,
       costKind:isRefund(o)?'refund':kind,refunded:refunded.has(o.id),note:memo,archived:false});
   }
 }
 state.gameCosts=costs;
 state.steamHistory=history;
 return {orders:history.orders.length,links:links.size,items:costs.length-manual.length};
}
export function steamInfo(state){
 const h=state.steamHistory;
 const info=new Map(),totals=new Map(),gifts=new Map();
 if(!h)return {info,totals,gifts};
 const get=id=>{if(!info.has(id))info.set(id,{entries:[],foreign:new Map()});return info.get(id);};
 for(const l of h.licenses)get(l.gameID).license=l;
 const refunded=new Set(h.orders.map(o=>o.original).filter(Boolean));
 for(const o of h.orders){
   if(isRefund(o)&&!o.original)continue;
   const sum=isGift(o)?gifts:totals;
   sum.set(o.currency,(sum.get(o.currency)||0)+(isRefund(o)?-1:1)*o.minor);
   if(refunded.has(o.id)&&!isGift(o)){
     for(const it of o.items)if(it.gameID&&!it.costKind)get(it.gameID).refunded=true;
   }
   if(isGift(o)||isRefund(o)||refunded.has(o.id))continue;
   for(const it of o.items){
     for(const gid of it.gameID?[it.gameID]:it.bundle||[]){
       const g=get(gid);
       g.entries.push({order:o,item:it});
       if(it.gameID&&it.minor!=null&&o.currency!=='CNY')g.foreign.set(o.currency,(g.foreign.get(o.currency)||0)+it.minor);
       if(!it.costKind){
         if(it.minor!=null&&it.gameID)g.known=true;
         else g.bundle=true;
         g.day=o.day;
       }
     }
   }
 }
 return {info,totals,gifts};
}

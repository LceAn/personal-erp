// A statement can provide evidence for a payment already in this ledger.
// Never infer a second expense from a confirmed match. Identity and amount
// use the original receipt, even if the customer later received a refund.
import {financeDay} from './recurrence.js?v=20270101.12';
import {billingAccount,currencyCode} from './billing-sources.js?v=20270101.12';
import {logSnapshot} from './ledger-activity.js?v=20270101.12';

const cents=value=>Math.round(Number(value)*100);
const compact=value=>String(value||'').normalize('NFKC').toLowerCase().replace(/[\s·•:：,，()（）\[\]【】]+/gu,'').trim();
const common=new Set(['支付','收款','付款','消费','支出','即时支出','收入','充值','转账','退款','银行卡','支付宝','微信','微信支付','商户消费',
  '账单支出','账单收入','其他','其他收入','交易','超市','淘宝','京东','拼多多','美团','中国铁路','铁路车票','车票','机票','火车票','12306',
  '购物','餐饮','午餐','早餐','晚餐','工资','红包','payment','expense','income','transfer','purchase','other','alipay','wechat']);
const identity=text=>{
  const value=compact(text);
  return value.length>=2&&!common.has(value)&&/\p{L}/u.test(value)?value:'';
};
const names=row=>[...new Set([identity(row.counterparty),identity(row.title)].filter(Boolean))];
const source=value=>String(value||'').split(':')[0];
const stamp=a=>[a.id,a.name,a.lastFour,a.kind,a.currency,a.status,!!a.archived];
const dayCache=new WeakMap();
function dayFor(log){
  if(!dayCache.has(log))dayCache.set(log,financeDay(log.occurredAt));
  return dayCache.get(log);
}
const key=(id,income,amount)=>id+(income?'|+':'|-')+cents(amount);
// A large import looks for existing manual postings. Don't build an index
// of all previously imported rows just to exclude them. The reverse index
// is needed only when a person records a new, potentially duplicate payment.
const forward=new WeakMap(),reverse=new WeakMap();
function index(state,manual){
  const indexCache=manual?reverse:forward;
  const {logs,accounts,trips}=state;
  const prior=indexCache.get(state);
  if(prior&&prior.logs===logs&&prior.size===logs.length&&prior.accounts===accounts&&prior.trips===trips)return prior;
  const payers=new Map(accounts.filter(a=>billingAccount(a)&&currencyCode(a.currency)==='CNY').map(a=>[a.id,a]));
  const tickets=new Map(),groups=new Map(),refunds=new Map();
  for(const trip of trips||[])for(const ticket of trip.tickets||[]){
    if(ticket.logID)tickets.set(ticket.logID,{trip,ticket});
  }
  for(const log of logs){
    if(log.kind==='purchaseRefund'&&log.refundOfID){
      if(!refunds.has(log.refundOfID))refunds.set(log.refundOfID,[]);
      refunds.get(log.refundOfID).push(log);
    }
    if(Boolean(log.importKey)!==manual||log.statementReceipt&&!manual)continue;
    if(!['income','expense'].includes(log.kind)||!log.id||!log.occurredAt||log.entries?.length!==1||
        log.commitmentID||log.renewalReceipt||log.mealCardID||log.installmentTerms||log.cardInstallmentTerms)continue;
    const line=log.entries[0],a=payers.get(line.accountID);
    if(!a||line.benefitID)continue;
    const income=log.kind==='income',amount=line.monetaryDelta*(income||a.kind==='creditCard'?1:-1);
    if(!Number.isFinite(amount)||amount<=0)continue;
    const k=key(a.id,income,amount);
    if(!groups.has(k))groups.set(k,{list:[]});
    groups.get(k).list.push(log);
  }
  const result={logs,size:logs.length,accounts,trips,payers,tickets,refunds,groups};
  indexCache.set(state,result);return result;
}
const add=(map,k,row)=>{
  if(!map.has(k))map.set(k,[]);
  map.get(k).push(row);
};
function bucket(group,day){
  // Most amounts are unique. Derive days only within amounts that actually
  // occur in the incoming batch. Repeated amounts use one day index.
  if(!group.days){
    group.days=new Map();
    for(const log of group.list){
      const id=dayFor(log);
      if(!group.days.has(id))group.days.set(id,{list:[],byName:new Map(),byCode:new Map()});
      const part=group.days.get(id);
      part.list.push(log);
      for(const label of names(log))add(part.byName,label,log);
    }
  }
  return group.days.get(day);
}
const services=text=>[...new Set(Array.from(String(text||'').normalize('NFKC').toUpperCase()
  .matchAll(/(?:^|[^A-Z0-9])([GDCZTKSLY]\d{1,4}|(?:[A-Z]{2}|\d[A-Z]|[A-Z]\d)\d{3,4})(?![A-Z0-9])/gu),m=>m[1]))];
const ticketText=t=>t?[t.id,t.code,t.from,t.to,t.departAt,t.arriveAt,t.price,t.logID]:null;
function ticketMatch(ticket,row,codes){
  if(!ticket||!['rail','flight'].includes(ticket.mode)||codes.length!==1||!ticket.code||codes[0]!==ticket.code)return false;
  const text=compact([row.title,row.counterparty,row.memo].join('\n'));
  const from=compact(ticket.from).replace(/站$/u,''),to=compact(ticket.to).replace(/站$/u,'');
  return from.length>1&&to.length>1&&!from.includes(to)&&!to.includes(from)&&text.includes(from)&&text.indexOf(from)<text.indexOf(to);
}
function metadata(log,lookup){
  const a=lookup.payers.get(log.entries[0].accountID);
  const fare=lookup.tickets.get(log.id);
  const refunds=lookup.refunds.get(log.id)||[];
  return JSON.stringify(['payment',logSnapshot(log),log.importKey,stamp(a),ticketText(fare?.ticket),
    fare?.trip?.id,refunds.map(logSnapshot).sort()]);
}
export const MAX_PAYMENT_CHOICES=12;
export function paymentCandidates(state,row,{manual=false,excluded=new Set()}={}){
  if(!row.accountID||!row.occurredAt||!(Number(row.amount)>0))return [];
  const lookup=index(state,manual),group=lookup.groups.get(key(row.accountID,row.direction==='收入',row.amount));
  if(!group)return [];
  const day=financeDay(row.occurredAt),part=bucket(group,day);
  if(!part||!day)return [];
  const exact=new Set(),codes=lookup.tickets.size?services([row.title,row.counterparty,row.memo].join('\n')):[];
  for(const name of names(row)){
    for(const log of part.byName.get(name)||[]){
      if(exact.size>=MAX_PAYMENT_CHOICES)break;
      if(!excluded.has(log.id))exact.add(log);
    }
  }
  if(codes.length===1){
    if(!part.codeIndex){
      for(const log of part.list){
        const code=lookup.tickets.get(log.id)?.ticket.code;
        if(code)add(part.byCode,code,log);
      }
      part.codeIndex=true;
    }
    for(const log of part.byCode.get(codes[0])||[]){
      if(exact.size>=MAX_PAYMENT_CHOICES)break;
      if(!excluded.has(log.id)&&ticketMatch(lookup.tickets.get(log.id)?.ticket,row,codes))exact.add(log);
    }
  }
  // One clear identity can be pre-selected. A shared amount by itself is
  // always a question and never grounds for blocking a legacy import.
  const found=[...exact];
  if(!manual)for(const log of part.list){
    if(found.length>=MAX_PAYMENT_CHOICES)break;
    if(!exact.has(log)&&!excluded.has(log.id))found.push(log);
  }
  return found.map(log=>{
    const fare=lookup.tickets.get(log.id),sameName=exact.has(log),refunded=lookup.refunds.has(log.id);
    const reason=sameName?ticketMatch(fare?.ticket,row,codes)?'ticket':'name':'amount';
    return {payment:true,log,amount:Math.abs(log.entries[0].monetaryDelta),sameAmount:true,sameName,
      reason,refunded,trip:fare?.trip?.title,ticket:fare?.ticket?.code,snapshot:metadata(log,lookup)};
  });
}

export const isPaymentSource=log=>log?.statementReceipt?.scope==='payment';
function history(log,event){
  const revision=(Number(log.paymentSourceRevision)||0)+1;
  const e={...event,revision,at:new Date().toISOString()};
  return {paymentSourceRevision:revision,paymentSourceHistory:[e,...(log.paymentSourceHistory||[])].slice(0,20)};
}
export function attachPayment(log,row,receipt,reason){
  const attached={...receipt,scope:'payment',basis:reason};
  return {...log,importKey:row.importKey,statementReceipt:attached,...history(log,{action:'attached',
    batchID:receipt.batchID,basis:reason,source:source(row.importKey)})};
}
export function removePaymentSource(log,action,operation){
  const {statementReceipt,importKey,...rest}=log;
  return {...rest,...history(log,{action,operation,batchID:statementReceipt.batchID,source:source(importKey)})};
}
export function sourceRequest(log,id){
  return {recordType:'paymentSource',action:'detach',id,logID:log.id,expectedLog:logSnapshot(log),
    expectedSource:log.importKey,expectedBatch:log.statementReceipt?.batchID};
}
export function sourceDetached(log,id){
  return !!id&&log?.paymentSourceHistory?.some(e=>e.operation===id&&e.action==='detach');
}
export function detachPayment(state,input,fail){
  const {id,logID,action,expectedLog,expectedSource,expectedBatch}=input;
  const log=state.logs.find(l=>l.id===logID);
  if(!log||typeof id!=='string'||!id.trim()||id.length>180||action!=='detach')fail('请选择已核对的账单来源');
  if(sourceDetached(log,id))return state;
  if(!isPaymentSource(log)||!log.importKey||log.importKey!==expectedSource||!expectedBatch||
    log.statementReceipt.batchID!==expectedBatch||logSnapshot(log)!==expectedLog)fail('原单或账单来源已变化，请刷新后核对');
  const payment=removePaymentSource(log,action,id);
  return {...state,logs:state.logs.map(l=>l===log?payment:l)};
}

// A second, weaker UI warning is only considered when a strict source or
// recurring match was not found. Use native cents and the selected account.
export function similarPayment(state,input){
  if(!['expense','income'].includes(input.kind)||!input.accountID||!input.title||!(input.amount>0))return null;
  const day=financeDay(input.occurredAt),title=compact(input.title);
  if(!day||!title)return null;
  let adjacent=null;
  for(const log of state.logs){
    if(log.kind!==input.kind||log.entries?.length!==1||log.entries[0].accountID!==input.accountID||
      cents(Math.abs(log.entries[0].monetaryDelta))!==cents(input.amount)||title!==compact(log.title))continue;
    const posted=dayFor(log);
    if(posted===day)return log;
    if(!adjacent&&Math.abs(Date.parse(day)-Date.parse(posted))===864e5)adjacent=log;
  }
  return adjacent;
}

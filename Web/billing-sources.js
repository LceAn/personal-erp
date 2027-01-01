// An identity map for billing only. A phone plan stays in phonePlans and a
// line stays in phones. We never synthesize or persist a second subscription.
import {phonePlanID,phonePlanRows,phonePrice,phoneSubscriptionPrice,phoneIsUsable} from './phone-plans.js?v=20270101.12';
import {isMealCard,isWalletBalanceAccount,nativeAmount} from './record-options.js?v=20270101.12';

const codeByName={人民币:'CNY',RMB:'CNY',美元:'USD',港币:'HKD',欧元:'EUR',日元:'JPY',英镑:'GBP'};
export function currencyCode(value){
  const code=String(value||'CNY').toUpperCase().trim();
  return codeByName[code]||code;
}
export const billingAccount=a=>Boolean(a&&!a.archived&&!['closed','cancelled'].includes(a.status)&&
  (a.kind==='cash'||a.kind==='creditCard'||isWalletBalanceAccount(a))&&!isMealCard(a));
export const isPhoneBill=row=>['phone','phonePlan'].includes(row?.sourceType);
export const isPolicyBill=row=>row?.sourceType==='policy';
export const isArchiveBill=row=>isPhoneBill(row)||isPolicyBill(row);
export const billingKey=ref=>isArchiveBill(ref)&&!ref.memberID&&ref.sourceID?
  JSON.stringify([ref.sourceType,ref.sourceID]):!ref?.sourceType?ref?.memberID:undefined;
export const billingRef=row=>isArchiveBill(row)?{sourceType:row.sourceType,sourceID:row.sourceID}:{memberID:row.id};
export const pendingKey=source=>source?.pendingBill?billingKey(source.pendingBill):source?.pendingMemberID;
const sourceKey=(type,id)=>JSON.stringify([type,id]);
export const phoneBillKey=sourceKey;
export const policyKey=id=>sourceKey('policy',id);
const redact=value=>String(value||'').normalize('NFKC').replace(/\+?(?:\d[\s.()-]*){5,}\d/g,
  s=>'•••• '+s.replace(/\D/g,'').slice(-4)).trim();
export function phoneBillName(row,type){
  if(type==='phonePlan')return redact(row.title)||'共享套餐';
  const custom=row.title&&row.title!==row.number&&redact(row.title);
  if(custom)return custom;
  const suffix=String(row.number||'').replace(/\D/g,'').slice(-4);
  return [redact(row.carrier)||'手机',suffix&&'尾号 '+suffix,'话费'].filter(Boolean).join(' ');
}
// Generic carrier names, balance reloads and a masked number never authorize a
// match. They can be presented for manual review when other evidence exists.
const generic=/^(?:(?:中国)?(?:联通|移动|电信|广电)|运营商|套餐|话费|手机|充值|共享套餐|手机话费|移动通信|通讯网络|余额|月租|月费|payment|mobile|plan|phone|t[ -]?mobile|at&t)$/iu;
const reload=/充值|预存|充话费|加余额|余额转入|预付费充值|流量包|加油包|top[ -]?up|recharge|reload/iu;
export const specificPhoneName=row=>!generic.test(row.name)&&!row.name.includes('••••')&&
  !reload.test(row.name)&&Boolean(row.customBillingName);
export const phoneTopUp=log=>reload.test([log.title,log.counterparty,log.memo,log.category].join(' '));

function phoneSource(row,type,enabled,alias,conflict,links=[]){
  const {amount,cycle,currency}=phonePrice(row);
  return {id:phoneBillKey(type,row.id),sourceID:row.id,sourceType:type,name:phoneBillName(row,type),
    provider:redact(row.carrier),customBillingName:Boolean(row.title&&row.title!==row.number),
    price:amount,billingCurrency:currency,billingCycle:cycle,nextBillingDate:row.nextBillingDate,
    status:enabled&&!alias&&!conflict?'active':'paused',autoRenew:cycle!=='once',paymentAccountID:row.paymentAccountID,
    billingAnchor:row.billingAnchor,skippedRenewals:row.skippedRenewals,renewalHolds:row.renewalHolds,
    receiptMatching:row.receiptMatching,receiptHistory:row.receiptHistory,receiptRevision:row.receiptRevision,
    alias,conflict,links};
}
const generalPolicy=/^(?:保单|保险|投保|保费|缴费|保险费|保险缴费|保险公司|商业保险|社保|车险|意外险|医疗险|重疾险|健康险|寿险|家财险|保险续保|年度保费|人寿保险|premium|insurance|life insurance)$/iu;
export const specificPolicyName=row=>!generalPolicy.test(row.name)&&!row.name.includes('••••');
function policySource(row){
  const once=row.cycle==='single';
  // For single-premium policies the date is supplied explicitly. Neither the
  // date of cover nor the end of the policy is evidence of a payment.
  return {id:policyKey(row.id),sourceID:row.id,sourceType:'policy',name:redact(row.title),provider:redact(row.insurer),
    status:row.status,price:row.premium,billingCurrency:'CNY',billingCycle:once?'once':row.cycle,
    autoRenew:!once,paymentAccountID:row.paymentAccountID,nextBillingDate:once?row.singlePaidOn:row.nextDueDate,
    billingAnchor:row.billingAnchor,coverageThrough:row.expiresAt,effectiveAt:row.effectiveAt,
    skippedRenewals:row.skippedRenewals,renewalHolds:row.renewalHolds,receiptMatching:row.receiptMatching,
    receiptRevision:row.receiptRevision,receiptHistory:row.receiptHistory};
}
const byState=new WeakMap();
export function billingSources(state){
  const {memberships,phones,phonePlans,insurancePolicies}=state;
  const cached=byState.get(state);
  if(cached&&cached.memberships===memberships&&cached.phones===phones&&cached.phonePlans===phonePlans&&
     cached.insurancePolicies===insurancePolicies&&cached.i===insurancePolicies?.length&&
     cached.n===memberships?.length&&cached.p===phones?.length&&cached.m===phonePlans?.length)return cached.rows;
  const rows=new Map((memberships||[]).map(m=>[m.id,m]));
  if(phones?.length||phonePlans?.length){
    const saved=new Set((phonePlans||[]).map(p=>p.id));
    const add=row=>{if(!rows.has(row.id))rows.set(row.id,row);};
    // A login number alone is never proof. An explicit legacy link whose
    // number no longer matches needs a decision before enabling new charges.
    function subscription(line){
      const sub=rows.get(line.membershipID);
      return sub&&!isPhoneBill(sub)&&phoneSubscriptionPrice(line,sub)?sub.id:'';
    }
    for(const plan of phonePlanRows(state)){
      if(!saved.has(plan.id))continue;
      const active=plan.members.filter(phoneIsUsable);
      const linked=new Set(active.map(subscription).filter(Boolean));
      const alias=linked.size===1?[...linked][0]:'';
      const conflict=linked.size>1||active.some(r=>rows.has(r.membershipID)&&!subscription(r));
      add(phoneSource(plan,'phonePlan',active.length>0,conflict?'':alias,conflict,active.map(r=>r.id).sort()));
    }
    for(const line of phones||[]){
      const parent=phonePlanID(line);
      const alias=parent?phoneBillKey('phonePlan',parent):subscription(line);
      add(phoneSource(line,'phone',phoneIsUsable(line),alias,!alias&&rows.has(line.membershipID)));
    }
  }
  for(const policy of insurancePolicies||[]){
    if(!policy.id)continue;
    const key=policyKey(policy.id);
    if(!rows.has(key))rows.set(key,policySource(policy));
  }
  byState.set(state,{rows,memberships,phones,phonePlans,insurancePolicies,i:insurancePolicies?.length,n:memberships?.length,p:phones?.length,m:phonePlans?.length});
  return rows;
}
export function sourceFor(state,ref){
  const row=billingSources(state).get(billingKey(ref));
  if(row&&row.sourceType===ref?.sourceType)return row;
}
export function effectiveBill(sources,key){
  let row=sources.get(key);
  for(let i=0;i<2&&isPhoneBill(row)&&row.alias;i++)row=sources.get(row.alias);
  return row&&!row.conflict&&!row.alias?row:null;
}
const mutable=['billingAnchor','nextBillingDate','receiptRevision','receiptHistory','receiptMatching','skippedRenewals','renewalHolds'];
// Persist only the state owned by the reconciliation engine. In particular,
// never leak projections (masked name, group membership, status) into a file.
export function writeBillingSources(state,changes){
  if(!changes.size)return state;
  const next={...state};
  if(state.memberships?.length)next.memberships=state.memberships.map(m=>{
    const change=changes.get(m.id);
    return change&&!isArchiveBill(change)?change:m;
  });
  for(const [bucket,type] of [['phonePlans','phonePlan'],['phones','phone'],['insurancePolicies','policy']]){
    if(!state[bucket]?.length)continue;
    let changed=false;
    const rows=state[bucket].map(row=>{
      const value=changes.get(sourceKey(type,row.id));
      if(value?.sourceType!==type)return row;
      changed=true;
      const copy={...row};
      for(const field of mutable){
        if(value[field]===undefined)continue;
        if(field==='nextBillingDate'&&type==='policy'){
          if(row.cycle!=='single')copy.nextDueDate=value[field];
        }else copy[field]=value[field];
      }
      return copy;
    });
    if(changed)next[bucket]=rows;
  }
  return next;
}

// Editors opened before a payment or a rebind must not roll its date back.
export function phoneEditSnapshot(state,type,id){
  // A blank id is a new form. It is not a group containing every free line.
  if(!id)return '';
  const plan=type!=='phone';
  const row=(plan?state.phonePlans:state.phones)?.find(r=>r.id===id);
  const members=plan?(state.phones||[]).filter(l=>phonePlanID(l)===id)
    .map(l=>[l.id,l.status,l.membershipID,l.updatedAt,l.receiptRevision]).sort((a,b)=>a[0].localeCompare(b[0],'en')):[];
  if(!row&&!members.length)return '';
  return JSON.stringify([id,row?.updatedAt,row?.receiptRevision||0,row?.nextBillingDate,
    row?.billingCycle,row?.billingAmount,row?.billingCurrency,row?.paymentAccountID,
    row?.receiptMatching,row?.membershipID,row?.planID,row?.mainNumberID,members]);
}

// Selected lines may have changed while a new group was being filled in.
// Compare only the chosen lines. Never send an unmasked number or SIM code.
export function phoneLineStamp(row){
  if(!row?.id)return '';
  return JSON.stringify([row.id,phonePlanID(row),row.updatedAt,row.status,row.membershipID,
    row.receiptRevision||0,row.nextBillingDate,row.billingAmount,row.billingCycle,
    row.billingCurrency,row.paymentAccountID]);
}

export function billEstimate(state,row){
  const value=Number(row.price);
  if(!(value>0))return null;
  if(!isPhoneBill(row)||currencyCode(row.billingCurrency)==='CNY')return value;
  const currency=currencyCode(row.billingCurrency),rates=state.exchangeRates||{};
  const local=Object.keys(codeByName).find(key=>codeByName[key]===currency);
  const rate=Number(rates[currency]??rates[local]);
  return rate>0&&Number.isFinite(rate)?Math.round(value*rate*100)/100:null;
}
export function phoneBillNote(row){
  const scope=row.sourceType==='phonePlan'?'整组计费':'独立计费';
  const due=row.price>0?nativeAmount(row.price,row.billingCurrency):'费用待补';
  return scope+' · '+due+'。请按实际扣费核对。';
}

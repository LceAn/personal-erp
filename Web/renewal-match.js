import {duplicateBill,competingSchedule} from './schedule-index.js?v=20270101.12';
import {billingSources,billingKey,billingRef,billingAccount,currencyCode,isArchiveBill,isPolicyBill,specificPolicyName,isPhoneBill,specificPhoneName,phoneTopUp,pendingKey,sourceFor,writeBillingSources} from './billing-sources.js?v=20270101.12';
import {isWalletBalanceAccount} from './record-options.js?v=20270101.12';
// A debit on the ledger is evidence. A reminder or a projected billing date
// can never create a debit, change a price or extend a contractual entitlement.
import {financeDay,addFinanceDays,membershipOccurrence} from './recurrence.js?v=20270101.12';
import {logSnapshot} from './ledger-activity.js?v=20270101.12';
import {matchMode,withReceiptEvent} from './recurring-match.js?v=20270101.12';
import {renewalName,distinctNameMatch,serviceKeys,titleHits} from './renewal-identity.js?v=20270101.12';

const cents=value=>Math.round(Number(value)*100);
const validDay=day=>typeof day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(day)&&
  day>='1900-01-01'&&day<='9998-12-31'&&financeDay(day+'T12:00:00Z')===day;
const starts=row=>financeDay(row?.billingAnchor||row?.nextBillingDate||'');
const token=(id,day)=>JSON.stringify([id,day]);
const payer=account=>['cash','creditCard'].includes(account?.kind)||isWalletBalanceAccount(account);
const sameCurrency=(row,account)=>currencyCode(account?.currency)===currencyCode(isPhoneBill(row)?row.billingCurrency:'CNY');
const stepOf=row=>row.billingCycle==='yearly'?12:row.billingCycle==='quarterly'?3:1;

export function anyAutomaticBills(state){
  return [state.memberships,state.phones,state.phonePlans,state.insurancePolicies].some(rows=>rows?.some(r=>matchMode(r)==='exact'));
}
export function canTrackRenewal(row){
  if(isPolicyBill(row))return Boolean(row.sourceID&&['monthly','yearly','once'].includes(row.billingCycle)&&
    validDay(starts(row))&&(!row.coverageThrough||starts(row)<=row.coverageThrough));
  return Boolean(row?.id&&row.autoRenew&&!row.renewUnknown&&(['monthly','yearly'].includes(row.billingCycle)||isPhoneBill(row)&&row.billingCycle==='quarterly')&&
    validDay(financeDay(row.nextBillingDate||'')));
}
export function eligibleRenewal(row,account){
  return canTrackRenewal(row)&&row.status==='active'&&renewalName(row.name)!==''&&
    account?.id===row.paymentAccountID&&billingAccount(account)&&(!isPhoneBill(row)||specificPhoneName(row))&&
    (!isPolicyBill(row)||row.billingCycle!=='once'&&specificPolicyName(row)&&Boolean(row.nextBillingDate)&&
      (!row.coverageThrough||row.coverageThrough>=financeDay()))&&
    sameCurrency(row,account)&&Number.isFinite(Number(row.price))&&cents(row.price)>0;
}
export function memberSnapshot(row){
  if(!row)return '';
  return JSON.stringify([row.id,row.name,row.provider,row.memberAccount,row.plan,row.level,row.price,row.billingCycle,
    row.status,row.nextBillingDate,row.renewalDate,row.billingAnchor,row.paymentAccountID,row.autoRenew,row.renewUnknown,
    matchMode(row),row.receiptRevision||0,row.skippedRenewals,
    ...(isPolicyBill(row)?[row.coverageThrough,row.effectiveAt]:[]),
    ...(isPhoneBill(row)?[row.billingCurrency,row.links,row.alias,row.conflict,row.customBillingName]:[])]);
}
const onSchedule=(row,day)=>canTrackRenewal(row)&&validDay(day)&&
  membershipOccurrence({...row,nextBillingDate:starts(row)},day.slice(0,7))===day;
function afterMonth(month,step){
  const [year,n]=month.split('-').map(Number);
  return new Date(Date.UTC(year,n-1+step,1)).toISOString().slice(0,7);
}
function adjacent(row,day,step=1){
  return membershipOccurrence({...row,nextBillingDate:starts(row)},afterMonth(day.slice(0,7),step*stepOf(row)));
}
// A late/early payment may straddle a month or a year boundary. Leave large
// shifts for explicit correction instead of applying a different period's fee.
export function nearCharge(row,day){
  const anchor=starts(row);
  const schedule={...row,nextBillingDate:anchor};
  const first=addFinanceDays(day,-3),last=addFinanceDays(day,3);
  const a=membershipOccurrence(schedule,first.slice(0,7));
  if(a&&a>=first&&a<=last)return a;
  if(first.slice(0,7)===last.slice(0,7))return '';
  const b=membershipOccurrence(schedule,last.slice(0,7));
  return b&&b>=first&&b<=last?b:'';
}

function baseRow(row,accounts){
  return {row,account:accounts.get(row.paymentAccountID),payments:[],settled:new Map(),reviews:new Map(),
    ignored:[],skipped:new Set(row.skippedRenewals||[]),available:eligibleRenewal(row,accounts.get(row.paymentAccountID))};
}
const caches=new WeakMap();
function addIndex(map,key,value){
  if(!map.has(key))map.set(key,[]);
  map.get(key).push(value);
}
function evidence(log,accounts,refunds){
  const line=log.entries?.[0],account=accounts.get(line?.accountID);
  if(log.entries?.length!==1||!payer(account)||log.mealCardID||
    !['expense','commitmentTrigger'].includes(log.kind)||log.cardInstallmentTerms||log.installmentTerms)return null;
  const price=cents(line.monetaryDelta)*(account.kind==='creditCard'?1:-1);
  if(!Number.isFinite(price)||price<=0)return null;
  const amount=price/100,refund=(refunds.get(log.id)||0)/100;
  return {log,account,amount,refund,net:Math.max(0,price-cents(refund))/100};
}
const resolvedPayment=(entry,ref)=>Boolean(entry&&entry.net>0&&(!entry.refund||entry.refund===ref.refund));
function canSuggest(log){
  return !log.purchaseAutomation?.profileID&&!log.renewalReceipt&&(!log.purchaseLink||log.purchaseLink.kind==='membership')&&
    !log.mealCardID&&!log.gameID&&!log.noRenewalMatch&&!/会员(?:价|优惠|折扣|专享|积分|商店|抵扣)|优惠券|代购|购买商品/u.test(log.title||'');
}
export function renewalBook(state){
  const {logs,accounts}=state,memberships=billingSources(state);
  const cache=caches.get(state);
  if(cache&&cache.logs===logs&&cache.length===logs?.length&&cache.memberships===memberships&&cache.accounts===accounts)return cache.byMember;
  const byMember=new Map(),accountsByID=new Map((accounts||[]).map(a=>[a.id,a])),byService=new Map(),byPrice=new Map(),initials=new Set();
  for(const row of memberships.values()){
    if(!canTrackRenewal(row)&&!row.billingAnchor&&!(row.receiptHistory?.length||!isArchiveBill(row)&&row.receiptRevision))continue;
    const item=baseRow(row,accountsByID);
    byMember.set(row.id,item);
    if(row.status!=='active'||!canTrackRenewal(row))continue;
    for(const key of serviceKeys(row)){addIndex(byService,key,item);initials.add(key[0]);}
    // A plain carrier or masked line label can suggest a bill. It can never
    // authorize a match merely because one account posted the expected fee.
    if(item.available||isArchiveBill(row)&&row.price>0&&item.account&&sameCurrency(row,item.account)){
      if(!byPrice.has(row.paymentAccountID))byPrice.set(row.paymentAccountID,new Map());
      addIndex(byPrice.get(row.paymentAccountID),cents(row.price),item);
    }
  }
  if(byMember.size&&logs?.length){
    const refunds=new Map(),charges=[],seen=new Map();
    for(const log of logs){
      if(log.kind==='purchaseRefund'&&log.refundOfID)refunds.set(log.refundOfID,(refunds.get(log.refundOfID)||0)+Math.abs(cents(log.entries?.[0]?.monetaryDelta)));
    }
    for(const log of logs){
      if(!['expense','commitmentTrigger'].includes(log.kind))continue;
      if(log.renewalReceipt){
        const ref=log.renewalReceipt,item=byMember.get(billingKey(ref));
        const entry=item&&ref.sourceType===item.row.sourceType&&evidence(log,accountsByID,refunds);
        if(!entry)continue;
        const resolved=resolvedPayment(entry,ref);
        const linked={...entry,day:ref.day,actual:financeDay(log.occurredAt),mode:ref.mode,resolved};
        item.payments.push(linked);
        if(resolved)item.settled.set(ref.day,linked);
        else if(item.row.status==='active'&&onSchedule(item.row,ref.day))
          addIndex(item.reviews,ref.day,{...linked,reason:'refund',linked:true});
        continue;
      }
      const line=log.entries?.[0];
      if(!line)continue;
      const title=titleHits(byService,initials,log.title);
      const merchant=log.title!==log.counterparty&&titleHits(byService,initials,log.counterparty);
      const price=byPrice.get(line.accountID)?.get(Math.abs(cents(line.monetaryDelta)));
      if(!title&&!merchant&&!price||!canSuggest(log))continue;
      const named=new Set([...(title||[]),...(merchant||[])]);
      const options=new Set([...named,...(price||[])]);
      const fact=evidence(log,accountsByID,refunds);
      if(!fact)continue;
      const actual=financeDay(log.occurredAt);
      if(!validDay(actual))continue;
      for(const item of options){
        const day=nearCharge(item.row,actual);
        if(!day||item.skipped.has(day)||(!named.has(item)&&day!==actual))continue;
        if(isPolicyBill(item.row)&&!named.has(item)&&!/保险|保费|续保|[医车寿险]险|insurance|premium/iu.test(
             [log.title,log.counterparty,log.category,log.memo].join(' ')))continue;
        if(isPhoneBill(item.row)&&!named.has(item)&&!/通讯网络|话费|通信|手机|月租|套餐|电话|mobile|phone|电信|联通|广电|移动|[Tt][- ]?Mobile/iu.test(
             [log.title,log.counterparty,log.category,log.memo].join(' ')))continue;
        if(log.commitmentID&&competingSchedule(state,log.commitmentID,item.row.id,day)?.status==='separate')continue;
        const entry={...fact,day,actual};
        if(log.excludedRenewals?.includes(token(item.row.id,day))){item.ignored.push(entry);continue;}
        charges.push({item,entry});
      }
    }
    for(const {item,entry} of charges){
      if(item.settled.has(entry.day))continue;
      addIndex(item.reviews,entry.day,entry);
      seen.set(entry.log,(seen.get(entry.log)||0)+1);
    }
    for(const item of byMember.values()){
      item.payments.sort((a,b)=>b.actual.localeCompare(a.actual)||b.day.localeCompare(a.day));
      for(const entries of item.reviews.values())for(const e of entries){
        const row=item.row;
        e.reason=e.refund?'refund':e.log.kind==='commitmentTrigger'&&!e.log.statementReceipt?'plan':entries.length>1?'several':seen.get(e.log)>1?'members':
          isPhoneBill(row)&&phoneTopUp(e.log)?'topup':!sameCurrency(row,e.account)?'currency':!row.paymentAccountID||row.paymentAccountID!==e.account.id?'account':
          cents(row.price)!==cents(e.amount)?'amount':e.actual!==e.day?'date':
          !distinctNameMatch(row,e.log)||isPhoneBill(row)&&!specificPhoneName(row)||isPolicyBill(row)&&!specificPolicyName(row)?'name':'exact';
      }
    }
  }
  caches.set(state,{logs,length:logs?.length,memberships,accounts,byMember});
  return byMember;
}

export function resolvedRenewal(item,day){
  return Boolean(item&&(item.settled.has(day)||item.skipped.has(day)));
}
export function renewalPeriod(item,day){
  if(!item||!onSchedule(item.row,day))return null;
  const paid=item.settled.get(day),skipped=item.skipped.has(day);
  const candidates=paid||skipped?[]:item.reviews.get(day)||[];
  return {day,paid,skipped,candidates};
}
export function renewalNote(period,row){
  const hits=period?.candidates||[];
  if(!hits.length)return '预计自动续费，请核对实际扣款。';
  if(hits[0].reason==='topup')return '可能是预存话费，请确认是否抵扣了本期费用。';
  if(hits.length>1)return '同一期有多笔候选，核对已有流水可避免重复记账。';
  const detail=({
    plan:'周期计划已登记，请核对实际扣款后关联。',refund:'原单发生退款，请核对实际净额与续费状态。',members:'这笔付款可能属于多个订阅，请核对归属。',
    amount:'扣费金额与订阅价格不同，请核对原单。',date:'付款日与计划不同，请核对扣费期次。',
    name:'流水名称与订阅不完全一致，请核对来源。',account:'扣费账户与订阅设置不同，请核对原单。',
    currency:'付款币种与订阅计价不同，请核对原币金额。'
  })[hits[0].reason]||'已有同日同额付款，核对原单即可。';
  if(isPolicyBill(row))return detail.replace('多个订阅','多份保单').replace('续费状态','缴费状态').replace('订阅价格','约定保费').replaceAll('订阅','保单');
  return isPhoneBill(row)?detail.replace('多个订阅','多个缴费项目').replace('续费状态','缴费状态').replaceAll('订阅','通信费'):detail;
}
// Only skip periods for which there is evidence or an explicit user decision.
// Jump straight to the target month, even for very old subscriptions.
export function renewalWindow(item,today=financeDay()){
  if(!item||!canTrackRenewal(item.row))return null;
  const {row}=item,first=financeDay(row.nextBillingDate||'');
  if(!first||row.coverageThrough&&first>row.coverageThrough||row.billingCycle==='once'&&resolvedRenewal(item,first))return null;
  let next=first;
  if(next<today){
    const offset=(12+Number(today.slice(5,7))-Number(first.slice(5,7)))%stepOf(row);
    const month=afterMonth(today.slice(0,7),-offset);
    next=membershipOccurrence(row,month)||first;
    if(next<today)next=adjacent(row,next);
  }
  while(next&&resolvedRenewal(item,next))next=adjacent(row,next);
  const reviewDays=[...item.reviews.keys()].filter(d=>!resolvedRenewal(item,d)).sort();
  const focus=reviewDays[0]||first;
  return {first,next,focus,reviewDays,period:renewalPeriod(item,focus),latest:item.payments[0],
    pending:row.status==='active'&&Boolean(reviewDays.length||first<=today)};
}
// A single *exact* new payment can only settle its own financial day. Keep
// all evidence that could compete for it (±3 calendar days, padded for UTC
// offsets), resolved receipts for alternate targets, and later refunds.
// Imported ledgers may be unsorted. Never rely on a stored monthKey here.
function matchingWindow(state,log){
  if(state.logs.length<500||caches.has(state))return state;
  const day=financeDay(log.occurredAt);
  if(!validDay(day))return state;
  const from=addFinanceDays(day,-5),to=addFinanceDays(day,5);
  const logs=state.logs.filter(item=>{
    if(item.kind==='purchaseRefund')return true;
    if(item.renewalReceipt)return item.renewalReceipt.day>=from&&item.renewalReceipt.day<=to;
    if(item.kind!=='expense'&&item.kind!=='commitmentTrigger')return false;
    const date=item.occurredAt;
    if(typeof date!=='string'||date[4]!=='-'||date[7]!=='-'||date.length<10)return true;
    const prefix=date.slice(0,10);
    return prefix>=from&&prefix<=to;
  });
  return {...state,logs};
}
export function automaticRenewals(state,items){
  if(!items.length||!anyAutomaticBills(state))return [];
  const sources=[...billingSources(state).values()].filter(r=>canTrackRenewal(r)&&r.status==='active'&&matchMode(r)==='exact');
  if(!sources.length)return [];
  if(items.length===1&&!sources.some(r=>r.paymentAccountID===items[0].entries?.[0]?.accountID&&
    cents(r.price)===Math.abs(cents(items[0].entries[0].monetaryDelta))&&distinctNameMatch(r,items[0])))return [];
  const fresh=new Set(items),today=financeDay(),links=[];
  for(const item of renewalBook(items.length===1?matchingWindow(state,items[0]):state).values()){
    const row=item.row;
    if(!item.available||matchMode(row)!=='exact')continue;
    for(const [day,hits] of item.reviews){
      const e=hits[0];
      if(hits.length!==1||e.reason!=='exact'||!fresh.has(e.log)||day>today||row.renewalHolds?.includes(day))continue;
      if(competingSchedule(state,null,row.id,day))continue;
      links.push({row,day,log:e.log,mode:'automatic'});
    }
  }
  return links;
}
function recompute(row,settled){
  if(!canTrackRenewal(row))return row;
  const anchor=starts(row),skips=new Set(row.skippedRenewals||[]);
  let day=anchor;
  while(day&&(settled.has(day)||skips.has(day)))day=adjacent(row,day);
  if(!day&&!isPolicyBill(row))return row;
  return {...row,billingAnchor:anchor,nextBillingDate:day};
}
export function refreshRenewalDates(state,ids){
  if(!ids.size)return state;
  // Recomputing dates only requires linked receipts. In particular, a large
  // batch must not rebuild the suggestion index per payment or per account.
  const settled=new Map(),payments=[],refunds=new Map(),accounts=new Map(state.accounts.map(a=>[a.id,a]));
  for(const log of state.logs){
    if(log.renewalReceipt&&ids.has(billingKey(log.renewalReceipt)))payments.push(log);
    if(log.kind==='purchaseRefund'&&log.refundOfID)refunds.set(log.refundOfID,(refunds.get(log.refundOfID)||0)+Math.abs(cents(log.entries?.[0]?.monetaryDelta)));
  }
  for(const log of payments){
    const ref=log.renewalReceipt,entry=evidence(log,accounts,refunds);
    if(!resolvedPayment(entry,ref))continue;
    const key=billingKey(ref);
    if(!settled.has(key))settled.set(key,new Set());
    settled.get(key).add(ref.day);
  }
  const sources=billingSources(state),changes=new Map();
  for(const id of ids.keys()){
    const row=sources.get(id);
    if(row)changes.set(id,recompute(row,settled.get(id)||new Set()));
  }
  return writeBillingSources(state,changes);
}
function change(state,row,patch,event,log,updated){
  const member=withReceiptEvent(row,patch,event);
  const next=writeBillingSources(state,new Map([[row.id,member]]));
  if(log&&updated)next.logs=state.logs.map(r=>r===log?updated:r);
  return next;
}
function replaceIn(list=[],value,include){
  const s=new Set(list);
  if(include)s.add(value);else s.delete(value);
  return [...s];
}
export function linkBillingReceipts(state,links){
  if(!links.length)return state;
  const members=new Map(),logs=new Map();
  for(const {row,day,log,mode,operation,refund=0,batchID} of links){
    const current=members.get(row.id)||row;
    const basis=mode==='automatic'?(renewalName(row.name)===renewalName(log.title)?'title':'counterparty'):'';
    const payment={...billingRef(row),day,mode,price:row.price,refund,...(batchID?{batchID}:{}),...(basis?{basis}:{}),
      ...(isPhoneBill(row)?{currency:row.billingCurrency}:{})};
    const member=withReceiptEvent(current,{billingAnchor:starts(current),
      renewalHolds:replaceIn(current.renewalHolds,day,false)},{action:mode,day,logID:log.id,operation,refund,...(batchID?{batchID}:{})});
    members.set(row.id,member);
    logs.set(log,{...log,renewalReceipt:payment});
  }
  return refreshRenewalDates({...writeBillingSources(state,members),logs:state.logs.map(log=>logs.get(log)||log)},members);
}
export const matchNewRenewals=(state,items)=>linkBillingReceipts(state,automaticRenewals(state,items));
export function recordRenewal(previous,state,log,request,fail){
  const row=sourceFor(previous,request);
  const day=request?.day;
  const period=renewalPeriod(renewalBook(previous).get(row?.id),day);
  if(!row||row.status!=='active'||!period||period.paid||period.skipped||period.candidates.length||
     (isArchiveBill(row)?request.expectedBilling:request.expectedMember)!==memberSnapshot(row))fail(isArchiveBill(row)?'本期已有流水或缴费档案已变化，请刷新后核对':'本期已有流水或订阅已变化，请刷新后核对');
  const actual=financeDay(log.occurredAt),account=state.accounts.find(a=>a.id===log.entries[0].accountID);
  if(log.kind!=='expense'||log.importKey||!billingAccount(account)||!evidence(log,new Map([[account?.id,account]]),new Map())||
     actual>financeDay()||nearCharge(row,actual)!==day)fail('请选择扣费日前后三天内的实际消费日期');
  if(duplicateBill(state,row,day))fail('请先核对可能重复的月度安排');
  return linkBillingReceipts(state,[{row,day,log,mode:'record'}]);
}

export function reviewRenewal(state,input,fail){
  const {id:operation,action,logID,day}=input;
  const row=sourceFor(state,input);
  if(!row||typeof operation!=='string'||!operation.trim()||operation.length>180)fail('请选择缴费项目与有效操作编号');
  const done=(row.receiptHistory||[]).find(e=>e.operation===operation);
  if(done){
    if(done.action!==action||done.day!==day||done.logID!==logID||done.mode!==input.mode||
       (action==='confirm'&&done.refund!==Number(input.expectedRefund||0)))fail('本次操作编号已被使用');
    return state;
  }
  if((isArchiveBill(row)?input.expectedBilling:input.expectedMember)!==memberSnapshot(row))fail(isArchiveBill(row)?'缴费档案或核对状态已变化，请刷新后重试':'订阅或核对状态已变化，请刷新后重试');
  const item=renewalBook(state).get(row.id);
  if(action==='mode'){
    if(!['exact','review'].includes(input.mode)||day||logID||input.mode==='exact'&&!item?.available)
      fail(isPolicyBill(row)?'请核对有效保单的名称、周期、保费与人民币付款账户':isPhoneBill(row)?'请设置可区分的套餐或号码标签、费用和同币种付款账户':'请先设置有效的订阅名称、周期、价格和人民币扣费账户');
    if(matchMode(row)===input.mode)return state;
    return change(state,row,{receiptMatching:input.mode},{action,operation,mode:input.mode});
  }
  if(!validDay(day)||!item)fail('请选择有效的扣费期次');
  const period=renewalPeriod(item,day),event={action,day,logID,operation};
  if(action==='skip'||action==='undoSkip'){
    if(!period||period.paid||row.status!=='active'||row.billingCycle==='once'||period.candidates.length||logID||
       (action==='skip'?(day>financeDay()||period.skipped||day!==financeDay(row.nextBillingDate)):!period.skipped))
      fail('请先核对已到期的未付期次和候选流水');
    const patch={billingAnchor:starts(row),skippedRenewals:replaceIn(row.skippedRenewals,day,action==='skip')};
    return refreshRenewalDates(change(state,row,patch,event),new Set([row.id]));
  }
  const log=state.logs.find(l=>l.id===logID);
  if(!log||logSnapshot(log)!==input.expectedLog)fail('流水已变化，请刷新后重新核对');
  const linked=billingKey(log.renewalReceipt)===row.id&&log.renewalReceipt.day===day;
  if(action==='detach'){
    if((!linked&&pendingKey(log.statementReceipt)!==row.id)||!log.statementReceipt||input.expectedSource!==log.importKey)fail('账单来源已变化，请刷新后重新核对');
    const {importKey,statementReceipt,...rest}=log;
    return change(state,row,{},event,log,rest);
  }
  if(action==='unlink'){
    if(!linked||log.statementReceipt)fail('请核对当期关联并先解除账单来源');
    const {renewalReceipt,...rest}=log;
    const patch={renewalHolds:replaceIn(row.renewalHolds,day,true)};
    return refreshRenewalDates(change(state,row,patch,event,log,rest),new Set([row.id]));
  }
  if(action==='restore'){
    const key=token(row.id,day);
    if(!log.excludedRenewals?.includes(key))fail('该流水没有排除记录');
    return change(state,row,{},event,log,{...log,excludedRenewals:replaceIn(log.excludedRenewals,key,false)});
  }
  const candidate=period?.candidates.find(e=>e.log===log);
  if(!candidate||row.status!=='active')fail(isArchiveBill(row)?'待核对流水或缴费档案已变化，请刷新后重试':'待核对流水或订阅已变化，请刷新后重试');
  if(action==='ignore'&&pendingKey(log.statementReceipt))fail('请先解除账单来源');
  if(action==='ignore'&&!linked)return change(state,row,{},event,log,
    {...log,excludedRenewals:replaceIn(log.excludedRenewals,token(row.id,day),true)});
  if(period.candidates.some(c=>c.linked&&c.log!==log))fail('请先解除已退款的原单关联，再核对另一笔付款');
  if(action!=='confirm'||!candidate.net||candidate.refund!==Number(input.expectedRefund||0)||candidate.actual>financeDay()||
      log.renewalReceipt&&!linked)fail('请核对退款与实际入账日期');
  if(duplicateBill(state,row,day))fail('请先核对可能重复的月度安排');
  if(log.commitmentID&&competingSchedule(state,log.commitmentID,row.id,day))
    fail('这笔流水已用于另一份独立安排，请选择其他原单');
  return linkBillingReceipts(state,[{row,day,log,mode:action,operation,refund:candidate.refund}]);
}

// Corrections do not create transactions. Re-open the original period if the
// evidence changed; keep the ledger entry available for a new decision.
export function recheckRenewal(state,previous,updated,fail){
  const refund=(previous||updated)?.kind==='purchaseRefund';
  const log=refund?state.logs.find(l=>l.id===(previous||updated).refundOfID):previous||updated;
  const ref=log?.renewalReceipt;
  if(!ref)return state;
  const row=sourceFor(state,ref);
  if(!row){
    if(!previous&&!refund)fail('订阅已移除，请核对原付款');
    return state;
  }
  const day=ref.day;
  let next=state;
  if(refund){
    next=change(state,row,{}, {action:updated?'refund':'refundRemoved',day,logID:log.id});
  }else if(!previous){
    const item=renewalBook(state).get(row.id);
    if(!item||item.skipped.has(day)||item.payments.some(e=>e.log!==updated&&e.day===day&&e.resolved))
      fail('本期已核销或已跳过，无法重复恢复付款');
    next=change(state,row,{renewalHolds:replaceIn(row.renewalHolds,day,false)}, {action:'restored',day,logID:log.id});
  }else {
    if(updated&&previous.kind===updated.kind&&!updated.cardInstallmentTerms&&!updated.installmentTerms&&
       financeDay(updated.occurredAt)===financeDay(previous.occurredAt)&&previous.entries[0].accountID===updated.entries[0].accountID&&
       previous.entries[0].monetaryDelta===updated.entries[0].monetaryDelta&&
       (ref.mode!=='automatic'||(!isPhoneBill(ref)||!phoneTopUp(updated))&&
        renewalName(previous[ref.basis||'title'])===renewalName(updated[ref.basis||'title'])))
      return state;
    if(updated?.statementReceipt)fail('请先解除账单来源，再更改订阅关联');
    // The recurring-plan reconciler may already have replaced this object.
    // Preserve its decision and match the ledger by stable id.
    const current=updated&&state.logs.find(r=>r.id===updated.id);
    const {renewalReceipt,...rest}=current||{};
    next=change(state,row,{renewalHolds:replaceIn(row.renewalHolds,day,true)},
      {action:updated?'changed':'removed',day,logID:log.id},current,rest);
  }
  return refreshRenewalDates(next,new Set([row.id]));
}

// A contract edit can move lines between billing subjects. Never carry an
// opt-in rule over to a new price, number, payer, group or billing schedule.
export function refreshPhoneAgreements(previous,state){
  const before=billingSources(previous),after=billingSources(state);
  const changes=new Map(),dates=new Set();
  const numbers=new Map((previous.phones||[]).map(r=>[r.id,r.number]));
  const replaced=new Set((state.phones||[]).filter(r=>numbers.get(r.id)!==r.number).map(r=>r.id));
  for(const [key,row] of after){
    if(!isPhoneBill(row))continue;
    const old=before.get(key);
    if(!old||!isPhoneBill(old))continue;
    const reset=old.billingCycle!==row.billingCycle||old.nextBillingDate!==row.nextBillingDate;
    const different=reset||(row.sourceType==='phone'?replaced.has(row.sourceID):row.links.some(id=>replaced.has(id)))||
      old.name!==row.name||old.provider!==row.provider||
      old.paymentAccountID!==row.paymentAccountID||old.price!==row.price||old.billingCurrency!==row.billingCurrency||
      old.alias!==row.alias||old.conflict!==row.conflict||old.status!==row.status||JSON.stringify(old.links)!==JSON.stringify(row.links);
    if(!different)continue;
    if(reset&&canTrackRenewal(row))dates.add(key);
    if(matchMode(old)==='exact')changes.set(key,withReceiptEvent(row,{receiptMatching:'review'},{action:'mode',mode:'review'}));
    else if(old.receiptRevision===row.receiptRevision)changes.set(key,{...row,receiptRevision:Number(row.receiptRevision||0)+1});
  }
  return refreshRenewalDates(writeBillingSources(state,changes),dates);
}

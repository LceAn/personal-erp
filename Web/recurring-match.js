import {duplicatePlan,competingSchedule} from './schedule-index.js?v=20270101.12';
import {billingKey} from './billing-sources.js?v=20270101.12';
// A receipt can settle a recurring occurrence. It never creates a payment.
// Both browser and server call these rules on the same immutable ledger.
import {financeDay,recurrenceFrequency,recurrencePeriod,periodOccurrence,recurrenceRecord} from './recurrence.js?v=20270101.12';
import {logSnapshot} from './ledger-activity.js?v=20270101.12';

const cents=value=>Math.round(Number(value)*100);
const normal=value=>String(value||'').normalize('NFKC').trim().toLowerCase().replace(/\s+/gu,' ');
const generic=new Set(['消费','支出','收入','固定支出','固定收入','其他','转账','付款','账单支出','账单收入','充值','月付','还款','工资','收款','expense','income','payment']);
const key=(id,period)=>JSON.stringify([id,period]);
const marker=(row,period)=>key(row.id,period);
const isReceipt=log=>log?.id&&['income','expense'].includes(log.kind)&&!log.mealCardID&&!log.cardInstallmentTerms&&!log.installmentTerms&&
  log.entries?.length===1&&Number.isFinite(Number(log.entries[0].monetaryDelta))&&
  Number(log.entries[0].monetaryDelta)*(log.kind==='income'?1:-1)>0;

export function canReconcile(row){
  return Boolean(row?.id&&['fixedCost','income'].includes(row.kind)&&!(row.totalTerms>0)&&
    row.cashAccountID&&Number.isFinite(Number(row.amount))&&cents(row.amount)>0);
}
// A plan-only change is invisible to the ledger row checksum. Send just a
// hint on the existing prompt poll. Writes still require exact snapshots.
export function receiptRevision(state){
  let revision=0,last='';
  for(const row of [...(state.commitments||[]),...(state.memberships||[]),...(state.phones||[]),...(state.phonePlans||[]),...(state.insurancePolicies||[]),...(state.trips||[])]){
    if(!row.receiptRevision)continue;
    revision+=Number(row.receiptRevision)||0;
    const at=row.receiptHistory?.[0]?.at;
    if(at>last)last=at;
  }
  for(const t of state.trips||[]){
    if(!t.tickets?.length&&!t.receiptHistory?.length)continue;
    revision+=Number(t.planVersion||0);
    if(t.updatedAt>last)last=t.updatedAt;
  }
  return revision+'|'+last;
}
export function matchMode(row){return row?.receiptMatching==='exact'?'exact':'review';}
export function planSnapshot(row){
  if(!row)return '';
  return JSON.stringify([row.id,row.name,row.kind,row.cashAccountID,row.amount,recurrenceFrequency(row),
    row.dueDay,row.weekday,row.startDate,row.endDate,row.isActive,row.totalTerms,row.autoTrigger,
    row.deferredUntil,row.skippedPeriods,matchMode(row),row.receiptRevision||0]);
}
export const sameReceiptName=(plan,log)=>{
  const name=normal(plan.name);
  return name.length>=2&&!generic.has(name)&&[log.title,log.counterparty].some(text=>normal(text)===name);
};
const sameAmount=(plan,log)=>cents(Math.abs(log.entries[0].monetaryDelta))===cents(plan.amount);
const isDirection=(plan,log)=>log.kind===(plan.kind==='income'?'income':'expense');
const dayCache=new WeakMap();
function receiptDay(log){
  const cached=dayCache.get(log);
  if(cached&&cached.at===log.occurredAt)return cached.day;
  const day=log.occurredAt?financeDay(log.occurredAt):'';
  dayCache.set(log,{at:log.occurredAt,day});return day;
}

// Index only possible receipts. A large statement often has thousands of rows
// but very few share an account and a plan's price or non-generic name.
// Evaluate calendar dates lazily, including weeks across a month boundary.
const cache=new WeakMap();
function receiptIndex(state){
  const logs=state.logs;
  const cached=cache.get(state);
  if(cached&&cached.logs===logs&&cached.size===logs.length&&cached.plans===state.commitments)return cached;
  const refunds=new Map(),accounts=new Map();
  for(const row of state.commitments||[]){
    if(!canReconcile(row)||row.isActive===false)continue;
    const id=row.cashAccountID;
    if(!accounts.has(id))accounts.set(id,{plans:[],amounts:new Map(),names:new Map()});
    const group=accounts.get(id),name=normal(row.name),amount=cents(row.amount);
    group.plans.push(row);
    if(!group.amounts.has(amount))group.amounts.set(amount,[]);
    if(name.length>=2&&!generic.has(name)&&!group.names.has(name))group.names.set(name,[]);
  }
  for(const log of logs){
    if(log.kind==='purchaseRefund'&&log.refundOfID){
      const sum=(log.entries||[]).reduce((n,line)=>n+Math.abs(cents(line.monetaryDelta)),0);
      refunds.set(log.refundOfID,(refunds.get(log.refundOfID)||0)+sum);continue;
    }
    if(log.commitmentID||!isReceipt(log))continue;
    const group=accounts.get(log.entries[0].accountID);
    if(!group)continue;
    group.amounts.get(cents(Math.abs(log.entries[0].monetaryDelta)))?.push(log);
    if(log.title)group.names.get(normal(log.title))?.push(log);
    if(log.counterparty&&log.counterparty!==log.title)group.names.get(normal(log.counterparty))?.push(log);
  }
  const data={logs,size:logs.length,plans:state.commitments,accounts,refunds,decisions:new Map()};
  cache.set(state,data);return data;
}

export function receiptRefund(state,log){
  return log?.kind==='expense'?(receiptIndex(state).refunds.get(log.id)||0)/100:0;
}

function eligible(row,log,day,period){
  const date=receiptDay(log);
  return isDirection(row,log)&&!log.ignoredOccurrences?.includes(marker(row,period))&&
    (!row.startDate||date>=financeDay(row.startDate))&&(!row.endDate||date<=financeDay(row.endDate))&&
    ((date===day&&sameAmount(row,log))||sameReceiptName(row,log));
}

function possiblePlans(state,log,index){
  const day=receiptDay(log);
  if(!day)return [];
  return (index.accounts.get(log.entries[0].accountID)?.plans||[]).filter(row=>{
    if(!isDirection(row,log)||!sameReceiptName(row,log)&&!sameAmount(row,log))return false;
    const {period,due,skipped}=periodOccurrence(row,day);
    return due&&!skipped&&eligible(row,log,due,period)&&!recurrenceRecord(state,row,day);
  });
}

export function receiptReview(state,row,day){
  if(!canReconcile(row)||row.isActive===false||!day)return null;
  const period=recurrencePeriod(row,day);
  const data=receiptIndex(state),id=marker(row,period);
  if(data.decisions.has(id))return data.decisions.get(id);
  const {due,skipped}=periodOccurrence(row,day);
  if(!due||skipped||recurrenceRecord(state,row,day))return null;
  const group=data.accounts.get(row.cashAccountID);
  if(!group)return null;
  const possible=new Set(group.amounts.get(cents(row.amount)));
  for(const log of group.names.get(normal(row.name))||[])possible.add(log);
  const matches=[...possible].filter(log=>{
    const date=receiptDay(log);
    return date&&recurrencePeriod(row,date)===period&&eligible(row,log,due,period)&&
      !(log.renewalReceipt&&competingSchedule(state,row.id,billingKey(log.renewalReceipt),due)?.status==='separate');
  });
  const candidates=matches.map(log=>{
    const refund=(data.refunds.get(log.id)||0)/100;
    const amount=Math.abs(log.entries[0].monetaryDelta);
    const name=sameReceiptName(row,log),exact=receiptDay(log)===due&&sameAmount(row,log);
    const reason=refund?'refund':matches.length>1?'several':!sameAmount(row,log)?'amount':
      !exact?'date':!name?'name':possiblePlans(state,log,data).length!==1?'plans':'exact';
    return {log,amount,refund,reason};
  });
  const hold=row.receiptHolds?.includes(period)===true;
  const result=candidates.length||hold?{day:due,period,hold,candidates}:null;
  data.decisions.set(id,result);
  return result;
}

// Enumerate only periods with evidence. Missing debits remain in scheduled
// tasks. Do not unfold years of hypothetical weekly costs on every page.
export function recurringEvidence(state){
  const index=receiptIndex(state),result=[];
  for(const group of index.accounts.values())for(const row of group.plans){
    const periods=new Set();
    for(const candidates of [group.amounts.get(cents(row.amount)),group.names.get(normal(row.name))]){
      for(const log of candidates||[]){
        if(!isDirection(row,log))continue;
        const day=receiptDay(log);
        if(!day)continue;
        const period=recurrencePeriod(row,day);
        if(periods.has(period))continue;
        periods.add(period);
        const review=receiptReview(state,row,day);
        if(review?.candidates.length)result.push({row,review});
      }
    }
  }
  return result;
}

export function receiptNote(review){
  if(!review?.candidates?.length)return '本期登记已暂停，请核对是否需要恢复。';
  if(review.candidates.length>1)return '同一期有多笔候选，请核对对应流水。';
  return ({
    amount:'同名流水金额有差异，请核对实际收付。',
    refund:'原单已有退款，请核对净额。',
    date:'实际收付日期与计划不同，请核对已有流水。',
    name:'同日同额流水的名称不同，请核对是否为同一笔。',
    plans:'一笔流水可能对应多个计划，请核对归属。'
  })[review.candidates[0].reason]||'已有可能匹配的流水，请核对后再登记。';
}

export function withReceiptEvent(row,patch,event){
  const revision=Number(row.receiptRevision||0)+1;
  const history=[{...event,at:new Date().toISOString(),revision},...(row.receiptHistory||[])].slice(0,60);
  return {...row,...patch,receiptRevision:revision,receiptHistory:history};
}
const changeRow=(state,row,patch,event)=>{
  const next=withReceiptEvent(row,patch,event);
  return {...state,commitments:state.commitments.map(c=>c===row?next:c)};
};
function holdPeriod(row,period,held){
  const holds=new Set(row.receiptHolds||[]);
  if(held)holds.add(period);else holds.delete(period);
  return {receiptHolds:[...holds]};
}
const replaceReceipt=(state,log,updated)=>({...state,logs:state.logs.map(entry=>entry===log?updated:entry)});
function settledPair(row,day,log,mode,operation,batchID){
  const period=recurrencePeriod(row,day);
  const basis=normal(log.title)===normal(row.name)?'title':'counterparty';
  const receipt={...log,commitmentID:row.id,recurrencePeriod:period,periodMatch:{mode,day,amount:row.amount,basis,...(batchID?{batchID}:{})}};
  const plan=withReceiptEvent(row,holdPeriod(row,period,false),{action:mode,day,period,logID:log.id,operation,...(batchID?{batchID}:{})});
  return {receipt,plan};
}

// Only the newly observed transaction may be linked. Arriving imports are
// evaluated as a group, after confirming any links the user chose explicitly.
export function automaticLinks(state,items){
  if(!state.commitments.some(row=>matchMode(row)==='exact'&&row.isActive!==false&&canReconcile(row)))return [];
  const data=receiptIndex(state),today=financeDay(),links=[];
  for(const log of items){
    if(!isReceipt(log)||log.commitmentID)continue;
    const group=data.accounts.get(log.entries[0].accountID);
    if(!group?.amounts.has(cents(Math.abs(log.entries[0].monetaryDelta)))||
       !group.names.has(normal(log.title))&&!group.names.has(normal(log.counterparty)))continue;
    const day=receiptDay(log);
    if(!day||day>today)continue;
    const rows=possiblePlans(state,log,data);
    if(rows.length!==1||matchMode(rows[0])!=='exact')continue;
    const row=rows[0],review=receiptReview(state,row,day);
    if(competingSchedule(state,row.id,null,day))continue;
    if(!review||review.hold||review.candidates.length!==1||review.candidates[0].log!==log||
      review.candidates[0].reason!=='exact')continue;
    links.push({row,day,log,mode:'automatic'});
  }
  return links;
}
export function matchNewReceipts(state,items,chosen=[]){
  return linkReceipts(state,[...chosen,...automaticLinks(state,items)]);
}
export function linkReceipts(state,links){
  if(!links.length)return state;
  // Multiple months in one import must not force a full log copy per match.
  const updated=new Map(),plans=new Map();
  for(const {row,day,log,mode,operation,batchID} of links){
    const current=plans.get(row.id)||row;
    const {receipt,plan}=settledPair(current,day,log,mode,operation,batchID);
    plans.set(row.id,plan);updated.set(log,receipt);
  }
  return {...state,logs:state.logs.map(log=>updated.get(log)||log),commitments:state.commitments.map(row=>plans.get(row.id)||row)};
}


export function reviewReceipt(state,input,fail){
  const row=state.commitments.find(r=>r.id===input.commitmentID);
  const {action,day,id:operation,logID}=input;
  if(!canReconcile(row)||typeof operation!=='string'||!operation||operation.length>180)fail('请选择可核对的周期计划');
  const done=(row.receiptHistory||[]).find(e=>e.operation===operation);
  if(done){
    if(done.action!==action||done.day!==day||done.logID!==logID||done.mode!==input.mode)fail('本次操作编号已被使用');
    return state;
  }
  if(planSnapshot(row)!==input.expectedPlan)fail('计划或核对状态已变化，请刷新后重试');
  if(action==='mode'){
    if(row.billingDelegate)fail('此计划已交由缴费档案管理，请在对应档案中调整');
    if(!['review','exact'].includes(input.mode)||day||logID)fail('请选择有效的匹配方式');
    if(matchMode(row)===input.mode)return state;
    return changeRow(state,row,{receiptMatching:input.mode},{action,mode:input.mode,operation});
  }
  if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||financeDay(day+'T12:00:00Z')!==day)fail('请选择有效的计划日');
  const period=recurrencePeriod(row,day),event={action,day,period,logID,operation};
  const review=receiptReview(state,row,day);
  if(action==='resume'){
    if(!review?.hold||review.day!==day||review.candidates.length||logID)fail('请先核对已有流水');
    return changeRow(state,row,holdPeriod(row,period,false),event);
  }
  const log=state.logs.find(l=>l.id===logID);
  if(!log||logSnapshot(log)!==input.expectedLog)fail('流水已变化，请刷新后重新核对');
  if(action==='detach'){
    if(!log.statementReceipt||log.commitmentID!==row.id||log.recurrencePeriod!==period||
        log.importKey!==input.expectedSource)fail('账单来源已变化，请刷新后重新核对');
    const {importKey,statementReceipt,...rest}=log;
    return changeRow(replaceReceipt(state,log,rest),row,{},event);
  }
  if(!isReceipt(log)||log.statementReceipt)fail('请先解除账单来源');
  if(action==='unlink'){
    if(log.commitmentID!==row.id||log.recurrencePeriod!==period||log.kind==='commitmentTrigger')fail('这笔流水不属于所选期次');
    const {commitmentID,recurrencePeriod:previousPeriod,periodMatch,...unlinked}=log;
    return changeRow(replaceReceipt(state,log,unlinked),row,holdPeriod(row,period,true),event);
  }
  if(action==='restore'){
    if(!log.ignoredOccurrences?.includes(marker(row,period)))fail('该流水没有排除记录');
    const ignoredOccurrences=log.ignoredOccurrences.filter(value=>value!==marker(row,period));
    return changeRow(replaceReceipt(state,log,{...log,ignoredOccurrences}),row,{},event);
  }
  const candidate=review?.candidates.find(c=>c.log===log);
  if(!candidate||review.day!==day)fail('流水或计划已变化，请刷新后重新核对');
  if(action==='ignore'){
    const ignoredOccurrences=[...(log.ignoredOccurrences||[]),marker(row,period)];
    return changeRow(replaceReceipt(state,log,{...log,ignoredOccurrences}),row,holdPeriod(row,period,true),event);
  }
  if(action!=='confirm'||candidate.refund>=candidate.amount||candidate.refund!==Number(input.expectedRefund||0)||receiptDay(log)>financeDay())fail('请核对退款与实际入账日期');
  if(duplicatePlan(state,row,day))fail('请先核对可能重复的月度安排');
  if(log.renewalReceipt&&competingSchedule(state,row.id,billingKey(log.renewalReceipt),day))
    fail('这笔流水已用于另一份独立安排，请选择其他原单');
  return linkReceipts(state,[{row,day,log,mode:action,operation}]);
}

// Never turn a correction or deletion into a new scheduled debit. When an
// automatic match no longer holds, the old period stays open for review.
export function recheckReceipt(state,previous,log){
  if(!previous?.commitmentID||!previous.periodMatch&&!previous.statementBatch||previous.kind==='commitmentTrigger')return state;
  const row=state.commitments.find(c=>c.id===previous.commitmentID);
  if(!row)return state;
  const day=previous.periodMatch?.day||receiptDay(previous);
  const period=previous.recurrencePeriod;
  if(log&&isReceipt(log)&&isDirection(row,log)&&log.entries[0].accountID===previous.entries[0].accountID&&
      receiptDay(log)===receiptDay(previous)&&log.entries[0].monetaryDelta===previous.entries[0].monetaryDelta&&
      (previous.periodMatch?.mode!=='automatic'||
       normal(log[previous.periodMatch.basis||'title'])===normal(row.name)))return state;
  let next=state;
  if(log){
    const {commitmentID,recurrencePeriod:oldPeriod,periodMatch,...rest}=log;
    next=replaceReceipt(state,log,rest);
  }
  return changeRow(next,row,holdPeriod(row,period,true),{action:log?'changed':'removed',day,period,logID:previous.id});
}

export function restoreReceipt(state,log,fail){
  if(!log.commitmentID)return state;
  const row=state.commitments.find(c=>c.id===log.commitmentID);
  const day=receiptDay(log);
  if(!row||!canReconcile(row)||!isReceipt(log)||!isDirection(row,log)||log.entries[0].accountID!==row.cashAccountID||recurrenceRecord(state,row,day)||
    recurrencePeriod(row,day)!==log.recurrencePeriod)fail('周期计划已变更或本期已入账，不能重复恢复');
  if(!log.periodMatch&&!log.statementBatch)fail('请重新核对周期关联');
  return changeRow(state,row,holdPeriod(row,log.recurrencePeriod,false),
    {action:'restored',day:log.periodMatch?.day||day,period:log.recurrencePeriod,logID:log.id});
}

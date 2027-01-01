// The old plan remains in the ledger for historical receipts. Assigning its
// future schedule to a bill never moves or synthesizes transactions.
import {scheduleIndex,scheduleAccountStamp,scheduleFingerprint} from './schedule-index.js?v=20270101.12';
import {billingKey,billingRef} from './billing-sources.js?v=20270101.12';
import {planSnapshot,withReceiptEvent} from './recurring-match.js?v=20270101.12';
import {financeDay,membershipOccurrence} from './recurrence.js?v=20270101.12';
import {renewalBook,renewalPeriod,memberSnapshot} from './renewal-match.js?v=20270101.12';
import {receiptQueue,receiptBatchRequest,applyReceiptBatch,batchHistory} from './receipt-queue.js?v=20270101.12';

const validID=id=>typeof id==='string'&&id.trim()&&id.length<=180;
const compare=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sameKey=(a,b)=>billingKey(a)===billingKey(b)&&a.sourceType===b.sourceType;
const cleanRef=ref=>ref.sourceType?{sourceType:ref.sourceType,sourceID:ref.sourceID}:{memberID:ref.memberID};
const affected=items=>items.map(i=>[i.day,i.logID]);

function change(state,pair,action,event){
  const {plan,ref,bill}=pair;
  const distinctBills=(plan.distinctBills||[]).filter(r=>!sameKey(ref,r));
  if(action==='separate')distinctBills.unshift({...ref,fingerprint:scheduleFingerprint(plan,bill)});
  const patch={distinctBills:distinctBills.slice(0,60),autoTrigger:false};
  if(action==='merge'||action==='release'){
    patch.billingDelegate=action==='merge'?cleanRef(ref):undefined;
    patch.isActive=false;
    patch.receiptMatching='review';
  }
  const next=event?withReceiptEvent(plan,patch,event):{...plan,...patch};
  return {...state,commitments:state.commitments.map(p=>p===plan?next:p)};
}

// Simulate the explicit decision first. This may leave one and only one
// eligible receipt. Show the user exactly which periods they can also settle.
export function scheduleMatches(state,pair){
  if(!pair?.bill||pair.status!=='pending'||scheduleIndex(state).owners.has(pair.bill.id))return [];
  const after=change(state,pair,'merge');
  const matches=receiptQueue(after).rows.filter(r=>r.ready&&r.sourceType!=='recurring'&&
    r.row.id===pair.bill.id&&r.day>=pair.from&&(!pair.through||r.day<=pair.through));
  return matches.sort((a,b)=>a.day.localeCompare(b.day));
}

export function scheduleRequest(state,pair,action,id,matches=[]){
  return {recordType:'scheduleLink',id,action,commitmentID:pair.plan.id,...cleanRef(pair.ref),
    expectedPlan:planSnapshot(pair.plan),expectedBill:memberSnapshot(pair.bill),
    expectedAccount:scheduleAccountStamp(state,pair.plan),
    ...(matches.length?{items:receiptBatchRequest(matches,id).items}:{})};
}

export function applyScheduleLink(state,input,fail){
  const {action,id:operation,commitmentID,items=[]}=input;
  if(!validID(operation)||!['merge','release','separate','recheck'].includes(action)||!validID(commitmentID)||
     !validID(billingKey(input))||!Array.isArray(items)||items.length>50||items.some(i=>!i||typeof i!=='object')||
     items.length&&action!=='merge')fail('请核对月度安排与操作编号');
  const ref=cleanRef(input),plan=state.commitments.find(p=>p.id===commitmentID);
  if(!plan)fail('周期计划已移除，请刷新后重试');
  const done=plan.receiptHistory?.find(e=>e.operation===operation);
  if(done){
    if(done.action!==action||!done.bill||!sameKey(ref,done.bill)||!compare(done.receipts||[],affected(items)))
      fail('本次操作编号已被使用');
    return state;
  }
  const index=scheduleIndex(state);
  const pair=index.byPlan.get(commitmentID)?.find(p=>sameKey(ref,p.ref));
  if(!pair||input.expectedAccount!==scheduleAccountStamp(state,plan)||input.expectedPlan!==planSnapshot(plan)||
     input.expectedBill!==memberSnapshot(pair.bill))fail('周期计划、账户或缴费档案已变化，请刷新后重试');
  if(action==='release'?!plan.billingDelegate:action==='recheck'?pair.status!=='separate':pair.status!=='pending')
    fail('请核对月度安排与当前状态');
  if(action==='merge'&&index.owners.has(pair.bill.id))fail('该档案已管理另一项计划，请先核对原关联');
  const event={action,operation,bill:ref,...(items.length?{receipts:affected(items)}:{})};
  const next=change(state,pair,action,event);
  if(!items.length)return next;
  const billRef=billingRef(pair.bill);
  if(batchHistory(state).some(b=>b.id===operation||b.undoID===operation))fail('本次操作编号已被使用');
  if(items.some(i=>i.sourceType!==(billRef.sourceType||'membership')||
     i.sourceID!==(billRef.sourceID||billRef.memberID)||i.day<pair.from||pair.through&&i.day>pair.through))
    fail('只能核对当前档案和重叠期间的流水');
  return applyReceiptBatch(next,{id:operation,action:'confirm',items},fail);
}

// A report-only projection. The stored plan stays inactive. The live price,
// account, due day and posted transaction always come from the owning bill.
export function managedPeriod(state,plan,month){
  if(!plan?.billingDelegate)return null;
  const pair=scheduleIndex(state).byPlan.get(plan.id)?.[0];
  if(!pair||pair.status!=='managed')return null;
  const row=pair.bill,item=renewalBook(state).get(row.id);
  if(!item)return null;
  const anchor=financeDay(row.billingAnchor||row.nextBillingDate||'');
  const day=anchor&&membershipOccurrence({...row,nextBillingDate:anchor},month);
  if(!day||plan.startDate&&day<financeDay(plan.startDate))return null;
  const period=renewalPeriod(item,day);
  if(!period||!period.paid&&(row.status!=='active'||!row.nextBillingDate||day<financeDay(row.nextBillingDate)&&!period.skipped&&!period.candidates.length))return null;
  const payer=period.paid?.account;
  const price=period.paid?.amount??row.price;
  return {bill:row,period,plan:{...plan,name:row.name,dueDay:Number(day.slice(-2)),amount:price,monthlyPayment:price,
    cashAccountID:payer?.id||row.paymentAccountID,isActive:true,autoTrigger:false,startDate:day,endDate:day,
    skippedPeriods:period.skipped?['month:'+month]:[],deferredUntil:undefined}};
}
export function reportingPlans(state,month){
  if(!state.commitments.some(p=>p.billingDelegate))return state.commitments;
  return state.commitments.map(p=>p.billingDelegate?managedPeriod(state,p,month)?.plan||p:p);
}

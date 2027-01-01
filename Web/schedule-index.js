// Look for schedules describing the same monthly charge. Only an explicit
// decision may retire a plan. A suggestion never proves a payment.
import {financeDay,recurrenceFrequency,recurrenceDates} from './recurrence.js?v=20270101.12';
import {billingSources,policyKey,billingKey,billingRef,billingAccount,currencyCode,
  isPhoneBill,specificPhoneName,isPolicyBill,specificPolicyName} from './billing-sources.js?v=20270101.12';
import {renewalName} from './renewal-identity.js?v=20270101.12';

const cache=new WeakMap();
const validDay=value=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&financeDay(value+'T12:00:00Z')===value;
const nameKey=name=>{
  const key=renewalName(name);
  return /^(?:固定支出|自动扣款|充值|收款|代付|通讯网络|生活服务|网费|月供|还款|月租|话费|代扣|保险费|premium|charge|plan|bill)$/iu.test(key)?'':key;
};
const identity=(name,accountID,amount,day)=>{
  const key=nameKey(name),price=Math.round(Number(amount)*100);
  return key&&accountID&&Number.isSafeInteger(price)&&price>0&&day>=1&&day<=31&&Number.isInteger(day)?
    JSON.stringify([key,accountID,price,day]):'';
};
const add=(map,id,value)=>{
  if(!map.has(id))map.set(id,[]);
  map.get(id).push(value);
};
export const monthlyPlan=p=>p?.id&&p.kind==='fixedCost'&&recurrenceFrequency(p)==='monthly'&&!(p.totalTerms>0);
const planKey=p=>identity(p.name,p.cashAccountID,p.amount,Number(p.dueDay||1));
const sameRef=(row,ref)=>row&&ref&&row.id===billingKey(ref)&&row.sourceType===ref.sourceType;
const dayOfBill=row=>Number(financeDay(row.billingAnchor||row.nextBillingDate||'').slice(8));
const accountKey=a=>a&&JSON.stringify([a.id,a.kind,a.status,a.archived,a.name,a.lastFour,currencyCode(a.currency)]);
export const scheduleAccountStamp=(state,plan)=>accountKey(state.accounts.find(a=>a.id===plan.cashAccountID))||'';

function sourceIdentity(row,accounts){
  if(!row.id||row.status!=='active'||row.billingCycle!=='monthly'||!row.autoRenew||row.renewUnknown||
    row.conflict||row.alias||isPhoneBill(row)&&!specificPhoneName(row)||isPolicyBill(row)&&!specificPolicyName(row))return '';
  const anchor=financeDay(row.billingAnchor||row.nextBillingDate||'');
  if(!validDay(anchor))return '';
  const account=accounts.get(row.paymentAccountID);
  if(!billingAccount(account)||account.kind!=='cash'||currencyCode(account.currency)!==currencyCode(row.billingCurrency))return '';
  return identity(row.name,account.id,row.price,dayOfBill(row));
}

function interval(plan,bill){
  const start=financeDay(bill.billingAnchor||bill.nextBillingDate||'');
  const from=[start,financeDay(plan.startDate||''),financeDay(bill.effectiveAt||'')].sort().at(-1);
  const through=[financeDay(plan.endDate||''),financeDay(bill.coverageThrough||'')].filter(Boolean).sort()[0]||'';
  if(through&&through<from)return null;
  // A confirmed waiver still covers the same agreement. It must not create
  // a fallback debit through the second schedule.
  if(through){
    const [year,month]=from.split('-').map(Number);
    const end=new Date(Date.UTC(year,month+1,0)).toISOString().slice(0,10);
    if(!recurrenceDates({...plan,isActive:true,skippedPeriods:[],deferredUntil:''},from,through<end?through:end).length)return null;
  }
  return {from,through};
}
const within=(pair,day)=>day>=pair.from&&(!pair.through||day<=pair.through);
export const scheduleFingerprint=(plan,bill)=>JSON.stringify([planKey(plan),billingKey(billingRef(bill)),
  currencyCode(bill.billingCurrency),bill.coverageThrough,bill.links]);

export function scheduleIndex(state){
  const {accounts,commitments}=state,sources=billingSources(state);
  const saved=cache.get(state);
  if(saved&&saved.accounts===accounts&&saved.commitments===commitments&&saved.n===commitments?.length&&saved.sources===sources)return saved.book;
  const byPlan=new Map(),byBill=new Map(),owners=new Map(),issues=[],byKey=new Map();
  const plans=(commitments||[]).filter(p=>p.billingDelegate||p.distinctBills?.length||p.isActive!==false&&monthlyPlan(p));
  if(plans.length&&sources.size){
    const accountsByID=new Map((accounts||[]).map(a=>[a.id,a]));
    for(const bill of sources.values()){
      const key=sourceIdentity(bill,accountsByID);
      if(key)add(byKey,key,bill);
    }
  }
  for(const plan of plans){
    if(plan.billingDelegate){
      const ref=plan.billingDelegate,bill=sources.get(billingKey(ref));
      const found=sameRef(bill,ref)?bill:null;
      const unavailable=!found||found.alias||found.conflict;
      const pair={plan,bill:found,ref,status:unavailable?'missing':'managed'};
      add(byPlan,plan.id,pair);
      if(found){
        add(byBill,found.id,pair);
        owners.set(found.id,pair);
      }
      if(unavailable)issues.push({plan,pairs:[pair]});
      continue;
    }
    if(plan.isActive===false||!monthlyPlan(plan))continue;
    const key=planKey(plan),open=[];
    for(const bill of byKey.get(key)||[]){
      const dates=interval(plan,bill);
      if(!dates)continue;
      const ref=billingRef(bill),fingerprint=scheduleFingerprint(plan,bill);
      const distinct=plan.distinctBills?.some(d=>sameRef(bill,d)&&d.fingerprint===fingerprint);
      const pair={plan,bill,ref,status:distinct?'separate':'pending',...dates};
      add(byPlan,plan.id,pair);
      add(byBill,bill.id,pair);
      if(!distinct)open.push(pair);
    }
    if(open.length)issues.push({plan,pairs:open});
  }
  const book={byPlan,byBill,owners,issues};
  cache.set(state,{accounts,commitments,n:commitments?.length,sources,book});
  return book;
}

export function duplicatePlan(state,plan,day){
  if(!monthlyPlan(plan)||plan.isActive===false)return;
  return scheduleIndex(state).byPlan.get(plan.id)?.find(pair=>pair.status==='pending'&&within(pair,day));
}
export function duplicateBill(state,bill,day){
  return scheduleIndex(state).byBill.get(bill.id)?.find(pair=>pair.status==='pending'&&within(pair,day));
}
// Two deliberately independent, otherwise identical plans may not both claim
// an unqualified transaction. The user chooses which receipt belongs where.
export function competingSchedule(state,planID,billID,day){
  const index=scheduleIndex(state);
  const pairs=planID?index.byPlan.get(planID):index.byBill.get(billID);
  return pairs?.find(p=>(!billID||p.bill?.id===billID)&&
    (p.status==='pending'||p.status==='separate')&&within(p,day));
}
export function belongsToPlan(plan,log){
  return Boolean(plan&&(log.commitmentID===plan.id||
    plan.billingDelegate&&log.renewalReceipt&&billingKey(log.renewalReceipt)===billingKey(plan.billingDelegate)));
}

export function scheduledBillID(event){
  if(!event?.sourceID||!event.day||event.termExpiry)return '';
  if(event.target==='insurance')return policyKey(event.sourceID);
  return ['memberships','phones'].includes(event.target)?event.sourceID:'';
}
export function scheduleEvent(state,event){
  if(!event.renewalDay)return event;
  const key=scheduledBillID(event),bill=key&&billingSources(state).get(key);
  const pair=bill&&duplicateBill(state,bill,event.day);
  if(!pair)return event;
  const note=event.needsReceiptReview?'可能与固定支出重复。自动入账已暂停，请先核对安排，再核对已有流水。':
    '可能与固定支出重复。预测暂计一笔，自动入账已暂停，请核对月度安排。';
  return {...event,schedulePlanID:pair.plan.id,note};
}

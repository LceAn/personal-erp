import {queueFixture} from './receipt-queue-fixture.mjs';
import {billingSources,policyKey,phoneBillKey} from '../Web/billing-sources.js';

export function scheduleFixture(day='2026-12-03',kind='membership'){
  const {start,raw,membership,payer,plan,policy,group,line}=queueFixture(day);
  const state={...start,memberships:[],commitments:[],phonePlans:[],phones:[],insurancePolicies:[]};
  const index={membership:2,phonePlan:3,phone:4,policy:5}[kind];
  if(index===2)state.memberships=[{...membership,receiptMatching:'exact'}];
  if(index===3){
    state.phonePlans=[{...group,receiptMatching:'exact'}];
    state.phones=start.phones.filter(r=>r.planID);
  }
  if(index===4)state.phones=[{...line,receiptMatching:'exact',billingCycle:'monthly'}];
  if(index===5)state.insurancePolicies=[{...policy,receiptMatching:'exact',cycle:'monthly'}];
  const id=[null,null,membership.id,phoneBillKey('phonePlan',group.id),phoneBillKey('phone',line.id),policyKey(policy.id)][index];
  const bill=billingSources(state).get(id);
  const schedule={...plan,name:bill.name,amount:bill.price,receiptMatching:'exact',category:raw[index].transactionCategory};
  state.commitments=[schedule];
  return {state,bill,plan:schedule,entry:raw[index],payer,day};
}

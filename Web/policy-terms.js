// Coverage and billing have different timelines. Only an explicit decision or
// a saved follow-on contract closes the end-of-cover reminder. Neither changes
// the premium schedule, posts a transaction nor alters the original coverage.
import {financeDay} from './recurrence.js?v=20270101.12';

export const policySnapshot=row=>row?JSON.stringify([row.id,row.updatedAt,row.receiptRevision||0,row.status,
  row.cycle,row.nextDueDate,row.singlePaidOn,row.premium,row.coverage,row.paymentAccountID,row.effectiveAt,row.expiresAt,
  row.renewalOfID,row.priorExpiry,row.nonRenewalDay,row.receiptMatching]):'';
const cache=new WeakMap();
export function policyIndex(state){
  const rows=state.insurancePolicies||[];
  let index=cache.get(rows);
  if(index?.length===rows.length)return index;
  const byID=new Map(),successors=new Map();
  for(const row of rows){
    if(!row.id)continue;
    byID.set(row.id,row);
    if(row.renewalOfID)successors.set(row.renewalOfID,row);
  }
  index={byID,successors,length:rows.length};
  cache.set(rows,index);
  return index;
}
export function policyTerm(state,row){
  const index=policyIndex(state),next=index.successors.get(row.id),prior=index.byID.get(row.renewalOfID);
  const ended=Boolean(row.expiresAt&&row.nonRenewalDay===row.expiresAt);
  const linked=Boolean(next&&next.status!=='lapsed'&&next.priorExpiry===row.expiresAt&&next.effectiveAt>row.expiresAt);
  const open=Boolean(row.expiresAt&&row.status==='active'&&!linked&&!ended);
  return {next,prior,linked,ended,open,changed:Boolean(next&&!linked)};
}
export function canFollow(row,next){
  return Boolean(row?.expiresAt&&row.status!=='lapsed'&&next?.id&&row.id!==next.id&&next.status!=='lapsed'&&
    next.effectiveAt>row.expiresAt&&!next.renewalOfID&&row.insType===next.insType&&
    String(row.insured||'').trim()===String(next.insured||'').trim());
}
export function policyRenewalDefaults(row){
  return {title:row.title,insurer:row.insurer,insured:row.insured,insType:row.insType,status:'active',coverage:row.coverage,
    premium:row.premium,cycle:row.cycle,paymentAccountID:row.paymentAccountID||''};
}
function writeTerm(state,row,other,entry){
  const log={...entry,at:new Date().toISOString()};
  const history=[log,...(row.termHistory||[])].slice(0,60);
  const original={...row,termHistory:history,receiptRevision:(Number(row.receiptRevision)||0)+1,
    nonRenewalDay:entry.action==='end'?entry.day:''};
  const successor=other&&{...other,receiptRevision:(Number(other.receiptRevision)||0)+1,
    renewalOfID:entry.action==='link'?row.id:'',priorExpiry:entry.action==='link'?entry.day:''};
  return {...state,insurancePolicies:state.insurancePolicies.map(p=>p.id===row.id?original:
    successor&&p.id===successor.id?successor:p)};
}
export function decidePolicyTerm(state,input,fail){
  const {id:operation,policyID,day,action,nextID}=input,index=policyIndex(state);
  const row=index.byID.get(policyID);
  if(!row||typeof operation!=='string'||!operation.trim()||operation.length>180||!day)fail('请选择保单与有效操作编号');
  const done=row.termHistory?.find(e=>e.operation===operation);
  if(done){
    if(done.action!==action||done.nextID!==nextID||done.day!==day)fail('本次操作编号已被使用');
    return state;
  }
  if(input.expectedPolicy!==policySnapshot(row)||day!==row.expiresAt)fail('保单或处理状态已变化，请刷新后核对');
  const term=policyTerm(state,row),other=index.byID.get(nextID);
  const event={action,operation,day,nextID};
  if(action==='end'||action==='reopen'){
    if(nextID||term.next||row.status==='lapsed'||term.ended!==(action==='reopen'))fail('请先核对本次保障安排');
    return writeTerm(state,row,null,event);
  }
  if(!other||input.expectedNext!==policySnapshot(other))fail('后续保单已变化，请刷新后核对');
  if(action==='link'){
    if(term.next||term.ended||!canFollow(row,other))fail('请选择相同被保人和险种、在原保障结束后生效的独立保单');
  }else if(action!=='unlink'||term.next!==other)fail('请核对后续保单关联');
  return writeTerm(state,row,other,event);
}

// The creation and the term decision run under one existing ledger mutation.
export function savePolicyTerm(before,state,input,id,fail){
  const previous=policyIndex(before).byID.get(id);
  const priorID=input.renewalOfID;
  if(priorID&&previous?.renewalOfID===priorID&&input.termOperation){
    const done=policyIndex(before).byID.get(priorID)?.termHistory?.find(r=>r.operation===input.termOperation);
    if(done?.action==='link'&&done.nextID===id&&done.day===input.priorExpiry)return before;
  }
  if(input.expectedPolicy!==undefined&&input.expectedPolicy!==policySnapshot(previous))fail('保单或缴费记录已变化，请刷新后重试');
  const saved=policyIndex(state).byID.get(id);
  if(previous){
    if(priorID)fail('已有保单请在保障到期中关联');
    const term=policyTerm(before,previous);
    if((previous.cycle==='single'||saved.cycle==='single')&&
      (previous.cycle!==saved.cycle||(previous.singlePaidOn||'')!==(saved.singlePaidOn||''))&&
      before.logs?.some(log=>log.renewalReceipt?.sourceType==='policy'&&log.renewalReceipt.sourceID===id)){
      fail('已有保费流水，请先解除关联再调整趸缴日期或缴费方式');
    }
    if((term.next||term.prior)&&(previous.insured!==saved.insured||previous.insType!==saved.insType||
        term.next&&previous.expiresAt!==saved.expiresAt||term.prior&&!(saved.effectiveAt>term.prior.expiresAt)))
      fail('请先解除相关的续保关联，再修改被保人、险种或衔接日期');
    return state;
  }
  if(!priorID)return state;
  if(!saved.effectiveAt||saved.status!=='active'||saved.expiresAt&&saved.expiresAt<financeDay(saved.effectiveAt))
    fail('请填写新保单的生效日和有效保障期间');
  return decidePolicyTerm(state,{id:input.termOperation,policyID:priorID,day:input.priorExpiry,action:'link',nextID:id,
    expectedPolicy:input.expectedPrior,expectedNext:policySnapshot(saved)},fail);
}

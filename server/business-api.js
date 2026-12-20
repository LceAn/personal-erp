import {createHash} from 'node:crypto';
import {API_DOMAINS,API_OPERATIONS,API_RESOURCES,API_SINGLETONS,API_COMMANDS,API_EXAMPLES,apiPermission,grantAllows} from '../Web/api-catalog.js';
import {saveReviewedRecord,reviewQueue,confirmMonthly} from '../Web/monthly-review.js';
import {reviewPeriod,reviewMatches} from '../Web/review-period.js';
import {steamReconcile} from '../Web/steam-history.js';
import {applyAccount,applyLog,applyRecord,updateLogMeta,removeLog,importStatementRows,incomeAmount,spendingAmount} from '../Web/model.js';
import {usePass} from '../Web/hobby-pass.js';
import {isQuickAccount} from '../Web/quick-entry.js';

const rejection=(message,statusCode=422)=>{throw Object.assign(new Error(message),{statusCode});};
const validID=id=>typeof id==='string'&&/^[A-Za-z0-9_.:-]{1,80}$/.test(id);
const secretField=/password|secret|token|webhook|api.?key|private.?key|card.?number|cvv|iccid|credential|apiInputDigest/i;
function hideSecrets(value){
  if(Array.isArray(value))return value.map(hideSecrets);
  if(!value||typeof value!=='object')return value;
  return Object.fromEntries(Object.entries(value).filter(([key])=>!secretField.test(key)).map(([key,field])=>[key,hideSecrets(field)]));
}
export function apiCatalogue(scope='read',resource=''){
  if(resource&&!API_RESOURCES.has(resource))rejection('未找到业务资源',404);
  return {version:'1',scope,domains:API_DOMAINS.map(domain=>({...domain,resources:domain.resources.filter(row=>!resource||row.id===resource).map(row=>({...row,
    allowed:row.actions.filter(action=>grantAllows(scope,apiPermission(action))),example:API_EXAMPLES[row.id]}))})).filter(domain=>domain.resources.length),
    commands:(resource?[]:API_COMMANDS).map(({id,label,permission})=>({id,label,permission,allowed:grantAllows(scope,permission),example:API_EXAMPLES[id]})),operations:resource?[]:API_OPERATIONS};
}
export function businessRecords(state,{resource,id='',offset=0,limit=30}){
  const definition=API_RESOURCES.get(resource);
  if(!definition)rejection('业务资源不存在',404);
  let rows;
  if(API_SINGLETONS.has(resource)){
    const value=state[definition.collection];
    const fields=resource==='exchange-rates'?{rates:value||{}}:resource==='classification-rules'?{rules:value||[]}:value||{};
    rows=[{...fields,id:'current'}];
  }else if(resource==='monthly-confirmations'){
    rows=reviewQueue(state).map(({token,...row})=>({...row,id:row.kind+'-'+row.month,revisionKey:token}));
  }else if(resource==='game-costs'&&state.steamHistory){
    const {links}=steamReconcile(state,(s,l,k)=>k==='refund'?incomeAmount(s,l):spendingAmount(s,l));
    rows=state.gameCosts.map(row=>row.source==='steam'?{...row,logID:links.get(row.orderID)||''}:row);
  }else rows=state[definition.collection]||[];
  if(id){
    const row=rows.find(record=>record.id===id);
    if(!row)rejection('未找到这条记录',404);
    return {item:hideSecrets(row)};
  }
  const start=Math.max(0,Math.floor(Number(offset)||0)),size=Math.min(100,Math.max(1,Math.floor(Number(limit)||30)));
  return {items:rows.slice(start,start+size).map(hideSecrets),total:rows.length,next:start+size<rows.length?start+size:null};
}
function requireInput(input) {
  if(!input || typeof input!=='object' || Array.isArray(input))rejection('请求体必须是 JSON 对象');
}
function ordered(value) {
  if(Array.isArray(value))return value.map(ordered);
  if(value && typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(key=>[key,ordered(value[key])]));
  return value;
}
const metadata=new Set(['title','kind','occurredAt','memo','category','counterparty','tags','hobbyID','hobbyCostType']);

export async function executeBusiness(store,scope,{action,resource,id,input={}}) {
  const permission=apiPermission(action);
  if(!grantAllows(scope,permission))rejection('当前令牌或账本成员权限不足',403);
  if(action==='command'){
    const command=API_COMMANDS.find(row=>row.id===resource);
    if(!command)rejection('未找到业务动作',404);
    requireInput(input);
    if(!validID(input.id))rejection('请提供稳定的业务 id');
    if(command.type==='steamHistory'){
      let result;
      await store.update(state=>{
        const next=applyRecord(state,{...input,recordType:command.type});
        const {orders,links}=steamReconcile(next,(s,l,k)=>k==='refund'?incomeAmount(s,l):spendingAmount(s,l));
        result={ok:true,command:resource,id:input.id,orders:orders.length,added:orders.length-(state.steamHistory?.orders?.length||0),linked:links.size};
        return next;
      });
      return result;
    }
    if(command.type==='statementImport'){
      if(!Array.isArray(input.rows)||!input.rows.length||input.rows.length>2000)rejection('请每次提交 1 至 2000 行已解析的账单');
      let stats;
      await store.update(state=>{
        const {state:next,applied,skipped,recovered,failed}=importStatementRows(state,input.rows,input.accountID);
        stats={applied,skipped,recovered,failed};return next;
      });
      return stats;
    }
    if(command.type==='monthlyConfirm'){
      if(!['salary','security'].includes(input.kind)||!input.revisionKey)rejection('请提供待确认项的月份、种类及 revisionKey');
      await store.update(state=>confirmMonthly(state,{...input,token:input.revisionKey}));
      return {ok:true,month:input.month,kind:input.kind};
    }
    if(command.type==='hobbyVisit')return submitHobbyVisit(store,input);
    await store.update(state=>applyRecord(state,{...input,recordType:command.type}));
    return {ok:true,command:resource,id:input.id};
  }
  const def=API_RESOURCES.get(resource);
  if(!def)rejection('业务资源不存在',404);
  if(!def.actions.includes(action))rejection('该资源不支持此操作，请查看接口目录',405);
  requireInput(input);
  if(action==='read')return businessRecords(await store.load(),{...input,resource,id});
  const key=action==='save'?input.id:id;
  if(!validID(key))rejection('请提供有效的记录 id');
  let receipt;
  await store.update(state=>{
    const singleton=API_SINGLETONS.has(resource);
    if(singleton && key!=='current')rejection('这项配置的记录 id 为 current');
    const prior=singleton?null:state[def.collection]?.find(row=>row.id===key);
    if(action!=='save' && !prior)rejection('未找到这条记录',404);
    let next,actual=key;
    if(action==='delete'){
      next=resource==='transactions'?removeLog(state,key):applyRecord(state,{id:key,
        recordType:{accounts:'paymentAccountStatus',hobbies:'hobbyDeletion','phone-plans':'phonePlanDelete'}[resource],action:'delete'});
      receipt={id:key,deleted:true};
      return next;
    }
    if(action==='archive' || action==='restore'){
      const type={accounts:'paymentAccountStatus',games:'gameArchive','game-costs':'gameCostArchive'}[resource] || 'lifeArchive';
      next=applyRecord(state,{recordType:type,id:key,action,collection:def.collection,archived:action==='archive'});
    }else if(action==='edit'){
      if(!Object.keys(input).length||Object.keys(input).some(k=>!metadata.has(k)))rejection('请仅提供可修改的流水描述字段');
      next=updateLogMeta(state,key,input);
    }else if(resource==='transactions'){
      const digest=createHash('sha256').update(JSON.stringify(ordered(input))).digest('hex');
      if(prior && prior.apiInputDigest!==digest)rejection('此流水 id 已有其他内容，请核对原记录',409);
      if(prior){receipt={item:hideSecrets(prior),duplicate:true};return state;}
      next=applyLog(state,input);
      const row=next.logs.find(row=>row.id===key);
      if(!row)rejection('业务动作未生成该流水，请核对关联记录',409);
      next.logs=next.logs.map(log=>log===row?{...log,apiInputDigest:digest}:log);
    }else{
      const data={...input,recordType:def.recordType};
      if(resource==='accounts' && input.kind==='creditCard')next=applyAccount(state,input);
      else next=saveReviewedRecord(state,data);
      if(resource==='budgets')actual='budget-'+input.month;
      if(resource==='reviews')actual=next.annualReviews.find(row=>reviewMatches(row,reviewPeriod(input)))?.id;
    }
    receipt=businessRecords(next,{resource,id:actual});
    return next;
  });
  return receipt;
}
export async function submitHobbyVisit(store,input){
  if(!input||!validID(input.id)||!validID(input.hobbyID)||!validID(input.passID))rejection('需提供固定的 id、hobbyID 和 passID');
  const logID='visit-'+createHash('sha256').update(input.id).digest('hex').slice(0,32);
  let receipt;
  await store.update(state=>{
    let use;
    try{use=usePass(state,{id:logID,hobbyID:input.hobbyID,passID:input.passID,day:input.day,count:input.count});}
    catch(error){rejection(error.message,409);}
    const expense=input.expense;
    const prior=state.logs.find(row=>row.id===logID);
    if(use.duplicate){
      if(Boolean(prior)!==Boolean(expense)||prior&&(prior.title!==String(expense.title||'').trim()||prior.entries[0].accountID!==expense.accountID
        ||Math.abs(Number(prior.entries[0].monetaryDelta))!==Number(expense.amount)))rejection('同一编号的支出内容发生变化，或已移除原流水',409);
      receipt={redemption:use.receipt,logID:prior?.id,duplicate:true};
      return state;
    }
    if(!expense){receipt={redemption:use.receipt,duplicate:false};return use.state;}
    const account=state.accounts.find(row=>row.id===expense.accountID);
    if(!isQuickAccount(account,'expense')||account.isActive===false||account.status==='archived')rejection('请选择已登记且可用的人民币付款账户');
    if(!/^\d+(?:\.\d{1,2})?$/.test(String(expense.amount))||typeof expense.title!=='string'||!expense.title.trim())rejection('请填写消费名称和实际金额');
    const next=applyLog(use.state,{kind:'expense',id:logID,accountID:account.id,amount:Number(expense.amount),title:expense.title.trim(),
      occurredAt:input.day+'T09:00:00+08:00',transactionCategory:'娱乐',hobbyID:input.hobbyID,hobbyCostType:'venue'});
    receipt={redemption:use.receipt,logID,duplicate:false};
    return next;
  });
  return receipt;
}

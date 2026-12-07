import {createHash} from 'node:crypto';
import {API_DOMAINS,API_OPERATIONS,API_RESOURCES} from '../Web/api-catalog.js';
import {applyLog,applyRecord} from '../Web/model.js';
import {usePass} from '../Web/hobby-pass.js';
import {isQuickAccount} from '../Web/quick-entry.js';

const rejection=(message,statusCode=422)=>{throw Object.assign(new Error(message),{statusCode});};
const validID=id=>typeof id==='string'&&/^[A-Za-z0-9_.:-]{1,80}$/.test(id);
const secretField=/password|secret|token|webhook|api.?key|private.?key|card.?number|cvv|iccid|credential/i;
function hideSecrets(value){
  if(Array.isArray(value))return value.map(hideSecrets);
  if(!value||typeof value!=='object')return value;
  return Object.fromEntries(Object.entries(value).filter(([key])=>!secretField.test(key)).map(([key,field])=>[key,hideSecrets(field)]));
}
export function apiCatalogue(){return {version:'1',domains:API_DOMAINS,operations:API_OPERATIONS};}
export function businessRecords(state,{resource,id='',offset=0,limit=30}){
  const definition=API_RESOURCES.get(resource);
  if(!definition)rejection('业务资源不存在',404);
  const rows=state[definition.collection]||[];
  if(id){
    const row=rows.find(record=>record.id===id);
    if(!row)rejection('未找到这条记录',404);
    return {item:hideSecrets(row)};
  }
  const start=Math.max(0,Math.floor(Number(offset)||0)),size=Math.min(100,Math.max(1,Math.floor(Number(limit)||30)));
  return {items:rows.slice(start,start+size).map(hideSecrets),total:rows.length,next:start+size<rows.length?start+size:null};
}
export async function saveBusinessRecord(store,resource,input){
  const type=API_RESOURCES.get(resource)?.recordType;
  if(!type)rejection('该资源的写入请使用目录中列出的业务接口',405);
  if(!input||Array.isArray(input)||!validID(input.id))rejection('需提供固定的 id，更新记录时沿用原 id');
  const result=await store.update(state=>applyRecord(state,{...input,recordType:type}));
  return businessRecords(result,{resource,id:input.id});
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

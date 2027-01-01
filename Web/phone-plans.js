import {inferCarrier} from './phone-carrier.js?v=20270101.12';

export const PHONE_CYCLES={monthly:'月付',quarterly:'季付',yearly:'年付',once:'一次性'};
export const PHONE_PERIODS={monthly:'月',quarterly:'季',yearly:'年',once:'次'};
const months={monthly:1,quarterly:3,yearly:12};
export const PHONE_CURRENCIES={CNY:'人民币 CNY',USD:'美元 USD',HKD:'港币 HKD',GBP:'英镑 GBP',EUR:'欧元 EUR',CHF:'瑞士法郎 CHF',CAD:'加元 CAD',MYR:'林吉特 MYR',PHP:'菲律宾比索 PHP',TRY:'土耳其里拉 TRY',SGD:'新加坡元 SGD',TWD:'新台币 TWD',JPY:'日元 JPY',MOP:'澳门元 MOP'};
export const phoneCountry=row=>String(row.country||'').trim()||'国家或地区待补';
export const phoneCity=row=>String(row.region||'').trim();
export function phonePrice(row){
  return {amount:Number(row.billingAmount??row.monthlyCost)||0,cycle:row.billingCycle||'monthly',currency:row.billingCurrency||'CNY'};
}
// A membership login number by itself is not evidence of phone service.
export function phoneSubscriptionPrice(row,member){
  if(!member?.id||row?.membershipID!==member.id||!Array.isArray(member.linkedNumbers))return null;
  const key=value=>String(value||'').normalize('NFKC').replace(/\D/g,'').replace(/^(?:00)?86(?=1\d{10}$)/,'');
  const number=key(row.number);
  if(!number||!member.linkedNumbers.some(n=>key(n)===number))return null;
  return {billingAmount:Number(member.price)||0,billingCycle:member.billingCycle,billingCurrency:'CNY'};
}
export function phoneMonthly({amount,cycle,currency}){
  return currency==='CNY'&&months[cycle]?amount/months[cycle]:0;
}
const legacyPlanID=row=>String(row.planGroup||'').trim()?'legacy:'+String(row.planGroup).trim():'';
export const phonePlanID=row=>row.planID??legacyPlanID(row);
export const phoneIsUsable=row=>['active','idle'].includes(row.status);
export const planRole=(row,plan)=>plan.mainNumberID===row.id?'主号':plan.mainNumberID?'副号':'成员号码';

export function phonePlanRows(state){
  const plans=new Map((state.phonePlans||[]).map(row=>[row.id,{...row,members:[]}]));
  const saved=new Set(plans.keys());
  for(const row of state.phones||[]){
    const id=phonePlanID(row);
    if(!id)continue;
    if(!plans.has(id)&&id===legacyPlanID(row)){
      plans.set(id,{id,title:String(row.planGroup).trim(),carrier:row.carrier||inferCarrier(row.number, row.country),billingAmount:0,billingCycle:'monthly',billingCurrency:'CNY',members:[]});
    }
    const plan=plans.get(id);
    if(!plan)continue;
    if(!saved.has(id)&&id===legacyPlanID(row)&&!plan.billingAmount)plan.billingAmount=Number(row.planCost)||0;
    plan.members.push(row);
  }
  return [...plans.values()];
}

export function phonePlanFormModel(state,id){
  return phonePlanRows(state).find(plan=>plan.id===id);
}


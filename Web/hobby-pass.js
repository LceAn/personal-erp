import {financeDay} from './recurrence.js?v=20261208.12';

export function usePass(state,{id,hobbyID,passID,count,day,sourceKey}){
  if(!id||!Number.isInteger(count)||count<1||count>100||!/^\d{4}-\d{2}-\d{2}$/.test(day)
    ||financeDay(day+'T12:00:00+08:00')!==day||day>financeDay())throw Error('次卡核销日期或次数无效');
  const history=Array.isArray(state.hobbyPassUses)?state.hobbyPassUses:[];
  const prior=history.find(row=>row.id===id||(sourceKey&&row.sourceKey===sourceKey));
  if(prior){
    if(prior.hobbyID!==hobbyID||prior.passID!==passID||prior.count!==count||prior.day!==day)throw Error('同一核销编号对应的内容发生变化');
    return {state,receipt:prior,duplicate:true};
  }
  const hobby=state.hobbies.find(row=>row.id===hobbyID);
  const pass=hobby?.passes?.find(row=>row.id===passID);
  if(!pass||hobby.status==='archived')throw Error('找不到可用次卡');
  const purchased=pass.purchasedAt?financeDay(pass.purchasedAt):'';
  const expires=pass.expiresAt?financeDay(pass.expiresAt):'';
  if(purchased>day||expires&&expires<day)throw Error('本次使用日期不在次卡有效期内');
  const remaining=Number(pass.total)-Number(pass.used||0)-count;
  if(!Number.isInteger(remaining)||remaining<0)throw Error('次卡剩余次数不足');
  const receipt={id,hobbyID,passID,name:pass.name,count,day,remaining,...(sourceKey?{sourceKey}:{})};
  const hobbies=state.hobbies.map(row=>row===hobby?{...row,passes:hobby.passes.map(card=>card===pass?{...pass,used:Number(pass.used||0)+count}:card)}:row);
  return {state:{...state,hobbies,hobbyPassUses:[...history,receipt]},receipt};
}

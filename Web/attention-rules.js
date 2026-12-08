import {financeDay} from './recurrence.js?v=20261208.12';
export const BENEFIT_SCENES={none:'普通权益',rail:'高铁贵宾厅',flight:'机场贵宾厅'};
export const normalizeLocation=value=>String(value||'').normalize('NFKC').replace(/\s+/g,'').toLowerCase();
export function normalizeBenefitRule(input,ErrorType=Error){
 const rule=input||{},scene=rule.scene||'none';if(!Object.hasOwn(BENEFIT_SCENES,scene))throw new ErrorType('请选择有效权益场景');
 const nullable=(key,max)=>{const v=rule[key];if(v===null||v===undefined||String(v).trim()==='')return null;const n=Number(v);if(!Number.isFinite(n)||n<0||n>max)throw new ErrorType('权益费用、同行人数与预约时限须为有效非负数');return n;};
 const locations=[...new Set((Array.isArray(rule.locations)?rule.locations:String(rule.locations||'').split(/[,，;；\n]/)).map(v=>String(v).trim()).filter(Boolean))].slice(0,50);
 const url=String(rule.bookingURL||'').trim();if(url){let parsed;try{parsed=new URL(url);}catch{throw new ErrorType('请填写有效预约链接');}if(!['https:','http:'].includes(parsed.protocol)||parsed.username||parsed.password)throw new ErrorType('预约链接仅支持不含账号密码的 http(s) 地址');}
 return {scene,locations,usageCost:nullable('usageCost',1e9),maxTravelers:nullable('maxTravelers',20),bookingHours:nullable('bookingHours',720),bookingURL:url.slice(0,1000),verified:rule.verified===true||rule.verified==='true',notes:String(rule.notes||'').trim().slice(0,1000)};
}
export function normalizeTripContext(input,ErrorType=Error){
 const mode=input.travelMode||'unknown';if(!['unknown','rail','flight','other'].includes(mode))throw new ErrorType('请选择有效交通方式');
 const travelers=input.travelers===undefined||input.travelers===''?1:Number(input.travelers);if(!Number.isInteger(travelers)||travelers<1||travelers>20)throw new ErrorType('出行人数须为 1 至 20 人');
 const time=String(input.departureTime||'');if(time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw new ErrorType('请填写有效出发时间');
 return {travelMode:mode,departureLocation:String(input.departureLocation||'').trim().slice(0,120),departureTime:time,travelers,travelConditionsConfirmed:input.travelConditionsConfirmed===true||input.travelConditionsConfirmed==='true'};
}

export function travelBenefitFit(state,trip,benefit,quantity,reference=new Date()){
 const today=financeDay(reference),rule=benefit.travelRule,linked=state.accounts.find(a=>a.id===benefit.linkedAccountID);
 if(!rule||rule.scene==='none'||!trip.startDate||trip.startDate<today||['cancelled','completed','archived'].includes(trip.status)||['closed','cancelled','disabled'].includes(linked?.status)||quantity<=0)return null;
 if(linked?.expiresAt&&financeDay(linked.expiresAt).slice(0,7)<trip.startDate.slice(0,7))return null;
 if(trip.travelMode&&trip.travelMode!=='unknown'&&rule.scene!==trip.travelMode)return null;
 if(benefit.expiresAt&&financeDay(benefit.expiresAt)<trip.startDate)return null;
 const missing=[];if(benefit.linkedAccountID&&!linked)missing.push('关联账户资料');
 if(!rule.verified)missing.push('权益条件尚未核对');
 if(rule.notes&&!trip.travelConditionsConfirmed)missing.push('本次行程的额外适用条件');
 if(!trip.travelMode||trip.travelMode==='unknown')missing.push('交通方式');
 if(!trip.departureLocation)missing.push('出发站点');
 if(!rule.locations?.length)missing.push('适用站点');else if(trip.departureLocation&&!rule.locations.some(v=>normalizeLocation(v)===normalizeLocation(trip.departureLocation)))return null;
 if(rule.usageCost===null||rule.usageCost===undefined)missing.push('使用费用');
 if(rule.maxTravelers===null||rule.maxTravelers===undefined)missing.push('同行人数条件');else if((trip.travelers||1)>rule.maxTravelers)return null;
 if((trip.travelers||1)>quantity)return null;
 if(rule.bookingHours===null||rule.bookingHours===undefined)missing.push('预约时限');
 let deadline=null;if(rule.bookingHours>0){if(!trip.departureTime)missing.push('出发时刻');else deadline=new Date(new Date(trip.startDate+'T'+trip.departureTime+':00+08:00').getTime()-rule.bookingHours*3600000).toISOString();}
 if(deadline&&deadline<=new Date(reference).toISOString())return null;
 if(benefit.resetCycle&&benefit.resetCycle!=='不重置'&&trip.startDate.slice(0,7)!==today.slice(0,7))missing.push('出行所属周期的实际余次');
 return {id:trip.id+':'+benefit.id,tripID:trip.id,benefitID:benefit.id,tripTitle:trip.title,title:benefit.name,location:trip.departureLocation||'',date:trip.startDate,quantity,needed:trip.travelers||1,missing,eligible:missing.length===0,selected:(trip.benefitPlans||[]).some(p=>p.benefitID===benefit.id),deadline,bookingURL:rule.bookingURL||'',usageCost:rule.usageCost,ruleNotes:rule.notes||'',cardName:linked?.name||'生活权益'};
}

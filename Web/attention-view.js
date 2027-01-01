import {attentionPeriod,attentionEvents,attentionHorizon,normalizeAttentionPolicy,validAttentionDay} from './attention-model.js?v=20270101.12';
import {quietAdjustedTime} from './reminder-options.js?v=20270101.12';
import {financeDay,addFinanceDays} from './recurrence.js?v=20270101.12';
import {formatMoney} from './model.js?v=20270101.12';

export const ATTENTION_FILTERS=[['all','全部事项'],['money','财务事项'],['benefits','权益与出行'],['info','资料提醒']];
const financial=new Set(['repayment','loanRepayment','payday','statement','membership','phoneBill','recurringIncome','recurringExpense','insurance','annualFee']);
export const attentionCategory=event=>financial.has(event.eventType)?'money':['benefit','travel'].includes(event.eventType)?'benefits':'info';
const known=e=>typeof e.amount==='number'&&Number.isFinite(e.amount);
export const attentionTime=value=>{
 if(value===null||value===undefined||value==='')return '时间待核对';
 const d=new Date(value);return Number.isFinite(d.getTime())?new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(d):'时间待核对';
};
export function attentionRangeLabel(range,reference=new Date()){
 const today=financeDay(reference),same=attentionPeriod(range.period,today).key===range.key;
 const showYear=range.start.slice(0,4)!==range.end.slice(0,4)||range.start.slice(0,4)!==today.slice(0,4);
 const dayLabel=v=>`${showYear?v.slice(0,4)+'年':''}${Number(v.slice(5,7))}月${Number(v.slice(8,10))}日`;
 return {current:same,past:range.end<today,title:same?(range.period==='week'?'本周':'本月'):range.period==='month'?`${range.start.slice(0,4)}年${Number(range.start.slice(5,7))}月`:'周待办',dates:`${dayLabel(range.start)} — ${dayLabel(range.end)}`};
}
export function attentionEventView(event,reference=new Date()){
 const today=financeDay(reference),delta=Math.round((Date.parse(event.day+'T12:00:00Z')-Date.parse(today+'T12:00:00Z'))/86400000),category=attentionCategory(event);
 const confirmedDebt=event.eventType==='repayment'&&known(event)&&event.amount>0&&event.certainty==='confirmed';
 const urgent=delta<0||delta<=3&&(event.direction==='out'&&known(event)&&event.amount>0&&event.certainty!=='estimated'||event.eventType==='travel');
 const tone=confirmedDebt&&delta<0?'danger':urgent&&delta>=0?'attention':'neutral';
 const timing=delta<0?(confirmedDebt?'账单已逾期':event.certainty==='unknown'?'日期已过，金额待核对':'计划日已过'):delta===0?'今天':delta===1?'明天':delta<=3?`${delta}天后`:'待安排';
 const actions={repayment:'核对还款',loanRepayment:'登记本期还款',payday:'核对工资到账',statement:'查看账单',phoneBill:'核对缴费',membership:'管理续费',hobbyCard:'查看卡券',recurringIncome:'登记本期收入',recurringExpense:'登记本期支出',benefit:'查看权益',insurance:'核对保费',policyExpiry:'核对保障',document:'查看证件',warranty:'核对保修',medication:'查看药品',annualFee:'核对年费',travel:'查看行程'};
 const icons={repayment:'card',loanRepayment:'wallet',payday:'incoming',statement:'card',phoneBill:'phone',membership:'repeat',hobbyCard:'ticket',recurringIncome:'incoming',recurringExpense:'outgoing',benefit:'ticket',insurance:'shield',policyExpiry:'shield',document:'book',warranty:'shield',medication:'pill',annualFee:'card',travel:'travel'};
 let value='',valueLabel='',note=event.note||'';
 if(known(event)){
   value=formatMoney(event.amount);
   valueLabel=event.certainty==='confirmed'?'已知金额':event.direction==='in'?'预计收入':event.certainty==='estimated'?'估算金额':'计划金额';
 }
 else if(event.needsReceiptReview){value='待匹配';valueLabel='核对已有流水';}
 else if(event.remaining!==undefined){value=event.remaining+' 次';valueLabel='已录入剩余';note=String(event.note).includes('重置')?'本周期结束后重置，按实际需要使用':'权益将到期，结合真实计划按需使用';}
 else if(event.eventType==='payday'){value='预定发薪日';valueLabel='按实际流水核对';}
 else if(event.eventType==='repayment'){value='待出账';valueLabel='金额尚未确认';}
 else if(event.eventType==='annualFee'){value='待核验';valueLabel='以减免条件为准';}
 else if(event.eventType==='travel'){value='待预约';valueLabel='已加入出行清单';note=event.dueAt?'预约截止 '+attentionTime(event.dueAt)+'，尚未确认预约':'出行当天核对权益资料，尚未确认实际使用';}
 else if(event.eventType==='hobbyCard'){value='有效期截止';valueLabel='';}
 else if(event.eventType==='policyExpiry'){value='保障到期';valueLabel='核对续保安排';}
 else if(event.eventType==='phoneBill'){value='待核对';valueLabel='通信缴费';}
 else if(event.eventType==='membership'){value='按需续费';valueLabel='当前有效期将结束';}
 else{value='日期提醒';valueLabel='查看资料安排';}
 return {event,category,delta,urgent,tone,timing,value,valueLabel,note,action:event.schedulePlanID?'核对重复安排':event.needsReceiptReview?'核对已有流水':event.eventType==='insurance'?'核对保费':event.eventType==='phoneBill'?'核对缴费':event.renewalDay?'核对扣费':actions[event.eventType]||'查看详情',icon:icons[event.eventType]||'calendar'};
}
export function attentionBoardView(snapshot,filter='all',reference=new Date(),focusedDay=''){
 const range=attentionRangeLabel(snapshot.range,reference);
 const rows=snapshot.events.map(event=>attentionEventView(event,reference));
 const scoped=focusedDay?rows.filter(row=>row.event.day===focusedDay):rows;
 const counts=Object.fromEntries(ATTENTION_FILTERS.map(([id])=>[id,id==='all'?scoped.length:scoped.filter(row=>row.category===id).length]));
 const visible=filter==='all'?scoped:scoped.filter(row=>row.category===filter);
 const definitions=range.past
  ? [['past','档案安排',()=>true]]
  : [['overdue','日期已过',row=>row.delta<0],['today','今天',row=>row.delta===0],
     ['soon','未来三天',row=>row.delta>0&&row.delta<=3],['later','之后安排',row=>row.delta>3]];
 const groups=definitions.map(([id,title,matches])=>({
   id,title,rows:visible.filter(matches).sort((a,b)=>id==='overdue'
     ? Number(b.tone==='danger')-Number(a.tone==='danger')||b.event.day.localeCompare(a.event.day)
     : a.event.day.localeCompare(b.event.day)||Number(b.urgent)-Number(a.urgent)),
 })).filter(group=>group.rows.length);
 const out=rows.filter(row=>row.event.direction==='out');
 const confirmed=out.filter(row=>known(row.event)&&row.event.certainty==='confirmed');
 const planned=out.filter(row=>known(row.event)&&row.event.certainty!=='confirmed');
 const unknownCount=out.filter(row=>!known(row.event)).length;
 const total=list=>list.reduce((amount,row)=>amount+row.event.amount,0);
 return {range,rows,groups,counts,visibleCount:visible.length,
   todayCount:rows.filter(row=>row.delta===0).length,overdueCount:range.past?0:rows.filter(row=>row.delta<0).length,
   unknownCount,moneyValue:!confirmed.length&&unknownCount&&!planned.length?'待确认':formatMoney(total(confirmed)),
   confirmedCount:confirmed.length,plannedCount:planned.length,plannedValue:planned.length?formatMoney(total(planned)):'',
 };
}
export function safeAttentionPolicy(value,reference=new Date()){
 try{return {policy:normalizeAttentionPolicy(value||{},reference),invalid:false};}
 catch{return {policy:normalizeAttentionPolicy({},reference),invalid:true};}
}
export function attentionSchedule(state,policy,reference=new Date()){
 const today=financeDay(reference),now=new Date(reference).toISOString(),settings=state.notificationSettings,time=quietAdjustedTime(policy.time,settings),at=day=>new Date(day+'T'+time+':00+08:00').toISOString(),rows=[];
 const nextDate=(kind)=>{const threshold=policy.enabledAt>now?policy.enabledAt:now;let start=attentionPeriod(kind,financeDay(threshold)).start;if(at(start)<threshold){if(kind==='week')start=addFinanceDays(start,7);else{const [y,m]=start.split('-').map(Number);start=new Date(Date.UTC(y,m,1)).toISOString().slice(0,10);}}return start;};
 rows.push({kind:'month',label:'月初简报',active:policy.enabled&&policy.monthly,text:!policy.enabled?'未启用':!policy.monthly?'已关闭':attentionTime(at(nextDate('month'))),rule:'每月1日'});
 rows.push({kind:'week',label:'周初简报',active:policy.enabled&&policy.weekly,text:!policy.enabled?'未启用':!policy.weekly?'已关闭':attentionTime(at(nextDate('week'))),rule:'每周一'});
 let next=null;
 if(policy.enabled&&policy.event){
  const events=attentionEvents(state,{from:today,to:addFinanceDays(today,Math.max(62,attentionHorizon(state))),reference});
  for(const event of events.filter(e=>e.eventType!=='payday'&&policy.categories.includes(e.eventType)))for(const day of [...(event.remindBefore>policy.leadDays?[addFinanceDays(event.day,-event.remindBefore)]:[]),addFinanceDays(event.day,-policy.leadDays),...(policy.dueDay?[event.day]:[])]){
   if(!validAttentionDay(day))continue;const scheduled=at(day);if(scheduled<now||scheduled<policy.enabledAt||event.dueAt&&scheduled>=event.dueAt)continue;
   if(!next||scheduled<next.at)next={at:scheduled,title:event.title};
  }
 }
 rows.push({kind:'event',label:'事项提醒',active:policy.enabled&&policy.event,text:!policy.enabled?'未启用':!policy.event?'已关闭':next?attentionTime(next.at):'暂无临近节点',rule:`提前${policy.leadDays}天${policy.dueDay?'及当日':''}`,next});
 if(policy.payday&&policy.categories.includes('payday')){
  const next=attentionEvents(state,{from:today,to:addFinanceDays(today,62),reference}).filter(e=>e.eventType==='payday')
    .map(e=>new Date(e.day+'T'+quietAdjustedTime(policy.payday.time,settings)+':00+08:00').toISOString()).find(at=>at>=now&&at>=policy.enabledAt);
  rows.push({kind:'payday',label:'工资到账提醒',active:policy.enabled,text:!policy.enabled?'未启用':next?attentionTime(next):'等待下一次发薪日',rule:`每月 ${policy.payday.day} 日 ${policy.payday.time}`});
 }
 if(policy.categories.includes('income'))rows.push({kind:'income',label:'入账记录',active:policy.enabled,text:policy.enabled?`${time}后检查新增收入`:'未启用',rule:'独立于到期提醒'});
 return rows;
}

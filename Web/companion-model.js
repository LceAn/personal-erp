import {attentionEvents,ATTENTION_TYPES} from './attention-model.js?v=20270101.12';
import {eventMark,MONEY_EVENTS} from './tasks.js?v=20270101.12';
import {recordedStatus,medicationSnapshot,medicationStockDays} from './life-model.js?v=20270101.12';
import {creditCardSnapshots,formatMoney,logDisplayAmount,monthlyBudgetPlan,summarizeLogs,totals} from './model.js?v=20270101.12';
import {financeDay,addFinanceDays} from './recurrence.js?v=20270101.12';
// 助手看账本的方式：每条提醒都带依据和去处，只由账本算出，不靠模型猜。没有配置 AI 时也照常工作。

const gap=(from,to)=>Math.round((Date.parse(to+'T12:00:00Z')-Date.parse(from+'T12:00:00Z'))/86400000);
const median=values=>{const s=[...values].sort((a,b)=>a-b),m=s.length>>1;return s.length%2?s[m]:(s[m-1]+s[m])/2;};
export const dayName=(day,today)=>{const d=gap(today,day);return d===0?'今天':d===1?'明天':d===2?'后天':d===-1?'昨天':d<0?`${-d} 天前`:d<7?`周${'日一二三四五六'[new Date(day+'T12:00:00Z').getUTCDay()]}`:`${Number(day.slice(5,7))} 月 ${Number(day.slice(8))} 日`;};
// 事项在哪个页面处理。
export const EVENT_ROUTES={commitments:{view:'assets',tab:'commitments'},'cards-billing':{view:'cards-billing'},'cards-manage':{view:'cards-manage'},'income-monthly':{view:'income-monthly'},
  phones:{view:'phones'},memberships:{view:'digital',tab:'subscriptions'},benefits:{view:'assets',tab:'benefits'},possessions:{view:'assets',tab:'possessions'},insurance:{view:'insurance'},policyExpiry:{view:'insurance'},documents:{view:'documents'},
  medications:{view:'medications'},travel:{view:'travel'},hobbies:{view:'hobbies'},tasks:{view:'notifications'},logs:{view:'logs'}};

const expenses=(state,from,to)=>(state.logs||[]).flatMap(row=>{
  const day=financeDay(row.occurredAt),value=logDisplayAmount(state,row);
  return day>=from&&day<=to&&value<0&&!['transfer','creditRepayment','balanceAdjustment'].includes(row.kind)?[{row,day,value:-value,category:row.transactionCategory||row.category||''}]:[];
});

const PHRASES={repayment:t=>`还${t}账单`,loanRepayment:t=>`还${t}`,phoneBill:t=>t+'缴费',membership:t=>`${t}续费`,insurance:t=>`${t}缴费`,policyExpiry:t=>`${t}保障到期`,document:t=>`${t}要到期`,warranty:t=>`${t}过保`,medication:t=>`${t}要过期`,
  benefit:t=>`用掉${t}`,recurringExpense:t=>`付${t}`,recurringIncome:t=>`收${t}`,annualFee:t=>`核对${t}年费`,hobbyCard:t=>`${t}要到期`};
export const eventPhrase=event=>event.schedulePlanID?`核对${event.title}的月度安排`:event.needsReceiptReview?`核对${event.title}流水`:/到期$/.test(event.title)?event.title:PHRASES[event.eventType]?.(event.title)||event.title;
function todoSignals(state,today,reference){
  const events=attentionEvents(state,{from:today,to:addFinanceDays(today,7),reference,includeOverdue:true}).filter(e=>!eventMark(state,e,today)&&e.eventType!=='statement');
  // 同一项连着错过几期，只提最近那期。
  const latest=new Map(events.filter(e=>e.day<today).map(e=>[e.eventType+e.sourceID,e.id]));
  return events.filter(e=>e.day>=today||latest.get(e.eventType+e.sourceID)===e.id).map(event=>{
    const left=gap(today,event.day),debt=event.eventType==='repayment'&&event.certainty==='confirmed'&&event.amount>0;
    const level=left<0?(debt?4:2):left===0?3:left<=2?2:1;
    return {key:'event:'+event.id,kind:'todo',level:level+(event.important?1:0),title:eventPhrase(event),label:ATTENTION_TYPES[event.eventType],day:event.day,when:dayName(event.day,today),overdue:left<0,
      amount:Number.isFinite(event.amount)?event.amount:null,why:event.schedulePlanID||event.needsReceiptReview?event.note:left<0?(debt?'账单已过还款日':'日期已过，还没有处理记录'):event.note||'',event:{id:event.id,type:event.eventType,sourceID:event.sourceID,money:MONEY_EVENTS.has(event.eventType)},route:EVENT_ROUTES[event.target]||{view:'notifications'}};
  }).sort((a,b)=>b.level-a.level||a.day.localeCompare(b.day));
}

function watchSignals(state,today,reference){
  const out=[],add=(key,level,title,why,route,extra={})=>out.push({key,kind:'watch',level,title,why,route,...extra});
  // 近两周要付的钱，和手头能动的钱比一比。
  const due=attentionEvents(state,{from:today,to:addFinanceDays(today,14),reference,includeOverdue:true}).filter(e=>e.direction==='out'&&e.amount>0&&MONEY_EVENTS.has(e.eventType)||e.eventType==='membership'&&e.amount>0);
  const need=due.reduce((sum,e)=>sum+e.amount,0),cash=totals(state).liquidAssets;
  if(need>0&&need>cash)add('cash:'+today.slice(0,7),4,`两周内要付 ${formatMoney(need)}，手头不够`,`可动用资金 ${formatMoney(cash)}，差 ${formatMoney(need-cash)}，共 ${due.length} 笔`,{view:'notifications'},{amount:need});
  else if(need>0&&need>cash*.6)add('cash:'+today.slice(0,7),2,`两周内要付 ${formatMoney(need)}`,`付完后可动用资金还剩约 ${formatMoney(cash-need)}`,{view:'notifications'},{amount:need});
  // 预算进度跑在时间前面。
  const month=today.slice(0,7),days=new Date(Date.UTC(Number(today.slice(0,4)),Number(today.slice(5,7)),0)).getUTCDate(),passed=Number(today.slice(8))/days;
  if((state.monthlyBudgets||[]).some(row=>row.month===month)){
    for(const item of monthlyBudgetPlan(state,month,null,{financeTime:true}).items){
      if(item.id==='savings'||!(item.amount>0))continue;
      const used=item.spent/item.amount;
      if(item.over)add('budget:'+month+':'+item.id,3,`${item.label}超了 ${formatMoney(item.overBy)}`,`本月预算 ${formatMoney(item.amount)}，已花 ${formatMoney(item.spent)}`,{view:'budget'});
      else if(used>passed+.2&&used>.5)add('budget:'+month+':'+item.id+':pace',2,`${item.label}花得比日子快`,`这个月过了 ${Math.round(passed*100)}%，预算已用 ${Math.round(used*100)}%，还剩 ${formatMoney(item.remaining)}`,{view:'budget'});
    }
  }
  // 同类里明显偏大的一笔，和可能重复记的一笔。
  const recent=expenses(state,addFinanceDays(today,-97),today),week=recent.filter(e=>e.day>=addFinanceDays(today,-6)&&e.row.kind==='expense');
  for(const item of week){
    const peers=recent.filter(e=>e!==item&&e.category===item.category&&e.day<item.day&&e.row.kind==='expense').map(e=>e.value);
    if(peers.length>=5&&item.value>=200&&item.value>median(peers)*4)add('large:'+item.row.id,2,`${item.row.title}比平时大不少`,`${dayName(item.day,today)} ${formatMoney(item.value)}，近三个月「${item.category||'未分类'}」一般 ${formatMoney(median(peers))}`,{view:'logs',from:item.day,to:item.day},{amount:item.value,logID:item.row.id});
  }
  const seen=new Map();
  for(const item of week){
    const id=[item.row.title,item.value.toFixed(2),item.day,item.row.entries?.[0]?.accountID].join('|');
    if(seen.has(id))add('twin:'+item.row.id,2,`${item.row.title}可能记了两次`,`${dayName(item.day,today)}有两笔 ${formatMoney(item.value)}，用的是同一个账户`,{view:'logs',from:item.day,to:item.day},{amount:item.value});
    seen.set(id,item);
  }
  for(const card of creditCardSnapshots(state,new Date(today+'T12:00:00'))){
    const ratio=card.creditLimit>0?card.currentDebt/card.creditLimit:0;
    if(ratio>=.7&&!['closed','cancelled'].includes(card.status))add('limit:'+card.id,ratio>=.9?3:2,`${card.name}额度用了 ${Math.round(ratio*100)}%`,`待还 ${formatMoney(card.currentDebt)}，额度 ${formatMoney(card.creditLimit)}`,{view:'cards'});
  }
  const med=medicationSnapshot(state,reference);
  for(const row of med.lowStockRows)if(!med.expiredRows.includes(row))add('stock:'+row.id,3,`${row.title} 只够 ${medicationStockDays(row)} 天`,'按每日用量推算，该补货了',{view:'medications'});
  for(const row of med.expiredRows)add('expired:'+row.id,2,`${row.title}过期了`,`有效期到 ${row.expiresAt}`,{view:'medications'});
  const offline=(state.networkDevices||[]).filter(row=>row.status==='offline');
  if(offline.length)add('offline:'+offline.map(r=>r.id).sort().join(','),1,`${offline.length} 台设备登记为离线`,offline.slice(0,3).map(r=>r.title).join('、'),{view:'network'});
  const last=(state.logs||[]).reduce((day,row)=>{const on=financeDay(row.occurredAt);return on<=today&&on>day?on:day;},'');
  if(last&&gap(last,today)>=3)add('quiet:'+last,2,`${gap(last,today)} 天没有记账了`,`最近一笔在 ${last}`,{view:'logs'});
  const loose=recent.filter(e=>e.day>=addFinanceDays(today,-29)&&(!e.category||e.category==='其他')&&e.row.kind==='expense');
  if(loose.length>=3)add('loose:'+month,1,`${loose.length} 笔支出还没分类`,`近 30 天合计 ${formatMoney(loose.reduce((n,e)=>n+e.value,0))}`,{view:'logs'});
  for(const row of (state.books||[]).filter(b=>b.status==='reading'&&b.updatedAt&&gap(financeDay(b.updatedAt),today)>=21))
    add('book:'+row.id+':'+month,1,`《${row.title}》停了 ${gap(financeDay(row.updatedAt),today)} 天`,row.totalPages?`读到 ${row.currentPage||0} / ${row.totalPages} 页`:'还在读',{view:'books'});
  for(const row of (state.visions||[]).filter(v=>v.status==='active'&&v.targetDate&&v.targetDate<today))
    add('vision:'+row.id,1,`愿景「${row.title}」过了目标日`,`目标日 ${row.targetDate}，可以改期或标记实现`,{view:'visions'});
  return out.sort((a,b)=>b.level-a.level);
}

// 做过的事：来自各处档案的真实记录，不需要额外打卡。
export function doneOn(state,day){
  const rows=[],push=(icon,title,note,route)=>rows.push({icon,title,note,route});
  const logs=(state.logs||[]).filter(row=>financeDay(row.occurredAt)===day&&row.kind!=='balanceAdjustment');
  if(logs.length){const sum=summarizeLogs(state,logs);push('card',`记了 ${logs.length} 笔账`,[sum.expense>0?'支出 '+formatMoney(sum.expense):'',sum.income>0?'收入 '+formatMoney(sum.income):''].filter(Boolean).join('，')||'内部转账',{view:'logs',from:day,to:day});}
  for(const t of state.tasks||[])if(t.repeat&&t.repeat!=='none'?(t.doneDays||[]).includes(day):t.status==='done'&&financeDay(t.doneAt)===day)push('target',t.title,'完成待办',{view:'notifications'});
  for(const b of state.books||[])if(recordedStatus(b)==='completed'&&b.finishedAt===day)push('book',`读完《${b.title}》`,b.author||'',{view:'books'});
  for(const m of state.movies||[])if(recordedStatus(m)==='watched'&&m.watchedAt===day)push('film',`看了《${m.title}》`,m.rating?`${m.rating} 星`:'',{view:'movies'});
  for(const h of state.healthRecords||[])if(h.date===day)push('health',h.title,'健康记录',{view:'health'});
  for(const v of state.visions||[])if(recordedStatus(v)==='completed'&&v.completedAt===day)push('target',v.title,'实现愿景',{view:'visions'});
  for(const t of state.trips||[]){if(!['completed','travelling'].includes(recordedStatus(t)))continue;if(t.startDate===day)push('travel',`出发：${t.title}`,t.destination||'',{view:'travel'});if(t.endDate===day&&t.endDate!==t.startDate)push('travel',`${t.title}结束`,'',{view:'travel'});}
  for(const p of state.possessions||[])if(p.purchaseDate===day&&p.purchaseStatus!=='planned')push('gift',`添置 ${p.name}`,p.purchasePrice?formatMoney(p.purchasePrice):'',{view:'assets',tab:'possessions'});
  return rows;
}

// 从账本里看出来的习惯。每条都能说出依据，次数不够就不下结论。
export function learned(state,today){
  const rows=[],from=addFinanceDays(today,-89),list=expenses(state,from,today).filter(e=>e.row.kind==='expense');
  const say=(key,text,why)=>rows.push({key,text,why});
  const paydays=(state.logs||[]).filter(l=>['income','payroll'].includes(l.kind)&&/工资|薪/.test(l.title||'')).map(l=>Number(financeDay(l.occurredAt).slice(8)));
  if(paydays.length>=2)say('payday',`工资一般在每月 ${median(paydays.slice(-6))|0} 号前后到账`,`最近 ${Math.min(6,paydays.length)} 次入账`);
  const count=(pick)=>{const map=new Map();for(const e of list){const k=pick(e);if(k)map.set(k,[...(map.get(k)||[]),e]);}return [...map].sort((a,b)=>b[1].length-a[1].length);};
  const [shop,visits]=count(e=>e.row.counterparty||e.row.title)[0]||[];
  if(visits?.length>=4)say('shop',`常在「${shop}」消费`,`近 90 天 ${visits.length} 次，每次约 ${formatMoney(median(visits.map(e=>e.value)))}`);
  const accounts=count(e=>e.row.entries?.[0]?.accountID),name=state.accounts?.find(a=>a.id===accounts[0]?.[0])?.name;
  if(name&&accounts[0][1].length>=5)say('account',`花钱最常用「${name}」`,`近 90 天 ${accounts[0][1].length} / ${list.length} 笔`);
  if(list.length>=20){
    const weekend=list.filter(e=>[0,6].includes(new Date(e.day+'T12:00:00Z').getUTCDay())).reduce((n,e)=>n+e.value,0)/26,plain=list.filter(e=>![0,6].includes(new Date(e.day+'T12:00:00Z').getUTCDay())).reduce((n,e)=>n+e.value,0)/64;
    if(weekend>plain*1.6||plain>weekend*1.6)say('weekend',weekend>plain?'周末花得比平时多':'工作日花得比周末多',`周末日均 ${formatMoney(weekend)}，工作日 ${formatMoney(plain)}`);
    const big=summarizeLogs(state,list.map(e=>e.row)).categories[0];if(big)say('category',`花得最多的是「${big.label}」`,`近 90 天 ${formatMoney(big.value)}`);
  }
  const read=(state.books||[]).filter(b=>b.status==='completed'&&b.finishedAt>=addFinanceDays(today,-365));
  if(read.length>=3)say('reading',`一年读了 ${read.length} 本书`,read.slice(-3).map(b=>`《${b.title}》`).join(''));
  const pets=(state.pets||[]).map(p=>p.title||p.name).filter(Boolean);if(pets.length)say('pets',`家里有${pets.join('、')}`,'宠物档案');
  return rows;
}

export const FEEDBACK_DAYS={later:3,mute:3650};
export function companionBrief(state,{reference=new Date(),feedback={},limit=6}={}){
  const today=financeDay(reference),visible=row=>!(feedback[row.key]?.until>today);
  const todo=todoSignals(state,today,reference).filter(visible),watch=watchSignals(state,today,reference).filter(visible);
  const urgent=todo.filter(row=>row.overdue||row.day===today),coming=attentionEvents(state,{from:addFinanceDays(today,1),to:addFinanceDays(today,30),reference}).filter(e=>!eventMark(state,e,today)&&e.eventType!=='statement');
  return {today,todo,watch,urgent:urgent.length,done:doneOn(state,today),yesterday:doneOn(state,addFinanceDays(today,-1)),
    coming:coming.slice(0,limit*3).map(e=>({id:e.id,title:eventPhrase(e),label:ATTENTION_TYPES[e.eventType],day:e.day,when:dayName(e.day,today),amount:Number.isFinite(e.amount)?e.amount:null,route:EVENT_ROUTES[e.target]||{view:'notifications'}})),
    learned:learned(state,today),headline:headline(todo,watch,today)};
}
export function headline(todo,watch,today){
  const now=todo.filter(row=>row.overdue||row.day===today),serious=watch.filter(row=>row.level>=3);
  if(!now.length&&!serious.length)return todo.length?`今天没有必须做的事，最近的是${todo[0].when}的「${todo[0].title}」。`:'今天没有要办的事，也没发现需要留意的。';
  const parts=[];
  if(now.length)parts.push(now.length===1?`今天先办「${now[0].title}」`:`今天有 ${now.length} 件事要办，先从「${now[0].title}」开始`);
  if(serious.length)parts.push(`另外要留意：${serious[0].title}`);
  return parts.join('。')+'。';
}
export function briefMessage(brief,{name='助手',evening=false}={}){
  const lines=evening?[...brief.done.slice(0,6).map(r=>`· ${r.title}${r.note?'，'+r.note:''}`)]:[...brief.todo.filter(r=>r.overdue||r.day===brief.today).slice(0,6).map(r=>`· ${r.overdue?'已过期 ':''}${r.title}`),...brief.watch.filter(r=>r.level>=2).slice(0,3).map(r=>`· 留意：${r.title}`)];
  const next=evening?brief.coming.filter(r=>r.when==='明天').slice(0,4).map(r=>`· 明天 ${r.title}`):[];
  const title=evening?`${name}的晚间回顾`:`${name}的晨报`,head=evening?(brief.done.length?`今天做了 ${brief.done.length} 件事`:'今天还没有记录'):brief.headline;
  const body=[head,...lines,...next].join('\n');
  return {title,body,text:title+'\n'+body,markdown:`### ${title}\n\n${[head,...lines,...next].join('\n\n')}`};
}

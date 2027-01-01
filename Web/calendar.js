import {sortTickets,ticketTime,TICKET_MODES} from './tickets.js?v=20270101.12';
import {attentionEvents,ATTENTION_TYPES} from './attention-model.js?v=20270101.12';
import {financeDay} from './recurrence.js?v=20270101.12';
import { ledgerWindow, currentBalanceAt, possessionValuation, rateFor, summarizeLogs, formatCompact, logDisplayAmount, roundMoney } from './model.js?v=20270101.12';
import { DONATION_CAUSES, HEALTH_TYPES, insuranceCoverageMatrix, policyPhase, hasPremiumDue } from './life-model.js?v=20270101.12';

const dateFormatter = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'});
export function calendarDate(value = new Date()) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return validCalendarDay(value) ? String(value) : '';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  const parts = Object.fromEntries(dateFormatter.formatToParts(date).map(p=>[p.type,p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
export function validCalendarDay(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value && value >= '1900-01-01' && value <= '9999-12-31';
}
const monthIndex = month => Number(month.slice(0,4))*12+Number(month.slice(5,7))-1;
const monthOfIndex = n => `${String(Math.floor(n/12)).padStart(4,'0')}-${String(n%12+1).padStart(2,'0')}`;
const lastDay = month => new Date(`${month}-01T12:00:00Z`).getUTCMonth() === 11 ? 31 : new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7)),0)).getUTCDate();
const occurrence = (month, day) => `${month}-${String(Math.min(lastDay(month),Math.max(1,Number(day)||1))).padStart(2,'0')}`;
export function shiftCalendarDay(day, delta) {
  const date = new Date(`${day}T12:00:00Z`); date.setUTCDate(date.getUTCDate()+delta);
  const result=date.toISOString().slice(0,10); return validCalendarDay(result)?result:day;
}
export function shiftCalendarMonth(month, delta) {
  const result=monthOfIndex(monthIndex(month)+delta);
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(result)&&result>='1900-01'&&result<='9999-12'?result:month;
}
export function calendarSelection(month, day, reference = new Date()) {
  const today=calendarDate(reference);
  const validMonth=/^\d{4}-(0[1-9]|1[0-2])$/.test(month||'')&&month>='1900-01'&&month<='9999-12';
  const selectedMonth=validMonth?month:today.slice(0,7);
  return {month:selectedMonth,day:validCalendarDay(day)&&day.startsWith(selectedMonth)?day:today.startsWith(selectedMonth)?today:`${selectedMonth}-01`};
}
export function calendarCells(month, weekStart = 1) {
  const offset=(new Date(`${month}-01T12:00:00Z`).getUTCDay()+7-weekStart)%7;
  const length=Math.ceil((offset+lastDay(month))/7)*7;
  return Array.from({length},(_,i)=>{
    const date=new Date(`${month}-01T12:00:00Z`);date.setUTCDate(date.getUTCDate()+i-offset);
    const key=date.toISOString().slice(0,10),day=validCalendarDay(key)?key:'';
    return {day,inMonth:day.startsWith(month)};
  });
}

export function calendarDayLedger(state, logs) {
  const summary = summarizeLogs(state, logs);
  const accounts = new Map(state.accounts.map(account => [account.id, account]));
  const records = logs.map(log => {
    const amount = logDisplayAmount(state, log);
    if (log.kind === "purchaseRefund") return {log, amount, type: "refund"};
    if (amount !== null) return {log, amount, type: amount > 0 ? 'income' : 'expense'};

    const movements = log.entries.map(entry =>
      Number(entry.monetaryDelta || 0) * rateFor(state, accounts.get(entry.accountID)?.currency)
    );
    if (log.kind === 'transfer' || log.kind === 'creditRepayment') {
      const outgoing = movements.filter(value => value < 0);
      // A transfer has two legs. Display the debit once rather than their net (zero).
      const moved = outgoing.length
        ? Math.abs(outgoing.reduce((total, value) => total + value, 0))
        : Math.max(0, ...movements);
      const repayment = log.kind === 'creditRepayment';
      return {log, amount: roundMoney(repayment ? Math.abs(movements[0] || 0) : moved), type: repayment ? 'repayment' : 'transfer'};
    }
    if (log.kind === 'balanceAdjustment') {
      return {log, amount: roundMoney(movements.reduce((total, value) => total + value, 0)), type: 'adjustment'};
    }
    return {log, amount: null, type: 'other'};
  });
  const movements = records.filter(record => !['income', 'expense', 'refund'].includes(record.type));
  const movementTotals = {};
  for (const record of movements) {
    if (record.amount === null) continue;
    movementTotals[record.type] = roundMoney((movementTotals[record.type] || 0) + record.amount);
  }
  return {summary, records, movements, movementTotals};
}

// This is a read-only projection. Plans never generate transactions or alter balances.
export function calendarMonth(state, month, reference = new Date(), {adjacentDays=[]} = {}) {
  const today=calendarDate(reference),currentMonth=today.slice(0,7);
  month=calendarSelection(month,'',reference).month;
  const adjacent=new Set(adjacentDays);
  const days=new Map();
  const add=event=>{
    if(!event.day?.startsWith(month)&&!(event.type==='record'&&adjacent.has(event.day)))return;
    if(!days.has(event.day))days.set(event.day,[]);
    days.get(event.day).push(event);
  };
  const logs=[];
  const window=[month+'-01',month+'-'+String(lastDay(month)).padStart(2,'0'),...adjacent].filter(validCalendarDay).sort();
  for(const row of ledgerWindow(state,window[0],window.at(-1))){
    const day=calendarDate(row.occurredAt);
    const inMonth=day.startsWith(month);
    if(inMonth)logs.push(row);
    else if(!adjacent.has(day))continue;
    add({id:`log:${row.id}`,day,type:'record',log:row,title:row.title||'收支记录',future:day>today});
  }

  if(month>=currentMonth) {
    for(const card of state.accounts.filter(a=>a.kind==='creditCard'&&a.status!=='closed'))if(card.statementDay){
      const day=occurrence(month,card.statementDay);
      add({sourceID:card.id,id:`statement:${card.id}:${day}`,day,type:'info',source:'cardStatement',title:card.name,label:'账单日',amount:null,direction:'none',overdue:false,target:'cards-billing',note:'卡片设置中的账单日 · 出账后核对账单'});
    }
  }
  // 保修到期也用于提醒面板，在日历保留为不涉及金额的档案事项。
  for (const item of state.possessions || []) {
    const day=calendarDate(item.warrantyUntil || '');
    if (!day||!possessionValuation(item,reference).owned) continue;
    add({sourceID:item.id,id:`asset-warranty:${item.id}`,day,type:'info',source:'assetWarranty',title:item.name,
      label:'保修到期',target:'possessions',note:item.storageLocation||'查看实物档案'});
  }
  for(const item of state.socialSecurity||[]) {
    if(!item.paidAt)continue;
    add({sourceID:item.id,id:`social:${item.id}`,day:calendarDate(item.paidAt),type:'info',title:item.employer||'社保公积金',label:'缴费档案',target:'security',month:item.month,note:'按已填缴费日期展示 · 金额在薪税页面核对'});
  }
  for(const trip of state.trips||[]) {
    if(['cancelled','archived'].includes(trip.status))continue;
    for(const stop of trip.routeStops||[])if(stop.remind&&stop.day&&stop.visitID)
      add({sourceID:trip.id,id:'trip-visit:'+trip.id+':'+stop.visitID,day:calendarDate(stop.day),type:'info',title:[stop.time,stop.name].filter(Boolean).join(' '),label:'到访安排',target:'travel',note:trip.title});
    if(trip.startDate)add({sourceID:trip.id,id:`trip-start:${trip.id}`,day:calendarDate(trip.startDate),type:'info',title:trip.title,label:trip.startDate===trip.endDate?'当天往返':'旅程出发',target:'travel',note:trip.destination||'查看行程安排'});
    for(const ticket of sortTickets(trip.tickets))if(ticket.departAt)add({sourceID:trip.id,id:`ticket:${ticket.id}`,day:ticket.departAt.slice(0,10),type:'info',source:'ticket',title:`${ticket.from} → ${ticket.to}`,label:`${ticketTime(ticket.departAt)} ${ticket.code||TICKET_MODES[ticket.mode]}`,target:'travel',note:[ticket.arriveAt&&`${ticketTime(ticket.arriveAt)} 到达`,ticket.seat,trip.title].filter(Boolean).join('，')});
    if(trip.endDate&&trip.endDate!==trip.startDate)add({sourceID:trip.id,id:`trip-end:${trip.id}`,day:calendarDate(trip.endDate),type:'info',title:trip.title,label:'旅程返程',target:'travel',note:trip.destination||'查看行程安排'});
  }
  // ── 生活事实（info 层）：已经发生的事，只展示不产生待办 ──
  for(const row of state.movies||[]) {
    const day=calendarDate(row.watchedAt||'');
    if(day&&row.status!=='archived')add({sourceID:row.id,id:`movie:${row.id}`,day,type:'info',source:'movie',title:row.title,label:'观影',target:'movies',note:row.rating?`评分 ${Math.min(5,Number(row.rating)||0)} / 5${row.director?' · '+row.director:''}`:'观后感与评分在电影页'});
  }
  for(const row of state.books||[]) {
    if(row.status==='archived')continue;
    const started=calendarDate(row.startedAt||''),finished=calendarDate(row.finishedAt||'');
    if(started&&started!==finished)add({sourceID:row.id,id:`book-start:${row.id}`,day:started,type:'info',source:'book',title:row.title,label:'开始阅读',target:'books',note:row.author||'阅读进度在书架'});
    if(finished)add({sourceID:row.id,id:`book-finish:${row.id}`,day:finished,type:'info',source:'book',title:row.title,label:'读完',target:'books',note:row.rating?`评分 ${row.rating} / 5 · 笔记已归档`:'写下读后感'});
  }
  for(const row of state.healthRecords||[]) {
    const day=calendarDate(row.date||'');
    if(day)add({sourceID:row.id,id:`health:${row.id}`,day,type:'info',source:'healthVisit',title:row.title,label:HEALTH_TYPES[row.healthType]||'就诊',target:'health',note:row.institution||'自费与报销口径在健康页核对'});
  }
  // 宠物生日按年投影到所看月份；2/29 生日在平年自动落到当月最后一天。
  for(const row of state.pets||[]) {
    const birthday=calendarDate(row.birthday||'');
    if(!birthday||birthday.slice(5,7)!==month.slice(5))continue;
    const day=occurrence(month,birthday.slice(8));
    const age=Number(month.slice(0,4))-Number(birthday.slice(0,4));
    add({sourceID:row.id,id:`pet-birthday:${row.id}:${month}`,day,type:'info',source:'petBirthday',title:row.title,label:'生日',target:'pets',note:age>0?`满 ${age} 岁 · ${row.species||'宝贝'}的生日`:'出生当月'});
  }
  for(const row of state.donations||[]) {
    const day=calendarDate(row.date||'');
    if(day)add({sourceID:row.id,id:`donation:${row.id}`,day,type:'info',source:'donation',title:row.title,label:'公益捐赠',target:'donations',note:(DONATION_CAUSES[row.cause]||'公益')+(row.receipt?' · 有票据可抵税':'')});
  }
  for(const row of state.games||[]) {
    const day=calendarDate(row.finishedAt||'');
    if(day&&row.status==='completed'&&!row.archived)add({sourceID:row.id,id:`game-finish:${row.id}`,day,type:'info',source:'gameFinish',title:row.title,label:'通关',target:'games',note:row.hours?`累计 ${row.hours} 小时${row.rating?` · ${row.rating} / 10 分`:''}`:'游戏库记录'});
  }
  // Calendar and attention board project the same financial occurrences.
  for(const event of attentionEvents(state,{from:month+'-01',to:month+'-'+String(lastDay(month)).padStart(2,'0'),reference})){
    if(event.id.startsWith('travel-visit:')||['statement','warranty'].includes(event.eventType))continue;
    if(month<currentMonth&&!event.needsReceiptReview&&(['recurringIncome','recurringExpense'].includes(event.eventType)||event.certainty==='estimated'||event.certainty==='unknown'))continue;
    const source=({repayment:event.amount===null?'cardPlan':'card',membership:'membership',phoneBill:'phoneBill',hobbyCard:'benefit',recurringIncome:'commitment',recurringExpense:'commitment',insurance:'policy',policyExpiry:'policyExpiry',document:'document',medication:'medication',benefit:'benefit',travel:'travelBenefit',annualFee:'cardFee'})[event.eventType];
    const id=event.eventType.startsWith('recurring')?event.id.replace('recurring:','commitment:'):event.id;
    add({...event,id,occurrenceID:event.id,source,type:'plan',label:event.schedulePlanID?'核对安排':event.needsReceiptReview?'待匹配':event.termExpiry?'权益到期':event.eventType==='repayment'?'还款日':ATTENTION_TYPES[event.eventType]});
  }
  // ── 补充计划：贷款月供与愿景目标（attention 模型不覆盖的档案型待办） ──
  if(month>=currentMonth)for(const row of state.loans||[]) {
    if(!(Number(row.monthlyPayment)>0)||!row.startDate)continue;
    if(!state.accounts.some(account=>account.id===row.accountID&&account.kind==='liability')||!(currentBalanceAt(state,row.accountID,reference)>0))continue;
    if((state.commitments||[]).some(c=>c.isActive!==false&&(
      c.liabilityAccountID===row.accountID||(!c.liabilityAccountID&&c.name===row.title)
    )))continue;
    const start=calendarDate(row.startDate);
    if(!start||month<start.slice(0,7))continue;
    const day=occurrence(month,start.slice(8));
    add({sourceID:row.id,id:`loan:${row.id}:${day}`,day,type:'plan',source:'loan',title:row.title,label:'月供还款',amount:Number(row.monthlyPayment),direction:'out',overdue:day<today,target:'loans',note:'按贷款档案推算 · 以银行实际扣款为准，扣款后在账本记账'});
  }
  for(const row of state.visions||[]) {
    if(row.status!=='active')continue;
    const day=calendarDate(row.targetDate||'');
    if(!day)continue;
    add({sourceID:row.id,id:`vision:${row.id}`,day,type:'plan',source:'vision',title:row.title,label:'愿景目标',amount:Number(row.targetAmount)||null,direction:null,overdue:day<today,target:'visions',note:day<today?'目标日已过 · 更新进度或顺延':'目标日临近 · 在愿景页更新进度'});
  }
  for(const events of days.values())events.sort((a,b)=>({plan:0,info:1,record:2}[a.type]-{plan:0,info:1,record:2}[b.type])||a.id.localeCompare(b.id));
  return {month,today,days,logs,summary:summarizeLogs(state,logs),plans:[...days.values()].flat().filter(e=>e.type==='plan')};
}

// ── 生活全景（总览首页的动态条） ─────────────────────────────
// 与日历同一套投影口径：只读汇总各生活板块的"现在进行时"，
// 临近事项（生日/旅程/目标/续保）优先排在前面。
export function lifePanoramaTiles(state, reference = new Date()) {
  const today = calendarDate(reference), year = today.slice(0, 4);
  const daysUntil = day => Math.round((new Date(day + 'T12:00:00Z') - new Date(today + 'T12:00:00Z')) / 86400000);
  const tiles = [];
  const push = tile => tiles.push(tile);

  const reading = (state.books || []).filter(b => b.status === 'reading');
  if (reading.length) {
    const latest = reading.reduce((a, b) => String(b.updatedAt || '') >= String(a.updatedAt || '') ? b : a, reading[0]);
    const pct = latest.totalPages ? Math.min(100, Math.round((latest.currentPage || 0) / latest.totalPages * 100)) : null;
    push({ id: 'book', icon: 'book', view: 'books', label: '阅读', primary: `${reading.length} 本在读`, note: `《${latest.title}》${pct === null ? '' : ` ${pct}%`}`.trim() });
  }
  const movies = (state.movies || []).filter(m => m.status === 'watched' && String(m.watchedAt || '').startsWith(year)).sort((a, b) => String(b.watchedAt).localeCompare(String(a.watchedAt)));
  if (movies.length) push({ id: 'movie', icon: 'film', view: 'movies', label: '观影', primary: `今年 ${movies.length} 部`, note: `最近《${movies[0].title}》` });

  const trips = (state.trips || []).filter(t => !['cancelled', 'archived', 'completed'].includes(t.status) && t.startDate);
  const onTrip = trips.find(t => t.startDate <= today && (!t.endDate || t.endDate >= today));
  if (onTrip) push({ id: 'trip', icon: 'travel', view: 'travel', label: '旅行', primary: '旅途中', note: `${onTrip.title} · ${onTrip.destination || '行程进行中'}`, urgent: 0 });
  else {
    const next = trips.filter(t => t.startDate > today).sort((a, b) => a.startDate.localeCompare(b.startDate))[0];
    if (next) push({ id: 'trip', icon: 'travel', view: 'travel', label: '旅行', primary: `${daysUntil(next.startDate)} 天后出发`, note: `${next.title} · ${next.destination || '目的地待定'}`, urgent: daysUntil(next.startDate) });
  }

  const pets = state.pets || [];
  for (const pet of pets) {
    const birthday = calendarDate(pet.birthday || '');
    if (!birthday) continue;
    const thisYear = `${today.slice(0, 4)}-${birthday.slice(5)}`;
    const day = daysUntil(thisYear) < 0 ? `${Number(today.slice(0, 4)) + 1}-${birthday.slice(5)}` : thisYear;
    const gap = daysUntil(day);
    const age = Number(day.slice(0, 4)) - Number(birthday.slice(0, 4));
    if (gap <= 60) { push({ id: `pet-${pet.id}`, icon: 'heart', view: 'pets', label: '宠物', primary: gap === 0 ? '今天生日' : `${gap} 天后生日`, note: `${pet.title} 将满 ${age} 岁`, urgent: gap }); break; }
  }
  if (pets.length && !tiles.some(t => t.id.startsWith('pet-'))) push({ id: 'pets', icon: 'heart', view: 'pets', label: '宠物', primary: `${pets.length} 位成员`, note: pets.map(p => p.title).join(' · ').slice(0, 24) });

  const visions = (state.visions || []).filter(v => v.status === 'active');
  if (visions.length) {
    const withDate = visions.filter(v => v.targetDate).sort((a, b) => a.targetDate.localeCompare(b.targetDate))[0];
    push({ id: 'vision', icon: 'target', view: 'visions', label: '愿景', primary: `${visions.length} 个进行中`, note: withDate ? `最近目标《${withDate.title}》${daysUntil(withDate.targetDate) >= 0 ? ` · ${daysUntil(withDate.targetDate)} 天` : ' · 已过期'}` : '目标日期由你决定', urgent: withDate && daysUntil(withDate.targetDate) >= 0 && daysUntil(withDate.targetDate) <= 30 ? daysUntil(withDate.targetDate) : undefined });
  }

  const healthYear = (state.healthRecords || []).filter(r => String(r.date || '').startsWith(year));
  if (healthYear.length) {
    const self = healthYear.reduce((sum, r) => sum + Number(r.costSelf || 0), 0);
    push({ id: 'health', icon: 'health', view: 'health', label: '健康', primary: `今年自费 ${formatCompact(self)}`, note: `${healthYear.length} 次就诊 / 体检记录` });
  }

  const policies = (state.insurancePolicies || []).filter(p => policyPhase(p,today) === 'active');
  if (policies.length) {
    const gaps = insuranceCoverageMatrix(state,today).reduce((sum, row) => sum + row.gaps.length, 0);
    const coverage = policies.reduce((sum, p) => sum + Number(p.coverage || 0), 0);
    const nextDue = policies.filter(p => hasPremiumDue(p,today)).sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))[0];
    push({ id: 'insurance', icon: 'shield', view: 'insurance', label: '保障', primary: `保额 ${formatCompact(coverage)}`, note: `${gaps ? `${gaps} 项缺口 · ` : ''}${nextDue ? `下次缴费 ${nextDue.nextDueDate.slice(5)}` : '暂无缴费日'}`, urgent: nextDue && daysUntil(nextDue.nextDueDate) <= 30 ? Math.max(0, daysUntil(nextDue.nextDueDate)) : undefined });
  }

  const donationsYear = (state.donations || []).filter(d => String(d.date || '').startsWith(year) && d.date <= today);
  if (donationsYear.length) push({ id: 'donation', icon: 'incoming', view: 'donations', label: '公益', primary: `今年 ${formatCompact(donationsYear.reduce((sum, d) => sum + Number(d.amount || 0), 0))}`, note: `${donationsYear.length} 笔善意` });

  const gamesYear = (state.games || []).filter(g => g.status === 'completed' && String(g.finishedAt || '').startsWith(year));
  if (gamesYear.length) push({ id: 'game', icon: 'game', view: 'games', label: '游戏', primary: `今年通关 ${gamesYear.length} 款`, note: `最近《${gamesYear.sort((a, b) => String(b.finishedAt).localeCompare(String(a.finishedAt)))[0].title}》` });

  // 临近事项（urgent 有值）优先，按天数升序；其余按固定顺序，最多 8 块。
  const ordered = [
    ...tiles.filter(t => t.urgent !== undefined).sort((a, b) => a.urgent - b.urgent),
    ...tiles.filter(t => t.urgent === undefined),
  ];
  return ordered.slice(0, 8);
}

// 跨天的行程：每一天落在行程的头、中间还是尾，用来在月历上画成连续的一段。
export function calendarTrips(state,days){
  const spans=new Map();
  const trips=(state.trips||[]).filter(trip=>trip.startDate&&!['cancelled','archived'].includes(trip.status))
    .map(trip=>({trip,start:trip.startDate,end:trip.endDate&&trip.endDate>trip.startDate?trip.endDate:trip.startDate}))
    .sort((a,b)=>a.start.localeCompare(b.start));
  for(const day of days){
    const hit=trips.find(({start,end})=>start<=day&&day<=end);
    if(hit)spans.set(day,{id:hit.trip.id,title:hit.trip.title||hit.trip.destination||'出行',first:day===hit.start,last:day===hit.end});
  }
  return spans;
}
// 当天花销占当月最高一天的深浅（0–1）。开平方后，一笔大额不会把其余日子压成同一个颜色。
export function calendarHeat(amounts){
  const top=Math.max(0,...Object.values(amounts));
  return Object.fromEntries(Object.entries(amounts).map(([day,value])=>[day,top>0&&value>0?Math.round(Math.sqrt(value/top)*100)/100:0]));
}

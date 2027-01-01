import {localText} from './locale.js?v=20270101.12';
import { recordedStatus } from './life-model.js?v=20270101.12';
import { chinaHoliday } from './china-holidays.js?v=20270101.12';
import { financeDay, addFinanceDays } from './recurrence.js?v=20270101.12';
import { attentionEvents } from './attention-model.js?v=20270101.12';
import { doneOn, eventPhrase } from './companion-model.js?v=20270101.12';
import { objectImg } from './objects.js?v=20270101.12';
import { currentBalanceAt, formatMoney, rateFor } from './model.js?v=20270101.12';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const daysBetween = (a, b) => (Date.parse(b) - Date.parse(a)) / 86400000;
const weekdayOf = (day) => (new Date(day + 'T12:00:00Z').getUTCDay() + 6) % 7;
const weekdays = ['一', '二', '三', '四', '五', '六', '日'];
const timeFormat = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Shanghai', hourCycle: 'h23', hour: '2-digit', minute: '2-digit' });
const shortDate = (day) => `${Number(day.slice(5,7))} 月 ${Number(day.slice(8,10))} 日`;
function holidayPeriod(day) {
  for (let index = 0; index <= 366; index++) {
    const candidate = addFinanceDays(day, index);
    const holiday = chinaHoliday(candidate);
    if (holiday?.kind !== 'holiday') continue;
    let start = candidate, end = candidate;
    while (chinaHoliday(addFinanceDays(start, -1)) === holiday) start = addFinanceDays(start, -1);
    while (chinaHoliday(addFinanceDays(end, 1)) === holiday) end = addFinanceDays(end, 1);
    return { start, end, name: holiday.name, inDays: index };
  }
  return null;
}

export function progressSnapshot(now = new Date()) {
  const day = financeDay(now);
  const year = Number(day.slice(0, 4)), month = Number(day.slice(5, 7));
  const weekday = weekdayOf(day);
  const clock = timeFormat.format(now);
  const [hours, minutes] = clock.split(':').map(Number);
  const elapsedMinutes = hours * 60 + minutes;
  const elapsedDay = elapsedMinutes / 1440;
  const period = (start, end) => {
    const total = daysBetween(start, end), passed = daysBetween(start, day);
    return { start, end, total, passed, afterToday: total - passed - 1, pct: (passed + elapsedDay) / total * 100 };
  };
  let weekendOffset = 0;
  while (weekendOffset <= 21) {
    const candidate = addFinanceDays(day, weekendOffset);
    if (weekdayOf(candidate) >= 5 && chinaHoliday(candidate)?.kind !== 'workday') break;
    weekendOffset++;
  }
  const monthEnd = new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
  const weekStart = addFinanceDays(day, -weekday);
  return {
    day, year, month, weekday, clock, holiday: holidayPeriod(day),
    annual: period(`${year}-01-01`, `${year + 1}-01-01`),
    monthly: period(day.slice(0, 7) + '-01', monthEnd),
    weekly: period(weekStart, addFinanceDays(weekStart, 7)),
    today: { pct: elapsedDay * 100, remainingMinutes: 1440 - elapsedMinutes },
    weekend: { day: addFinanceDays(day, weekendOffset), inDays: weekendOffset },
  };
}

function repaymentRows(state, reference) {
  const rows = [];
  const linked = new Set();
  for (const loan of state.loans || []) {
    const account = state.accounts.find((row) => row.id === loan.accountID && row.kind === 'liability');
    const original = Number(loan.principal);
    if (account) linked.add(account.id);
    const balance = account ? Math.max(0, currentBalanceAt(state, account.id, reference)) * rateFor(state, account.currency) : null;
    if (balance === 0) continue;
    const pct = balance !== null && original > 0 ? Math.max(0, Math.min(100, (original - balance) / original * 100)) : null;
    rows.push({ loan, title: loan.title, label: '贷款本金', amount: balance === null ? '待核对账户' : formatMoney(balance),
      detail: balance === null ? '关联负债账户后显示余额' : `剩余本金 · 原始本金 ${formatMoney(original)}`, pct,
      percentLabel: '本金已减少', link: '#loans?loan=' + encodeURIComponent(loan.id) });
  }
  for (const entry of state.commitments || []) {
    const total = Number(entry.totalTerms || 0);
    const used = Math.max(0, Number(entry.paidTerms || 0));
    if (entry.kind !== 'debtService' || entry.isActive === false || linked.has(entry.liabilityAccountID) || !total || used >= total) continue;
    rows.push({ plan:entry, title: entry.name, label: '周期分期', amount: `${used} / ${total} 期`,
      detail: `已登记期数 · 剩 ${total - used} 期`, pct: used / total * 100, link: '#assets?tab=commitments' });
  }
  return rows;
}


// ── 这一年的每一天：有什么记录、在不在旅途、后面排了什么 ──
const dayList = (year) => Array.from({ length: (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 366 : 365 }, (_, i) => addFinanceDays(`${year}-01-01`, i));
export function yearField(state, year, reference = new Date()) {
  const today = financeDay(reference), from = `${year}-01-01`, to = `${year}-12-31`, days = new Map(dayList(year).map((day) => [day, { day, score: 0, logs: 0, marks: [], plans: 0, trip: '' }]));
  const at = (day) => days.get(day);
  for (const log of state.logs || []) { const slot = at(financeDay(log.occurredAt)); if (slot && slot.day<=today && log.kind !== 'balanceAdjustment') slot.logs++; }
  const mark = (day, kind) => { const slot = at(day); if (slot && day <= today) slot.marks.push(kind); };
  for (const row of state.books || []) if(recordedStatus(row)==='completed') mark(row.finishedAt, 'book');
  for (const row of state.movies || []) if(recordedStatus(row)==='watched') mark(row.watchedAt, 'film');
  for (const row of state.visions || []) if(recordedStatus(row)==='completed') mark(row.completedAt, 'vision');
  for (const row of state.healthRecords || []) mark(row.date, 'health');
  for (const row of state.tasks || []) { if (row.repeat && row.repeat !== 'none') (row.doneDays || []).forEach((day) => mark(day, 'task')); else if (row.status==='done' && row.doneAt) mark(financeDay(row.doneAt), 'task'); }
  for (const trip of state.trips || []) {
    if(!trip.startDate || recordedStatus(trip)==='cancelled'||!recordedStatus(trip)) continue;
    const begin=trip.startDate<from?from:trip.startDate, end=trip.endDate||trip.startDate;
    for(let day=begin; day<=end && day<=to && at(day); day=addFinanceDays(day,1)){
      const slot=at(day);
      if(['completed','travelling'].includes(recordedStatus(trip)))slot.trip=trip.title;
      else if(day>=today&&trip.status!=='archived')slot.planTitle=trip.title;
    }
  }
  if (to >= today) for (const event of attentionEvents(state, { from: today > from ? today : from, to, reference })) { const slot = at(event.day); if (slot && event.eventType !== 'statement') slot.plans++; }
  const list = [...days.values()], past = list.filter((slot) => slot.day <= today);
  const busy = [...past.filter((slot) => slot.logs).map((slot) => slot.logs)].sort((a, b) => a - b), high = Math.max(2, busy[Math.floor(busy.length * .9)] || 2);
  for (const slot of list) slot.score = slot.logs + slot.marks.length ? Math.min(4, Math.max(1, Math.ceil((slot.logs + slot.marks.length * 1.5) / high * 4))) : 0;
  const count=type=>past.reduce((sum,slot)=>sum+slot.marks.filter(mark=>mark===type).length,0);
  return { year, today, days:list, stats:{
    recorded:past.filter(slot=>slot.logs).length,travel:past.filter(slot=>slot.trip).length,
    books:count('book'),films:count('film'),done:count('task'),visions:count('vision'),health:count('health')
  }};

}

// ── 正在走的路：按已经走过的速度推算哪天到头，数据不够就不推 ──
const monthsAhead = (day, months) => { const [y, m, d] = day.split('-').map(Number), last = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate(); return new Date(Date.UTC(y, m - 1 + months, Math.min(d, last))).toISOString().slice(0, 10); };
export function roads(state, reference = new Date()) {
  const today = financeDay(reference), rows = [];
  for (const book of (state.books || []).filter((row) => row.status === 'reading')) {
    const total = Number(book.totalPages) || 0, read = Number(book.currentPage) || 0, spent = book.startedAt ? daysBetween(book.startedAt, today) : 0;
    const pace = spent > 0 && read > 0 ? read / spent : 0, end = total && pace ? addFinanceDays(today, Math.max(0, Math.ceil((total - read) / pace))) : '';
    rows.push({ kind: 'book', icon: '@books', title: `《${book.title}》`, now: total ? `读到 ${read} / ${total} 页` : '在读', pct: total ? Math.min(100,read / total * 100) : null, end, pace: pace ? `一天约 ${pace < 10 ? pace.toFixed(1) : Math.round(pace)} 页` : '记下开始日期和页数，就能推算哪天读完', link: '#books' });
  }
  for (const row of repaymentRows(state, reference)) {
    const {loan,plan}=row;
    const left = loan?.termMonths && loan.startDate ? Math.max(0, Number(loan.termMonths) - Math.max(0, (Number(today.slice(0, 4)) - Number(loan.startDate.slice(0, 4))) * 12 + Number(today.slice(5, 7)) - Number(loan.startDate.slice(5, 7)))) : plan?.totalTerms ? plan.totalTerms - (plan.paidTerms || 0) : 0;
    rows.push({ kind: 'debt', icon: /车/.test(row.title) ? '@car' : /房|住/.test(row.title) ? 'house' : 'card', title: row.title, now: `${row.label} ${row.amount}`, detail: row.detail, pct: row.pct, percentLabel: row.percentLabel, end: left ? monthsAhead(today, left) : '', pace: left ? `还有 ${left} 期` : row.detail, link: row.link });
  }
  for (const vision of (state.visions || []).filter((row) => row.status === 'active' && row.targetDate)) {
    const start = financeDay(vision.createdAt || ''), whole = start && start < vision.targetDate ? daysBetween(start, vision.targetDate) : 0, gone = whole ? daysBetween(start, today) : 0;
    rows.push({ kind: 'vision', icon: 'target', title: vision.title, now: vision.targetAmount > 0 ? `目标 ${formatMoney(vision.targetAmount)}` : '愿景', pct: whole ? Math.min(100, Math.max(0, gone / whole * 100)) : null, timeOnly: true, end: vision.targetDate, pace: vision.targetDate < today ? '过了目标日，可以改期或标记实现' : `定在 ${shortDate(vision.targetDate)}`, late: vision.targetDate < today, link: '#visions' });
  }
  for (const hobby of (state.hobbies || []).filter((row) => row.status === 'active' && Number(row.targetSessions) > 0)) {
    const done = Number(hobby.completedSessions || 0), total = Number(hobby.targetSessions); rows.push({ kind: 'hobby', icon: '@dumbbell', title: hobby.name, now: `${done} / ${total} 次`, pct: Math.min(100, done / total * 100), end: '', pace: '', link: '#hobbies' });
  }
  return rows.sort((a, b) => Number(!a.end) - Number(!b.end) || (a.end || '').localeCompare(b.end || ''));
}

// ── 倒数：假期、出发、生日、快到期的证件 ──
export function countdowns(state, date) {
  const { day, holiday, weekend } = date, rows = [], add = (kind, icon, title, on, link, note = '') => { const left = daysBetween(day, on); if (left >= 0 && left <= 366) rows.push({ kind, icon, title, day: on, left, link, note }); };
  add('weekend', 'calendar', '周末', weekend.day, '#calendar?day=' + weekend.day);
  if (holiday) add('holiday', 'gift', holiday.name, holiday.start < day ? day : holiday.start, '#calendar?day=' + holiday.start, holiday.start === holiday.end ? '放一天' : `放 ${daysBetween(holiday.start, holiday.end) + 1} 天`);
  for (const trip of state.trips || []) if (['planned', 'booked'].includes(trip.status) && trip.startDate) add('trip', 'airplane', trip.title, trip.startDate, '#travel', trip.destination && trip.destination !== trip.title ? trip.destination : '');
  for (const pet of state.pets || []) if (/^\d{4}-\d{2}-\d{2}$/.test(pet.birthday || '')) { const next = [day.slice(0, 4), String(Number(day.slice(0, 4)) + 1)].map((y) => y + pet.birthday.slice(4)).find((d) => d >= day && d >= pet.birthday && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d); if (next) add('birthday', '@teddy', `${pet.title || pet.name}生日`, next, '#pets', `${Number(next.slice(0, 4)) - Number(pet.birthday.slice(0, 4))} 岁`); }
  for (const doc of state.documents || []) if (doc.status !== 'archived' && doc.expiresAt) add('doc', 'idcard', `${doc.title}到期`, doc.expiresAt, '#documents');
  return rows.sort((a, b) => a.left - b.left);
}

const span = (day, today) => { const left = daysBetween(today, day); return left < 0 ? `${-left} 天前` : left === 0 ? '今天' : left < 60 ? `${left} 天后` : left < 730 ? `${Math.round(left / 30.4)} 个月后` : `${(left / 365.25).toFixed(1)} 年后`; };
const fullDate = (day, year) => (Number(day.slice(0, 4)) === year ? '' : day.slice(0, 4) + ' 年 ') + shortDate(day);
export function dayCardHTML(state, field, day) {
  const slot = field.days.find((row) => row.day === day);
  if (!slot) return '';
  const did = day <= field.today ? doneOn(state, day) : [], plans = day >= field.today ? attentionEvents(state, { from: day, to: day, reference: new Date(field.today + 'T12:00:00+08:00') }).filter((event) => event.eventType !== 'statement') : [];
  const rows = [...(slot.planTitle?[{title:slot.planTitle,note:'计划行程'}]:[]), ...(slot.trip && !did.some(r=>r.icon==='travel' && r.title.includes(slot.trip)) ? [{ title: slot.trip, note: day <= field.today ? '在路上' : '行程' }] : []), ...did.map((row) => ({ title: row.title, note: row.note })), ...plans.map((event) => ({ title: eventPhrase(event), note: event.amount ? formatMoney(event.amount) : '' }))];
  return `<header><b>${shortDate(day)}</b><span>周${weekdays[weekdayOf(day)]}，${day === field.today ? '今天' : span(day, field.today)}</span><a href="#calendar?month=${day.slice(0,7)}&amp;day=${day}">查看当天</a></header>${rows.length ? `<ul>${rows.map((row) => `<li><span>${esc(row.title)}</span><small>${esc(row.note || '')}</small></li>`).join('')}</ul>` : `<p>${day <= field.today ? '这天没有留下记录。' : '还空着。'}</p>`}`;
}

// 没有记账的年份也可能有阅读、旅行或就诊记录。单次遍历，避免展开大量流水参数。
function firstYear(state,now){
  let first=now;
  const take=day=>{const year=Number(String(day||'').slice(0,4));if(year>=1000&&year<first)first=year;};
  for(const row of state.logs||[])take(financeDay(row.occurredAt));
  for(const [collection,date] of [['books','finishedAt'],['movies','watchedAt'],['visions','completedAt'],['trips','startDate'],['healthRecords','date']]){
    for(const row of state[collection]||[])take(row[date]);
  }
  for(const task of state.tasks||[]){if(task.doneAt)take(financeDay(task.doneAt));for(const day of task.doneDays||[])take(day);}
  return first;
}
export function progressHTML(state, reference = new Date(), { year: shown = 0, snapshot, month=0, weekStart=1, selected='' } = {}) {
  const date = progressSnapshot(reference), { annual, monthly, weekly, today, day, clock } = date, year = shown || date.year, field = snapshot||yearField(state, year, reference), current = year === date.year;
  const ways = roads(state, reference), counts = countdowns(state, date), { stats } = field;
  const first = firstYear(state,date.year);
  const story = [stats.recorded && `记了 <b>${stats.recorded}</b> 天账`, stats.travel && `在路上 <b>${stats.travel}</b> 天`, stats.books && `读完 <b>${stats.books}</b> 本书`, stats.films && `看了 <b>${stats.films}</b> 部片`, stats.visions && `实现 <b>${stats.visions}</b> 个愿景`, stats.health && `留下 <b>${stats.health}</b> 条健康记录`, stats.done && `办完 <b>${stats.done}</b> 件事`].filter(Boolean);
  const displayed=month?field.days.filter(slot=>Number(slot.day.slice(5,7))===month):field.days;
  const initial=displayed.find(slot=>slot.day===selected)||displayed.find(slot=>slot.day===field.today)||displayed[0];
  const weekOffset=Number(weekStart)===0?1:0;
  const labels=month
    ?Array.from({length:7},(_,i)=>`<span>${localText(weekdays,'MTWTFSS')[(i+7-weekOffset)%7]}</span>`).join('')
    :Array.from({length:12},(_,i)=>`<span style="--m:${i+1}"${current&&i+1===date.month?' aria-current="date"':''}>${i+1} 月</span>`).join('');
  const cells=displayed.map((slot,index)=>{
    const m=Number(slot.day.slice(5,7)),d=Number(slot.day.slice(8)),future=slot.day>field.today;
    const label=[`${m} 月 ${d} 日`,slot.logs&&slot.logs+' 笔账',slot.marks.length&&slot.marks.length+' 项记录',
      slot.trip,slot.planTitle&&'计划行程 '+slot.planTitle,slot.plans&&slot.plans+' 件安排'].filter(Boolean).join('，');
    const placement=month?(index?'':`grid-column:${(weekdayOf(slot.day)+weekOffset)%7+1}`):`--m:${m};--d:${d}`;
    const today=slot.day===field.today;
    const classes=['yr-day',future&&'is-future',today&&'is-today',slot.trip&&'is-trip',
      (slot.plans&&future||slot.planTitle)&&'has-plan'].filter(Boolean).join(' ');
    return `<button type="button" tabindex="${slot===initial?0:-1}" data-year-day="${slot.day}" class="${classes}"
      data-s="${slot.score}" style="${placement}" aria-label="${esc(label)}"${today?' aria-current="date"':''}>${month?d:''}</button>`;
  }).join('');
  const periodOptions=Array.from({length:13},(_,i)=>`<option value="${i}"${i===month?' selected':''}>${i?i+' 月':'全年'}</option>`).join('');
  const periodTitle=!current?year+' 年':annual.afterToday?`${year} 还剩 <b>${annual.afterToday}</b> 天`:`${year} <b>最后一天</b>`;
  const dial = (label, pct, left) => `<div class="yr-dial" style="--p:${Math.max(0, Math.min(100, pct)).toFixed(2)}"><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="18"/><circle cx="22" cy="22" r="18" pathLength="100"/></svg><div><strong>${label}</strong><small>${left}</small></div></div>`;
  return `<div class="yr">
    <section class="yr-lead" aria-labelledby="yr-title"><header><div><h2 id="yr-title">${periodTitle}</h2><p>${story.length ? story.join('，') : '这一年还没有留下记录'}</p></div>
      <div class="yr-navigation"><select data-year-period aria-label="进度显示月份">${periodOptions}</select>
        <div class="yr-years" role="group" aria-label="切换年份"><button type="button" class="icon-button" data-year-step="-1" aria-label="上一年"${year <= first ? ' disabled' : ''}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12 5-5 5 5 5"/></svg></button><span>${year}</span><button type="button" class="icon-button" data-year-step="1" aria-label="下一年"${year >= date.year + 1 ? ' disabled' : ''}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m8 5 5 5-5 5"/></svg></button></div></div></header>
      <div class="yr-field${month?' yr-month':''}" role="group" aria-label="${year} 年${month?' '+month+' 月':''}每一天">${labels}${cells}</div>
      <div class="yr-foot"><div class="yr-key" aria-hidden="true"><span>少</span><i data-s="1"></i><i data-s="2"></i><i data-s="3"></i><i data-s="4"></i><span>多</span><i class="is-trip"></i><span>在路上</span><i class="has-plan"></i><span>有安排</span></div><div class="yr-card" id="year-day-card" aria-live="polite">${dayCardHTML(state,field,initial.day)}</div></div></section>
    ${current ? `<section class="yr-dials" aria-label="当下的进度">${dial('这个月', monthly.pct, monthly.afterToday ? `还有 ${monthly.afterToday} 天` : '最后一天')}${dial('这一周', weekly.pct, weekly.afterToday ? `还有 ${weekly.afterToday} 天` : '最后一天')}${dial('今天', today.pct, `<span data-time-clock>${clock}</span>，还有 ${Math.floor(today.remainingMinutes / 60)} 小时 ${today.remainingMinutes % 60} 分`)}</section>` : ''}
    <div class="yr-cols"><section aria-labelledby="yr-roads"><h2 id="yr-roads">正在走的路</h2>${ways.length ? ways.map((row, i) => `<a class="yr-road" href="${esc(row.link)}" data-kind="${row.kind}" style="--i:${i}">${objectImg(row.icon)}<div><header><strong>${esc(row.title)}</strong>${row.end ? `<b class="${row.late ? 'is-late' : ''}">${fullDate(row.end, date.year)}</b>` : ''}</header>
        ${row.pct === null ? '' : `<div class="yr-track${row.timeOnly ? ' is-time' : ''}" role="progressbar" aria-label="${esc(row.title)}${row.percentLabel || (row.timeOnly ? '时间已过' : '进度')}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(row.pct)}"><i style="width:${row.pct.toFixed(2)}%"></i></div>`}
        <small>${esc(row.now)}${row.pace && row.pace !== row.now ? `<span>${esc(row.pace)}</span>` : ''}</small></div></a>`).join('') : '<p class="yr-none">开始读一本书、登记一笔贷款或者定一个愿景，这里就会按你的速度推算哪天到头。</p>'}</section>
      <section aria-labelledby="yr-counts"><h2 id="yr-counts">倒数</h2>${counts.length ? `<ol data-countdown-list>${counts.map((row) => `<li><a class="yr-count" href="${esc(row.link)}"><b>${row.left ? `${row.left}<small>天</small>` : '<em>今天</em>'}</b><div><strong>${esc(row.title)}</strong><small>${fullDate(row.day, date.year)} 周${weekdays[weekdayOf(row.day)]}${row.note ? '，' + esc(row.note) : ''}</small></div>${objectImg(row.icon)}</a></li>`).join('')}</ol>${counts.length>8?`<button type="button" class="secondary-button" data-countdowns-all aria-expanded="false">查看全部 ${counts.length} 项</button>`:''}` : '<p class="yr-none">近一年没有要倒数的日子。</p>'}</section></div></div>`;
}

export function createProgressUI({root,getState,calm,layout=()=>'auto',weekStart=()=>1}){
  let year=0,month,selected='',snapshot,expanded=false;
  const period=()=>root.querySelector('[data-year-period]');
  const cellFor=day=>root.querySelector(`[data-year-day="${day}"]`);
  function render({enter=false}={}){
    const reference=new Date(),state=getState(),today=financeDay(reference);
    const currentYear=Number(today.slice(0,4));
    if(year===currentYear)year=0;
    if(month==null){
      const mode=layout();
      month=mode==='month'||(mode==='auto'&&globalThis.matchMedia?.('(max-width:680px)').matches)?Number(today.slice(5,7)):0;
    }
    snapshot=yearField(state,year||currentYear,reference);
    root.innerHTML=progressHTML(state,reference,{year,snapshot,month,weekStart:weekStart(),selected});
    selected=root.querySelector('.yr-day[tabindex="0"]')?.dataset.yearDay||'';
    if(enter&&!calm())root.querySelector('.yr')?.classList.add('is-entering');
    if(expanded)updateCounts();
  }
  function updateCounts(){
    const button=root.querySelector('[data-countdowns-all]'),list=root.querySelector('[data-countdown-list]');
    if(!button||!list)return;
    list.toggleAttribute('data-expanded',expanded);
    button.setAttribute('aria-expanded',String(expanded));
    button.textContent=expanded?'收起倒数':'查看全部 '+list.childElementCount+' 项';
  }
  // 滑过日期只更新当天明细。全年记录和提醒沿用本次渲染的快照。
  function show(day){
    const cell=cellFor(day);
    if(!cell||root.querySelector('.yr-day.is-picked')===cell)return;
    root.querySelector('.yr-day.is-picked')?.classList.remove('is-picked');
    cell.classList.add('is-picked');
    root.querySelector('#year-day-card').innerHTML=dayCardHTML(getState(),snapshot,day);
  }
  function select(cell){
    const prev=root.querySelector('.yr-day[tabindex="0"]');
    if(prev)prev.tabIndex=-1;
    cell.tabIndex=0;selected=cell.dataset.yearDay;show(selected);
  }
  root.addEventListener('pointerover',event=>{
    const cell=event.target.closest('[data-year-day]');
    if(event.pointerType==='mouse'&&cell)show(cell.dataset.yearDay);
  });
  root.addEventListener('focusin',event=>{
    const cell=event.target.closest('[data-year-day]');
    if(cell)select(cell);
  });
  root.addEventListener('pointerleave',()=>{if(selected)show(selected);});
  root.addEventListener('change',event=>{
    if(!event.target.matches('[data-year-period]'))return;
    month=Number(event.target.value);
    if(!month)selected='';
    render();period()?.focus({preventScroll:true});
  });
  root.addEventListener('click',event=>{
    const expand=event.target.closest('[data-countdowns-all]');
    if(expand){expanded=!expanded;updateCounts();return;}
    const step=event.target.closest('[data-year-step]');
    if(step){
      const now=Number(financeDay().slice(0,4));
      year=(year||now)+Number(step.dataset.yearStep);
      selected='';
      render({enter:true});
      (root.querySelector(`[data-year-step="${step.dataset.yearStep}"]:not(:disabled)`)||period())?.focus({preventScroll:true});
      return;
    }
    const cell=event.target.closest('[data-year-day]');
    if(!cell)return;
    if(event.pointerType==='touch'&&!cell.dataset.seen){
      root.querySelector('[data-seen]')?.removeAttribute('data-seen');
      cell.dataset.seen='1';select(cell);return;
    }
    const day=cell.dataset.yearDay;
    location.hash='#calendar?month='+day.slice(0,7)+'&day='+day;
  });
  root.addEventListener('keydown',event=>{
    const cell=event.target.closest('[data-year-day]');
    if(!cell||!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','Home','End'].includes(event.key))return;
    event.preventDefault();
    let day=cell.dataset.yearDay;
    const step={ArrowLeft:-1,ArrowRight:1}[event.key],vertical={ArrowUp:-1,ArrowDown:1}[event.key];
    if(step)day=addFinanceDays(day,step);
    if(vertical)day=month?addFinanceDays(day,vertical*7):monthsAhead(day,vertical);
    if(event.key==='Home')day=event.ctrlKey?snapshot.days[0].day:day.slice(0,8)+'01';
    if(event.key==='End')day=event.ctrlKey?snapshot.days.at(-1).day:addFinanceDays(monthsAhead(day.slice(0,8)+'01',1),-1);
    if(month&&Number(day.slice(0,4))===snapshot.year&&Number(day.slice(5,7))!==month){
      month=Number(day.slice(5,7));selected=day;render();
    }
    cellFor(day)?.focus();
  });
  return {render,busy:()=>root.contains(document.activeElement),reset(){year=0;month=undefined;selected='';expanded=false;}};
}

import { chinaHoliday } from './china-holidays.js?v=20261220.6';
import { financeDay, addFinanceDays } from './recurrence.js?v=20261220.6';
import { ATTENTION_TYPES, attentionEvents } from './attention-model.js?v=20261220.6';
import { currentBalanceAt, formatMoney, rateFor } from './model.js?v=20261220.6';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const daysBetween = (a, b) => (Date.parse(b) - Date.parse(a)) / 86400000;
const weekdayOf = (day) => (new Date(day + 'T12:00:00Z').getUTCDay() + 6) % 7;
const weekdays = ['一', '二', '三', '四', '五', '六', '日'];
const timeFormat = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Shanghai', hourCycle: 'h23', hour: '2-digit', minute: '2-digit' });
const shortDate = (day) => `${Number(day.slice(5,7))} 月 ${Number(day.slice(8,10))} 日`;
const pctText = (value) => Math.min(99.9, value).toFixed(1);
const eventRoutes = {
  commitments: '#assets?tab=commitments', 'cards-billing': '#cards-billing', 'cards-manage': '#cards-manage',
  'income-monthly': '#income-monthly', memberships: '#digital?tab=subscriptions', benefits: '#assets?tab=benefits',
  possessions: '#assets?tab=possessions', insurance: '#insurance', documents: '#documents',
  medications: '#medications', travel: '#travel', hobbies: '#hobbies',
};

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
    rows.push({ title: loan.title, label: '贷款本金', amount: balance === null ? '待核对账户' : formatMoney(balance),
      detail: balance === null ? '关联负债账户后显示余额' : `剩余本金 · 原始本金 ${formatMoney(original)}`, pct,
      percentLabel: '本金已减少', link: '#loans?loan=' + encodeURIComponent(loan.id) });
  }
  for (const entry of state.commitments || []) {
    const total = Number(entry.totalTerms || 0);
    const used = Math.max(0, Number(entry.paidTerms || 0));
    if (entry.kind !== 'debtService' || entry.isActive === false || linked.has(entry.liabilityAccountID) || !total || used >= total) continue;
    rows.push({ title: entry.name, label: '周期分期', amount: `${used} / ${total} 期`,
      detail: `已登记期数 · 剩 ${total - used} 期`, pct: used / total * 100, link: '#assets?tab=commitments' });
  }
  return rows;
}

function bar(value, label) {
  return `<div class="time-track" role="progressbar" aria-label="${label}" aria-valuenow="${Number(value.toFixed(2))}" aria-valuemin="0" aria-valuemax="100"><i style="width:${value}%"></i></div>`;
}

function remainingDays(value) {
  return value ? `今天之后还有 ${value} 天` : '今天是最后一天';
}

export function progressHTML(state, reference = new Date()) {
  const date = progressSnapshot(reference);
  const { annual, monthly, weekly, today, day, year, month, weekday, clock, holiday, weekend } = date;
  const repayments = repaymentRows(state, reference);
  const events = attentionEvents(state, { from: day, to: addFinanceDays(day, 6), reference });
  const important = events.filter((event) => event.eventType !== 'statement');
  const amount = (event) => event.amount == null ? '' : (event.certainty === 'confirmed' ? '' : '预计 ') + formatMoney(event.amount);
  const dateLink = '#calendar?day=' + day;
  const eventHTML = (event) => {
    const fields = `<time datetime="${event.day}">${event.day === day ? '今天' : shortDate(event.day)}</time>
      <span><strong>${esc(event.title)}</strong><small>${ATTENTION_TYPES[event.eventType] || '待核对'}</small></span>
      ${amount(event) ? `<b>${amount(event)}</b>` : ''}`;
    return event.eventType === 'hobbyCard'
      ? `<button type="button" data-hobby-detail="${esc(event.sourceID)}" data-hobby-section="cards">${fields}</button>`
      : `<a href="${eventRoutes[event.target] || '#notifications'}">${fields}</a>`;
  };
  return `<div class="time-workspace">
    <section class="time-lead" aria-labelledby="time-year">
      <header><div><span class="time-kicker">${shortDate(day)} · 周${weekdays[weekday]}<span data-time-clock> · ${clock} 北京时间</span></span><h2 id="time-year">${year} 年进度</h2></div><a class="time-calendar-link" href="${dateLink}">查看日历 <span aria-hidden="true">↗</span></a></header>
      <div class="time-annual"><div><strong>${pctText(annual.pct)}<small>%</small></strong><span>全年已过去的时间</span></div>
        <div class="time-year-left"><strong>${annual.afterToday} <small>天</small></strong><span>今天之后到年底</span></div></div>
      ${bar(annual.pct,'年度进度')}
      <div class="time-months" aria-label="月份刻度">${Array.from({ length: 12 }, (_, index) => `<span${index + 1 === month ? ' aria-current="date"' : ''}>${index + 1}月</span>`).join('')}</div>
      <span class="time-year-caption">全年 ${annual.total} 天 · 今天是第 ${annual.passed + 1} 天</span>
    </section>
    <section class="time-periods" aria-label="月周日进度">
      <article class="time-period"><header><h3>本月</h3><span>${month} 月 ${monthly.passed + 1} 日</span></header><strong>${pctText(monthly.pct)}<small>%</small></strong>
        ${bar(monthly.pct,'本月进度')}<p>${remainingDays(monthly.afterToday)} · 本月 ${monthly.total} 天</p></article>
      <article class="time-period"><header><h3>本周</h3><span>${shortDate(weekly.start)} – ${shortDate(addFinanceDays(weekly.end, -1))}</span></header><strong>${pctText(weekly.pct)}<small>%</small></strong>
        <ol class="time-weekdays" aria-label="本周每天">${weekdays.map((label, index) => `<li${index === weekday ? ' aria-current="date"' : ''}${index < weekday ? ' class="is-past"' : ''}>${label}</li>`).join('')}</ol>
        <p>${remainingDays(weekly.afterToday)}</p></article>
      <article class="time-period"><header><h3>今天</h3><span>${clock}</span></header><strong>${pctText(today.pct)}<small>%</small></strong>
        ${bar(today.pct,'今天进度')}<p>距午夜 ${Math.floor(today.remainingMinutes / 60)} 小时 ${today.remainingMinutes % 60} 分</p></article>
    </section>
    <div class="time-workspace-grid">
      <section class="time-panel" aria-labelledby="time-next"><header><h2 id="time-next">接下来的日子</h2></header>
        <div class="time-dates">
          <article><small>周末</small><strong>${weekend.inDays ? `${weekend.inDays} 天后` : '周末进行中'}</strong><p>${shortDate(weekend.day)} · 周${weekdays[weekdayOf(weekend.day)]}</p></article>
          <article><small>法定假期</small><strong>${holiday ? esc(holiday.name) : '暂无安排'}</strong><p>${holiday ? `${holiday.inDays ? holiday.inDays + ' 天后' : '假期进行中'} · ${shortDate(holiday.start)}${holiday.start === holiday.end ? '' : ' – ' + shortDate(holiday.end)}` : '日历尚未收录后续假期'}</p></article>
        </div>
        <header class="time-subhead"><h3>未来 7 天</h3><a href="#notifications">待办与提醒 ↗</a></header>
        ${important.length ? `<ul class="time-events">${important.slice(0,5).map((event) => `<li>${eventHTML(event)}</li>`).join('')}</ul>` : '<p class="time-empty">这 7 天没有待办事项。</p>'}
        ${important.length > 5 ? `<p class="time-more"><a href="#notifications">查看全部 ${important.length} 项 ↗</a></p>` : ''}
      </section>
      <section class="time-panel" aria-labelledby="time-debts"><header><h2 id="time-debts">还款与分期</h2><a href="#loans">贷款档案 ↗</a></header>
        ${repayments.length ? `<div class="time-debts">${repayments.map((row) => `<article><a href="${esc(row.link)}"><span><small>${row.label}</small><strong>${esc(row.title)}</strong></span><b>${esc(row.amount)}</b></a>
          ${row.pct === null ? '' : bar(row.pct, row.label + '进度')}<p>${esc(row.detail)}${row.pct === null ? '' : ` · ${row.percentLabel ? row.percentLabel + ' ' : ''}${row.pct.toFixed(1)}%`}</p></article>`).join('')}</div>` : '<p class="time-empty">没有待还的贷款本金或在途周期分期。</p>'}
        <div class="time-debt-links"><a href="#assets?tab=commitments">周期收支 ↗</a><a href="#cards-billing?section=installments">信用卡分期 ↗</a></div>
      </section>
    </div>
  </div>`;
}

// 时间与进度：今年还剩多少、本周还有多久、下个假期什么时候、还有什么没还完。
// 全部本地计算，不查任何外部日历服务。
import { chinaHoliday } from './china-holidays.js?v=20261208.12';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = 86400000;
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

function daysInYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 366 : 365;
}

function bar(pct, tone = '') {
  const width = Math.max(0, Math.min(100, pct));
  return `<div class="pg-bar ${tone}"><i style="width:${width}%"></i></div>`;
}

/** 下一个节假日：往前找 60 天，覆盖国庆到元旦的空档。 */
function nextHoliday(today) {
  for (let i = 0; i <= 90; i += 1) {
    const d = new Date(today.getTime() + i * DAY);
    const holiday = chinaHoliday(iso(d));
    if (holiday && holiday.kind === 'holiday') {
      return { date: d, name: holiday.name, label: holiday.label, days: i };
    }
  }
  return null;
}

/** 本周剩余：到周日 24 点算作周末结束。 */
function weekState(today) {
  const day = today.getDay(); // 0 周日
  const passed = day === 0 ? 7 : day; // 周一=1 … 周日=7
  const left = 7 - passed;
  const weekday = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][day];
  return { passed, left, weekday };
}

function monthState(today) {
  const total = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const passed = today.getDate() - 1;
  return { total, passed, left: total - today.getDate() };
}

/** 还款进度：分期看期数，房贷按起始日推算，房租这类只看下次到期日。 */
function repaymentRows(state, today) {
  const rows = [];
  const money = (n) => '¥' + Number(n || 0).toLocaleString('zh-CN', { maximumFractionDigits: 0 });

  for (const loan of state.loans || []) {
    const start = new Date(String(loan.startDate || '').slice(0, 10));
    if (Number.isNaN(start.getTime())) continue;
    const termMonths = Number(loan.termMonths) || 0;
    const elapsed = Math.min(termMonths, Math.max(0, (today.getFullYear() - start.getFullYear()) * 12 + (today.getMonth() - start.getMonth()) + (today.getDate() >= start.getDate() ? 1 : 0)));
    if (!termMonths) continue;
    const pct = Math.round((elapsed / termMonths) * 100);
    const remain = Math.max(0, termMonths - elapsed);
    rows.push({
      name: loan.title || '贷款',
      note: `已还 ${elapsed} / ${termMonths} 期 · 剩 ${remain} 期`,
      detail: `月供 ${money(loan.monthlyPayment)} · 预计 ${start.getFullYear() + Math.floor((start.getMonth() + termMonths) / 12)} 年还清`,
      pct,
      tone: 'is-long',
    });
  }

  // 房贷这类既在 loans 里又在 commitments 里，会重复占两行。
  // 用"名称互相包含"或账户相同来判定是同一条，保留 loans 那条（它有起始日，能算期数）。
  const cjk = (text) => String(text || '').replace(/[^\u4e00-\u9fa5]/g, '');
  // 「住房按揭贷款·农行」与「房贷月供·农行」互不包含，所以按**共同的二字词**判定
  // （贷款 / 农行 / 按揭 …），而不是整串比较。
  const loanNames = (state.loans || []).map((loan) => cjk(loan.title));
  const loanTokens = new Set();
  for (const title of loanNames) {
    for (let i = 0; i + 2 <= title.length; i += 1) loanTokens.add(title.slice(i, i + 2));
  }
  const loanAccounts = new Set((state.loans || []).map((loan) => loan.accountID).filter(Boolean));
  const isDuplicate = (item) => {
    if (loanAccounts.has(item.cashAccountID) || loanAccounts.has(item.accountID)) return true;
    const name = cjk(item.name);
    if (!name) return false;
    let hits = 0;
    for (let i = 0; i + 2 <= name.length; i += 1) if (loanTokens.has(name.slice(i, i + 2))) hits += 1;
    return hits >= 1;
  };

  for (const item of state.commitments || []) {
    if (!item.isActive) continue;
    if (isDuplicate(item)) continue;
    const totalTerms = Number(item.totalTerms) || 0;
    const paid = Number(item.paidTerms) || 0;
    if (totalTerms > 0) {
      rows.push({
        name: item.name,
        note: `已还 ${Math.min(paid, totalTerms)} / ${totalTerms} 期`,
        detail: `每期 ${money(item.monthlyPayment || item.amount)}`,
        pct: Math.round((Math.min(paid, totalTerms) / totalTerms) * 100),
        tone: paid >= totalTerms ? 'is-done' : 'is-short',
      });
    } else if (item.dueDay) {
      const due = new Date(today.getFullYear(), today.getMonth(), Number(item.dueDay));
      if (due < today) due.setMonth(due.getMonth() + 1);
      const days = Math.ceil((due - today) / DAY);
      rows.push({
        name: item.name,
        note: days === 0 ? '今天到期' : `${days} 天后到期`,
        detail: `每月 ${item.dueDay} 日 · ${money(item.monthlyPayment || item.amount)}`,
        pct: days === 0 ? 100 : Math.max(0, Math.min(100, 100 - days * 3)),
        tone: days <= 3 ? 'is-soon' : 'is-month',
      });
    }
  }
  return rows;
}

export function progressHTML(state) {
  const now = new Date();
  const today = startOfDay(now);

  const year = today.getFullYear();
  const yearTotal = daysInYear(year);
  const yearPassed = Math.floor((today - new Date(year, 0, 1)) / DAY) + 1;
  const yearPct = Math.round((yearPassed / yearTotal) * 100);
  const yearLeft = yearTotal - yearPassed;

  const month = monthState(today);
  const monthPct = Math.round(((month.total - month.left) / month.total) * 100);
  const week = weekState(today);
  const weekPct = Math.round((week.passed / 7) * 100);
  const dayPct = Math.round(((now.getHours() * 60 + now.getMinutes()) / 1440) * 100);

  const holiday = nextHoliday(today);
  const weekendIn = (6 - (today.getDay() === 0 ? 7 : today.getDay()) + 7) % 7;

  const repayments = repaymentRows(state, today);

  return `<section class="pg-wrap">
    <div class="card pg-year">
      <header><div><p class="eyebrow">${year} 年</p><h2>今年已经走过 ${yearPct}%</h2></div>
        <span class="pg-big">${yearLeft}<small>天剩余</small></span></header>
      ${bar(yearPct, 'is-year')}
      <div class="pg-year-facts">
        <span>已过 <b>${yearPassed}</b> / ${yearTotal} 天</span>
        <span>今天是第 <b>${Math.ceil((today - new Date(year, 0, 1)) / DAY)}</b> 周</span>
        <span>年底还剩 <b>${yearLeft}</b> 天</span>
      </div>
    </div>

    <div class="pg-grid">
      <div class="card pg-card">
        <small>本月</small><b>${monthPct}%</b>
        <span>${month.total - month.left} / ${month.total} 天 · 剩 ${month.left} 天</span>
        ${bar(monthPct)}
      </div>
      <div class="card pg-card">
        <small>本周（${week.weekday}）</small><b>${weekPct}%</b>
        <span>${week.left ? `还有 ${week.left} 天到周末` : '已经是周日'}</span>
        ${bar(weekPct)}
      </div>
      <div class="card pg-card">
        <small>今天</small><b>${dayPct}%</b>
        <span>已过 ${Math.floor((now.getHours() * 60 + now.getMinutes()) / 60)} 小时</span>
        ${bar(dayPct, 'is-day')}
      </div>
      <div class="card pg-card ${weekendIn <= 2 ? 'is-near' : ''}">
        <small>下个周末</small><b>${weekendIn === 0 ? '本周' : weekendIn + ' 天'}</b>
        <span>${weekendIn === 0 ? '今天就是周六' : `周六还有 ${weekendIn} 天`}</span>
        ${bar(weekendIn === 0 ? 100 : Math.round((7 - weekendIn) / 7 * 100), 'is-weekend')}
      </div>
    </div>

    <div class="card pg-holiday">
      <header><h2>下一个节假日</h2></header>
      ${holiday
        ? `<div class="pg-holiday-body"><span class="pg-holiday-days">${holiday.days === 0 ? '今天' : holiday.days + ' 天后'}</span>
             <div><b>${esc(holiday.name)}</b><span>${esc(holiday.date.getMonth() + 1)} 月 ${esc(holiday.date.getDate())} 日 · ${esc(holiday.label || '')}</span></div></div>
             ${bar(Math.min(100, Math.round((90 - holiday.days) / 90 * 100)), 'is-holiday')}`
        : `<p class="muted">未来 90 天内没有已收录的节假日安排（可在日历里打开「中国节假日」核对）。</p>`}
    </div>

    <div class="card pg-repay">
      <header><div><h2>还款与分期</h2><p>还有多少没还完</p></div><span class="pg-count">${repayments.length} 项</span></header>
      ${repayments.length ? repayments.map((row) => `<div class="pg-repay-row ${row.tone}">
          <div class="pg-repay-head"><b>${esc(row.name)}</b><span>${esc(row.note)}</span></div>
          ${bar(row.pct)}
          <small>${esc(row.detail)}</small>
        </div>`).join('') : '<p class="muted">没有正在还的贷款或分期。</p>'}
    </div>
  </section>`;
}

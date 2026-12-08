import { financeDay } from './recurrence.js?v=20261208.12';
import { workspaceHash } from './workspace.js?v=20261208.12';

export const STATEMENT_SOURCES = Object.freeze({ wechat: '微信支付', alipay: '支付宝' });

export function statementSource(log) {
  const match = /^(wechat|alipay):/.exec(log.importKey || '');
  return match?.[1] || '';
}

export function statementDuplicates(logs, rows) {
  const seen = new Set(logs.map(log => log.importKey).filter(Boolean));
  return rows.map(row => {
    const duplicate = seen.has(row.importKey);
    seen.add(row.importKey);
    return duplicate;
  });
}

export function statementArchive(logs) {
  const archive = new Map();
  for (const log of logs) {
    const source = statementSource(log);
    if (!source) continue;
    const month = financeDay(log.occurredAt || '').slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(month) || month < '1900-01') continue;
    const year = month.slice(0, 4);
    if (!archive.has(year)) archive.set(year, { wechat: new Map(), alipay: new Map() });
    const counts = archive.get(year)[source];
    counts.set(month, (counts.get(month) || 0) + 1);
  }
  return archive;
}

export function statementMonthsHTML(year, sources) {
  return Object.entries(STATEMENT_SOURCES).map(([source, name]) => {
    const counts = sources?.[source] || new Map();
    const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
    const months = Array.from({ length: 12 }, (_, index) => {
      const month = index + 1;
      const key = year + '-' + String(month).padStart(2, '0');
      const count = counts.get(key);
      return count
        ? `<a class="statement-month has-records" href="${workspaceHash('logs', { month: key, source }).replaceAll('&', '&amp;')}" aria-label="${name} ${year} 年 ${month} 月，${count} 笔已入账"><span>${month}月</span><strong>${count} 笔</strong></a>`
        : `<span class="statement-month" aria-label="${name} ${year} 年 ${month} 月，无导入记录"><span>${month}月</span><span aria-hidden="true">—</span></span>`;
    });
    return `<section class="statement-source" data-source="${source}" aria-label="${name}">
      <header><span class="statement-platform-mark" aria-hidden="true">${name[0]}</span>
        <div><h3>${name}</h3><p>${total ? `${total} 笔 · 分布在 ${counts.size} 个月` : '本年暂无导入记录'}</p></div>
      </header>
      <div class="statement-month-grid">${months.join('')}</div>
    </section>`;
  }).join('');
}

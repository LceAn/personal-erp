// 成就视图：徽章墙是主体，点徽章才展开详情。
import { achievementReport, ACHIEVEMENT_CATEGORIES, TIERS } from './achievements.js?v=20261208.12';
import { uiIcon } from './icons.js?v=20261208.12';

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const fmt = (value) => Number(value || 0).toLocaleString('zh-CN', { maximumFractionDigits: 1 });
const STARS = { bronze: 1, silver: 2, gold: 3 };
// 每枚徽章给一个自己的图形：同一分类全用同一个图标会显得"复制粘贴"。
const ICONS = {
  'habit.first': 'sparkles', 'habit.streak7': 'calendar', 'habit.streak30': 'clock',
  'habit.thousand': 'archive', 'habit.memo': 'file',
  'cashflow.saving': 'wallet', 'cashflow.saving3': 'repeat', 'cashflow.budget': 'target',
  'cashflow.noOver': 'shield', 'cashflow.buffer3': 'home',
  'asset.positive': 'trend', 'asset.net100k': 'bank', 'asset.net500k': 'bank',
  'asset.debt50': 'shield', 'asset.spread': 'grid',
  'invest.first': 'chart', 'invest.ten': 'grid', 'invest.priced': 'pulse',
  'life.hobby1': 'heart', 'life.hobby3': 'compass', 'life.pass': 'ticket',
  'life.skill': 'sparkles', 'life.gear': 'user', 'life.possessions': 'box',
  'life.media': 'film', 'life.trip': 'travel',
  'family.insurance': 'shield', 'family.social': 'health', 'family.payroll': 'file',
  'family.vehicle': 'car',
  'data.accounts': 'card', 'data.year': 'calendar', 'data.categories': 'grid',
  'data.valuation': 'archive',
};
const iconOf = (item) => ICONS[item.id] || ACHIEVEMENT_CATEGORIES.find((row) => row.id === item.category)?.icon || 'badge';

function moneyShort(value) {
  const n = Number(value) || 0;
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 1e8) return `${sign}${(abs / 1e8).toFixed(1).replace(/\.0$/, '')} 亿`;
  if (abs >= 1e4) return `${sign}${(abs / 1e4).toFixed(1).replace(/\.0$/, '')} 万`;
  return `${sign}${Math.round(abs)} 元`;
}

function valueText(item) {
  if (item.format === 'money') return moneyShort(item.value);
  if (item.unit === '%') return `${fmt(item.value)}%`;
  return `${fmt(item.value)} ${item.unit}`.trim();
}

function targetText(item) {
  if (item.targetLabel) return item.targetLabel;
  const base = item.format === 'money' ? moneyShort(item.target) : `${fmt(item.target)}${item.unit}`;
  return item.inverse ? `≤ ${base}` : base;
}

// 徽章主体是一枚圆形勋章：底色与星数表示档位，图形取成就分类的图标。
function medalHTML(item) {
  const stars = '★'.repeat(STARS[item.tier] || 1);
  return `<span class="badge-medal ${item.unlocked ? "is-on" : "is-locked"} is-${item.tier}" aria-hidden="true">
    <span class="badge-icon">${uiIcon(iconOf(item))}</span>
    <span class="badge-stars">${stars}</span>
  </span>`;
}

function badgeHTML(item) {
  const state = item.unlocked ? '已达成' : `${item.percent}%`;
  return `<button type="button" class="badge ${item.unlocked ? "is-on" : "is-locked"} is-${item.tier}" data-achievement-open="${esc(item.id)}" aria-label="${esc(item.name)}，${TIERS[item.tier].label}牌，${state}">
    ${medalHTML(item)}
    <span class="badge-name">${esc(item.name)}</span>
    <span class="badge-state">${state}</span>
  </button>`;
}

function ring(percent, levelIndex) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const filled = Math.max(0, Math.min(1, percent / 100)) * circumference;
  return `<div class="ac-ring" role="img" aria-label="成就等级 Lv.${levelIndex}，本级进度 ${Math.round(percent)}%">
    <svg viewBox="0 0 120 120" aria-hidden="true">
      <circle class="ac-ring-track" cx="60" cy="60" r="${radius}"></circle>
      <circle class="ac-ring-fill" cx="60" cy="60" r="${radius}" stroke-dasharray="${filled.toFixed(2)} ${circumference.toFixed(2)}" transform="rotate(-90 60 60)"></circle>
    </svg>
    <span class="ac-ring-label"><small>Lv.</small><b>${levelIndex}</b></span>
  </div>`;
}

function filterHTML(report, active = 'all') {
  const rows = [{ id: 'all', label: '全部', unlocked: report.unlockedCount, total: report.total }, ...report.categories];
  const chips = rows.map((row) => `<button type="button" class="ac-chip ${row.id === active ? "is-active" : ""}" data-achievement-filter="${row.id}" aria-pressed="${row.id === active}">${esc(row.label)}<small>${row.unlocked}/${row.total}</small></button>`).join("");
  return `<div class="ac-filters" role="group" aria-label="按分类筛选成就">${chips}</div>`;
}

function groupHTML(category) {
  return `<section class="ac-group" data-ac-group="${category.id}" aria-labelledby="ac-group-${category.id}">
    <header class="ac-group-head">
      <span class="ac-group-icon">${uiIcon(category.icon)}</span>
      <div><h3 id="ac-group-${category.id}">${esc(category.label)}</h3><p>${esc(category.blurb)}</p></div>
      <b>${category.unlocked}<small> / ${category.total}</small></b>
    </header>
    <div class="ac-badges">${category.items.map(badgeHTML).join("")}</div>
  </section>`;
}

export function achievementsHTML(state, now = new Date(), options = {}) {
  const report = achievementReport(state, now);
  const { level } = report;
  const near = report.near.slice(0, 3);
  return `<section class="ac-wrap">
    <div class="card ac-hero">
      ${ring(level.progress * 100, level.index)}
      <div class="ac-hero-copy">
        <p class="eyebrow">成就系统</p>
        <h2>${esc(level.label)}</h2>
        <p class="ac-hero-note">${esc(level.note)}${level.next ? `；再攒 ${fmt(level.toNext)} 分升到「${esc(level.next.label)}」` : '；已经到顶了'}</p>
        <div class="ac-hero-stats">
          <span><b>${fmt(report.points)}</b><small> / ${fmt(report.maxPoints)} 分</small></span>
          <span><b>${report.unlockedCount}</b><small> / ${report.total} 枚</small></span>
          <span><b>${report.completion}%</b><small> 点亮</small></span>
        </div>
        ${options.showNear !== false && near.length ? `<p class="ac-hero-near">最接近：${near.map((item) => `${esc(item.name)} ${item.percent}%`).join(" · ")}</p>` : ""}
      </div>
    </div>

    ${filterHTML(report)}

    <div class="ac-groups">${report.categories.map(groupHTML).join("")}</div>

    <p class="ac-footnote">铜 ${TIERS.bronze.points} 分 · 银 ${TIERS.silver.points} 分 · 金 ${TIERS.gold.points} 分，星数代表档位。徽章全部由已有档案实时推导：不额外录入、不改动账本、也不做跨设备外发。</p>
  </section>`;
}

/** 点徽章后弹出的详情。 */
export function achievementDetailHTML(state, id, now = new Date()) {
  const report = achievementReport(state, now);
  const item = report.items.find((row) => row.id === id);
  if (!item) return `<p class="muted">没有找到这枚徽章。</p>`;
  const category = ACHIEVEMENT_CATEGORIES.find((row) => row.id === item.category);
  const tier = TIERS[item.tier];
  const status = item.unlocked ? "已达成" : item.applicable === false ? "数据还不够" : "进行中";
  return `<div class="acd-head">
      ${medalHTML(item)}
      <div class="acd-title">
        <p class="eyebrow">${esc(category?.label || "成就")}</p>
        <h3 id="achievement-dialog-title">${esc(item.name)}</h3>
        <p class="acd-sub">${tier.label}牌 · ${tier.points} 分 · ${status}${item.achievedAt ? ` · ${esc(String(item.achievedAt).slice(0, 10))}` : ""}</p>
      </div>
      <button type="button" class="acd-close" data-ac-dialog-close aria-label="关闭">✕</button>
    </div>
    <p class="acd-note">${esc(item.note)}</p>
    <div class="acd-metric">
      <div class="acd-metric-row"><span>${esc(item.label)}</span><b>${valueText(item)}${item.unlocked ? "" : ` <small>/ ${targetText(item)}</small>`}</b></div>
      <div class="ac-bar ${item.unlocked ? "is-done" : ""}" role="progressbar" aria-valuenow="${item.percent}" aria-valuemin="0" aria-valuemax="100"><i style="width:${Math.max(item.unlocked ? 100 : item.percent, 2)}%"></i></div>
      <div class="acd-metric-foot"><span>${item.percent}%</span><span>${item.unlocked ? "已点亮" : `目标 ${targetText(item)}`}</span></div>
    </div>
    ${!item.unlocked && item.guide ? `<p class="acd-guide">下一步：${esc(item.guide)}</p>` : ""}`;
}

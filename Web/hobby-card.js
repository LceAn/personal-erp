import { HOBBY_PROFILES, HOBBY_CARD_TYPES, hobbyProfileID, hobbyAccessCards, hobbyCardStatus } from './hobby-profile.js?v=20261212.1';
import { financeDay } from './recurrence.js?v=20261212.1';

const ART = {
  swim: '<circle cx="78" cy="70" r="12"/><path d="M38 102c15-11 31-12 45-4"/><path d="M90 98l27 21 35-15"/><path d="M26 140c11-9 23-9 34 0s23 9 34 0 23-9 34 0 23 9 34 0"/><path d="M26 166c11-9 23-9 34 0s23 9 34 0 23-9 34 0 23 9 34 0"/>',
  cycle: '<circle cx="57" cy="126" r="24"/><circle cx="143" cy="126" r="24"/><path d="M57 126l26-43 24 43H57l19-32h48l-17 32m36 0-19-52h16M70 83h23"/>',
  run: '<circle cx="98" cy="54" r="13"/><path d="M94 72l-8 32 26 12 6 32"/><path d="M86 104l-26 12M98 84l28 16 20-10"/><path d="M62 152l-14 28M132 148l18 30"/>',
  guitar: '<path d="M118 38l18 18-32 32"/><path d="M110 80c-18-14-38-6-40 14-2 18 10 32 28 30 18-2 28-18 22-32"/><circle cx="102" cy="112" r="10"/>',
  camera: '<rect x="46" y="78" width="108" height="74" rx="12"/><path d="M76 78l10-16h28l10 16"/><circle cx="100" cy="115" r="22"/>',
  book: '<path d="M100 64c-15-10-33-12-50-8v80c17-4 35-2 50 8 15-10 33-12 50-8V56c-17-4-35-2-50 8z"/><path d="M100 64v80"/>',
  paint: '<path d="M100 58c27 0 48 18 48 40 0 15-13 19-23 15-9-4-15 0-13 9 2 10-4 14-12 14-27 0-48-18-48-38s21-40 48-40z"/><circle cx="78" cy="92" r="5"/><circle cx="104" cy="82" r="5"/><circle cx="126" cy="98" r="5"/>',
  gym: '<path d="M62 100h76"/><rect x="36" y="80" width="20" height="40" rx="7"/><rect x="144" y="80" width="20" height="40" rx="7"/><rect x="60" y="88" width="12" height="24" rx="5"/><rect x="128" y="88" width="12" height="24" rx="5"/>',
  game: '<rect x="46" y="80" width="108" height="60" rx="18"/><path d="M74 110h16M82 102v16"/><circle cx="124" cy="106" r="4"/><circle cx="136" cy="118" r="4"/>',
  music: '<path d="M78 132V72l52-14v58"/><circle cx="66" cy="136" r="12"/><circle cx="118" cy="122" r="12"/>',
  harmonica: '<rect x="42" y="86" width="116" height="38" rx="9"/><path d="M42 99h116M42 112h116"/><path d="M58 86v38M74 86v38M90 86v38M106 86v38M122 86v38M138 86v38"/>',
  radio: '<rect x="72" y="78" width="56" height="86" rx="10"/><path d="M100 78V46M100 46l30-14"/><rect x="84" y="90" width="32" height="24" rx="4"/><circle cx="100" cy="130" r="6"/><path d="M85 148h30"/>',
  default: '<circle cx="100" cy="100" r="46"/><circle cx="100" cy="100" r="18"/><path d="M100 40v14M100 146v14M40 100h14M146 100h14"/>',
};
function artKey(item) {
  const text = `${item.name || ""} ${item.category || ""}`;
  if (/口琴|布鲁斯|十孔|HOHNER/.test(text)) return "harmonica";
  if (/无线电|手台|对讲|电台|UV-K5/.test(text)) return "radio";
  if (/游泳|潜水|水|划船/.test(text)) return "swim";
  if (/骑行|自行车/.test(text)) return "cycle";
  if (/跑|马拉松|徒步|登山/.test(text)) return "run";
  if (/吉他|钢琴|音乐|唱|鼓|尤克里里/.test(text)) return "guitar";
  if (/摄影|拍照|相机|影像/.test(text)) return "camera";
  if (/读|书|写作/.test(text)) return "book";
  if (/画|绘|手工|创作|陶/.test(text)) return "paint";
  if (/健身|力量|举重/.test(text)) return "gym";
  if (/游戏|电竞/.test(text)) return "game";
  if (/琴|乐|歌/.test(text)) return "music";
  return "default";
}
function artSVG(item) {
  return `<span class="hobby-art" aria-hidden="true"><svg viewBox="0 0 200 200" fill="none" stroke="currentColor" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round">${ART[artKey(item)] || ART.default}</svg></span>`;
}

export function hobbyCardHTML(item, summary, { esc, compact, statusLabel }) {
  const id = esc(item.id);
  const profile = HOBBY_PROFILES[hobbyProfileID(item)];
  const cards = hobbyAccessCards(item);
  const active = cards.filter((card) => ['active', 'soon'].includes(hobbyCardStatus(card).tone));
  const upcoming = cards.filter((card) => hobbyCardStatus(card).tone === 'soon').length;
  const goal = item.goal || '';
  return `<article class="hobby-studio" data-art="${artKey(item)}">
    <button class="hobby-studio-hero" type="button" data-hobby-detail="${id}" aria-label="查看${esc(item.name)}档案">
      ${artSVG(item)}
      <span class="hobby-studio-label">${esc(item.category || profile.label)}</span>
      <span class="hobby-studio-title">${esc(item.name)}</span>
      ${goal ? `<span class="hobby-studio-goal">${esc(goal)}</span>` : ''}
      <span class="hobby-studio-arrow" aria-hidden="true">↗</span>
    </button>
    <div class="hobby-studio-body">
      <div class="hobby-studio-facts"><div><small>本月开销</small><strong>${compact(summary.monthCost)}</strong></div><div><small>累计投入</small><strong>${compact(summary.totalCost)}</strong></div><div><small>活动次数</small><strong>${summary.sessionsCompleted}${summary.targetSessions ? `<small> / ${summary.targetSessions}</small>` : ''}</strong></div></div>
      <footer class="hobby-studio-foot">
        <span class="hobby-status" data-status="${esc(item.status)}">${statusLabel}</span>
        <button class="hobby-quiet" type="button" data-hobby-detail="${id}" data-hobby-section="cards">${active.length ? `${active.length} 张有效${upcoming ? ` · ${upcoming} 张将到期` : ''}` : cards.length ? '查看卡券' : '添加卡券'}</button>
        ${item.status === 'active' ? `<button class="hobby-quiet hobby-quick" type="button" data-hobby-session="${id}">＋ 记${profile.activity}</button>` : ''}
      </footer>
    </div>
  </article>`;
}

export function hobbyOverviewHTML(hobby, summary, { esc, compact, canEdit }) {
  const id = esc(hobby.id);
  const skills = hobby.skills || [];
  const budget = summary.monthlyBudget;
  return `<dl class="hobby-overview-facts">
    <div><dt>累计投入</dt><dd>${compact(summary.totalCost)}</dd></div>
    <div><dt>活动次数</dt><dd>${summary.sessionsCompleted}${summary.targetSessions ? ` / ${summary.targetSessions}` : ''}</dd></div>
    <div><dt>本月预算余量</dt><dd>${budget === null ? '未设置' : compact(summary.budgetRemaining)}</dd></div>
  </dl>
  ${hobby.goal || hobby.notes ? `<section class="hobby-inner-panel"><h3>目标与备注</h3>${hobby.goal ? `<p>${esc(hobby.goal)}${hobby.targetDate ? ` · ${esc(hobby.targetDate)}` : ''}</p>` : ''}${hobby.notes ? `<p>${esc(hobby.notes)}</p>` : ''}</section>` : ''}
  <section class="hobby-inner-panel"><div class="hobby-section-head"><h3>技能</h3>${canEdit ? `<button class="link-button" data-hobby-skills-edit="${id}">编辑技能</button>` : ''}</div>
    ${skills.length ? `<div class="hs-chips">${skills.map((row, index) => `<button class="hs-chip${Number(row.level) > 0 ? ' is-on' : ''}" type="button" data-hobby-skill="${id}:${index}" aria-pressed="${Number(row.level) > 0}" ${canEdit ? '' : 'disabled'}>${esc(row.name)}</button>`).join('')}</div>` : '<p>暂无技能登记</p>'}
  </section>
  ${canEdit ? `<div class="hobby-profile-toolbar">
      <button class="secondary-button" data-edit-record="${id}" data-record-type="hobby">编辑档案与预算</button>
      <button class="secondary-button" data-hobby-detail-equipment>添加装备</button>
      <button class="secondary-button" data-hobby-recurring="${id}">添加周期费用</button>
      <details class="row-menu"><summary>更多操作</summary><div class="row-menu-items">
        ${hobby.status === 'completed' ? `<button class="text-button" data-hobby-reopen="${id}">恢复进行中</button>` : `<button class="text-button" data-hobby-complete="${id}">标记已完成</button>`}
        <button class="text-button danger-text" data-delete-hobby="${id}">删除兴趣</button>
      </div></details>
    </div>` : ''}`;
}

export function hobbyWalletHTML(hobby, { esc, compact, canEdit }, today = financeDay()) {
  const id = esc(hobby.id);
  const order = { soon: 0, active: 1, pending: 2, closed: 3 };
  const cards = hobbyAccessCards(hobby).map((card) => ({ card, status: hobbyCardStatus(card, today) }))
    .sort((a, b) => order[a.status.tone] - order[b.status.tone] || (a.card.expiresAt || '9999').localeCompare(b.card.expiresAt || '9999'));
  return `<div class="hobby-section-head"><h3>场馆卡券 <small>${cards.length} 张</small></h3>${canEdit ? `<button class="primary-button" data-hobby-pass-add="${id}">＋ 添加卡券</button>` : ''}</div>
    ${cards.length ? `<div class="hobby-wallet">${cards.map(({ card, status }) => {
      const key = esc(card.id), count = card.kind === 'count';
      const start = financeDay(card.startsAt || card.purchasedAt || '');
      const startLabel = start || '生效日未填';
      const endLabel = card.expiresAt ? financeDay(card.expiresAt) : '未设到期日';
      return `<article class="hobby-ticket" data-tone="${status.tone}">
        <div class="hobby-ticket-heading"><span>${HOBBY_CARD_TYPES[card.kind]}</span><span>${status.label}</span></div>
        <h4>${esc(card.name)}</h4>${card.venue ? `<p>${esc(card.venue)}</p>` : ''}
        ${count ? `<strong>${status.left}<small> / ${Number(card.total || 0)} 次可用</small></strong>` : ''}
        <p class="hobby-ticket-dates">${esc(startLabel)} ～ ${esc(endLabel)}</p>
        ${card.price != null ? `<p>购卡金额 ${compact(card.price)}</p>` : ''}
        ${card.note ? `<p>${esc(card.note)}</p>` : ''}
        ${canEdit ? `<div class="hobby-ticket-actions">
          ${count && ['active', 'soon'].includes(status.tone) ? `<button class="secondary-button" data-hobby-pass-use="${key}" data-hobby-id="${id}">核销一次</button>` : ''}
          <button class="hobby-quiet" data-hobby-pass-edit="${key}" data-hobby-id="${id}">编辑</button>
        </div>` : ''}
      </article>`;
    }).join('')}</div>` : '<div class="hobby-quiet-empty">暂无卡券，可添加次卡或按有效期使用的月卡、季卡和年卡。</div>'}`;
}

export function hobbyActivitiesHTML(hobby, { esc, canEdit }) {
  const id = esc(hobby.id);
  const profile = HOBBY_PROFILES[hobbyProfileID(hobby)];
  const activities = [...(hobby.activities || [])].sort((a, b) => b.date.localeCompare(a.date));
  const oldCount = Math.max(0, Number(hobby.completedSessions || 0) - activities.length);
  return `<div class="hobby-section-head"><h3>活动记录 <small>${activities.length} 条</small></h3>${canEdit && hobby.status === 'active' ? `<button class="primary-button" data-hobby-session="${id}">＋ 记${profile.activity}</button>` : ''}</div>
    ${oldCount ? `<p class="hobby-activity-legacy">另有 ${oldCount} 次历史活动，仅登记了次数。</p>` : ''}
    ${activities.length ? `<ul class="hobby-activities">${activities.map((item) => {
      const template = HOBBY_PROFILES[item.profile] || HOBBY_PROFILES.generic;
      const details = template.fields.filter((field) => item.fields?.[field.key] !== undefined)
        .map((field) => `${esc(item.fields[field.key])}${field.unit ? ' ' + field.unit : ''}`);
      return `<li><time datetime="${esc(item.date)}">${esc(item.date)}</time><div><strong>${details.join(' · ') || template.activity}</strong>${item.note ? `<p>${esc(item.note)}</p>` : ''}</div>
        ${canEdit ? `<button class="hobby-quiet" data-hobby-session="${id}" data-hobby-activity-id="${esc(item.id)}">编辑</button>` : ''}</li>`;
    }).join('')}</ul>` : '<div class="hobby-quiet-empty">暂无活动明细</div>'}`;
}

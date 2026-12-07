// 兴趣卡片：从 app.js 里抽出来，方便单独渲染验证，也避免模板继续膨胀。
// 设计取舍：原来一张卡叠了「大数字 + 三项拆分 + 预算 + 练习 + 最近开销 + 四个操作」，
// 信息密度过高反而看不出重点。现在收敛成三层：身份 → 钱 → 进度，操作只留两个高频的。

// 简笔画背景：按兴趣名称/分类挑一张线稿，当卡片底纹用（低透明度，不抢内容）。
const ART = {
  swim: '<circle cx="78" cy="70" r="12"/><path d="M38 102c15-11 31-12 45-4"/><path d="M90 98l27 21 35-15"/><path d="M26 140c11-9 23-9 34 0s23 9 34 0 23-9 34 0 23 9 34 0"/><path d="M26 166c11-9 23-9 34 0s23 9 34 0 23-9 34 0 23 9 34 0"/>',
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
  if (/跑|马拉松|骑行|徒步|登山/.test(text)) return "run";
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

export function hobbyCardHTML(item, summary, { esc, compact, statusLabel = "进行中" }) {
  const id = esc(item.id);
  const budget = summary.monthlyBudget;
  const percent = budget > 0 ? Math.min(100, Math.round((summary.monthCost / budget) * 100)) : 0;
  const over = budget !== null && budget > 0 && summary.monthCost > budget;

/**
 * 次卡：像一张实体卡那样呈现——格子代表次数，已用打勾，剩余留白。
 * 第一版用的是进度条 + 一堆小字，读起来像报表；这里改成"格数"直达直觉。
 */
function passBlock(item, esc, compact) {
  const passes = Array.isArray(item.passes) ? item.passes : [];
  if (!passes.length) {
    return `<button class="hobby-pass-empty" data-hobby-pass-add="${esc(item.id)}">＋ 记一张次卡</button>`;
  }
  const today = new Date().toISOString().slice(0, 10);
  return passes.map((pass) => {
    const total = Number(pass.total) || 0;
    const used = Math.min(total, Number(pass.used) || 0);
    const left = Math.max(0, total - used);
    const unit = total ? Number(pass.price || 0) / total : 0;
    const expired = pass.expiresAt && pass.expiresAt < today;
    const daysLeft = pass.expiresAt ? Math.ceil((new Date(pass.expiresAt) - new Date(today)) / 86400000) : null;
    const soon = daysLeft !== null && daysLeft >= 0 && daysLeft <= 30;
    const dead = left === 0 || expired;

    // 格子上限 20，超过就按比例合并，避免格子细成一条线
    const cells = Math.min(total || 0, 20) || 0;
    const filled = total ? Math.round((used / total) * cells) : 0;
    const pips = Array.from({ length: cells }, (_, i) => `<i class="${i < filled ? 'is-used' : ''}"></i>`).join('');

    const status = left === 0 ? '已用完' : expired ? '已过期' : soon ? `还剩 ${daysLeft} 天` : '使用中';
    return `<div class="hobby-pass ${dead ? 'is-dead' : soon ? 'is-soon' : ''}">
      <div class="hp-head">
        <span class="hp-name">${esc(pass.name || '次卡')}</span>
        ${cells ? `<span class="hp-pips" aria-label="已用 ${used} / 共 ${total} 次">${pips}</span>` : ''}
        <span class="hp-count"><b>${left}</b><small>/${total}</small></span>
      </div>
      <div class="hp-foot">
        <span class="hp-state">${status}</span>
        <span class="hp-dot">·</span>
        <span>${unit ? `单次 ${compact(unit)}` : '未填价格'}</span>
        ${pass.expiresAt ? `<span class="hp-dot">·</span><span>${esc(pass.expiresAt.slice(5).replace('-', '月'))}日到期</span>` : ''}
        <span class="hp-actions">
          <button data-hobby-pass-use="${esc(pass.id)}" data-hobby-id="${esc(item.id)}" ${dead ? 'disabled' : ''}>用掉一次</button>
          <button data-hobby-pass-edit="${esc(pass.id)}" data-hobby-id="${esc(item.id)}">编辑</button>
        </span>
      </div>
    </div>`;
  }).join('');
}

/**
 * 技能点亮：泳姿、曲目、操作证书这类"学会没学会"的清单。
 * 亮=已学会，暗=还没点亮；末尾的 ＋ 可以增删条目。数据存在 hobby.skills，
 * 角色档案里同名的技能会读同一份，点哪边都不会对不上。
 */
function skillBlock(item, esc) {
  const skills = Array.isArray(item.skills) ? item.skills : [];
  if (!skills.length) return '';
  const lit = skills.filter((row) => Number(row.level) > 0).length;
  return `<div class="hobby-skills">
    <div class="hs-head"><span>技能点亮</span>${lit ? '' : '<em class="hs-hint">点一下点亮已学会的</em>'}<b>${lit}<small> / ${skills.length}</small></b></div>
    <div class="hs-chips">${skills.map((row, index) => `<button class="hs-chip ${Number(row.level) > 0 ? 'is-on' : ''}" data-hobby-skill="${esc(item.id)}:${index}" title="${Number(row.level) > 0 ? '已点亮，点击取消' : '点击点亮，表示已学会'}">${esc(row.name)}</button>`).join('')}<button class="hs-chip hs-chip-add" data-hobby-skills-edit="${esc(item.id)}" title="编辑技能清单">＋</button></div>
  </div>`;
}

  const hasPractice = summary.targetSessions > 0 || summary.sessionsCompleted > 0;
  const practicePercent = summary.progressPercent || 0;

  const budgetLine = budget === null || budget === undefined
    ? `<button class="hobby-budget-empty" data-edit-record="${id}" data-record-type="hobby">设定每月预算 <span aria-hidden="true">↗</span></button>`
    : `<div class="hobby-meter ${over ? "is-over" : ""}"><div class="hobby-meter-head"><span>本月预算</span><b>${compact(summary.monthCost)} <s>/</s> ${compact(budget)}</b></div><div class="hobby-meter-track"><i style="width:${percent}%"></i></div><small>${over ? `超出 ${compact(-summary.budgetRemaining)}` : `剩余 ${compact(summary.budgetRemaining)}`}</small></div>`;

  const practiceLine = hasPractice
    ? `<div class="hobby-meter"><div class="hobby-meter-head"><span>练习${summary.targetSessions > 0 ? ` ${summary.sessionsCompleted} / ${summary.targetSessions}` : ` ${summary.sessionsCompleted} 次`}</span><b>${summary.costPerSession === null ? "—" : `${compact(summary.costPerSession)}<s>/次</s>`}</b></div>${summary.targetSessions > 0 ? `<div class="hobby-meter-track"><i style="width:${practicePercent}%"></i></div>` : ""}</div>`
    : "";

  const passesHTML = passBlock(item, esc, compact);
  const skillsHTML = skillBlock(item, esc);

  return `<article class="hobby-card">${artSVG(item)}<header class="hobby-card-header"><div class="hobby-ident"><span class="hobby-category">${esc(item.category || "其他")}</span><h3>${esc(item.name)}</h3></div><span class="status-tag hobby-${item.status}">${statusLabel}</span></header><p class="hobby-goal">${esc(item.goal || "享受热爱，记录每一次投入")}</p><button class="hobby-cost-hero" data-hobby-detail="${id}"><small>累计投入</small><strong>${compact(summary.totalCost)}</strong><span>装备 ${compact(summary.equipmentCost)} · 活动 ${compact(summary.serviceCost)} · 本年 ${compact(summary.yearCost)}<b aria-hidden="true">↗</b></span></button><div class="hobby-meters">${budgetLine}${practiceLine}${passesHTML}</div>${skillsHTML}<footer class="hobby-actions"><button class="primary-button" data-hobby-expense="${id}">＋ 记一笔</button><button class="secondary-button" data-hobby-detail="${id}">明细</button><details class="row-menu" name="row-actions"><summary aria-label="${esc(item.name)}的更多操作">更多 <span aria-hidden="true">⌄</span></summary><div class="row-menu-items"><button class="text-button" data-hobby-possession="${id}">添加装备</button><button class="text-button" data-hobby-recurring="${id}">添加周期费用</button>${item.status === "active" ? `<button class="text-button" data-hobby-session="${id}">记录一次练习</button>` : ""}<button class="text-button" data-hobby-skills-edit="${id}">编辑技能清单</button><button class="text-button" data-edit-record="${id}" data-record-type="hobby">编辑兴趣 / 预算</button>${item.status !== "completed" ? `<button class="text-button" data-hobby-complete="${id}">归档为已完成</button>` : `<button class="text-button" data-hobby-reopen="${id}">重新开始</button>`}<button class="text-button danger-text" data-delete-hobby="${id}">删除兴趣分组</button></div></details></footer></article>`;
}

import { HOBBY_PROFILES, HOBBY_CARD_TYPES, hobbyProfileID, hobbyAccessCards, hobbyCardStatus } from './hobby-profile.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';
import {starterHTML} from './record-scenes.js?v=20270101.12';
import { financeDay } from './recurrence.js?v=20270101.12';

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
  camp: '<path d="M22 151h156M38 151l53-86 52 86M84 76l45 1 43 74M66 151l25-44 25 44M91 107v44M81 51l10 14 9-14"/><path d="M148 39a19 19 0 1 0 19 27 24 24 0 0 1-19-27ZM30 66h16m-8-8v16"/>',
  hike: '<path d="M17 150l50-85 26 42 30-61 60 104H17ZM46 101l14-5 10 9 12-14M103 86l16-9 12 11 10-10M90 112l-20 38"/><circle cx="61" cy="42" r="13"/><path d="M106 150l20-18-14-8 13-15"/>',
  default: '<circle cx="100" cy="100" r="46"/><circle cx="100" cy="100" r="18"/><path d="M100 40v14M100 146v14M40 100h14M146 100h14"/>',
};
function artKey(item) {
  const text = `${item.name || ""} ${item.category || ""}`;
  if (/露营|野营/.test(text)) return "camp";
  if (/徒步|登山/.test(text)) return "hike";
  if (/^(听歌|听音乐|音乐)$/.test(item.name)) return "music";
  if (/口琴|布鲁斯|十孔|HOHNER/.test(text)) return "harmonica";
  if (/无线电|手台|对讲|电台|UV-K5/.test(text)) return "radio";
  if (/游泳|潜水|水上|划船/.test(text)) return "swim";
  if (/骑行|自行车/.test(text)) return "cycle";
  if (/跑|马拉松|徒步|登山/.test(text)) return "run";
  if (/吉他|钢琴|音乐|唱|鼓|尤克里里/.test(text)) return "guitar";
  if (/摄影|拍照|相机|影像/.test(text)) return "camera";
  if (/读|书|写作/.test(text)) return "book";
  if (/画|绘|手工|创作|陶/.test(text)) return "paint";
  if (/健身|力量|举重/.test(text)) return "gym";
  if (/游戏|电竞/.test(text)) return "game";
  if (/琴|乐|歌/.test(text)) return "music";
  return ({swim:"swim",cycle:"cycle",photo:"camera",training:"gym",music:"music",hike:"hike",camp:"camp",radio:"radio"})[item.profileType]||"default";
}
function artSVG(item) {
  return `<span class="hobby-art" aria-hidden="true"><svg viewBox="0 0 200 200" fill="none" stroke="currentColor" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round">${ART[artKey(item)] || ART.default}</svg></span>`;
}

export function hobbyCardHTML(item, summary, { esc, compact, statusLabel, canEdit=true }) {
  const id = esc(item.id);
  const profile = HOBBY_PROFILES[hobbyProfileID(item)];
  const cards = hobbyAccessCards(item);
  const active = cards.filter((card) => ['active', 'soon'].includes(hobbyCardStatus(card).tone));
  const upcoming = cards.filter((card) => hobbyCardStatus(card).tone === 'soon').length;
  const issued=active.slice().sort((a,b)=>(a.expiresAt||'9999').localeCompare(b.expiresAt||'9999'))[0];
  const expires=issued?.expiresAt?financeDay(issued.expiresAt):'';
  const left=issued?hobbyCardStatus(issued).left:null;
  const goal = item.goal || '';
  return `<article class="hobby-studio" data-art="${artKey(item)}">
    <button class="hobby-studio-hero" type="button" data-hobby-detail="${id}" aria-label="查看${esc(item.name)}档案">
      ${artSVG(item)}
      <span class="hobby-studio-label">${esc(item.category || profile.label)}</span>
      <span class="hobby-studio-title">${esc(item.name)}</span>
      ${goal ? `<span class="hobby-studio-goal">${esc(goal)}</span>` : ''}
      <span class="hobby-studio-arrow" aria-hidden="true">${uiIcon("chevron")}</span>
    </button>
    <div class="hobby-studio-body">
      <div class="hobby-studio-facts"><div><small>本月开销</small><strong>${compact(summary.monthCost)}</strong></div><div><small>累计投入</small><strong>${summary.missingPrices?.length&&!summary.totalCost?'金额待补':compact(summary.totalCost)}</strong></div><div><small>活动次数</small><strong>${summary.sessionsCompleted}${summary.targetSessions ? `<small> / ${summary.targetSessions}</small>` : ''}</strong></div></div>
      ${summary.targetSessions?`<div class="hb-progress" role="meter" aria-label="活动目标" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${summary.progressPercent}"><i style="width:${summary.progressPercent}%"></i></div>`:''}
      <button type="button" class="hobby-source" data-hobby-detail="${id}" data-hobby-section="${summary.missingPrices?.length?'overview':'spending'}"><span>${summary.missingPrices?.length?`${summary.missingPrices.length} 件装备待补价`:`${summary.relatedLogs?.length||0} 笔支出 · ${summary.equipmentCount||0} 件装备`}</span><b>${summary.missingPrices?.length?'核对金额':'投入明细'}</b></button>
      ${issued?`<button type="button" class="hb-pass-line" data-hobby-detail="${id}" data-hobby-section="cards" data-urgent="${Boolean(upcoming)}">${uiIcon('ticket')}<span>${esc(issued.name)}${expires?`<small>${esc(expires)} 到期</small>`:''}</span><b>${left!==null?`剩 ${left} 次`:hobbyCardStatus(issued).label}</b></button>`:''}
      <footer class="hobby-studio-foot">
        <span class="hobby-status" data-status="${esc(item.status)}">${statusLabel}</span>
        <button class="hobby-quiet" type="button" data-hobby-detail="${id}" data-hobby-section="cards">${active.length ? `${active.length} 张有效${upcoming ? ` · ${upcoming} 张将到期` : ''}` : cards.length || !canEdit ? '查看卡券' : '添加卡券'}</button>
        <button type="button" class="hobby-quiet" data-hobby-detail="${id}" data-hobby-section="activities">活动</button>
        ${canEdit && item.status === 'active' ? `<button class="hobby-quiet hobby-quick" type="button" data-hobby-session="${id}">＋ 记${profile.activity}</button>` : ''}
      </footer>
    </div>
  </article>`;
}

export function hobbyOverviewHTML(hobby, summary, { esc, compact, canEdit }) {
  const id = esc(hobby.id);
  const skills = hobby.skills || [];
  const budget = summary.monthlyBudget;
  return `<dl class="hobby-overview-facts">
    <div><dt>累计投入</dt><dd>${summary.missingPrices?.length&&!summary.totalCost?'金额待补':compact(summary.totalCost)}</dd></div>
    <div><dt>活动次数</dt><dd>${summary.sessionsCompleted}${summary.targetSessions ? ` / ${summary.targetSessions}` : ''}</dd></div>
    <div><dt>本月预算余量</dt><dd>${budget === null ? '未设置' : compact(summary.budgetRemaining)}</dd></div>
  </dl>
  ${(summary.priceGaps||[]).map(row=>`<section class="hobby-inner-panel hobby-gap"><strong>${esc(row.name)}</strong>
    <p>${row.hobbyArchiveCost==null?'原始记录未提供实付金额，暂不计入投入。':'兴趣档案补价 '+compact(row.hobbyArchiveCost)+'。'}补价只用于兴趣统计，保留原流水与资产估值。</p>
    ${canEdit&&summary.candidates?.[row.id]?.length?`<form data-hobby-price="${esc(row.id)}"><label>${esc(row.platform)} · 前后 31 天未归档流水<select required name="sourceLogID"><option value="">核对后选择原始付款</option>${summary.candidates[row.id].map(c=>`<option value="${esc(c.id)}">${c.date} · ${compact(c.amount)} · ${esc(c.title)}</option>`).join('')}</select></label><button type="submit" class="secondary-button">确认关联</button></form><p>关联后按这笔流水更新装备日期和购入价。找不到对应流水时可单独补价。</p>`:''}
    ${canEdit?`<form data-hobby-price="${esc(row.id)}"><label>实付金额（元）<input type="number" name="amount" required min="0" max="1000000000" step="0.01" placeholder="免费填 0" value="${esc(row.hobbyArchiveCost??'')}"></label><button type="submit" class="primary-button">保存补价</button></form>`:''}</section>`).join('')}
  ${summary.totalCost>0?`<section class="hobby-inner-panel hobby-cost-origin">
    <div class="hobby-section-head"><h3>投入构成</h3><button class="link-button" type="button" data-hobby-section-tab="spending">逐笔查看</button></div>
    <div class="hobby-mix"><i style="width:${100*summary.recordedTotal/summary.totalCost}%"></i></div>
    <p>账单净额 ${compact(summary.recordedTotal)} · 档案补录 ${compact(summary.archiveTotal)}</p>
    ${summary.entries.slice().sort((a,b)=>b.amount-a.amount).slice(0,3).map(row=>`<div class="hobby-top-cost"><span>${esc(row.title)}</span><b>${compact(row.amount)}</b></div>`).join('')}
  </section>`:''}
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

export function hobbyWalletHTML(hobby, { esc, compact, canEdit, uses=[] }, today = financeDay()) {
  const id = esc(hobby.id);
  const order = { soon: 0, active: 1, pending: 2, closed: 3 };
  const cards = hobbyAccessCards(hobby).map((card) => ({ card, status: hobbyCardStatus(card, today) }))
    .sort((a, b) => order[a.status.tone] - order[b.status.tone] || (a.card.expiresAt || '9999').localeCompare(b.card.expiresAt || '9999'));
  return `<div class="hobby-section-head"><h3>场馆卡券 <small>${cards.length} 张</small></h3>${canEdit ? `<button class="primary-button" data-hobby-pass-add="${id}">＋ 添加卡券</button>` : ''}</div>
    ${cards.length ? `<div class="hobby-wallet">${cards.map(({ card, status }) => {
      const key = esc(card.id), count = card.kind === 'count';
      const items=count?uses.filter(row=>row.hobbyID===hobby.id&&row.passID===card.id).reverse().sort((a,b)=>b.day.localeCompare(a.day)):[];
      const legacy=count?Math.max(0,Number(card.used||0)-items.reduce((sum,row)=>sum+Number(row.count),0)):0;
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
        ${items.length||legacy?`<details class="hb-history"><summary>核销明细 · 已用 ${Number(card.used)} 次</summary>
          ${items.map(row=>`<div><time>${esc(row.day)}</time><span>${Number(row.count)} 次</span></div>`).join('')}
          ${legacy?`<div><span>历史已用，未记日期</span><span>${legacy} 次</span></div>`:''}
        </details>`:''}
        ${canEdit ? `<div class="hobby-ticket-actions">
          ${count && status.left>0 && status.tone!=='pending' && (!start || start<=today) ? `<button class="secondary-button" data-hobby-pass-use="${key}" data-hobby-id="${id}">${status.tone==='closed'?'补录核销':'核销'}</button>` : ''}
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

export const HOBBY_STARTS = [
  ['swim','游泳','运动','按场馆记录泳姿、距离和用时','pulse'],
  ['cycle','骑行','运动','记录路线、里程和骑行时间','bike'],
  ['photo','摄影','创作','保存拍摄主题和设备投入','camera'],
  ['music','音乐','文艺','记录曲目、练习和音响器材','headphones'],
  ['hike','徒步','户外','记录路线、里程与爬升','steps'],
  ['camp','露营','户外','记录营地、晚数与装备体验','compass'],
  ['radio','无线电','技术','记录呼号、频段与通联距离','router'],
  ['training','健身','运动','登记场馆、训练内容和用时','energy'],
  ['generic','其他兴趣','','自定名称，记录地点与活动','plus'],
];
export function hobbyStartHTML(){
  return starterHTML({tone:'hobbies',title:'最近在坚持什么？',note:'选择一个兴趣，记下每次活动，管理场馆卡、装备和花费。',heading:'选择活动表单',
    options:HOBBY_STARTS.map(([key,label,,hint,icon])=>({attrs:`data-hobby-start="${key}"`,label,hint,icon}))});
}

// Only dated sessions count as recent practice. Costs, redemptions and manually
// entered starting balances are distinct histories and must not add sessions.
export function hobbyFocusHTML(summary,{esc,compact,canEdit}){
  const h=summary.hobby,id=esc(h.id);
  const sessions=(h.activities||[]).filter(a=>a.date&&a.date<=financeDay()).sort((a,b)=>b.date.localeCompare(a.date));
  const last=sessions[0];
  const profile=HOBBY_PROFILES[hobbyProfileID(h)];
  const activityLabel=last?`${esc(last.date)} · ${esc(last.fields?.venue||last.fields?.route||last.fields?.subject||profile.activity)}`
    :summary.sessionsCompleted?`已有 ${summary.sessionsCompleted} 次历史活动，未登记明细`:'还没有记录活动';
  const budget=summary.monthlyBudget===null?'未设月预算':
    `本月${summary.budgetRemaining<0?'超出':'还可用'} ${compact(Math.abs(summary.budgetRemaining))}`;
  const expense=summary.entries[0];
  const cost=expense?`${esc(expense.title)} · ${compact(expense.amount)}`:'可将已有账单关联到这项兴趣';
  const next=summary.targetSessions?(summary.remainingSessions?`距离目标还有 ${summary.remainingSessions} 次`:'已完成次数目标'):h.goal?esc(h.goal):'设置目标与月预算';
  const tile=(icon,title,desc,attrs)=>`<button type="button" ${attrs}>${uiIcon(icon)}<span><b>${title}</b><small>${desc}</small></span>${uiIcon('chevron')}</button>`;
  const view=section=>`data-hobby-detail="${id}" data-hobby-section="${section}"`;
  return `<aside class="hb-focus" aria-label="${esc(h.name)}近期情况">
    <h3>近期情况</h3>
    ${tile('target',next,budget,view('overview'))}
    ${tile('clock','最近活动',activityLabel,view('activities'))}
    ${tile('wallet',expense?'最近开销':'开销明细',cost,view('spending'))}
    ${canEdit?`<div class="hb-direct"><button type="button" class="secondary-button" data-hobby-pass-add="${id}">${uiIcon('ticket')}添加卡券</button>
      <button type="button" class="secondary-button" data-hobby-possession="${id}">${uiIcon('box')}添加装备</button>
      <button type="button" class="secondary-button" data-edit-record="${id}" data-record-type="hobby">${uiIcon('edit')}编辑档案</button></div>`:''}
  </aside>`;
}

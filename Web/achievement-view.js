import { achievementReport, ACHIEVEMENT_CATEGORIES, TIERS } from './achievements.js?v=20261209.8';
import { uiIcon } from './icons.js?v=20261209.8';

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const fmt = (value) => Number(value || 0).toLocaleString('zh-CN', { maximumFractionDigits: 2 });
const categories=new Map(ACHIEVEMENT_CATEGORIES.map(category=>[category.id,category]));
const tierNames=['gold','silver','bronze'];
const defaultLinks={
  habit:['#logs','查看收支账本'],
  cashflow:['#dashboard','查看财务总览'],
  asset:['#dashboard','查看财务总览'],
  invest:['#investments','查看投资理财'],
  life:['#hobbies','查看兴趣爱好'],
  family:['#income-monthly','查看月度薪税'],
  data:['#logs','查看收支账本'],
};
const itemLinks={
  'cashflow.budget':['#budget','查看月度预算'],
  'cashflow.noOver':['#budget','查看月度预算'],
  'life.gear':['#character','查看角色装备'],
  'life.possessions':['#assets?tab=possessions','查看实物资产'],
  'life.media':['#books','查看书架'],
  'life.trip':['#travel','查看旅行'],
  'family.insurance':['#insurance','查看保险'],
  'family.social':['#assets?tab=security','查看社保公积金'],
  'family.vehicle':['#vehicles','查看车辆'],
  'data.accounts':['#assets?tab=accounts','查看账户'],
  'data.valuation':['#assets?tab=possessions','查看实物资产'],
};

function valueText(item,value){
  if(item.format==='money')return `¥${fmt(value)}`;
  if(item.unit==='%')return `${fmt(value)}%`;
  return [fmt(value),item.unit].filter(Boolean).join(' ');
}
function targetText(item){
  const target=item.targetLabel||valueText(item,item.target);
  return item.inverse?`≤ ${target}`:target;
}
const statusText=item=>item.unlocked?'已获得':item.applicable?'待解锁':'待补数据';

function medalHTML(category,tier,unlocked=true){
  return `<span class="ac-medal" data-medal-series="${esc(category)}" data-tier="${esc(tier)}" data-metal="${unlocked?'polished':'unlit'}" aria-hidden="true"><i class="ac-medal-face"></i></span>`;
}

function cardHTML(item){
  const category=categories.get(item.category);
  const tier=TIERS[item.tier];
  const state=statusText(item);
  const progress=item.unlocked?'已获得':!item.applicable?'待补数据':item.percent+'%';
  return `<button type="button" class="ac-card" data-achievement-open="${esc(item.id)}" data-status="${item.unlocked?'earned':'locked'}" data-tier="${esc(item.tier)}" aria-label="${esc([item.name,category.label,tier.label+'牌',state,...(!item.unlocked&&item.applicable?[item.percent+'%']:[])].join('，'))}">
    <span class="ac-card-art">${medalHTML(item.category,item.tier,item.unlocked)}${item.unlocked?'':'<span class="ac-locked-mark" aria-hidden="true"></span>'}</span>
    <span class="ac-card-title">${esc(item.name)}</span>
    <span class="ac-card-meta">${esc(category.label)} <i></i> ${tier.label}牌</span>
    <span class="ac-card-progress"><span>${progress}</span>${!item.unlocked&&item.applicable?`<progress aria-label="解锁进度" max="100" value="${item.percent}"></progress>`:''}</span>
  </button>`;
}

const chip=(id,label,count,active)=>`<button type="button" data-achievement-filter="${id}" aria-pressed="${id===active}">${label} <small>${count}</small></button>`;
export function achievementGalleryHTML(report,{status,category}={}){
  const filtered=report.items.filter(item=>(!category||category==='all'||category===item.category)&&
    (status==='earned'?item.unlocked:status==='locked'?!item.unlocked:true));
  const sorted=[...filtered].sort((a,b)=>Number(b.unlocked)-Number(a.unlocked)||
    (a.unlocked?b.points-a.points||String(b.achievedAt).localeCompare(String(a.achievedAt)):b.progress-a.progress||Number(b.applicable)-Number(a.applicable)||b.points-a.points));
  return {
    count:sorted.length,
    html:sorted.length?`<div class="ac-medal-grid">${sorted.map(cardHTML).join('')}</div>`:`<div class="ac-empty">
      ${medalHTML('collector','silver',false)}
      <h3>${status==='earned'?'这组勋章还未点亮':'这里暂时没有符合条件的勋章'}</h3>
      <button type="button" class="secondary-button" data-achievement-reset>查看全部勋章</button>
    </div>`,
  };
}

export function achievementsHTML(state,now=new Date(),{report=achievementReport(state,now),showNear=true,status,category='all'}={}){
  status||=report.unlockedCount?'earned':'all';
  const {level,unlockedCount,total,points}=report;
  const unlocked=report.items.filter(item=>item.unlocked);
  const nearby=showNear?report.near.filter(item=>item.percent>=50).slice(0,2):[];
  const gallery=achievementGalleryHTML(report,{status,category});
  return `<section class="ac-collection">
    <header class="ac-showcase">
      <div class="ac-collection-info">
        <p>Lv. ${level.index} · ${esc(level.label)}</p>
        <h2 id="ac-wall-title">我的勋章</h2>
        <div class="ac-totals"><strong>${unlockedCount}<small> / ${total}</small></strong><span>枚已获得</span><span class="ac-score">${fmt(points)} 积分</span></div>
        <progress max="${total}" value="${unlockedCount}" aria-label="已获得勋章数量"></progress>
      </div>
      <div class="ac-display">
        <span class="ac-display-orbit" aria-hidden="true"></span>
        ${medalHTML('collector',level.index>=4?'gold':'silver')}
        <div class="ac-tier-totals" aria-label="各档勋章数量">
          ${tierNames.map(tier=>`<div data-tier="${tier}"><b>${unlocked.filter(item=>item.tier===tier).length}</b><span>${TIERS[tier].label}牌</span></div>`).join('')}
        </div>
      </div>
    </header>
    ${nearby.length?`<aside class="ac-nearby" aria-label="即将解锁"><strong>${uiIcon('sparkles')}即将解锁</strong><div>${nearby.map(item=>`<button type="button" data-achievement-open="${esc(item.id)}">${esc(item.name)} <b>${item.percent}%</b>${uiIcon('chevron')}</button>`).join('')}</div></aside>`:''}
    <section class="ac-wall" aria-label="勋章展柜">
      <div class="ac-controls">
        <div class="ac-status-filters" role="group" aria-label="按获得状态筛选">${chip('earned','已获得',unlockedCount,status)}${chip('locked','待解锁',total-unlockedCount,status)}${chip('all','全部',total,status)}</div>
        <label class="ac-category"><span class="sr-only">勋章系列</span><select id="achievement-category" aria-label="勋章系列"><option value="all">所有系列</option>${report.categories.map(row=>`<option value="${esc(row.id)}"${category===row.id?' selected':''}>${esc(row.label)}</option>`).join('')}</select></label>
      </div>
      <p id="ac-result-count" class="sr-only" role="status">${gallery.count} 枚勋章</p><div id="ac-gallery">${gallery.html}</div>
    </section>
  </section>`;
}

export function achievementDetailHTML(state,id,now=new Date(),report=achievementReport(state,now)){
  const item=report.items.find(row=>row.id===id);
  if(!item)return '<p id="achievement-dialog-title">没有找到这枚勋章。</p>';
  const category=categories.get(item.category);
  const tier=TIERS[item.tier];
  const [href,action]=itemLinks[item.id]||defaultLinks[item.category];
  return `<header class="acd-display" data-tier="${esc(item.tier)}" data-status="${item.unlocked?'earned':'locked'}">
    <button type="button" class="acd-close" data-ac-dialog-close aria-label="关闭">×</button>
    ${medalHTML(item.category,item.tier,item.unlocked)}
    <div><p>${esc(category.label)} · ${tier.label}牌 · ${tier.points} 积分</p><h2 id="achievement-dialog-title">${esc(item.name)}</h2></div>
  </header>
  <div class="acd-main">
    <div class="acd-status"><strong>${statusText(item)}</strong>${item.achievedAt?`<time datetime="${esc(item.achievedAt)}">${esc(item.achievedAt)} 达成</time>`:''}</div>
    <p class="acd-note">${esc(item.note)}</p>
    <dl class="acd-metrics">
      <div><dt>${esc(item.label)}</dt><dd>${item.applicable?esc(valueText(item,item.value)):'—'}</dd></div>
      <div><dt>解锁条件</dt><dd>${esc(targetText(item))}</dd></div>
    </dl>
    ${!item.unlocked&&item.applicable?`<div class="acd-progress"><progress aria-label="解锁进度" max="100" value="${item.percent}"></progress><b>${item.percent}%</b></div>`:''}
    ${!item.unlocked&&!item.applicable?'<p class="acd-guide">补齐对应档案后，这枚勋章会显示进度。</p>':!item.unlocked&&item.guide?`<p class="acd-guide">${esc(item.guide)}</p>`:''}
    <a class="secondary-button acd-link" href="${esc(href)}" data-ac-destination>${action} ${uiIcon('chevron')}</a>
  </div>`;
}

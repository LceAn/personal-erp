import { achievementReport, ACHIEVEMENT_CATEGORIES, TIERS } from './achievements.js?v=20270101.12';
import { medalHTML, medalLibrary } from './medal-art.js?v=20270101.12';
import { uiIcon } from './icons.js?v=20270101.12';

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
  'life.books':['#books','查看书架'],
  'life.films':['#movies','查看影视'],
  'life.games':['#games','查看游戏库'],
  'life.vision':['#visions','查看愿景'],
  'family.pets':['#pets','查看宠物'],
  'family.health':['#health','查看健康记录'],
  'family.giving':['#donations','查看公益'],
  'data.docs':['#documents','查看证件与证书'],
  'data.network':['#network','查看网络拓扑'],
  'data.review':['#review','写回顾'],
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

const lockIcon='<svg width="13" height="13" aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="7" width="10" height="7" rx="2"/><path d="M5 7V5a3 3 0 0 1 6 0v2M8 10v1" stroke-linecap="round"/></svg>';
const pinIcon='<svg width="15" height="15" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M5 3h10v2l-1 1v4l3 3H3l3-3V6L5 5zM10 13v5"/></svg>';
function hint(item) {
  if (item.unlocked) return item.achievedAt ? item.achievedAt.replaceAll('-', '.') : '已获得';
  if (!item.applicable) return '待补数据';
  if (item.inverse || item.unit==='%' || item.format==='money') return `${item.percent}%`;
  return `${fmt(item.value)} / ${fmt(item.target)} ${item.unit}`;
}
function remainder(item) {
  if (!item.applicable) return '待补数据';
  if (item.inverse) return `当前 ${valueText(item,item.value)}`;
  if (item.unit==='%') return `还差 ${fmt(item.target-item.value)} 个百分点`;
  if (item.format==='money') return `还差 ${valueText(item,item.target-item.value)}`;
  return `还差 ${valueText(item,item.target-item.value)}`;
}
function cardHTML(item,pin){
  const category=categories.get(item.category);
  const tier=TIERS[item.tier];
  return `<button type="button" class="ac-card" data-achievement-open="${item.id}" data-status="${item.unlocked?'earned':'locked'}" data-tier="${item.tier}" aria-label="${esc([item.name,category.label,tier.label+'牌',statusText(item),item.unlocked?item.achievedAt:hint(item)].filter(Boolean).join('，'))}">
    ${item.unlocked&&pin===item.id?`<span class="ac-pin" title="正在展示">${pinIcon}</span>`:''}
    <span class="ac-card-art">${medalHTML(item)}</span>
    <strong>${esc(item.name)}</strong>
    <span class="ac-card-meta">${category.label} · ${tier.label}牌</span>
    <span class="ac-card-foot">${item.unlocked?'':lockIcon}${esc(hint(item))}</span>
    ${!item.unlocked&&item.applicable&&item.progress>0?`<progress aria-label="解锁进度" max="100" value="${item.percent}"></progress>`:''}
  </button>`;
}

const chip=(id,label,count,active)=>`<button type="button" data-achievement-filter="${id}" aria-pressed="${id===active}">${label} <small>${count}</small></button>`;
export function achievementGalleryHTML(report,{status='all',category='all',query='',tier='all',pin=''}={}){
  const key=String(query).trim().toLowerCase();
  const group=report.items.filter(item=>(category==='all'||category===item.category)&&(tier==='all'||tier===item.tier)&&
    (!key||[item.name,item.note,item.label,categories.get(item.category).label,item.guide].join(' ').toLowerCase().includes(key)));
  const earned=group.filter(item=>item.unlocked).length;
  const sorted=group.filter(item=>status==='earned'?item.unlocked:status==='locked'?!item.unlocked:true)
    .sort((a,b)=>Number(b.unlocked)-Number(a.unlocked)||
      (a.unlocked?Number(b.id===pin)-Number(a.id===pin)||String(b.achievedAt).localeCompare(String(a.achievedAt))||b.points-a.points:b.progress-a.progress||Number(b.applicable)-Number(a.applicable)||a.points-b.points));
  return {
    count:sorted.length,counts:{all:group.length,earned,locked:group.length-earned},
    html:sorted.length?`<div class="ac-medal-grid">${sorted.map(item=>cardHTML(item,pin)).join('')}</div>`:`<div class="ac-empty">
      ${uiIcon('search')}<h3>${group.length&&status==='earned'?'这一组还没有点亮的勋章':group.length&&status==='locked'?'这一组已经全部点亮':'没有符合条件的勋章'}</h3>
      <button type="button" class="secondary-button" data-achievement-reset>查看全部勋章</button>
    </div>`,
  };
}

function nextGoals(report){
  const goals=report.near.length?report.near.slice(0,2):report.items.filter(item=>!item.unlocked&&item.target===1).slice(0,2);
  return goals.length?`<section class="ac-goals" aria-label="勋章目标"><h3>${report.near.length?'即将解锁':'从这里开始'}</h3>
    ${goals.map(item=>`<button type="button" data-achievement-open="${item.id}">
      ${medalHTML(item)}<span><b>${item.name}</b><small>${item.progress?esc(remainder(item)):esc(item.label)}</small></span>${uiIcon('chevron')}
    </button>`).join('')}
  </section>`:'';
}

export function achievementsHTML(state,now=new Date(),{report=achievementReport(state,now),showNear=true,status='all',category='all',tier='all',query='',pin=''}={}){
  const {level,unlockedCount,total,points}=report;
  const unlocked=report.items.filter(item=>item.unlocked);
  const feature=unlocked.find(item=>item.id===pin)||report.recent[0]||unlocked.sort((a,b)=>b.points-a.points)[0]||report.items[0];
  const gallery=achievementGalleryHTML(report,{status,category,query,tier,pin});
  const goals=showNear?nextGoals(report):'';
  return `<section class="ac-collection" aria-label="勋章展柜">
    ${medalLibrary(report.items)}
    <header class="ac-display-case ${goals?'has-goals':''}">
      <div class="ac-collection-info">
        <h2><span>Lv. ${level.index}</span>${level.label}</h2>
        <div class="ac-score"><strong>${unlockedCount}</strong><span>/ ${total} 枚勋章</span></div>
        <progress aria-label="当前等级进度" max="100" value="${Math.round(level.progress*100)}"></progress>
        <div class="ac-level"><b>${points} 积分</b>${level.next?`距「${level.next.label}」还差 ${level.toNext} 分`:'已达最高等级'}</div>
        <ul class="ac-tier-totals">${tierNames.map(id=>`<li><i data-tier="${id}"></i>${TIERS[id].label}牌 <b>${unlocked.filter(i=>i.tier===id).length}</b></li>`).join('')}</ul>
      </div>
      <button type="button" class="ac-feature" data-achievement-open="${feature.id}" aria-label="查看${feature.name}勋章">
        ${medalHTML(feature)}<span>${feature.unlocked?(feature.id===pin?pinIcon:'已获得 · '):'首枚目标 · '}<b>${feature.name}</b></span>
      </button>
      ${goals}
    </header>
    <section class="ac-wall" aria-label="全部勋章">
      <div class="ac-controls">
        <div class="ac-status-filters" role="group" aria-label="按获得状态筛选">${chip('all','全部',gallery.counts.all,status)}${chip('earned','已获得',gallery.counts.earned,status)}${chip('locked','待解锁',gallery.counts.locked,status)}</div>
        <div class="ac-query">
          <label>${uiIcon('search')}<input id="achievement-search" type="search" placeholder="搜索勋章、条件" aria-label="搜索勋章、条件" maxlength="80" value="${esc(query)}"></label>
          <select id="achievement-category" aria-label="勋章系列"><option value="all">所有系列</option>${report.categories.map(row=>`<option value="${row.id}"${category===row.id?' selected':''}>${row.label}</option>`).join('')}</select>
          <select id="achievement-tier" aria-label="奖牌材质"><option value="all">全部材质</option>${tierNames.map(id=>`<option value="${id}"${tier===id?' selected':''}>${TIERS[id].label}牌</option>`).join('')}</select>
        </div>
      </div>
      <p id="ac-result-count" class="sr-only" role="status">${gallery.count} 枚勋章</p><div id="ac-gallery">${gallery.html}</div>
    </section>
  </section>`;
}

export function achievementDetailHTML(state,id,now=new Date(),report=achievementReport(state,now),pin=''){
  const item=report.items.find(row=>row.id===id);
  if(!item)return '<p id="achievement-dialog-title">没有找到这枚勋章。</p><button type="button" data-ac-dialog-close>关闭</button>';
  const category=categories.get(item.category);
  const tier=TIERS[item.tier];
  const [href,action]=itemLinks[item.id]||defaultLinks[item.category];
  const guide=!item.unlocked?item.guide||(!item.applicable?'补齐对应档案后即可查看进度。':''):'';
  const measure=item.id==='cashflow.saving'&&report.context.latestIncomeMonth?report.context.latestIncomeMonth+' 储蓄率':item.label;
  return `${medalLibrary([item],'awd')}<header class="acd-display" data-tier="${item.tier}">
    <button type="button" class="acd-close" data-ac-dialog-close aria-label="关闭">×</button>
    ${medalHTML(item,'awd')}
    <div><p>${category.label} · ${tier.label}牌 · ${tier.points} 积分</p><h2 id="achievement-dialog-title">${esc(item.name)}</h2></div>
  </header>
  <div class="acd-main">
    <div class="acd-status"><strong>${statusText(item)}</strong>${item.achievedAt?`<time datetime="${esc(item.achievedAt)}">${esc(item.achievedAt)} 达成</time>`:item.unlocked?'按当前账本计算':item.applicable?esc(remainder(item)):''}</div>
    <p class="acd-note">${esc(item.note)}</p>
    <dl class="acd-metrics">
      <div><dt>${esc(measure)}</dt><dd>${item.applicable?esc(valueText(item,item.value)):'—'}</dd></div>
      <div><dt>解锁条件</dt><dd>${esc(targetText(item))}</dd></div>
    </dl>
    ${!item.unlocked&&item.applicable?`<div class="acd-progress"><progress aria-label="解锁进度" max="100" value="${item.percent}"></progress><b>${item.percent}%</b></div>`:''}
    ${guide?`<p class="acd-guide">${esc(guide)}</p>`:''}
    <div class="acd-actions">
      <a class="secondary-button" href="${esc(href)}" data-ac-destination>${action} ${uiIcon('chevron')}</a>
      ${item.id==='life.media'?'<a class="secondary-button" href="#movies" data-ac-destination>查看影视</a>':''}
      ${item.unlocked?`<button type="button" class="primary-button" data-medal-pin="${item.id}">${pinIcon}${pin===item.id?'取消置顶':'置顶展示'}</button>`:''}
    </div>
  </div>`;
}

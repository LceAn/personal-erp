import {english,localText} from './locale.js?v=20270101.12';
import {t} from './ui-copy.js?v=20270101.12';
import {navigationMatches} from './navigation.js?v=20270101.12';
import { uiIcon } from './icons.js?v=20270101.12';
import { PRODUCT } from './product-config.js?v=20270101.12';
import { CHANGELOG, ROADMAP } from './changelog.js?v=20270101.12';
import { WIKI } from './wiki-content.js?v=20270101.12';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const normalized=value=>String(value??'').normalize('NFKC').trim().toLocaleLowerCase();
export const aboutGroups={
  intro:['intro'],
  use:['guide','features','manual'],
  system:['platform','connectivity'],
  releases:['changelog','roadmap'],
};
export function aboutGroup(tab){
  return Object.keys(aboutGroups).find(group=>aboutGroups[group].includes(tab))||'intro';
}

const flows=[
  ['calendar','安排今天的账','从全景日历记下收支、确认固定费用，顺手查看即将到期的还款和续费。','#calendar','打开全景日历'],
  ['wallet','弄清钱在哪里','在财务总览核对现金、负债和净资产，点开账户或流水追溯金额。','#dashboard','查看财务总览'],
  ['box','管理手上的资产','把购入记录与实物、订阅或信用卡分期关联，集中查看保修、续费与付款进度。','#assets?tab=possessions','查看实物资产'],
];

function previewRelease(release){
  return `<a class="ab-release-preview" href="#about?tab=changelog&version=${encodeURIComponent(release.version)}"><div><small>v${esc(release.version)}</small><strong>${esc(localText(release.title,release.en.title))}</strong></div>${uiIcon('chevron')}</a>`;
}
export function aboutOverview(){
  return `<article class="ab-hero">
    <div class="ab-brand">
      <img src="./app-icon.svg" width="52" height="52" alt="">
      <div><p>个人与家庭财务</p><h2>${esc(PRODUCT.name)}</h2></div>
      <p class="ab-brand-description">一本账看收入、开销和手上的资产。计划还款续费，也把物品、权益和生活档案放在对应记录旁。</p>
      <div class="ab-hero-actions"><button type="button" class="ab-start" data-reopen-setup>重新打开欢迎页 ${uiIcon('chevron')}</button><a href="#about?tab=guide" class="ab-manual-link">快速上手</a><a href="#about?tab=manual" class="ab-manual-link">使用手册</a></div>
    </div>
    <div class="ab-version-card">
      <div class="ab-version-head"><span>当前 Web 版本</span><span class="ab-state" id="about-runtime" role="status">正在检查连接</span></div>
      <strong>v${esc(PRODUCT.version)}</strong>
      <dl><div><dt>构建号</dt><dd><code>${esc(PRODUCT.build)}</code></dd></div><div><dt>更新日期</dt><dd><time datetime="${esc(PRODUCT.releasedAt)}">${esc(PRODUCT.releasedAt)}</time></dd></div></dl>
      <a href="#about?tab=platform">平台与运行信息 ${uiIcon('chevron')}</a>
    </div>
  </article>
  <section class="ab-section" aria-labelledby="ab-flow-title">
    <div class="ab-section-head"><h2 id="ab-flow-title">从这里开始</h2><a href="#about?tab=features">全部功能 ${uiIcon('chevron')}</a></div>
    <div class="ab-flow-grid">${flows.map(([icon,title,description,route,link])=>`<a class="ab-flow ab-card" href="${route}"><span class="ab-glyph" data-tone="${icon}">${uiIcon(icon)}</span><h3>${title}</h3><p>${description}</p><span>${link} ${uiIcon('chevron')}</span></a>`).join('')}</div>
  </section>
  <div class="ab-bottom-grid">
    <section class="ab-card ab-summary"><div class="ab-section-head"><h2>最近更新</h2><a href="#about?tab=changelog">查看全部 ${uiIcon('chevron')}</a></div>
      <div>${CHANGELOG.slice(0,3).map(previewRelease).join('')}</div></section>
    <section class="ab-card ab-summary"><div class="ab-section-head"><h2>数据与支持</h2></div>
      <a class="ab-support-link" href="#settings?tab=data"><span class="ab-glyph">${uiIcon('archive')}</span><div><strong>数据与备份</strong><small>导出账本、核对存储与恢复资料</small></div>${uiIcon('chevron')}</a>
      <a class="ab-support-link" href="${esc(PRODUCT.publicRepo)}" target="_blank" rel="noopener noreferrer"><span class="ab-glyph">${uiIcon('file')}</span><div><strong>公开源码</strong><small>Web、自托管服务与部署说明</small></div>${uiIcon('outgoing')}</a>
    </section>
  </div>`;
}

export function featureMapHTML(items,query){
  const matches=items.filter(item=>navigationMatches(item,query));
  const groups=new Map();
  for(const item of matches){
    if(!groups.has(item.group))groups.set(item.group,[]);
    groups.get(item.group).push(item);
  }
  return {count:matches.length,html:[...groups].map(([name,rows])=>`<section class="ab-feature-group"><h3>${esc(name)}</h3><div>
    ${rows.map(item=>`<a class="ab-feature ab-card" href="${esc(item.route)}"${item.tab?` data-asset-target="${esc(item.tab)}"`:''}><span class="ab-glyph">${uiIcon(item.icon)}</span><div><strong>${esc(item.label)}</strong><small>${esc(item.description)}</small></div>${uiIcon('chevron')}</a>`).join('')}
  </div></section>`).join('')||'<p class="ab-empty">没有匹配的功能。试试「账单」或「手机号」。</p>'};
}

export const manualPages=WIKI.groups.flatMap(group=>group.pages);
export const manualDefault='getting-started-first-record';
const localPage=page=>english()&&page?.en?{...page,...page.en}:page;
export const manualPage=id=>localPage(manualPages.find(page=>page.id===id)||manualPages.find(page=>page.id===manualDefault)||manualPages[0]);
const manualLink=id=>'#about?tab=manual&doc='+encodeURIComponent(id);
const articleText=page=>page?`${page.title} ${page.html.replace(/<[^>]*>/g,' ')}`:'';
const manualIndex=new Map(manualPages.map(page=>[page.id,normalized(articleText(page)+' '+articleText(page.en))]));
export function manualDirectoryHTML(id,query){
  const terms=normalized(query).split(/\s+/).filter(Boolean);
  return WIKI.groups.map(group=>{
    const pages=group.pages.filter(page=>terms.every(term=>manualIndex.get(page.id).includes(term)));
    if(!pages.length)return '';
    return `<div class="ab-doc-group"><strong>${esc(localText(group.label,group.en))}</strong>${pages.map(page=>`<a href="${manualLink(page.id)}" data-manual-page="${esc(page.id)}"${page.id===id?' aria-current="page"':''}>${esc(localPage(page).title)}</a>`).join('')}</div>`;
  }).join('')||`<p class="ab-empty">${localText('没有匹配的手册章节。','No matching chapters.')}</p>`;
}

export function manualNavigationHTML(page){
  const index=manualPages.findIndex(item=>item.id===page.id);
  const link=(target,label)=>target?`<a href="${manualLink(target.id)}" data-manual-page="${esc(target.id)}"><small>${label}</small><strong>${esc(localPage(target).title)}</strong></a>`:'<span></span>';
  return link(manualPages[index-1],localText('上一章','Previous'))+link(manualPages[index+1],localText('下一章','Next'));
}

const releasesPerPage=12;
const releaseMonth=new Intl.DateTimeFormat('en-US',{month:'long',year:'numeric',timeZone:'UTC'});
const releaseDate=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
const releaseVersion=version=>version==='起点'?localText('起点','Launch'):'v'+version;
const releaseIndex=new Map(CHANGELOG.map(entry=>{
  const items=[entry.title,...entry.items,entry.en.title,...entry.en.items];
  return [entry,normalized(['v'+entry.version,entry.date,...items].join(' '))];
}));
export function releaseListHTML(query,expanded=false){
  const term=normalized(query);
  const matches=CHANGELOG.filter(entry=>releaseIndex.get(entry).includes(term));
  const shown=expanded||term?matches:matches.slice(0,releasesPerPage);
  const groups=new Map();
  for(const entry of shown){
    const month=entry.date.slice(0,7);
    if(!groups.has(month))groups.set(month,[]);
    groups.get(month).push(english()?{...entry,...entry.en}:entry);
  }
  const html=[...groups].map(([month,entries])=>`<section class="ab-release-group"><h3>${english()?releaseMonth.format(new Date(month+'-01T00:00:00Z')):esc(month.replace('-', ' 年 '))+' 月'}</h3>
    ${entries.map(entry=>`<details class="ab-release ab-card"${entry.version===shown[0].version?' open':''}><summary><span class="ab-version-chip">${esc(releaseVersion(entry.version))}</span><strong>${esc(entry.title)}</strong><time datetime="${esc(entry.date)}">${english()?releaseDate.format(new Date(entry.date+'T00:00:00Z')):esc(entry.date.slice(5).replace('-','月'))+'日'}</time>${uiIcon('expand')}</summary><ul>${entry.items.map(item=>`<li>${esc(item)}</li>`).join('')}</ul></details>`).join('')}
  </section>`).join('');
  return {html:html||`<p class="ab-empty">${t('没有匹配的版本。')}</p>`,count:matches.length,remaining:matches.length-shown.length};
}

export function roadmapHTML(){
  return ROADMAP.map(entry=>`<section class="ab-road-column ab-card" data-phase="1">
    <h3><i aria-hidden="true"></i>${t('计划中')}</h3>
    <ul><li><h4>${esc(localText(entry.title,entry.en))}</h4><p>${esc(localText(entry.note,entry.noteEn))}</p></li></ul>
  </section>`).join('');
}

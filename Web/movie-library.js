import {MOVIE_STATES,MOVIE_KINDS,MOVIE_FORMATS} from './life-model.js?v=20270101.12';
import {formatMoney} from './model.js?v=20270101.12';
import {financeDay} from './recurrence.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';
import {collectionArt} from './collection-art.js?v=20270101.12';
import {starterHTML,presetAttrs} from './record-scenes.js?v=20270101.12';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=value=>String(value||'').normalize('NFKC').toLowerCase().trim();
const kindOf=row=>Object.hasOwn(MOVIE_KINDS,row.kind)?row.kind:'film';
const watched=row=>row.status==='watched'||row.status==='archived'&&row.archivedFrom==='watched';
const yearOf=row=>watched(row)&&/^\d{4}-/.test(row.watchedAt)?row.watchedAt.slice(0,4):'none';
export let posterVersion='';
export function bumpPosterVersion(value){posterVersion=String(value||Date.now());}

function movieRating(row,showDouban=true){
  if(row.rating>0)return `<span class="mv-score" aria-label="我的评分 ${Number(row.rating)} / 5">★ ${Number(row.rating).toFixed(1)}</span>`;
  if(showDouban&&row.doubanRating>0)return `<span class="mv-reference">豆瓣 ${Number(row.doubanRating).toFixed(1)}</span>`;
  return '';
}
function moviePoster(row,enabled){
  const title=String(row.title||'').trim();
  const src=/^(https?:|\/)/.test(String(row.poster||''))?row.poster
    :row.doubanID?`/api/poster?id=${encodeURIComponent(row.doubanID)}&type=movie`
    :`/api/poster?title=${encodeURIComponent(title)}&year=${encodeURIComponent(row.year||'')}`;
  const refresh=src.startsWith('/api/poster?')?'&pv='+encodeURIComponent(posterVersion||'v2'):'';
  const caption=[MOVIE_KINDS[kindOf(row)],Number(row.year)||''].filter(Boolean).join('  /  ');
  return `<span class="movie-poster">${collectionArt(title,'film',caption)}${enabled&&title?`<img src="${esc(src+refresh)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`:''}</span>`;
}

export function movieStats(state,today=financeDay()){
  const all=state.movies||[];
  const seen=all.filter(r=>watched(r)&&(!r.watchedAt||r.watchedAt<=today));
  const thisYear=seen.filter(row=>yearOf(row)===today.slice(0,4));
  const rated=seen.filter(row=>Number(row.rating)>0);
  const avg=rated.length?rated.reduce((sum,row)=>sum+Number(row.rating),0)/rated.length:0;
  const minutes=rows=>rows.reduce((sum,row)=>sum+(Number(row.runtime)||0),0);
  return {seen,thisYear,rated,avg,minutes:minutes(seen),annual:minutes(thisYear),pending:all.filter(r=>r.status==='wishlist')};
}
export function movieMetricsHTML(state,opts={}){
  if(!state.movies?.length)return '';
  const stats=movieStats(state);
  const hours=n=>n?(n/60).toFixed(1)+' 小时':'—';
  const rows=[
    ['今年看过',stats.thisYear.length,`累计 ${stats.seen.length} 部`],
    ['想看',stats.pending.length,'尚未观看'],
    ['我的平均评分',stats.avg?stats.avg.toFixed(1):'—',stats.rated.length?`${stats.rated.length} 部 · 满分 5`:'暂无个人评分'],
    ['今年观影',hours(stats.annual),stats.minutes?'累计 '+hours(stats.minutes):'可在作品资料中补片长'],
    ['购票实付',opts.ticketTotal!=null?formatMoney(opts.ticketTotal):'—','账单合计，已扣退款'],
  ];
  return `<div class="life-metrics mv-metrics">${rows.map(([label,value,note])=>`<article><small>${label}</small><strong>${value}</strong><small>${note}</small></article>`).join('')}</div>`;
}
export function movieSelection(state,filter='all',query='',year='all',opts={}){
  const words=norm(query).split(/\s+/u).filter(Boolean),kind=opts.kind||'all';
  const all=state.movies||[];
  // 归档不会抹去曾经看过的记录。观看年份与上映年份分开。
  const rows=all.filter(row=>{
    if(filter!=='all'&&filter!==row.status||kind!=='all'&&kind!==kindOf(row))return false;
    if(filter!=='wishlist'&&year!=='all'&&(!watched(row)||yearOf(row)!==year))return false;
    const text=norm([row.title,row.director,row.genre,row.notes,row.year].join(' '));
    return words.every(q=>text.includes(q));
  });
  const recent=(a,b)=>String(b.watchedAt||'').localeCompare(String(a.watchedAt||''))||String(b.updatedAt||'').localeCompare(String(a.updatedAt||''));
  rows.sort(opts.order==='title'?(a,b)=>a.title.localeCompare(b.title,'zh-CN',{numeric:true}):opts.order==='score'?
    (a,b)=>(Number(b.rating)||0)-(Number(a.rating)||0)||recent(a,b):recent);
  return rows;
}

const options=(entries,selected)=>entries.map(([id,label])=>`<option value="${esc(id)}" ${id===selected?'selected':''}>${esc(label)}</option>`).join('');
function movieCard(row,opts){
  const id=esc(row.id),title=esc(row.title);
  const type=MOVIE_KINDS[kindOf(row)];
  const info=[type,Number(row.year)||'',row.director||row.genre].filter(Boolean).join(' · ');
  const action=row.status==='wishlist'?`<button class="link-button movie-finish" data-movie-finish="${id}">标记看过</button>`:'';
  const date=watched(row)?row.watchedAt||'观看日期待补':'';
  return `<article class="movie-card mv-item" data-record-card="${id}">
    <button type="button" class="mv-open" data-movie-detail="${id}" aria-label="查看 ${title}">
      ${moviePoster(row,opts.posterSource!=='off')}
      <span class="mv-info">
        <strong title="${title}">${title}</strong><small>${esc(info)}</small>
        <span class="mv-line">${watched(row)?movieRating(row,opts.showDoubanRating!==false):''}
          <small>${esc(date||MOVIE_STATES[row.status])}</small>
          ${row.status==='archived'&&date?'<small>已归档</small>':''}</span>
      </span>
    </button>
    ${opts.edit===false?'':`<div class="mv-actions">${action}<button type="button" data-life-edit="movie" data-life-id="${id}" class="link-button" aria-label="编辑 ${title}">${uiIcon('edit')}编辑</button></div>`}
  </article>`;
}

export function moviesHTML(state,filter='all',query='',year='all',opts={}){
  const all=state.movies||[];
  if(!all.length)return starterHTML({tone:'film',title:'建立你的片单',note:'收藏想看的作品，观影后记下评分和感想。电影票开销从账单中单独汇总。',
    options:[['wishlist','film','添加想看','保存片名，稍后再看'],['watched','calendar','今天看完','登记时间、片长与评分'],['cinema','ticket','补记影院观影','按实际观影日期归档']]
      .map(([key,icon,label,hint])=>({icon,label,hint,attrs:presetAttrs('movie',{status:key==='wishlist'?'wishlist':'watched',format:key==='cinema'?'cinema':'undecided'})}))});
  const filters=[['all','全部'],['watched','看过'],['wishlist','想看'],['archived','已归档']];
  const years=[...new Set(all.filter(watched).map(yearOf))].sort().reverse();
  const yearOptions=[['all','全部年份'],...years.filter(y=>y!=='none').map(y=>[y,y+' 年']),...(years.includes('none')?[['none','未记日期']]:[])];
  const rows=movieSelection(state,filter,query,year,opts);
  const pageSize=48,pages=Math.max(1,Math.ceil(rows.length/pageSize));
  const page=Math.max(1,Math.min(opts.page||1,pages));
  const layout=opts.layout==='list'?'list':'grid';
  return `<section class="mv-library">
    <div class="mv-status" role="group" aria-label="观看状态">
      ${filters.map(([id,label])=>`<button type="button" aria-pressed="${id===filter}" data-life-filter="${id}">${label}<span>${id==='all'?all.length:all.filter(r=>r.status===id).length}</span></button>`).join('')}
    </div>
    <div class="mv-tools">
      <label class="mv-search">${uiIcon('search')}<input type="search" aria-label="搜索影视" placeholder="片名、导演、类型或笔记" data-life-search="movies" value="${esc(query)}"></label>
      <select data-movie-control="kind" aria-label="影视类型">${options([['all','全部类型'],...Object.entries(MOVIE_KINDS)],opts.kind||'all')}</select>
      ${filter!=='wishlist'&&years.length?`<select data-movie-control="year" aria-label="观影年份">${options(yearOptions,year)}</select>`:''}
      <select data-movie-control="order" aria-label="片单排序">${options([['latest','最近观看'],['score','我的高分'],['title','片名排序']],opts.order||'latest')}</select>
      <div class="mv-layout">${['grid','list'].map(k=>`<button type="button" aria-pressed="${k===layout}" aria-label="${k==='grid'?'海报墙':'列表'}" data-movie-layout="${k}">${uiIcon(k)}</button>`).join('')}</div>
    </div>
    <span class="sr-only" role="status">找到 ${rows.length} 部</span>
    ${rows.length?`<div class="mv-tiles is-${layout}">${rows.slice((page-1)*pageSize,page*pageSize).map(r=>movieCard(r,opts)).join('')}</div>`:
      '<div class="mv-empty"><p>没有找到匹配作品</p><button type="button" class="link-button" data-life-reset>清除筛选</button></div>'}
    ${pages>1?`<nav class="mv-pager" aria-label="片单分页"><button type="button" class="secondary-button" data-movie-page="${page-1}" ${page===1?'disabled':''}>上一页</button>
      ${page} / ${pages}<button type="button" class="secondary-button" data-movie-page="${page+1}" ${page===pages?'disabled':''}>下一页</button></nav>`:''}
  </section>`;
}

// 只匹配唯一的同名作品；同名翻拍版的票不进行自动归属。
export function matchingTickets(movies,row,groups){
  const name=norm(row.title);
  if(!name||movies.filter(r=>norm(r.title)===name).length!==1)return [];
  return groups.filter(g=>g.kind==='movie'&&norm(g.name)===name).flatMap(g=>g.rows);
}
export function movieDetailHTML(state,row,groups,opts={}){
  const id=esc(row.id);
  const tickets=matchingTickets(state.movies,row,groups);
  const facts=[['导演',row.director],['类型',row.genre],['上映年份',row.year],['时长',row.runtime?row.runtime+' 分钟':''],
    ['观看日期',watched(row)?row.watchedAt:''],['观看方式',row.format!=='undecided'?MOVIE_FORMATS[row.format]:'']];
  return `<div class="mv-detail">
    <div class="dialog-heading"><h2 id="mv-title">${esc(row.title)}</h2><button class="close-button" type="button" data-close-movie aria-label="关闭">×</button></div>
    <div class="mv-detail-body">${moviePoster(row,opts.posterSource!=='off')}<div class="mv-copy">
      <small>${MOVIE_KINDS[kindOf(row)]} · ${MOVIE_STATES[row.status]||''}</small>
      ${watched(row)?movieRating(row,opts.showDoubanRating!==false):''}
      <dl>${facts.filter(([,v])=>v).map(([key,value])=>`<div><dt>${key}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>
    </div></div>
    ${row.notes?`<section><h3>我的笔记</h3><p>${esc(row.notes)}</p></section>`:''}
    ${tickets.length?`<section><h3>同名电影票 · 账单实付 ${formatMoney(tickets.reduce((sum,t)=>sum+t.net,0))}</h3>
      ${tickets.map(t=>`<button type="button" class="mv-ticket" data-log-id="${esc(t.id)}"><span>${esc(t.title)}<small>${esc(t.day)}</small></span><strong>${formatMoney(t.net)}</strong></button>`).join('')}</section>`:''}
    ${opts.edit===false?'':`<footer class="dialog-actions">
      <button type="button" class="link-button" data-life-archive="movie" data-life-id="${id}">${row.status==='archived'?'恢复':'归档'}</button>
      ${row.status!=='archived'&&kindOf(row)==='film'?`<button type="button" class="secondary-button" data-movie-ticket="${id}">记票款</button>`:''}
      <button type="button" data-life-edit="movie" data-life-id="${id}" class="secondary-button">编辑</button>
      ${row.status==='wishlist'?`<button type="button" class="primary-button" data-movie-finish="${id}">标记看过</button>`:''}
    </footer>`}
  </div>`;
}

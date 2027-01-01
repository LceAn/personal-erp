import {starterHTML} from './record-scenes.js?v=20270101.12';
import {collectionArt} from './collection-art.js?v=20270101.12';
import {paymentHTML,platformBar,platformDirectory,gameTopups,mountPayments} from './game-payment-view.js?v=20270101.12';
import {steamInfo} from './steam-history.js?v=20270101.12';
import {steamMatches,receiptPanel,receiptGameInfo,sumText,mountReceipts} from './steam-receipts.js?v=20270101.12';
import {purchasePanel} from './purchase-views.js?v=20270101.12';
import {GAME_PLATFORMS,GAME_STATUSES,GAME_OWNERSHIP,GAME_COST_KINDS} from './game-model.js?v=20270101.12';
import {formatMoney,spendingAmount,incomeAmount,refundAmount} from './model.js?v=20270101.12';
import {financeDay} from './recurrence.js?v=20270101.12';
import {previewGameImport,GAME_CSV_TEMPLATE} from './game-import.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const options=(items,value)=>Object.entries(items).map(([v,l])=>`<option value="${esc(v)}" ${v===value?'selected':''}>${esc(l)}</option>`).join('');
const hours=v=>new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1}).format(v||0);
export function gameCostRows(state,reference=new Date()){
 const {links}=steamMatches(state),today=financeDay(reference),ids=new Set((state.games||[]).map(g=>g.id));
 const rows=(state.gameCosts||[]).filter(c=>!c.archived&&ids.has(c.gameID)).map(c=>{
  const log=c.source==='ledger'?state.logs.find(l=>l.id===c.logID):null;
  const valid=c.source!=='ledger'||!!log&&log.kind===(c.costKind==='refund'?'income':'expense');
  const amount=valid?(c.source==='ledger'?(c.costKind==='refund'?incomeAmount(state,log):spendingAmount(state,log)):Number(c.amount)):null;
  const date=c.source==='ledger'?(log?financeDay(log.occurredAt):''):c.date||'';
  const payment=log&&[new Intl.DateTimeFormat('zh-CN',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Shanghai',hourCycle:'h23'}).format(new Date(log.occurredAt)),
   state.accounts.find(a=>a.id===log.entries[0]?.accountID)?.name].filter(Boolean).join(' · ');
  return {...c,payment,...(c.source==='steam'?{logID:links.get(c.orderID)||''}:{}),amount,date,missing:!valid,future:!!date&&date>today,signed:amount===null?0:amount*(c.costKind==='refund'?-1:1)};
 });
 const byLog=new Map(rows.filter(c=>c.source==='ledger'&&!c.missing&&c.costKind!=='refund').map(c=>[c.logID,c]));
 for(const log of state.logs||[]){
  const parent=log.kind==='purchaseRefund'&&byLog.get(log.refundOfID);
  if(!parent)continue;
  const amount=refundAmount(state,log),date=financeDay(log.occurredAt);
  rows.push({id:'refund:'+log.id,gameID:parent.gameID,costKind:'refund',source:'reversal',logID:log.id,amount,date,signed:-amount,future:date>today,note:'原单退款'});
 }
 return rows;
}
export function gameLibrarySummary(state,reference=new Date()){
 const costs=gameCostRows(state,reference),included=costs.filter(c=>!c.missing&&!c.future),games=state.games||[],owned=games.filter(g=>!g.archived&&g.status!=='wishlist');
 const {info}=steamInfo(state);
 const details=games.map(g=>{
   const rows=included.filter(c=>c.gameID===g.id),steam=info.get(g.id),license=steam?.license;
   const hasPrice=rows.some(c=>c.costKind===(g.ownership==='subscription'?'subscription':'purchase')&&!c.refunded);
   const ownership=g.ownership==='paid'&&!hasPrice&&!steam?.known&&['gift','free'].includes(license?.type)?license.type:g.ownership;
   const known=!!(hasPrice||steam?.known||steam?.bundle||['free','gift','shared'].includes(ownership));
   return {...g,known,steam,ownership,purchaseDate:g.purchaseDate||steam?.day||license?.day||'',cost:rows.reduce((n,c)=>n+c.signed,0),costRows:rows,missing:costs.some(c=>c.gameID===g.id&&c.missing)};
 });
 const platforms=Object.entries(GAME_PLATFORMS).map(([id,name])=>({id,name,count:owned.filter(g=>g.platform===id).length,amount:included.filter(c=>games.find(g=>g.id===c.gameID)?.platform===id).reduce((n,c)=>n+c.signed,0)}));
 return {details,costs,included,platforms,total:included.reduce((n,c)=>n+c.signed,0),year:included.filter(c=>c.date.startsWith(financeDay(reference).slice(0,4))).reduce((n,c)=>n+c.signed,0),owned:owned.length,backlog:owned.filter(g=>g.status==='backlog').length,hours:owned.reduce((n,g)=>n+Number(g.hours||0),0),unknown:details.filter(g=>!g.archived&&g.status!=='wishlist'&&!g.known&&!g.steam?.refunded).length,undated:included.filter(c=>!c.date).length};
}
const listIcon='<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h.1M4 12h.1M4 18h.1M9 6h11M9 12h11M9 18h11"/></svg>';
const consoleArt=`<svg class="library-art" viewBox="0 0 240 140" fill="none" aria-hidden="true">
  <g stroke="currentColor" opacity=".22"><circle cx="136" cy="76" r="62"/><circle cx="136" cy="76" r="75"/><circle cx="136" cy="76" r="88"/></g>
  <g transform="rotate(-14 135 70)" stroke="currentColor" stroke-width="2" stroke-linejoin="round">
   <path d="M60 96 67 64Q72 38 95 39l81 1q20 0 26 25l8 35q5 30-17 29-8 0-13-8l-16-21h-57l-18 20q-22 16-29-7Z" fill="#123b43"/>
   <path d="M65 56Q72 32 95 32h81q21 0 27 25l7 35q6 30-16 30-8 0-14-9l-16-20h-57l-18 21q-17 16-28-3c-6-10 0-29 4-55Z" fill="#185157"/>
   <path d="M65 58q10-32 36-25h73q22-1 27 23" stroke="#e2fff4" opacity=".7"/>
   <path d="M78 56h10V46h9v10h10v9H97v10h-9V65H78Z" fill="#0e3941"/>
   <g fill="#0b3941"><circle cx="116" cy="81" r="11"/><circle cx="155" cy="81" r="11"/></g>
   <circle cx="116" cy="81" r="6"/><circle cx="155" cy="81" r="6"/>
   <circle cx="182" cy="48" r="4"/><circle cx="171" cy="59" r="4"/><circle cx="193" cy="59" r="4" fill="#ffda8f" stroke="#ffda8f"/><circle cx="182" cy="70" r="4"/>
   <path d="M121 54h8m13 0h8" stroke-linecap="round"/>
  </g>
  <path d="M42 27v14M35 34h14m164-10v9m-4-5h8" stroke="#ffda8f" stroke-width="2.5" stroke-linecap="round"/>
</svg>`;
function cover(game,enabled){
 const load=enabled&&game.platform==='steam'&&/^[1-9]\d{0,9}$/.test(game.externalID);
 return `<span class="game-cover" aria-hidden="true">${collectionArt(game.title,'game',GAME_PLATFORMS[game.platform]||'')}${load?`<img src="/api/steam/art?appid=${game.externalID}" alt="" loading="lazy" decoding="async">`:''}</span>`;
}
function priceText(g){
 if(g.missing)return '待核对';
 if(g.status==='wishlist')return '尚未获取';
 if(!g.cost&&g.steam?.foreign.size)return sumText(g.steam.foreign);
 if(!g.cost&&g.steam?.bundle)return '套装内含';
 if(!g.cost&&g.steam?.license?.type==='retail'&&!g.known)return '外部激活';
 if(!g.known&&g.steam?.refunded&&!g.cost)return '已退款';
 if(!g.costRows.length&&!g.known)return '价格待补';
 if(!g.cost&&g.steam?.license?.type==='gift'&&g.ownership==='gift')return '获赠 / 通行证';
 if(!g.cost&&['gift','free','shared'].includes(g.ownership))return GAME_OWNERSHIP[g.ownership];
 return (g.known?'':g.costRows.every(c=>['topup','refund'].includes(c.costKind))?'内购 ':'已知 ')+formatMoney(g.cost);
}
function gameTile(g,filters){
 const id=esc(g.id),price=priceText(g),inList=filters.layout==='list';
 const status=g.archived?'已归档':GAME_STATUSES[g.status];
 const cost=price==='价格待补'&&!inList?'':`<span class="game-price">${esc(price)}</span>`;
 return `<article class="game-card">
  <button class="game-open" data-game-detail="${id}" type="button" aria-label="查看 ${esc(g.title)}">
   ${cover(g,filters.covers!==false)}
   <span class="game-caption"><strong title="${esc(g.title)}">${esc(g.title)}</strong>
   <span class="game-subline"><span class="game-device">${esc(GAME_PLATFORMS[g.platform])}${g.ownership==='subscription'?' · 使用权随订阅有效期变化':''}${g.genre?' · '+esc(g.genre):''}</span>${inList?'':cost}</span></span>
   <span class="game-progress" data-status="${esc(g.status)}">${status}</span>
   <span class="game-time">${g.status==='wishlist'?'—':g.hours?hours(g.hours)+' 小时':g.status==='backlog'?'待开玩':'时长未填'}</span>${inList?cost:''}
  </button>
  ${filters.writable===false?'':`<button type="button" class="game-edit" aria-label="编辑 ${esc(g.title)}" data-game-edit="${id}">编辑</button>`}
 </article>`;
}
const shortNumber=value=>new Intl.NumberFormat('zh-CN').format(value);
const amountKnown=d=>d.included.length||d.details.some(g=>!g.steam&&['gift','free','shared'].includes(g.ownership)&&!g.archived&&g.status!=='wishlist');
function headline(d){
 return `<section class="library-head" aria-label="收藏概况">${consoleArt}
  <div><span>已收藏</span><strong>${shortNumber(d.owned)} <small>款</small></strong></div>
  <div><span>累计游玩</span><strong>${hours(d.hours)} <small>小时</small></strong></div>
  <button data-game-tab="purchases" type="button"><span>人民币净开销</span><strong>${amountKnown(d)?formatMoney(d.total):'<small>待补充</small>'}</strong></button>
 </section>`;
}
const statuses={all:'全部',playing:'正在玩',backlog:'待开玩',completed:'已通关',wishlist:'愿望单',paused:'暂放',dropped:'已搁置',archived:'已归档',unknown:'待补价格'};
const matchesStatus=(g,key)=>key==='archived'?g.archived:!g.archived&&(key==='all'||(key==='unknown'?!g.known&&!g.steam?.refunded&&g.status!=='wishlist':key===g.status));
const normalize=value=>String(value||'').normalize('NFKC').toLowerCase().trim();
function filterLibrary(d,{query='',platform='all',status='all',sort='recent',page=1}){
 const terms=normalize(query).split(/\s+/);
 const base=d.details.filter(g=>(platform==='all'||g.platform===platform)&&
   terms.every(word=>!word||normalize([g.title,g.genre,g.notes,GAME_PLATFORMS[g.platform],g.externalID].join(' ')).includes(word)));
 const rows=base.filter(g=>matchesStatus(g,status));
 const compare={cost:(a,b)=>Number(Boolean(b.known||b.costRows.length))-Number(Boolean(a.known||a.costRows.length))||b.cost-a.cost,
  hours:(a,b)=>b.hours-a.hours,title:(a,b)=>a.title.localeCompare(b.title,'zh-CN'),recent:(a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt))};
 rows.sort(compare[sort]||compare.recent);
 const size=40,pages=Math.max(1,Math.ceil(rows.length/size));
 page=Math.min(Math.max(1,Math.floor(Number(page)||1)),pages);
 return {base,count:rows.length,page,pages,rows:rows.slice((page-1)*size,page*size)};
}
function libraryResults(d,filters){
 const {base,count,rows,page,pages}=filterLibrary(d,filters),status=filters.status||'all';
 const chips=Object.entries(statuses).map(([key,label])=>{
   const n=base.filter(g=>matchesStatus(g,key)).length;
   if(!['all',status].includes(key)&&(!n||key==='unknown'&&n===base.length))return '';
   return `<button type="button" data-game-status="${key}" aria-pressed="${key===status}">${label} <span>${n}</span></button>`;
 }).join('');
 const filtered=status!=='all'||(filters.platform||'all')!=='all'||filters.query?.trim();
 const none=`<div class="game-blank">${uiIcon('game')}<h3>${filtered?'没有符合条件的游戏':'游戏库还是空的'}</h3>
   ${filtered&&filters.platform!=='all'&&filters.writable!==false?'<button class="secondary-button" data-game-add>新增此平台游戏</button>':''}
   ${filtered?'<button class="secondary-button" data-clear-games>清空筛选</button>':filters.writable===false?'':'<p>从 Steam、Epic 或清单导入，也可以手动新增。</p><button class="secondary-button" data-game-tab="accounts">连接游戏平台</button>'}</div>`;
 const paging=pages>1?`<div class="game-pager"><button class="secondary-button" data-game-page="${page-1}" ${page===1?'disabled':''}>上一页</button>
   <select aria-label="选择游戏库页码" data-game-jump>${Array.from({length:pages},(_,i)=>`<option value="${i+1}" ${page===i+1?'selected':''}>第 ${i+1} / ${pages} 页</option>`).join('')}</select>
   <button class="secondary-button" data-game-page="${page+1}" ${page===pages?'disabled':''}>下一页</button></div>`:'';
 return `<div class="library-scopes" role="group" aria-label="按游玩进度筛选">${chips}</div>
   <span class="sr-only" role="status">筛选到 ${count} 款游戏</span>
   ${rows.length?`<div class="game-grid ${filters.layout==='list'?'as-list':''}">${rows.map(g=>gameTile(g,filters)).join('')}</div>`:none}
   ${paging}`;
}
export function gamesHTML(state,filters={}){
 const d=gameLibrarySummary(state),{platform='all',sort='recent',layout='grid'}=filters;
 if(!d.details.length)return starterHTML({tone:'game',title:'建立你的游戏库',note:'按平台收好游戏、游玩进度与购买记录。之后可以把内购或订单关联到账本。',
   heading:'选择收录方式',options:[
     {icon:'game',label:'手动添加',hint:'主机、电脑和移动游戏',attrs:'data-game-add'},
     {icon:'incoming',label:'导入已有清单',hint:'上传 CSV 或粘贴清单',attrs:'data-game-import'},
     {icon:'globe',label:'连接游戏平台',hint:'查看 Steam、Epic 同步选项',attrs:'data-game-tab="accounts"'}
   ]});
 return headline(d)+platformBar(d,platform)+`<div class="library-controls">
  <label class="game-search">${uiIcon('search')}<input type="search" data-game-search placeholder="搜游戏、类型、笔记或 ID" aria-label="搜索游戏" value="${esc(filters.query)}"></label>
  <select data-game-platform aria-label="游戏平台">${options({all:'全部平台',...GAME_PLATFORMS},platform)}</select>
  <select data-game-sort aria-label="游戏排序">${options({recent:'最近更新',cost:'开销最高',hours:'游玩最久',title:'按名称'},sort)}</select>
  <div class="game-switch" role="group" aria-label="收藏布局">${['grid','list'].map((id,i)=>`<button data-game-layout="${id}" aria-pressed="${layout===id}" aria-label="${i?'列表':'封面墙'}" title="${i?'列表':'封面墙'}">${i?listIcon:uiIcon('grid')}</button>`).join('')}</div>
 </div><div class="library-results">${libraryResults(d,filters)}</div>`;
}
function spendingHTML(state,writable){
 const d=gameLibrarySummary(state),byID=new Map(d.details.map(g=>[g.id,g]));
 const costs=d.costs.slice().sort((a,b)=>b.date.localeCompare(a.date));
 const costRows=costs.map(c=>{
  const game=byID.get(c.gameID);
  return `<button type="button" data-game-detail="${esc(c.gameID)}"><span><b>${esc(game.title)}</b><small>${esc(GAME_PLATFORMS[game.platform])} · ${esc(GAME_COST_KINDS[c.costKind])} · ${c.source==='steam'?(c.logID?'Steam · 已关联':'Steam 订单'):c.source==='ledger'?'关联账本':c.source==='reversal'?'原单退款':'历史补录'}</small></span>
    <span><b>${c.missing?'待核对':(c.costKind==='refund'?'−':'')+formatMoney(c.amount)}</b><small>${c.date||'日期未填'}${c.future?' · 未来':' '}</small></span></button>`;
 }).join('');
 const max=Math.max(1,...d.platforms.map(p=>Math.abs(p.amount)));
 const platforms=d.platforms.filter(p=>p.count||p.amount).map(p=>`<div class="library-share"><span>${esc(p.name)} · ${p.count} 款</span><b>${d.included.some(c=>byID.get(c.gameID)?.platform===p.id)?formatMoney(p.amount):'暂无金额'}</b><i style="--share:${100*Math.abs(p.amount)/max}%"></i></div>`).join('');
 return `<section class="game-money card"><div class="game-money-totals">
   <div><small>人民币净开销</small><strong>${amountKnown(d)?formatMoney(d.total):'待补充'}</strong></div>
   <div><small>本年已记录</small><strong>${d.included.some(c=>c.date)?formatMoney(d.year):'—'}</strong></div>
   <button data-game-missing><small>待补价格</small><strong>${d.unknown} 款</strong></button></div>
   <p>统计已归入游戏的人民币成交金额，扣除退款。外币和送礼单列，已关联的流水只算一次。</p></section>
   ${gameTopups(d)}
   ${receiptPanel(state,writable)}
   <div class="game-money-columns"><section class="card"><h3>开销明细</h3><div class="game-ledger">${costRows||`<div class="game-blank">${uiIcon('wallet')}<h3>还没有登记游戏开销</h3><p>选择一款游戏，关联已有流水或补录历史金额。</p>${writable?'<button data-game-tab="library" class="secondary-button">选择游戏</button>':''}</div>`}</div></section>
   <section class="card"><h3>平台分布</h3>${platforms||'<p>暂无收藏</p>'}</section></div>
   ${purchasePanel(state,'game')||''}`;
}
const genres={'':'暂不分类','角色扮演':'角色扮演','动作':'动作','冒险':'冒险','策略':'策略','模拟':'模拟','射击':'射击','竞速':'竞速','体育':'体育','休闲':'休闲','其他':'其他'};
export function gameFormHTML(item={},platform='steam'){
 const field=(label,control,full=false)=>`<label class="${full?'span-two':''}">${label}${control}</label>`;
 const input=(key,type='text',extra='')=>`<input name="${key}" type="${type}" value="${esc(item[key]??'')}" ${extra}>`;
 const select=(key,items,initial='')=>`<select name="${key}">${options(items,item[key]||initial)}</select>`;
 const genresForItem=item.genre&&!Object.hasOwn(genres,item.genre)?{...genres,[item.genre]:item.genre}:genres;
 const gameName=input('title','text','required maxlength="200" placeholder="输入游戏名称" autocomplete="off"');
 const optionalID=input('externalID','text','maxlength="120" placeholder="可选，用于同步时识别同一款游戏"');
 return `<input type="hidden" name="gameID" value="${esc(item.id)}">
  <div class="form-grid">
   ${field('游戏名称',gameName,true)}
   ${field('游戏平台',select('platform',GAME_PLATFORMS,platform))}
   ${field('游玩进度',select('status',GAME_STATUSES,'backlog'))}
   ${field('获取方式',select('ownership',GAME_OWNERSHIP,'paid'))}
   ${field('获取日期',input('purchaseDate','date','min="1900-01-01"'))}
   ${field('通关日期',input('finishedAt','date','min="1900-01-01"'))}
   ${item.id?'':field('购入金额（元）',input('purchasePrice','number','min="0" max="1000000000" step="0.01" placeholder="未知或已记账请留空"'),true)}
  </div>
  <p class="game-form-note" data-game-form-note></p>
  <details class="game-extra" ${item.id?'open':''}><summary>游玩时长、评分和笔记</summary>
   <div class="form-grid">${field('累计小时',input('hours','number','min="0" max="1000000" step="0.01"'))}
    ${field('评分（0–10）',input('rating','number','min="0" max="10" step="0.01"'))}
    ${field('游戏类型',select('genre',genresForItem))}
    ${field('平台游戏 ID',optionalID)}
    ${field('我的笔记',`<textarea name="notes" maxlength="6000" rows="3" placeholder="记录进度、玩法或下次想尝试的内容">${esc(item.notes)}</textarea>`,true)}
   </div>
  </details>`;
}

 export function accountsHTML(list){
  const when=v=>v?new Date(v).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}):'从未同步';
  const num=v=>new Intl.NumberFormat('zh-CN').format(Math.round(Number(v)||0));
  const card=a=>{
   const level=Number(a.level)||0,hours=Number(a.lastHours)||0;
   const name=esc(a.displayName||a.label||'未命名账号');
   const initial=esc(Array.from(a.displayName||a.label||'S')[0]);
   return `<article class="account-card"><header class="account-top"><div class="account-avatar"><span>${initial}</span></div><div class="account-ident"><strong title="${name}">${name}</strong><span>${a.label?esc(a.label)+' · ':''}${a.platform==='steam'?'Steam':esc(a.platform)}</span></div>${level?`<b class="account-level">Lv.${level}</b>`:''}</header><dl class="account-stats"><div><dt>游戏</dt><dd>${num(a.lastCount)}<em> 款</em></dd></div><div><dt>总时长</dt><dd>${num(hours)}<em> h</em></dd></div><div><dt>上次同步</dt><dd class="is-when">${esc(when(a.lastSyncAt))}</dd></div></dl><p class="account-secret">SteamID ${esc(a.steamID||'—')} · ${esc(a.secretHint||'未配置密钥')}</p><footer class="account-tools"><label class="account-auto"><input type="checkbox" data-acc-auto="${esc(a.id)}" ${a.autoSync?'checked':''} />自动同步</label><select data-acc-interval="${esc(a.id)}" aria-label="同步间隔">${[1,6,12,24,72].map(h=>`<option value="${h}" ${Number(a.intervalHours)===h?'selected':''}>每 ${h} 小时</option>`).join('')}</select><button class="secondary-button" data-acc-sync="${esc(a.id)}">立即同步</button><button class="link-button" data-acc-del="${esc(a.id)}">移除</button></footer></article>`;
  };
  return `<div class="game-sync-bar"><div><h3>单次同步</h3><p>同步 Steam 时保留手动进度和价格，时长只增不减。Epic 仅添加新游戏。</p></div>
   <button class="secondary-button" data-steam-sync>同步 Steam 游戏库</button><button class="secondary-button" data-open-receipts>同步购买记录</button><button class="secondary-button" data-epic-sync>Epic 同步</button></div>
   <h3>自动同步 · Steam</h3><div class="account-grid">${list.map(card).join('')}</div>
   <details class="account-add" ${list.length?'':'open'}><summary>添加 Steam 账号</summary><div class="account-form">
    <input id="acc-label" type="text" placeholder="账号备注（可选）" aria-label="账号备注" />
    <input id="acc-id" type="text" placeholder="SteamID 或自定义 ID" aria-label="SteamID" autocomplete="off" />
    <input id="acc-key" type="password" autocomplete="off" placeholder="Steam API Key" aria-label="API Key" />
    <button class="primary-button" id="acc-save">接入</button></div>
    <small>自动同步需要在服务器保留凭据。移除账号后已导入的游戏仍会保留。</small><p id="acc-status" class="form-error" role="alert"></p></details>`;
 }

export function createGamesUI({confirmAction,getDefaultSort=()=>'recent',getLayout=()=>'grid',getCovers=()=>true,saveLayout=()=>{},refresh=async()=>{},writable=()=>true,getState,getOwner,isReady,commitRecord,onChange,notify,viewLog}){
 const $=s=>document.querySelector(s);
 let paymentGroup='',owner='',filters={},selected='',preview=null,busy=false,searchTimer,tab='library';
 const reset=()=>{
   clearTimeout(searchTimer);
   filters={platform:'all',status:'all',query:'',sort:getDefaultSort(),page:1};
   tab='library';preview=null;selected='';paymentGroup='';
   for(const id of ['steam-history-dialog','game-dialog','game-detail-dialog','game-cost-dialog','game-import-dialog','steam-sync-dialog','epic-sync-dialog'])$('#'+id)?.close();
 };
 const viewFilters=()=>({...filters,layout:getLayout(),covers:getCovers(),writable:writable()});
 const render=()=>{
  clearTimeout(searchTimer);
  if(owner!==getOwner()){owner=getOwner();reset();}
  const tabs=Object.entries({library:'我的收藏',purchases:'游戏开销',payments:'账单匹配',accounts:'平台与同步'}).map(([id,title])=>
    `<button type="button" data-game-tab="${id}" aria-pressed="${tab===id}">${title}</button>`).join('');
  let body;
  if(tab==='payments')body=paymentHTML(getState(),writable(),paymentGroup);
  else if(tab==='accounts')body=platformDirectory(getState())+(writable()?'<div id="games-accounts" class="accounts-panel"><p class="muted">正在读取账号…</p></div>':'<p>当前账本只读。</p>');
  else if(tab==='purchases')body=spendingHTML(getState(),writable());
  else body=gamesHTML(getState(),viewFilters());
  $('#games-content').innerHTML=`<header class="game-nav"><div class="view-subtabs" role="group" aria-label="游戏分区">${tabs}</div>
    ${writable()&&tab!=='purchases'&&(tab!=='library'||getState().games?.length)?`<button type="button" data-game-import class="secondary-button">${uiIcon('incoming')}导入清单</button>`:''}</header>`+body;
  if(tab==='accounts'&&writable())loadAccounts();
 };
 const results=()=>{
  clearTimeout(searchTimer);
  const target=$('.library-results');
  if(!target||tab!=='library')return;
  target.innerHTML=libraryResults(gameLibrarySummary(getState()),viewFilters());
 };
 const pageTo=n=>{
  filters.page=Math.max(1,Number(n)||1);results();
  $('.library-controls')?.scrollIntoView({block:'start'});
 };
 document.addEventListener('click',e=>{if(e.target.closest('#steam-sync-run')){e.preventDefault();runSteamSync();}});
 const open=(id)=>{if(!isReady()){notify('账本尚未载入，请先重试连接','error');return false;}$('#'+id).showModal();return true;};
 mountPayments({getState,writable,notify,commitRecord,done(){onChange();render();}});
 mountReceipts({confirmAction,getOwner,getState,writable,open,commitRecord,notify,done(){tab='purchases';onChange();render();}});
 const renderDetail=()=>{
  const state=getState(),g=state.games.find(g=>g.id===selected);if(!g){$('#game-detail-dialog').close();return;}
  const d=gameLibrarySummary(state),row=d.details.find(r=>r.id===selected),costs=d.costs.filter(c=>c.gameID===selected&&(c.source!=='steam'||c.refunded||c.costKind==='refund')),removed=(state.gameCosts||[]).filter(c=>c.gameID===selected&&c.archived);
  const edit=writable(),wish=g.status==='wishlist',id=esc(g.id);
  $('#game-detail-title').textContent=g.title;
  $('#game-detail-body').innerHTML=`<div class="game-feature">
   ${cover(g,getCovers())}
   <div><b>${esc(GAME_PLATFORMS[g.platform])} · ${esc(GAME_STATUSES[g.status])}</b><p>${[g.genre,!wish&&(row.steam?.license?.type==='retail'&&!row.known?'外部激活':GAME_OWNERSHIP[row.ownership]),row.purchaseDate,g.finishedAt&&'通关 '+g.finishedAt].filter(Boolean).map(esc).join(' · ')}</p>
   <div class="game-detail-values"><span>时长<b>${hours(g.hours)} h</b></span><span>已知净开销<b>${priceText(row)}</b></span>
   ${g.rating?`<span>评分<b>${g.rating} / 10</b></span>`:''}</div></div></div>
   ${g.notes?`<p class="game-notes">${esc(g.notes)}</p>`:''}
   ${receiptGameInfo(row,steamMatches(state).links)}
   ${!wish?`<div class="game-detail-toolbar"><h3>${row.steam?.entries.length?'其他开销':'开销明细'}</h3>${edit?'<button class="secondary-button" data-game-link>关联流水</button><button class="primary-button" data-game-cost-add>补录开销</button>':''}</div>
   <div class="game-cost-list">${costs.map(c=>`<article><div><strong>${GAME_COST_KINDS[c.costKind]}</strong><small>${c.source==='steam'?(c.logID?'Steam · 已关联':'Steam 订单'):c.source==='ledger'?'关联账本':c.source==='reversal'?'原单退款':'历史补录'} · ${c.date||'日期未填'}${c.payment?' '+esc(c.payment):''}${c.future?' · 未来日期暂不计入':''}</small>${c.note?`<p>${esc(c.note)}</p>`:''}${c.missing?'<p class="tone-red">原流水已不存在，请重新关联</p>':''}</div>
    <b>${c.missing?'待核对':(c.costKind==='refund'?'−':'')+formatMoney(c.amount)}</b><div>${edit&&!['steam','reversal'].includes(c.source)?`<button class="link-button" data-game-cost-edit="${esc(c.id)}">编辑</button><button class="link-button danger-text" data-game-cost-remove="${esc(c.id)}">移除</button>`:''}${c.logID&&!c.missing?`<button class="link-button" data-game-view-log="${esc(c.logID)}">查看流水</button>`:''}</div></article>`).join('')||(row.steam?.entries.length?'':'<p class="muted">暂无开销。已记账的购买可直接关联，补录历史价格不会再次扣款。</p>')}</div>`:''}
   ${removed.length&&edit?`<details class="game-removed"><summary>已移除的开销（${removed.length}）</summary>${removed.map(c=>`<p>${GAME_COST_KINDS[c.costKind]} <button class="link-button" data-game-cost-restore="${esc(c.id)}">恢复</button></p>`).join('')}</details>`:''}
   ${edit?`<div class="game-detail-footer"><button class="link-button" data-game-archive="${id}">${g.archived?'恢复游戏':'归档游戏'}</button><button class="secondary-button" data-game-edit="${id}">编辑资料</button></div>`:''}`;
 };
 const syncCostForm=()=>{
  const form=$('#game-cost-form'),ledger=form.elements.source.value==='ledger',refund=form.elements.costKind.value==='refund';
  form.querySelector('[data-cost-ledger]').hidden=!ledger;form.querySelector('[data-cost-history]').hidden=ledger;
  form.elements.amount.disabled=ledger;form.elements.date.disabled=ledger;form.elements.logID.disabled=!ledger;
  form.elements.amount.required=!ledger;form.elements.logID.required=ledger;
  if(!ledger)return;
  const state=getState(),currentID=form.elements.costID.value;
  const linked=new Set(state.gameCosts.filter(c=>!c.archived&&c.id!==currentID).map(c=>c.logID));
  for(const id of steamMatches(state).links.values())linked.add(id);
  const prior=form.elements.logID.value||form.dataset.originalLog||'';
  const terms=normalize(form.querySelector('[data-game-log-search]').value).split(/\s+/);
  const valid=[];
  for(const l of state.logs){
    if(l.kind!==(refund?'income':'expense')||linked.has(l.id))continue;
    const amount=refund?incomeAmount(state,l):spendingAmount(state,l);
    if(amount<=0)continue;
    const day=financeDay(l.occurredAt);
    if(!terms.every(q=>!q||normalize([l.title,l.counterparty,l.category,l.memo,day,amount.toFixed(2)].join(' ')).includes(q)))continue;
    valid.push({id:l.id,title:l.title,amount,day});
  }
  const visible=valid.slice(0,100);
  const match=valid.find(l=>l.id===prior);
  if(match&&!visible.includes(match))visible.unshift(match);
  form.querySelector('[data-game-log-count]').textContent=valid.length?'找到 '+valid.length+' 笔'+(valid.length>100?'，显示最近 100 笔，请继续缩小范围。':''):'没有匹配的未关联流水';
  form.elements.logID.innerHTML='<option value="">选择实际付款记录</option>'+visible.map(l=>`<option value="${esc(l.id)}" ${l.id===prior?'selected':''}>${esc(l.title)} · ${l.day} · ${formatMoney(l.amount)}</option>`).join('');
 };

 const openCost=(source='historical',id='')=>{
  const game=getState().games.find(g=>g.id===selected);
  $('#game-cost-title').textContent=game.title+' · '+(id?'编辑开销':'登记开销');
  const c=getState().gameCosts.find(c=>c.id===id)||{};$('#game-cost-form').reset();const form=$('#game-cost-form');form.elements.costID.value=id;form.elements.source.value=c.source||source;form.elements.costKind.value=c.costKind||(game.ownership==='subscription'?'subscription':['mobile','googleplay','ios'].includes(game.platform)?'topup':['free','gift','shared'].includes(game.ownership)||getState().gameCosts.some(r=>r.gameID===selected&&!r.archived&&r.costKind==='purchase')?'dlc':'purchase');form.elements.amount.value=c.amount??'';form.elements.date.value=c.date||'';form.elements.note.value=c.note||'';form.dataset.originalLog=c.logID||'';$('#game-cost-error').textContent='';syncCostForm();open('game-cost-dialog');
 };
 const syncGameForm=()=>{
  const form=$('#game-form'),f=form.elements,wish=f.status.value==='wishlist',completed=f.status.value==='completed';
  const free=['gift','free','shared'].includes(f.ownership.value);
  const show=(input,active)=>{if(input){input.disabled=!active;input.closest('label').hidden=!active;}};
  show(f.finishedAt,completed);f.finishedAt.required=completed;
  show(f.ownership,!wish);show(f.purchaseDate,!wish);show(f.purchasePrice,!wish&&!free);
  form.querySelector('[data-game-form-note]').textContent=wish?'愿望单不计入已收藏和开销。':
    f.gameID.value?'修改开销请打开游戏详情，已有价格和流水会保留。':
    free?'本体按免费处理。后续的扩展包或游戏内消费可单独登记。':
    '填入金额仅补录历史开销。已经记过账的购买，请保存后关联原流水。';
 };
 const openGame=id=>{const item=getState().games.find(g=>g.id===id)||{};$('#game-form-body').innerHTML=gameFormHTML(item,filters.platform==='all'?'steam':filters.platform);$('#game-form-title').textContent=item.id?'编辑游戏':'新增游戏';$('#game-error').textContent='';syncGameForm();open('game-dialog');};
 const renderPreview=()=>{
  const p=preview;$('#game-import-preview').innerHTML=!p?'':`<div class="game-import-counts"><strong>${p.rows.length} 款可导入</strong><span>${p.duplicates.length} 款重复跳过</span><span>${p.errors.length} 行需修正</span></div><p>只新增可导入行，不覆盖已有价格、状态和笔记。Steam 清单缺少购买价时保留“待补”。</p>${p.rows.slice(0,8).map(r=>`<div class="game-import-row"><strong>${esc(r.title)}</strong><span>${GAME_PLATFORMS[r.platform]} · ${r.purchasePrice===null||r.purchasePrice===undefined?'价格待补':formatMoney(r.purchasePrice)}</span></div>`).join('')}${p.rows.length>8?`<small>另有 ${p.rows.length-8} 款</small>`:''}${p.errors.length?`<details open><summary>需要修正的行</summary>${p.errors.slice(0,20).map(e=>`<p class="tone-red">第 ${e.line} 行 ${esc(e.title)}：${esc(e.message)}</p>`).join('')}</details>`:''}`;$('#confirm-game-import').disabled=!p?.rows.length||busy;
 };

 // Steam 同步：只做两件事——调服务端代理拿库、把结果喂给既有的 gameImport。
 // 凭据仅存本机 localStorage；服务端不落库，也不写进账本。
 function openSteamSync(){
  if(!isReady())return notify('账本尚未载入，请先重试连接','error');
  let saved={};try{saved=JSON.parse(localStorage.getItem('erp.steam')||'{}');}catch(_){}
  $('#steam-api-key').value=saved.key||'';$('#steam-remember').checked=Boolean(saved.key);
  $('#steam-id').value=saved.steamid||'';
  $('#steam-sync-status').textContent='';
  open('steam-sync-dialog');
 }
 // Epic：登录在官方页面完成，我们只接收授权码换令牌，再拉库。
 // ── 账号台账：多平台多账号，服务端存凭据（不回传明文），支持自动同步 ──
 async function loadAccounts(){
  const host=$('#games-accounts');if(!host)return;
  try{
   const res=await fetch('/api/accounts',{cache:'no-store'});
   const data=await res.json();
   if(!res.ok)throw new Error(data.error||'读取失败');
   host.innerHTML=accountsHTML(data.accounts||[]);
  }catch(err){host.innerHTML=`<div class="life-empty"><h3>账号读取失败</h3><p>${esc(err.message)}</p></div>`;}
 }
 async function saveAccount(){
  const status=$('#acc-status'),btn=$('#acc-save');
  const label=$('#acc-label').value.trim(),steamID=$('#acc-id').value.trim(),steamKey=$('#acc-key').value.trim();
  if(!steamID||!steamKey)return status.textContent='SteamID 和 API Key 都要填';
  btn.disabled=true;status.textContent='正在校验并保存…';
  try{
   const res=await fetch('/api/accounts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({platform:'steam',label,steamID,steamKey})});
   const data=await res.json();
   if(!res.ok)throw new Error(data.error||'保存失败');
   status.textContent='';await loadAccounts();notify('账号已接入');
  }catch(err){status.textContent=err.message;}
  finally{btn.disabled=false;}
 }
 async function syncAccount(id){
  try{
   const res=await fetch('/api/accounts/sync',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(id?{id}:{})});
   const data=await res.json();
   if(!res.ok)throw new Error(data.error||'同步失败');
   const total=(data.results||[]).reduce((n,r)=>n+r.added,0);
   await refresh();
   notify(`同步完成：新增 ${total} 款`);
  }catch(err){notify(err.message,'error');}
 }
 async function removeAccount(id){
  const scope=getOwner();
  if(!writable()||!await confirmAction({title:'移除游戏平台账号？',text:'移除后会停止自动同步，已导入的游戏会保留。',confirmLabel:'移除账号',danger:true})||scope!==getOwner()||!writable())return;
  try{
    const res=await fetch(`/api/accounts?id=${encodeURIComponent(id)}`,{method:'DELETE'});
    if(!res.ok)throw Error();
    if(scope===getOwner()){await loadAccounts();notify('已移除账号');}
  }catch{notify('移除失败，请检查连接后重试','error');}
 }
 document.addEventListener('change',async e=>{
  const auto=e.target.closest('[data-acc-auto]'),interval=e.target.closest('[data-acc-interval]');
  if(!auto&&!interval)return;
  const id=(auto||interval).dataset.accAuto||(auto||interval).dataset.accInterval;
  const body={id};
  if(auto)body.autoSync=auto.checked;
  if(interval)body.intervalHours=Number(interval.value);
  const control=auto||interval;
  control.disabled=true;
  try{
   const response=await fetch('/api/accounts',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
   if(!response.ok)throw Error('同步设置未保存');
   notify('同步设置已更新');
  }catch{notify('无法保存同步设置，请检查连接','error');await loadAccounts();}
  finally{control.disabled=false;}
 });
 document.addEventListener('click',e=>{
  const save=e.target.closest('#acc-save'),sync=e.target.closest('[data-acc-sync]'),del=e.target.closest('[data-acc-del]');
  if(save)return saveAccount();
  if(sync){sync.disabled=true;syncAccount(sync.dataset.accSync).finally(()=>{sync.disabled=false;});return;}
  if(del)return removeAccount(del.dataset.accDel);
 });
 async function openEpicSync(){
  if(!isReady())return notify('账本尚未载入，请先重试连接','error');
  $('#epic-code').value='';$('#epic-sync-status').textContent='';
  try{
   const res=await fetch('/api/epic/login-url',{cache:'no-store'});
   const data=await res.json();
   if(!res.ok)return notify('暂时无法连接 Epic 同步服务','error');
   if(!data.url)return notify('请管理员先设置 EPIC_CLIENT_SECRET 并重启服务','error');
   $('#epic-login-link').href=data.url;
  }catch(_){}
  open('epic-sync-dialog');
 }
 function extractEpicCode(raw){
  const text=String(raw||'').trim();
  if(!text)return '';
  try{const j=JSON.parse(text);return j.authorizationCode||j.code||'';}catch(_){}
  const m=text.match(/"authorizationCode"\s*:\s*"([^"]+)"/);
  return m?m[1]:text;
 }
 async function runEpicSync(useCached){
  const status=$('#epic-sync-status'),button=$('#epic-sync-run'),refresh=$('#epic-refresh');
  button.disabled=true;refresh.disabled=true;status.textContent=useCached?'正在用已保存的登录态拉取…':'正在换取令牌并拉取游戏库…';
  try{
   let data;
   if(useCached){
    const res=await fetch('/api/epic/library',{cache:'no-store'});data=await res.json();
    if(!res.ok)throw new Error(data.error||'没有可用的登录态，请重新获取授权码');
   }else{
    const code=extractEpicCode($('#epic-code').value);
    if(!code)throw new Error('请先粘贴授权码');
    const res=await fetch('/api/epic/sync',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code})});
    data=await res.json();
    if(!res.ok)throw new Error(data.error||'Epic 同步失败');
   }
   if(!data.games?.length)throw new Error('这个账号没有返回任何游戏');
   status.textContent=`拿到 ${data.count} 款，正在写入…`;
   await commitRecord({recordType:'gameImport',rows:data.games});
   $('#epic-sync-dialog').close();onChange();
   notify(`已同步 Epic：${data.count} 款游戏，重复的自动跳过`);
  }catch(err){status.textContent=err.message||'同步失败';}
  finally{button.disabled=false;refresh.disabled=false;}
 }
 async function runSteamSync(){
  const key=$('#steam-api-key').value.trim(),steamid=$('#steam-id').value.trim(),status=$('#steam-sync-status'),button=$('#steam-sync-run');
  if(!key||!steamid){status.textContent='请先填写 API Key 和 SteamID64';return;}
  button.disabled=true;status.textContent='正在从 Steam 拉取游戏库…';
  try{
   const res=await fetch('/api/steam/library',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({key,steamid})});
   const data=await res.json();
   if(!res.ok)throw new Error(data.error||'同步失败');
   if(!data.games.length)throw new Error('这个账号没有返回任何游戏，请确认资料页「游戏详情」是公开的');
   status.textContent=`拿到 ${data.count} 款、共 ${data.totalHours} 小时，正在写入…`;
   await commitRecord({recordType:'gameImport',rows:data.games,refreshSteam:true});
   if($('#steam-remember').checked)localStorage.setItem('erp.steam',JSON.stringify({key,steamid}));
   else localStorage.removeItem('erp.steam');
   $('#steam-api-key').value='';$('#steam-sync-dialog').close();
   onChange();
   notify(`Steam 已同步 ${data.count} 款，已有游戏只更新更长的游玩时长`);
  }catch(err){status.textContent=err.message||'同步失败';}
  finally{button.disabled=false;}
 }
 document.addEventListener('click',async e=>{
  const target=e.target.closest('button');if(!target)return;
  if(target.hasAttribute('data-close-game'))return $('#'+target.dataset.closeGame).close();
  if(target.hasAttribute('data-game-add')&&writable())return openGame('');
  if(target.hasAttribute('data-steam-sync'))return openSteamSync();
  if(target.hasAttribute('data-epic-sync'))return openEpicSync();
  if(target.id==='epic-sync-run')return runEpicSync(false);
  if(target.id==='epic-refresh')return runEpicSync(true);
  if(target.dataset.gameGroup){
    const platform=target.dataset.gameGroup;
    filters={...filters,platform:tab==='library'&&filters.platform===platform?'all':platform,page:1,status:'all',query:''};
    tab='library';return render();
  }
  if(target.dataset.paymentGroup){paymentGroup=target.dataset.paymentGroup;return render();}
  if(target.dataset.gameTab){tab=target.dataset.gameTab;paymentGroup='';return render();}
  if(target.dataset.gamePage)return pageTo(target.dataset.gamePage);
  if(target.hasAttribute('data-clear-games')||target.hasAttribute('data-game-missing')){
    tab='library';filters={...filters,query:'',platform:'all',page:1,status:target.hasAttribute('data-game-missing')?'unknown':'all'};return render();
  }
  if(target.dataset.gameLayout){
    saveLayout(target.dataset.gameLayout);
    for(const button of document.querySelectorAll('[data-game-layout]'))button.setAttribute('aria-pressed',String(button===target));
    return results();
  }
  if(target.dataset.gameStatus){
    filters.status=target.dataset.gameStatus;filters.page=1;results();
    const active=$('[data-game-status][aria-pressed=true]');
    active?.focus({preventScroll:true});
    active?.scrollIntoView({block:'nearest',inline:'nearest'});
    return;
  }
  if(target.dataset.gameEdit)return openGame(target.dataset.gameEdit);
  if(target.dataset.gameDetail)return showDetail(target.dataset.gameDetail);
  if(target.hasAttribute('data-game-cost-add'))return openCost();
  if(target.hasAttribute('data-game-link'))return openCost('ledger');
  if(target.dataset.gameCostEdit)return openCost('',target.dataset.gameCostEdit);
  if(target.dataset.gameViewLog){$('#game-detail-dialog').close();return viewLog(target.dataset.gameViewLog);}
  if(target.dataset.gameArchive||target.dataset.gameCostRemove||target.dataset.gameCostRestore){target.disabled=true;try{
   const game=target.dataset.gameArchive,id=game||target.dataset.gameCostRemove||target.dataset.gameCostRestore;
   await commitRecord({recordType:game?'gameArchive':'gameCostArchive',id,archived:game?!getState().games.find(g=>g.id===id)?.archived:!!target.dataset.gameCostRemove});onChange();renderDetail();notify('已更新，可恢复');
  }catch(err){notify(err.message,'error');}finally{target.disabled=false;}return;}
  if(target.hasAttribute('data-game-import')){preview=null;$('#game-import-text').value='';$('#game-import-file').value='';$('#game-import-error').textContent='';renderPreview();return open('game-import-dialog');}
  if(target.hasAttribute('data-game-template')){const url=URL.createObjectURL(new Blob(['\uFEFF'+GAME_CSV_TEMPLATE],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='游戏库导入模板.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return;}
  if(target.hasAttribute('data-game-preview')){try{preview=previewGameImport(getState(),$('#game-import-text').value);$('#game-import-error').textContent='';}catch(err){preview=null;$('#game-import-error').textContent=err.message;}return renderPreview();}
  if(target.id==='confirm-game-import'&&preview?.rows.length&&!busy){busy=true;renderPreview();try{const count=preview.rows.length;await commitRecord({recordType:'gameImport',rows:preview.rows});$('#game-import-dialog').close();preview=null;onChange();notify(`已导入 ${count} 款游戏，未新增账本支出`);}catch(err){$('#game-import-error').textContent=err.message;}finally{busy=false;renderPreview();}}
 });
 document.addEventListener('change',async e=>{
  if(e.target.matches('[data-game-platform]')){filters.platform=e.target.value;filters.page=1;filters.status='all';render();}
  if(e.target.matches('[data-game-jump]'))pageTo(e.target.value);
  if(e.target.matches('[data-game-sort]')){filters.sort=e.target.value;filters.page=1;results();}
  if(e.target.closest('#game-cost-form')&&['source','costKind'].includes(e.target.name))syncCostForm();
  if(e.target.closest('#game-form')&&['status','ownership'].includes(e.target.name))syncGameForm();
  if(e.target.id==='game-import-file'){
   const file=e.target.files[0];if(!file)return;preview=null;renderPreview();
   if(file.size>2*1024*1024){$('#game-import-error').textContent='文件不能超过 2 MB';return;}
   try{$('#game-import-text').value=await file.text();$('#game-import-error').textContent='文件已读取，请预览后确认';}catch{$('#game-import-error').textContent='读取文件失败';}
  }
 });
 const search=e=>{
   if(e.isComposing)return;
   if(e.target.matches('[data-game-log-search]'))return syncCostForm();
   if(!e.target.matches('[data-game-search]'))return;
   filters.query=e.target.value;filters.page=1;clearTimeout(searchTimer);searchTimer=setTimeout(results,150);
 };
 document.addEventListener('error',e=>{
  if(e.target.matches?.('.game-cover img'))e.target.remove();
 },true);
 document.addEventListener('input',e=>{search(e);if(e.target.id==='game-import-text'){preview=null;renderPreview();}});document.addEventListener('compositionend',search);
 document.addEventListener('submit',async e=>{
  if(!e.target.matches('#game-form,#game-cost-form'))return;e.preventDefault();const form=e.target,button=form.querySelector('[type="submit"]'),cost=form.id==='game-cost-form',error=$(cost?'#game-cost-error':'#game-error');button.disabled=true;error.textContent='';
  try{const values=Object.fromEntries(new FormData(form));await commitRecord(cost?{...values,id:values.costID||undefined,recordType:'gameCost',gameID:selected}:{...values,id:values.gameID||undefined,recordType:'game'});$('#'+(cost?'game-cost-dialog':'game-dialog')).close();onChange();if($('#game-detail-dialog').open)renderDetail();notify('已保存，账户余额未改变');}catch(err){error.textContent=err.message||'保存失败';}finally{button.disabled=false;}
 });
 for(const id of ['game-dialog','game-detail-dialog','game-cost-dialog','game-import-dialog'])$('#'+id).addEventListener('click',e=>{if(e.target===e.currentTarget)e.currentTarget.close();});
 function showDetail(id){
  selected=id;
  renderDetail();
  return open('game-detail-dialog');
 }
 return {render,showDetail,clear:reset,
   useDefaultSort(){filters.sort=getDefaultSort();filters.page=1;},
   openPurchases(){if(owner!==getOwner()){owner=getOwner();reset();}tab='purchases';}
 };
}

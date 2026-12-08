import {purchasePanel} from './purchase-views.js?v=20261208.12';
import {GAME_PLATFORMS,GAME_STATUSES,GAME_OWNERSHIP,GAME_COST_KINDS} from './game-model.js?v=20261208.12';
import {formatMoney,spendingAmount,incomeAmount} from './model.js?v=20261208.12';
import {financeDay} from './recurrence.js?v=20261208.12';
import {previewGameImport,GAME_CSV_TEMPLATE} from './game-import.js?v=20261208.12';
import {uiIcon} from './icons.js?v=20261208.12';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const options=(items,value)=>Object.entries(items).map(([v,l])=>`<option value="${esc(v)}" ${v===value?'selected':''}>${esc(l)}</option>`).join('');
const hours=v=>new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1}).format(v||0);
export function gameCostRows(state,reference=new Date()){
 const today=financeDay(reference),ids=new Set((state.games||[]).map(g=>g.id));
 return (state.gameCosts||[]).filter(c=>!c.archived&&ids.has(c.gameID)).map(c=>{
  const log=c.source==='ledger'?state.logs.find(l=>l.id===c.logID):null;
  const valid=c.source!=='ledger'||!!log&&log.kind===(c.costKind==='refund'?'income':'expense');
  const amount=valid?(c.source==='ledger'?(c.costKind==='refund'?incomeAmount(state,log):spendingAmount(state,log)):Number(c.amount)):null;
  const date=c.source==='ledger'?(log?financeDay(log.occurredAt):''):c.date||'';
  return {...c,amount,date,missing:!valid,future:!!date&&date>today,signed:amount===null?0:amount*(c.costKind==='refund'?-1:1)};
 });
}
export function gameLibrarySummary(state,reference=new Date()){
 const costs=gameCostRows(state,reference),included=costs.filter(c=>!c.missing&&!c.future),games=state.games||[],owned=games.filter(g=>!g.archived&&g.status!=='wishlist');
 const details=games.map(g=>{const rows=included.filter(c=>c.gameID===g.id),known=rows.some(c=>c.costKind===(g.ownership==='subscription'?'subscription':'purchase'))||['free','gift','shared'].includes(g.ownership);return {...g,known,cost:rows.reduce((n,c)=>n+c.signed,0),costRows:rows,missing:costs.some(c=>c.gameID===g.id&&c.missing)};});
 const platforms=Object.entries(GAME_PLATFORMS).map(([id,name])=>({id,name,count:owned.filter(g=>g.platform===id).length,amount:included.filter(c=>games.find(g=>g.id===c.gameID)?.platform===id).reduce((n,c)=>n+c.signed,0)}));
 return {details,costs,included,platforms,total:included.reduce((n,c)=>n+c.signed,0),year:included.filter(c=>c.date.startsWith(financeDay(reference).slice(0,4))).reduce((n,c)=>n+c.signed,0),owned:owned.length,backlog:owned.filter(g=>g.status==='backlog').length,hours:games.filter(g=>g.status!=='wishlist').reduce((n,g)=>n+Number(g.hours||0),0),unknown:details.filter(g=>!g.archived&&g.status!=='wishlist'&&!g.known).length,undated:included.filter(c=>!c.date).length};
}
export function gamesHTML(state,filters={}){
 const d=gameLibrarySummary(state),{platform='all',status='all',query='',sort='recent'}=filters;
 const rows=d.details.filter(g=>(status==='archived'?g.archived:!g.archived&&(status==='all'||g.status===status))&&(platform==='all'||g.platform===platform)&&(!query||[g.title,g.genre,g.notes,GAME_PLATFORMS[g.platform]].join(' ').toLowerCase().includes(query.trim().toLowerCase())));
 rows.sort((a,b)=>sort==='cost'?b.cost-a.cost:sort==='hours'?b.hours-a.hours:sort==='title'?a.title.localeCompare(b.title,'zh-CN'):String(b.updatedAt).localeCompare(String(a.updatedAt)));
 // 388 款一次性铺开会把页面拖垮，按 48 一页分。筛选条件不变，只切页。
 const pageSize=48,totalPages=Math.max(1,Math.ceil(rows.length/pageSize));
 const page=Math.min(Math.max(1,Math.floor(Number(filters.page)||1)),totalPages);
 const pageRows=rows.slice((page-1)*pageSize,page*pageSize);
 const max=Math.max(1,...d.platforms.map(p=>Math.max(0,p.amount)));
 return `<div class="games-topbar" data-topbar><p>跨平台收藏与开销，一起看清。<span>所有金额折合人民币</span></p><div><button class="secondary-button" data-steam-sync>Steam 同步</button><button class="secondary-button" data-epic-sync>Epic 同步</button><button class="secondary-button" data-game-import>导入游戏清单</button><button class="primary-button" data-game-add data-primary-inline>＋ 新增游戏</button></div></div><div class="games-kpis">${[['已知开销',d.total?formatMoney(d.total):'—',d.total?`本年 ${formatMoney(d.year)} · ${d.unknown} 款待补`:`${d.unknown} 款还没有价格，补录后才计入`],['已获取游戏',d.owned,'含订阅与共享 · 不含愿望单'],['待开玩',d.backlog,'愿望单不算已拥有'],['累计游玩',hours(d.hours)+' h','按手动记录或导入数据']].map(([l,v,n])=>`<article><small>${l}</small><strong>${v}</strong><span>${n}</span></article>`).join('')}</div><div class="games-layout"><aside class="card games-platforms"><h2>游戏平台</h2><button class="game-platform ${platform==='all'?'active':''}" data-game-platform="all"><span>全部平台</span><b>${d.owned}</b></button>${d.platforms.filter(p=>['steam','epic','ubisoft'].includes(p.id)||p.count||p.amount).map(p=>`<button class="game-platform ${platform===p.id?'active':''}" data-game-platform="${p.id}"><span class="platform-dot platform-${p.id}"></span><span>${esc(p.name)}${p.amount?`<small>${formatMoney(p.amount)}</small>`:''}</span><b>${p.count}</b></button>`).join('')}${d.total||d.year?`<div class="games-spend-overview"><h3>本年已知开销</h3><strong>${formatMoney(d.year)}</strong><p>历史补录 + 已关联流水 − 退款。${d.undated?`${d.undated} 笔无日期开销仅计入累计。`:''}归档保留历史开销。</p><details><summary>平台开销占比</summary>${d.platforms.filter(p=>p.amount!==0).map(p=>`<div class="games-platform-bar"><span>${esc(p.name)}<b>${formatMoney(p.amount)}</b></span><i style="--game-share:${Math.max(0,p.amount)/max*100}%"></i></div>`).join('')||'<p>补充实际支付金额后显示。</p>'}</details></div>`:''}</aside><div class="games-main"><div class="games-filters"><label class="game-search">${uiIcon('sliders')}<input data-game-search type="search" aria-label="搜索游戏" placeholder="搜索游戏、类型或笔记" value="${esc(query)}" /></label><select aria-label="游玩状态筛选" data-game-status>${options({all:'全部状态',...GAME_STATUSES,archived:'已归档'},status)}</select><select aria-label="游戏排序" data-game-sort>${options({recent:'最近更新',cost:'开销从高到低',hours:'时长从高到低',title:'按名称'},sort)}</select></div><p class="games-scope">${platform==='all'?'全部平台':esc(GAME_PLATFORMS[platform])} · 共 ${rows.length} 款${totalPages>1?` · 第 ${page}/${totalPages} 页`:''} · 顶部统计覆盖全部平台</p><div class="game-grid">${pageRows.map(g=>`<article class="card game-card"><div class="game-cover platform-${g.platform}">${uiIcon('game')}${g.platform==='steam'&&g.externalID?`<img src="https://cdn.cloudflare.steamstatic.com/steam/apps/${encodeURIComponent(g.externalID)}/library_600x900.jpg" data-fallback="${[
  `https://cdn.cloudflare.steamstatic.com/steam/apps/${encodeURIComponent(g.externalID)}/header.jpg`,
  `https://cdn.cloudflare.steamstatic.com/steam/apps/${encodeURIComponent(g.externalID)}/capsule_231x87.jpg`
].join("|")}" data-appid="${encodeURIComponent(g.externalID)}" alt="" loading="lazy" decoding="async" />`:''}</div><div class="game-card-body"><div class="game-card-head"><h3 title="${esc(g.title)}">${esc(g.title)}</h3></div><p class="game-sub">${esc(GAME_PLATFORMS[g.platform])}${g.ownership==='subscription'?' · 使用权随订阅有效期变化':g.archived?' · 已归档':g.status==='wishlist'?' · 愿望单':g.status==='completed'?' · 已通关':g.status==='dropped'?' · 已搁置':g.status==='paused'?' · 暂放':''}</p><div class="game-metrics"><b>${hours(g.hours)}<em> h</em></b>${g.known&&g.status!=='wishlist'?`<span>${formatMoney(g.cost)}</span>`:''}</div><div class="game-card-actions"><button class="link-button" data-game-detail="${esc(g.id)}">明细</button><button class="link-button" data-game-edit="${esc(g.id)}">编辑</button></div></div></article>`).join('')}</div>${totalPages>1?`<div class="game-pager"><button class="secondary-button" data-game-page="${page-1}" ${page<=1?'disabled':''}>上一页</button><span>第 ${page} / ${totalPages} 页 · 共 ${rows.length} 款</span><button class="secondary-button" data-game-page="${page+1}" ${page>=totalPages?'disabled':''}>下一页</button></div>`:''}${rows.length?'':`<div class="life-empty">${uiIcon('game')}<h3>${(state.games||[]).length?'没有符合条件的游戏':'把散落的游戏，收进同一个库'}</h3><p>Steam、Epic、Ubisoft Connect 都可以收录。未知购买价留空，免费领取填 0。</p><button class="primary-button" data-game-add data-primary-inline>＋ 新增游戏</button></div>`}</div></div><p class="games-basis">游戏库仅管理收藏和开销归属；历史补录不会扣减账户，也不会被当作数字资产估值。关联账本时同一笔流水只计算一次。</p>`;
}
const genres={'':'暂不分类','角色扮演':'角色扮演','动作':'动作','冒险':'冒险','策略':'策略','模拟':'模拟','射击':'射击','竞速':'竞速','体育':'体育','休闲':'休闲','其他':'其他'};
export function gameFormHTML(item={},platform='steam'){
 const field=(key,label,control,full='')=>`<label class="${full}">${label}${control}</label>`,input=(key,type='text',extra='')=>`<input name="${key}" type="${type}" value="${esc(item[key]??'')}" ${extra}/>`;
 return `<input type="hidden" name="gameID" value="${esc(item.id||'')}"/><div class="form-grid">`+field('title','游戏名称',input('title','text','required maxlength="200"'),'span-two')+field('platform','游戏平台',`<select name="platform">${options(GAME_PLATFORMS,item.platform||platform)}</select>`)+field('status','游玩状态',`<select name="status">${options(GAME_STATUSES,item.status||'backlog')}</select>`)+field('ownership','获取方式',`<select name="ownership">${options(GAME_OWNERSHIP,item.ownership||'paid')}</select>`)+field('genre','游戏类型',`<select name="genre">${options(item.genre&&!Object.hasOwn(genres,item.genre)?{...genres,[item.genre]:item.genre}:genres,item.genre||'')}</select>`)+field('hours','累计游玩小时',input('hours','number','min="0" max="1000000" step="0.1"'))+field('rating','我的评分（0–10）',input('rating','number','min="0" max="10" step="0.5"'))+field('purchaseDate','获取日期（可留空）',input('purchaseDate','date','min="1900-01-01"'))+field('finishedAt','通关日期',input('finishedAt','date','min="1900-01-01"'))+(!item.id?field('purchasePrice','购入金额（人民币，可留空）',input('purchasePrice','number','min="0" max="1000000000" step="0.01"')+'<small>仅补录历史开销；已记过账请留空，保存后关联已有流水。</small>','span-two'):'')+field('notes','游戏笔记',`<textarea name="notes" maxlength="6000" rows="3">${esc(item.notes)}</textarea>`,'span-two')+`</div><details class="game-extra"><summary>平台游戏 ID（可选，用于导入去重）</summary>${input('externalID','text','maxlength="120" aria-label="平台游戏 ID"')}</details><p class="game-form-note">保存收藏不会新增账本支出。${item.id?'购买、DLC 和退款请在开销明细中管理。':'未知价格留空；免费领取填 0，不使用商店标价估算已花金额。'}</p>`;
}
 export function accountsHTML(list){
  const when=v=>v?new Date(v).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}):'从未同步';
  const num=v=>new Intl.NumberFormat('zh-CN').format(Math.round(Number(v)||0));
  const card=a=>{
   const level=Number(a.level)||0,hours=Number(a.lastHours)||0;
   const name=esc(a.displayName||a.label||'未命名账号');
   const initial=esc((a.displayName||a.label||'S').slice(0,1));
   return `<article class="account-card"><header class="account-top"><div class="account-avatar">${a.avatar?`<img src="${esc(a.avatar)}" alt="" loading="lazy" />`:`<span>${initial}</span>`}</div><div class="account-ident"><strong title="${name}">${name}</strong><span>${a.label?esc(a.label)+' · ':''}${a.platform==='steam'?'Steam':esc(a.platform)}</span></div>${level?`<b class="account-level">Lv.${level}</b>`:''}</header><dl class="account-stats"><div><dt>游戏</dt><dd>${num(a.lastCount)}<em> 款</em></dd></div><div><dt>总时长</dt><dd>${num(hours)}<em> h</em></dd></div><div><dt>上次同步</dt><dd class="is-when">${esc(when(a.lastSyncAt))}</dd></div></dl><p class="account-secret">SteamID ${esc(a.steamID||'—')} · ${esc(a.secretHint||'未配置密钥')}</p><footer class="account-tools"><label class="account-auto"><input type="checkbox" data-acc-auto="${esc(a.id)}" ${a.autoSync?'checked':''} />自动同步</label><select data-acc-interval="${esc(a.id)}" aria-label="同步间隔">${[1,6,12,24,72].map(h=>`<option value="${h}" ${Number(a.intervalHours)===h?'selected':''}>每 ${h} 小时</option>`).join('')}</select><button class="secondary-button" data-acc-sync="${esc(a.id)}">立即同步</button><button class="link-button" data-acc-del="${esc(a.id)}">移除</button></footer></article>`;
  };
  return `<div class="accounts-head"><div><h3>已接入账号</h3><p>凭据只存在服务端（文件权限 600），页面只会看到掩码；自动同步跟随后台自动化，约每 10 分钟检查一次。</p></div></div><div class="account-grid">${list.map(card).join('')||'<div class="life-empty"><h3>还没有接入账号</h3><p>填 Steam API Key 和 SteamID 就能接一个；多个账号可以并存，游戏按平台 + AppID 去重。</p></div>'}</div><section class="account-add"><h3>添加 Steam 账号</h3><div class="account-form"><input id="acc-label" type="text" placeholder="备注（可空，如「小号」）" aria-label="账号备注" /><input id="acc-id" type="text" placeholder="SteamID 或自定义 ID（如 aeorz）" aria-label="SteamID" /><input id="acc-key" type="password" placeholder="Steam API Key" aria-label="API Key" /><button class="primary-button" id="acc-save">接入</button></div><p id="acc-status" class="form-error" role="alert"></p></section>`;
 }

export function createGamesUI({getDefaultSort=()=>'recent',getState,getOwner,isReady,commitRecord,onChange,notify,viewLog}){
 const $=s=>document.querySelector(s);let owner='',filters={},selected='',preview=null,busy=false,searchTimer;
 let tab='library';
 const reset=()=>{filters={platform:'all',status:'all',query:'',sort:getDefaultSort(),page:1};tab='library';preview=null;selected='';for(const id of ['game-dialog','game-detail-dialog','game-cost-dialog','game-import-dialog'])$('#'+id)?.close();};
 // 购买记录是账单流水归并出来的，和游戏库不是一回事：做成子视图，别再吊在卡片下面。
 const render=()=>{if(owner!==getOwner()){owner=getOwner();reset();}
  const total=(getState().games||[]).length;
  const tabs=`<div class="view-subtabs" role="tablist" aria-label="游戏分区"><button role="tab" data-game-tab="library" class="${tab==='library'?'active':''}" aria-selected="${tab==='library'}">游戏库 ${total}</button><button role="tab" data-game-tab="accounts" class="${tab==='accounts'?'active':''}" aria-selected="${tab==='accounts'}">账号</button><button role="tab" data-game-tab="purchases" class="${tab==='purchases'?'active':''}" aria-selected="${tab==='purchases'}">购买记录</button></div>`;
  let body;
  if(tab==='accounts'){body='<div id="games-accounts" class="accounts-panel"><p class="muted">正在读取账号…</p></div>';setTimeout(loadAccounts,0);}
  else if(tab==='purchases')body=purchasePanel(getState(),'game')||'<div class="life-empty">'+uiIcon('game')+'<h3>没有可汇总的购买记录</h3><p>账单里出现游戏类消费后，这里会按游戏归并显示。</p></div>';
  else body=gamesHTML(getState(),filters);
  $('#games-content').innerHTML=tabs+body;
 };
 document.addEventListener('click',e=>{if(e.target.closest('#steam-sync-run')){e.preventDefault();runSteamSync();}});
 const open=(id)=>{if(!isReady()){notify('账本尚未载入，请先重试连接','error');return false;}$('#'+id).showModal();return true;};
 const renderDetail=()=>{
  const state=getState(),g=state.games.find(g=>g.id===selected);if(!g){$('#game-detail-dialog').close();return;}
  const d=gameLibrarySummary(state),row=d.details.find(r=>r.id===selected),costs=d.costs.filter(c=>c.gameID===selected),removed=(state.gameCosts||[]).filter(c=>c.gameID===selected&&c.archived);
  $('#game-detail-title').textContent=g.title;
  $('#game-detail-body').innerHTML=`<p class="game-meta">${GAME_PLATFORMS[g.platform]} · ${GAME_STATUSES[g.status]} · ${GAME_OWNERSHIP[g.ownership]}</p><div class="game-detail-total"><small>累计已知净开销</small><strong>${formatMoney(row.cost)}</strong><span>${row.known?'已补本体价格':'费用待补'} · ${hours(g.hours)} 小时</span></div><div class="game-detail-toolbar">${g.status==='wishlist'?`<button class="primary-button" data-game-edit="${esc(g.id)}">标记已获取 / 编辑资料</button>`:'<button class="primary-button" data-game-cost-add>＋ 补录开销</button><button class="secondary-button" data-game-link>关联已有流水</button>'}</div><p class="game-form-note">历史补录不新增支出；已有流水请直接关联。一笔流水只能关联一款游戏。组合包可作为一个条目收录；已有本体补录时，点该记录的“编辑”切换为关联流水。</p><div class="game-cost-list">${costs.map(c=>`<article><div><strong>${GAME_COST_KINDS[c.costKind]}</strong><small>${c.source==='ledger'?'关联账本':'历史补录'} · ${c.date||'日期未填'}${c.future?' · 未来日期暂不计入':''}</small>${c.note?`<p>${esc(c.note)}</p>`:''}${c.missing?'<p class="tone-red">原流水已不存在，请重新关联</p>':''}</div><b>${c.missing?'待核对':(c.costKind==='refund'?'−':'')+formatMoney(c.amount)}</b><div><button class="link-button" data-game-cost-edit="${esc(c.id)}">编辑</button><button class="link-button danger-text" data-game-cost-remove="${esc(c.id)}">移除</button>${c.logID&&!c.missing?`<button class="link-button" data-game-view-log="${esc(c.logID)}">查看流水</button>`:''}</div></article>`).join('')||'<p class="muted">还没有开销记录。免费、获赠和共享游戏本体按 0 元理解；未知购买价保留待补。</p>'}</div>${removed.length?`<details class="game-removed"><summary>已移除的开销（${removed.length}）</summary>${removed.map(c=>`<p>${GAME_COST_KINDS[c.costKind]} <button class="link-button" data-game-cost-restore="${esc(c.id)}">恢复</button></p>`).join('')}</details>`:''}${g.notes?`<p class="game-notes">${esc(g.notes)}</p>`:''}<div class="game-detail-footer"><button class="secondary-button" data-game-edit="${esc(g.id)}">编辑游戏资料</button><button class="link-button" data-game-archive="${esc(g.id)}">${g.archived?'恢复游戏':'归档游戏'}</button></div>`;
 };
 const syncCostForm=()=>{
  const form=$('#game-cost-form'),ledger=form.elements.source.value==='ledger',refund=form.elements.costKind.value==='refund';
  const state=getState(),currentID=form.elements.costID.value,valid=state.logs.filter(l=>l.kind===(refund?'income':'expense')&&(refund?incomeAmount(state,l):spendingAmount(state,l))>0&&!state.gameCosts.some(c=>!c.archived&&c.id!==currentID&&c.logID===l.id));
  const prior=form.elements.logID.value||form.dataset.originalLog||'';form.elements.logID.innerHTML='<option value="">请选择已有流水</option>'+valid.map(l=>`<option value="${esc(l.id)}" ${l.id===prior?'selected':''}>${esc(l.title)} · ${financeDay(l.occurredAt)} · ${formatMoney(refund?incomeAmount(state,l):spendingAmount(state,l))}</option>`).join('');
  form.querySelector('[data-cost-ledger]').hidden=!ledger;form.querySelector('[data-cost-history]').hidden=ledger;form.elements.amount.disabled=ledger;form.elements.date.disabled=ledger;form.elements.logID.disabled=!ledger;form.elements.amount.required=!ledger;form.elements.logID.required=ledger;
 };
 const openCost=(source='historical',id='')=>{
  const c=getState().gameCosts.find(c=>c.id===id)||{};$('#game-cost-form').reset();const form=$('#game-cost-form');form.elements.costID.value=id;form.elements.source.value=c.source||source;form.elements.costKind.value=c.costKind||(getState().gameCosts.some(r=>r.gameID===selected&&!r.archived&&r.costKind==='purchase')?'dlc':'purchase');form.elements.amount.value=c.amount??'';form.elements.date.value=c.date||'';form.elements.note.value=c.note||'';form.dataset.originalLog=c.logID||'';$('#game-cost-error').textContent='';syncCostForm();open('game-cost-dialog');
 };
 const syncGameForm=()=>{const f=$('#game-form'),wish=f.elements.status.value==='wishlist';f.elements.finishedAt.closest('label').hidden=f.elements.status.value!=='completed';f.elements.finishedAt.required=f.elements.status.value==='completed';if(f.elements.purchasePrice){f.elements.purchasePrice.disabled=wish;f.elements.purchasePrice.closest('label').hidden=wish;}};
 const openGame=id=>{const item=getState().games.find(g=>g.id===id)||{};$('#game-form-body').innerHTML=gameFormHTML(item,filters.platform==='all'?'steam':filters.platform);$('#game-form-title').textContent=item.id?'编辑游戏':'新增游戏';$('#game-error').textContent='';syncGameForm();open('game-dialog');};
 const renderPreview=()=>{
  const p=preview;$('#game-import-preview').innerHTML=!p?'':`<div class="game-import-counts"><strong>${p.rows.length} 款可导入</strong><span>${p.duplicates.length} 款重复跳过</span><span>${p.errors.length} 行需修正</span></div><p>只新增可导入行，不覆盖已有价格、状态和笔记。Steam 清单缺少购买价时保留“待补”。</p>${p.rows.slice(0,8).map(r=>`<div class="game-import-row"><strong>${esc(r.title)}</strong><span>${GAME_PLATFORMS[r.platform]} · ${r.purchasePrice===null||r.purchasePrice===undefined?'价格待补':formatMoney(r.purchasePrice)}</span></div>`).join('')}${p.rows.length>8?`<small>另有 ${p.rows.length-8} 款</small>`:''}${p.errors.length?`<details open><summary>需要修正的行</summary>${p.errors.slice(0,20).map(e=>`<p class="tone-red">第 ${e.line} 行 ${esc(e.title)}：${esc(e.message)}</p>`).join('')}</details>`:''}`;$('#confirm-game-import').disabled=!p?.rows.length||busy;
 };

 // Steam 同步：只做两件事——调服务端代理拿库、把结果喂给既有的 gameImport。
 // 凭据仅存本机 localStorage；服务端不落库，也不写进账本。
 function openSteamSync(){
  if(!isReady())return notify('账本尚未载入，请先重试连接','error');
  let saved={};try{saved=JSON.parse(localStorage.getItem('erp.steam')||'{}');}catch(_){}
  $('#steam-api-key').value=saved.key||'';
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
   onChange();await loadAccounts();
   notify(`同步完成：新增 ${total} 款`);
  }catch(err){notify(err.message,'error');}
 }
 async function removeAccount(id){
  if(!confirm('移除后不再自动同步，已导入的游戏会保留。确定？'))return;
  const res=await fetch(`/api/accounts?id=${encodeURIComponent(id)}`,{method:'DELETE'});
  if(res.ok){await loadAccounts();notify('已移除账号');}else{notify('移除失败','error');}
 }
 document.addEventListener('change',e=>{
  const auto=e.target.closest('[data-acc-auto]'),interval=e.target.closest('[data-acc-interval]');
  if(!auto&&!interval)return;
  const id=(auto||interval).dataset.accAuto||(auto||interval).dataset.accInterval;
  const body={id};
  if(auto)body.autoSync=auto.checked;
  if(interval)body.intervalHours=Number(interval.value);
  fetch('/api/accounts',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).catch(()=>{});
 });
 document.addEventListener('click',e=>{
  const save=e.target.closest('#acc-save'),sync=e.target.closest('[data-acc-sync]'),del=e.target.closest('[data-acc-del]');
  if(save)return saveAccount();
  if(sync)return syncAccount(sync.dataset.accSync);
  if(del)return removeAccount(del.dataset.accDel);
 });
 async function openEpicSync(){
  if(!isReady())return notify('账本尚未载入，请先重试连接','error');
  $('#epic-code').value='';$('#epic-sync-status').textContent='';
  try{
   const res=await fetch('/api/epic/login-url',{cache:'no-store'});
   const data=await res.json();
   if(data.url)$('#epic-login-link').href=data.url;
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
   const res=await fetch(`/api/steam/library?key=${encodeURIComponent(key)}&steamid=${encodeURIComponent(steamid)}`,{cache:'no-store'});
   const data=await res.json();
   if(!res.ok)throw new Error(data.error||'同步失败');
   if(!data.games.length)throw new Error('这个账号没有返回任何游戏，请确认资料页「游戏详情」是公开的');
   status.textContent=`拿到 ${data.count} 款、共 ${data.totalHours} 小时，正在写入…`;
   await commitRecord({recordType:'gameImport',rows:data.games});
   if($('#steam-remember').checked)localStorage.setItem('erp.steam',JSON.stringify({key,steamid}));
   else localStorage.removeItem('erp.steam');
   $('#steam-sync-dialog').close();
   onChange();
   notify(`已同步 Steam：${data.count} 款游戏，重复的自动跳过`);
  }catch(err){status.textContent=err.message||'同步失败';}
  finally{button.disabled=false;}
 }
 document.addEventListener('click',async e=>{
  const target=e.target.closest('button');if(!target)return;
  if(target.hasAttribute('data-close-game'))return $('#'+target.dataset.closeGame).close();
  if(target.hasAttribute('data-game-add'))return openGame('');
  if(target.hasAttribute('data-steam-sync'))return openSteamSync();
  if(target.hasAttribute('data-epic-sync'))return openEpicSync();
  if(target.id==='epic-sync-run')return runEpicSync(false);
  if(target.id==='epic-refresh')return runEpicSync(true);
  if(target.dataset.gameTab){tab=target.dataset.gameTab;return render();}
  if(target.dataset.gamePage){filters.page=Math.max(1,Number(target.dataset.gamePage)||1);render();$('#games-content').scrollIntoView({block:'start',behavior:'smooth'});return;}
  if(target.dataset.gameEdit)return openGame(target.dataset.gameEdit);
  if(target.dataset.gamePlatform){filters.platform=target.dataset.gamePlatform;filters.page=1;return render();}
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
  if(e.target.matches('[data-game-status]')){filters.status=e.target.value;filters.page=1;render();}
  if(e.target.matches('[data-game-sort]')){filters.sort=e.target.value;filters.page=1;render();}
  if(e.target.closest('#game-cost-form')&&['source','costKind'].includes(e.target.name))syncCostForm();
  if(e.target.closest('#game-form')&&e.target.name==='status')syncGameForm();
  if(e.target.id==='game-import-file'){
   const file=e.target.files[0];if(!file)return;preview=null;renderPreview();
   if(file.size>2*1024*1024){$('#game-import-error').textContent='文件不能超过 2 MB';return;}
   try{$('#game-import-text').value=await file.text();$('#game-import-error').textContent='文件已读取，请预览后确认';}catch{$('#game-import-error').textContent='读取文件失败';}
  }
 });
 const search=e=>{if(!e.target.matches('[data-game-search]')||e.isComposing)return;const el=e.target;filters.query=el.value;filters.page=1;clearTimeout(searchTimer);searchTimer=setTimeout(()=>{render();const next=$('[data-game-search]');next?.focus({preventScroll:true});},180);};
 // Steam 竖版封面（library_600x900）不是每款都有：失败先退回横版 header.jpg，再失败就摘掉图片露出色块。
 document.addEventListener('error',e=>{const img=e.target;if(!(img instanceof HTMLImageElement)||!img.closest('.game-cover'))return;
  // 三级回退：竖版 library → 横版 header → 小胶囊 → 摘掉露色块（DLC/工具类没有商店图）
  const queue=(img.dataset.fallback||'').split('|').filter(Boolean);
  if(queue.length){img.src=queue.shift();img.dataset.fallback=queue.join('|');return;}
  // 三级 CDN 路径都拿不到（新游戏是哈希路径）：问一次商店接口拿真实地址，问过就不再问。
  const appid=img.dataset.appid;
  if(appid&&!img.dataset.looked){
    img.dataset.looked='1';
    fetch(`/api/steam/cover?appid=${encodeURIComponent(appid)}`,{cache:'no-store'})
      .then(r=>r.ok?r.json():null)
      .then(d=>{if(d&&d.url)img.src=d.url;else img.remove();})
      .catch(()=>img.remove());
    return;
  }
  img.remove();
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

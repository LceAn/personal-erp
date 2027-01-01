import {GAME_PLATFORMS,GAME_COST_KINDS} from './game-model.js?v=20270101.12';
import {paymentReview} from './game-payments.js?v=20270101.12';
import {formatMoney,spendingAmount} from './model.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const platformLabel={steam:'Steam',epic:'Epic',ubisoft:'Uplay',gog:'GOG',xbox:'微软 / Xbox',googleplay:'Google Play',mobile:'手机游戏',ios:'App Store'};
const icon=id=>['mobile','googleplay','ios'].includes(id)?'phone':['steam','epic','ubisoft','gog'].includes(id)?'desktop':'game';
const groups={ready:'可直接关联',review:'待核对',wallet:'平台充值',store:'商店扣款',linked:'已关联',ignored:'已忽略'};
const hints={ready:'识别到游戏名和消费类型，关联后沿用原流水。',review:'商品名称不完整或已有购买记录。请确认归属后再计入。',wallet:'余额充值和礼品卡单列。只有确认直接用于某款游戏时才关联。',store:'这些扣款可能是软件、音乐或订阅。没有确认的项目不计入游戏开销。',linked:'已关联的人民币支出。Steam 订单在「游戏开销」单独对账。',ignored:'已忽略的候选仍保留原流水，可随时恢复核对。'};
const options=(items,chosen)=>Object.entries(items).map(([k,v])=>`<option value="${esc(k)}" ${k===chosen?'selected':''}>${esc(v)}</option>`).join('');
export function platformBar(summary,selected){
 const items=summary.platforms.filter(p=>p.count||p.amount);
 if(items.length<2)return '';
 return '<div class="game-platform-bar" role="group" aria-label="已收藏平台">'+items.map(p=>
  `<button data-game-group="${p.id}" aria-pressed="${selected===p.id}"><i>${uiIcon(icon(p.id))}</i><span><strong>${esc(platformLabel[p.id]||p.name)}</strong><small>${p.count} 款 · ${p.amount?formatMoney(p.amount):'无已知净额'}</small></span></button>`).join('')+'</div>';
}
export function platformDirectory(state){
 const rows=Object.entries(GAME_PLATFORMS).map(([id,name])=>{
  const count=state.games.filter(g=>!g.archived&&g.status!=='wishlist'&&g.platform===id).length;
  const method=({steam:'账号同步 · 购买记录',epic:'登录同步 · 清单',googleplay:'商店扣款 · 清单',ios:'商店扣款 · 清单',mobile:'手游内购 · 清单'})[id]||'账单匹配 · 清单';
  return `<button data-game-group="${id}"><i>${uiIcon(icon(id))}</i><span><strong>${esc(name)}</strong><small>${method}</small></span><b>${count} 款</b></button>`;
 });
 return '<section class="game-directory card"><h3>游戏平台</h3><p>选择平台查看收藏或新增游戏。所有平台均支持手动录入和 CSV / JSON 清单。</p><div class="game-platform-bar">'+rows.join('')+'</div></section>';
}
export function gameTopups(d){
 const purchases=d.included.filter(c=>c.costKind==='topup');
 const items=new Map();
 for(const row of purchases){
  const item=items.get(row.gameID)||{count:0,amount:0};
  item.count++;item.amount+=row.amount;items.set(row.gameID,item);
 }
 return `<section class="card game-topups"><header><div><h3>游戏内购与充值</h3><p>${purchases.length} 笔实付 · ${formatMoney(purchases.reduce((s,c)=>s+c.amount,0))} · 退款在净开销扣除</p></div><button class="secondary-button" data-game-tab="payments">核对账单</button></header>
 ${[...items].sort((a,b)=>b[1].amount-a[1].amount).map(([id,item])=>{
  const game=d.details.find(g=>g.id===id);
  return `<button class="game-topup-item" data-game-detail="${esc(id)}">${uiIcon(icon(game.platform))}<span>${esc(game.title)}<small>${esc(GAME_PLATFORMS[game.platform])} · ${item.count} 笔内购</small></span><strong>${formatMoney(item.amount)}</strong>${uiIcon('chevron')}</button>`;
 }).join('')}</section>`;
}
export function paymentHTML(state,writable,active){
 const rows=paymentReview(state,spendingAmount);
 const counts=Object.fromEntries(Object.keys(groups).map(k=>[k,rows.filter(r=>r.group===k).length]));
 const group=active||['ready','review','linked','wallet','store'].find(k=>counts[k])||'review';
 const tabs=Object.entries(groups).map(([k,name])=>`<button type="button" data-payment-group="${k}" aria-pressed="${group===k}">${name} <b>${counts[k]}</b></button>`).join('');
 const list=rows.filter(row=>row.group===group).map(row=>{
  const {log,platform,title,gameID,reason,amount,costKind}=row;
  const account=state.accounts.find(a=>a.id===log.entries[0]?.accountID)?.name;
  const label=GAME_PLATFORMS[platform]||'待选平台';
  const time=new Intl.DateTimeFormat('zh-CN',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Shanghai',hourCycle:'h23'}).format(new Date(log.occurredAt));
  const meta=[row.day+' '+time,account,log.counterparty!==log.title?log.counterparty:''].filter(Boolean).join(' · ');
  return `<article class="game-payment" data-payment-key="${esc(log.id)}">
    <div class="game-payment-info"><i>${uiIcon(icon(platform))}</i><div><strong>${esc(log.title)}</strong><small>${esc(meta)}</small></div><b>${formatMoney(amount)}</b></div>
    <div class="game-payment-tools"><span>${esc([label,title,reason].filter(Boolean).join(' · '))}</span><button class="link-button" data-game-view-log="${esc(log.id)}">原流水</button>
    ${gameID?`<button class="link-button" data-game-detail="${esc(gameID)}">游戏详情</button>`:!writable?'':group==='ignored'?'<button class="link-button" data-payment-action="undo">恢复候选</button>':'<button class="link-button" data-payment-action="ignore">忽略</button><button class="secondary-button" data-payment-action="edit" aria-expanded="false">关联游戏</button>'}</div>
    ${!gameID&&writable&&group!=='ignored'?`<form hidden class="game-payment-form"><label>平台<select name="platform">${options(GAME_PLATFORMS,platform)}</select></label>
      <label>选择已有游戏或新建<input required name="title" maxlength="120" value="${esc(title)}" list="game-payment-titles" placeholder="游戏名称" autocomplete="off"></label>
      <label>消费类型<select name="costKind">${options(Object.fromEntries(Object.entries(GAME_COST_KINDS).filter(([key])=>key!=='refund')),costKind)}</select></label>
      <button class="primary-button" type="submit">确认关联</button></form>`:''}</article>`;
 }).join('');
 return `<section class="card game-match"><header><div><h3>账单匹配</h3><p>识别游戏付款，沿用原始金额和日期，不重复记账。</p></div>
 ${counts.ready&&writable?`<button class="primary-button" data-game-scan>关联 ${counts.ready} 笔明确付款</button>`:''}</header>
 <div class="game-payment-tabs">${tabs}</div><p>${hints[group]}</p>
 <datalist id="game-payment-titles"></datalist>
 ${list||'<div class="game-blank">此分组暂无记录</div>'}</section>`;
}
export function mountPayments({getState,writable,notify,commitRecord,done}){
 let busy=false;
 function suggest(form){
  const titles=document.getElementById('game-payment-titles');
  titles.replaceChildren(...getState().games.filter(g=>g.platform===form.elements.platform.value&&!g.archived&&g.status!=='wishlist').map(g=>new Option(g.title,g.title)));
 }
 async function save(button,record){
  if(busy||!writable())return;
  busy=true;button.disabled=true;
  try{await commitRecord(record);done();notify(record.action==='ignore'?'已忽略候选':record.action==='undo'?'已恢复候选':'已关联原流水');}
  catch(e){notify(e.message,'error');}
  finally{busy=false;button.disabled=false;}
 }
 const host=document.querySelector('#games-content');
 host.addEventListener('click',e=>{
  const button=e.target.closest('button');if(!button)return;
  if(button.hasAttribute('data-game-scan'))return save(button,{recordType:'gamePaymentScan'});
  const action=button.dataset.paymentAction;
  if(!action)return;
  const article=button.closest('[data-payment-key]');
  if(action==='edit'){
   const form=article.querySelector('form');form.hidden=!form.hidden;button.setAttribute('aria-expanded',String(!form.hidden));
   if(!form.hidden){suggest(form);form.elements.title.focus();}
   return;
  }
  save(button,{recordType:'gamePaymentDecision',action,logID:article.dataset.paymentKey});
 });
 host.addEventListener('focusin',e=>{if(e.target.matches('.game-payment-form input'))suggest(e.target.form);});
 host.addEventListener('change',e=>{if(e.target.matches('.game-payment-form select[name=platform]'))suggest(e.target.form);});
 host.addEventListener('submit',e=>{
  const form=e.target;if(!form.matches('.game-payment-form'))return;
  e.preventDefault();
  save(form.querySelector('button'),{...Object.fromEntries(new FormData(form)),recordType:'gamePaymentDecision',action:'link',logID:form.closest('[data-payment-key]').dataset.paymentKey});
 });
}

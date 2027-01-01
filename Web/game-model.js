import {linkGamePayment,paymentReview} from './game-payments.js?v=20270101.12';
import {installHistory,steamReconcile} from './steam-history.js?v=20270101.12';
// Game-library metadata and supplementary costs never create ledger entries.
export const GAME_PLATFORMS={steam:'Steam',epic:'Epic Games',ubisoft:'Ubisoft Connect / Uplay',gog:'GOG',ea:'EA app',xbox:'微软 / Xbox',googleplay:'Google Play',ios:'App Store',mobile:'手机游戏',playstation:'PlayStation',nintendo:'Nintendo',other:'其他平台'};
export const GAME_STATUSES={backlog:'待开玩',playing:'正在玩',completed:'已通关',paused:'暂放',dropped:'已搁置',wishlist:'愿望单'};
export const GAME_OWNERSHIP={paid:'购买',free:'免费领取',gift:'获赠',subscription:'订阅使用',shared:'家庭共享',unknown:'获取方式待核对'};
export const GAME_COST_KINDS={purchase:'本体购买',dlc:'DLC / 扩展',topup:'游戏内购 / 充值',subscription:'游戏订阅',refund:'退款'};
export function normalizeGameState(state){for(const key of ['games','gameCosts'])if(!Array.isArray(state[key]))state[key]=[];return state;}
export function platformKey(value){const v=String(value||'').trim().toLowerCase();return ({'epic games':'epic','epicgames':'epic',uplay:'ubisoft','ubisoft connect':'ubisoft','ea app':'ea','xbox / pc game pass':'xbox','微软 / xbox':'xbox',微软:'xbox',微软商店:'xbox','microsoft store':'xbox',microsoft:'xbox',
  'ubisoft connect / uplay':'ubisoft',育碧:'ubisoft','gog.com':'gog','gog galaxy':'gog','google play':'googleplay','google play store':'googleplay',谷歌商店:'googleplay',谷歌:'googleplay',
  'app store':'ios',ios:'ios',手机游戏:'mobile',手游:'mobile','手机游戏（内购）':'mobile'})[v]||v;}
export function gameIdentity(row){return `${platformKey(row.platform)}:${String(row.externalID||'').trim()?'id:'+String(row.externalID).trim():'title:'+String(row.title||'').trim().normalize('NFKC').toLocaleLowerCase()}`;}
export function matchingGame(rows,row){return rows.find(r=>platformKey(r.platform)===platformKey(row.platform)&&((r.externalID&&row.externalID&&String(r.externalID)===String(row.externalID))||((!r.externalID||!row.externalID)&&String(r.title).trim().normalize('NFKC').toLocaleLowerCase()===String(row.title).trim().normalize('NFKC').toLocaleLowerCase())));}
// Match by AppID only. A game may appear on multiple accounts. Never sum overlapping hours.
export function refreshSteamHours(games,game,row){
 const hours=Number(row.hours),index=games.indexOf(game);
 if(index<0||row.platform!=='steam'||!row.externalID||String(game.externalID)!==String(row.externalID)||
    !Number.isFinite(hours)||hours>1e6||hours<=Number(game.hours||0))return;
 games[index]={...game,hours:Math.round(hours*100)/100};
}
export function applyGameRecord(next,input,ErrorType=Error,getLogAmount=()=>0){
 if(!['game','gameArchive','gameCost','gameCostArchive','gameImport','gamePaymentScan','gamePaymentDecision','steamHistory','clearSteamHistory'].includes(input.recordType))return false;
 normalizeGameState(next);
 const fail=m=>{throw new ErrorType(m);};
 const text=(k,max=200)=>String(input[k]??'').trim().slice(0,max);
 const number=(value,label,max=1e9)=>{if(value===''||value===null||value===undefined)return null;const n=Number(value);if(!Number.isFinite(n)||n<0||n>max)fail(`${label}必须为 0 至 ${max} 之间的数值`);return Math.round(n*100)/100;};
 const day=value=>{const v=String(value||'').trim();if(!v)return '';const d=new Date(v+'T12:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(+d)||d.toISOString().slice(0,10)!==v||v<'1900-01-01')fail('请填写有效日期');return v;};
 const now=new Date().toISOString(),id=String(input.id||globalThis.crypto?.randomUUID?.()||`game-${Date.now()}-${Math.random().toString(16).slice(2)}`);
 if(input.recordType==='gamePaymentScan'){
  const rows=paymentReview(next,getLogAmount);
  for(const row of rows)if(row.group==='ready')linkGamePayment(next,row.log,row,now);
  return true;
 }
 if(input.recordType==='gamePaymentDecision'){
  const logID=text('logID'),row=paymentReview(next,getLogAmount).find(r=>r.log.id===logID);
  if(!row||row.group==='linked')fail('这笔账单已更新，请刷新后重试');
  const ignored=new Set(next.gamePaymentIgnored||[]);
  if(input.action==='ignore'||input.action==='undo'){
   if(input.action==='ignore')ignored.add(logID);else ignored.delete(logID);
   next.gamePaymentIgnored=[...ignored];return true;
  }
  if(input.action!=='link'||row.group==='ignored')fail('请先恢复这笔候选账单');
  const title=text('title'),platform=platformKey(text('platform')),costKind=text('costKind');
  if(!title||!Object.hasOwn(GAME_PLATFORMS,platform)||!['purchase','topup','dlc','subscription'].includes(costKind))fail('请填写游戏、平台与消费类型');
  const matches=next.games.filter(g=>g.platform===platform&&g.title.trim().toLowerCase()===title.toLowerCase());
  if(matches.length>1||matches[0]?.archived)fail('请到游戏档案中选择对应游戏并关联流水');
  const gameID=matches[0]?.id||'game:'+id;
  if(!matches.length){
   if(next.games.some(g=>g.id===gameID))fail('编号重复，请重试');
   applyGameRecord(next,{recordType:'game',id:gameID,platform,title,ownership:costKind==='purchase'?'paid':costKind==='subscription'?'subscription':'unknown',
     status:costKind==='purchase'?'backlog':'playing',purchaseDate:costKind==='purchase'?row.day:''},ErrorType,getLogAmount);
  }
  if(next.gameCosts.some(c=>c.id===id))fail('编号重复，请重试');
  return applyGameRecord(next,{recordType:'gameCost',id,gameID,logID,costKind,source:'ledger',note:'账单手动确认'},ErrorType,getLogAmount);
 }
 if(input.recordType==='steamHistory'){
   try{installHistory(next,input,getLogAmount);}catch(error){fail(error.message||'购买记录格式无效');}
   return true;
 }
 if(input.recordType==='clearSteamHistory'){
   next.gameCosts=next.gameCosts.filter(c=>c.source!=='steam');delete next.steamHistory;return true;
 }
 if(['gameCostArchive','gameCost'].includes(input.recordType)){
   if(next.gameCosts.some(c=>c.id===id&&c.source==='steam'))fail('请在 Steam 订单中管理同步的开销');
   const linked=input.recordType==='gameCostArchive'?next.gameCosts.find(c=>c.id===id)?.logID:input.logID;
   if(linked&&[...steamReconcile(next,getLogAmount).links.values()].includes(linked))fail('该流水已关联 Steam 订单');
 }
 if(input.recordType==='gameImport'){
  if(!Array.isArray(input.rows)||!input.rows.length||input.rows.length>2000)fail('一次可导入 1 至 2000 款游戏');
  // CSV imports keep manual fields. Steam can refresh playtime for exact AppID matches.
  for(const [index,row] of input.rows.entries()){if(!row||typeof row!=='object')fail('游戏导入行无效');const match=matchingGame(next.games,row);
    if(match){
      if(input.refreshSteam===true)refreshSteamHours(next.games,match,row);
      continue;
    }
    applyGameRecord(next,{...row,id:`${id}:${index}`,recordType:'game'},ErrorType,getLogAmount);}
  return true;
 }
 if(input.recordType==='game'){
  const current=next.games.find(r=>r.id===id),title=text('title'),platform=platformKey(text('platform')),status=text('status')||'backlog',ownership=text('ownership')||'paid';
  if(!title)fail('请填写游戏名称');if(!Object.hasOwn(GAME_PLATFORMS,platform))fail('请选择游戏平台');if(!Object.hasOwn(GAME_STATUSES,status)||!Object.hasOwn(GAME_OWNERSHIP,ownership))fail('请选择有效的游玩状态与获取方式');
  const externalID=text('externalID',120),candidate={id,title,platform,externalID};
  if(matchingGame(next.games.filter(r=>r.id!==id),candidate))fail('该平台已有这款游戏，请编辑现有档案');
  const purchaseDate=day(input.purchaseDate),finishedAt=day(input.finishedAt);
  if(status==='completed'&&!finishedAt)fail('请填写通关日期');if(purchaseDate&&finishedAt&&finishedAt<purchaseDate)fail('通关日期不能早于获取日期');
  if(['free','gift','shared'].includes(ownership)&&next.gameCosts.some(c=>{if(c.gameID!==id||c.archived||c.costKind!=='purchase')return false;const l=next.logs.find(l=>l.id===c.logID);return (c.source==='ledger'?(l?getLogAmount(next,l,'purchase'):0):c.amount)>0;}))fail('已有付费本体记录，请先核对开销再调整获取方式');
  if(status==='wishlist'&&next.gameCosts.some(c=>c.gameID===id&&!c.archived))fail('已有开销的游戏不能改成愿望单');
  const hours=number(input.hours,'游玩时长',1e6)||0,rating=number(input.rating,'评分',10)||0;
  const row={...current,...candidate,status,ownership,purchaseDate,finishedAt,hours,rating,genre:text('genre',60),notes:text('notes',6000),archived:current?.archived||false,createdAt:current?.createdAt||now,updatedAt:now};
  const price=number(input.purchasePrice,'购入金额');
  if(price!==null&&!current){if(status==='wishlist')fail('愿望单不记录实际开销');if(['free','gift','shared'].includes(ownership)&&price>0)fail('免费、获赠或共享游戏的本体价格应为 0');}
  const i=next.games.findIndex(r=>r.id===id);if(i>=0)next.games[i]=row;else next.games.push(row);
  if(!current&&price!==null)applyGameRecord(next,{recordType:'gameCost',id:`purchase:${id}`,gameID:id,costKind:ownership==='subscription'?'subscription':'purchase',source:'historical',amount:price,date:purchaseDate,note:'建档时补录'},ErrorType,getLogAmount);
 }else if(input.recordType==='gameArchive'){
  const row=next.games.find(r=>r.id===id);if(!row)fail('未找到游戏');if(typeof input.archived!=='boolean')fail('请明确归档或恢复');next.games[next.games.indexOf(row)]={...row,archived:input.archived,updatedAt:now};
 }else if(input.recordType==='gameCostArchive'){
  const row=next.gameCosts.find(r=>r.id===id);if(!row)fail('未找到开销');if(typeof input.archived!=='boolean')fail('请明确移除或恢复');
  if(!input.archived&&next.games.find(g=>g.id===row.gameID)?.status==='wishlist')fail('请先将游戏移出愿望单');
  if(!input.archived&&row.costKind==='purchase'&&next.gameCosts.some(c=>c.id!==id&&c.gameID===row.gameID&&!c.archived&&c.costKind==='purchase'))fail('已有本体购买记录，不能重复恢复');
  if(!input.archived&&row.logID&&next.gameCosts.some(c=>c.id!==id&&!c.archived&&c.logID===row.logID))fail('该流水已关联其他游戏开销');next.gameCosts[next.gameCosts.indexOf(row)]={...row,archived:input.archived,updatedAt:now};
 }else{
  const current=next.gameCosts.find(r=>r.id===id),gameID=text('gameID'),game=next.games.find(r=>r.id===gameID),costKind=text('costKind'),source=text('source');
  if(!game)fail('未找到游戏');if(game.status==='wishlist')fail('请先将游戏移出愿望单，再记录实际开销');if(!Object.hasOwn(GAME_COST_KINDS,costKind)||!['historical','ledger'].includes(source))fail('请选择有效的开销类型和来源');
  if(costKind==='purchase'&&next.gameCosts.some(c=>c.gameID===gameID&&c.id!==id&&!c.archived&&c.costKind==='purchase'))fail('已有本体购买记录，请编辑原记录关联流水，避免重复计算');
  let amount=null,date='',logID='';
  if(source==='ledger'){
   logID=text('logID');const log=next.logs.find(l=>l.id===logID);if(!log||log.kind!==(costKind==='refund'?'income':'expense')||!(getLogAmount(next,log,costKind)>0))fail(costKind==='refund'?'请选择一笔已有收入作为退款':'请选择一笔已有普通支出');
   if(next.gameCosts.some(c=>c.id!==id&&!c.archived&&c.logID===logID))fail('这笔流水已经关联游戏，不能重复计算');
  }else{amount=number(input.amount,'金额');if(amount===null)fail('请填写实际金额，未知价格不要填 0');date=day(input.date);}
  if(costKind==='purchase'&&['free','gift','shared'].includes(game.ownership)&&(source==='ledger'?getLogAmount(next,next.logs.find(l=>l.id===logID),costKind):amount)>0)fail('请先将获取方式改为购买，再记录本体购买金额');
  const row={...current,id,gameID,costKind,source,amount,date,logID,note:text('note',1000),archived:false,createdAt:current?.createdAt||now,updatedAt:now};
  const i=next.gameCosts.findIndex(r=>r.id===id);if(i>=0)next.gameCosts[i]=row;else next.gameCosts.push(row);
 }
 return true;
}

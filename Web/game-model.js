// Game-library metadata and supplementary costs never create ledger entries.
export const GAME_PLATFORMS={steam:'Steam',epic:'Epic Games',ubisoft:'Ubisoft Connect',gog:'GOG',ea:'EA app',xbox:'Xbox / PC Game Pass',playstation:'PlayStation',nintendo:'Nintendo',other:'其他平台'};
export const GAME_STATUSES={backlog:'待开玩',playing:'正在玩',completed:'已通关',paused:'暂放',dropped:'已搁置',wishlist:'愿望单'};
export const GAME_OWNERSHIP={paid:'购买',free:'免费领取',gift:'获赠',subscription:'订阅使用',shared:'家庭共享'};
export const GAME_COST_KINDS={purchase:'本体购买',dlc:'DLC / 扩展',topup:'游戏内消费',subscription:'游戏订阅',refund:'退款'};
export function normalizeGameState(state){for(const key of ['games','gameCosts'])if(!Array.isArray(state[key]))state[key]=[];return state;}
export function platformKey(value){const v=String(value||'').trim().toLowerCase();return ({'epic games':'epic','epicgames':'epic',uplay:'ubisoft','ubisoft connect':'ubisoft','ea app':'ea','xbox / pc game pass':'xbox'})[v]||v;}
export function gameIdentity(row){return `${platformKey(row.platform)}:${String(row.externalID||'').trim()?'id:'+String(row.externalID).trim():'title:'+String(row.title||'').trim().normalize('NFKC').toLocaleLowerCase()}`;}
export function matchingGame(rows,row){return rows.find(r=>platformKey(r.platform)===platformKey(row.platform)&&((r.externalID&&row.externalID&&String(r.externalID)===String(row.externalID))||((!r.externalID||!row.externalID)&&String(r.title).trim().normalize('NFKC').toLocaleLowerCase()===String(row.title).trim().normalize('NFKC').toLocaleLowerCase())));}
export function applyGameRecord(next,input,ErrorType=Error,getLogAmount=()=>0){
 if(!['game','gameArchive','gameCost','gameCostArchive','gameImport'].includes(input.recordType))return false;
 normalizeGameState(next);
 const fail=m=>{throw new ErrorType(m);};
 const text=(k,max=200)=>String(input[k]??'').trim().slice(0,max);
 const number=(value,label,max=1e9)=>{if(value===''||value===null||value===undefined)return null;const n=Number(value);if(!Number.isFinite(n)||n<0||n>max)fail(`${label}必须为 0 至 ${max} 之间的数值`);return Math.round(n*100)/100;};
 const day=value=>{const v=String(value||'').trim();if(!v)return '';const d=new Date(v+'T12:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(+d)||d.toISOString().slice(0,10)!==v||v<'1900-01-01')fail('请填写有效日期');return v;};
 const now=new Date().toISOString(),id=String(input.id||globalThis.crypto?.randomUUID?.()||`game-${Date.now()}-${Math.random().toString(16).slice(2)}`);
 if(input.recordType==='gameImport'){
  if(!Array.isArray(input.rows)||!input.rows.length||input.rows.length>2000)fail('一次可导入 1 至 2000 款游戏');
  // Atomic at the repository boundary; replay only appends missing identities.
  for(const [index,row] of input.rows.entries()){if(!row||typeof row!=='object')fail('游戏导入行无效');if(matchingGame(next.games,row))continue;applyGameRecord(next,{...row,id:`${id}:${index}`,recordType:'game'},ErrorType,getLogAmount);}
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
  if(!current&&price!==null)applyGameRecord(next,{recordType:'gameCost',id:`purchase:${id}`,gameID:id,costKind:'purchase',source:'historical',amount:price,date:purchaseDate,note:'建档时补录'},ErrorType,getLogAmount);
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

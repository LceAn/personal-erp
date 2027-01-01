import {financeDay} from './recurrence.js?v=20270101.12';

// Store receipts identify a channel. Only a named title + purchase evidence
// can create a game. Wallet funding is not a second purchase of the game.
const channels=[
 ['googleplay',/google\s*play|谷歌(?:商店|应用市场)/i],['ios',/app\s*store|itunes|苹果商店/i],
 ['xbox',/xbox|微软(?:商店|商城)|microsoft\s*store|game\s*pass/i],
 ['ubisoft',/uplay|ubisoft|育碧/i],['epic',/\bepic(?:\s*games)?\b|E宝/i],['gog',/\bgog\b/i],
 ['nintendo',/任天堂|nintendo|switch|eshop/i],['playstation',/playstation|\bpsn\b/i],
 ['ea',/EA\s*(?:app|play)|烂橘子/i],['mobile',/手游|手机游戏|腾讯天游|腾讯游戏|米哈游|天美工作室|网易游戏|taptap/i]
];
const titles=[
 ['使命召唤手游',/使命召唤(?:手游|手机版|[:： ]*移动版)|CODM\b|call of duty\s*[:：]?\s*mobile/i,'mobile'],
 ['王者荣耀',/王者荣耀|honor of kings/i,'mobile'],['和平精英',/和平精英/,'mobile'],
 ['英雄联盟手游',/英雄联盟手游|wild rift/i,'mobile'],['穿越火线手游',/穿越火线手游|穿越火线[:：]枪战王者|CF手游/i,'mobile'],
 ['原神',/原神|genshin impact/i],['崩坏：星穹铁道',/星穹铁道|honkai[:： ]*star rail/i],
 ['骑马与砍杀2',/骑马与砍杀\s*(?:2|Ⅱ|II)|mount\s*&\s*blade\s*II/i],
 ['盗贼之海',/盗贼之海|sea of thieves/i],
];
const topup=/内购|氪金|点[券卷]|充值|直充|代充|抽卡|战令|通行证|礼包|游戏币|钻石|原石|月卡|战斗手册|道具|in.app purchase/i;
const wallet=/礼品卡|点卡|预付卡|游戏币充值|余额充值|钱包充值|充值卡|q[q]?币|雷蛇金|oldubil|ozan/i;
const notGame=/iCloud|云上贵州|Apple\s*TV|腾讯云|腾讯视频|网易云音乐|微软365|Microsoft\s*365|office\s*365|one\s*drive|会员联名|周边|手办|魔术布|收纳包|保护壳|话费|话卡|加油卡|石化钱包|玩偶|鼠标|耳机|投影仪|数据线|键盘|显卡|硬盘|内存卡|存储卡|显示器|游戏机|路由器|手柄|手机壳|代练|成品号|账号交易|退款|已关闭|交易关闭|支付失败|未支付/i;
const productLikeNintendo=text=>/游戏|点卡|兑换|激活|充值|eshop|购买|数字版|任天堂|nintendo/i.test(text);
const norm=s=>String(s||'').normalize('NFKC').replace(/[®™\s《》:：·]/gu,'').toLowerCase();
export function gameSignal(log,games=[]){
 if(log.kind!=='expense'||log.purchaseLink?.kind&&!['game','auto'].includes(log.purchaseLink.kind))return null;
 const text=[log.title,log.counterparty,log.statementMemo,log.memo].filter(Boolean).join(' ').normalize('NFKC');
 if(!text||notGame.test(text)||/steam|valve/i.test(text))return null;
 const channel=channels.find(([,rx])=>rx.test(text))?.[0];
 const currency=wallet.test(text)&&(!!channel||/q[q]?币|雷蛇金/i.test(text));
 const app=['ios','googleplay'].includes(channel)||/^Apple$/i.test(log.counterparty);
 const gameTag=/^(游戏|游戏娱乐|游戏内购|游戏充值|手游)$/.test(log.category)||(log.tags||[]).some(t=>/^游戏(?:内购|充值)?$/.test(t));
 const named=titles.find(([,rx])=>rx.test(text));
 const kind=/DLC|扩展包|季票/i.test(text)?'dlc':/game\s*pass|订阅|包月|年费/i.test(text)?'subscription':topup.test(text)?'topup':'purchase';
 if(!channel&&!currency&&!app&&!gameTag&&!named&&!/游戏(?:内购|购买|充值)|游戏商城/.test(text))return null;
 if(channel==='nintendo'&&!productLikeNintendo(text))return null;
 const platform=channel||named?.[2]||(app?'ios':'other');
 const product=/兑换码|激活码|购买游戏|游戏购买|游戏本体|商店|购买|游戏支付|数字版|豪华版|标准版|purchase/i.test(text)||gameTag;
 const direct=kind!=='purchase'||product;
 const quoted=[...new Set([...text.matchAll(/《([^《》]{1,80})》/gu)].map(m=>m[1]))];
 if(quoted.length>1||titles.filter(([,rx])=>rx.test(text)).length>1)return {platform,title:'',costKind:kind,group:'review',reason:'同一笔出现多个游戏名，请核对归属'};
 const search=norm(text);
 const found=channel&&games.filter(g=>g.platform===channel&&norm(g.title).length>=3&&search.includes(norm(g.title)));
 const match=found?.length===1?found[0]:null;
 let title=named?.[0]||match?.title||quoted[0]||'';
 if(!title&&kind==='topup'){
  const mobile=String(log.title||'').match(/^([\p{L}\d·：]{2,18}手游)(?:充值|内购|点券|直充)/u);
  if(mobile)title=mobile[1];
 }
 const result={platform,title,costKind:kind};
 if(currency&&(!title||/礼品卡|点卡|oldubil|ozan|q[q]?币/i.test(text)))return {...result,costKind:'topup',group:'wallet',reason:'平台充值，尚未确定实际购买内容'};
 if(title&&direct&&(channel||named?.[2])&&(!named?.[2]||['mobile','ios','googleplay'].includes(platform))&&
    (!app||named||match||gameTag)&&!(found?.length>1&&!named)){
  return {...result,group:'ready',reason:'已识别游戏名与消费类型'};
 }
 if(/腾讯天游/.test(text)&&/使命卡片/.test(text))return {...result,title:'使命召唤手游',costKind:'topup',group:'review',reason:'商品为使命卡片，需确认所属游戏'};
 if(app&&!gameTag&&!title)return {...result,costKind:'topup',group:'store',reason:'只有商店扣款信息，可能是软件或订阅'};
 if(!channel&&!gameTag&&!named&&!/游戏(?:内购|购买|充值)/.test(text))return null;
 return {...result,group:'review',costKind:platform==='mobile'&&!title?'topup':kind,reason:title?'请核对游戏和平台':'账单没有明确游戏名'};
}

function conflicts(state,game,kind,log){
 if(game.archived||game.status==='wishlist')return true;
 if(kind==='purchase'&&['free','shared','gift'].includes(game.ownership))return true;
 return state.gameCosts.some(c=>!c.archived&&c.gameID===game.id&&c.costKind===kind&&
    (kind==='purchase'||c.source==='historical'&&(!c.date||c.date===financeDay(log.occurredAt))));
}

export function paymentReview(state,getAmount){
 const linked=new Map(),removed=new Set();
 for(const cost of state.gameCosts||[])if(cost.logID){
  if(cost.archived)removed.add(cost.logID);else linked.set(cost.logID,cost);
 }
 const muted=new Set(state.gamePaymentIgnored||[]),result=[];
 for(const log of state.logs||[]){
  if(log.kind!=='expense')continue;
  const cost=linked.get(log.id),game=cost&&state.games.find(g=>g.id===cost.gameID);
  const signal=game?{group:'linked',platform:game.platform,title:game.title,costKind:cost.costKind,reason:cost.note||'已关联账本',gameID:game.id}:gameSignal(log,state.games);
  if(!signal||removed.has(log.id)&&!game)continue;
  const amount=getAmount(state,log);
  if(!(amount>0))continue;
  if(!game&&muted.has(log.id))signal.group='ignored';
  if(signal.group==='ready'){
   const matches=state.games.filter(g=>g.platform===signal.platform&&norm(g.title)===norm(signal.title));
   if(matches.length>1||matches.some(game=>conflicts(state,game,signal.costKind,log))){
     signal.group='review';signal.reason='已有档案或本体价格，请核对后关联';
   }
  }
  result.push({...signal,log,amount,day:financeDay(log.occurredAt)});
 }
 return result;
}

// Link existing ledger rows only. Repeated scans must never re-create an
// archived link, collide with a manually entered cost or change the ledger.
export function linkGamePayment(state,log,signal,now=new Date().toISOString()){
 if(!signal||signal.group!=='ready'||state.gamePaymentIgnored?.includes(log.id)||
    state.gameCosts.some(c=>c.logID===log.id||c.id==='payment:'+log.id))return false;
 const {title,platform,costKind}=signal;
 const matches=state.games.filter(g=>g.platform===platform&&norm(g.title)===norm(title));
 let game=matches[0];
 if(matches.length>1||game&&conflicts(state,game,costKind,log))return false;
 if(!game){
  const id='payment-game:'+platform+':'+norm(title);
  if(state.games.some(g=>g.id===id))return false;
  const purchase=costKind==='purchase';
  game={id,platform,title,status:purchase?'backlog':'playing',ownership:purchase?'paid':costKind==='subscription'?'subscription':'unknown',
    purchaseDate:purchase?financeDay(log.occurredAt):'',externalID:'',hours:0,genre:'',notes:'',rating:0,finishedAt:'',
    archived:false,createdAt:now,updatedAt:now};
  state.games.push(game);
 }
 state.gameCosts.push({id:'payment:'+log.id,gameID:game.id,costKind,source:'ledger',logID:log.id,
    amount:null,date:'',note:'账单自动关联',archived:false,createdAt:now,updatedAt:now});
 return true;
}

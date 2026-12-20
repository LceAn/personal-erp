import test from 'node:test';
import assert from 'node:assert/strict';
import {seededState,upgradeState,applyRecord,applyLog,currentBalance} from '../Web/model.js';
import {gameLibrarySummary,gamesHTML} from '../Web/games.js';
import {parseGameImport,previewGameImport} from '../Web/game-import.js';
import {workspaceRoute} from '../Web/workspace.js';
const now=new Date('2026-11-04T12:00:00+08:00');
const base=()=>({...seededState(),logs:[],games:[],gameCosts:[]});
const add=(s,patch={})=>applyRecord(s,{recordType:'game',id:'g',title:'测试游戏',platform:'steam',status:'backlog',ownership:'paid',...patch});
test('old ledger gains empty library collections and preserves financial values',()=>{
 const s=base();delete s.games;delete s.gameCosts;const n=upgradeState(s);assert.deepEqual(n.games,[]);assert.deepEqual(n.gameCosts,[]);assert.deepEqual(n.logs,s.logs);assert.deepEqual(n.accounts,s.accounts);assert.deepEqual(upgradeState(n),n);
});
test('game and historical price do not create spending or change cash; zero is distinct from unknown',()=>{
 const s=base(),balance=currentBalance(s,'cmb_debit');let n=add(s,{purchasePrice:99,purchaseDate:'2026-01-01',hours:10});assert.equal(n.gameCosts.length,1);assert.equal(n.logs.length,0);assert.equal(currentBalance(n,'cmb_debit'),balance);assert.equal(gameLibrarySummary(n,now).total,99);
 n=add(n,{id:'f',title:'免费游戏',ownership:'free',purchasePrice:0});n=add(n,{id:'u',title:'待补价格'});const d=gameLibrarySummary(n,now);assert.equal(d.unknown,1);assert.equal(d.details.find(g=>g.id==='f').known,true);assert.equal(d.owned,3);
});
test('validation rejects invalid dates, negative values, unknown platform, and paid free claims',()=>{
 for(const p of [{title:''},{platform:'fake'},{hours:-1},{purchasePrice:-1},{purchaseDate:'2026-02-30'},{status:'completed'},{status:'completed',finishedAt:'2026-01-01',purchaseDate:'2026-02-01'},{ownership:'free',purchasePrice:5}])assert.throws(()=>add(base(),p));
});
test('edits preserve history, archive is reversible and does not erase spending',()=>{
 let s=add(base(),{purchasePrice:50,status:'playing'});s=add(s,{title:'新名称',hours:20});assert.equal(s.gameCosts.length,1);assert.equal(gameLibrarySummary(s,now).total,50);
 s=applyRecord(s,{recordType:'gameArchive',id:'g',archived:true});assert.equal(gameLibrarySummary(s,now).owned,0);assert.equal(gameLibrarySummary(s,now).total,50);s=applyRecord(s,{recordType:'gameArchive',id:'g',archived:false});assert.equal(s.games[0].status,'backlog');
});
test('a ledger transaction is linked once, not duplicated; DLC, refund, missing and future cases are explicit',()=>{
 let s=add(base());s=applyLog(s,{id:'buy',kind:'expense',amount:80,accountID:'cmb_debit',occurredAt:'2026-11-01'});const balance=currentBalance(s,'cmb_debit');
 s=applyRecord(s,{recordType:'gameCost',id:'c',gameID:'g',costKind:'purchase',source:'ledger',logID:'buy'});assert.equal(gameLibrarySummary(s,now).total,80);assert.equal(s.logs.length,1);assert.equal(currentBalance(s,'cmb_debit'),balance);
 assert.throws(()=>applyRecord(s,{recordType:'gameCost',gameID:'g',costKind:'dlc',source:'ledger',logID:'buy'}),/重复/);
 s=applyRecord(s,{recordType:'gameCost',id:'d',gameID:'g',costKind:'dlc',source:'historical',amount:20,date:'2026-11-02'});s=applyRecord(s,{recordType:'gameCost',id:'r',gameID:'g',costKind:'refund',source:'historical',amount:10,date:'2026-11-03'});s=applyRecord(s,{recordType:'gameCost',gameID:'g',costKind:'topup',source:'historical',amount:500,date:'2027-01-01'});assert.equal(gameLibrarySummary(s,now).total,90);
 s={...s,logs:[]};assert.equal(gameLibrarySummary(s,now).total,10);assert.equal(gameLibrarySummary(s,now).details[0].missing,true);assert.equal(gameLibrarySummary(s,now).unknown,1);
});
test('refund associations require income and regular costs require expense; removed association can be recovered',()=>{
 let s=add(base());s=applyLog(s,{id:'refund',kind:'income',amount:20,accountID:'cmb_debit',occurredAt:'2026-11-03'});assert.throws(()=>applyRecord(s,{recordType:'gameCost',gameID:'g',costKind:'purchase',source:'ledger',logID:'refund'}));
 s=applyRecord(s,{recordType:'gameCost',id:'c',gameID:'g',costKind:'refund',source:'ledger',logID:'refund'});assert.equal(gameLibrarySummary(s,now).total,-20);s=applyRecord(s,{recordType:'gameCostArchive',id:'c',archived:true});assert.equal(gameLibrarySummary(s,now).total,0);s=applyRecord(s,{recordType:'gameCostArchive',id:'c',archived:false});assert.equal(gameLibrarySummary(s,now).total,-20);
});
test('wishlist excludes ownership and cannot have spending; subscriptions are not asserted as permanent ownership',()=>{
 const s=add(base(),{status:'wishlist'});assert.equal(gameLibrarySummary(s,now).owned,0);assert.throws(()=>applyRecord(s,{recordType:'gameCost',gameID:'g',costKind:'purchase',source:'historical',amount:20}),/愿望单/);assert.match(gamesHTML(add(base(),{ownership:'subscription'})),/使用权随订阅有效期变化/);
});
test('same-platform duplicate protection preserves legitimate cross-platform copies and Uplay alias',()=>{
 let s=add(base());assert.throws(()=>add(s,{id:'g2',title:'测试游戏'}),/已有/);s=add(s,{id:'epic',platform:'epic'});s=add(s,{id:'ubi',platform:'UPLAY'});assert.equal(s.games.length,3);assert.equal(s.games[2].platform,'ubisoft');
});
test('Steam JSON converts minutes into hours without inventing price or date',()=>{
 const rows=parseGameImport(JSON.stringify({response:{games:[{appid:123,name:'Game',playtime_forever:90}]}}));assert.equal(rows[0].hours,1.5);assert.equal(rows[0].purchasePrice,null);assert.equal(rows[0].externalID,'123');assert.equal(rows[0].purchaseDate,undefined);
});
test('CSV handles BOM, escaped quotes, newlines and zero/blank prices; rejects foreign currency',()=>{
 const rows=parseGameImport('\uFEFF游戏名称,平台,购入金额,备注\r\n"Game, A",Steam,0,"a""b\nline"\r\nGame B,Epic,,');assert.equal(rows.length,2);assert.equal(rows[0].notes,'a"b\nline');assert.equal(rows[0].purchasePrice,'0');assert.equal(rows[1].purchasePrice,null);
 const p=previewGameImport(base(),'游戏名称,平台,购入金额,币种\n美元游戏,Steam,10,USD');assert.equal(p.rows.length,0);assert.match(p.errors[0].message,/人民币/);assert.throws(()=>parseGameImport('游戏名称,平台\n"未闭合,Steam'));
});
test('batch import preview and application skip duplicates without overwriting manual fields; invalid batch is atomic',()=>{
 const s=add(base(),{notes:'我的笔记',purchasePrice:50});const text=JSON.stringify([{title:'测试游戏',platform:'steam',notes:'overwrite'},{title:'New',platform:'epic',purchasePrice:0,ownership:'free'},{title:'New',platform:'epic'}]);const p=previewGameImport(s,text);assert.equal(p.rows.length,1);assert.equal(p.duplicates.length,2);assert.equal(s.games.length,1);
 let n=applyRecord(s,{recordType:'gameImport',rows:p.rows});n=applyRecord(n,{recordType:'gameImport',rows:p.rows});assert.equal(n.games.length,2);assert.equal(n.games.find(g=>g.id==='g').notes,'我的笔记');assert.equal(n.logs.length,0);
 assert.throws(()=>applyRecord(s,{recordType:'gameImport',rows:[{title:'ok',platform:'epic'},{title:'bad',platform:'fake'}]}));assert.equal(s.games.length,1);
});
test('yearly statistics exclude undated and future costs but cumulative includes undated, with safe HTML and navigation',()=>{
 let s=add(base(),{title:'<img onerror=alert(1)>',purchasePrice:50});s=applyRecord(s,{recordType:'gameCost',gameID:'g',costKind:'dlc',source:'historical',amount:10,date:'2026-01-01'});const d=gameLibrarySummary(s,now);assert.equal(d.total,60);assert.equal(d.year,10);assert.equal(d.undated,1);assert.match(gamesHTML(s),/&lt;img/);assert.ok(!gamesHTML(s).includes('<img onerror'));assert.equal(workspaceRoute('#games').view,'games');
});
test('preview, failed batches, archive and removed costs do not mutate input objects',()=>{
 const s=add(base(),{purchasePrice:10});const before=JSON.stringify(s);
 previewGameImport(s,'游戏名称,平台\n新增游戏,Epic');applyRecord(s,{recordType:'gameArchive',id:'g',archived:true});applyRecord(s,{recordType:'gameCostArchive',id:s.gameCosts[0].id,archived:true});
 assert.throws(()=>applyRecord(s,{recordType:'gameImport',rows:[{title:'有效游戏',platform:'epic'},{title:'坏游戏',platform:'invalid'}]}));assert.equal(JSON.stringify(s),before);
});
test('HTTP batch larger than legacy 100 KB persists after reopen, and invalid batch leaves no partial records',async()=>{
 const {mkdtemp,rm}=await import('node:fs/promises'),{tmpdir}=await import('node:os'),{join}=await import('node:path');const {JsonFileStore}=await import('../server/persistence.js'),{createApp}=await import('../server/index.js');
 const dir=await mkdtemp(join(tmpdir(),'erp-games-api-')),file=join(dir,'state.json'),store=new JsonFileStore(file);await store.init(base());const server=await createApp({store});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const post=data=>fetch(`http://127.0.0.1:${server.address().port}/api/record`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)});
 try{
  const rows=Array.from({length:30},(_,i)=>({title:`游戏 ${i}`,platform:'steam',notes:'a'.repeat(5000)}));let response=await post({recordType:'gameImport',rows});assert.equal(response.status,200);const state=await response.json();assert.equal(state.games.length,30);assert.equal(state.logs.length,0);
  response=await post({recordType:'gameImport',rows:[{title:'应该回滚',platform:'epic'},{title:'无效',platform:'invalid'}]});assert.equal(response.status,422);await response.text();const reopened=new JsonFileStore(file);await reopened.init();assert.equal((await reopened.load()).games.length,30);
 }finally{await new Promise(r=>server.close(r));await rm(dir,{recursive:true,force:true});}
});
test('linking an existing purchase replaces the original cost source rather than counting both',()=>{
 let s=add(base(),{purchasePrice:100});s=applyLog(s,{id:'buy',kind:'expense',amount:80,accountID:'cmb_debit',occurredAt:'2026-11-01'});
 assert.throws(()=>applyRecord(s,{recordType:'gameCost',gameID:'g',costKind:'purchase',source:'ledger',logID:'buy'}),/避免重复/);
 s=applyRecord(s,{recordType:'gameCost',id:s.gameCosts[0].id,gameID:'g',costKind:'purchase',source:'ledger',logID:'buy'});assert.equal(gameLibrarySummary(s,now).total,80);assert.equal(s.gameCosts.length,1);assert.equal(s.logs.length,1);
});
test('offline optimistic batch and server replay use identical child IDs for later cost links',()=>{
 const input={recordType:'gameImport',id:'offline-batch',rows:[{title:'导入游戏',platform:'steam'}]},local=applyRecord(base(),input),server=applyRecord(base(),input);assert.equal(local.games[0].id,server.games[0].id);
 const cost={recordType:'gameCost',id:'offline-cost',gameID:local.games[0].id,costKind:'purchase',source:'historical',amount:20};const next=applyRecord(server,cost);assert.equal(gameLibrarySummary(next,now).total,20);
});

test('游戏库选项包含仅有愿望单的平台，按页渲染，关闭封面时不请求图片',()=>{
 const rows=Array.from({length:77},(_,index)=>({title:'游戏 '+index,platform:'steam',externalID:String(index+1)}));
 const s=applyRecord(base(),{recordType:'gameImport',rows:[...rows,{title:'待购收藏',platform:'gog',status:'wishlist'}]});
 const view=gamesHTML(s,{layout:'list',covers:false});
 assert.equal((view.match(/data-game-detail=/g)||[]).length,40);
 assert.match(view,/as-list/);assert.match(view,/GOG/);assert.doesNotMatch(view,/api\/steam\/art/);
 assert.equal((gamesHTML(s,{page:2}).match(/data-game-detail=/g)||[]).length,38);
 assert.match(gamesHTML(s,{platform:'gog',status:'wishlist'}),/待购收藏/);
 assert.match(gamesHTML(s,{query:'游戏 22'}),/api\/steam\/art\?appid=23/);
 assert.doesNotMatch(gamesHTML(s),/<img[^>]+https?:/);
});

test('Steam 时长同步只匹配相同编号，保留手动进度、笔记、开销和较大时长',()=>{
 const s=add(base(),{hours:2,externalID:'77',notes:'手写',status:'paused',purchasePrice:49});
 const sync=(state,hours)=>applyRecord(state,{recordType:'gameImport',refreshSteam:true,rows:[{platform:'steam',externalID:'77',title:'新名称',hours,status:'playing'}]});
 const next=sync(sync(s,20),4);
 assert.equal(next.games.length,1);
 assert.deepEqual(next.games[0],{...s.games[0],hours:20});
 assert.deepEqual(next.gameCosts,s.gameCosts);
 assert.equal(s.games[0].hours,2);
 assert.equal(applyRecord(s,{recordType:'gameImport',rows:[{platform:'steam',externalID:'77',title:'新名称',hours:22}]}).games[0].hours,2);
});

test('订阅补录按订阅开销计入，不将未知价格和免费领取混淆',()=>{
 const s=add(base(),{ownership:'subscription',purchasePrice:8.5});
 assert.equal(s.gameCosts[0].costKind,'subscription');
 assert.equal(gameLibrarySummary(s).unknown,0);
 assert.equal(gameLibrarySummary(add(base(),{ownership:'free'})).unknown,0);
 assert.equal(gameLibrarySummary(add(base())).unknown,1);
});

test('Steam 封面按 ID 合并请求且只接受可信来源的小型 JPEG',async()=>{
 const {gameArt}=await import('../server/game-art.js');
 let n=0;
 const fixture=async url=>{
  assert.equal(new URL(url).hostname,'shared.fastly.steamstatic.com');
  n++;
  return new Response(Uint8Array.from([255,216,255,217]),{headers:{'Content-Type':'image/jpeg'}});
 };
 assert.equal(await gameArt('abc',fixture),null);
 const [a,b]=await Promise.all([gameArt('8851',fixture),gameArt('8851',fixture)]);
 assert.deepEqual(a,b);assert.equal(a.byteLength,4);assert.equal(n,1);
 assert.equal(await gameArt('8852',async()=>new Response('no image')),null);
 assert.equal(await gameArt('8853',async()=>new Response('x',{headers:{'Content-Type':'image/jpeg','Content-Length':'3000000'}})),null);
});

import {steamMoney,steamInfo} from '../Web/steam-history.js';
import {steamMatches,readSteamTable,receiptPanel} from '../Web/steam-receipts.js';
import {JSDOM} from 'jsdom';
const sales=(...orders)=>({recordType:'steamHistory',orders});
const order=(name='测试游戏',amount='¥ 19.00',payment='购买\n支付宝')=>['2026 年 11 月 1 日',name,payment,amount];
function paySteam(s,amount,id='pay',via='alipay'){
 const n=applyLog(s,{kind:'expense',accountID:'cmb_debit',id,title:'Steam Purchase',counterparty:'Steam',amount,occurredAt:'2026-11-01T15:42:00+08:00'});
 return {...n,logs:n.logs.map(l=>l.id===id?{...l,importKey:via+':'+id}:l)};
}
test('Steam 合购用分项价，共用一条订单流水，重放、清除和查看均不改动收支',()=>{
 const s=paySteam(add(add(base()),{id:'b',title:'第二款'}),19);
 const r=order('测试游戏\n第二款');r[4]=['测试游戏 - ¥ 18.00','第二款 - ¥ 1.00'];
 const t=applyRecord(s,sales(r)),replay=applyRecord(t,sales(r)),d=gameLibrarySummary(replay,now);
 assert.equal(d.total,19);assert.deepEqual(d.costs.map(c=>c.amount),[18,1]);assert.deepEqual(d.costs.map(c=>c.logID),['pay','pay']);assert.equal(steamMatches(t).links.size,1);
 assert.deepEqual(t.gameCosts,replay.gameCosts);assert.deepEqual(replay.steamHistory,t.steamHistory);assert.deepEqual(s.logs,t.logs);assert.equal(s.gameCosts.length,0);
 assert.throws(()=>applyRecord(t,{recordType:'gameCost',gameID:'b',source:'ledger',costKind:'dlc',logID:'pay'}),/Steam/);
 assert.throws(()=>applyRecord(t,{recordType:'gameCostArchive',id:d.costs[0].id,archived:true}),/Steam/);
 const cleared=applyRecord(t,{recordType:'clearSteamHistory'});assert.deepEqual(cleared.gameCosts,[]);assert.equal(cleared.steamHistory,undefined);assert.deepEqual(cleared.logs,s.logs);
});
test('Steam 仅有合计时不平均分摊，补收据先校验合计，保留手动价格',()=>{
 const s=add(add(base(),{purchasePrice:8}),{id:'b',title:'第二款'}),r=order('测试游戏\n第二款');
 const t=applyRecord(s,sales(r));assert.equal(t.gameCosts.length,1);assert.equal(t.steamHistory.orders[0].items[0].minor,null);
 r[4]=['测试游戏 - ¥ 9.00','第二款 - ¥ 11.00'];assert.throws(()=>applyRecord(t,sales(r)),/合计/);
 r[4][0]='测试游戏 - ¥ 8.00';const u=applyRecord(t,sales(r));assert.deepEqual(u.gameCosts.map(c=>c.amount),[8,11]);assert.equal(u.steamHistory.orders.length,1);
});
test('Steam 钱包组合支付只关联外部金额，账单迟到、重复、忽略、商户不符和金额变化均重新核对',()=>{
 const r=order('测试游戏','¥ 19.00','购买\n¥ 10.20 钱包\n¥ 8.80 微信支付');
 const s=applyRecord(add(base()),sales(r));assert.equal(steamMatches(s).links.size,0);
 const t=paySteam(paySteam(s,8.8,'wrong'),8.8,'right','wechat');assert.deepEqual([...steamMatches(t).links.values()],['right']);assert.equal(gameLibrarySummary(t,now).total,19);
 assert.equal(steamMatches(paySteam(t,8.8,'dup','wechat')).links.size,0);
 const change=props=>({...t,logs:t.logs.map(l=>l.id==='right'?{...l,...props}:l)});
 for(const edit of [{counterparty:'其他',title:'其他商品'},{purchaseLink:{kind:'ignore'}},{entries:[]},{occurredAt:'2026-11-02'}])assert.equal(steamMatches(change(edit)).links.size,0);
 const duplicates=applyRecord(t,sales(r,r));assert.equal(duplicates.steamHistory.orders.length,2);assert.equal(steamMatches(duplicates).links.size,0);
});
test('Steam 退款配对后重买，送礼、外币、钱包充值和免费许可不重复计入人民币',()=>{
 const s=add(add(base()),{id:'b',title:'赠品'});
 const inOrder=order(),r=order('测试游戏\n退款','¥ 19.00','退款\n支付宝'),later=order('测试游戏','¥ 6.00');later[0]='2026-11-03';r[0]='2026-11-02';
 const input=sales(later,r,inOrder,order('测试游戏\n礼物已发送给 某人','¥ 35.00','礼物购买\n支付宝'),order('已购买 20.00 钱包资金','¥ 20.00'),order('第二款','1.299,99 руб.','购买\n钱包'));
 input.licenses=[['2026-10-20','赠品','免费赠送']];
 const t=applyRecord(s,input),d=gameLibrarySummary(t,now);assert.equal(d.total,6);assert.equal(d.unknown,0);assert.equal(d.details[1].ownership,'free');assert.equal(d.details[0].purchaseDate,'2026-11-03');
 assert.equal(steamInfo(t).gifts.get('CNY'),3500);assert.equal(steamInfo(t).totals.get('RUB'),129999);assert.equal(JSON.stringify(t.steamHistory).includes('某人'),false);
 assert.deepEqual(steamMoney('Rp 10 000'),{currency:'IDR',minor:1000000});assert.equal(steamMoney('$ 12'),null);
});
test('Steam 表格只读可见列，保留总计，分开多商品，页面脚本和支付标识不会保存',()=>{
 const dom=new JSDOM('');
 const html='<table><tr><td class="wht_date">2026 年 11 月 1 日</td><td class="wht_items"><div>测试游戏</div><div>第二款</div><script>secret</script></td><td class="wht_type">购买<br>支付宝</td><td>¥ 239</td><td class="wht_total">¥ 19.00</td><td>无关余额</td></tr></table>';
 const x=readSteamTable(html,dom.window.document);
 assert.equal(x.orders[0][1],'测试游戏\n第二款');assert.equal(x.orders[0][3],'¥ 19.00');assert.doesNotMatch(JSON.stringify(x),/239|secret|无关余额/);
 const t=applyRecord(add(base()),x);assert.equal(t.gameCosts.length,0);assert.match(receiptPanel(t,true),/待拆分/);dom.window.close();
});
test('Steam 确认过的立减金额只影响流水匹配，未确认的近似金额不配对',()=>{
 const r=order(),s=paySteam(add(base()),18.9);assert.equal(steamMatches(applyRecord(s,sales(r))).links.size,0);
 r[5]=1890;const t=applyRecord(s,sales(r));assert.equal(steamMatches(t).links.size,1);assert.equal(gameLibrarySummary(t,now).total,19);
 assert.equal(steamMatches(applyRecord(t,sales(order()))).links.size,1);
});

test('separate mobile top-ups from desktop copies and reflect partial refunds without extra ledger entries',()=>{
 let s=add(base(),{title:'Call of Duty®'});
 const buy=(state,id,title,amount)=>applyLog(state,{kind:'expense',accountID:'cmb_debit',id,title,amount,occurredAt:'2026-11-01T00:00:00Z'});
 s=buy(s,'top-1','使命召唤手游充值',99);
 s=buy(s,'top-2','使命召唤手游充值',99);
 s=buy(s,'top-3','【免密直充】使命召唤手游CP点券',62.56);
 s=buy(s,'buy-1','微软商店骑马与砍杀2',27);
 s=buy(s,'buy-2','微软Xbox 盗贼之海 豪华版 兑换码',26.5);
 assert.equal(s.logs.length,5);
 const original=JSON.stringify(s.logs);
 const backfill=applyRecord({...s,games:s.games.slice(0,1),gameCosts:[]},{recordType:'gamePaymentScan'});
 assert.equal(backfill.games.length,4);
 assert.equal(backfill.gameCosts.length,5);
 assert.equal(JSON.stringify(backfill.logs),original);
 s=applyRecord(s,{recordType:'gamePaymentScan'});
 const report=gameLibrarySummary(s,now);
 assert.equal(report.total,314.06);
 assert.equal(report.details.find(g=>g.platform==='mobile').cost,260.56);
 assert.equal(report.details.find(g=>g.platform==='steam').cost,0);
 assert.equal(report.platforms.find(p=>p.id==='xbox').amount,53.50);
 s=applyLog(s,{kind:'purchaseRefund',amount:25,id:'partial',refundOfID:'top-1',occurredAt:'2026-11-02T00:00:00Z'});
 assert.equal(gameLibrarySummary(s,now).total,289.06);
 const cost=s.gameCosts.find(c=>c.logID==='top-3');
 s=applyRecord(s,{recordType:'gameCostArchive',id:cost.id,archived:true});
 s=applyRecord(s,{recordType:'gamePaymentScan'});
 assert.equal(s.gameCosts.length,5);
 assert.equal(s.gameCosts.filter(c=>!c.archived).length,4);
});
test('ambiguous store receipts and wallet funding require explicit attribution; peripherals stay out',async()=>{
 const {paymentReview}=await import('../Web/game-payments.js');
 let s=base();
 for(const title of ['App Store & Apple Music','任天堂 eShop 充值点卡','腾讯天游 使命卡片','腾讯天游 礼包','微软 Xbox 游戏手柄','美国话费充值卡','Steam Purchase','腾讯云服务','石化钱包充值','原神官方手办','Microsoft 365 个人版']){
  s=applyLog(s,{kind:'expense',title,id:title,accountID:'cmb_debit',amount:3,occurredAt:'2026-11-01T00:00:00Z'});
 }
 assert.equal(s.gameCosts.length,0);
 const review=paymentReview(s,()=>3);
 assert.deepEqual(review.map(r=>r.group).sort(),['review','review','store','wallet']);
 const resolve=(state,action)=>applyRecord(state,{recordType:'gamePaymentDecision',action,logID:'腾讯天游 使命卡片',title:'使命召唤手游',platform:'手游',costKind:'topup'});
 s=resolve(s,'ignore');assert.equal(paymentReview(s,()=>3).filter(r=>r.group==='ignored').length,1);
 s=resolve(s,'undo');s=resolve(s,'link');assert.equal(s.gameCosts.length,1);
 assert.equal(s.logs.length,11);assert.throws(()=>resolve(s,'link'));
});
test('multi-store imports recognise aliases, explicit quoted purchases and platform-specific titles',()=>{
 const data=parseGameImport('游戏名称,平台\n测试一,Google Play\n测试二,谷歌商店\n测试三,手游\n测试四,微软商店\n测试五,GOG Galaxy\n测试六,Uplay\n测试七,App Store');
 assert.deepEqual(data.map(r=>r.platform),['googleplay','googleplay','mobile','xbox','gog','ubisoft','ios']);
 let s=base();
 for(const title of ['Epic Games 购买《示例航线》','Uplay 购买《示例航线》','GOG 购买《示例航线》','Google Play 原神月卡','App Store 原神内购']){
  s=applyLog(s,{kind:'expense',title,id:title,accountID:'cmb_debit',amount:5,occurredAt:'2026-11-01T00:00:00Z'});
 }
 assert.deepEqual(s.games.map(g=>g.platform),['epic','ubisoft','gog','googleplay','ios']);
 assert.equal(gameLibrarySummary(s,now).total,25);
});

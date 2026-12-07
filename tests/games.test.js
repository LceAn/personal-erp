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

import test from 'node:test';
import assert from 'node:assert/strict';
import {mediaMatches} from '../server/posters.js';
import {booksHTML,moviesHTML} from '../Web/life.js';
import {movieSelection,movieStats,matchingTickets,movieDetailHTML} from '../Web/movie-library.js';
import {collectionArt} from '../Web/collection-art.js';
import {seededState,applyLog} from '../Web/model.js';
import {gamesHTML} from '../Web/games.js';
import {purchaseSnapshot} from '../Web/purchase-links.js';

const films=[
  {id:'one',title:'海边的风',director:'一帆',year:2023,watchedAt:'2026-12-24',status:'watched',runtime:90,rating:4.5,kind:'film'},
  {id:'two',title:'候鸟',status:'wishlist',rating:5},
  {id:'three',title:'灯火',watchedAt:'2025-12-25',status:'archived',archivedFrom:'watched',rating:3},
  {id:'four',title:'回廊',watchedAt:'2027-01-03',status:'watched',rating:1},
];
test('影视资料只有正式片名或别名一致且不冲突的年份才会自动补全',()=>{
  const detail={title:'候鸟',aliases:['Passage Birds'],year:'2015'};
  assert.ok(mediaMatches(detail,'《候鸟》',2015));
  assert.ok(mediaMatches(detail,'passage  BIRDS'));
  assert.ok(!mediaMatches(detail,'候鸟',2008));
  assert.ok(!mediaMatches(detail,'候鸟 2',2015));
  assert.ok(!mediaMatches(detail,'候',2015));
  assert.ok(!mediaMatches(detail,'风',2015));
  assert.ok(!mediaMatches(null,'候鸟',2015));
  assert.ok(!mediaMatches({title:'候鸟'},'候鸟',2015));
});
test('观看统计保留历史归档；不把想看或未来作品作为看过评分',()=>{
  const d=movieStats({movies:films},'2026-12-31');
  assert.equal(d.seen.length,2);
  assert.equal(d.rated.length,2);
  assert.equal(d.avg,3.75);
  assert.equal(d.annual,90);
  assert.deepEqual(movieSelection({movies:films},'all','','2025').map(r=>r.title),['灯火']);
  assert.deepEqual(movieSelection({movies:films},'all','海边 一帆','2026',{kind:'film'}).map(r=>r.id),['one']);
  assert.equal(movieSelection({movies:films},'wishlist','','2026').length,1);
});
test('电影票只对唯一同名作品列出原单，保留票款实际发生日期和退款',()=>{
  const film=films[0];
  let s=applyLog({...seededState(),logs:[],movies:[film]},{kind:'expense',id:'ticket',accountID:'alipay',title:'电影票《海边的风》',amount:69.9,occurredAt:'2026-12-20'});
  s=applyLog(s,{kind:'purchaseRefund',id:'back',amount:30,refundOfID:'ticket',title:'退票',occurredAt:'2026-12-23'});
  const {groups}=purchaseSnapshot(s);
  const rows=matchingTickets(s.movies,film,groups);
  assert.equal(rows.length,1);
  assert.equal(rows[0].net,39.9);
  assert.match(movieDetailHTML(s,film,groups),/data-log-id="ticket"/);
  assert.equal(matchingTickets([...s.movies,{...film,id:'remake'}],film,groups).length,0);
  assert.doesNotMatch(movieDetailHTML(s,film,groups,{edit:false}),/data-life-archive|data-movie-ticket/);
});
test('本地封面稳定、没有外链，查询结果翻页可达，用户标题作为文本处理',()=>{
  const title='</span><svg onload=alert(1)>';
  const cover=collectionArt(title,'game');
  assert.equal(cover,collectionArt(title,'game'));
  assert.doesNotMatch(cover,/onload=|<img |https?:/);
  const s={movies:Array.from({length:54},(_,i)=>({id:'m'+i,title:'作品 '+i,status:'watched'}))};
  const html=moviesHTML(s,'all','','all',{posterSource:'off',layout:'list',page:2,order:'title'});
  assert.match(html,/data-movie-detail="m53"/);
  assert.match(html,/ca-film/);
  assert.equal((html.match(/data-movie-detail=/g)||[]).length,6);
  assert.doesNotMatch(html,/\/api\/poster/);
  assert.match(gamesHTML({...seededState(),games:[]}),/data-game-import/);
});
test('想读超过 14 本和读完超过 60 本仍能打开最后一本，归档按钮携带集合类型和目标 ID',()=>{
  const state={books:Array.from({length:100},(_,n)=>({id:'b'+n,title:'图书'+n,status:n<72?'completed':'planned',finishedAt:n<72?'2026-01-01':''}))};
  const html=booksHTML(state,'all','',{pages:{2026:1,planned:1},selected:'b71'});
  assert.match(html,/data-book="b99"/);
  assert.match(html,/data-book-detail="b71"/);
  assert.match(html,/data-life-archive="book" data-life-id="b71"/);
  const list=booksHTML(state,'all','',{layout:'list',selected:'b99',posterSource:'off'});
  assert.match(list,/class="bk-line"/);
  assert.match(list,/data-book-detail="b99"/);
  assert.doesNotMatch(list,/\/api\/poster/);
});


import {digitalReceipts,receiptSelection,receiptCSV,receiptLocation,receiptCenterHTML} from '../Web/digital-receipts.js';
import {applyRecord} from '../Web/model.js';

function addReceipt(state,id,title,amount,occurredAt='2026-12-04'){
  return applyLog(state,{id,title,kind:'expense',amount,accountID:'alipay',occurredAt});
}
test('digital payment evidence deduplicates linked subscriptions, AI and software, with refunds applied once to the original year',()=>{
  let state={...seededState(),logs:[]};
  state=addReceipt(state,'music','网易云音乐会员',78.99,'2025-11-01');
  state=addReceipt(state,'soft','Typora',89);
  state=addReceipt(state,'game','Steam 游戏购买',20);
  state=addReceipt(state,'ai','ChatGPT Plus 订阅',150);
  state=addReceipt(state,'future','腾讯视频会员',10,'2027-01-02');
  state=addReceipt(state,'bundle','CleanMyMac 3 激活码 等多件合并支付',18);
  state=addReceipt(state,'bar','App Store & Apple Music',12);
  state=addReceipt(state,'other','晚饭',30);
  state=applyLog(state,{kind:'purchaseRefund',id:'refund',amount:10,refundOfID:'music',title:'退款',occurredAt:'2026-12-19'});
  const before=structuredClone(state);
  const report=digitalReceipts(state,'2026-12-26');
  assert.deepEqual(state,before);
  assert.deepEqual(report.rows.map(row=>row.id).sort(),['ai','game','music','soft']);
  assert.deepEqual(report.reviews.map(row=>row.id).sort(),['bar','bundle']);
  assert.deepEqual(report.other.map(row=>row.id),['other']);
  assert.equal(report.rows.find(r=>r.id==='ai').type,'ai');
  const total=receiptSelection(report);
  assert.equal(total.net,32799);assert.equal(total.refunded,1000);
  assert.equal(receiptSelection(report,{type:'game'}).net,2000);
  assert.equal(receiptSelection(report,{year:'2025',query:'支付宝 网易'}).net,6899);
  assert.equal(receiptSelection(report,{year:'2026'}).refunded,0);
  assert.equal(receiptSelection(digitalReceipts(state,'2026-12-07')).refunded,0);
  assert.equal(receiptSelection(report,{sort:'high'}).filtered[0].id,'ai');
  assert.equal(receiptCSV(total).trim().split(/\r?\n/).length,5);
  assert.doesNotMatch(receiptCSV(total),/晚饭|组合订单|App Store/);
});
test('confirming a receipt keeps the ledger intact, suppresses ignored matches and shows the correct paginated source',()=>{
  let state={...seededState(),logs:[]};
  for(let i=1;i<20;i++)state=addReceipt(state,'s'+i,'Typora',35,'2025-03-'+String(i).padStart(2,'0'));
  assert.deepEqual(receiptLocation(state,'s1'),{mode:'rows',page:2});
  const entries=state.logs.find(r=>r.id==='s19').entries;
  state=applyRecord(state,{recordType:'purchaseLink',logID:'s19',choice:'ignore'});
  assert.equal(receiptLocation(state,'s19').mode,'other');
  state=applyRecord(state,{recordType:'purchaseLink',logID:'s19',choice:'digital',name:'设计工具 <页面>'});
  const report=digitalReceipts(state);
  assert.equal(report.rows.length,19);assert.equal(state.logs.length,19);
  assert.deepEqual(state.logs.find(r=>r.id==='s19').entries,entries);
  const html=receiptCenterHTML(state,{},true);
  assert.match(html,/设计工具 &lt;页面&gt;/);
  assert.doesNotMatch(html,/data-drc-edit|data-purchase-profile|data-open-log|补关联/);
  assert.match(receiptCenterHTML({...state,logs:[]}),/导入账单/);
});

test('批量截图只链接当前账本中还存在的物品和行程，去重并保护其他用户的图片',async()=>{
  const {PurchaseScreenshots}=await import('../server/purchase-screenshots.js');
  const {photoHTML}=await import('../Web/screenshot-archive.js');
  const archive=new PurchaseScreenshots('.',null);
  const shot=(letter,status,ids,owner='owner')=>({id:'shot-'+letter.repeat(48),name:'截图项目',owner,
    at:'2026-12-12T04:00:00.000Z',status,batch:ids.map(target=>({target}))});
  const store={load:async()=>({
    purchaseScreenshots:[shot('a','stored',['removed','camera']),shot('b','trip',['lake','lake']),
      shot('c','stored',['removed']),shot('d','stored',['camera'],'another')],
    possessions:[{id:'camera',name:'胶片 <A>',memo:'私有字段'}],
    trips:[{id:'lake',title:'湖边'}],
  })};
  const result=await archive.list(store,'owner',0,'all');
  assert.equal(result.total,3);
  const [gone,trip,goods]=result.items;
  assert.equal(gone.missing,true);
  assert.deepEqual(trip.linkedTargets,[{id:'lake',name:'湖边'}]);
  assert.deepEqual(goods.linkedTargets,[{id:'camera',name:'胶片 <A>'}]);
  assert.equal(goods.batchCount,2);
  assert.doesNotMatch(JSON.stringify(result),/私有字段/);
  assert.match(photoHTML(trip,true),/href="#travel\?trip=lake"/);
  const html=photoHTML(goods,true);
  assert.match(html,/data-open-possession="camera"/);
  assert.match(html,/胶片 &lt;A&gt;/);
  assert.doesNotMatch(html,/data-remove-screenshot|data-open-possession="removed"/);
});

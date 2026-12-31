import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeTicket,parseTicketText,stationPlace,sortTickets,dayShift,tripMoves,distanceKm,ticketHTML} from '../Web/tickets.js';
import {applyRecord,seededState,totals} from '../Web/model.js';
import {calendarMonth} from '../Web/calendar.js';
import {atlasModel} from '../Web/atlas-model.js';

const ledger=()=>{const state=seededState(),account=state.accounts.find(row=>row.kind==='cash').id;
  state.trips=[{id:'t1',title:'北京周末',destination:'北京',places:'',status:'completed',startDate:'2026-12-25',endDate:'2026-12-27',routeStops:[]},{id:'t2',title:'别的',destination:'成都',places:'',status:'planned',startDate:'2027-01-01',endDate:'2027-01-02',routeStops:[]}];
  state.logs=['a','b'].map(id=>({id,occurredAt:'2026-12-01T04:00:00.000Z',kind:'expense',title:'车票',memo:'',tags:[],category:'交通',entries:[{id:'e'+id,accountID:account,monetaryDelta:-553,note:''}]}));
  return state;};
const ticket={recordType:'tripTicket',id:'t1',ticketID:'k1',mode:'rail',code:'g7',from:'上海虹桥',to:'北京南',departAt:'2026-12-25T08:00',arriveAt:'2026-12-25T12:29',seat:'05车12F',price:'553',logID:'a'};

test('登记票据：关联已有流水、不重复记账，余额不变',()=>{
  const state=ledger(),before=totals(state).trueNetWorth,next=applyRecord(state,ticket),row=next.trips[0].tickets[0];
  assert.equal(next.logs.length,2);assert.equal(totals(next).trueNetWorth,before);
  assert.equal(next.logs.find(log=>log.id==='a').tripID,'t1');assert.equal(row.code,'G7');assert.equal(row.price,553);
  // 断网重试同一条请求，不会多出一张票。
  assert.equal(applyRecord(next,ticket).trips[0].tickets.length,1);
  const edited=applyRecord(next,{...ticket,seat:'06车1A'});assert.equal(edited.trips[0].tickets[0].seat,'06车1A');assert.equal(edited.trips[0].tickets.length,1);
  const removed=applyRecord(next,{recordType:'tripTicketDelete',id:'t1',ticketID:'k1'});assert.equal(removed.trips[0].tickets.length,0);assert.equal(removed.logs.length,2);
});
test('一笔账单只能对应一张票，也不能抢别的行程的账单',()=>{
  const next=applyRecord(ledger(),ticket);
  assert.throws(()=>applyRecord(next,{...ticket,ticketID:'k2'}),/另一张票据/);
  assert.throws(()=>applyRecord(next,{...ticket,id:'t2',ticketID:'k3'}),/另一趟旅行/);
  assert.throws(()=>applyRecord(next,{...ticket,logID:'nope'}),/已有支出/);
  assert.throws(()=>applyRecord(next,{...ticket,id:'missing'}),/已不存在/);
  const freed=applyRecord(next,{recordType:'tripLogLink',tripID:'',logID:'a'});assert.equal(freed.trips[0].tickets[0].logID,'');
});
test('修改旅行资料不会丢掉票据',()=>{
  const next=applyRecord(ledger(),ticket),trip=next.trips[0];
  assert.equal(applyRecord(next,{recordType:'trip',...trip,title:'改名',tickets:undefined}).trips[0].tickets?.length,1);
});
test('时间校验：陆路到达不能早于出发，跨日界线的航班可以',()=>{
  const base={mode:'rail',from:'北京',to:'上海',departAt:'2026-12-25T08:00'};
  assert.throws(()=>normalizeTicket({...base,arriveAt:'2026-12-25T07:00'}),/不能早于/);
  assert.throws(()=>normalizeTicket({...base,departAt:'2026-02-30T08:00'}),/有效/);
  assert.throws(()=>normalizeTicket({...base,to:' '}),/到达地/);assert.throws(()=>normalizeTicket({...base,price:-1}),/票价/);
  const pacific=normalizeTicket({mode:'flight',from:'东京',to:'洛杉矶',departAt:'2026-12-25T17:00',arriveAt:'2026-12-25T10:00'});assert.equal(dayShift(pacific),0);
  assert.equal(dayShift({departAt:'2026-12-25T23:30',arriveAt:'2026-12-26T02:00'}),1);
  assert.deepEqual(sortTickets([{id:1,departAt:''},{id:2,departAt:'2026-01-02T01:00'},{id:3,departAt:'2026-01-01T01:00'}]).map(row=>row.id),[3,2,1]);
});
test('车站和机场能落到城市，认不出时不乱猜',()=>{
  for(const [name,city] of [['北京南','北京'],['上海虹桥T2','上海'],['浦东国际机场','上海'],['NRT','东京'],['兰州西站','兰州'],['首都T3','北京'],['上饶站','上饶']])assert.equal(stationPlace(name)?.city,city,name);
  assert.equal(stationPlace('某某基地'),null);assert.equal(stationPlace(''),null);
});
test('订票短信只预填认得出的内容',()=>{
  assert.deepEqual(parseTicketText('您已购12月25日G7次05车12F号北京南08:00开，北京南-上海虹桥',{year:2026}),{mode:'rail',code:'G7',from:'北京南',to:'上海虹桥',departAt:'2026-12-25T08:00',seat:'05车12F号'});
  const night=parseTicketText('MU5101 12月3日 上海虹桥T2 到 北京首都T2 22:10起飞 00:35到达',{year:2026});assert.equal(night.mode,'flight');assert.equal(night.arriveAt,'2026-12-04T00:35');
  assert.deepEqual(parseTicketText('今天天气不错'),{});
});
test('日历显示班次，大屏按票据算里程；没有票据只示意路线',()=>{
  const next=applyRecord(ledger(),ticket),events=calendarMonth(next,'2026-12',new Date('2026-12-26T04:00:00Z'));
  const shown=events.days.get('2026-12-25').find(event=>event.source==='ticket');assert.equal(shown.label,'08:00 G7');assert.match(shown.note,/12:29 到达/);
  const model=atlasModel(next);assert.equal(model.rides.length,1);assert.equal(model.rides[0].mode,'rail');assert.ok(Math.abs(model.rides[0].km-1067)<30,String(model.rides[0].km));
  const sketch=tripMoves({tickets:[]},[[[116,40],[121,31],[120,30]]]);assert.equal(sketch.length,2);assert.equal(sketch[0].ticket,null);
  assert.equal(atlasModel(ledger()).rides.length,0);assert.ok(Math.abs(distanceKm([116.4,39.9],[121.47,31.23])-1067)<15);
});
test('票据内容会转义',()=>{
  const html=ticketHTML({id:'"x',mode:'flight',code:'<b>',from:'<img src=x>',to:'"',departAt:'',arriveAt:'',seat:'<i>',notes:'<script>',price:0});
  assert.ok(!/<img|<script|<b><|<i>/.test(html));
});

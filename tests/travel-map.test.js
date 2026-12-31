import test from 'node:test';
import assert from 'node:assert/strict';
import {splitPlaces,resolvePlace,travelCoverage,provinceStatusOf,tripPlaceNames,GEO_PROVINCES,GEO_CITIES,travelPoints} from '../Web/geo-places.js';
import {seededState,applyRecord,applyLog} from '../Web/model.js';
import {lifeFormHTML,travelMapDestinationsHTML,tripDetailHTML,tripSpending,tripsHTML,visibleTrips} from '../Web/life.js';
import {groupTravelStops,normalizeTravelStops,travelRoute,travelBadgeOffsets} from '../Web/travel-route.js';
import {workspaceRoute} from '../Web/workspace.js';
import {travelArrowPositions} from '../Web/travel-arrows.js';

const trip=(patch={})=>({id:'t',title:'旅行',destination:'',places:'',status:'completed',...patch});

test('place parser handles city, province, country and suffixes',()=>{
  assert.deepEqual(resolvePlace('杭州'),{kind:'city',city:'杭州',province:'浙江',country:'中国'});
  assert.deepEqual(resolvePlace('杭州市'),{kind:'city',city:'杭州',province:'浙江',country:'中国'});
  assert.deepEqual(resolvePlace('东京'),{kind:'city',city:'东京',province:'',country:'日本'});
  // 只写省份也算命中（地图点亮，但没有城市可记）
  const yunnan=resolvePlace('云南省');
  assert.equal(yunnan.kind,'province');
  assert.equal(yunnan.province,'云南');
  // 景点包含城市名时按最长命中
  assert.equal(resolvePlace('杭州西湖').city,'杭州');
  assert.equal(resolvePlace('东京迪士尼').country,'日本');
  assert.equal(resolvePlace('西湖').kind,'unknown');
  assert.equal(resolvePlace(''), null);
});

test('destination text splits on common separators',()=>{
  assert.deepEqual(splitPlaces('杭州、乌镇, 西湖/苏州'),['杭州','乌镇','西湖','苏州']);
  assert.deepEqual(tripPlaceNames(trip({destination:'成都',places:'九寨沟、都江堰'})),['成都','九寨沟','都江堰']);
  // 目的地与途经城市重复时去重
  assert.deepEqual(tripPlaceNames(trip({destination:'杭州',places:'杭州,乌镇'})),['杭州','乌镇']);
});

test('coverage only lights provinces actually visited',()=>{
  const coverage=travelCoverage([
    trip({destination:'杭州',places:'乌镇',status:'completed'}),
    trip({destination:'成都',status:'travelling'}),
    trip({destination:'大理',status:'planned'}),
    trip({destination:'西安',status:'booked'}),
    trip({destination:'哈尔滨',status:'cancelled'}),
  ]);
  assert.deepEqual([...coverage.provinces.keys()].sort(),['四川','浙江']);
  assert.equal(coverage.cities.size,3);                       // 杭州 / 乌镇 / 成都
  assert.equal(coverage.countries.has('中国'),true);
  // 计划中不进 provinces，但会进 planned 供虚线格子使用
  const status=provinceStatusOf(coverage);
  assert.equal(status('云南').state,'planned');
  assert.equal(status('陕西').state,'planned');                // booked 也算计划
  assert.equal(status('黑龙江').state,'none');                 // cancelled 不点亮
  assert.equal(status('浙江').state,'visited');
  assert.deepEqual(status('浙江').cities.sort(),['乌镇','杭州']);
});

test('sights inside a recognised trip are not reported as unknown',()=>{
  const coverage=travelCoverage([trip({destination:'杭州',places:'西湖,灵隐寺'})]);
  assert.equal(coverage.provinces.size,1);
  assert.deepEqual(coverage.unmatched,[],'同程景点不应报错');
  // 整条都没认出来时才需要用户改
  const lost=travelCoverage([trip({destination:'某个小岛'})]);
  assert.deepEqual(lost.unmatched,['某个小岛']);
  // 没去过的行程不产生未识别噪音
  assert.deepEqual(travelCoverage([trip({destination:'某个小岛',status:'planned'})]).unmatched,[]);
});

test('province grid covers all 34 divisions without duplicate coordinates',()=>{
  assert.equal(GEO_PROVINCES.length,34);
  const cells=new Set(GEO_PROVINCES.map((item)=>`${item.col},${item.row}`));
  assert.equal(cells.size,34,'格子坐标不能重叠');
  const names=new Set(GEO_PROVINCES.map((item)=>item.name));
  assert.equal(names.size,34);
  // 每个省份都要能在城市表里找到归属，否则点亮逻辑永远命不中
  for(const province of GEO_PROVINCES){
    const owned=[...GEO_CITIES.values()].some((entry)=>entry.province===province.name);
    assert.ok(owned,`${province.name} 没有任何城市归属`);
  }
});

test('trip persists waypoint cities and they show up as map points',()=>{
  // 回归：表单加了「途经城市」，但模型的 save 没写这个字段，
  // 结果地图上只出现目的地一个点。这里同时锁住「存下来」和「画出来」。
  const state={...seededState(),logs:[],trips:[]};
  const next=applyRecord(state,{
    recordType:'trip',title:'杭州周末',destination:'杭州',places:'乌镇,西塘',
    status:'planned',startDate:'2026-04-03',endDate:'2026-04-05',
  });
  assert.equal(next.trips[0].places,'乌镇,西塘');
  const names=travelPoints(next).points.map((point)=>point.name).sort();
  assert.deepEqual(names,['乌镇','杭州','西塘'].sort());
});

test('the travel index counts trips once and filters the selected province by layer',()=>{
  const trips=[
    trip({id:'visit',title:'杭州 & 乌镇',destination:'杭州',places:'乌镇'}),
    trip({id:'plan',title:'下次去宁波',destination:'宁波',status:'planned'}),
  ];
  const coverage=travelCoverage(trips);
  const index=travelMapDestinationsHTML({trips},coverage);
  assert.match(index,/到访 1 · 计划 1/);
  const province=travelMapDestinationsHTML({trips},coverage,{mapRegion:'浙江',mapMode:'visited'});
  assert.match(province,/data-map-trip="visit"/);
  assert.match(province,/杭州 &amp; 乌镇/);
  assert.doesNotMatch(province,/data-map-trip="plan"/);
});

test('a legacy itinerary can supply a more precise ordered route than the destination fields',()=>{
  const route=travelRoute(trip({destination:'嘉兴',places:'西塘、湖州、乌镇',
    itinerary:'第1天：西塘古镇 → 南浔古镇 → 乌镇西栅。'}));
  assert.equal(route.source,'itinerary');
  assert.deepEqual(route.stops.map(stop=>stop.name),['西塘古镇','南浔古镇','乌镇西栅']);
  assert.equal(route.paths.length,1);
  assert.equal(route.paths[0].length,3);
});

test('explicit routes preserve revisits and never connect across missing or region-level stops',()=>{
  const routeStops=normalizeTravelStops('上海 → 苏州 → 上海\n某条小径\n观景台 | 104.5, 31.4\n西藏\n波密');
  assert.throws(()=>normalizeTravelStops('错位 | 30.5, 120.8'),/坐标格式/);
  assert.throws(()=>normalizeTravelStops([{name:'无坐标',lng:121}]),/坐标格式/);
  const route=travelRoute(trip({destination:'杭州',routeStops}));
  assert.equal(route.source,'edited');
  assert.deepEqual(route.stops.map(stop=>stop.precision),['center','center','center','unlocated','pin','region','center']);
  assert.equal(route.paths.length,1);
  assert.equal(route.paths[0].length,3);
  assert.deepEqual(route.paths[0][0],route.paths[0][2]);
  assert.equal(travelRoute(trip({destination:'马来西亚'})).global,true);
  assert.equal(travelRoute(trip({destination:'马来西亚'})).paths.length,0);
});

test('a documented return closes the route and groups the start and end at the same map point',()=>{
  const legacy=trip({departureLocation:'上海',destination:'舟山',places:'舟山、朱家尖、金华、湖州',
    endDate:'2026-11-22',itinerary:'12:00 驱车赴湖州\n20:30 返沪，吃晚饭'});
  const route=travelRoute(legacy);
  assert.deepEqual(route.stops.map(stop=>stop.name),['上海','舟山','朱家尖','金华','湖州','上海']);
  assert.equal(route.loop,true);
  assert.deepEqual(route.paths[0].at(-1),route.paths[0][0]);
  assert.deepEqual(groupTravelStops(route.located)[0].numbers,[1,6]);
  assert.equal(travelRoute({...legacy,itinerary:'12:00 抵达湖州'}).loop,false);
  assert.equal(travelRoute({...legacy,itinerary:'20:00 返回上海\n次日到湖州'}).loop,false);
  assert.equal(travelRoute({...legacy,itinerary:'抵达湖州，返沪改为次日'}).loop,false);
  assert.equal(travelRoute({...legacy,itinerary:'',places:'舟山、朱家尖、金华、湖州、上海'}).loop,true);
});

test('changing just the route preserves trip details and overrides inferred stops',()=>{
  const old=trip({id:'edited',title:'既有行程',status:'archived',budget:600,destination:'舟山',
    places:'金华、湖州、上海',departureLocation:'上海',itinerary:'12:00 抵达湖州。20:30 返沪。'});
  const state={...seededState(),trips:[old]};
  const routeStops=[{name:'上海'},{name:'宁波',lng:121.54,lat:29.87}];
  const edited=applyRecord(state,{recordType:'tripRoute',id:old.id,routeStops});
  const {updatedAt,createdAt,...saved}=edited.trips[0];
  assert.deepEqual(saved,{...old,routeStops,planVersion:1});
  assert.equal(travelRoute(edited.trips[0]).loop,false);
  assert.throws(()=>applyRecord(state,{recordType:'tripRoute',id:'missing',routeStops}),/已不存在/);
  assert.throws(()=>applyRecord(state,{recordType:'tripRoute',id:old.id,routeStops:[]}),/至少/);
});

test('editing a trip through the old shape preserves custom stops until explicitly cleared',()=>{
  const entry={recordType:'trip',id:'t',title:'旅行',destination:'杭州',status:'planned'};
  const state=applyRecord({...seededState(),trips:[]},{...entry,routeStops:'上海\n苏州'});
  const edited=applyRecord(state,{...entry,title:'新版行程'});
  assert.deepEqual(edited.trips[0].routeStops,[{name:'上海'},{name:'苏州'}]);
  assert.deepEqual(travelPoints(edited).points.map(point=>point.name).sort(),['上海','杭州','苏州']);
  assert.equal(travelRoute(applyRecord(edited,{...entry,routeStops:[]}).trips[0]).source,'places');
});

test('the route workspace renders one selected detail and supports navigation to saved trips',()=>{
  const state={...seededState(),logs:[],trips:[trip({id:'first',title:'杭州 & 苏州',destination:'杭州',places:'苏州'}),
    trip({id:'second',title:'北方',routeStops:[{name:'长春'}]})]};
  const url=workspaceRoute('#travel?trip=first');
  assert.deepEqual(url,{view:'travel',context:{trip:'first'}});
  assert.deepEqual(workspaceRoute('#travel?trip=%00').context,{});
  assert.deepEqual(visibleTrips(state,'all','长春').map(trip=>trip.id),['second']);
  const html=tripsHTML(state,'all','', {tripID:url.context.trip});
  assert.match(html,/data-map-trip="first" aria-pressed="true"/);
  assert.match(html,/杭州 &amp; 苏州/);
  assert.match(html,/data-route-stop="2"/);
  assert.match(html,/data-travel-detail="first"/);
  assert.doesNotMatch(html,/data-travel-detail="second"|关联流水/);
  const overview=tripsHTML(state);
  assert.doesNotMatch(overview.split('</aside>')[0],/data-open-atlas/);
  assert.match(overview,/id="travel-map-heading"[\s\S]*data-open-atlas/);
  assert.doesNotMatch(overview,/class="[^"]*trip-return"|data-life-edit="trip"/);
  assert.match(html,/class="secondary-button trip-return" data-map-trip="" aria-label="返回全部足迹"/);
  assert.match(html,/data-life-edit="trip" data-life-id="first"/);
  assert.doesNotMatch(html,/data-open-atlas|data-life-edit="trip" data-life-id="second"/);
  assert.match(tripDetailHTML(state,state.trips[0],'info'),/归档行程/);
  assert.match(tripDetailHTML(state,state.trips[0],'expenses'),/关联流水/);
  assert.match(lifeFormHTML('trip',state.trips[0],state),/基本信息.*出行与权益.*安排与笔记/s);
});

test('route arrows face both directions on a return leg and stay in the visible map',()=>{
  const paths=[[[30,60],[250,60],[30,60]],[[600,300],[690,300]],[[35,35],[42,35]]];
  const arrows=travelArrowPositions(paths,point=>point,285,155);
  assert.ok(arrows.length>=3);
  assert.ok(arrows.some(arrow=>arrow.angle===0));
  assert.ok(arrows.some(arrow=>arrow.angle===Math.PI));
  assert.ok(arrows.every(arrow=>arrow.x>30&&arrow.x<250&&arrow.y===60));
  const clipped=travelArrowPositions([[[-500,90],[700,90]]],point=>point,200,150);
  assert.ok(clipped.length>0&&clipped.every(arrow=>arrow.x>=10&&arrow.x<=190));
});

test('a country-only plan is available in world view and stays out of visited counts',()=>{
  const state={trips:[trip({destination:'马来西亚',status:'planned'})],logs:[]};
  const {points,coverage}=travelPoints(state);
  assert.equal(points.length,1);
  assert.equal(points[0].province,'马来西亚');
  assert.equal(points[0].visited,false);
  assert.equal(points[0].abroad,true);
  assert.equal(coverage.countries.size,0);
  assert.match(tripsHTML(state),/data-map-world/);
  assert.match(travelMapDestinationsHTML(state,coverage),/data-map-region="马来西亚"/);
  assert.doesNotMatch(tripsHTML({trips:[trip({destination:'杭州'})]}),/data-map-world/);
});

test('badge separation affects screen positions only and stops when zoomed in',()=>{
  const pixels=[[48,70],[63,76],[196,150]];
  const deltas=travelBadgeOffsets(pixels,[23,23,30]);
  const shifted=pixels.map((p,i)=>p.map((n,j)=>n+deltas[i][j]));
  assert.ok(Math.hypot(shifted[1][0]-shifted[0][0],shifted[1][1]-shifted[0][1])>=25);
  assert.deepEqual(deltas[2],[0,0]);
  assert.deepEqual(pixels[0],[48,70]);
  assert.deepEqual(travelBadgeOffsets([[90,20],[180,45]],[32,23]),[[0,0],[0,0]]);
});

test('the trip card and day groups include cross-day refunds and exclude unrelated spending',()=>{
  const t=trip({title:'上海 <出行>',destination:'上海',departureLocation:'南京南站',itinerary:'逛展\n<散步>'});
  let state={...seededState(),accounts:[{id:'cash',name:'现金',kind:'cash',openingBalance:500}],trips:[t],logs:[]};
  const when=day=>'2026-11-'+day+'T12:00:00+08:00';
  const spend={kind:'expense',title:'高铁',accountID:'cash',amount:80,occurredAt:when(21)};
  state=applyLog(state,{...spend,id:'ride',tripID:t.id});
  state=applyLog(state,{...spend,id:'meal',amount:20,tripID:t.id,title:'<晚餐>'});
  state=applyLog(state,{...spend,id:'other'});
  state=applyLog(state,{id:'partial',kind:'purchaseRefund',refundOfID:'ride',amount:10,occurredAt:when(22)});
  assert.equal(tripSpending(state,t.id).expense,90);
  assert.equal(visibleTrips(state,'all','南京南站').length,1);
  assert.equal(visibleTrips(state,'all','逛展').length,1);
  const info=tripDetailHTML(state,t,'info');
  assert.match(info,/南京南站 出发/);
  assert.match(info,/&lt;散步&gt;/);
  const html=tripsHTML(state,'all','',{tripID:t.id});
  assert.match(html,/data-trip-costs[^>]*>.*开销 .*90.00/);
  assert.doesNotMatch(html,/<出行>/);
  const expenses=tripDetailHTML(state,t,'expenses');
  assert.equal(expenses.match(/class="trip-day-group"/g).length,2);
  assert.match(expenses,/2026-11-22.*净退款 .*10.00.*2026-11-21.*小计 .*100.00/s);
  assert.match(expenses,/&lt;晚餐&gt;/);
  assert.doesNotMatch(expenses,/data-log-id="other"|data-trip-unlink="partial"/);
});

import {journey,travelCosts,boardHTML,legKey} from '../Web/travel-board.js';
import {calendarMonth} from '../Web/calendar.js';
import {attentionEvents} from '../Web/attention-model.js';
import {directionsService} from '../server/travel-directions.js';

const schedule=()=>trip({startDate:'2027-04-01',endDate:'2027-04-04',status:'booked',routeStops:[
 {name:'杭州',visitID:'depart',day:'2027-04-01',time:'12:00',stay:60},
 {name:'绍兴',lng:120.58,lat:30.01,visitID:'tour',day:'2027-04-01',time:'12:30',mode:'rail',remind:true},
 {name:'临时停靠',visitID:'other'},
 {name:'宁波',visitID:'sleep',day:'2027-04-02'},
 {name:'杭州',visitID:'return',day:'2027-04-02'},
]});
test('day switching retains visit identity, does not bridge gaps, and shows empty days and time conflicts',()=>{
 const t=schedule(),all=journey(t,{}),second=journey(t,{day:'2027-04-02'});
 assert.equal(all.route.loop,true);
 assert.equal(all.route.lines.length,2);
 assert.equal(all.dates.length,5);
 const open={...t,endDate:'',routeStops:[t.routeStops[0],{...t.routeStops[1],day:'2027-04-04'}]};
 assert.deepEqual(journey(open,{}).dates,['2027-04-01','2027-04-02','2027-04-03','2027-04-04']);
 assert.equal(open.endDate,'');
 assert.deepEqual(second.route.stops.map(s=>s.number),[4,5]);
 assert.equal(second.route.lines.length,1);
 assert.equal(journey(t,{day:'pending'}).current.visitID,'other');
 assert.equal(journey(t,{day:'2027-04-03'}).route.stops.length,0);
 assert.match(boardHTML({logs:[]},t,{}),/时间冲突/);
 assert.deepEqual(workspaceRoute('#travel?trip=t&day=2027-04-02').context.day,'2027-04-02');
});
test('the calendar and attention list link to one reminder each and ignore cancelled trips',()=>{
 const t=schedule(),s={...seededState(),trips:[t]},reference=new Date('2027-04-01T01:00:00Z');
 const visits=()=>calendarMonth(s,'2027-04',reference).days.get('2027-04-01')?.filter(e=>e.title.includes('绍兴'))||[];
 const reminders=()=>attentionEvents(s,{from:'2027-04-01',to:'2027-04-02',reference}).filter(e=>e.id.startsWith('travel-visit:'));
 assert.equal(visits().length,1);
 assert.equal(reminders().length,1);
 assert.equal(reminders()[0].sourceID,t.id);
 t.status='cancelled';
 assert.equal(visits().length+reminders().length,0);
});
test('schedule edits validate dates, versions, and unique visits',()=>{
 const t=schedule(),s={...seededState(),trips:[t]},action={recordType:'tripRoute',id:t.id,expectedVersion:0,routeStops:t.routeStops};
 const change=patch=>({...action,routeStops:[...t.routeStops.slice(0,-1),{...t.routeStops.at(-1),...patch}]});
 assert.throws(()=>applyRecord(s,change({day:'2027-04-05'})),/超出行程/);
 assert.throws(()=>applyRecord(s,change({day:'2027-04-01'})),/顺序/);
 assert.throws(()=>applyRecord(s,change({visitID:'tour'})),/重复/);
 assert.throws(()=>applyRecord(s,change({day:'',remind:true})),/提醒/);
 const updated=applyRecord(s,{...action,tripIdeas:[{name:'舟山',memo:'备选'}]});
 assert.equal(updated.trips[0].tripIdeas[0].memo,'备选');
 assert.throws(()=>applyRecord(updated,action),/刷新/);
});
test('a prepayment can move to a second visit with its refund without changing cash flow',()=>{
 const t=schedule();let s={...seededState(),accounts:[{id:'cash',name:'现金',kind:'cash',openingBalance:500}],trips:[t],logs:[]};
 s=applyLog(s,{kind:'expense',id:'fare',title:'车票',accountID:'cash',amount:100,occurredAt:'2027-03-30T10:00:00+08:00'});
 s=applyLog(s,{kind:'purchaseRefund',id:'refund',refundOfID:'fare',amount:10,occurredAt:'2027-04-07T10:00:00+08:00'});
 const link={recordType:'tripLogLink',tripID:t.id,logID:'fare',visitID:'return',expectedTrip:''};
 const first=applyRecord(s,link);
 assert.throws(()=>applyRecord(first,link),/归属/);
 const [item]=travelCosts(first,first.trips[0]);
 assert.equal(item.amount,90);assert.equal(item.day,'2027-04-02');assert.equal(item.paid,'2027-03-30');
 const next=applyRecord(first,{...link,expectedTrip:t.id,visitID:'other'});
 assert.deepEqual(next.logs,first.logs);
 assert.equal(travelCosts(next,next.trips[0])[0].day,'pending');
 const detached=applyRecord(next,{...link,expectedTrip:t.id,visitID:'',tripID:''});
 assert.equal(detached.trips[0].spendLinks.length,0);
 assert.equal(travelCosts(detached,detached.trips[0]).length,0);
});
test('routing requires adjacent confirmed pins and sends only coordinates to the fixed service',async()=>{
 const a={name:'私密站点',number:1,lng:13,lat:52,confirmedPin:true}, b={number:2,lng:13.1,lat:52.1,confirmedPin:true,mode:'walk'};
 assert.ok(legKey(a,b));
 assert.ok(!legKey({...a,confirmedPin:false},b));
 assert.ok(!legKey(a,{...b,number:3}));
 assert.ok(!legKey(a,{...b,mode:'rail'}));
 const coords=[[13,52],[13.1,52.1]];
 const route=directionsService(async url=>{
   assert.equal(new URL(url).hostname,'routing.openstreetmap.de');
   assert.match(url,/routed-foot/);assert.ok(!url.includes('私密'));
   return Response.json({code:'Ok',routes:[{geometry:{coordinates:coords},distance:44,duration:31}]});
 });
 const valid={from:coords[0],to:coords[1],mode:'walk',memo:'私密'};
 await assert.rejects(route({...valid,mode:'constructor'}),/有效坐标/);
 await assert.rejects(route({...valid,to:[1,200]}),/有效坐标/);
 assert.deepEqual((await route(valid)).geometry,coords);
 await assert.rejects(route(valid),/频繁/);
 await assert.rejects(directionsService(async()=>Response.json({code:'NoRoute'}))(valid),/没有匹配/);
});

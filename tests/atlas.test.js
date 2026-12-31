import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {atlasModel,tripDays} from '../Web/atlas-model.js';
import {features,region,triangulate,subdivide,buildLayer,contains,find,greatCircle} from '../Web/atlas-geo.js';
import {GEO_CITIES,resolvePlace,coordsOf} from '../Web/geo-places.js';
import {WORLD_COUNTRIES} from '../Web/geo-cities.js';
import {CHINA_GEOJSON} from '../Web/data/china-geo.js';
import {seededState} from '../Web/model.js';

const file=path=>JSON.parse(readFileSync(new URL('../Web/data/atlas/'+path,import.meta.url)));
const polysOf=geometry=>geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates;
const area=points=>{let sum=0;for(let i=0;i<points.length;i+=3){const [a,b,c]=points.slice(i,i+3);sum+=Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2;}return sum;};
const trip=(id,destination,places,status,startDate,endDate)=>({id,title:id,destination,places,status,startDate,endDate,routeStops:[]});
const ledger=trips=>{const state={...seededState(),logs:[],trips},account=state.accounts.find(row=>row.kind==='cash').id;
  const spend=(tripID,amount,category)=>state.logs.push({id:tripID+category,occurredAt:'2026-01-02T04:00:00.000Z',kind:'expense',title:category,memo:'',tags:[],category,tripID,entries:[{id:'e'+tripID+category,accountID:account,monetaryDelta:-amount,note:''}]});
  return {state,spend};};

test('足迹汇总：次数、天数和花费都来自旅行档案与已关联流水，且不改账本',()=>{
  const {state,spend}=ledger([trip('山东','青岛','烟台','completed','2024-07-12','2024-07-18'),trip('啤酒节','青岛','','completed','2025-08-08','2025-08-10'),trip('冰岛','冰岛','','planned','2027-01-01','2027-01-05'),trip('取消','东京','','cancelled','2025-01-01','2025-01-02')]);
  spend('山东',600,'住宿');spend('啤酒节',90,'餐饮');
  const before=JSON.stringify(state),model=atlasModel(state,{today:'2026-12-26'});
  assert.equal(JSON.stringify(state),before);
  const row=name=>model.places.find(place=>place.name===name);
  assert.equal(row('青岛').visits,2);assert.equal(row('青岛').spend,390);assert.equal(row('烟台').spend,300);
  assert.equal(row('冰岛').visits,0);assert.equal(row('冰岛').plans,1);assert.equal(row('东京'),undefined);
  assert.deepEqual([model.totals.countries,model.totals.provinces,model.totals.cities,model.totals.days,model.totals.spend],[1,1,2,10,690]);
  assert.deepEqual(model.byYear.map(item=>[item.year,item.days]),[['2024',7],['2025',3]]);
  assert.equal(Math.round(model.places.reduce((sum,place)=>sum+place.spend,0)),model.totals.spend);
  assert.equal(atlasModel(state,{year:'2025'}).totals.trips,1);
  assert.equal(atlasModel({...state,trips:[]}).places.length,0);
});
test('同一趟里写了国家又写了城市，只算城市',()=>{
  const {state}=ledger([trip('关西','日本','京都、大阪','completed','2026-03-20','2026-03-28')]);
  assert.deepEqual(atlasModel(state).places.map(place=>place.name).sort(),['京都','大阪'].sort());
  assert.equal(tripDays({startDate:'2026-03-20'}),1);assert.equal(tripDays({}),0);
});
test('全部城市都有坐标，新增的地级市只按整名识别',()=>{
  for(const [name,hit] of GEO_CITIES)assert.ok(coordsOf({kind:'city',...hit}),name+' 没有坐标');
  assert.equal(resolvePlace('上饶市').province,'江西');
  assert.equal(resolvePlace('东方明珠').kind,'unknown');
  assert.equal(resolvePlace('摩纳哥').country,'摩纳哥');
});
test('底图：台湾、藏南属于中国，不作为国家或他国省份出现',()=>{
  const names=file('world.json').f.map(row=>row.n);
  for(const name of ['中国','台湾','香港','澳门','黄岩岛'])assert.ok(!names.includes(name),name);
  assert.ok(!('台湾' in WORLD_COUNTRIES));assert.ok(!readdirSync(new URL('../Web/data/atlas/admin',import.meta.url)).includes('TWN.json'));
  assert.ok(!file('admin/IND.json').f.some(row=>/Arunachal/.test(row.e)));
  const china=CHINA_GEOJSON.features.map(item=>polysOf(item.geometry)).flat();
  for(const point of [[121.5,24],[94.5,28.5],[79.5,35.2]])assert.ok(contains(china,...point),point+' 应在中国境内');
  for(const [code,row] of [['IND','印度'],['BTN','不丹'],['NPL','尼泊尔']])for(const item of features(file(`admin/${code}.json`))){let [x,y]=item.center;assert.ok(!contains(china,x,y),`${row} ${item.name} 的中心落在中国境内`);}
});
test('每个省份都有市级地图，代码与省份一致',()=>{
  for(const item of CHINA_GEOJSON.features){const code=String(item.properties.adcode);if(code.includes('_'))continue;const rows=file(`cn/${code}.json`).f;assert.ok(rows.length,item.properties.name);assert.ok(rows.every(row=>row.id.startsWith(code.slice(0,2))));}
});
test('三角剖分覆盖整个面，带洞和细分都不丢面积',()=>{
  const outer=[[0,0],[10,0],[10,10],[6,10],[6,4],[4,4],[4,10],[0,10]],hole=[[1,1],[1,2],[2,2],[2,1]];
  const points=triangulate([outer,hole]);
  assert.ok(Math.abs(area(points)-(100-12-1))<1e-9);
  assert.ok(Math.abs(area(subdivide(points,1))-area(points))<1e-9);
  for(const path of ['world.json','admin/JPN.json','cn/370000.json'])for(const item of features(file(path))){
    const want=item.polys.reduce((sum,poly)=>sum+poly.reduce((s,ring,i)=>{let a=0;for(let k=0,j=ring.length-1;k<ring.length;j=k++)a+=ring[j][0]*ring[k][1]-ring[k][0]*ring[j][1];return s+(i?-1:1)*Math.abs(a/2);},0),0),got=item.polys.reduce((sum,poly)=>sum+area(triangulate(poly)),0);
    assert.ok(Math.abs(got-want)<=Math.max(want*.03,.01),`${path} ${item.name}：${want.toFixed(3)} / ${got.toFixed(3)}`);
  }
});
test('相邻地区的公共边只算内部边，点选能找到正确的地区',()=>{
  const left=region({id:'a'},[[[[0,0],[1,0],[1,1],[0,1]]]]),right=region({id:'b'},[[[[1,0],[2,0],[2,1],[1,1]]]]),layer=buildLayer([left,right]);
  assert.equal(layer.line.filter(([,,,outer])=>outer).length,6);assert.equal(layer.line.filter(([,,,outer])=>!outer).length,2);
  assert.equal(find([left,right],1.5,.5).id,'b');assert.equal(find([left,right],3,.5),undefined);
  const arc=greatCircle([116,40],[-74,41]);assert.equal(arc.length,49);assert.ok(arc.every(p=>Math.hypot(...p)>.999));assert.deepEqual(greatCircle([1,1],[1,1]),[]);
});

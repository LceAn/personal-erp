import {resolvePlace,tripPlaceNames,coordsOf} from './geo-places.js?v=20270101.12';
import {travelRoute} from './travel-route.js?v=20270101.12';
import {WORLD_COUNTRIES} from './geo-cities.js?v=20270101.12';
import {tripMoves,distanceKm} from './tickets.js?v=20270101.12';
import {summarizeLogs} from './model.js?v=20270101.12';

// 足迹大屏的只读汇总：每趟旅行去了哪些地方、几天、花了多少。只看旅行档案和已关联的流水，不写任何数据。
const VISITED=new Set(['travelling','completed']),SKIPPED=new Set(['archived','cancelled']);
const DAY=864e5,round=value=>Math.round(value*100)/100;
const stamp=day=>/^\d{4}-\d{2}-\d{2}/.test(day||'')?Date.parse(day.slice(0,10)+'T00:00:00Z'):NaN;

export function tripDays(trip){
  const start=stamp(trip.startDate),end=stamp(trip.endDate);
  if(!Number.isFinite(start))return 0;
  return Number.isFinite(end)&&end>=start?Math.round((end-start)/DAY)+1:1;
}

function placesOf(trip){
  const found=new Map(),pins=new Map((trip.routeStops||[]).filter(stop=>Number.isFinite(stop.lng)&&Number.isFinite(stop.lat)).map(stop=>[stop.name,stop]));
  for(const raw of tripPlaceNames(trip)){
    const hit=resolvePlace(raw),pin=pins.get(raw);
    if(!hit||(hit.kind==='unknown'&&!pin))continue;
    const point=pin?{lng:pin.lng,lat:pin.lat,exact:true}:coordsOf(hit);
    if(!point)continue;
    const name=hit.city||hit.province||hit.country||raw,key=[hit.country,hit.province,name].join('|');
    if(!found.has(key))found.set(key,{key,name,kind:hit.kind==='unknown'?'spot':hit.kind,country:hit.country,province:hit.province,iso:hit.country==='中国'?'CHN':WORLD_COUNTRIES[hit.country]?.[0]||'',lng:point.lng,lat:point.lat,exact:Boolean(point.exact)});
  }
  // 「日本 + 东京」只算东京：同一趟里更具体的地方已经说明去过那个国家或省份。
  const rows=[...found.values()];
  return rows.filter(row=>row.kind==='country'?!rows.some(other=>other!==row&&other.country===row.country):row.kind==='province'?!rows.some(other=>other.kind==='city'&&other.province===row.province):true);
}

export function atlasModel(state,{year='',today=new Date().toISOString().slice(0,10)}={}){
  const byTrip=new Map();
  for(const log of state.logs||[])if(log.tripID){if(!byTrip.has(log.tripID))byTrip.set(log.tripID,[]);byTrip.get(log.tripID).push(log);}
  const all=(state.trips||[]).filter(trip=>!SKIPPED.has(trip.status)).map(trip=>{
    const logs=byTrip.get(trip.id)||[],places=placesOf(trip),route=travelRoute(trip);
    return {id:trip.id,title:trip.title||'未命名旅行',visited:VISITED.has(trip.status),start:trip.startDate||'',end:trip.endDate||'',year:String(trip.startDate||'').slice(0,4),days:tripDays(trip),
      spend:logs.length?round(summarizeLogs(state,logs).expense):0,linked:logs.length,logs,places,moves:tripMoves(trip,route?.paths||[])};
  }).sort((a,b)=>String(b.start).localeCompare(String(a.start)));
  const years=[...new Set(all.filter(trip=>trip.visited&&trip.year).map(trip=>trip.year))].sort();
  const trips=year?all.filter(trip=>trip.year===year):all,visited=trips.filter(trip=>trip.visited);
  const places=new Map();
  for(const trip of trips)for(const place of trip.places){
    const row=places.get(place.key)||{...place,visits:0,plans:0,trips:[],spend:0};
    if(trip.visited)row.visits+=1;else row.plans+=1;
    row.trips.push(trip.id);
    // 一趟去了几个地方就均分，避免同一笔钱在每座城市各算一遍。
    if(trip.visited)row.spend=round(row.spend+trip.spend/trip.places.length);
    places.set(place.key,row);
  }
  const rows=[...places.values()].sort((a,b)=>b.visits-a.visits||b.spend-a.spend||a.name.localeCompare(b.name,'zh-CN')),been=rows.filter(row=>row.visits);
  const spending=summarizeLogs(state,visited.flatMap(trip=>trip.logs));
  const categories=new Map();
  for(const trip of visited)for(const log of trip.logs){const value=summarizeLogs(state,[log]).expense;if(value)categories.set(log.category||'其他',round((categories.get(log.category||'其他')||0)+value));}
  return {
    year,years,trips,places:rows,
    totals:{
      countries:new Set(been.map(row=>row.country).filter(Boolean)).size,
      provinces:new Set(been.filter(row=>row.iso==='CHN'&&row.province).map(row=>row.province)).size,
      cities:been.filter(row=>row.kind==='city').length,
      days:visited.reduce((sum,trip)=>sum+(trip.start&&trip.start<=today?trip.days:0),0),
      trips:visited.length,spend:round(spending.expense)},
    byYear:years.map(key=>{const list=all.filter(trip=>trip.visited&&trip.year===key);return {year:key,trips:list.length,days:list.reduce((sum,trip)=>sum+trip.days,0),spend:round(list.reduce((sum,trip)=>sum+trip.spend,0))};}),
    categories:[...categories].filter(([,value])=>value>0).map(([label,value])=>({label,value})).sort((a,b)=>b.value-a.value),
    legs:trips.flatMap(trip=>trip.moves.map(move=>({trip:trip.id,visited:trip.visited,mode:move.mode,from:move.from,to:move.to}))),
    // 里程只算登记过票据的，按两地直线距离；路线示意不计入。
    rides:['flight','rail','bus','ship','car'].map(mode=>{const list=visited.flatMap(trip=>trip.moves.filter(move=>move.ticket&&move.mode===mode));return {mode,count:list.length,km:Math.round(list.reduce((sum,move)=>sum+distanceKm(move.from,move.to),0))};}).filter(row=>row.count),
  };
}

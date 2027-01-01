import { coordsOf, resolvePlace, splitPlaces } from './geo-places.js?v=20270101.12';

export const MAX_TRAVEL_STOPS=30;
const arrows=/\s*(?:→|➜|⇒|->|➡\ufe0f?)\s*/u;
const coordinatePair=/^\s*([+-]?\d+(?:\.\d+)?)\s*[,，]\s*([+-]?\d+(?:\.\d+)?)\s*$/u;
const cleanName=value=>String(value??'').trim().replace(/[。；;]+$/u,'').trim();
const knownPlace=name=>resolvePlace(/^(?:西藏\s*)?波密县?$/u.test(name)?'波密':name);
const routePlaces=value=>String(value||'').split(arrows).flatMap(splitPlaces);

export const LEG_MODES=Object.freeze({unknown:'待定',drive:'自驾',walk:'步行',bike:'骑行',bus:'公交',metro:'地铁',rail:'高铁 / 火车',flight:'飞机',ferry:'轮渡',taxi:'打车'});
export const validVisitDate=d=>typeof d==='string'&&/^(?:19|20|21)\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;

// The same place can be visited repeatedly. Only visitID identifies an appointment or expense.
function visitFields(row,ids,ErrorType){
  const fields={};
  if(!row||typeof row!=='object')return fields;
  const fail=msg=>{throw new ErrorType(msg)};
  if(row.visitID){
    if(typeof row.visitID!=='string'||!/^[\w-]{1,80}$/.test(row.visitID)||ids.has(row.visitID))fail('站点标识重复或无效，请重新打开行程。');
    ids.add(row.visitID);fields.visitID=row.visitID;
  }
  if(row.day){
    if(!validVisitDate(row.day))fail('请填写有效的行程日期。');
    fields.day=row.day;
  }
  if(row.time){
    if(typeof row.time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(row.time))fail('请填写有效的到达时间。');
    fields.time=row.time;
  }
  if(row.mode&&row.mode!=='unknown'){
    if(typeof row.mode!=='string'||!Object.hasOwn(LEG_MODES,row.mode))fail('请选择交通方式。');
    fields.mode=row.mode;
  }
  if(row.stay){
    if(!Number.isInteger(+row.stay)||+row.stay<0||+row.stay>1440)fail('停留时间应在 0 至 1440 分钟内。');
    fields.stay=+row.stay;
  }
  if(row.memo)fields.memo=String(row.memo).trim().slice(0,500);
  if(row.locked===true)fields.locked=true;
  if(row.remind===true){
    if(!fields.day)fail('请先安排日期，再设置行程提醒。');
    fields.remind=true;
  }
  if(row.confirmedPin===true&&Number.isFinite(row.lat)&&Number.isFinite(row.lng))fields.confirmedPin=true;
  return fields;
}

export function validateVisitDates(stops,trip,ErrorType=Error){
  let last='';
  for(const stop of stops){
    if(!stop.day)continue;
    if(!trip.startDate||stop.day<trip.startDate||trip.endDate&&stop.day>trip.endDate)
      throw new ErrorType('站点日期超出行程，请先调整行程起止日期或将该站移至待安排。');
    if(last>stop.day)throw new ErrorType('站点日期与路线顺序不一致，请调整顺序。');
    last=stop.day;
  }
}

export function dayOptions(trip,route=travelRoute(trip)){
  if(!trip)return [];
  const dates=new Set(route.stops.map(s=>s.day).filter(Boolean));
  if(validVisitDate(trip.startDate)){
    dates.add(trip.startDate);
    // A missing return date is not a one-day trip. Include intermediate days through
    // the last scheduled visit without committing a guessed return date.
    const end=validVisitDate(trip.endDate)?trip.endDate:[...dates].sort().at(-1);
    if(validVisitDate(end)){
      dates.add(end);
      const span=(Date.parse(end)-Date.parse(trip.startDate))/86400000;
      if(span<=60)for(let i=1;i<span;i++)dates.add(new Date(Date.parse(trip.startDate)+i*86400000).toISOString().slice(0,10));
    }
  }
  return [...dates].sort().concat(route.stops.some(s=>!s.day)?['pending']:[]);
}

export function scopedRoute(full,day=''){
  if(!full||!day)return full;
  const stops=full.stops.filter(s=>day==='pending'?!s.day:s.day===day);
  const paths=[];
  for(let i=1;i<stops.length;i++){
    const a=stops[i-1],b=stops[i];
    if(a.number+1!==b.number||!a.point?.exact||!b.point?.exact)continue;
    if(a.point.lng!==b.point.lng||a.point.lat!==b.point.lat)paths.push([[a.point.lng,a.point.lat],[b.point.lng,b.point.lat]]);
  }
  const located=stops.filter(s=>s.point);
  const a=stops[0]?.point,b=stops.at(-1)?.point;
  return {...full,stops,located,paths,loop:!!(stops.length>2&&a?.exact&&b?.exact&&a.lng===b.lng&&a.lat===b.lat)};
}

export function editableVisits(trip){
  return travelRoute(trip).stops.map(({name,number,point,precision,country,...row})=>({name,...row,visitID:row.visitID||'legacy-'+number}));
}


export function normalizeTravelStops(input,ErrorType=Error){
  if(typeof input!=='string'&&!Array.isArray(input))throw new ErrorType('请按顺序填写路线站点。');
  const rows=Array.isArray(input)?input:input.split(/\r?\n/u).flatMap(line=>line.split(arrows)).map(line=>line.trim()).filter(Boolean);
  if(rows.length>MAX_TRAVEL_STOPS)throw new ErrorType('一趟旅行最多可添加 30 个站点。');
  const ids=new Set();
  return rows.map((row,index)=>{
    const extra=visitFields(row,ids,ErrorType);
    const line=typeof row==='string'?row.normalize('NFKC'):null;
    const [label,pair,...rest]=line===null?[row?.name,undefined]:line.split('|');
    const name=cleanName(label);
    if(!name||name.length>80||rest.length||/[\p{C}]/u.test(name))throw new ErrorType('请检查第 '+(index+1)+' 个站点的名称。');
    const match=pair===undefined?null:pair.match(coordinatePair);
    const lng=line===null?row?.lng:match?Number(match[1]):undefined;
    const lat=line===null?row?.lat:match?Number(match[2]):undefined;
    if(pair===undefined&&lng===undefined&&lat===undefined)return {name,...extra};
    if(!Number.isFinite(lng)||!Number.isFinite(lat)||Math.abs(lng)>180||Math.abs(lat)>90){
      throw new ErrorType('第 '+(index+1)+' 个站点的坐标格式为「地点 | 经度, 纬度」。');
    }
    return {name,lng,lat,...extra};
  });
}

export function formatTravelStops(stops=[]){
  return stops.map(stop=>Number.isFinite(stop.lng)&&Number.isFinite(stop.lat)?
    stop.name+' | '+stop.lng+', '+stop.lat:stop.name).join('\n');
}

function hasRecordedReturn(itinerary,departure,lastStop){
  if(!departure||!lastStop||lastStop===departure)return false;
  const city=knownPlace(departure)?.city;
  const names=[...new Set([departure,city,city==='上海'?'沪':''].filter(Boolean))];
  const alternatives=names.map(name=>name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|');
  const returnAtStart=new RegExp(`^\\s*(?:\\d{1,2}[:：]\\d{2}\\s*)?(?:已)?(?:返程(?:回|至|到)?|返回|回到|返)\\s*(?:${alternatives})(?=$|[\\s，,。；;、！!（(])`,'u');
  // Only use an explicit return after the last recorded visit to the final listed stop.
  const legs=String(itinerary||'').split(/[\r\n，,。；;]+/u);
  const lastVisit=legs.findLastIndex(leg=>leg.includes(lastStop));
  return lastVisit>=0&&legs.slice(lastVisit+1).some(leg=>returnAtStart.test(leg));
}

function listedStops(trip){
  const initial=cleanName(trip.departureLocation);
  // A labelled arrow sequence has a stronger order than separate destination and places fields.
  const itinerary=String(trip.itinerary||'').split(/\r?\n/u).map(line=>
    line.replace(/^(?:第[一二三四五六七八九十\d]+天|D(?:ay)?\s*\d+|路线|行程)\s*[：:、.]\s*/iu,'')
      .split(arrows).map(cleanName).filter(Boolean)
  ).filter(line=>line.length>=2&&line.every(name=>name.length<=48)&&
    line.filter(name=>coordsOf(knownPlace(name))?.exact).length>=2).sort((a,b)=>b.length-a.length)[0];
  const waypoints=routePlaces(trip.places);
  const places=itinerary||[...new Set([initial,...routePlaces(trip.destination),...waypoints].filter(Boolean))];
  const last=places.at(-1);
  if(places.length>1&&places[0]!==last&&
    ((!itinerary&&waypoints.at(-1)===places[0])||hasRecordedReturn(trip.itinerary,places[0],last)))places.push(places[0]);
  return {rows:places.map(name=>({name})),source:itinerary?'itinerary':'places'};
}

export function groupTravelStops(stops){
  const groups=new Map();
  for(const stop of stops){
    const key=stop.point.lng+','+stop.point.lat;
    const group=groups.get(key);
    if(group)group.numbers.push(stop.number);
    else groups.set(key,{...stop,numbers:[stop.number]});
  }
  return [...groups.values()];
}

// Spread only the numbered badges, never the route coordinates. Recompute on zoom.
export function travelBadgeOffsets(positions,sizes){
  const offsets=positions.map(()=>[0,0]);
  for(let pass=0;pass<5;pass++){
    let changed=false;
    for(let i=0;i<positions.length;i++){
      for(let j=i+1;j<positions.length;j++){
        const dx=positions[j][0]+offsets[j][0]-positions[i][0]-offsets[i][0];
        const dy=positions[j][1]+offsets[j][1]-positions[i][1]-offsets[i][1];
        const distance=Math.hypot(dx,dy);
        const overlap=(sizes[i]+sizes[j])/2+4-distance;
        if(!(overlap>0))continue;
        changed=true;
        const x=(distance?dx/distance:1)*overlap/2,y=(distance?dy/distance:0)*overlap/2;
        offsets[i][0]-=x;offsets[j][0]+=x;
        offsets[i][1]-=y;offsets[j][1]+=y;
      }
    }
    if(!changed)break;
  }
  return offsets.map(delta=>delta.map(n=>Math.round(Math.max(-22,Math.min(22,n)))));
}

export function travelRoute(trip){
  if(!trip)return null;
  const authored=Array.isArray(trip.routeStops)&&trip.routeStops.length>0;
  const {rows,source}=authored?{rows:trip.routeStops,source:'edited'}:listedStops(trip);
  const stops=rows.slice(0,MAX_TRAVEL_STOPS).map((stop,index)=>{
    const place=knownPlace(stop.name);
    const pinned=Number.isFinite(stop.lng)&&Number.isFinite(stop.lat)&&Math.abs(stop.lng)<=180&&Math.abs(stop.lat)<=90;
    const point=pinned?{lng:stop.lng,lat:stop.lat,exact:true}:coordsOf(place);
    const precision=pinned?'pin':point?.exact?'center':point?'region':'unlocated';
    return {...stop,number:index+1,point,precision,country:place?.country||''};
  });
  const paths=[];
  let segment=[];
  for(const stop of stops){
    // Regional fallbacks remain visible as approximate markers but never create route legs.
    if(!stop.point?.exact){
      if(segment.length>1)paths.push(segment);
      segment=[];
      continue;
    }
    const point=[stop.point.lng,stop.point.lat];
    const previous=segment.at(-1);
    if(!previous||point[0]!==previous[0]||point[1]!==previous[1])segment.push(point);
  }
  if(segment.length>1)paths.push(segment);
  const located=stops.filter(stop=>stop.point);
  const global=located.some(stop=>stop.country&&stop.country!=='中国'||stop.point.lng<68||stop.point.lng>137||stop.point.lat<15||stop.point.lat>55);
  const start=stops[0]?.point,end=stops.at(-1)?.point;
  const loop=stops.length>2&&start?.exact&&end?.exact&&start.lng===end.lng&&start.lat===end.lat;
  return {id:trip.id,source,stops,located,paths,global,loop:Boolean(loop)};
}

import {atlasModel} from './atlas-model.js?v=20270101.12';
import {DATA,ARC_RISE,arcPoint,features,region,buildLayer,find} from './atlas-geo.js?v=20270101.12';
import {createAtlasGL} from './atlas-gl.js?v=20270101.12';
import {CHINA_CITIES} from './geo-cities.js?v=20270101.12';
import {TICKET_MODES,MODE_PATHS,DOT,modeIcon,ticketDay,ticketTime,dayShift,distanceKm} from './tickets.js?v=20270101.12';
import {calm} from './motion.js?v=20270101.12';
import {formatCompact,formatMoney} from './model.js?v=20270101.12';

// 足迹大屏：世界 → 国家 → 省份 → 城市。只读旅行档案，不改账本。
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const V='?v=20270101.12',cache=new Map();
const load=path=>{if(!cache.has(path))cache.set(path,fetch(DATA+path+V).then(r=>{if(!r.ok)throw new Error('地图数据没有加载成功');return r.json();}).catch(error=>{cache.delete(path);throw error;}));return cache.get(path);};
// 「阿坝藏族羌族自治州」这类长名字在图上只写地名。
const ETHNIC=/(土家|布依|哈尼|朝鲜|柯尔克孜|哈萨克|蒙古|傈僳|景颇|藏|羌|彝|苗|侗|傣|回|壮|白)族?(\p{Script=Han}*族)*自治[州县]$/u;
const short=name=>name.replace(ETHNIC,'').replace(/(特别行政区|维吾尔自治区|壮族自治区|回族自治区|自治区|省|市)$/u,'');
const union=boxes=>boxes.reduce((a,b)=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])]);
const whole=value=>formatCompact(Math.round(value)),money=value=>value>0?whole(value):'—';
const monthOf=day=>day?`${day.slice(0,4)}.${day.slice(5,7)}`:'日期待定';

async function chinaRegions(){
  if(!cache.has('china'))cache.set('china',import('./data/china-geo.js'+V).then(({CHINA_GEOJSON})=>CHINA_GEOJSON.features.map(({properties:p,geometry:g})=>{
    const polys=(g.type==='Polygon'?[g.coordinates]:g.coordinates).map(poly=>poly.map(ring=>ring.slice(0,ring.length>1&&ring[0][0]===ring.at(-1)[0]&&ring[0][1]===ring.at(-1)[1]?-1:undefined)).filter(ring=>ring.length>2));
    return region({id:String(p.adcode),name:p.name,center:p.center||p.centroid||[0,0],mute:String(p.adcode).includes('_')},polys);
  })));
  return cache.get('china');
}
// 远离本土的岛屿不参与取景，否则法国、美国会缩成一点。
function mainland(item){
  const parts=item.polys.map(poly=>region({},[poly])).sort((a,b)=>b.size-a.size),first=parts[0],mid=(part,i)=>(part.box[i]+part.box[i+2])/2,span=i=>first.box[i+2]-first.box[i];
  return parts.filter(part=>part===first||part.size>first.size*.02&&Math.abs(mid(part,0)-mid(first,0))<Math.max(9,span(0)*.8)&&Math.abs(mid(part,1)-mid(first,1))<Math.max(9,span(1)*.9));
}
// 国家轮廓缩略图：取最大的几块，等比放进小方框。
function silhouette(item){
  // 中国由各省拼成，每个省都要画上。
  const near=item.id==='CHN'?item.polys.map(poly=>region({},[poly])).filter(part=>part.size>.3):mainland(item),parts=near.sort((a,b)=>b.size-a.size).slice(0,40).map(part=>part.polys[0][0]);
  const [w,s,e,n]=union(near.map(part=>part.box));
  const k=Math.cos((s+n)/2*Math.PI/180),scale=Math.min(46/Math.max(.01,(e-w)*k),32/Math.max(.01,n-s)),ox=(50-(e-w)*k*scale)/2,oy=(36-(n-s)*scale)/2;
  const step=ring=>Math.max(1,Math.floor(ring.length/90));
  return `<svg viewBox="0 0 50 38" aria-hidden="true"><path d="${parts.map(ring=>'M'+ring.filter((_,i)=>i%step(ring)===0).map(([x,y])=>`${((x-w)*k*scale+ox).toFixed(1)} ${((n-y)*scale+oy).toFixed(1)}`).join('L')+'Z').join('')}"/></svg>`;
}
function donut(rows){
  const total=rows.reduce((sum,row)=>sum+row.value,0),R=34,C=2*Math.PI*R;let at=0;
  return `<svg class="atlas-donut" viewBox="0 0 92 92" aria-hidden="true"><circle cx="46" cy="46" r="${R}" class="is-track"/>${rows.map((row,i)=>{const len=row.value/total*C,html=`<circle cx="46" cy="46" r="${R}" data-tone="${i}" stroke-dasharray="${Math.max(1,len-2.5).toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-at).toFixed(1)}"/>`;at+=len;return html;}).join('')}</svg>`;
}

const SHELL=`<header class="atlas-top"><div class="atlas-title"><h2 id="atlas-heading">足迹</h2><nav class="atlas-crumbs" aria-label="当前位置"></nav></div>
<div class="atlas-screen-tools"><div class="atlas-years" role="group" aria-label="按年份查看"></div><button type="button" class="atlas-icon" data-atlas-tone aria-label="切换深浅色"><svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9Z"/></svg></button><button type="button" class="atlas-icon" data-atlas-close aria-label="关闭足迹大屏"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div></header>
<div class="atlas-screen-stage"><canvas tabindex="0" role="application" aria-label="足迹地图。拖动旋转，滚轮缩放，点地区进入下一级，按 Esc 返回上一级"></canvas><div class="atlas-labels" aria-hidden="true"></div></div>
<aside class="atlas-left" aria-label="地区"></aside><aside class="atlas-right" aria-label="数据"></aside>
<div class="atlas-bottom"><button type="button" class="atlas-compass" data-atlas-home aria-label="回到这一级的全貌"><b>北</b><svg viewBox="0 0 24 24"><path d="M12 3 7 19l5-3.4L17 19Z"/></svg></button><div class="atlas-switch" role="group" aria-label="显示内容"><button type="button" data-atlas-show="been" aria-pressed="true">去过</button><button type="button" data-atlas-show="plan" aria-pressed="true">想去</button><button type="button" data-atlas-show="route" aria-pressed="true">路线</button></div><button type="button" class="atlas-play" data-atlas-play><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.500v15L20 12Z"/></svg><span>回放</span></button><small class="atlas-source">底图：自然资源部标准地图服务（经 DataV.GeoAtlas）、Natural Earth。仅作足迹示意</small></div>
<div class="atlas-vehicle" hidden aria-hidden="true"><svg viewBox="0 0 24 24"><path/></svg></div><section class="atlas-ride" hidden aria-label="行程回放"></section>
<p class="atlas-status" role="status"></p>`;

export function openAtlas({state,theme=document.documentElement.dataset.theme||'light',play='',onOpenTrip,onAddTrip}){
  const root=document.createElement('dialog');
  root.className='atlas';root.dataset.atlasTheme=theme;root.setAttribute('aria-labelledby','atlas-heading');root.innerHTML=SHELL;
  document.body.append(root);root.showModal();
  const $=selector=>root.querySelector(selector),canvas=$('canvas'),labels=$('.atlas-labels'),status=$('.atlas-status');
  const show={been:true,plan:true,route:true},still=calm();
  let year='',model=atlasModel(state,{year}),path=[],world=[],admin=null,cities=null,hover='',token=0,spin=!still,chips=[],closed=false,trip='',ride=null;
  let gl=null;
  try{gl=createAtlasGL(canvas,{theme,calm:still,onFrame:placeLabels});}catch(error){console.error(error);}
  const syncTone=(mode)=>{
    root.dataset.atlasTheme=mode;
    const control=$('[data-atlas-tone]');
    control.setAttribute('aria-label',mode==='dark'?'大屏切换为浅色':'大屏切换为深色');
    control.setAttribute('title','仅本次大屏生效');
    gl?.setTheme(mode);
  };
  const followTheme=event=>syncTone(event.detail);
  syncTone(theme);
  window.addEventListener('erp-theme-change',followTheme);
  const close=()=>{if(closed)return;closed=true;window.removeEventListener('erp-theme-change',followTheme);sizes.disconnect();document.removeEventListener('visibilitychange',visibility);gl?.destroy();root.close();root.remove();};
  const visibility=()=>gl?.pause(document.hidden);
  document.addEventListener('visibilitychange',visibility);
  const sizes=new ResizeObserver(()=>{if(!gl)return;measure();gl.resize();});
  if(!gl){status.textContent='这台设备不支持三维地图，可以继续使用旅行页里的离线地图。';status.classList.add('is-on');}

  const narrow=()=>root.clientWidth<820;
  function measure(){gl.setInset(narrow()?{left:0,right:0,top:96,bottom:root.clientHeight*.42+58}:{left:path.length||model.places.length?210:40,right:350,top:86,bottom:70});}
  const wanted=place=>(show.been&&place.visits)||(show.plan&&place.plans&&!place.visits);
  const country=()=>path[0]?.id||'',province=()=>path[1]?.id||'',city=()=>path[2]?.id||'';

  /* 地点属于哪个国家、省、市：优先按档案里的地名，名字对不上时再看坐标。 */
  const codeOf=place=>{const hit=place.kind==='city'&&Object.entries(CHINA_CITIES).find(([name])=>name===place.name||name===place.name+'市'||name.replace(/(市|地区|盟)$/u,'')===place.name);return hit?hit[1][0]:'';};
  const nearest=(regions,place)=>find(regions,place.lng,place.lat)||regions.filter(item=>!item.mute).map(item=>[item,Math.hypot((Math.max(item.box[0]-place.lng,0,place.lng-item.box[2]))*Math.cos(place.lat*Math.PI/180),Math.max(item.box[1]-place.lat,0,place.lat-item.box[3]))]).sort((a,b)=>a[1]-b[1]).filter(([,d])=>d<.8)[0]?.[0];
  function locatePlaces(){
    for(const place of model.places){
      place.country3=place.iso||find(world,place.lng,place.lat)?.id||'';
      if(admin&&place.country3===country()&&place.kind!=='country')place.admin=(place.province&&admin.find(item=>short(item.name)===place.province)||nearest(admin,place))?.id||'';
      if(cities&&place.admin===province()&&place.kind!=='province'){const code=codeOf(place);place.city=(cities.find(item=>item.id===code)||nearest(cities,place))?.id||'';}
    }
  }
  const inScope=place=>(!country()||place.country3===country())&&(!province()||place.admin===province())&&(!city()||place.city===city()||place.key===city());
  const tally=(rows,key)=>{const map=new Map();for(const place of rows){const id=place[key];if(!id)continue;const row=map.get(id)||{visits:0,plans:0,spend:0,trips:new Set(),names:[]};row.visits+=place.visits;row.plans+=place.plans;row.spend+=place.spend;place.trips.forEach(t=>row.trips.add(t));row.names.push(place.name);map.set(id,row);}return map;};

  function look(key,{active=''}={}){
    const stats=tally(model.places.filter(wanted),key),peak=Math.max(1,...[...stats.values()].map(row=>row.visits));
    return item=>{
      const row=stats.get(item.id),on=row?.visits?.5+.5*row.visits/peak:row?.plans?.24:0;
      const chosen=active?item.id===active:false,hot=hover===item.id;
      return {lit:item.mute?.6:Math.min(1,on+(hot?.2:0)),gold:chosen?.85:0,show:1,lift:item.mute?0:active?(chosen?1:.34):hot?1:row?.visits?.86:.6};
    };
  }
  function repaint(instant=false){
    if(!gl)return;
    const base=look('country3');
    gl.paint('world',item=>({...base(item),lift:0,show:item.id===country()&&admin?0:1}),{instant});
    const middle=look('admin',{active:cities?'':province()});
    gl.paint('admin',item=>({...middle(item),show:cities&&item.id===province()?0:1,...(cities?{lift:.3,lit:middle(item).lit*.35}:{})}),{instant});
    if(cities)gl.paint('city',look('city',{active:city()}),{instant});
  }
  const liftFor=place=>()=>{
    for(const [name,key,regions] of [['city','city',cities],['admin','admin',admin]]){if(!regions)continue;const i=regions.findIndex(item=>item.id===place[key]);if(i>=0&&gl.layer(name))return gl.liftOf(name,i);}
    return 0;
  };
  const tall=(place,peak)=>((path.length?.075:.035)+(path.length?.13:.06)*(place.visits/peak))*(narrow()?.55:1);
  function remark(){
    if(!gl)return;
    // 回放一趟行程时，只留下这趟去过的地方。
    const rows=model.places.filter(place=>(ride?.id?place.trips.includes(ride.id):wanted(place)&&inScope(place))&&place.kind!=='country'),peak=Math.max(1,...rows.map(row=>row.visits));
    const ranked=[...rows].sort((a,b)=>b.visits-a.visits||b.spend-a.spend);
    gl.setMarks(rows.map(place=>({lng:place.lng,lat:place.lat,lift:liftFor(place),tone:place.visits?(ranked[0]===place&&ranked.length>1?1:0):2,height:tall(place,peak),size:path.length?17:10,width:path.length?8:5})));
    const legs=show.route?model.legs.filter(leg=>(trip?leg.trip===trip:true)&&(leg.visited?show.been:show.plan)&&(!country()||path.length<2)):[];
    if(!ride)gl.setArcs(legs.map(leg=>({...leg,rise:ARC_RISE[leg.mode],tone:trip?1:leg.visited?0:2})));
    chips=ranked.map((place,i)=>({place,rank:i+1,lift:liftFor(place),height:tall(place,peak)}));
    drawLabels();
  }

  /* ── 名称与光柱标签 ── */
  function drawLabels(){
    const regions=cities||admin;
    const names=(regions||[]).filter(item=>!item.mute&&(!cities||true)).map(item=>`<span class="atlas-name" data-x="${item.center[0]}" data-y="${item.center[1]}" data-size="${item.size}" data-id="${esc(item.id)}">${esc(short(item.name))}</span>`).join('');
    const top=chips.slice(0,narrow()?7:path.length?14:10);
    labels.innerHTML=names+top.map(({place,rank},i)=>`<span class="atlas-chip${rank===1&&chips.length>1&&place.visits?' is-first':''}${place.visits?'':' is-plan'}" data-chip="${i}"><i>${place.visits?rank:'想'}</i><b>${esc(place.name)}</b>${place.visits?`<em>${place.spend>0?whole(place.spend):place.visits+' 次'}</em>`:''}</span>`).join('');
    gl?.wake();
  }
  function placeLabels({dt=0}={}){
    if(closed)return;
    if(ride)advance(dt);
    if(spin&&!path.length&&!gl.flying&&!dragging){gl.view.lng+=dt*2.2;gl.keepAwake(400);}
    const taken=[],{width,height}=gl.size;
    const free=box=>!taken.some(o=>box[0]<o[2]&&box[2]>o[0]&&box[1]<o[3]&&box[3]>o[1]);
    for(const el of labels.querySelectorAll('.atlas-chip')){
      const {place,lift,height:h}=chips[Number(el.dataset.chip)],p=gl.projectTop(place.lng,place.lat,lift(),h*gl.view.dist);
      el.w??=el.offsetWidth;
      // 右边放不下就试左边，再试上下错开一格。
      let x=0,y=0,ok=false;
      if(p.visible)for(const [dx,dy] of [[9,-6],[-el.w-9,-6],[9,-30],[9,18],[-el.w-9,18],[-el.w-9,-30]]){x=p.x+dx;y=p.y+dy;const box=[x-3,y-2,x+el.w+3,y+24];if(x>4&&x+el.w<width&&y>gl.margin.top-20&&y<height-gl.margin.bottom+18&&free(box)){ok=true;taken.push(box);break;}}
      el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;el.classList.toggle('is-off',!ok);
    }
    const scale=height/(2*Math.tan(17*Math.PI/180)*gl.view.dist)*Math.PI/180;
    for(const el of labels.querySelectorAll('.atlas-name')){
      const p=gl.project(+el.dataset.x,+el.dataset.y);el.w??=el.offsetWidth;
      const box=[p.x-el.w/2,p.y-8,p.x+el.w/2,p.y+9],ok=p.visible&&Math.sqrt(+el.dataset.size)*scale>el.w*.8&&free(box);
      if(ok)taken.push(box);el.style.transform=`translate(${(p.x-el.w/2).toFixed(1)}px,${(p.y-9).toFixed(1)}px)`;el.classList.toggle('is-off',!ok);
    }
  }

  /* ── 两侧面板 ── */
  function regionList(){
    const regions=!country()?world:!province()?admin:cities,key=!country()?'country3':!province()?'admin':'city';
    if(!regions)return '';
    const stats=tally(model.places.filter(place=>wanted(place)&&(!country()||place.country3===country())&&(!province()||place.admin===province())),key);
    const rows=[...stats].map(([id,row])=>({id,row,item:regions.find(item=>item.id===id)})).filter(entry=>entry.item).sort((a,b)=>b.row.visits-a.row.visits||b.row.spend-a.row.spend);
    return rows.slice(0,narrow()?20:9).map(({id,row,item})=>`<button type="button" class="atlas-region${row.visits?'':' is-plan'}" data-atlas-go="${esc(id)}"${city()===id?' aria-current="true"':''}><span><strong>${esc(short(item.name))}</strong><small>${row.visits?`${row.trips.size} 趟`:'想去'}</small></span>${silhouette(item)}</button>`).join('');
  }
  function panels(){
    const here=model.places.filter(place=>wanted(place)&&inScope(place)),ids=new Set(here.flatMap(place=>place.trips));
    const trips=model.trips.filter(row=>(path.length?ids.has(row.id):true)&&(row.visited?show.been:show.plan)),been=trips.filter(row=>row.visited);
    const spend=path.length?here.reduce((sum,place)=>sum+place.spend,0):model.totals.spend,days=been.reduce((sum,row)=>sum+row.days,0);
    const facts=!path.length?[['国家',model.totals.countries],['省级区',model.totals.provinces],['城市',model.totals.cities],['在路上',model.totals.days,'天']]:[['去过',been.length,'趟'],[province()?'地点':'城市',here.filter(place=>place.visits&&place.kind!=='country'&&place.kind!=='province').length],['这些行程共',days,'天']];
    const peak=Math.max(1,...model.byYear.map(row=>row.days)),total=model.categories.reduce((sum,row)=>sum+row.value,0);
    const slices=model.categories.length>5?[...model.categories.slice(0,4),{label:'其余',value:model.categories.slice(4).reduce((sum,row)=>sum+row.value,0)}]:model.categories;
    $('.atlas-left').innerHTML=regionList();
    $('.atlas-right').innerHTML=!model.trips.length?`<section class="atlas-panel"><h3>${year?year+' 年没有旅行':'还没有足迹'}</h3><p>${year?'换一个年份看看。':'记下第一趟旅行，去过的城市就会在地图上亮起来。'}</p>${year?'':'<button type="button" class="atlas-primary" data-atlas-add>新增行程</button>'}</section>`:
     `<section class="atlas-panel atlas-facts"><h3>${path.length?esc(path.at(-1).name):year?year+' 年':'全部足迹'}</h3><div class="atlas-spend"><strong data-count="${spend}">${money(spend)}</strong><small>${path.length?'花在这里':'路上的花费'}</small></div><dl>${facts.map(([label,value,unit=''])=>`<div><dt>${label}</dt><dd data-count="${value}">${value}${unit?`<small>${unit}</small>`:''}</dd></div>`).join('')}</dl>${path.length&&here.length>1&&spend>0?'<p class="atlas-hint">一趟去了几个地方时，花费按地点数均分。</p>':''}</section>`+
     (!path.length&&!year&&model.byYear.length>1?`<section class="atlas-panel"><h3>每年在路上几天</h3><div class="atlas-bars">${model.byYear.slice(-8).map(row=>`<button type="button" data-atlas-year="${row.year}" aria-label="${row.year} 年，${row.days} 天，${row.trips} 趟"><b>${row.days}</b><i style="--h:${(row.days/peak*100).toFixed(1)}%"></i><small>${row.year.slice(2)}</small></button>`).join('')}</div></section>`:'')+
     (!path.length&&model.rides.length?`<section class="atlas-panel"><h3>怎么去的</h3><ul class="atlas-rides">${model.rides.map(row=>`<li>${modeIcon(row.mode)}<span>${TICKET_MODES[row.mode]}</span><b>${row.count} 次</b><small>${row.km.toLocaleString('zh-CN')} 公里</small></li>`).join('')}</ul></section>`:'')+
     (!path.length?(total>0?`<section class="atlas-panel"><h3>钱花在哪</h3><div class="atlas-split">${donut(slices)}<ul>${slices.map((row,i)=>`<li data-tone="${i}"><span>${esc(row.label)}</span><b>${formatCompact(row.value)}</b><small>${Math.round(row.value/total*100)}%</small></li>`).join('')}</ul></div></section>`:'<section class="atlas-panel"><h3>钱花在哪</h3><p>在行程资料里把支出关联进来，这里就会按类别分开。</p></section>'):'')+
     `<section class="atlas-panel atlas-trips"><h3>${path.length?'来过的行程':'行程'}</h3>${trips.length?`<ol>${trips.slice(0,30).map(row=>`<li><button type="button" data-atlas-trip="${esc(row.id)}" aria-pressed="${trip===row.id}" class="${row.visited?'':'is-plan'}"><time>${monthOf(row.start)}</time><strong>${esc(row.title)}</strong><span>${row.days?row.days+' 天':''}</span><b>${row.visited?money(row.spend):'想去'}</b></button></li>`).join('')}</ol>`:'<p>这里还没有去过。</p>'}${trip?`<div class="atlas-pair"><button type="button" class="atlas-primary" data-atlas-play>回放这趟</button><button type="button" class="atlas-primary" data-atlas-open-trip>打开资料</button></div>`:''}</section>`;
    $('.atlas-crumbs').innerHTML=[{name:'世界'},...path].map((node,i,all)=>i===all.length-1?`<span aria-current="page">${esc(short(node.name))}</span>`:`<button type="button" data-atlas-depth="${i}">${esc(short(node.name))}</button>`).join('<i aria-hidden="true"></i>');
    $('.atlas-years').innerHTML=model.years.length>1||year?['',...model.years].map(key=>`<button type="button" data-atlas-year="${key}" aria-pressed="${year===key}">${key||'全部'}</button>`).join(''):'';
  }
  function enter(){if(still)return;$('.atlas-right').animate?.([{opacity:0,transform:'translateX(24px)'},{opacity:1,transform:'none'}],{duration:520,easing:'cubic-bezier(.2,.8,.2,1)'});$('.atlas-left').animate?.([{opacity:0,transform:'translateX(-24px)'},{opacity:1,transform:'none'}],{duration:520,easing:'cubic-bezier(.2,.8,.2,1)'});countUp();}
  function countUp(){
    for(const el of root.querySelectorAll('[data-count]')){
      const end=Number(el.dataset.count),node=[...el.childNodes].find(child=>child.nodeType===3);if(!node||!end)continue;
      const final=node.data,begin=performance.now(),compact=el.closest('.atlas-spend');
      const step=now=>{if(closed||!el.isConnected)return;const t=Math.min(1,(now-begin)/900),v=end*(1-Math.pow(1-t,4));node.data=t>=1?final:compact?formatCompact(v):String(Math.round(v));if(t<1)window.requestAnimationFrame(step);};
      window.requestAnimationFrame(step);
    }
  }

  /* ── 逐级进入 ── */
  const main=item=>union(mainland(item).map(part=>part.box));
  function frameOf(depth=path.length){
    if(!depth){const been=model.places.filter(wanted),home=been.some(place=>place.country3==='CHN')||!been.length;return {lng:home?104:been[0].lng,lat:home?28:been[0].lat*.7,dist:narrow()?3.3:2.55,pitch:0};}
    const node=path[depth-1],item=depth===1?world.find(row=>row.id===node.id):depth===2?admin.find(row=>row.id===node.id):cities?.find(row=>row.id===node.id);
    if(!item){const place=model.places.find(row=>row.key===node.id);return place?{lng:place.lng,lat:place.lat,dist:Math.min(gl.view.dist,.12),pitch:.7}:gl.view;}
    return gl.fit(depth===1&&item.id==='CHN'?[74,17.5,135,53.5]:main(item),{pitch:depth===1?.42:.66,room:depth===3?2.1:1.2});
  }
  async function go(next,{time=1500,keepRide=false}={}){
    if(ride&&!keepRide)stopRide({quiet:true});
    const mine=++token;status.classList.remove('is-on');
    try{
      let nextAdmin=null,nextCities=null;
      if(next[0]){
        const index=await load('index.json');
        nextAdmin=next[0].id==='CHN'?await chinaRegions():index.includes(next[0].id)?features(await load(`admin/${next[0].id}.json`)):[{...world.find(item=>item.id===next[0].id)}];
        if(next[1]&&next[0].id==='CHN'&&/^\d+$/.test(next[1].id))nextCities=features(await load(`cn/${next[1].id}.json`));
      }
      if(mine!==token||closed)return;
      const sameAdmin=country()===next[0]?.id&&admin,sameCities=province()===next[1]?.id&&cities&&nextCities;
      path=next;admin=nextAdmin;cities=nextCities;hover='';spin=false;if(!keepRide)trip='';
      locatePlaces();measure();
      const target=frameOf(),thick=(depth,k)=>(depth===path.length?target.dist:frameOf(depth).dist)*k;
      if(gl){
        gl.setLayerGoal('world',{dim:path.length?.42:1});
        if(admin&&!sameAdmin)gl.setLayer('admin',buildLayer(admin,{limit:2}),{thick:thick(1,.05)});
        if(!admin)gl.dropLayer('admin');
        if(cities&&!sameCities)gl.setLayer('city',buildLayer(cities,{limit:1}),{thick:thick(2,.06)});
        if(!cities)gl.dropLayer('city');
        gl.setLayerGoal('admin',{dim:cities?.38:1,...(admin?{thick:cities?target.dist*.03:thick(1,.05)}:{})});gl.setLayerGoal('city',{dim:1,...(cities?{thick:path[2]?target.dist*.05:thick(2,.06)}:{})});
        gl.setArcBase(admin?thick(1,cities?.01:.045):0);
        repaint();remark();gl.flyTo(target,{time});
      }
      panels();enter();
    }catch(error){if(mine===token){status.textContent=error.message||'地图数据没有加载成功，请稍后再试';status.classList.add('is-on');}}
  }
  const up=()=>ride?stopRide():path.length?go(path.slice(0,-1),{time:1200}):close();
  function pickRegion(id){
    const list=!country()?world:!province()?admin:cities||admin,item=list?.find(row=>row.id===id);
    if(!item||item.mute||item.id==='ATA')return;
    if(!country())return go([{id,name:item.name}]);
    if(!province())return go([path[0],{id,name:item.name}]);
    if(cities)return go([path[0],path[1],{id,name:item.name}],{time:1000});
    if(id!==province())return go([path[0],{id,name:item.name}]);
  }
  const regionAt=(x,y)=>{
    const point=gl.locate(x,y);if(!point)return null;
    if(cities){const hit=find(cities,...point);if(hit)return hit;const other=find(admin,...point);return other?{...other,jump:[path[0],{id:other.id,name:other.name}]}:null;}
    if(admin){const hit=find(admin,...point);if(hit)return hit;}
    const land=find(world,...point);return land&&path.length&&land.id!==country()?{...land,jump:[{id:land.id,name:land.name}]}:path.length?null:land;
  };

  /* ── 手势 ── */
  let dragging=false,travel=0,startDist=0;const fingers=new Map();
  canvas.addEventListener('pointerdown',event=>{canvas.setPointerCapture(event.pointerId);fingers.set(event.pointerId,[event.offsetX,event.offsetY]);dragging=true;spin=false;if(fingers.size===1)travel=0;else{const [a,b]=[...fingers.values()];startDist=Math.hypot(a[0]-b[0],a[1]-b[1]);travel=99;}});
  canvas.addEventListener('pointermove',event=>{
    if(!gl)return;
    const last=fingers.get(event.pointerId);
    if(!last){if(event.pointerType!=='mouse')return;const hit=gl.flying?null:regionAt(event.offsetX,event.offsetY),id=hit&&!hit.mute&&!hit.jump?hit.id:'';canvas.style.cursor=hit&&!hit.mute&&hit.id!=='ATA'?'pointer':'grab';if(id!==hover){hover=id;repaint();}return;}
    const now=[event.offsetX,event.offsetY];fingers.set(event.pointerId,now);
    if(fingers.size===1){const dx=now[0]-last[0],dy=now[1]-last[1];travel+=Math.abs(dx)+Math.abs(dy);if(travel>5)gl.drag(dx,dy);}
    else{const [a,b]=[...fingers.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(startDist)zoomBy(startDist/d);startDist=d;}
  });
  const lift=event=>{const was=fingers.delete(event.pointerId);dragging=fingers.size>0;if(!was||event.type!=='pointerup'||travel>5||!gl)return;const hit=regionAt(event.offsetX,event.offsetY);if(hit?.jump)go(hit.jump);else if(hit)pickRegion(hit.id);};
  canvas.addEventListener('pointerup',lift);canvas.addEventListener('pointercancel',lift);
  let leaving=0;
  function zoomBy(factor){
    const base=frameOf().dist;gl.zoom(factor,{min:path.length?base*.3:.5,max:path.length?base*1.9:3.6});
    // 一直往外缩就退回上一级。
    if(path.length&&factor>1&&gl.view.dist>base*1.75&&performance.now()-leaving>900){leaving=performance.now();up();}
  }
  canvas.addEventListener('wheel',event=>{event.preventDefault();spin=false;if(gl)zoomBy(Math.exp(Math.max(-60,Math.min(60,event.deltaY))*.0022));},{passive:false});
  canvas.addEventListener('keydown',event=>{const step={ArrowLeft:[60,0],ArrowRight:[-60,0],ArrowUp:[0,60],ArrowDown:[0,-60]}[event.key];if(step&&gl){event.preventDefault();spin=false;gl.drag(...step);}else if(gl&&['+','=','-'].includes(event.key))zoomBy(event.key==='-'?1.18:.85);});
  root.addEventListener('close',close,{once:true});
  root.addEventListener('cancel',event=>{event.preventDefault();up();});

  /* ── 出行回放 ──
     按出发先后走完每一段：镜头先框住两地，交通工具沿弧线移动，到站时亮一下。 */
  const vehicle=$('.atlas-vehicle'),panel=$('.atlas-ride'),HOLD=.55;
  const secondsOf=move=>Math.min(4.6,1.7+distanceKm(move.from,move.to)/2600);
  async function startRide(id=''){
    if(!gl)return;
    const pool=model.trips.filter(row=>row.moves.length&&(id?row.id===id:row.visited)&&(id||!path.length||row.places.some(inScope))).sort((a,b)=>String(a.start).localeCompare(String(b.start)));
    const legs=pool.flatMap(row=>row.moves.map(move=>({...move,trip:row,seconds:secondsOf(move)*(pool.length>3?.62:1)})));
    if(!legs.length){status.textContent=id?'这趟行程还没有可以回放的路线。登记机票、车票，或补上两个以上的城市。':'还没有可以回放的路线。';status.classList.add('is-on');setTimeout(()=>status.classList.remove('is-on'),3200);return;}
    stopRide({quiet:true});trip=id;spin=false;
    // 整段都在一个国家里，就进到那个国家看；跨国的留在地球上。
    const homes=new Set(legs.flatMap(leg=>[leg.from,leg.to]).map(point=>find(world,...point)?.id||'')),home=homes.size===1?[...homes][0]:'';
    ride={legs,i:0,t:0,wait:0,paused:false,speed:1,id};
    if(home&&(country()!==home||path.length>1))await go([{id:home,name:world.find(item=>item.id===home).name}],{time:1100,keepRide:true});
    else if(!home&&path.length)await go([],{time:1100,keepRide:true});
    if(!ride)return;
    root.toggleAttribute('data-riding',true);
    gl.setArcs(legs.map(leg=>({from:leg.from,to:leg.to,rise:ARC_RISE[leg.mode],tone:1})));gl.setHead(0);flatten(true);
    remark();panels();enterLeg();
  }
  // 回放时镜头离得近，厚板会把路线顶出画面，先压薄，结束后还原。
  function flatten(on){if(!admin||cities)return;const thick=on?.012:frameOf(1).dist*.05;gl.setLayerGoal('admin',{thick});gl.setArcBase(thick*.9);}
  function stopRide({quiet=false}={}){
    if(!ride)return;ride=null;flatten(false);root.toggleAttribute('data-riding',false);vehicle.hidden=panel.hidden=true;gl.setHead();remark();
    if(!quiet){panels();gl.flyTo(frameOf(),{time:1000});}
  }
  function enterLeg(){
    const leg=ride.legs[ride.i],lng=((leg.to[0]-leg.from[0]+540)%360)-180,pad=Math.max(.9,Math.abs(lng)*.12),west=Math.min(leg.from[0],leg.from[0]+lng),box=[west-pad,Math.min(leg.from[1],leg.to[1])-pad,west+Math.abs(lng)+pad,Math.max(leg.from[1],leg.to[1])+pad];
    ride.t=0;ride.wait=still?1.5:HOLD;
    const view=gl.fit(box,{pitch:path.length?.6:.3,room:narrow()?1.5:1.45});view.dist=Math.max(view.dist,path.length?.42:.95);view.lng=((view.lng+540)%360)-180;gl.flyTo(view,{time:still?0:850/ride.speed});
    vehicle.querySelector('path').setAttribute('d',MODE_PATHS[leg.mode]||DOT);vehicle.dataset.mode=leg.mode||'dot';vehicle.hidden=false;
    const ticket=leg.ticket,shift=ticket?dayShift(ticket):0,name=point=>{const near=leg.trip.places.find(place=>Math.abs(place.lng-point[0])<.01&&Math.abs(place.lat-point[1])<.01);return near?.name||'';};
    panel.innerHTML=`<header><b>${modeIcon(leg.mode||'dot')}${ticket?esc(ticket.code||TICKET_MODES[ticket.mode]):'路线示意'}</b><span>${esc(leg.trip.title)}</span><small>${ride.i+1} / ${ride.legs.length}</small></header>
     <div class="atlas-ride-ends"><div><strong>${esc(leg.fromName||name(leg.from)||'上一站')}</strong><small>${ticket?.departAt?`${ticketDay(ticket.departAt)} ${ticketTime(ticket.departAt)}`:leg.trip.start?monthOf(leg.trip.start):''}</small></div><i aria-hidden="true"></i><div><strong>${esc(leg.toName||name(leg.to)||'下一站')}</strong><small>${ticket?.arriveAt?`${ticketTime(ticket.arriveAt)}${shift?` ${shift>0?'+':''}${shift}天`:''}`:`约 ${Math.round(distanceKm(leg.from,leg.to)).toLocaleString('zh-CN')} 公里`}</small></div></div>
     <div class="atlas-ride-tools"><button type="button" data-ride="prev" aria-label="上一段">‹</button><button type="button" data-ride="toggle">${ride.paused?'继续':'暂停'}</button><button type="button" data-ride="next" aria-label="下一段">›</button><input type="range" min="0" max="1000" value="0" aria-label="回放进度"><button type="button" data-ride="speed" aria-label="回放速度">${ride.speed} 倍</button><button type="button" data-ride="stop">结束</button></div>`;
    panel.hidden=false;
  }
  function advance(dt){
    const leg=ride.legs[ride.i];
    if(!ride.paused&&!(gl.flying&&!still)){
      if(ride.wait>0){ride.wait-=dt*ride.speed;if(ride.wait<=0&&ride.t>=1){if(ride.i<ride.legs.length-1){ride.i++;return enterLeg();}return finishRide();}}
      else if(still){ride.t=1;ride.wait=1.6;}
      else{ride.t=Math.min(1,ride.t+dt*ride.speed/leg.seconds);if(ride.t>=1)ride.wait=ride.i===ride.legs.length-1?1.6:HOLD;}
    }
    // 起步和到站都放慢。
    const e=ride.t<.5?2*ride.t*ride.t:1-Math.pow(-2*ride.t+2,2)/2,rise=ARC_RISE[leg.mode],at=gl.projectArc(arcPoint(leg.from,leg.to,e,rise)),next=gl.projectArc(arcPoint(leg.from,leg.to,Math.min(1,e+.012),rise)),last=gl.projectArc(arcPoint(leg.from,leg.to,Math.max(0,e-.012),rise));
    const angle=Math.atan2(next.y-last.y,next.x-last.x)*180/Math.PI,flying=leg.mode==='flight',flip=Math.abs(angle)>90&&!flying;
    vehicle.style.transform=`translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px) translate(-50%,-50%) rotate(${flying?(angle+90).toFixed(1):0}deg) scaleX(${flip?-1:1})`;vehicle.style.opacity=at.visible?1:0;vehicle.classList.toggle('is-there',ride.t>=1);
    gl.setHead(ride.i+e);
    const bar=panel.querySelector('input');if(bar&&document.activeElement!==bar)bar.value=String(Math.round((ride.i+ride.t)/ride.legs.length*1000));
    gl.keepAwake(300);
  }
  function finishRide(){const id=ride.id;stopRide({quiet:true});trip=id;remark();panels();gl.flyTo(frameOf(),{time:1300});}
  panel.addEventListener('input',event=>{if(!ride||!event.target.matches('input'))return;const place=Number(event.target.value)/1000*ride.legs.length,i=Math.min(ride.legs.length-1,Math.floor(place)),t=Math.min(1,place-i);if(i!==ride.i){ride.i=i;enterLeg();panel.querySelector('input').value=event.target.value;panel.querySelector('input').focus();}ride.t=t;ride.wait=0;ride.paused=true;panel.querySelector('[data-ride=toggle]').textContent='继续';});
  panel.addEventListener('click',event=>{
    const action=event.target.closest('[data-ride]')?.dataset.ride;if(!ride||!action)return;
    if(action==='stop')return stopRide();
    if(action==='toggle'){ride.paused=!ride.paused;event.target.closest('button').textContent=ride.paused?'继续':'暂停';return gl.wake();}
    if(action==='speed'){ride.speed=ride.speed>=4?1:ride.speed*2;event.target.closest('button').textContent=ride.speed+' 倍';return;}
    ride.i=Math.max(0,Math.min(ride.legs.length-1,ride.i+(action==='next'?1:-1)));enterLeg();panel.querySelector(`[data-ride=${action}]`).focus();
  });

  function reload(){if(ride)stopRide({quiet:true});model=atlasModel(state,{year});trip='';locatePlaces();repaint();remark();panels();}
  root.addEventListener('click',event=>{
    const hit=selector=>event.target.closest(selector);
    if(hit('[data-atlas-close]'))return close();
    if(hit('[data-atlas-add]')){close();return onAddTrip?.();}
    if(hit('[data-atlas-tone]')){const next=root.dataset.atlasTheme==='dark'?'light':'dark';syncTone(next);return;}
    if(hit('[data-atlas-home]'))return gl?.flyTo(frameOf(),{time:900});
    if(hit('[data-atlas-open-trip]')){const id=trip;close();return onOpenTrip?.(id);}
    const depth=hit('[data-atlas-depth]');if(depth)return go(path.slice(0,Number(depth.dataset.atlasDepth)),{time:1200});
    const place=hit('[data-atlas-go]');if(place)return pickRegion(place.dataset.atlasGo);
    const when=hit('[data-atlas-year]');if(when){year=year===when.dataset.atlasYear?'':when.dataset.atlasYear;reload();return countUp();}
    const layer=hit('[data-atlas-show]');if(layer){const key=layer.dataset.atlasShow;show[key]=!show[key];layer.setAttribute('aria-pressed',String(show[key]));repaint();remark();return panels();}
    if(hit('[data-atlas-play]'))return ride?stopRide():startRide(trip);
    const row=hit('[data-atlas-trip]');
    if(row){
      if(ride)stopRide({quiet:true});
      trip=trip===row.dataset.atlasTrip?'':row.dataset.atlasTrip;spin=false;remark();panels();
      const points=model.places.filter(item=>trip&&item.trips.includes(trip)&&inScope(item));
      if(!trip||!gl)return gl?.flyTo(frameOf(),{time:900});
      if(points.length){const box=union(points.map(item=>[item.lng-1.2,item.lat-1,item.lng+1.2,item.lat+1]));gl.flyTo(gl.fit(box,{pitch:path.length?.6:.35,room:1.7}),{time:1400});}
    }
  });

  (async()=>{
    try{
      const [file,china]=await Promise.all([load('world.json'),chinaRegions()]);if(closed)return;
      world=[...features(file),region({id:'CHN',name:'中国',area:'Asia',center:[104,35]},china.flatMap(item=>item.polys))];
      locatePlaces();
      if(gl){measure();gl.resize();gl.setLayer('world',buildLayer(world),{thick:0});sizes.observe(canvas);Object.assign(gl.view,{...frameOf(),lng:frameOf().lng-70,dist:3.6});repaint(true);remark();gl.flyTo(frameOf(),{time:2200});}
      panels();enter();root.dataset.ready='';
      if(play)setTimeout(()=>closed||startRide(play),still?0:900);
    }catch(error){status.textContent=error.message;status.classList.add('is-on');}
  })();
  canvas.focus({preventScroll:true});
  return {close,go,element:root,get path(){return path;},get gl(){return gl;}};
}

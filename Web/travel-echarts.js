import {CITY_COORDS} from './geo-places.js?v=20270101.12';
// ECharts and the geographic data are local assets, loaded only on the travel page.
import {groupTravelStops, travelBadgeOffsets} from './travel-route.js?v=20270101.12';
import {createTravelArrows} from './travel-arrows.js?v=20270101.12';

const ECHARTS_SRC = 'vendor/echarts.min.js?v=20270101.12';
const GEO_SRC = './data/china-geo.js?v=20270101.12';
const MAIN_MAP = 'erp-china';
const WORLD_MAP = 'erp-world-land';
const WORLD_SRC = './data/world-land.js?v=20270101.12';
const INSET_MAP = 'erp-south-sea';
const INSET_NAME = '南海诸岛';
const INITIAL_ZOOM = 1.22;
const INITIAL_CENTER = [104.5,35];
const MIN_ZOOM = .8;
const MAX_ZOOM = 90;

let echartsPromise;
let geoPromise;
let worldPromise;

export function loadEcharts() {
  if (window.echarts) return Promise.resolve(window.echarts);
  echartsPromise ||= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = ECHARTS_SRC;
    script.async = true;
    script.onload = () => window.echarts ? resolve(window.echarts) : reject(new Error('ECharts 没有就绪'));
    script.onerror = () => { script.remove(); reject(new Error('ECharts 加载失败')); };
    document.head.append(script);
  }).catch(error => { echartsPromise = null; throw error; });
  return echartsPromise;
}

function loadGeo() {
  geoPromise ||= import(GEO_SRC).then(module => module.CHINA_GEOJSON);
  return geoPromise;
}

const shortName = name => String(name || '')
  .replace(/(特别行政区|自治区|自治州|地区|省|市)$/u, '')
  .replace(/壮族|回族|维吾尔/u, '');

function registerMaps(echarts, geo,world) {
  if (echarts.getMap(MAIN_MAP)) return;
  const features = geo.features.map(feature => ({
    ...feature, properties: { ...feature.properties, name: shortName(feature.properties?.name) },
  }));
  echarts.registerMap(WORLD_MAP,world);
  echarts.registerMap(MAIN_MAP, { ...geo, features: features.filter(f => f.properties.name !== INSET_NAME) });
  echarts.registerMap(INSET_MAP, { ...geo, features: features.filter(f => f.properties.name === INSET_NAME) });
}

export async function renderTravelChart(container, { points, coverage, onRegion, onStop, signal } = {}) {
  worldPromise ||= import(WORLD_SRC).then(module=>module.WORLD_LAND);
  const [echarts, geo,world] = await Promise.all([loadEcharts(), loadGeo(),worldPromise]);
  if (signal?.aborted || !container.isConnected) return null;
  registerMaps(echarts, geo,world);
  container.replaceChildren();
  const chart = echarts.init(container, null, { renderer:'svg' });
  const arrows=createTravelArrows(container,point=>chart.convertToPixel({geoIndex:0},point)||[NaN,NaN]);
  const inset = document.createElement('div');
  inset.className = 'travel-map-inset';
  inset.setAttribute('aria-label', INSET_NAME);
  container.append(inset);
  const insetChart = echarts.init(inset, null, { renderer:'svg' });
  const planned = new Set(coverage.planned.map(hit => hit.province).filter(Boolean));
  const provinces = [...new Set([...coverage.provinces.keys(), ...planned])];
  let layer = 'all';
  let selected = '';
  let route = null;
  let focusedStop = 0;
  let worldView=false;
  let autoFit=true;
  const usingWorld=()=>route?route.global:worldView;
  const visiblePoints=()=>points.filter(p=>(usingWorld()||!p.abroad)&&(layer==='all'||p.visited===(layer==='visited')));
  const drawArrows=()=>arrows.update(route?.paths);

  const color = name => getComputedStyle(container).getPropertyValue(name).trim();
  const visitColor = () => color('--map-visited');
  const planColor = () => color('--map-planned');
  function drawBadges(){
    const routeMarkers=groupTravelStops(route?.located||[]).map(stop=>({
      stops:stop.numbers,name:stop.name,value:[stop.point.lng,stop.point.lat],precision:stop.precision,
    }));
    for(const row of routeMarkers){
      const focused=row.stops.includes(focusedStop);
      row.symbolSize=focused?32:row.stops.length>1?30:23;
      const near=routeMarkers.find(p=>p!==row&&Math.abs(p.value[0]-row.value[0])<.26&&Math.abs(p.value[1]-row.value[1])<.2);
      row.placement=near?(row.value[1]>=near.value[1]?'top':'bottom'):(row.stops[0]%2?'top':'bottom');
      row.itemStyle={opacity:1,shadowBlur:6,shadowColor:'rgba(0,35,70,.2)',color:color(row.precision==='region'?'--map-region-stop':row.stops.includes(1)?'--map-visited':'--map-route'),borderColor:color('--map-point-rim'),borderWidth:focused?3:1.8};
      row.label={show:true,formatter:row.stops.join('/'),color:color('--map-route-ink'),fontSize:row.stops.length>1?10:11,fontWeight:700,textBorderWidth:0};
    }
    const pixels=routeMarkers.map(row=>chart.convertToPixel({geoIndex:0},row.value));
    const offsets=travelBadgeOffsets(pixels,routeMarkers.map(row=>row.symbolSize));
    routeMarkers.forEach((row,i)=>{row.symbolOffset=offsets[i];});
    const names=new Set(routeMarkers.map(row=>row.name));
    const nearby=route&&!route.global?Object.entries(CITY_COORDS)
      .filter(([name,[lat,lng]])=>!names.has(name)&&route.located.some(({point:{lng:x,lat:y}})=>Math.abs(lng-x)<3&&Math.abs(lat-y)<3))
      .filter(([, [lat,lng]])=>{
        const [x,y]=chart.convertToPixel({geoIndex:0},[lng,lat]);
        return !pixels.some(([px,py])=>Math.abs(px-x-14)<48&&Math.abs(py-y)<50);
      })
      .map(([name,[lat,lng]])=>({value:[lng,lat],label:{formatter:()=>name}})):[];
    chart.setOption({series:[
        {id:'nearby-cities',data:nearby,itemStyle:{color:color('--map-label')},label:{color:color('--map-label')}},
        {id:'route-stops',data:routeMarkers},
        {id:'route-labels',data:routeMarkers.map(row=>({value:row.value,symbolOffset:row.symbolOffset,label:{
          formatter:()=>row.name.length>11?row.name.slice(0,11)+'…':row.name,
          position:row.placement,distance:row.symbolSize/2+6,
          color:color('--text'),backgroundColor:color('--map-tooltip'),
          borderColor:color('--map-border'),borderWidth:.5,borderRadius:5,padding:[4,5],
          fontSize:11,fontWeight:row.stops.includes(focusedStop)?700:550,
        }}))},
    ]});
  }

  function redraw() {
    const land = color('--map-land'), border = color('--map-border');
    const visited = visitColor(), plan = planColor();
    const regions = [...new Set([...provinces, ...(selected ? [selected] : [])])].map(name => {
      const shownVisit = layer !== 'planned' ? coverage.provinces.get(name)?.count || 0 : 0;
      const shownPlan = layer !== 'visited' && planned.has(name);
      const focused = name === selected;
      return {name, itemStyle:{
        areaColor: shownVisit ? color(shownVisit > 2 ? '--map-visited-deep' : '--map-visited-fill')
          : shownPlan ? color('--map-planned-fill') : land,
        borderColor: focused ? color('--primary') : shownVisit ? visited : shownPlan ? plan : border,
        borderWidth: focused ? 2.5 : shownVisit || shownPlan ? 1.1 : .75,
        borderType: shownPlan && !shownVisit && !focused ? 'dashed' : 'solid',
      }};
    });
    const data = visiblePoints()
      .map(point => ({name:point.name, province:point.province, visited:point.visited,
        value:[point.lng, point.lat, point.count], symbol:point.visited?'circle':'diamond',
        itemStyle:{opacity:1,color:point.visited?visited:plan,borderColor:color('--map-point-rim'),borderWidth:2,shadowBlur:4,shadowColor:'rgba(14,68,75,.2)'},
        label:{show:true,formatter:()=>point.name,position:point.lng>118?'right':'top',distance:5,fontSize:11,fontWeight:600,color:color('--text'),backgroundColor:color('--map-tooltip'),borderRadius:5,padding:[4,6]},
      }));
    const routes=(route?.paths||[]).map((coords,i)=>({coords,...(route.lines?.[i]?.road?{lineStyle:{color:'#008969'}}:{})}));
    inset.hidden=Boolean(route||worldView);
    const showRegions=!route&&!worldView;
    const labels=showRegions?['新疆','青海','四川','内蒙古','云南','广东','陕西','甘肃','湖南','福建','湖北','贵州','安徽','河北','广西','山西','山东','河南','江西','辽宁']
      .filter(name=>!provinces.includes(name)).map(name=>({name,label:{show:true,fontSize:10,color:color('--map-label')}})):[];
    chart.setOption({
      tooltip:{borderColor:border,backgroundColor:color('--map-tooltip'),textStyle:{color:color('--text'),fontSize:12}},
      geo:{map:usingWorld()?WORLD_MAP:MAIN_MAP,itemStyle:{areaColor:land,borderColor:border,borderWidth:.9,shadowBlur:showRegions?9:0,shadowColor:'rgba(49,98,116,.12)',shadowOffsetY:3},
        emphasis:{disabled:Boolean(route),itemStyle:{areaColor:color('--map-hover')},label:{color:color('--text')}},regions:showRegions?[...regions,...labels]:[]},
      series:[
        {id:'footprints',data:route?[]:data},
        {id:'route-outline',data:routes.map(({coords})=>({coords})),lineStyle:{color:color('--map-point-rim')}},
        {id:'route-line',data:routes,lineStyle:{color:color('--map-route')}},
      ],
    });
    insetChart.setOption({geo:{itemStyle:{areaColor:'transparent',borderColor:border,borderWidth:1.3}}});
  }

  chart.setOption({
    animation:false,
    tooltip:{trigger:'item',renderMode:'richText',confine:true,formatter:params => {
      if (!params.name) return '';
      if(params.seriesId==='route-stops')return params.name+(params.data.precision==='region'?' · 区域落点':' · 路线站点');
      if (params.seriesType === 'scatter') return params.name + (params.data.visited ? ' · 已到访' : ' · 计划中');
      const count = layer !== 'planned' ? coverage.provinces.get(params.name)?.count || 0 : 0;
      const plan = layer !== 'visited' && planned.has(params.name);
      return params.name + (count ? ` · 到访 ${count} 次` : plan ? ' · 计划中' : ' · 暂无行程');
    }},
    geo:{map:MAIN_MAP,roam:true,center:INITIAL_CENTER,zoom:INITIAL_ZOOM,layoutCenter:['50%','50%'],layoutSize:'98%',
      scaleLimit:{min:MIN_ZOOM,max:MAX_ZOOM},emphasis:{label:{show:true,fontSize:11}}},
    series:[
      {id:'footprints',type:'scatter',coordinateSystem:'geo',symbolSize:value=>value[2]>=3?16:12,z:8,emphasis:{scale:1.2},labelLayout:{hideOverlap:true}},
      {id:'nearby-cities',type:'scatter',coordinateSystem:'geo',symbolSize:4,z:3,silent:true,itemStyle:{opacity:.62},label:{show:true,position:'right',distance:4,fontSize:10},labelLayout:{hideOverlap:true}},
      {id:'route-outline',type:'lines',coordinateSystem:'geo',polyline:true,silent:true,lineStyle:{width:6,opacity:.85},z:9},
      {id:'route-line',type:'lines',coordinateSystem:'geo',polyline:true,silent:true,lineStyle:{width:3.5,type:'solid',opacity:1},z:10},
      {id:'route-stops',type:'scatter',coordinateSystem:'geo',symbol:'circle',z:12,emphasis:{scale:false}},
      {id:'route-labels',type:'scatter',coordinateSystem:'geo',symbolSize:1,itemStyle:{opacity:0},silent:true,z:13,
        label:{show:true,opacity:1},labelLayout:{hideOverlap:true}},
    ],
  });
  insetChart.setOption({animation:false,geo:{map:INSET_MAP,roam:false,silent:true,layoutCenter:['50%','50%'],layoutSize:'82%',label:{show:false}}});
  chart.on('click', params => {
    if(route){
      if(params.seriesId==='route-stops'){
        const {stops}=params.data;
        onStop?.(stops[(stops.indexOf(focusedStop)+1)%stops.length]);
      }
      return;
    }
    const name = params.seriesType === 'scatter' ? params.data?.province : params.componentType === 'geo'&&!usingWorld()&&provinces.includes(params.name)?params.name:'';
    if (name) onRegion?.(name);
  });
  chart.on('georoam',event=>{ autoFit=false;if(route&&event.zoom)drawBadges();drawArrows(); });
  function fitRoute(){
    autoFit=true;
    const coords=route?route.located.map(stop=>[stop.point.lng,stop.point.lat]):worldView?visiblePoints().map(p=>[p.lng,p.lat]):[];
    if(!coords.length){
      chart.setOption({geo:{center:worldView&&!route?[20,15]:INITIAL_CENTER,zoom:worldView&&!route?1:Math.min(INITIAL_ZOOM,Math.max(.92,1.06*chart.getWidth()/chart.getHeight()))}});
      return;
    }
    const longitude=coords.map(point=>point[0]),latitude=coords.map(point=>point[1]);
    const center=[(Math.min(...longitude)+Math.max(...longitude))/2,(Math.min(...latitude)+Math.max(...latitude))/2];
    chart.setOption({geo:{center,zoom:1}});
    const pixels=coords.map(point=>chart.convertToPixel({geoIndex:0},point)).filter(point=>Array.isArray(point)&&point.every(Number.isFinite));
    const width=pixels.length?Math.max(...pixels.map(point=>point[0]))-Math.min(...pixels.map(point=>point[0])):0;
    const height=pixels.length?Math.max(...pixels.map(point=>point[1]))-Math.min(...pixels.map(point=>point[1])):0;
    const zoom=width||height?Math.min(60,Math.max(MIN_ZOOM,
      Math.min((chart.getWidth()*.72)/Math.max(.01,width),(chart.getHeight()*.62)/Math.max(.01,height)))):usingWorld()?6:route.located[0].point.exact?12:4;
    chart.setOption({geo:{center,zoom}});
  }
  redraw();
  function resize() { chart.resize(); if(autoFit)fitRoute();if(route)drawBadges();drawArrows(); if(!route&&!worldView)insetChart.resize(); }

  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
  if (observer) observer.observe(container);
  else window.addEventListener('resize', resize);

  return {
    setSelection(mode, region,world=false) {
      const changed=world!==worldView||mode!==layer||Boolean(selected&&!region);
      layer=mode;selected=region;worldView=world;
      if(!route){redraw();if(changed)fitRoute();if(!worldView)insetChart.resize();}
    },
    setRoute(next) { route=next; focusedStop=0;redraw();fitRoute();drawBadges();drawArrows();if(!route)insetChart.resize(); },
    focusStop(number,moveMap) {
      const stop=route?.located.find(row=>row.number===number);
      if(!stop)return;
      focusedStop=number;
      if(moveMap){
        autoFit=false;
        chart.setOption({geo:{center:[stop.point.lng,stop.point.lat],zoom:Math.max(chart.getOption().geo[0].zoom||1,stop.point.exact?10:4)}});
      }
      drawBadges();drawArrows();
    },
    focusRegion(name){
      autoFit=false;const point=visiblePoints().find(row=>row.province===name);
      if(point)chart.setOption({geo:{center:[point.lng,point.lat],zoom:worldView?6:3.5}});
    },
    zoom(direction) {
      if (direction === 'reset') { fitRoute();drawBadges();drawArrows();return; }
      autoFit=false;
      const current = chart.getOption().geo[0].zoom || INITIAL_ZOOM;
      const step = direction === 'in' ? 1.3 : 1 / 1.3;
      chart.setOption({geo:{zoom:Math.min(MAX_ZOOM,Math.max(MIN_ZOOM,current * step))}});
      drawBadges();drawArrows();
    },
    redraw(){redraw();drawBadges();},
    destroy() {
      if (observer) observer.disconnect();
      else window.removeEventListener('resize', resize);
      arrows.destroy();
      chart.dispose();
      insetChart.dispose();
    },
  };
}

// ECharts and the geographic data are local assets, loaded only on the travel page.
import {groupTravelStops} from './travel-route.js?v=20261208.12';
import {createTravelArrows} from './travel-arrows.js?v=20261208.12';

const ECHARTS_SRC = 'vendor/echarts.min.js?v=20261208.12';
const GEO_SRC = './data/china-geo.js?v=20261208.12';
const MAIN_MAP = 'erp-china';
const WORLD_MAP = 'erp-world-land';
const WORLD_SRC = './data/world-land.js?v=20261208.12';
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
  const drawArrows=()=>arrows.update(route?.paths);

  const color = name => getComputedStyle(container).getPropertyValue(name).trim();
  const visitColor = () => color('--map-visited');
  const planColor = () => color('--map-planned');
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
    const data = points.filter(point => layer === 'all' || point.visited === (layer === 'visited'))
      .map(point => ({name:point.name, province:point.province, visited:point.visited,
        value:[point.lng, point.lat, point.count], symbol:point.visited?'circle':'diamond',
        itemStyle:{color:point.visited?visited:plan,borderColor:color('--map-point-rim'),borderWidth:1.6},
      }));
    const routeMarkers=groupTravelStops(route?.located||[]).map(stop=>({
      stops:stop.numbers,name:stop.name,value:[stop.point.lng,stop.point.lat],precision:stop.precision,
    }));
    for(const row of routeMarkers){
      const focused=row.stops.includes(focusedStop);
      row.symbolSize=focused?31:row.stops.length>1?29:24;
      row.itemStyle={color:color(row.precision==='region'?'--map-region-stop':'--map-route'),borderColor:color('--map-point-rim'),borderWidth:focused?3:1.8};
      row.label={show:true,formatter:row.stops.join('/'),color:color('--map-route-ink'),fontSize:row.stops.length>1?9:11,fontWeight:700};
    }
    const routes=(route?.paths||[]).map(coords=>({coords}));
    inset.hidden=Boolean(route);
    chart.setOption({
      tooltip:{borderColor:border,backgroundColor:color('--map-tooltip'),textStyle:{color:color('--text'),fontSize:12}},
      geo:{map:route?.global?WORLD_MAP:MAIN_MAP,itemStyle:{areaColor:land,borderColor:border,borderWidth:.75},
        emphasis:{disabled:Boolean(route),itemStyle:{areaColor:color('--map-hover')},label:{color:color('--text')}},regions:route?[]:regions},
      series:[
        {id:'footprints',data:route?[]:data},
        {id:'route-outline',data:routes,lineStyle:{color:color('--map-point-rim')}},
        {id:'route-line',data:routes,lineStyle:{color:color('--map-route')}},
        {id:'route-stops',data:routeMarkers},
        {id:'route-labels',data:routeMarkers.map(row=>({value:row.value,label:{
          formatter:row.name.length>11?row.name.slice(0,11)+'…':row.name,
          position:row.stops[0]%2?'top':'bottom',distance:16,
          color:color('--text'),backgroundColor:color('--map-tooltip'),
          borderColor:color('--map-border'),borderWidth:.5,borderRadius:5,padding:[4,5],
          fontSize:11,fontWeight:row.stops.includes(focusedStop)?700:550,
        }}))},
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
      {id:'footprints',type:'scatter',coordinateSystem:'geo',symbolSize:value=>value[2]>=3?14:11,z:8,emphasis:{scale:1.2}},
      {id:'route-outline',type:'lines',coordinateSystem:'geo',polyline:true,silent:true,lineStyle:{width:6,opacity:.85},z:9},
      {id:'route-line',type:'lines',coordinateSystem:'geo',polyline:true,silent:true,lineStyle:{width:3,type:'dashed',opacity:1},z:10},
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
    const name = params.seriesType === 'scatter' ? params.data?.province : params.componentType === 'geo' ? params.name : '';
    if (name) onRegion?.(name);
  });
  chart.on('georoam',drawArrows);
  function fitRoute(){
    if(!route?.located.length){
      chart.setOption({geo:{center:INITIAL_CENTER,zoom:INITIAL_ZOOM}});
      return;
    }
    const points=route.located.map(stop=>[stop.point.lng,stop.point.lat]);
    const longitude=points.map(point=>point[0]),latitude=points.map(point=>point[1]);
    const center=[(Math.min(...longitude)+Math.max(...longitude))/2,(Math.min(...latitude)+Math.max(...latitude))/2];
    chart.setOption({geo:{center,zoom:1}});
    const pixels=points.map(point=>chart.convertToPixel({geoIndex:0},point)).filter(point=>Array.isArray(point)&&point.every(Number.isFinite));
    const width=pixels.length?Math.max(...pixels.map(point=>point[0]))-Math.min(...pixels.map(point=>point[0])):0;
    const height=pixels.length?Math.max(...pixels.map(point=>point[1]))-Math.min(...pixels.map(point=>point[1])):0;
    const zoom=width||height?Math.min(60,Math.max(MIN_ZOOM,
      Math.min((chart.getWidth()*.78)/Math.max(.01,width),(chart.getHeight()*.72)/Math.max(.01,height)))):route.global?6:route.located[0].point.exact?12:4;
    chart.setOption({geo:{center,zoom}});
  }
  redraw();
  function resize() { chart.resize(); drawArrows(); if(!route)insetChart.resize(); }

  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
  if (observer) observer.observe(container);
  else window.addEventListener('resize', resize);

  return {
    setSelection(mode, region) { layer = mode; selected = region; if(!route)redraw(); },
    setRoute(next) { route=next; focusedStop=0;redraw();fitRoute();drawArrows();if(!route)insetChart.resize(); },
    focusStop(number,moveMap) {
      const stop=route?.located.find(row=>row.number===number);
      if(!stop)return;
      focusedStop=number;redraw();
      if(moveMap)chart.setOption({geo:{center:[stop.point.lng,stop.point.lat]}});
      drawArrows();
    },
    focusRegion(name){
      const point=points.find(row=>row.province===name);
      if(point)chart.setOption({geo:{center:[point.lng,point.lat],zoom:3.5}});
    },
    zoom(direction) {
      if (direction === 'reset') { fitRoute(); drawArrows(); return; }
      const current = chart.getOption().geo[0].zoom || INITIAL_ZOOM;
      const step = direction === 'in' ? 1.3 : 1 / 1.3;
      chart.setOption({geo:{zoom:Math.min(MAX_ZOOM,Math.max(MIN_ZOOM,current * step))}});
      drawArrows();
    },
    redraw,
    destroy() {
      if (observer) observer.disconnect();
      else window.removeEventListener('resize', resize);
      arrows.destroy();
      chart.dispose();
      insetChart.dispose();
    },
  };
}

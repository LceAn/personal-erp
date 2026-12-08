import {groupTravelStops} from './travel-route.js?v=20261208.12';
import {createTravelArrows} from './travel-arrows.js?v=20261208.12';

const BASEMAP_ORIGIN = 'https://tiles.openfreemap.org';
const CENTER = [104.5, 35];
const MIN_ZOOM = 3;
const MAX_ZOOM = 18;
let renderer;

function loadRenderer() {
  if (!renderer) {
    const stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = './vendor/maplibre-gl.css?v=20261208.12';
    const script = document.createElement('script');
    script.src = './vendor/maplibre-gl.js?v=20261208.12';
    const loaded = element => new Promise((resolve,reject) => {
      element.onload=resolve;
      element.onerror=() => reject(new Error('街道地图组件加载失败'));
    });
    renderer=Promise.all([loaded(stylesheet),loaded(script)]).then(() => {
      if(!window.maplibregl)throw new Error('街道地图组件未就绪');
      return window.maplibregl;
    }).catch(error => {
      script.remove();
      stylesheet.remove();
      renderer=null;
      throw error;
    });
    document.head.append(stylesheet, script);
  }
  return renderer;
}

const streetStyle = () => BASEMAP_ORIGIN + '/styles/' + (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'liberty');

export async function renderStreetMap(container, {points, onRegion, onStop, signal, initialRegion = ''}) {
  const {Map, Marker} = await loadRenderer();
  if (signal.aborted || !container.isConnected) return null;
  container.replaceChildren();
  const start = points.find(point => point.province === initialRegion) || points.find(point => point.visited) || points[0];
  const map = new Map({
    container,
    style:streetStyle(),
    center:start ? [start.lng,start.lat] : CENTER,
    zoom:start ? 10 : 3.5,
    minZoom:MIN_ZOOM,
    maxZoom:MAX_ZOOM,
    dragRotate:false,
    pitchWithRotate:false,
    cooperativeGestures:true,
    localIdeographFontFamily:'"PingFang SC", "Microsoft YaHei", sans-serif',
    attributionControl:{compact:true},
  });
  let markers=[];
  let mode='all';
  let region='';
  let route=null;
  let focusedStop=0;
  const arrows=createTravelArrows(container,point=>{const {x,y}=map.project(point);return [x,y];});
  const drawArrows=()=>arrows.update(route?.paths);
  map.on('move',drawArrows);
  map.on('resize',drawArrows);
  let style=streetStyle();
  const loading=document.createElement('span');
  loading.className='travel-street-loading';
  loading.textContent='正在加载地图';
  loading.setAttribute('role','status');
  container.append(loading);
  const setBusy=busy => {
    loading.hidden=!busy;
    container.setAttribute('aria-busy',String(busy));
  };
  setBusy(true);
  map.on('movestart',() => setBusy(true));
  map.on('idle',() => setBusy(false));

  function destroy() {
    markers.forEach(marker => marker.remove());
    markers=[];
    map.off('move',drawArrows);
    map.off('resize',drawArrows);
    arrows.destroy();
    map.remove();
    loading.remove();
    container.removeAttribute('aria-busy');
  }
  try {
    await new Promise((resolve,reject) => {
      const finish = error => {
        clearTimeout(timer);
        map.off('load',ready);
        map.off('error',failed);
        signal.removeEventListener('abort',abort);
        if(error)reject(error);else resolve();
      };
      const ready = () => finish();
      const failed = event => { if(!map.isStyleLoaded())finish(event.error || new Error('街道底图加载失败')); };
      const abort = () => finish(new Error('地图视图已切换'));
      const timer = setTimeout(() => finish(new Error('街道底图加载超时')),10000);
      map.on('load',ready);
      map.on('error',failed);
      signal.addEventListener('abort',abort,{once:true});
    });
  } catch(error) {
    destroy();
    if(signal.aborted)return null;
    throw error;
  }

  function updateMarkers() {
    markers.forEach(marker => marker.remove());
    if(route){
      markers=groupTravelStops(route.located).map(stop=>{
        const element=document.createElement('button');
        element.type='button';
        element.className='travel-street-stop';
        element.textContent=stop.numbers.join('/');
        element.classList.toggle('is-region',stop.precision==='region');
        element.classList.toggle('is-focused',stop.numbers.includes(focusedStop));
        element.setAttribute('aria-label','第 '+stop.numbers.join('、')+' 站 '+stop.name);
        element.title=stop.name;
        element.addEventListener('click',event=>{
          event.stopPropagation();
          const next=(stop.numbers.indexOf(focusedStop)+1)%stop.numbers.length;
          onStop?.(stop.numbers[next]);
        });
        return new Marker({element,anchor:'center'}).setLngLat([stop.point.lng,stop.point.lat]).addTo(map);
      });
      return;
    }
    markers=points.filter(point => mode==='all'||point.visited===(mode==='visited')).map(point => {
      const element=document.createElement('button');
      element.type='button';
      element.className='travel-street-marker is-'+(point.visited?'visited':'planned');
      element.classList.toggle('is-selected',Boolean(region)&&point.province===region);
      element.setAttribute('aria-label',point.name+(point.visited?'，已到访':'，计划中'));
      element.title=element.getAttribute('aria-label');
      element.addEventListener('click',event=>{
        event.stopPropagation();
        map.easeTo({center:[point.lng,point.lat],zoom:Math.max(10.5,map.getZoom())});
        onRegion(point.province);
      });
      return new Marker({element,anchor:'bottom'}).setLngLat([point.lng,point.lat]).addTo(map);
    });
  }
  function drawRoute(){
    if(!map.getStyle())return;
    const id='personal-travel-route';
    const data={type:'FeatureCollection',features:(route?.paths||[]).map(coordinates=>({
      type:'Feature',properties:{},geometry:{type:'LineString',coordinates},
    }))};
    const source=map.getSource(id);
    if(source){source.setData(data);return;}
    if(!map.isStyleLoaded())return;
    const styles=getComputedStyle(container);
    map.addSource(id,{type:'geojson',data});
    const layout={'line-join':'round','line-cap':'round'};
    map.addLayer({id:id+'-outline',type:'line',source:id,layout,paint:{'line-color':styles.getPropertyValue('--map-point-rim').trim(),'line-width':7}});
    map.addLayer({id:id+'-line',type:'line',source:id,layout,paint:{'line-color':styles.getPropertyValue('--map-route').trim(),'line-width':3.5,'line-dasharray':[2,2]}});
  }
  function fitRoute(){
    const coords=(route?.located||[]).map(stop=>[stop.point.lng,stop.point.lat]);
    if(!coords.length){map.easeTo({center:CENTER,zoom:3.5});return;}
    const xs=coords.map(point=>point[0]),ys=coords.map(point=>point[1]);
    const pad=Math.min(55,Math.floor(container.clientWidth/5));
    if(Math.min(...xs)===Math.max(...xs)&&Math.min(...ys)===Math.max(...ys)){
      map.easeTo({center:coords[0],zoom:route.located[0].point.exact?11:6});
    }else map.fitBounds([[Math.min(...xs),Math.min(...ys)],[Math.max(...xs),Math.max(...ys)]],{padding:pad,maxZoom:14});
  }
  map.on('styledata',()=>{
    if(route&&!map.getSource('personal-travel-route'))drawRoute();
  });
  updateMarkers();
  return {
    setSelection(nextMode,nextRegion) { mode=nextMode;region=nextRegion;if(!route)updateMarkers(); },
    setRoute(next){
      const refit=Boolean(next||route);
      route=next;focusedStop=0;
      if(refit){drawRoute();fitRoute();}
      drawArrows();
      updateMarkers();
    },
    focusStop(number,moveMap){
      const stop=route?.located.find(row=>row.number===number);
      if(!stop)return;
      focusedStop=number;updateMarkers();
      if(moveMap)map.easeTo({center:[stop.point.lng,stop.point.lat]});
    },
    focusRegion(name) {
      const point=points.find(row=>row.province===name&&(mode==='all'||row.visited===(mode==='visited')));
      if(point)map.easeTo({center:[point.lng,point.lat],zoom:10});
    },
    zoom(direction) {
      if(direction==='reset')fitRoute();
      else map.easeTo({zoom:Math.min(MAX_ZOOM,Math.max(MIN_ZOOM,map.getZoom()+(direction==='in'?1:-1)))});
    },
    redraw() {
      const next=streetStyle();
      if(style!==next){style=next;map.setStyle(next);}
    },
    destroy,
  };
}

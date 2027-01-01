import {groupTravelStops, travelBadgeOffsets} from './travel-route.js?v=20270101.12';
import {createTravelArrows} from './travel-arrows.js?v=20270101.12';

const BASEMAP_ORIGIN = 'https://tiles.openfreemap.org';
const CENTER = [104.5, 35];
const MIN_ZOOM = 0;
const MAX_ZOOM = 18;
let renderer;

function loadRenderer() {
  if (!renderer) {
    const stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = './vendor/maplibre-gl.css?v=20270101.12';
    const script = document.createElement('script');
    script.src = './vendor/maplibre-gl.js?v=20270101.12';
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
    zoom:initialRegion ? 10 : 3.5,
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
  let slowTimer;
  loading.setAttribute('role','status');
  container.append(loading);
  const setBusy=busy => {
    clearTimeout(slowTimer);
    loading.hidden=!busy;
    if(busy){
      loading.textContent='正在加载街道底图…';
      slowTimer=setTimeout(()=>{loading.textContent='底图加载较慢，可切换至离线地图';},6500);
    }
    container.setAttribute('aria-busy',String(busy));
  };
  setBusy(true);
  map.on('movestart',() => setBusy(true));
  map.on('idle',() => setBusy(false));
  map.on('error',event=>{
    if(!event.tile)return;
    clearTimeout(slowTimer);
    loading.hidden=false;
    loading.textContent='部分街道未加载，可切换至离线地图';
    container.setAttribute('aria-busy','false');
  });

  function destroy() {
    clearTimeout(slowTimer);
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
        map.off('style.load',ready);
        map.off('error',failed);
        signal.removeEventListener('abort',abort);
        if(error)reject(error);else resolve();
      };
      const ready = () => finish();
      const failed = event => { if(!map.isStyleLoaded())finish(event.error || new Error('街道底图加载失败')); };
      const abort = () => finish(new Error('地图视图已切换'));
      const timer = setTimeout(() => finish(new Error('街道底图加载超时')),10000);
      // The itinerary is usable as soon as the style is ready. Tiles load independently.
      map.on('style.load',ready);
      map.on('error',failed);
      signal.addEventListener('abort',abort,{once:true});
    });
  } catch(error) {
    destroy();
    if(signal.aborted)return null;
    throw error;
  }

  const visiblePoints=()=>points.filter(point=>mode==='all'||point.visited===(mode==='visited'));
  let autoFit=!initialRegion;
  map.on('movestart',event=>{if(event.originalEvent)autoFit=false;});
  function spreadMarkers(){
    if(!route||markers.length<2)return;
    const coords=markers.map(marker=>map.project(marker.getLngLat()));
    const sizes=markers.map(marker=>marker.getElement().offsetWidth);
    const offsets=travelBadgeOffsets(coords.map(p=>[p.x,p.y]),sizes);
    markers.forEach((marker,i)=>marker.setOffset(offsets[i]));
  }
  map.on('zoomend',spreadMarkers);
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
        element.dataset.place=stop.name;
        element.classList.toggle('is-origin',stop.numbers.includes(1));
        element.addEventListener('click',event=>{
          event.stopPropagation();
          const next=(stop.numbers.indexOf(focusedStop)+1)%stop.numbers.length;
          onStop?.(stop.numbers[next]);
        });
        return new Marker({element,anchor:'center'}).setLngLat([stop.point.lng,stop.point.lat]).addTo(map);
      });
      spreadMarkers();
      return;
    }
    markers=visiblePoints().map(point => {
      const element=document.createElement('button');
      element.type='button';
      element.className='travel-street-marker is-'+(point.visited?'visited':'planned');
      element.classList.toggle('is-selected',Boolean(region)&&point.province===region);
      element.setAttribute('aria-label',point.name+(point.visited?'，已到访':'，计划中'));
      element.title=element.getAttribute('aria-label');
      element.addEventListener('click',event=>{
        event.stopPropagation();
        autoFit=false;map.easeTo({center:[point.lng,point.lat],zoom:Math.max(point.exact?10.5:5,map.getZoom())});
        onRegion(point.province);
      });
      return new Marker({element,anchor:'bottom'}).setLngLat([point.lng,point.lat]).addTo(map);
    });
  }
  function drawRoute(){
    if(!map.getStyle())return;
    const id='personal-travel-route';
    const data={type:'FeatureCollection',features:(route?.paths||[]).map((coordinates,i)=>({
      type:'Feature',properties:{road:!!route.lines?.[i]?.road},geometry:{type:'LineString',coordinates},
    }))};
    const source=map.getSource(id);
    if(source){source.setData(data);return;}
    const styles=getComputedStyle(container);
    map.addSource(id,{type:'geojson',data});
    const layout={'line-join':'round','line-cap':'round'};
    map.addLayer({id:id+'-outline',type:'line',source:id,layout,paint:{'line-color':styles.getPropertyValue('--map-point-rim').trim(),'line-width':7}});
    map.addLayer({id:id+'-line',type:'line',source:id,layout,paint:{'line-color':['case',['==',['get','road'],true],'#008969',styles.getPropertyValue('--map-route').trim()],'line-width':3.5}});
  }
  function fitRoute(duration=0){
    autoFit=true;
    const coords=route?route.located.map(stop=>stop.point):visiblePoints();
    if(!coords.length){map.easeTo({center:CENTER,zoom:3.5,duration});return;}
    const xs=coords.map(p=>p.lng),ys=coords.map(p=>p.lat);
    if(Math.min(...xs)===Math.max(...xs)&&Math.min(...ys)===Math.max(...ys)){
      map.easeTo({center:[xs[0],ys[0]],zoom:coords[0].exact?11:5,duration});
      return;
    }
    const side=Math.min(54,Math.floor(container.clientWidth/5));
    const top=Math.min(84,Math.floor(container.clientHeight/4));
    map.fitBounds([[Math.min(...xs),Math.min(...ys)],[Math.max(...xs),Math.max(...ys)]],
      {padding:{top,bottom:Math.min(top,56),left:side,right:side},maxZoom:14,duration});
  }
  map.on('resize',()=>{if(autoFit)fitRoute();});
  map.on('style.load',()=>{
    if(route&&!map.getSource('personal-travel-route'))drawRoute();
  });
  updateMarkers();
  return {
    setSelection(nextMode,nextRegion) {
      const refit=mode!==nextMode||Boolean(region&&!nextRegion);
      mode=nextMode;region=nextRegion;
      if(!route){updateMarkers();if(refit)fitRoute();}
    },
    setRoute(next){
      const refit=Boolean(next||route);
      route=next;focusedStop=0;
      if(refit)drawRoute();
      if(refit||!region)fitRoute();
      drawArrows();
      updateMarkers();
    },
    focusStop(number,moveMap){
      const stop=route?.located.find(row=>row.number===number);
      if(!stop)return;
      focusedStop=number;updateMarkers();
      if(moveMap){autoFit=false;map.easeTo({center:[stop.point.lng,stop.point.lat],zoom:Math.max(map.getZoom(),stop.point.exact?10:5)});}
    },
    focusRegion(name) {
      autoFit=false;const point=visiblePoints().find(row=>row.province===name);
      if(point)map.easeTo({center:[point.lng,point.lat],zoom:point.exact?10:5});
    },
    zoom(direction) {
      autoFit=false;
      if(direction==='reset')fitRoute(240);
      else map.easeTo({zoom:Math.min(MAX_ZOOM,Math.max(MIN_ZOOM,map.getZoom()+(direction==='in'?1:-1)))});
    },
    redraw() {
      const next=streetStyle();
      if(style!==next){style=next;setBusy(true);map.setStyle(next);}
    },
    destroy,
  };
}

export async function mountPointPicker(container,center,choose){
  const {Map,Marker,NavigationControl}=await loadRenderer();
  if(!container.isConnected)return;
  const start=center?[center.lng,center.lat]:CENTER;
  const map=new Map({container,style:streetStyle(),center:start,zoom:center?center.exact===false?6:12:3,dragRotate:false,
    localIdeographFontFamily:'"PingFang SC","Microsoft YaHei",sans-serif',attributionControl:{compact:true}});
  map.addControl(new NavigationControl({showCompass:false}),'top-right');
  map.getCanvas().style.cursor='crosshair';
  let marker;
  if(center&&center.exact===undefined)marker=new Marker({color:'#09755b'}).setLngLat(start).addTo(map);
  map.on('click',event=>{
    const p=event.lngLat.wrap();
    if(!marker)marker=new Marker({color:'#09755b'});
    marker.setLngLat(p).addTo(map);
    const names=map.queryRenderedFeatures(event.point).find(f=>f.properties?.name)?.properties;
    choose({lng:+p.lng.toFixed(6),lat:+p.lat.toFixed(6),name:names?.['name:zh']||names?.name||''});
  });
  map.on('error',()=>{
    if(!map.isStyleLoaded()&&container.previousElementSibling)container.previousElementSibling.textContent='街道地图加载失败，可以直接填写经纬度。';
  });
  return ()=>map.remove();
}

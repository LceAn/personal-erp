// One user-selected leg per request. The destination service and profiles are fixed.
const modes={drive:'car',bike:'bike',walk:'foot'};
const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=85.05113;
const fail=(message,code=422)=>{throw Object.assign(Error(message),{httpStatus:code});};
export function directionsService(fetcher=fetch){
  let next=0;
  return async({from,to,mode}={})=>{
    if(!valid(from)||!valid(to)||typeof mode!=='string'||!Object.hasOwn(modes,mode)||from.join()===to.join())fail('路线需要两个不同的有效坐标和支持的交通方式。');
    if(Date.now()<next)fail('规划请求过于频繁，稍后再试。',429);
    next=Date.now()+1100;
    const profile=modes[mode];
    const path=[from,to].map(point=>point.map(n=>n.toFixed(6)).join(',')).join(';');
    const url=`https://routing.openstreetmap.de/routed-${profile}/route/v1/${profile}/${path}?overview=simplified&geometries=geojson&steps=false&radiuses=500;500`;
    const response=await fetcher(url,{headers:{'User-Agent':'JiadiceTravel/2.4 (+https://github.com/LceAn/personal-erp)'},signal:AbortSignal.timeout(14000),redirect:'error'});
    if(response.status===400)fail('没有可用道路，请核对站点是否靠近道路或更换出行方式。');
    if(!response.ok||Number(response.headers.get('content-length'))>2000000)fail('道路服务暂不可用，请稍后重试。',502);
    const raw=await response.text();
    if(raw.length>2000000)fail('路线较长，请增加中间站。');
    const data=JSON.parse(raw),r=data.routes?.[0],geometry=r?.geometry?.coordinates;
    if(data.code!=='Ok'||!Array.isArray(geometry)||geometry.length<2||geometry.length>25000||!geometry.every(valid)||
      ![r.distance,r.duration].every(n=>Number.isFinite(n)&&n>0))fail('没有匹配到可用道路，仍按站点示意显示。');
    return {geometry,distance:r.distance,duration:r.duration};
  };
}
export const routeLeg=directionsService();

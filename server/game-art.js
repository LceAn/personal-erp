// Only game IDs leave the server. Neither browser cookies nor platform credentials
// are sent to a CDN. Bound both the number of downloads and resident image bytes.
const pending=new Map(),cache=new Map(),waiting=[];
let active=0,bytes=0;
const MAX_IMAGE=600*1024,MAX_CACHE=24*1024*1024;
const cdn='https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/';
const headers={redirect:'error'};
async function jpeg(url,fetchImpl){
  const res=await fetchImpl(url,{...headers,signal:AbortSignal.timeout(5500)});
  if(!res.ok||!/^image\/jpeg\b/i.test(res.headers.get('content-type'))||Number(res.headers.get('content-length'))>MAX_IMAGE){
    await res.body?.cancel();return null;
  }
  let size=0;const chunks=[];
  for await(const chunk of res.body){
    if((size+=chunk.length)>MAX_IMAGE)return null;
    chunks.push(chunk);
  }
  const body=Buffer.concat(chunks);
  return body[0]===255&&body[1]===216&&body[2]===255?body:null;
}
async function resolveArt(appid,fetchImpl){
  const base=cdn+appid+'/';
  const image=await jpeg(base+'header.jpg',fetchImpl).catch(()=>null);
  if(image)return image;
  // Some new entries include a file hash. Use only the hash on the fixed CDN.
  const details=await fetchImpl('https://store.steampowered.com/api/appdetails?appids='+appid+'&filters=basic&l=schinese',
    {...headers,signal:AbortSignal.timeout(5500)});
  if(!details.ok)return null;
  const info=(await details.json())?.[appid]?.data;
  const hash=String(info?.header_image||'').match(/\/([a-f0-9]{32,64})\/header\.jpg(?:\?|$)/i)?.[1];
  return jpeg(base+(hash?hash+'/header.jpg':'capsule_231x87.jpg'),fetchImpl);
}
export function gameArt(appid,fetchImpl=fetch){
  if(!/^[1-9]\d{0,9}$/.test(appid))return Promise.resolve(null);
  const hit=cache.get(appid);
  if(hit?.expires>Date.now())return Promise.resolve(hit.body);
  if(pending.has(appid))return pending.get(appid);
  if(waiting.length>=48)return Promise.resolve(null);
  const task=(async()=>{
    if(active>=5)await new Promise(resolve=>waiting.push(resolve));
    else active++;
    try{
      const body=await resolveArt(appid,fetchImpl).catch(()=>null);
      bytes+=(body?.length||0)-(cache.get(appid)?.body?.length||0);
      cache.delete(appid);
      cache.set(appid,{body,expires:Date.now()+(body?86400000:300000)});
      while(bytes>MAX_CACHE||cache.size>750){
        const oldest=cache.keys().next().value;
        bytes-=cache.get(oldest).body?.length||0;
        cache.delete(oldest);
      }
      return body;
    }finally{
      pending.delete(appid);
      if(waiting.length)waiting.shift()();else active--;
    }
  })();
  pending.set(appid,task);
  return task;
}

// 足迹大屏的几何部分：解码离线地图、三角剖分、点在面内判断。纯计算，不碰页面。
const RAD=Math.PI/180;
export const DATA='./data/atlas/';

export function decode(feature,q){
  return feature.p.map(poly=>poly.map(flat=>{const ring=[];let x=0,y=0;for(let i=0;i<flat.length;i+=2){x+=flat[i];y+=flat[i+1];ring.push([x/q,y/q]);}return ring;}));
}
const ringArea=ring=>{let sum=0;for(let i=0,j=ring.length-1;i<ring.length;j=i++)sum+=ring[j][0]*ring[i][1]-ring[i][0]*ring[j][1];return sum/2;};
export function region(row,polys){
  let west=180,south=90,east=-180,north=-90,size=0;
  for(const poly of polys){size+=Math.abs(ringArea(poly[0]));for(const [x,y] of poly[0]){west=Math.min(west,x);east=Math.max(east,x);south=Math.min(south,y);north=Math.max(north,y);}}
  return {...row,polys,size,box:[west,south,east,north]};
}
export const features=file=>file.f.map(row=>region({id:row.id,name:row.n,alt:row.e||'',area:row.a||'',center:row.c},decode(row,file.q)));

export function contains(polys,x,y){
  let hit=false;
  for(const poly of polys)for(const ring of poly)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j];
    if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])hit=!hit;
  }
  return hit;
}
export const find=(regions,x,y)=>regions.find(item=>x>=item.box[0]&&x<=item.box[2]&&y>=item.box[1]&&y<=item.box[3]&&contains(item.polys,x,y));

/* 耳切法。洞先用一条桥接到外圈，再逐个切掉不含其他点的耳朵。 */
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const inTriangle=(p,a,b,c)=>cross(a,b,p)>=0&&cross(b,c,p)>=0&&cross(c,a,p)>=0;
// 桥接后同一个点会在外圈里出现两次，要挑夹角朝着洞的那一个。
const faces=(ring,i,p)=>{const a=ring[(i-1+ring.length)%ring.length],b=ring[i],c=ring[(i+1)%ring.length],l=cross(a,b,p)>=0,r=cross(b,c,p)>=0;return cross(a,b,c)>0?l&&r:l||r;};
function bridge(outer,hole){
  const start=hole.reduce((best,p,i)=>p[0]>hole[best][0]?i:best,0),h=hole[start];
  let at=-1,x=Infinity;
  for(let i=0;i<outer.length;i++){
    const a=outer[i],b=outer[(i+1)%outer.length];
    if((a[1]>h[1])===(b[1]>h[1]))continue;
    const cut=a[0]+(h[1]-a[1])/(b[1]-a[1])*(b[0]-a[0]);
    if(cut>=h[0]&&cut<x){x=cut;at=a[0]>b[0]?i:(i+1)%outer.length;}
  }
  if(at<0)return outer;
  // 交点与候选点之间若还有凹点挡着，换成夹角最小的那个。
  const m=[x,h[1]],q=outer[at];let best=at,slope=Infinity;
  for(let i=0;i<outer.length;i++){
    const p=outer[i];if(p===q||p[0]<h[0])continue;
    const [a,b,c]=cross(h,m,q)>0?[h,m,q]:[h,q,m];
    if(!inTriangle(p,a,b,c))continue;
    const s=Math.abs(p[1]-h[1])/Math.max(1e-9,p[0]-h[0]);
    if(s<slope&&faces(outer,i,h)){slope=s;best=i;}
  }
  if(!faces(outer,best,h)){const twin=outer.findIndex((p,i)=>p[0]===outer[best][0]&&p[1]===outer[best][1]&&faces(outer,i,h));if(twin>=0)best=twin;}
  return [...outer.slice(0,best+1),...hole.slice(start),...hole.slice(0,start+1),...outer.slice(best)];
}
export function triangulate(poly){
  let ring=ringArea(poly[0])<0?[...poly[0]].reverse():[...poly[0]];
  const holes=poly.slice(1).map(hole=>ringArea(hole)>0?[...hole].reverse():hole).sort((a,b)=>Math.max(...b.map(p=>p[0]))-Math.max(...a.map(p=>p[0])));
  for(const hole of holes)ring=bridge(ring,hole);
  const n=ring.length,next=Array.from({length:n},(_,i)=>(i+1)%n),prev=Array.from({length:n},(_,i)=>(i-1+n)%n),out=[];
  let left=n,i=0,misses=0;
  const reflex=new Uint8Array(n),mark=k=>{reflex[k]=cross(ring[prev[k]],ring[k],ring[next[k]])<=0?1:0;};
  for(let k=0;k<n;k++)mark(k);
  while(left>3){
    const a=prev[i],b=i,c=next[i],A=ring[a],B=ring[b],C=ring[c];
    let ear=cross(A,B,C)>0;
    if(ear){
      const minX=Math.min(A[0],B[0],C[0]),maxX=Math.max(A[0],B[0],C[0]),minY=Math.min(A[1],B[1],C[1]),maxY=Math.max(A[1],B[1],C[1]);
      for(let k=next[c];k!==a;k=next[k]){
        if(!reflex[k])continue;
        const p=ring[k];
        if(p[0]<minX||p[0]>maxX||p[1]<minY||p[1]>maxY||p===A||p===B||p===C||(p[0]===A[0]&&p[1]===A[1])||(p[0]===B[0]&&p[1]===B[1])||(p[0]===C[0]&&p[1]===C[1]))continue;
        if(inTriangle(p,A,B,C)){ear=false;break;}
      }
    }
    // 退化的共线点直接丢掉。
    const flat=!ear&&Math.abs(cross(A,B,C))<1e-12;
    if(ear||flat){if(ear)out.push(A,B,C);next[a]=c;prev[c]=a;left--;misses=0;mark(a);mark(c);i=next[c];}
    else if(misses++<left)i=next[i];
    else{
      // 精简后的边界偶尔会自相交，没有正常的耳朵可切：去掉影响最小的那个角再继续。
      let least=Infinity,at=i;
      for(let k=i,n=0;n<left;k=next[k],n++){const size=Math.abs(cross(ring[prev[k]],ring[k],ring[next[k]]));if(size<least){least=size;at=k;}}
      const a2=prev[at],c2=next[at];if(cross(ring[a2],ring[at],ring[c2])>0)out.push(ring[a2],ring[at],ring[c2]);
      next[a2]=c2;prev[c2]=a2;left--;misses=0;mark(a2);mark(c2);i=c2;
    }
  }
  if(left===3)out.push(ring[prev[i]],ring[i],ring[next[i]]);
  return out;
}
/* 大三角形会切进球面：按边二分，同一条边总在同一点断开，所以不会裂缝。 */
export function subdivide(points,limit){
  const out=[],stack=[];
  for(let i=0;i<points.length;i+=3)stack.push([points[i],points[i+1],points[i+2]]);
  const span=(a,b)=>{const k=Math.cos((a[1]+b[1])/2*RAD);return Math.max(Math.abs(a[0]-b[0])*Math.max(.25,k),Math.abs(a[1]-b[1]));},mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
  while(stack.length){
    const [a,b,c]=stack.pop(),x=span(a,b),y=span(b,c),z=span(c,a),m=Math.max(x,y,z);
    if(m<=limit){out.push(a,b,c);continue;}
    if(m===x){const p=mid(a,b);stack.push([a,p,c],[p,b,c]);}
    else if(m===y){const p=mid(b,c);stack.push([a,b,p],[a,p,c]);}
    else{const p=mid(c,a);stack.push([a,b,p],[p,b,c]);}
  }
  return out;
}

/* 一层地图：顶面、侧墙和描边合在几个缓冲里，用区域编号查询各自的抬升与颜色。 */
export function buildLayer(regions,{limit=3}={}){
  const top=[],wall=[],line=[],edges=new Map(),key=(a,b)=>a[0]<b[0]||(a[0]===b[0]&&a[1]<b[1])?`${a}|${b}`:`${b}|${a}`;
  regions.forEach((item,id)=>{for(const poly of item.polys)for(const ring of poly)for(let i=0;i<ring.length;i++){const k=key(ring[i],ring[(i+1)%ring.length]);if(edges.has(k))edges.get(k).push(id);else edges.set(k,[id]);}});
  regions.forEach((item,id)=>{
    for(const poly of item.polys){
      for(const p of subdivide(triangulate(poly),limit))top.push(p[0],p[1],id);
      for(const ring of poly)for(let i=0;i<ring.length;i++){
        const a=ring[i],b=ring[(i+1)%ring.length],owners=edges.get(key(a,b)),outer=owners.length===1?1:0,steps=Math.max(1,Math.ceil(Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]))/limit));
        // 同一区域内部的拼接缝（例如世界图上的各省）不画线也不立墙。
        if(owners.length>1&&owners[0]===owners[1])continue;
        // 数据在 180° 经线处切开，那条直边不是真的边界。
        const seam=Math.abs(a[0])>179.9&&Math.abs(b[0])>179.9||a[1]<-89&&b[1]<-89;
        for(let s=0;s<steps;s++){
          const p=[a[0]+(b[0]-a[0])*s/steps,a[1]+(b[1]-a[1])*s/steps],q=[a[0]+(b[0]-a[0])*(s+1)/steps,a[1]+(b[1]-a[1])*(s+1)/steps];
          if(!seam)line.push([p,q,id,outer]);
          wall.push(p[0],p[1],id,0, q[0],q[1],id,0, p[0],p[1],id,1, q[0],q[1],id,0, q[0],q[1],id,1, p[0],p[1],id,1);
        }
      }
    }
  });
  return {regions,top:new Float32Array(top),wall:new Float32Array(wall),line};
}
export const direction=(lng,lat,r=1)=>{const a=lng*RAD,b=lat*RAD,c=Math.cos(b);return [c*Math.sin(a)*r,Math.sin(b)*r,c*Math.cos(a)*r];};
// 不同出行方式的弧线高度：飞机高高越过，火车、汽车和船贴着地面走。
export const ARC_RISE={flight:.26,rail:.035,bus:.035,car:.035,ship:.03};
export function arcPoint(from,to,t,rise=.16){
  const a=direction(...from),b=direction(...to),angle=Math.acos(Math.min(1,Math.max(-1,a[0]*b[0]+a[1]*b[1]+a[2]*b[2])));
  if(angle<1e-6)return a;
  const p=Math.sin((1-t)*angle)/Math.sin(angle),q=Math.sin(t*angle)/Math.sin(angle),h=1+Math.sin(t*Math.PI)*Math.min(.22,angle*rise);
  return [0,1,2].map(k=>(a[k]*p+b[k]*q)*h);
}
export function greatCircle(from,to,steps=48,rise=.16){
  if(Math.abs(from[0]-to[0])<1e-5&&Math.abs(from[1]-to[1])<1e-5)return [];
  return Array.from({length:steps+1},(_,i)=>arcPoint(from,to,i/steps,rise));
}

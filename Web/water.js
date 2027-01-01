import {t} from './ui-copy.js?v=20270101.12';
import {calm,tick} from './motion.js?v=20270101.12';

// 水面：横轴是日子，水位就是那天的数额。手指划过会推起波纹，水位本身始终等于真实数据，
// 波纹只有几个像素，停手后几秒内平静下来，也不再占用电量。
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=t=>1-Math.pow(1-t,3);

// 单调插值：两天之间平滑过渡，但不会冲出比真实值更高或更低的假峰。
export function monotone(values){
  const n=values.length;if(n<2)return ()=>values[0]??0;
  const d=[],m=new Array(n);
  for(let i=0;i<n-1;i++)d.push(values[i+1]-values[i]);
  m[0]=d[0];m[n-1]=d[n-2];
  for(let i=1;i<n-1;i++)m[i]=d[i-1]*d[i]<=0?0:2*d[i-1]*d[i]/(d[i-1]+d[i]);
  for(let i=0;i<n-1;i++){if(d[i]===0){m[i]=m[i+1]=0;continue;}const a=m[i]/d[i],b=m[i+1]/d[i],s=a*a+b*b;if(s>9){const k=3/Math.sqrt(s);m[i]=k*a*d[i];m[i+1]=k*b*d[i];}}
  return x=>{const i=clamp(Math.floor(x),0,n-2),t=clamp(x-i,0,1),t2=t*t,t3=t2*t;return (2*t3-3*t2+1)*values[i]+(t3-2*t2+t)*m[i]+(-2*t3+3*t2)*values[i+1]+(t3-t2)*m[i+1];};
}

// 颜色跟着当前配色走。
const rgbOf=name=>{const value=getComputedStyle(document.documentElement).getPropertyValue(name).trim(),n=/^#[0-9a-f]{6}$/i.test(value)?parseInt(value.slice(1),16):0x808080;return [n>>16&255,n>>8&255,n&255].join(',');};
export function mountWater(host,{points,format,describe,onPick}){
  host.__water?.destroy();
  const canvas=document.createElement('canvas'),ctx=canvas.getContext?.('2d');
  if(!ctx)return null;
  host.replaceChildren(canvas);
  host.tabIndex=0;host.setAttribute('role','slider');host.setAttribute('aria-valuemin','0');host.setAttribute('aria-valuemax',String(points.length-1));
  const last=points.length-1,values=points.map(p=>p.value),max=Math.max(...values),min=Math.min(...values),curve=monotone(values);
  const top=points.findIndex(p=>p.value===max),low=points.findIndex(p=>p.value===min);
  let w=0,h=0,dpr=1,n=0,disp,vel,frame=0,started=0,wake=0,pick=last,buoy=last,holding=false,visible=true,release=0;
  const pad=22,axis=34;
  const levelY=v=>{const hi=h*.2,lo=h-axis-h*.2;return max===min?(hi+lo)/2:lo-(v-min)/(max-min)*(lo-hi);};
  const xOf=i=>pad+(last?i/last:.5)*(w-pad*2);
  function resize(){
    const box=host.getBoundingClientRect();if(!box.width)return;
    w=box.width;h=box.height;dpr=Math.min(2,window.devicePixelRatio||1);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    n=clamp(Math.round(w/6),50,240);disp=new Float32Array(n+1);vel=new Float32Array(n+1);
    request();
  }
  const request=()=>{if(!frame&&visible&&w)frame=window.requestAnimationFrame(draw);};
  function splash(x,power){const c=clamp(Math.round(x/w*n),0,n);for(let i=-4;i<=4;i++)if(disp[c+i]!==undefined)vel[c+i]+=power*(1-Math.abs(i)/5);wake=performance.now();request();}
  function draw(now){
    frame=0;if(!started)started=now;
    const still=calm(),age=now-started,rise=still?1:ease(clamp(age/1150,0,1)),rest=Math.max(wake,started+1150);
    // 环境起伏：操作后 7 秒内逐渐归零。
    const swell=still?0:1.7*clamp(1-(now-rest)/7000,0,1);
    let energy=0;
    if(!still)for(let pass=0;pass<2;pass++){
      for(let i=0;i<=n;i++){const l=disp[i-1]??disp[i],r=disp[i+1]??disp[i];vel[i]+=(l+r-2*disp[i])*.24-disp[i]*.018;vel[i]*=.972;}
      for(let i=0;i<=n;i++){disp[i]=clamp(disp[i]+vel[i],-13,13);energy=Math.max(energy,Math.abs(disp[i]),Math.abs(vel[i]));}
    }
    if(Math.abs(buoy-pick)>.002)buoy+=still?pick-buoy:(pick-buoy)*.2;else buoy=pick;
    const surface=i=>{const x=i/n*w,t=last?clamp((x-pad)/(w-pad*2),0,1)*last:0,base=levelY(curve(t));return h-axis+(base-h+axis)*rise+disp[i]+Math.sin(x*.021+now*.0021)*swell+Math.sin(x*.043-now*.0014)*swell*.5;};
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
    const body=(offset,scale)=>{ctx.beginPath();ctx.moveTo(0,h);for(let i=0;i<=n;i++)ctx.lineTo(i/n*w,surface(i)+offset+Math.sin(i*.16+now*.0017+scale)*swell*scale);ctx.lineTo(w,h);ctx.closePath();};
    const tint=rgbOf('--primary'),pen=rgbOf('--text');
    let g=ctx.createLinearGradient(0,h*.15,0,h);g.addColorStop(0,`rgba(${tint},.12)`);g.addColorStop(1,`rgba(${tint},0)`);
    body(-9,1.8);ctx.fillStyle=g;ctx.fill();
    g=ctx.createLinearGradient(0,h*.18,0,h);g.addColorStop(0,`rgba(${tint},.3)`);g.addColorStop(.5,`rgba(${tint},.12)`);g.addColorStop(1,`rgba(${tint},.02)`);
    body(0,0);ctx.fillStyle=g;ctx.fill();
    // 水面那道反光
    ctx.beginPath();for(let i=0;i<=n;i++)ctx.lineTo(i/n*w,surface(i));ctx.lineWidth=2;ctx.strokeStyle=`rgb(${tint})`;ctx.stroke();
    // 底部刻度：一天一格，选中的那格拉长
    const steps=Math.min(last,points.length>100?Math.round(last/3):last)||1;
    for(let i=0;i<=steps;i++){const p=i/steps*last,x=xOf(p),near=Math.max(0,1-Math.abs(p-buoy)/2.6),mark=points[Math.round(p)].mark;ctx.fillStyle=`rgba(${pen},${.2+near*.7})`;const tall=(mark?9:5)+near*8;ctx.fillRect(x-.7,h-axis+13-tall/2,1.4,tall);}
    ctx.font='500 12px -apple-system,"PingFang SC",sans-serif';ctx.fillStyle=`rgba(${pen},.64)`;ctx.textBaseline='alphabetic';
    ctx.textAlign='left';ctx.fillText(t(points[0].label),pad-2,h-5);ctx.textAlign='right';ctx.fillText(t(points[last].label),w-pad+2,h-5);
    if(points.length>12){ctx.textAlign='center';ctx.fillText(t(points[Math.round(last/2)].label),xOf(Math.round(last/2)),h-5);}
    if(rise>.98&&max!==min&&!holding)for(const [i,text,dy] of [[top,t('最高')+' '+format(max),-13],[low,t('最低')+' '+format(min),20]]){const x=xOf(i),tw=ctx.measureText(text).width/2;ctx.textAlign='center';ctx.fillStyle=`rgba(${pen},.72)`;ctx.fillText(text,clamp(x,tw+pad-4,w-tw-pad+4),levelY(points[i].value)+dy);}
    // 浮标
    const bx=xOf(buoy),bi=clamp(bx/w*n,0,n),by=surface(Math.round(bi)),slope=(surface(Math.min(n,Math.round(bi)+2))-surface(Math.max(0,Math.round(bi)-2)))/(4/n*w);
    ctx.strokeStyle=`rgba(${pen},.3)`;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(bx,h-axis+4);ctx.stroke();
    ctx.save();ctx.translate(bx,by);ctx.rotate(slope*.7);const r=holding?9:7;ctx.beginPath();ctx.arc(0,-1,r+5,0,7);ctx.fillStyle=`rgba(${tint},.16)`;ctx.fill();ctx.beginPath();ctx.arc(0,-1,r,0,7);ctx.fillStyle='#fff';ctx.fill();ctx.beginPath();ctx.arc(0,-1,r-3.4,0,7);ctx.fillStyle=`rgb(${tint})`;ctx.fill();ctx.restore();
    if(rise<1||energy>.02||swell>.02||buoy!==pick)request();
  }
  function choose(i,{silent=false}={}){
    i=clamp(i,0,last);const changed=i!==pick;pick=i;
    host.setAttribute('aria-valuenow',String(i));host.setAttribute('aria-valuetext',describe(points[i]));
    if(changed&&!silent){tick(4);onPick?.(points[i],i,i===last);}
    request();
  }
  let px=0;
  const at=event=>{const box=host.getBoundingClientRect(),x=event.clientX-box.left;return {x,i:Math.round(clamp((x-pad)/(w-pad*2),0,1)*last)};};
  const down=event=>{holding=true;clearTimeout(release);host.setPointerCapture?.(event.pointerId);const {x,i}=at(event);px=x;splash(x,-3.4);choose(i);};
  const move=event=>{if(!holding&&event.pointerType!=='mouse')return;const {x,i}=at(event);const v=clamp((x-px)*.16,-2.2,2.2);if(Math.abs(v)>.12)splash(x,holding?-Math.abs(v):-Math.abs(v)*.5);px=x;clearTimeout(release);choose(i);};
  const up=()=>{holding=false;clearTimeout(release);release=setTimeout(()=>choose(last),1600);request();};
  const key=event=>{const step={ArrowLeft:-1,ArrowRight:1,PageDown:-7,PageUp:7}[event.key];if(step===undefined&&!['Home','End'].includes(event.key))return;event.preventDefault();const next=event.key==='Home'?0:event.key==='End'?last:pick+step;splash(xOf(clamp(next,0,last)),-2);choose(next);};
  host.addEventListener('pointerdown',down);host.addEventListener('pointermove',move);host.addEventListener('pointerup',up);host.addEventListener('pointercancel',up);host.addEventListener('pointerleave',up);host.addEventListener('keydown',key);
  const sizes=globalThis.ResizeObserver?new ResizeObserver(resize):null;sizes?.observe(host);
  const seen=globalThis.IntersectionObserver?new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;request();}):null;seen?.observe(host);
  choose(last,{silent:true});resize();
  host.__water={destroy(){window.cancelAnimationFrame(frame);clearTimeout(release);sizes?.disconnect();seen?.disconnect();for(const [t,f] of [['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',up],['pointerleave',up],['keydown',key]])host.removeEventListener(t,f);host.__water=null;}};
  return host.__water;
}

import {calm} from './motion.js?v=20270101.12';

// 钱的河流：左边是钱从哪来，右边是流去了哪。河道宽度严格按金额成比例。
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const round=v=>Math.round(v*100)/100;
// 颜色跟着分类走，不跟着名次走：同一个分类每个月都是同一种颜色。
const SLOTS={居住:1,房租:1,房贷:1,餐饮:2,交通:5,出行:5,购物:4,数码:4,医疗:3,健康:3,娱乐:6,固定支出:1,固定资产:4};
export const categorySlot=label=>SLOTS[label]||[...String(label)].reduce((n,c)=>(n*31+c.codePointAt(0))>>>0,5)%6+1;

// 左右两边总额必须相等：花超了，左边补一条「动用存款」；有结余，右边多一条「留下来」。
export function riverModel({income=[],categories=[],limit=5}){
  const sources=income.filter(row=>row.value>0).map(row=>({label:row.label,value:round(row.value),kind:'income'})).sort((a,b)=>b.value-a.value);
  const spent=categories.filter(row=>row.value>0).sort((a,b)=>b.value-a.value),back=round(categories.filter(row=>row.value<0).reduce((s,row)=>s-row.value,0));
  const sinks=spent.slice(0,limit).map(row=>({label:row.label,value:round(row.value),kind:'spend',slot:categorySlot(row.label)}));
  const rest=spent.slice(limit);if(rest.length)sinks.push({label:`其余 ${rest.length} 类`,value:round(rest.reduce((s,row)=>s+row.value,0)),kind:'rest',names:rest.map(row=>row.label)});
  if(back>0)sources.push({label:'退款',value:back,kind:'refund'});
  if(sources.length>4){const tail=sources.splice(3);sources.push({grouped:true,label:`其余 ${tail.length} 项`,value:round(tail.reduce((s,row)=>s+row.value,0)),kind:'income'});}
  const inflow=round(sources.reduce((s,row)=>s+row.value,0)),outflow=round(sinks.reduce((s,row)=>s+row.value,0)),net=round(inflow-outflow);
  if(net<0)sources.push({label:'动用存款',value:-net,kind:'draw'});
  if(net>0)sinks.unshift({label:'留下来',value:net,kind:'keep'});
  return {sources,sinks,total:Math.max(inflow,outflow),net,outflow,inflow};
}

export function riverLayout(model,{width,minSlot=40,maxHeight=320}){
  const narrow=width<560,left=narrow?76:132,right=narrow?112:172,gap=narrow?8:12;
  const x0=left,x1=width-right,trunk=x0+(x1-x0)*.4,band=narrow?16:26;
  const count=Math.max(model.sources.length,model.sinks.length,1);
  const flow=Math.max(60,Math.min(maxHeight-gap*(model.sinks.length-1),narrow?190:210)),k=model.total?flow/model.total:0;
  const place=(rows)=>{const slots=rows.map(row=>Math.max(row.value*k,minSlot));let y=0;const out=rows.map((row,i)=>{const thick=Math.max(1.5,row.value*k),top=y+(slots[i]-thick)/2;const item={...row,thick,top,mid:top+thick/2};y+=slots[i]+(i<rows.length-1?gap:0);return item;});return {out,height:y};};
  const a=place(model.sources),b=place(model.sinks),height=Math.max(a.height,b.height,flow);
  a.out.forEach(row=>{row.top+=(height-a.height)/2;row.mid+=(height-a.height)/2;});b.out.forEach(row=>{row.top+=(height-b.height)/2;row.mid+=(height-b.height)/2;});
  const trunkTop=(height-flow)/2;let ya=trunkTop,yb=trunkTop;
  a.out.forEach(row=>{row.join=ya;ya+=row.value*k;});b.out.forEach(row=>{row.join=yb;yb+=row.value*k;});
  return {width,height,x0,x1,trunk,band,trunkTop,flow,k,left,right,narrow,sources:a.out,sinks:b.out};
}
const ribbon=(xa,ya,ta,xb,yb,tb)=>{const c=(xb-xa)*.52;return `M${xa.toFixed(1)} ${ya.toFixed(1)}C${(xa+c).toFixed(1)} ${ya.toFixed(1)} ${(xb-c).toFixed(1)} ${yb.toFixed(1)} ${xb.toFixed(1)} ${yb.toFixed(1)}V${(yb+tb).toFixed(1)}C${(xb-c).toFixed(1)} ${(yb+tb).toFixed(1)} ${(xa+c).toFixed(1)} ${(ya+ta).toFixed(1)} ${xa.toFixed(1)} ${(ya+ta).toFixed(1)}Z`;};
const thread=(xa,ya,xb,yb)=>{const c=(xb-xa)*.52;return `M${xa.toFixed(1)} ${ya.toFixed(1)}C${(xa+c).toFixed(1)} ${ya.toFixed(1)} ${(xb-c).toFixed(1)} ${yb.toFixed(1)} ${xb.toFixed(1)} ${yb.toFixed(1)}`;};

// uid 区分同一页面里的多条河：渐变按 id 引用，重名会串色。
export function riverHTML(model,layout,{format,uid='rv'}){
  const L=layout,bodies=[],threads=[];
  // 河面受光：上沿亮、下沿暗，宽河才看得出来。
  const defs=['<linearGradient id="'+uid+'-sheen" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".34"/><stop offset=".45" stop-color="#ffffff" stop-opacity=".05"/><stop offset="1" stop-color="#000000" stop-opacity=".26"/></linearGradient>'];
  const add=(row,i,side)=>{
    const thickJoin=Math.max(1.5,row.value*L.k),[xa,ya,ta,xb,yb,tb]=side==='in'?[L.x0,row.top,row.thick,L.trunk,row.join,thickJoin]:[L.trunk+L.band,row.join,thickJoin,L.x1,row.top,row.thick];
    const tone=row.kind==='spend'?`var(--river-${row.slot})`:row.kind==='rest'?'var(--river-rest)':row.kind==='draw'?'var(--river-draw)':row.kind==='keep'?'var(--keep)':'var(--river-water)';
    const id=`${uid}-${side}-${i}`;
    defs.push(`<linearGradient id="${id}" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="${side==='in'?tone:'var(--river-water)'}"/><stop offset="${side==='in'?1:.62}" stop-color="${side==='in'?'var(--river-water)':tone}"/></linearGradient>`);
    bodies.push(`<path class="river-body" data-river="${side}-${i}" d="${ribbon(xa,ya,ta,xb,yb,tb)}" fill="url(#${id})"/>`);
    if(row.thick>22)bodies.push(`<path class="river-sheen" data-river="${side}-${i}" d="${ribbon(xa,ya,ta,xb,yb,tb)}" fill="url(#${uid}-sheen)"/>`);
    const lanes=Math.max(1,Math.min(14,Math.round(row.thick/9)));
    for(let j=0;j<lanes;j++){const f=(j+.5)/lanes;threads.push(`<path class="river-thread" data-river="${side}-${i}" style="--d:${(-(j*2.3+i*1.1)%9).toFixed(1)}s;--s:${(6.4+(j*7)%5*.9).toFixed(1)}s" d="${thread(xa,ya+ta*f,xb,yb+tb*f)}"/>`);}
  };
  L.sources.forEach((row,i)=>add(row,i,'in'));L.sinks.forEach((row,i)=>add(row,i,'out'));
  const label=(row,i,side)=>`<button type="button" class="river-label is-${side}" data-river="${side}-${i}" data-kind="${row.kind}"${row.slot?` data-river-slot="${row.slot}"`:''} style="top:${row.mid.toFixed(1)}px;${side==='in'?`width:${L.left-10}px`:`left:${L.x1+9}px;width:${L.right-9}px`};--i:${i}" aria-pressed="false"><span>${esc(row.label)}</span><strong>${esc(format(row.value))}</strong></button>`;
  return `<div class="river-stage" style="height:${L.height.toFixed(0)}px"><svg width="${L.width}" height="${L.height.toFixed(0)}" viewBox="0 0 ${L.width} ${L.height.toFixed(0)}" aria-hidden="true"><defs>${defs.join('')}</defs>${bodies.join('')}<rect class="river-trunk" x="${(L.trunk-1).toFixed(1)}" y="${L.trunkTop.toFixed(1)}" width="${L.band+2}" height="${L.flow.toFixed(1)}"/>${threads.join('')}</svg>${L.sources.map((row,i)=>label(row,i,'in')).join('')}${L.sinks.map((row,i)=>label(row,i,'out')).join('')}</div>`;
}

export function mountRiver(host,{model,format,explain,onSelect}){
  host.__river?.();
  let width=0,selected='';
  const draw=()=>{
    const next=Math.round(host.clientWidth);if(!next||next===width)return;
    const first=!width;width=next;
    host.innerHTML=riverHTML(model,riverLayout(model,{width}),{format,uid:host.id||'rv'});
    if(first&&!calm()){host.classList.add('is-arriving');setTimeout(()=>host.classList.remove('is-arriving'),1700);}
    paint();
  };
  const rowOf=key=>{const [side,i]=key.split('-');return (side==='in'?riverLayout(model,{width}).sources:riverLayout(model,{width}).sinks)[Number(i)];};
  const paint=()=>{host.toggleAttribute('data-picked',Boolean(selected));for(const el of host.querySelectorAll('[data-river]')){const on=el.dataset.river===selected;el.toggleAttribute('data-on',on);if(el.tagName==='BUTTON')el.setAttribute('aria-pressed',String(on));}};
  const click=event=>{const hit=event.target.closest('[data-river]');selected=!hit||hit.dataset.river===selected?'':hit.dataset.river;paint();onSelect?.(selected?rowOf(selected):null,selected?explain(rowOf(selected)):'');};
  host.addEventListener('click',click);
  const sizes=globalThis.ResizeObserver?new ResizeObserver(draw):null;sizes?.observe(host);draw();
  const seen=globalThis.IntersectionObserver?new IntersectionObserver(entries=>host.toggleAttribute('data-paused',!entries[0].isIntersecting)):null;seen?.observe(host);
  host.__river=()=>{host.removeEventListener('click',click);sizes?.disconnect();seen?.disconnect();host.__river=null;};
}

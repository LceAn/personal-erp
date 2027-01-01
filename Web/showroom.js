// 物品陈列台：每件东西站在自己的台子上，台子高低是它的价值；想买的站在透明台上。
import { createRelief, hex } from './relief.js?v=20270101.12';
import { tones } from './scene-tones.js?v=20270101.12';
import { objectURL } from './objects.js?v=20270101.12';
import { tick } from './motion.js?v=20270101.12';
import { showroomLayout } from './scene-models.js?v=20270101.12';

const SHEET=2048,CW=SHEET/4,CH=186,FACE='-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei UI",sans-serif';
export function mountShowroom(host,{format,onOpen,onLost}){
  host.innerHTML='<canvas aria-hidden="true"></canvas><div class="showroom-things"></div>';
  const canvas=host.querySelector('canvas'),layer=host.querySelector('.showroom-things');
  let relief;try{relief=createRelief(canvas,{onFrame:follow,tileSize:SHEET,layers:1});}catch(error){console.warn(error);}
  if(!relief){host.textContent='';return null;}
  let data=null,plan=[],nodes=new Map(),hover='',first=true,shape='',printed='',tone='';
  const ink=document.createElement('canvas');ink.width=ink.height=SHEET;const pen=ink.getContext('2d'),narrow=()=>relief.size[0]<620;
  function print(){
    const c=tones(),key=JSON.stringify([c.key,plan.map(row=>[row.id,row.name,row.value,row.planned])]);if(key===printed)return;printed=key;pen.clearRect(0,0,SHEET,SHEET);
    plan.forEach((row,i)=>{const x=i%4*CW,y=Math.floor(i/4)*CH,fit=(text,max)=>{let t=[...text];if(pen.measureText(text).width<=max)return text;while(t.length&&pen.measureText(t.join('')+'…').width>max)t.pop();return t.join('')+'…';};
      pen.fillStyle=c.label;pen.fillRect(x+2,y+2,CW-4,CH-4);pen.textAlign='center';pen.fillStyle=c.ink;pen.font=`600 56px ${FACE}`;pen.fillText(fit(row.name,CW-44),x+CW/2,y+76);
      pen.fillStyle=c['ink-soft'];pen.font=`540 48px ${FACE}`;pen.fillText(row.value?format(row.value):'待估价',x+CW/2,y+142);});
    relief.sheet(0,ink);
  }
  function blocks(){
    const c=tones(),list=[];
    plan.forEach((row,i)=>{
      const on=row.id===hover,delay=first?140+i*62:0,base={x:row.x,z:row.z,delay,damp:14,stiff:130},a=row.planned?{a:.34}:{};
      list.push({...base,...a,id:'s:'+row.id,y:0,w:1.36,d:1.36,h:row.h,color:hex(row.planned?c.glass:c.frame),round:.09,glow:on?.12:0,from:first?{h:.01}:null});
      list.push({...base,id:'t:'+row.id,y:row.h-.015,w:1.2,d:1.2,h:on?.1:.05,color:hex(on?c.pick:row.planned?c.free:c.paper),round:.03,glow:on?.3:0,from:first?{y:0,h:0}:null});
      list.push({...base,id:'l:'+row.id,y:.1,z:row.z+.695,w:1.16,d:.05,h:.42,color:hex(c.label),front:true,round:.012,tile:[i%4*CW/SHEET,Math.floor(i/4)*CH/SHEET,0,CW/SHEET,CH/SHEET],from:first?{h:0}:null});
    });
    relief.set(list);
  }
  function things(){
    const keep=new Set(plan.map(row=>row.id));for(const [id,node] of nodes)if(!keep.has(id)){node.remove();nodes.delete(id);}
    plan.forEach((row,i)=>{
      let node=nodes.get(row.id);
      if(!node){node=document.createElement('button');node.type='button';node.className='showroom-thing';node.dataset.thing=row.id;node.innerHTML='<i></i><img alt="" width="208" height="208" decoding="async" draggable="false">';layer.append(node);nodes.set(row.id,node);}
      const img=node.lastElementChild,src=objectURL(row.object);if(!img.src.endsWith(src.slice(1)))img.src=src;
      node.classList.toggle('is-planned',row.planned);node.style.setProperty('--n',i);node.setAttribute('aria-label',`${row.name}，${row.planned?'想买，':''}${row.value?format(row.value):'待估价'}`);
    });
  }
  function follow(){
    for(const row of plan){const node=nodes.get(row.id),block=relief.items.get('t:'+row.id)?.now;if(!node||!block)continue;
      const y=block.y+block.h,p=relief.project([row.x,y,row.z+.12]),q=relief.project([row.x+1,y,row.z+.12]);if(!p)continue;const size=Math.hypot(q[0]-p[0],q[1]-p[1])*1.22;
      node.style.transform=`translate(${(p[0]-size/2).toFixed(1)}px,${(p[1]-size*.93).toFixed(1)}px)`;node.style.width=node.style.height=size.toFixed(1)+'px';node.style.zIndex=Math.round(100+row.z*10);}
  }
  function set(id){if(id===hover)return;nodes.get(hover)?.classList.remove('is-on');hover=id;nodes.get(id)?.classList.add('is-on');canvas.style.cursor=id?'pointer':'grab';blocks();}
  const at=event=>{const b=canvas.getBoundingClientRect();return [event.clientX-b.left,event.clientY-b.top,b.width,b.height];},find=event=>{const [x,y]=at(event);return (relief.pick(x,y)||'').slice(2);};
  const open=id=>{tick(6);onOpen(id,nodes.get(id)?.lastElementChild);};
  let press=null;
  host.addEventListener('pointerdown',event=>{press={x:event.clientX,y:event.clientY,moved:false};});
  host.addEventListener('pointermove',event=>{
    if(press&&event.buttons){const dx=event.clientX-press.x,dy=event.clientY-press.y;if(Math.hypot(dx,dy)>6)press.moved=true;if(press.moved)relief.lean(Math.max(-1.1,Math.min(1.1,-dx*.006)),Math.max(-.3,Math.min(.6,dy*.004)));return;}
    if(event.pointerType!=='mouse')return;const thing=event.target.closest('[data-thing]');set(thing?thing.dataset.thing:find(event));const [x,y,w,h]=at(event);relief.lean(-(x/w-.5)*.22,(y/h-.5)*.08);
  });
  host.addEventListener('pointerup',event=>{const p=press;press=null;relief.lean(0,0);if(p?.moved||event.button)return;const id=event.target.closest('[data-thing]')?.dataset.thing||find(event);if(id)open(id);});
  host.addEventListener('pointercancel',()=>{press=null;relief.lean(0,0);});
  host.addEventListener('pointerleave',event=>{if(!press&&event.pointerType==='mouse'){set('');relief.lean(0,0);}});
  layer.addEventListener('focusin',event=>set(event.target.closest('[data-thing]')?.dataset.thing||''));
  layer.addEventListener('keydown',event=>{if(['Enter',' '].includes(event.key)){event.preventDefault();open(event.target.dataset.thing);}});
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();onLost?.();});
  const api={relief,
    show(next){
      if(!relief.resize())return false;data=next;const wide=!narrow();plan=showroomLayout(next.items,{columns:wide?Math.max(5,Math.min(9,Math.ceil(next.items.length/2))):4,limit:wide?18:12});const c=tones();
      if(tone!==c.key){tone=c.key;relief.paint({sun:[-.6,1,.55],edge:c.edge,ink:c.shade});}
      hover=plan.some(row=>row.id===hover)?hover:'';print();things();blocks();
      const size=relief.size.join()+plan.length;if(size!==shape&&plan.length){shape=size;const xs=plan.map(row=>row.x),zs=plan.map(row=>row.z),top=Math.max(...plan.map(row=>row.h));
        const c2=relief.frameBox([Math.min(...xs)-.7,0,Math.min(...zs)-.7,Math.max(...xs)+.7,top+1.1,Math.max(...zs)+.75],{yaw:-.26,pitch:.36,pad:[6,24,12,24]});c2.dist=Math.max(c2.dist,15);relief.fly(c2,first?0:600);}
      if(first){layer.classList.add('is-arriving');setTimeout(()=>layer.classList.remove('is-arriving'),2600);first=false;relief.sunrise();}
      return true;
    },
    replay(){if(!data)return;relief.items.clear();first=true;blocks();layer.classList.remove('is-arriving');void layer.offsetWidth;layer.classList.add('is-arriving');setTimeout(()=>layer.classList.remove('is-arriving'),2600);first=false;relief.sunrise();},
  };
  return api;
}

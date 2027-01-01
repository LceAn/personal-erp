// 助手的样子：二十七块小方块拼成的一个大方块，和日历地形是同一种材料。
// 打字时一块块亮起来，思考时散开重组，答完收拢跳一下。
import { createRelief, hex } from './relief.js?v=20270101.12';
import { tones } from './scene-tones.js?v=20270101.12';
import { calm } from './motion.js?v=20270101.12';

const CELLS=[];for(let y=0;y<3;y++)for(let z=-1;z<2;z++)for(let x=-1;x<2;x++)CELLS.push([x,y,z]);
// 亮起的顺序从中间往外扩，看着像充电。
const ORDER=CELLS.map((_,i)=>i).sort((a,b)=>Math.hypot(CELLS[a][0],CELLS[a][1]-2,CELLS[a][2]-1)-Math.hypot(CELLS[b][0],CELLS[b][1]-2,CELLS[b][2]-1));
export function mountCube(host){
  const canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');host.replaceChildren(canvas);
  let relief;try{relief=createRelief(canvas,{});}catch(error){console.warn(error);}
  if(!relief){host.replaceChildren();return null;}
  let mode='idle',lit=0,beat=0,timer=0,tone='',shape='',first=true,awake=0,shown=false;
  function draw(){
    const c=tones(),base=c.night?c.r2:c.frame,list=[],on=new Set(ORDER.slice(0,lit)),wave=mode==='think';
    if(tone!==c.key){tone=c.key;relief.paint({sun:[-.6,1,.55],edge:c.edge,ink:c.shade});}
    CELLS.forEach(([x,y,z],i)=>{
      let px=x,py=y,pz=z,color=hex(base),glow=0,delay=0;
      if(wave){const phase=(x+z+y*2+beat*1.3),push=.34+.3*Math.sin(phase);px*=1+push*.62;pz*=1+push*.62;py+=push*.5*(y-.6);if((i*7+beat*5)%27<4){color=hex(c.pick);glow=.35;}delay=(x+1+y)*26;}
      else if(mode==='done'){color=hex(on.has(i)||(x+y+z)%2===0&&y===2?c.pick:base);glow=.2;delay=y*46;py+=.16*(y+1);}
      else if(mode==='error'){if(y===2)color=hex(c.late);px+=y===2?.18:0;}
      else{if(on.has(i)){color=hex(c.pick);glow=.22;}if(beat>0&&(i*11+beat*13)%27<2&&!(x===0&&z===0)){px*=1.26;pz*=1.26;py+=y===2?.2:0;}}
      list.push({id:'c'+i,x:px*.98,y:py*.98,z:pz*.98,w:.92,d:.92,h:.92,color,glow,round:.13,delay:first?i*24:delay,stiff:wave?90:130,damp:wave?13:12.5,from:first?{h:.01,y:3+y}:null});
    });
    relief.set(list);first=false;
  }
  function tickOver(){
    clearTimeout(timer);if(!shown||calm())return;
    const rest=mode==='idle'&&performance.now()-awake>26000;if(rest)return;
    beat++;draw();relief.follow({yaw:relief.cam.yaw+(mode==='think'?.62:.2)});
    timer=setTimeout(tickOver,mode==='think'?430:1700);
  }
  const wake=()=>{const slept=performance.now()-awake>26000;awake=performance.now();if(slept)tickOver();};
  const api={
    fit(){if(!relief.resize())return false;const size=relief.size.join();if(size!==shape){shape=size;const yaw=relief.cam.yaw||-.6;relief.fly({...relief.frameBox([-1.75,-.1,-1.75,1.75,3.3,1.75],{yaw:0,pitch:.5,pad:[2,2,2,2]}),yaw},0);}draw();return true;},
    set(next){if(mode===next)return;mode=next;awake=performance.now();draw();clearTimeout(timer);
      if(next==='done'||next==='error')timer=setTimeout(()=>{mode='idle';lit=0;draw();tickOver();},900);else timer=setTimeout(tickOver,next==='think'?120:900);},
    // 写得越多亮得越多。
    charge(length){const next=length?Math.min(27,1+Math.ceil(length/2)):0;wake();if(next!==lit&&mode==='idle'){lit=next;draw();}},
    show(on){shown=on;if(on){awake=performance.now();if(api.fit())tickOver();}else clearTimeout(timer);},
  };
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();host.replaceChildren();});
  new ResizeObserver(()=>{if(shown)api.fit();}).observe(host);
  return api;
}

// 流水的河、账户的抽屉墙、预算的玻璃缸。共用 relief.js 画实体，排布来自 scene-models.js。
import { createRelief, hex } from './relief.js?v=20270101.12';
import { tones } from './scene-tones.js?v=20270101.12';
import { tick } from './motion.js?v=20270101.12';
import { DAY_STEP, packDay, cargoTop, DRAWER, drawerWall, TANK_H, overflowLimit, budgetTanks, moveDivider } from './scene-models.js?v=20270101.12';

const night=()=>document.documentElement.dataset.theme==='dark';
const css=name=>{const value=getComputedStyle(document.documentElement).getPropertyValue(name).trim();return /^#[0-9a-f]{6}$/i.test(value)?hex(value):hex('#94a3a6');};
const FACE='-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei UI",sans-serif';
const inside=(v,a,b)=>Math.max(a,Math.min(b,v));

// 画布、标签层和指针手势。每个场景只写自己的排布和含义。
function stage(host,options,{onHover,onClick,onDrag,skip=()=>false,near=0,onLost,follow}){
  host.innerHTML='<canvas aria-hidden="true"></canvas><div class="scene-tags"></div>';
  const canvas=host.querySelector('canvas'),tags=host.querySelector('.scene-tags');
  let relief;try{relief=createRelief(canvas,{...options,onFrame:()=>follow?.()});}catch(error){console.warn(error);}
  if(!relief){host.textContent='';return null;}
  const at=event=>{const b=canvas.getBoundingClientRect();return [event.clientX-b.left,event.clientY-b.top,b.width,b.height];};
  // 小东西不必点得正准：附近 near 像素内最近的一个也算。
  const find=event=>{
    const [x,y]=at(event),hit=relief.pick(x,y,id=>!skip(id));if(hit||!near)return hit||'';
    let best='',gap=near*(event.pointerType==='touch'?1.6:1);
    for(const [id,item] of relief.items){if(skip(id))continue;const c=item.now,q=relief.project([c.x,c.y+c.h/2,c.z]);if(!q)continue;const d=Math.hypot(q[0]-x,q[1]-y);if(d<gap){gap=d;best=id;}}
    return best;
  };
  let hover='',press=null;const set=id=>{if(id===hover)return;hover=id;canvas.style.cursor=id?'pointer':'grab';onHover?.(id);};
  canvas.addEventListener('pointerdown',event=>{if(event.button)return;press={x:event.clientX,y:event.clientY,last:event.clientX,t:event.timeStamp,moved:false,id:find(event)};});
  canvas.addEventListener('pointermove',event=>{
    if(press&&event.buttons){
      if(!press.moved&&Math.hypot(event.clientX-press.x,event.clientY-press.y)>6){press.moved=true;if(event.pointerType==='mouse')canvas.setPointerCapture(event.pointerId);onDrag?.('start',press,event);}
      if(press.moved){const step=event.clientX-press.last;press.speed=step/Math.max(1,event.timeStamp-press.t);press.last=event.clientX;press.t=event.timeStamp;onDrag?.('move',press,event,step);}
      return;
    }
    if(event.pointerType==='mouse'){set(find(event));const [x,y,w,h]=at(event);relief.lean(-(x/w-.5)*.1,(y/h-.5)*.05);}
  });
  const end=event=>{const p=press;press=null;if(!p)return;if(p.moved)onDrag?.('end',p,event);else if(event.type==='pointerup'){const id=find(event);if(event.pointerType!=='mouse'&&id!==hover)set(id);else if(id)onClick?.(id);else set('');}};
  canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);
  // 手指抬起也会触发离开事件，只有鼠标移走才算。
  canvas.addEventListener('pointerleave',event=>{if(!press&&event.pointerType==='mouse'){set('');relief.lean(0,0);}});
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();onLost?.();});
  return {relief,tags,canvas,set,get hover(){return hover;}};
}
// 标签按重要程度占位，放不下的收起；正指着的那个总是显示。
function place(relief,tags,list,hover){
  const taken=[],[W]=relief.size;
  for(const {node,p,id,anchor='up',min=0,wide=Infinity,lift=0} of list){
    const q=relief.project(p);if(!q||!node){continue;}
    const w=node.offsetWidth,h=node.offsetHeight,x=inside(anchor==='side'?q[0]+w/2+6:q[0],w/2+4,W-w/2-4),clash=y=>taken.some(t=>Math.abs(t[0]-x)<(t[2]+w)/2+6&&t[1]<y+h+2&&y<t[1]+t[3]+2);let y=anchor==='up'?q[1]-h-12:anchor==='down'?q[1]+4:q[1]-h/2;
    for(let n=0;n<lift&&clash(y);n++)y-=6;
    const off=id!==hover&&(q[0]<-20||q[0]>W+20||wide<min||clash(y));
    node.classList.toggle('is-off',off);node.classList.toggle('is-on',id===hover);
    if(!off){node.style.transform=`translate(${(x-w/2).toFixed(1)}px,${y.toFixed(1)}px)`;taken.push([x,y,w,h]);}
  }
}

/* ── 流水：漂着货箱的河 ─────────────────────────────── */
export function mountCargoRiver(host,{format,onOpen,onMove,onLost}){
  let data=null,now=0,first=true,shape='',cargo=[],coast=0;
  const s=stage(host,{sea:true,floor:false},{onLost,follow:label,near:30,skip:id=>id[0]!=='l',
    onHover:()=>{blocks();s.relief.stir(4000);},onClick:id=>{tick(6);onOpen(id.slice(2));},
    onDrag(phase,press,event,step){
      if(phase==='start'){cancelAnimationFrame(coast);s.set('');}
      const px=s.relief.size[0]/Math.max(8,s.relief.size[0]<620?9:17);
      if(phase==='move'){s.relief.stir(4500);go(now-step/px);}
      // 松手后顺着水再漂一段，最后停在某一天上。
      if(phase==='end'){let v=-(press.speed||0)*16/px,last=performance.now();const drift=t=>{const dt=Math.min(40,t-last);last=t;v*=Math.exp(-dt/260);go(now+v*dt/16);if(Math.abs(v)>.012)coast=requestAnimationFrame(drift);else go(Math.round(now));};coast=requestAnimationFrame(drift);}
    }});
  if(!s)return null;const {relief,tags}=s,day=document.createElement('div');day.className='scene-days';host.append(day);
  let days=[],chips=[];
  const small=()=>relief.size[0]<620;
  function go(value,tell=true){value=inside(value,0,Math.max(0,data.days.length-1));if(Math.abs(value-now)<.0005)return;const from=Math.round(now);now=value;relief.follow({x:base.x+now*DAY_STEP,cx:now*DAY_STEP});if(Math.round(now)!==from){tick(3);blocks();captions();}if(tell)onMove(now);}
  let base={x:0};
  function blocks(){
    const dark=night(),list=[],i=Math.round(now),span=small()?9:15,c=tones(),bank=hex(c.frame),end=data.days.length*DAY_STEP,mid=end/2,long=end+120;
// 一条悬在图上的瓷渠：两道窄沿夹着水，外面露出背景。
    for(const side of [-1,1])list.push({id:'bank'+side,x:mid,z:side*2.7,y:-.62,w:long,d:.24,h:.78,color:bank,round:.08});
    list.push({id:'bed',x:mid,z:0,y:-.66,w:long,d:5.3,h:.12,color:hex(c.bed),round:0},{id:'sea',x:mid,z:0,y:-.54,w:long,d:5.14,h:.56,color:hex(c.water),a:dark?.44:.4,round:0});
    for(const row of cargo){
      if(Math.abs(row.i-now)>span)continue;
      const on=s.hover==='l:'+row.id,inn=row.value>0,k=row.side;
      // 进账轻，浮在水上；支出吃水深。
      list.push({id:'l:'+row.id,x:row.i*DAY_STEP,z:row.z,y:.02+row.up-k*(inn?.22:.56)+(on?k*.5+.12:0),w:k,d:k,h:k,color:inn?hex(c.in):css('--river-'+(row.slot||'rest')),glow:(on?.18:0)+(dark?.12:0),round:Math.min(.09,k*.16),bob:Math.min(.05,.02+.02/k),from:{h:.01,y:-.7},delay:first?Math.abs(row.i-i)*55:0,damp:13,stiff:120});
    }
    relief.set(list);
  }
  function captions(){
    const i=Math.round(now),span=small()?5:11;days=[];chips=[];
    day.innerHTML=data.days.slice(Math.max(0,i-span),i+span+1).map(row=>row.has||row.i===i?`<span class="${row.i===i?'is-now':''}">${row.label}</span>`:'').join('');
    let n=0;for(const row of data.days.slice(Math.max(0,i-span),i+span+1))if(row.has||row.i===i)days.push({node:day.children[n++],p:[row.i*DAY_STEP,-.66,2.95],id:'d'+row.i,anchor:'down',near:Math.abs(row.i-now)});
    days.sort((a,b)=>a.near-b.near);
    const near=cargo.filter(row=>Math.abs(row.i-now)<=span).sort((a,b)=>b.side-a.side).slice(0,26);
    tags.replaceChildren(...near.map(row=>{const node=document.createElement('span');node.className='scene-tag'+(row.value>0?' is-in':'');node.innerHTML='<b></b><span></span>';node.firstChild.textContent=row.title;node.lastChild.textContent=(row.value>0?'+':'−')+format(Math.abs(row.value));chips.push({node,row,id:'l:'+row.id});return node;}));
  }
  function label(){
    if(!data)return;place(relief,day,days,'d'+Math.round(now));
    const list=chips.map(({node,row,id})=>{const c=relief.items.get(id)?.now;return {node,id,p:c?[c.x+c.w*.1,c.y+c.h+.04,c.z-c.d/2]:[row.i*DAY_STEP,.5,row.z],min:.3,wide:row.side};});
    if(s.hover&&!chips.some(chip=>chip.id===s.hover)){const row=cargo.find(item=>'l:'+item.id===s.hover);if(row&&tags.childElementCount){const chip=chips.at(-1);chip.row=row;chip.id=s.hover;chip.node.className='scene-tag'+(row.value>0?' is-in':'');chip.node.firstChild.textContent=row.title;chip.node.lastChild.textContent=(row.value>0?'+':'−')+format(Math.abs(row.value));}}
    list.sort((a,b)=>(b.id===s.hover)-(a.id===s.hover));place(relief,tags,list,s.hover);
  }
  return {relief,
    show(next){
      if(!relief.resize())return false;
      const fresh=!data||data.key!==next.key;data=next;if(fresh)now=Math.max(0,data.days.length-1);
      const top=cargoTop(data.days.flatMap(row=>row.items.map(item=>item.value)));
      cargo=data.days.flatMap(row=>packDay(row.items,top).map(item=>({...item,i:row.i})));
      relief.paint({sun:[-.55,1,.4],edge:tones().edge,deep:hex(tones().bed),deepest:6});
      const size=relief.size.join();
      if(size!==shape){shape=size;const half=small()?3.4:6.6,c=relief.frameBox([-half,-.2,-2.2,half*(small()?.5:.42),1.2,2.9],{yaw:small()?-.36:-.4,pitch:small()?.6:.5,pad:small()?[40,0,16,0]:[34,0,22,0]});base={x:c.x};relief.fly({...c,r:16,x:c.x+now*DAY_STEP,cx:now*DAY_STEP},0);}
      else relief.follow({x:base.x+now*DAY_STEP,cx:now*DAY_STEP});
      blocks();captions();if(first){first=false;relief.sunrise();}relief.stir(6000);return true;
    },
    moveTo(value){if(data){cancelAnimationFrame(coast);go(value,false);}},
    replay(){if(!data)return;relief.items.clear();first=true;blocks();first=false;relief.sunrise();relief.stir(6000);},
  };
}

/* ── 账户：凸出凹进的抽屉墙 ─────────────────────────── */
export function mountDrawers(host,{exact,onOpen,onLost}){
  const SHEET=2048,CW=SHEET/4,CH=292,LIMIT=56;let data=null,wall=null,first=true,shape='',printed='',tone='';
  const s=stage(host,{floor:false,tileSize:SHEET,layers:2},{onLost,skip:id=>id[0]!=='a',onHover:()=>blocks(),onClick:id=>{tick(8);onOpen(id.slice(2));},
    onDrag(phase,press,event){relief.lean(phase==='end'?0:inside(-(event.clientX-press.x)*.004,-.6,1),phase==='end'?0:inside((event.clientY-press.y)*.003,-.25,.5));}});
  if(!s)return null;const {relief}=s,ink=document.createElement('canvas');ink.width=ink.height=SHEET;const pen=ink.getContext('2d');
  function print(){
    const key=JSON.stringify([tones().key,wall.drawers.map(row=>[row.id,row.name,row.note,row.text])]);if(key===printed)return;printed=key;
    for(let layer=0;layer<2;layer++){
      pen.clearRect(0,0,SHEET,SHEET);
      for(const row of wall.drawers.slice(layer*28,layer*28+28)){
        const n=row.index%28,x=(n%4)*CW,y=Math.floor(n/4)*CH,clip=(text,max)=>{let t=[...text];if(pen.measureText(text).width<=max)return text;while(t.length&&pen.measureText(t.join('')+'…').width>max)t.pop();return t.join('')+'…';};
        pen.fillStyle=row.owe?tones()['label-owe']:tones().label;pen.beginPath();pen.roundRect(x+20,y+20,CW-40,CH-40,16);pen.fill();
        const text=tones().ink,soft=tones()['ink-soft'];
        pen.textBaseline='alphabetic';pen.textAlign='left';pen.fillStyle=text;pen.font=`620 40px ${FACE}`;pen.fillText(clip(row.name,CW-96),x+48,y+84);
        pen.fillStyle=soft;pen.font=`460 29px ${FACE}`;pen.fillText(clip(row.note,CW-96),x+48,y+126);
        let px=54;pen.font=`660 ${px}px ${FACE}`;while(px>30&&pen.measureText(row.text).width>CW-96){px-=2;pen.font=`660 ${px}px ${FACE}`;}
        pen.fillStyle=row.owe?tones().over:text;pen.fillText(row.text,x+48,y+208);
      }
      relief.sheet(layer,ink);if(wall.drawers.length<=28)break;
    }
  }
  function blocks(){
    const list=[],W=wall.width,H=wall.height,{w,h,back}=DRAWER,c=tones(),frame=hex(c.frame),t=.09,
      paint={cash:hex(c.own),restrictedAsset:hex(c.own2),liability:hex(c.owe),creditCard:hex(c.card)};
    for(let c=0;c<=wall.columns;c++)list.push({id:'v'+c,x:(c-wall.columns/2)*w,y:-H/2-t/2,z:-back/2,w:t,h:H+t,d:back,color:frame,round:.03});
    for(let r=0;r<=wall.rows;r++)list.push({id:'h'+r,x:0,y:(r-wall.rows/2)*h-t/2,z:-back/2,w:W+t,h:t,d:back,color:frame,round:.03});
    list.push({id:'back',x:0,y:-H/2,z:-back-.1,w:W,h:H,d:.2,color:hex(c.back),round:.02});
    for(const row of wall.blanks)list.push({id:'b:'+row.cell,x:row.x,y:row.y+.06,z:-back/2-.06,w:w-.12,h:h-.12,d:back-.1,color:frame,round:.05});
    for(const row of wall.drawers){
      const match=!data.visible||data.visible.has(row.id),on=s.hover==='a:'+row.id,out=(match?row.out:0)+(on?.42:0),n=row.index%28,layer=Math.floor(row.index/28),d=back+out-.15;
      const z=out-d/2,cell=t+.03,glow=on?.1:0,delay=first?180+(row.cell%wall.columns)*70+Math.floor(row.cell/wall.columns)*90:0;
      list.push({id:'a:'+row.id,x:row.x,y:row.y+cell/2,z,w:w-cell,h:h-cell,d,color:match?paint[row.kind]||frame:frame,front:true,round:.05,glow,mix:match?1:.35,delay,from:first?{z:-d/2-.02,mix:1}:null,damp:15,stiff:130,
        tile:row.index<LIMIT?[(n%4)*CW/SHEET,Math.floor(n/4)*CH/SHEET,layer,CW/SHEET,CH/SHEET]:null});
      list.push({id:'k:'+row.id,x:row.x+w*.3,y:row.y+.2,z:out+.03,w:.42,h:.07,d:.09,color:hex(c.pick),round:.03,delay,from:first?{z:-.02}:null,damp:15,stiff:130});
    }
    relief.set(list);
  }
  return {relief,
    show(next){
      const width=host.clientWidth;if(!width)return false;const columns=Math.min(next.accounts.length||1,width<620?2:width<900?3:width<1250?4:5);
      wall=drawerWall(next.accounts,columns);data=next;
      host.style.height=Math.round(inside(width/(wall.width+1.6)*(wall.height+.9)+26,220,width<620?640:620))+'px';
      if(!relief.resize())return false;
      const size=relief.size.join()+columns+wall.rows;if(tone!==tones().key){tone=tones().key;relief.paint({sun:[-.62,.8,.95],edge:tones().edge});}
      print();blocks();
      if(size!==shape){shape=size;const c=relief.frameBox([-wall.width/2,-wall.height/2,-.6,wall.width/2,wall.height/2,.9],{yaw:width<620?-.2:-.27,pitch:.1,pad:[12,16,16,16]});relief.fly({...c,r:c.r+1.6},0);}
      if(first){first=false;relief.sunrise();}return true;
    },
    replay(){if(!data)return;relief.items.clear();first=true;blocks();first=false;relief.sunrise();},
  };
}

/* ── 预算：看得见水位的玻璃缸 ───────────────────────── */
export function mountTanks(host,{format,onSplit,onFocus,onLost}){
  let data=null,plan=null,first=true,shape='',drag=null,rows=[];
  const s=stage(host,{sea:false},{onLost,follow:label,skip:id=>!/^[gwq]/.test(id),onHover:()=>blocks(),onClick:id=>onFocus(id.slice(2).split('|')[0]),
    onDrag(phase,press,event){
      if(phase==='end'){if(drag){const {left,right,next}=drag;drag=null;tick(8);onSplit(left.id,right.id,next,true);}else relief.lean(0,0);return;}
      if(phase==='start'&&!data.preview&&press.id[0]==='q'){const i=Number(press.id.slice(2));drag={left:plan.tanks[i],right:plan.tanks[i+1]};drag.from=[drag.left.amount,drag.right.amount];}
      if(!drag){relief.lean(inside(-(event.clientX-press.x)*.004,-.5,.7),inside((event.clientY-press.y)*.003,-.2,.5));return;}
      const a=relief.project([-1,0,1]),b=relief.project([1,0,1]),unit=Math.abs(b[0]-a[0])/2||60,delta=(event.clientX-press.x)/unit/plan.width*plan.total,step=plan.total>20000?100:50;
      const next=moveDivider(...drag.from,delta,step);if(!drag.next||next[0]!==drag.next[0]){drag.next=next;tick(3);onSplit(drag.left.id,drag.right.id,next,false);}
    }});
  if(!s)return null;const {relief,tags}=s,DEEP=2.2;
  const tint=()=>{const c=tones();return {savings:c.own,essential:c.cat2,lifestyle:c.rest,over:c.over,glass:c.glass,base:c.frame,line:c.pick,rail:c.rail,free:c.free};};
  function blocks(){
    const c=tint(),list=[],wall=.045;
    list.push({id:'base',x:0,y:-.22,z:0,w:plan.width+.5,h:.2,d:DEEP+.5,color:hex(c.base),round:.08});
    plan.tanks.forEach((tank,i)=>{
      const on=s.hover.slice(2).split('|')[0]===tank.id,w=Math.max(.06,tank.w-.14),scale=tank.level>overflowLimit?overflowLimit/tank.level:1,body=hex(c[tank.id]);
      tank.layers.forEach((layer,k)=>{
        // 缸沿以上的部分是超支：换成朱砂色，并且比缸口宽一点，像漫出来。
        const y=layer.y*scale,h=layer.h*scale,over=tank.id!=='savings'&&y+h>TANK_H+.01,cut=over?Math.max(0,TANK_H-y):h,shade=1-k*.09,color=body.map(v=>Math.min(1,v*shade+(k%2?.05:0))),common={x:tank.x,z:0,delay:first?260+i*160+k*90:0,damp:15,stiff:110,round:.05};
        if(cut>.012)list.push({...common,id:`w:${tank.id}|${k}`,y,w:Math.max(.04,w-.1),d:DEEP-.12,h:Math.max(.02,cut-.018),color,glow:on?.12:0,from:first?{h:0,y:0}:null});
        if(over)list.push({...common,id:`w:${tank.id}|${k}x`,y:y+cut,w:w+.1,d:DEEP+.1,h:Math.max(.02,h-cut-.018),color:hex(c.over).map(v=>v*shade),glow:.1,from:first?{h:0,y:TANK_H}:null});
      });
      list.push({id:'g:'+tank.id,x:tank.x,y:0,z:0,w,d:DEEP,h:TANK_H,color:hex(c.glass),a:on?.3:.2,round:.05});
      // 隔板：两缸之间可以拖。
      if(i<plan.tanks.length-1)list.push({id:'q:'+i,x:tank.right,y:0,z:0,w:drag?.left===tank||s.hover==='q:'+i?.15:.08,d:DEEP+.2,h:TANK_H+.14,color:hex(drag?.left===tank||s.hover==='q:'+i?c.line:c.rail),round:.03,damp:19});
    });
    if(plan.spare>.08)list.push({id:'s:free',x:plan.width/2-plan.spare/2,y:0,z:0,w:plan.spare-.1,d:DEEP,h:.05,color:hex(c.free),round:.02});
    if(data.gone!==null&&!data.preview){const from=plan.tanks[1]?.left??-plan.width/2,to=plan.tanks.at(-1).right,y=data.gone*TANK_H;if(to-from>.2)list.push({id:'t:front',x:(from+to)/2,y:y-.012,z:DEEP/2+.05,w:to-from,d:.04,h:.035,color:hex(c.line),glow:.3,round:.01,delay:first?1100:0});}
    relief.set(list);
  }
  function captions(){
    rows=plan.tanks.map(tank=>{const node=document.createElement('button');node.type='button';node.className='scene-tag is-tank'+(tank.over?' is-over':'');node.dataset.tank=tank.id;node.innerHTML='<b></b><span></span><small></small>';
      node.children[0].textContent=relief.size[0]<620?{savings:'储蓄',essential:'必需',lifestyle:'娱乐'}[tank.id]||tank.label:tank.label;node.setAttribute('aria-label',`${tank.label}，去修改`);node.children[1].textContent=data.preview?`建议 ${Math.round(data.items.find(item=>item.id===tank.id).suggested)}%`:format(tank.amount);
      node.children[2].textContent=data.preview?'':tank.id==='savings'?`已存 ${format(tank.spent)}`:tank.over?`超了 ${format(tank.spent-tank.amount)}`:`花了 ${format(tank.spent)}`;return {node,tank};});
    const extra=[];if(data.gone!==null&&!data.preview){const node=document.createElement('span');node.className='scene-tag is-line';node.textContent='今天该到这里';extra.push(node);}
    tags.replaceChildren(...rows.map(row=>row.node),...extra);
  }
  function label(){
    if(!plan||!rows.length)return;
    const list=rows.map(({node,tank})=>{const top=Math.max(TANK_H,Math.min(tank.level,overflowLimit))+.05;return {node,id:tank.id,p:[tank.x,top,0],lift:14};});
    const line=tags.querySelector('.is-line');if(line)list.push({node:line,id:'line',p:[plan.tanks.at(-1).right+.1,data.gone*TANK_H,DEEP/2],anchor:'side'});
    place(relief,tags,list,s.hover.slice(2).split('|')[0]);
  }
  tags.addEventListener('click',event=>{const node=event.target.closest('[data-tank]');if(node)onFocus(node.dataset.tank);});
  return {relief,get dragging(){return Boolean(drag);},
    show(next){
      if(!relief.resize())return false;data=next;const small=relief.size[0]<620;plan=budgetTanks(next,{width:small?6.4:13});
      if(drag){drag.left=plan.tanks.find(tank=>tank.id===drag.left.id);drag.right=plan.tanks.find(tank=>tank.id===drag.right.id);}
      relief.paint({sun:[-.55,1,.6],edge:tones().edge,ink:tones().shade});captions();blocks();
      const top=Math.max(TANK_H,...plan.tanks.map(tank=>Math.min(tank.level,overflowLimit))),size=relief.size.join()+top.toFixed(1);
      if(size!==shape){const c=relief.frameBox([-plan.width/2,-.2,-DEEP/2,plan.width/2,top,DEEP/2],{yaw:-.2,pitch:.3,pad:small?[84,8,16,8]:[84,30,18,16]});relief.fly({...c,r:c.r+1},first?0:500);shape=size;}
      if(first){first=false;relief.sunrise();}return true;
    },
    replay(){if(!data)return;relief.items.clear();first=true;blocks();first=false;relief.sunrise();},
  };
}

import {localText} from './locale.js?v=20270101.12';
import {t} from './ui-copy.js?v=20270101.12';
// 时间地形：花得越多的日子隆得越高。全年、月份、某一天是同一块地形，只是离得远近不同。
import { createRelief, hex, blend } from './relief.js?v=20270101.12';
import { tones, tileInks } from './scene-tones.js?v=20270101.12';
import { calm, tick } from './motion.js?v=20270101.12';
import { dayCell, plateOf, yearDays, monthDays, rise } from './terrain-model.js?v=20270101.12';

const SHEET=2048,CELL=SHEET/7;

export function mountTerrain(host,{onDay,onMonth,format,onLost}){
  host.innerHTML='<canvas aria-hidden="true"></canvas><div class="terrain-labels"></div><p class="terrain-tip" aria-hidden="true"></p>';
  const canvas=host.querySelector('canvas'),labels=host.querySelector('.terrain-labels'),tip=host.querySelector('.terrain-tip');
  let relief;try{relief=createRelief(canvas,{onFrame:follow,tileSize:SHEET,layers:3});}catch(error){console.warn(error);}
  if(!relief){host.textContent='';return null;}
  let data=null,tone=tones(),hover='',first=true,where='',anchors=[],drawn=['','',''];const ink=document.createElement('canvas');ink.width=ink.height=SHEET;const pen=ink.getContext('2d');
  const columns=()=>relief.size[0]<620?3:4,narrow=()=>relief.size[0]<620;
  const spot=day=>{const plate=plateOf(Number(day.slice(5,7))-1,columns()),cell=dayCell(day,data.weekStart);return [plate.x+cell.col,plate.z+cell.row];};
  const heightOf=day=>{const value=data.days[day]?.expense||0;return value>0?.2+1.2*rise(value,data.top):.12;};

  // 把日期、金额、待办直接印在方块顶面上，跟着地形一起倾斜和遮挡。
  function print(monthIndex){
    const month=`${data.year}-${String(monthIndex+1).padStart(2,'0')}`,layer=monthIndex%3,small=narrow();
    const key=JSON.stringify([localText('zh','en'),month,small,tone.key,data.weekStart,data.today,Array.from({length:monthDays(month)},(_,i)=>data.days[`${month}-${String(i+1).padStart(2,'0')}`])]);
    if(drawn[layer]===key)return;drawn[layer]=key;
    const pickInk=tileInks(tone.pick,tone.contrast).text,tripInk=tileInks(tone.trip,tone.contrast).text;
    const face='-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei UI",sans-serif';
    pen.clearRect(0,0,SHEET,SHEET);pen.textBaseline='alphabetic';
    const clip=(text,max)=>{if(pen.measureText(text).width<=max)return text;let s=[...text];while(s.length&&pen.measureText(s.join('')+'…').width>max)s.pop();return s.join('')+'…';};
    for(let n=1;n<=monthDays(month);n++){
      const day=`${month}-${String(n).padStart(2,'0')}`,row=data.days[day]||{},cell=dayCell(day,data.weekStart),x=cell.col*CELL,y=cell.row*CELL,heat=rise(row.expense,data.top);
      const {text,soft,accent}=tileInks(heat>0?blend(tone.ramp,heat):tone.paper,tone.contrast);
      const pad=small?22:30;
      const size=small?104:58,top=small?112:78;
      if(day===data.today){pen.fillStyle=tone.pick;pen.beginPath();const r=size*.66,cx=pad+r-6;pen.arc(x+cx,y+top-size*.36,r,0,7);pen.fill();pen.fillStyle=pickInk;pen.textAlign='center';pen.font=`700 ${size}px ${face}`;pen.fillText(String(n),x+cx,y+top);pen.textAlign='left';}
      else{pen.fillStyle=text;pen.textAlign='left';pen.font=`650 ${size}px ${face}`;pen.fillText(String(n),x+pad,y+top);}
      if(!small&&(row.holiday||row.lunar)){pen.font=`600 32px ${face}`;pen.fillStyle=row.holiday?accent:soft;pen.fillText(clip(t(row.holiday)||row.lunar,CELL-150),x+(day===data.today?122:108),y+74);}
      let line=top+(small?88:52);pen.font=`620 ${small?66:42}px ${face}`;
      const print=(value,color)=>{pen.fillStyle=color;let s=(small?value.replace(/[¥, ]/g,''):value),px=small?66:42;while(px>30&&pen.measureText(s).width>CELL-pad*1.6){px-=3;pen.font=`620 ${px}px ${face}`;}pen.fillText(s,x+pad,y+line);line+=small?66:46;pen.font=`620 ${small?66:42}px ${face}`;};
      if(row.expense>0)print('−'+format(row.expense),text);
      if(row.income>0&&!(small&&row.expense>0))print('+'+format(row.income),accent);
      const marks=[...(row.plans||[]).map(p=>({...p,color:p.late?tone.late:tone.plan})),...(row.infos||[]).map(p=>({...p,color:tone.trip}))],floor=y+CELL-(row.trip?76:26);
      if(small)marks.slice(0,3).forEach((mark,i)=>{pen.fillStyle=mark.color;pen.beginPath();pen.arc(x+pad+14+i*40,floor-10,14,0,7);pen.fill();});
      else marks.slice(0,row.expense>0&&row.income>0?1:2).reverse().forEach((mark,i)=>{const yy=floor-i*40;pen.fillStyle=mark.color;pen.beginPath();pen.roundRect(x+pad,yy-23,19,19,5);pen.fill();pen.fillStyle=text;pen.font=`600 32px ${face}`;pen.fillText(t(mark.short),x+pad+30,yy);const w=pen.measureText(t(mark.short)).width;pen.fillStyle=soft;pen.font=`570 34px ${face}`;pen.fillText(clip(mark.title,CELL-pad*2-w-36),x+pad+40+w,yy);});
      if(row.trip){pen.fillStyle=tone.trip;pen.fillRect(x,y+CELL-60,CELL,40);if(row.trip.name&&!small){pen.fillStyle=tripInk;pen.font=`600 30px ${face}`;pen.fillText(clip(row.trip.name,CELL-pad*1.4),x+pad,y+CELL-29);}}
    }
    relief.sheet(layer,ink);
  }

  function blocks(){
    const list=[],focus=data.view==='year'?'':data.month,here=focus?Number(focus.slice(5,7))-1:-1,origin=spot(data.selected.startsWith(String(data.year))?data.selected:`${data.year}-01-01`);
    for(const day of yearDays(data.year)){
      const m=Number(day.slice(5,7))-1,row=data.days[day]||{},[x,z]=spot(day),shown=!focus||m===here,p=rise(row.expense,data.top),picked=day===data.selected&&shown,lift=shown?(day===hover?.13:0)+(picked?.06:0):0;
      const h=!shown?0:data.view==='flat'?.03:heightOf(day),id=day.slice(5),delay=first?120+Math.hypot(x-origin[0],z-origin[1])*34:shown?Math.min(260,Math.hypot(x-origin[0],z-origin[1])*9):0;
      let color=shown&&p>0?blend(tone.ramp,p):hex(tone.paper);if(shown&&!focus&&row.trip&&p<.5)color=color.map((v,i)=>v*.35+hex(tone.trip)[i]*.65);
      list.push({id:'d'+id,x,y:lift,z,w:.94,d:.94,h,color,delay,glow:day===hover?.16:tone.night?p*.3:0,from:first?{h:.01,y:-.2}:null,mix:shown&&focus?1:0,damp:data.view==='flat'||!shown?27:17.5,tile:m===here?[(dayCell(day,data.weekStart).col*CELL+2)/SHEET,(dayCell(day,data.weekStart).row*CELL+2)/SHEET,m%3,(CELL-4)/SHEET,(CELL-4)/SHEET]:relief.items.get('d'+id)?.goal.tile});
      if(row.income>0&&shown&&data.view!=='flat')list.push({id:'i'+id,x:x+.29,y:h+lift-.03,z:z-.28,w:.2,d:.2,h:.14+.85*rise(row.income,data.top),color:hex(tone.in),delay:delay+140,round:.04,glow:.12,from:{h:0}});
      const mark=(row.plans||[])[0];if(!focus&&mark)list.push({id:'m'+id,x,y:h+.12,z,w:.3,d:.3,h:.3,color:hex(mark.late?tone.late:tone.plan),delay:delay+200,round:.08,from:{h:0}});
    }
    if(data.selected.startsWith(String(data.year))&&(!focus||data.selected.startsWith(focus))){
      const [x,z]=spot(data.selected),y=heightOf(data.selected)+.045+(data.selected===hover?.13:0),t=.05,s=.97;
      for(const [i,dx,dz,w,d] of [[0,0,-1,s+t,t],[1,0,1,s+t,t],[2,-1,0,t,s+t],[3,1,0,t,s+t]])list.push({id:'p'+i,x:x+dx*s/2,z:z+dz*s/2,y,w,d,h:.05,color:hex(tone.pick),round:.02,stiff:210,damp:21,delay:first?900:0,from:first?{h:0}:null});
    }
    relief.set(list);
  }

  function aim(ms){
    const cols=columns(),m=Number(data.month.slice(5,7))-1,plate=plateOf(m,cols),small=narrow();
    const rows=dayCell(`${data.month}-${monthDays(data.month)}`,data.weekStart).row+1,peak=Math.max(.2,...Object.entries(data.days).filter(([day])=>day.startsWith(data.month)).map(([day,row])=>heightOf(day)+(row.income>0?.3:0)));
    const box=data.view==='year'?[-.5,0,-.5,(cols-1)*7.9+6.5,.8,(12/cols-1)*8.3+6.1]:[plate.x-.5,0,plate.z-.5,plate.x+6.5,data.view==='flat'?.03:peak*.9,plate.z+rows-.5];
    relief.fly(relief.frameBox(box,data.view==='year'?{yaw:small?-.08:-.13,pitch:small?1.02:.92,pad:small?[26,6,30,6]:[16,10,34,10]}:data.view==='flat'?{yaw:0,pitch:1.5,pad:[34,14,8,14]}:{yaw:small?-.04:-.1,pitch:small?1.16:1.05,pad:small?[30,2,10,2]:[34,6,12,6]}),ms);
  }
  function captions(){
    const cols=columns();anchors=[];
    if(data.view==='year')labels.innerHTML=Array.from({length:12},(_,i)=>{const month=`${data.year}-${String(i+1).padStart(2,'0')}`,sum=data.months[month]||0,plate=plateOf(i,cols);anchors.push([plate.x-.5,0,plate.z+5.95]);return `<button type="button" class="terrain-month" data-terrain-month="${month}" aria-label="打开 ${i+1} 月，支出 ${format(sum)}"><b>${i+1}月</b>${sum?`<span>${format(sum)}</span>`:''}</button>`;}).join('');
    else{const plate=plateOf(Number(data.month.slice(5,7))-1,cols),names=localText('日一二三四五六',['Sun','Mon','Tue','Wed','Thu','Fri','Sat']);labels.innerHTML=Array.from({length:7},(_,i)=>{const top=Array.from({length:7},(_,n)=>`${data.month}-0${n+1}`).find(day=>{const cell=dayCell(day,data.weekStart);return cell.row===0&&cell.col===i;});anchors.push([plate.x+i,top?heightOf(top):0,plate.z-.74]);return `<span class="terrain-weekday" aria-hidden="true">${names[(i+data.weekStart)%7]}</span>`;}).join('');}
    where='';
  }
  function follow(){
    let next='';const nodes=labels.children;
    anchors.forEach((p,i)=>{const q=relief.project(p);if(q&&nodes[i]){const t=`translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px)`;next+=t;if(nodes[i].style.transform!==t)nodes[i].style.transform=t;}});
    if(hover&&tip.classList.contains('is-on')){const [x,z]=spot(hover),q=relief.project([x,heightOf(hover)+.55,z]);if(q)tip.style.transform=`translate(${Math.max(80,Math.min(relief.size[0]-80,q[0])).toFixed(1)}px,${Math.max(36,q[1]).toFixed(1)}px) translate(-50%,-100%)`;}
    where=next;
  }
  function point(id){
    const day=id?`${data.year}-${id.slice(1)}`:'';if(day===hover)return;hover=day;canvas.style.cursor=day?'pointer':'grab';
    const row=data.days[day];if(day&&data.view==='year'){tip.innerHTML=`<b>${Number(day.slice(5,7))}月${Number(day.slice(8))}日</b>${row?.expense?` 花 ${format(row.expense)}`:''}${row?.income?` 进 ${format(row.income)}`:''}${!row?.expense&&!row?.income?' 没有收支':''}`;tip.classList.add('is-on');}else tip.classList.remove('is-on');
    blocks();
  }
  const hit=event=>{const b=canvas.getBoundingClientRect(),focus=data.view==='month'?data.month.slice(5):'';return relief.pick(event.clientX-b.left,event.clientY-b.top,id=>id[0]==='d'&&(!focus||id.slice(1,3)===focus));};
  let press=null,fingers=new Map(),pinch=0,zoomed=0;
  const zoom=out=>{if(performance.now()-zoomed<700)return;const to=out?'year':'month';if(to===data.view)return;zoomed=performance.now();tick(8);onMonth(!out&&hover?hover.slice(0,7):data.month,to);};
  canvas.addEventListener('pointerdown',event=>{fingers.set(event.pointerId,event);press={x:event.clientX,y:event.clientY,moved:false};if(fingers.size===2){const [a,b]=[...fingers.values()];pinch=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);}});
  canvas.addEventListener('pointermove',event=>{
    if(!data)return;
    if(fingers.has(event.pointerId)){fingers.set(event.pointerId,event);if(fingers.size===2&&pinch){const [a,b]=[...fingers.values()],now=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);press.moved=true;if(now<pinch*.78)zoom(true);else if(now>pinch*1.28)zoom(false);return;}}
    if(press&&event.buttons){const dx=event.clientX-press.x,dy=event.clientY-press.y;if(Math.hypot(dx,dy)>6){press.moved=true;if(event.pointerType==='mouse'){canvas.setPointerCapture?.(event.pointerId);relief.lean(Math.max(-.75,Math.min(.75,-dx*.004)),Math.max(-.45,Math.min(.3,dy*.003)));}}return;}
    if(event.pointerType==='mouse'){const b=canvas.getBoundingClientRect();point(hit(event));relief.lean(-((event.clientX-b.left)/b.width-.5)*.09,((event.clientY-b.top)/b.height-.5)*.05);}
  });
  const release=event=>{fingers.delete(event.pointerId);if(fingers.size<2)pinch=0;if(press?.moved)relief.lean(0,0);};
  canvas.addEventListener('pointerup',event=>{const still=press&&!press.moved;release(event);if(!still||event.button)return;const id=hit(event);press=null;if(!id)return;tick(6);const day=`${data.year}-${id.slice(1)}`;if(data.view==='year')onMonth(day.slice(0,7),'month',day);else onDay(day);});
  canvas.addEventListener('pointercancel',event=>{release(event);press=null;});
  canvas.addEventListener('pointerleave',()=>{if(!press?.moved){point('');relief.lean(0,0);}});
  // 触控板双指捏合会带 ctrlKey；普通滚动留给页面。
  canvas.addEventListener('wheel',event=>{if(!event.ctrlKey)return;event.preventDefault();if(Math.abs(event.deltaY)>1.5)zoom(event.deltaY>0);},{passive:false});
  labels.addEventListener('click',event=>{const button=event.target.closest('[data-terrain-month]');if(button)onMonth(button.dataset.terrainMonth,'month');});
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();onLost?.();});
  let shape='';
  function show(next){
    if(!relief.resize())return false;
    const flip=tone.key!==tones().key;tone=tones();
    const before=data;data=next;if(hover&&!hover.startsWith(String(next.year)))hover='';
    if(flip||!before)relief.paint({sun:[-.62,1,.5],edge:tone.edge,ink:tone.shade,gloss:tone.contrast?0:.28});
    const size=relief.size.join()+data.weekStart,moved=!before||before.view!==data.view||(data.view==='month'&&before.month!==data.month)||before.year!==data.year||shape!==size;
    if(data.view!=='year')print(Number(data.month.slice(5,7))-1);
    if(moved||before.days!==data.days)captions();
    blocks();if(moved)aim(!before||shape!==size&&before.view===data.view&&before.month===data.month?0:data.view==='flat'||before.view==='flat'?460:before.view!==data.view?1150:720);
    shape=size;if(first){first=false;relief.sunrise();}
    return true;
  }
  return {show,relief,
    // 换成平面前先把地形压平、转到正上方，和日期格对上再交接。
    flatten(){if(!data||calm()||data.view!=='month')return Promise.resolve();show({...data,view:'flat'});return new Promise(done=>setTimeout(done,430));},get data(){return data;},
    // 离开再回来时，地形重新升起一次。
    replay(){if(!data||calm())return;relief.items.clear();first=true;blocks();first=false;relief.sunrise();},
    destroy(){relief.destroy();host.textContent='';}};
}

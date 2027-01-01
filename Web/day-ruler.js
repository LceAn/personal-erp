import {calm,tick} from './motion.js?v=20270101.12';

// 时间尺：一天一根刻度，高低是当天花了多少，顶上的点是有收入的日子。
// 拨动尺子，列表跟着跳到那天；滚动列表，尺子也跟着走。
const STEP=11;
export function rulerDays(groups,{limit=200}={}){
  const byDay=new Map(groups.map(group=>[group.day,group])),days=[...byDay.keys()].sort();
  if(!days.length)return [];
  const end=Date.parse(days.at(-1)+'T12:00:00Z'),start=Math.max(Date.parse(days[0]+'T12:00:00Z'),end-(limit-1)*864e5),out=[];
  for(let t=start;t<=end;t+=864e5){const day=new Date(t).toISOString().slice(0,10),group=byDay.get(day);out.push({day,expense:Math.max(0,group?.expense||0),income:group?.income||0,has:Boolean(group)});}
  return out;
}
export function rulerHTML(days){
  if(days.length<4)return '';
  // 高度用平方根压缩：一笔房租不至于把其他日子压成一条线；准确数字在上方读数里。
  const max=Math.max(1,...days.map(row=>row.expense)),height=v=>v>0?Math.round(6+Math.sqrt(v/max)*34):3;
  return `<div class="day-ruler" data-day-ruler><div class="day-ruler-read"><strong data-ruler-day></strong><span data-ruler-text></span></div><div class="day-ruler-window"><div class="day-ruler-track" tabindex="0" role="slider" aria-label="按日期浏览流水" aria-valuemin="0" aria-valuemax="${days.length-1}">${days.map(row=>`<i data-day="${row.day}"${row.day.endsWith('-01')?` data-month="${Number(row.day.slice(5,7))} 月"`:''} class="${row.income>0?'has-income':''}${row.has?'':' is-empty'}" style="--h:${height(row.expense)}px"></i>`).join('')}</div><b class="day-ruler-needle" aria-hidden="true"></b></div></div>`;
}
// 流水每次重绘都会换掉整个时间尺，先撤掉上一个留在 window 上的监听。
let dispose=null;
export function mountRuler(root,{days,describe,titleOf,listTop=()=>0}){
  dispose?.();
  if(!root||!days.length)return;
  const track=root.querySelector('.day-ruler-track'),dayEl=root.querySelector('[data-ruler-day]'),textEl=root.querySelector('[data-ruler-text]'),ticks=[...track.children];
  let index=-1,driving='',timer=0;
  const show=(i,sound=true)=>{i=Math.max(0,Math.min(days.length-1,i));if(i===index)return;ticks[index]?.classList.remove('is-now');index=i;ticks[i].classList.add('is-now');dayEl.textContent=titleOf(days[i].day);textEl.textContent=describe(days[i]);track.setAttribute('aria-valuenow',String(i));track.setAttribute('aria-valuetext',dayEl.textContent+'，'+textEl.textContent);if(sound)tick(3);};
  const nearest=i=>{for(let d=0;d<days.length;d++){if(days[i-d]?.has)return days[i-d].day;if(days[i+d]?.has)return days[i+d].day;}return '';};
  const section=day=>document.querySelector(`.view.active [data-log-day="${day}"]`);
  const jump=()=>{const target=section(nearest(index));if(!target)return;driving='ruler';window.scrollTo({top:target.getBoundingClientRect().top+window.scrollY-listTop(),behavior:calm()?'auto':'smooth'});clearTimeout(timer);timer=setTimeout(()=>{driving='';},700);};
  let settleTimer=0;
  const onScroll=()=>{show(Math.round(track.scrollLeft/STEP));if(driving==='list')return;clearTimeout(settleTimer);settleTimer=setTimeout(()=>{if(root.contains(document.activeElement)||touched)jump();touched=false;},140);};
  let touched=false;const touch=()=>{touched=true;driving='';};
  const key=event=>{const step={ArrowLeft:-1,ArrowRight:1,PageUp:-7,PageDown:7}[event.key];if(step===undefined)return;event.preventDefault();touch();track.scrollTo({left:(index+step)*STEP,behavior:'auto'});};
  const pick=event=>{const hit=event.target.closest('i[data-day]');if(!hit)return;touch();track.scrollTo({left:ticks.indexOf(hit)*STEP,behavior:calm()?'auto':'smooth'});};
  let queued=false;
  const follow=()=>{if(queued||driving==='ruler'||!root.isConnected)return;queued=true;window.requestAnimationFrame(()=>{queued=false;const line=listTop()+24;let current=null;for(const el of document.querySelectorAll('.view.active [data-log-day]')){if(el.getBoundingClientRect().top<=line)current=el;else break;}const day=(current||document.querySelector('.view.active [data-log-day]'))?.dataset.logDay,i=days.findIndex(row=>row.day===day);if(i<0||i===index)return;driving='list';track.scrollLeft=i*STEP;show(i,false);clearTimeout(timer);timer=setTimeout(()=>{driving='';},160);});};
  track.addEventListener('scroll',onScroll,{passive:true});track.addEventListener('pointerdown',touch,{passive:true});track.addEventListener('wheel',touch,{passive:true});track.addEventListener('keydown',key);track.addEventListener('click',pick);
  window.addEventListener('scroll',follow,{passive:true});
  driving='list';track.scrollLeft=(days.length-1)*STEP;show(days.length-1,false);setTimeout(()=>{driving='';},200);
  dispose=()=>{window.removeEventListener('scroll',follow);clearTimeout(timer);clearTimeout(settleTimer);dispose=null;};
}

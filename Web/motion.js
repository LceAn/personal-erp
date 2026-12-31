// 动效层：让已经画好的内容动起来。不改数据，也不改文字——任何时刻读到的文本都是最终结果。
// 规则：数字变了才滚动；图从零线长出来；页面按导航方向滑入；弹窗能用手拖走。
export const SPRING='linear(0,.053,.18,.343,.514,.672,.807,.913,.99,1.042,1.071,1.082,1.082,1.074,1.061,1.047,1.033,1.021,1.011,1.003,.998,.995,.993,.993,.993,.994,.996,.997,.998,.999,1)';
export const GLIDE='linear(0,.06,.194,.352,.507,.643,.753,.839,.902,.946,.976,.994,1.004,1.009,1.011,1.011,1.009,1.008,1.006,1.004,1.003,1.002,1.001,1.001,1,1,1)';
const media=query=>globalThis.window?.matchMedia?.(query);
const reduced=media('(prefers-reduced-motion:reduce)');
export const calm=()=>Boolean(reduced?.matches)||document.body.classList.contains('reduce-motion')||typeof document.body.animate!=='function';
// 刻度感。iPhone 的 Safari 不开放震动，只在支持的设备上生效。
export const tick=(ms=6)=>{try{if(navigator.userActivation?.hasBeenActive!==false&&!calm())navigator.vibrate?.(ms);}catch{/* 不支持就算了 */}};

const timers=new WeakMap();
// 数字滚动：逐位对齐，只有变了的那一位滑进来，和 iOS 的 numericText 同一个思路。
export function rollText(el,before=''){
  const text=el.textContent;
  if(calm()||!text||text===before||el.childElementCount)return;
  const now=[...text],old=[...before],shift=now.length-old.length;
  el.replaceChildren(...now.map((char,i)=>{
    const span=document.createElement('span'),was=old[i-shift];
    span.className='mo-digit';span.textContent=char;
    if(/\d/.test(char)&&was!==char){
      const down=/\d/.test(was||'')&&Number(char)<Number(was);
      span.animate([{transform:`translateY(${down?'-':''}.62em)`,opacity:0,filter:'blur(3px)'},{transform:'none',opacity:1,filter:'blur(0)'}],{duration:520,delay:Math.min(i*24,260),easing:SPRING,fill:'backwards'});
    }
    return span;
  }));
  clearTimeout(timers.get(el));
  timers.set(el,setTimeout(()=>{if(el.querySelector(':scope > .mo-digit'))el.textContent=text;},900));
}

const NUMBERS='strong,h2,.net-worth-value,.metric-value,.log-value,[data-roll]';
const METERS='.life-progress i,.rc-meter i,.garage-bar i,.budget-track i,.category-rank-row i[style*=width],.rc-share-bar,.rc-gain-axis i';
const lastText=new Map();
function numbersIn(section){
  const found=[];
  for(const el of section.querySelectorAll(NUMBERS)){
    if(found.length>=40)break;
    const text=el.textContent;
    if(el.childElementCount||!/\d/.test(text)||text.length>24)continue;
    const box=el.getBoundingClientRect();
    if(box.width&&box.top<window.innerHeight+60&&box.bottom>-60)found.push(el);
  }
  return found;
}
// 每次渲染后调用。entering 表示刚切到这一页：数字、进度条、图形一起入场；
// 否则只有变化过的数字会滚动。
export function settle(section,{entering=false,direction=0}={}){
  if(!section)return;
  const quiet=calm();
  numbersIn(section).forEach((el,i)=>{
    const key=section.id+'|'+(el.id||i),before=lastText.get(key);
    lastText.set(key,el.textContent);
    if(!quiet&&(entering?before!==el.textContent:before!==undefined&&before!==el.textContent))rollText(el,before||'');
  });
  if(quiet||!entering)return;
  // 导航在左侧竖着排，页面就上下走；手机上导航横着排，页面左右走。
  const axis=media('(min-width:769px)')?.matches?'Y':'X',from=`translate${axis}(${(direction||1)*(axis==='Y'?18:26)}px)`;
  section.animate([{opacity:0,transform:from},{opacity:1,transform:'none'}],{duration:380,easing:'cubic-bezier(.16,1,.3,1)'});
  document.getElementById('page-title')?.animate([{opacity:0,translate:axis==='Y'?`0 ${(direction||1)*12}px`:`${(direction||1)*14}px 0`},{opacity:1,translate:'0 0'}],{duration:380,easing:'cubic-bezier(.16,1,.3,1)'});
  cascade(section);
  let order=0;
  for(const bar of section.querySelectorAll(METERS)){
    if(order>30)break;
    if(bar.getBoundingClientRect().top>window.innerHeight*1.4)continue;
    bar.animate([{transform:'scaleX(0)'},{transform:'none'}],{duration:760,delay:120+order++*36,easing:GLIDE,fill:'backwards'});
  }
  section.classList.add('is-entering');
  clearTimeout(timers.get(section));
  timers.set(section,setTimeout(()=>section.classList.remove('is-entering'),2200));
}

// 底部导航的高亮不是熄灭再亮起，而是滑过去。
export function moveNavPill(nav){
  const active=nav?.querySelector(':scope > button.active:not(.mobile-add)');
  if(!nav)return;
  let pill=nav.querySelector(':scope > .nav-pill');
  if(!pill){pill=document.createElement('i');pill.className='nav-pill';pill.setAttribute('aria-hidden','true');nav.prepend(pill);}
  if(!active||!active.offsetWidth){pill.style.opacity=0;return;}
  const first=pill.style.opacity!=='1';
  pill.style.transition=first?'none':'';
  pill.style.opacity=1;pill.style.width=active.offsetWidth+'px';pill.style.height=active.offsetHeight+'px';
  pill.style.transform=`translate(${active.offsetLeft}px,${active.offsetTop}px)`;
}

/* ── 手指划过图表，读到哪算哪 ───────────────────────── */
const SCRUB='.rc-year ol,.rc-premium ol,.rc-sprouts,.bar-chart,#cashflow-chart';
let bubble=null;
function showBubble(item,text){
  if(!bubble){bubble=document.createElement('div');bubble.className='scrub-bubble';bubble.setAttribute('role','status');document.body.append(bubble);}
  bubble.textContent=text;
  const box=item.getBoundingClientRect(),half=Math.min(bubble.offsetWidth/2,window.innerWidth/2-10);
  bubble.style.transform=`translate(${Math.round(Math.max(half+8,Math.min(window.innerWidth-half-8,box.left+box.width/2)))}px,${Math.round(Math.max(bubble.offsetHeight+12,box.top-10))}px) translate(-50%,-100%)`;
  bubble.classList.add('is-on');
}
export function installScrubbing(root=document){
  let group=null,current=null;
  const end=()=>{current?.removeAttribute('data-scrubbed');group?.removeAttribute('data-scrubbing');bubble?.classList.remove('is-on');group=current=null;};
  const move=event=>{
    const next=event.target.closest?.(SCRUB)||(event.buttons?group:null);
    if(!next)return group&&end();
    if(next!==group){end();group=next;group.setAttribute('data-scrubbing','');}
    let best=null,gap=Infinity;
    for(const item of group.children){const box=item.getBoundingClientRect(),d=Math.abs(box.left+box.width/2-event.clientX)+(event.clientY<box.top-14||event.clientY>box.bottom+14?1e4:0);if(d<gap){gap=d;best=item;}}
    if(!best||best===current)return;
    if(best.title){best.dataset.tip=best.title;best.removeAttribute('title');}
    current?.removeAttribute('data-scrubbed');current=best;best.setAttribute('data-scrubbed','');
    tick(4);showBubble(best,best.dataset.tip||best.getAttribute('aria-label')||best.textContent.trim());
  };
  root.addEventListener('pointermove',move,{passive:true});
  root.addEventListener('pointerdown',move,{passive:true});
  for(const type of ['pointerup','pointercancel'])root.addEventListener(type,event=>{if(event.pointerType!=='mouse')end();},{passive:true});
  root.addEventListener('scroll',end,{passive:true,capture:true});
}

/* ── 手机上的弹窗是一张能拖走的纸 ───────────────────── */
const CLOSERS='.close-button,[aria-label^=关闭],[aria-label^=Close],[data-close-life],#cancel-dialog';
const closerOf=dialog=>dialog.querySelector(CLOSERS)||[...dialog.querySelectorAll('.dialog-actions button')].find(button=>/^(取消|关闭|稍后|Cancel|Close|Later)/.test(button.textContent.trim()));
export function installSheets(root=document){
  const narrow=media('(max-width:640px)');
  let sheet=null,startY=0,lastY=0,lastT=0,speed=0,active=false;
  root.addEventListener('pointerdown',event=>{
    if(!narrow?.matches||event.pointerType==='mouse'&&event.button)return;
    const dialog=event.target.closest?.('dialog[open]:not(.atlas)');
    if(!dialog||event.target.closest('input,select,textarea,button,a,summary,[contenteditable]'))return;
    const top=dialog.getBoundingClientRect().top;
    if(event.clientY-top>78)return;
    sheet=dialog;startY=lastY=event.clientY;lastT=event.timeStamp;speed=0;active=false;
  },{passive:true});
  root.addEventListener('pointermove',event=>{
    if(!sheet)return;
    const dy=event.clientY-startY;
    if(!active&&Math.abs(dy)<6)return;
    active=true;
    speed=(event.clientY-lastY)/Math.max(1,event.timeStamp-lastT);lastY=event.clientY;lastT=event.timeStamp;
    sheet.style.transition='none';
    // 往上拖时越拖越重，像拉橡皮筋。
    sheet.style.translate=`0 ${dy>0?dy:-Math.sqrt(-dy)*2}px`;
  },{passive:true});
  const drop=()=>{
    if(!sheet)return;
    const dialog=sheet,dy=lastY-startY;sheet=null;
    dialog.style.transition='';
    if(!active){dialog.style.translate='';return;}
    if(dy>130||speed>.65&&dy>30){
      tick(8);
      // 走弹窗自己的关闭按钮，未保存提醒等原有逻辑照常生效。
      const closer=closerOf(dialog);
      dialog.style.translate='';
      if(closer)closer.click();
      // 没有关闭按钮的，和按 Esc 走同一条路。
      else if(dialog.dispatchEvent(new Event('cancel',{cancelable:true})))dialog.close();
    }else dialog.style.translate='';
  };
  for(const type of ['pointerup','pointercancel'])root.addEventListener(type,drop,{passive:true});
}

/* ── 左右滑动翻页 ─────────────────────────────────── */
export function slideIn(el,direction){
  if(!el||calm()||!direction)return;
  el.animate([{transform:`translateX(${Math.sign(direction)*46}px)`,opacity:0},{transform:'none',opacity:1}],{duration:440,easing:GLIDE});
}
// 内容跟着手指走；过了一小段就翻页，不够就弹回来。step(1) 表示往后翻。
export function installSwipe(el,step){
  let x=0,y=0,dx=0,mode='';
  el.addEventListener('touchstart',event=>{if(event.touches.length>1)return;x=event.touches[0].clientX;y=event.touches[0].clientY;dx=0;mode='?';},{passive:true});
  el.addEventListener('touchmove',event=>{
    if(!mode)return;
    dx=event.touches[0].clientX-x;const dy=event.touches[0].clientY-y;
    if(mode==='?'){if(Math.abs(dx)<9&&Math.abs(dy)<9)return;mode=Math.abs(dx)>Math.abs(dy)*1.3?'x':'';}
    if(mode==='x'&&!calm()){el.style.transform=`translateX(${dx*.55}px)`;el.style.opacity=String(Math.max(.35,1-Math.abs(dx)/420));}
  },{passive:true});
  const end=()=>{
    if(mode!=='x'){mode='';return;}
    mode='';const go=Math.abs(dx)>54,from=el.style.transform,fade=el.style.opacity;
    el.style.transform=el.style.opacity='';
    if(go){tick(8);step(dx<0?1:-1);}
    else if(from&&!calm())el.animate([{transform:from,opacity:fade},{transform:'none',opacity:1}],{duration:460,easing:SPRING});
  };
  el.addEventListener('touchend',end,{passive:true});el.addEventListener('touchcancel',end,{passive:true});
}

// 选中框不熄灭重亮，而是从上一格滑到下一格。
export function glideTo(marker,target,instant=false){
  if(!marker)return;
  if(!target?.offsetWidth){marker.style.opacity=0;return;}
  const jump=instant||calm()||marker.style.opacity!=='1';
  marker.style.transition=jump?'none':'';
  marker.style.opacity=1;marker.style.width=target.offsetWidth+'px';marker.style.height=target.offsetHeight+'px';
  marker.style.transform=`translate(${target.offsetLeft}px,${target.offsetTop}px)`;
}
// 台历翻页：往后走，旧的一页从下边掀起撕走；往回走，前一天那页落回来盖住。
export function turnLeaf(old,next,forward){
  if(!old||!next||calm())return;
  next.parentElement.querySelectorAll(':scope > .is-turning').forEach(node=>node.remove());
  const page=forward?old.cloneNode(true):next.cloneNode(true);
  page.classList.add('is-turning');page.setAttribute('aria-hidden','true');page.inert=true;
  page.querySelectorAll('[data-calendar-day-step]').forEach(node=>node.removeAttribute('data-calendar-day-step'));
  page.querySelectorAll('[aria-live]').forEach(node=>node.removeAttribute('aria-live'));
  page.querySelectorAll('time').forEach(node=>node.removeAttribute('datetime'));
  next.after(page);
  const rest={transform:'perspective(900px) rotateX(0) translateY(0)',opacity:1},away={transform:'perspective(900px) rotateX(58deg) translateY(-18px)',opacity:0};
  const turn=page.animate(forward?[rest,away]:[away,rest],{duration:forward?380:420,easing:forward?'cubic-bezier(.5,0,.8,.4)':'cubic-bezier(.16,1,.3,1)',fill:'both'});
  turn.finished.catch(()=>{}).finally(()=>page.remove());
}

/* ── 分段和页签：选中的那片纸滑过去，不管这一排有没有被重新渲染 ── */
export const SEGMENTS='.life-tabs,.calendar-filters,.view-controls,.segmented,.period-tabs,.nt-view-switch,.ac-status-filters,.water-switch,.report-period-tabs,.review-period-tabs,.notification-filter,.attention-sections,.attention-filters,.garage-periods,.atlas-years';
export const TABS='.workspace-subnav,.view-subtabs,.recurring-tabs,.activity-tabs,.dc-tabs,.phone-tabs';
const CHOSEN='.active,[aria-pressed=true],[aria-selected=true],[aria-current=page]';
export function installSegments(root=document){
  root.addEventListener('click',event=>{
    const group=event.target.closest?.(`${SEGMENTS},${TABS}`);
    if(!group||calm()||!event.target.closest('button,a'))return;
    const old=group.querySelector(CHOSEN);if(!old)return;
    const kind=group.matches(TABS)?TABS:SEGMENTS,pseudo=kind===TABS?'::after':'::before',was=old.getBoundingClientRect(),home=group.getBoundingClientRect(),name=group.getAttribute('aria-label'),shift=group.scrollLeft;
    window.requestAnimationFrame(()=>{
      const next=group.isConnected?group:[...root.querySelectorAll(kind)].find(item=>item.getClientRects().length&&item.getAttribute('aria-label')===name&&Math.abs(item.getBoundingClientRect().top-home.top)<40);
      const chosen=next?.querySelector(CHOSEN),now=chosen?.getBoundingClientRect(),box=next?.getBoundingClientRect();
      if(!now?.width)return;
      const dx=was.left-home.left+shift-(now.left-box.left+next.scrollLeft);
      if(Math.abs(dx)<2)return;
      chosen.animate([{transform:`translateX(${dx}px) scaleX(${was.width/now.width})`},{transform:'none'}],{duration:420,easing:'cubic-bezier(.16,1,.3,1)',pseudoElement:pseudo});
    });
  },true);
}

/* ── 实物的动作 ─────────────────────────────────── */
// 放进浏览器的顶层，弹窗开着也能从上面飞过去。
function airborne(src,box){
  const node=document.createElement('img');node.src=src;node.alt='';node.className='airborne';node.setAttribute('aria-hidden','true');
  node.style.cssText=`left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px`;
  document.body.append(node);try{node.popover='manual';node.showPopover();}catch{/* 旧浏览器里只是会被弹窗挡住 */}
  return node;
}
// 一件东西从这里飞到那里：走弧线，落地时目标才显形。
export function flyObject(from,target,{spin=0,src=from?.src}={}){
  const a=from?.getBoundingClientRect?.(),b=target?.getBoundingClientRect();
  if(calm()||!src||!a?.width||!b?.width)return;
  const node=airborne(src,a),dx=b.left+b.width/2-a.left-a.width/2,dy=b.top+b.height/2-a.top-a.height/2,scale=b.width/a.width,arc=Math.min(150,60+Math.hypot(dx,dy)*.16);
  target.style.visibility='hidden';
  const move=node.animate([{transform:'none'},{transform:`translate(${dx*.5}px,${dy*.5-arc}px) scale(${(1+scale)/2*1.08}) rotateY(${spin/2}deg) rotate(${dx>0?7:-7}deg)`,offset:.5,easing:'cubic-bezier(.3,0,.3,1)'},{transform:`translate(${dx}px,${dy}px) scale(${scale}) rotateY(${spin}deg)`}],{duration:620,easing:'cubic-bezier(.4,0,.6,1)',fill:'forwards'});
  const land=()=>{node.remove();target.style.visibility='';target.animate([{transform:'scale(1.14,.88)'},{transform:'none'}],{duration:560,easing:SPRING});};
  move.finished.then(land,land);
}
// 记完一笔：金币翻着跟头落进侧栏的账本。
export function tossCoin(src,target){
  if(calm())return;
  const goal=target?.getClientRects().length?target.getBoundingClientRect():null,x=innerWidth/2-46,y=innerHeight*.58,node=airborne(src,{left:x,top:y,width:92,height:92});
  const dx=goal?goal.left+26-x-46:0,dy=goal?goal.top+goal.height/2-y-46:-90;
  const fall=node.animate([{transform:'perspective(700px) translateY(60px) scale(.3)',opacity:0},{transform:'perspective(700px) translateY(-170px) rotateY(540deg) scale(1.12)',opacity:1,offset:.42,easing:'cubic-bezier(.5,0,.8,.5)'},{transform:`perspective(700px) translate(${dx}px,${dy}px) rotateY(1080deg) scale(.24)`,opacity:goal?1:0}],{duration:1050,easing:'cubic-bezier(.16,.9,.4,1)',fill:'forwards'});
  const done=()=>{node.remove();if(goal)target.animate([{transform:'scale(1.06)'},{transform:'none'}],{duration:620,easing:SPRING});tick(12);};
  fall.finished.then(done,done);
}
// 指针经过时，画面按远近错开一点，看起来有厚度。
export function installDepth(root=document,selector='[data-depth]'){
  let host=null,frame=0,x=0,y=0,tx=0,ty=0;
  const run=()=>{frame=0;x+=(tx-x)*.14;y+=(ty-y)*.14;host?.style.setProperty('--px',x.toFixed(4));host?.style.setProperty('--py',y.toFixed(4));if(Math.abs(tx-x)+Math.abs(ty-y)>.002)frame=requestAnimationFrame(run);else if(!tx&&!ty)host=null;};
  root.addEventListener('pointermove',event=>{
    if(event.pointerType!=='mouse'||calm())return;const next=event.target.closest?.(selector);
    if(next){if(host&&host!==next){host.style.removeProperty('--px');host.style.removeProperty('--py');x=y=0;}host=next;const b=next.getBoundingClientRect();tx=(event.clientX-b.left)/b.width-.5;ty=(event.clientY-b.top)/b.height-.5;}else tx=ty=0;
    if(host&&!frame)frame=requestAnimationFrame(run);
  },{passive:true});
}
const ROWS='.log-day,.log-row,.asset-row,.inventory-row,.inventory-tile,.doc-row,.attention-item,.recurring-row,.rc-holding,.rc-book,.rc-doc,.ch-item,.phone-row,.phone-plan-card,.dc-tile,.rc-policy,.rc-visit,.life-record-card,.movie-card,.ac-card,.pay-row,.due-row,.perk-day-row,.travel-trip-button';
// 列表入场：看得见的前十几行依次落位，后面的不动。
export function cascade(section){
  if(calm()||!section)return;let n=0;
  for(const row of section.querySelectorAll(ROWS)){const top=row.getBoundingClientRect().top;if(top>innerHeight||n>15)break;if(top<0)continue;
    row.animate([{opacity:0,transform:'translateY(22px) scale(.985)'},{opacity:1,transform:'none'}],{duration:520,delay:90+n++*34,easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'});}
}

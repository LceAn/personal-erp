// 内环为资产，外环为负债。环图折叠小份额，列表展开时仍保留每项的真实明细。
import {uiIcon} from './icons.js?v=20270101.12';
import { calm, tick } from './motion.js?v=20270101.12';
import { ringLayout, foldRows, groupTitle } from './section-model.js?v=20270101.12';

const INNER=156,OUTER=208,CENTER=240,esc=value=>String(value??'').replace(/[&<>"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[char]));
const symbols={cash:'wallet',card:'card',loan:'bank',overdrawn:'outgoing',thing:'box',restricted:'shield',rest:'list'};
const symbol=row=>uiIcon(symbols[row.group]||'coins');
export function mountRings({dial,have,owe},{format,exact,onOpen}){
  const rings=document.createElement('div');rings.className='worth-rings';rings.setAttribute('aria-hidden','true');
  rings.innerHTML=`<svg viewBox="0 0 480 480"><circle class="ring-track" cx="240" cy="240" r="${INNER}"/><circle class="ring-track" cx="240" cy="240" r="${OUTER}"/><g></g></svg><div class="ring-things"></div>`;
  const focus=document.createElement('div');focus.className='worth-focus';focus.setAttribute('aria-hidden','true');dial.prepend(rings);dial.append(focus);
  const arcs=rings.querySelector('g'),things=rings.querySelector('.ring-things'),nodes=new Map();let plan=null,on='',order=[];
  let directory=new Map();
  const all=()=>plan?[...plan.above,...plan.below]:[];
  function set(id){
    if(id===on)return;on=id;const row=directory.get(id)||all().find(item=>item.id===id);dial.classList.toggle('has-focus',Boolean(row));
    for(const [key,node] of nodes){node.arc.classList.toggle('is-on',key===id);node.thing.classList.toggle('is-on',key===id);}
    for(const button of [...have.children,...owe.children])button.classList.toggle('is-on',button.dataset.worth===id);
    if(row){tick(3);focus.innerHTML=`${symbol(row)}<b>${esc(row.label)}</b><strong>${row.owed?'负债 ':''}${exact(row.value)}</strong><small>占${row.owed?'负债':'资产'} ${row.share<.01?'不到 1':Math.round(row.share*100)}%</small>`;}
  }
  const open=id=>{const row=directory.get(id)||all().find(item=>item.id===id);if(row){tick(6);onOpen(row);}};
  function arc(node,row,shown=true){
    node.arc.style.strokeDasharray=`${shown?row.sweep.toFixed(2):0} 360`;node.arc.style.rotate=`${(row.start-90).toFixed(2)}deg`;
    const angle=(row.start+row.sweep/2-90)*Math.PI/180,r=row.owed?OUTER:INNER;node.thing.style.left=`${((CENTER+Math.cos(angle)*r)/4.8).toFixed(2)}%`;node.thing.style.top=`${((CENTER+Math.sin(angle)*r)/4.8).toFixed(2)}%`;node.thing.classList.toggle('is-small',row.sweep<9);
  }
  function list(host,rows,top){
    const keep=new Map([...host.children].map(node=>[node.dataset.worth,node]));
    rows.forEach((row,i)=>{
      let node=keep.get(row.id);keep.delete(row.id);
      if(!node){node=document.createElement('button');node.type='button';node.dataset.worth=row.id;node.className='worth-row';node.innerHTML=`${symbol(row)}<span><b></b><i></i></span><strong></strong>`;}
      node.querySelector('b').textContent=row.label;node.querySelector('strong').textContent=format(row.value);node.querySelector('i').style.setProperty('--w',`${Math.max(1.5,row.value/top*100).toFixed(1)}%`);
      node.style.setProperty('--n',i);node.title=row.names?row.names.join('、'):'';node.setAttribute('aria-label',`${groupTitle(row.group)}，${row.label}，${row.owed?'负债 ':''}${exact(row.value)}`);
      if(host.children[i]!==node)host.insertBefore(node,host.children[i]||null);
    });
    for(const node of keep.values())node.remove();
  }
  function draw(shown=true){
    const seen=new Set();order=all();
    order.forEach((row,i)=>{
      seen.add(row.id);let node=nodes.get(row.id),fresh=!node;
      if(!node){const path=document.createElementNS('http://www.w3.org/2000/svg','circle');path.setAttribute('cx',CENTER);path.setAttribute('cy',CENTER);path.setAttribute('pathLength',360);path.dataset.worth=row.id;const thing=document.createElement('span');thing.dataset.worth=row.id;thing.innerHTML=symbol(row);node={arc:path,thing};nodes.set(row.id,node);arcs.append(path);things.append(thing);}
      node.arc.setAttribute('r',row.owed?OUTER:INNER);node.arc.setAttribute('class',`ring-arc is-${row.group}${i%2?' is-odd':''}${row.id===on?' is-on':''}`);node.arc.style.setProperty('--n',i);node.thing.style.setProperty('--n',i);
      if(fresh&&shown&&!calm()){arc(node,row,false);requestAnimationFrame(()=>requestAnimationFrame(()=>arc(node,row)));}else arc(node,row,shown);
    });
    for(const [id,node] of nodes)if(!seen.has(id)){node.arc.remove();node.thing.remove();nodes.delete(id);}
  }
  for(const host of [arcs,things,have,owe]){
    host.addEventListener('pointerover',event=>{const node=event.target.closest('[data-worth]');if(node&&event.pointerType==='mouse')set(node.dataset.worth);});
    host.addEventListener('pointerleave',event=>{if(event.pointerType==='mouse'&&!event.relatedTarget?.closest?.('[data-worth]'))set('');});
    host.addEventListener('click',event=>{const node=event.target.closest('[data-worth]');if(node)open(node.dataset.worth);});
  }
  for(const host of [have,owe]){host.addEventListener('focusin',event=>set(event.target.closest('[data-worth]')?.dataset.worth||''));host.addEventListener('focusout',()=>set(''));}
  return {
    show(rows,expanded=false){
      plan=ringLayout({above:foldRows(rows.above,7),below:foldRows(rows.below,5)});
      const ordered=(data,owed,total,limit)=>[...data].sort((a,b)=>b.value-a.value)
        .slice(0,expanded?data.length:limit).map(row=>({...row,owed,share:total?row.value/total:0}));
      const assets=ordered(rows.above,false,plan.up,3),debts=ordered(rows.below,true,plan.down,2);
      directory=new Map([...assets,...debts].map(row=>[row.id,row]));
      if(on)set('');
      draw();
      list(have,assets,Math.max(1,plan.up));list(owe,debts,Math.max(1,plan.down));
    },
    replay(){if(!plan||calm())return;draw(false);dial.classList.remove('is-arriving');void dial.offsetWidth;dial.classList.add('is-arriving');requestAnimationFrame(()=>requestAnimationFrame(()=>draw()));setTimeout(()=>dial.classList.remove('is-arriving'),1900);},
  };
}

import {calm,tick} from './motion.js?v=20270101.12';

// 卡包：平时叠着，只露出卡名和金额；点一张就把它抽出来，其余的收到后面。
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function cardStackHTML(cards){
  if(cards.length<2)return '';
  return `<section class="card-stack" data-card-stack aria-label="我的银行卡，点一张抽出来">${cards.map((card,i)=>`<article class="stack-card" data-stack="${i}" style="--from:${esc(card.from)};--to:${esc(card.to)}"><button type="button" class="stack-face" aria-expanded="false" aria-label="${esc(card.name)}，${esc(card.label)} ${esc(card.amount)}">${card.face}<span class="stack-shade"></span><span class="stack-top"><strong>${esc(card.name)}</strong><b>${esc(card.amount)}</b></span><span class="stack-foot"><small>${esc(card.tail)}</small><small>${esc(card.label)}</small></span></button></article>`).join('')}<div class="stack-actions" aria-live="polite"></div></section>`;
}
export function mountCardStack(root,cards){
  root?.__stack?.();
  if(!root)return;
  const items=[...root.querySelectorAll('.stack-card')],bar=root.querySelector('.stack-actions');
  let open=-1;
  const layout=()=>{
    const width=root.clientWidth;if(!width)return;
    const upright=width<620,w=upright?width:Math.min(330,width*.32),h=w/1.586,n=items.length;
    root.style.setProperty('--card-w',w+'px');root.style.setProperty('--card-h',h+'px');root.classList.toggle('is-upright',upright);
    if(upright){
      const peek=n>5?52:60;let row=0;
      items.forEach((item,i)=>{
        const y=open<0?i*peek:i===open?0:h+66+row++*17,scale=open>=0&&i!==open?1-(n-2-(row-1))*.018:1;
        item.style.transform=`translate3d(0,${y}px,0) scale(${scale})`;item.style.zIndex=i===open?1:i+2;
      });
      root.style.height=(open<0?(n-1)*peek+h:h+66+(n-2)*17+58)+'px';
      bar.style.transform=`translate(0,${h+14}px)`;
    }else{
      const spread=open<0?0:w+16,step=Math.min(w*.42,(width-w-spread)/Math.max(1,n-1));
      items.forEach((item,i)=>{const x=i*step+(open>=0&&i>open?w+16-step:0);item.style.transform=`translate3d(${x}px,${i===open?0:14}px,0) rotate(${open<0||i===open?0:(i<open?-1.2:1.2)}deg)`;item.style.zIndex=i+1;});
      root.style.height=h+14+(open<0?8:58)+'px';
      bar.style.transform=`translate(${Math.max(0,open)*step}px,${h+14}px)`;bar.style.width=w+'px';
    }
    items.forEach((item,i)=>{item.classList.toggle('is-open',i===open);item.querySelector('button').setAttribute('aria-expanded',String(i===open));});
    root.classList.toggle('has-open',open>=0);
  };
  const click=event=>{
    const hit=event.target.closest('.stack-card');if(!hit||!root.contains(hit))return;
    const i=Number(hit.dataset.stack);open=open===i?-1:i;tick(9);
    bar.innerHTML=open<0?'':cards[open].actions.map(([label,attrs])=>`<button type="button" class="secondary-button" ${attrs}>${esc(label)}</button>`).join('');
    layout();
  };
  root.addEventListener('click',click);
  const sizes=globalThis.ResizeObserver?new ResizeObserver(layout):null;sizes?.observe(root);
  if(calm())root.classList.add('is-calm');
  layout();window.requestAnimationFrame(()=>root.classList.add('is-live'));
  root.__stack=()=>{root.removeEventListener('click',click);sizes?.disconnect();root.__stack=null;};
}

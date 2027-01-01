import {collectionArt} from './collection-art.js?v=20270101.12';
import {financeDay,addFinanceDays} from './recurrence.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';
import {calm} from './motion.js?v=20270101.12';

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),hash=t=>[...String(t)].reduce((n,c)=>(n*31+c.codePointAt(0))>>>0,7);
// 布面颜色按书名定，同一本书每次都是同一个颜色。
const CLOTH=[['#2f4858','#f3ead8'],['#6d3b34','#f6e4cf'],['#3f5a45','#efe9d3'],['#b7853b','#2a1d0c'],['#4a3b5c','#efe3f3'],['#1f2125','#f0c98b'],['#d9cfba','#3a3226'],['#94502f','#fbe8d3'],['#5c6b73','#f4f1ea'],['#7b2f45','#f8e1dc']];
const size=book=>{const pages=Number(book.totalPages)||240,seed=hash(book.title);return {w:clamp(Math.round(18+pages/15),25,62),h:172+seed%34};};
const day=v=>`${Number(v.slice(5,7))} 月 ${Number(v.slice(8))} 日`;
const between=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/86400000);
export function bookPace(book,today=financeDay(),page=Number(book.currentPage)||0){
  const total=Number(book.totalPages)||0,spent=book.startedAt?between(book.startedAt,today):0;
  if(!total||!page||spent<1)return null;
  const perDay=page/spent;return {perDay,end:page>=total?today:addFinanceDays(today,Math.ceil((total-page)/perDay))};
}
const coverSrc=(book,pv='')=>{
  if(/^(https?:|\/)/.test(String(book.poster||'')))return book.poster;
  const v=pv?`&pv=${encodeURIComponent(pv)}`:'';
  return book.doubanID?`/api/poster?id=${encodeURIComponent(book.doubanID)}&type=book${v}`:`/api/poster?type=book&title=${encodeURIComponent(book.title||'')}${v}`;
};
const cover=(book,showCover,{eager=false,posterVersion=''}={})=>`<span class="bk-cover">${collectionArt(book.title,'book')}<strong>${esc(book.title)}</strong><em>${esc(book.author||'')}</em>${showCover&&book.title?`<img ${eager?`src="${esc(coverSrc(book,posterVersion))}" fetchpriority="high"`:`data-cover-src="${esc(coverSrc(book,posterVersion))}"`} alt="" decoding="async">`:''}</span>`;
const vars=book=>{const [ink,title]=CLOTH[hash(book.title)%CLOTH.length],{w,h}=size(book);return `--w:${w}px;--h:${h}px;--c:${ink};--t:${title}`;};
const spine=(book,{showCover,posterVersion,selected,index})=>`<button type="button" class="bk-book" data-book="${esc(book.id)}" data-record-card="${esc(book.id)}" aria-expanded="${selected===book.id}" aria-label="${esc(book.title)}${book.author?'，'+esc(book.author):''}" style="${vars(book)};--i:${Math.min(index,30)}"><span class="bk-body"><span class="bk-spine"><b>${esc(book.title)}</b></span>${cover(book,showCover,{eager:selected===book.id,posterVersion})}</span></button>`;
const stars=(book,edit)=>`<div class="bk-stars" role="group" aria-label="我的评分">${[1,2,3,4,5].map(n=>`<button type="button" data-book-star="${n}" aria-label="${n} 星" aria-pressed="${Math.round(Number(book.rating)||0)>=n}"${edit?'':' disabled'}>★</button>`).join('')}</div>`;

function reading(book,{showCover,posterVersion,edit}){
  const total=Number(book.totalPages)||0,page=Number(book.currentPage)||0,pace=bookPace(book);
  return `<article class="bk-now" data-book-now="${esc(book.id)}" data-record-card="${esc(book.id)}" style="${vars(book)}"><button type="button" class="bk-stand" data-book="${esc(book.id)}" aria-label="查看${esc(book.title)}">${cover(book,showCover,{eager:true,posterVersion})}<i></i></button>
    <div class="bk-now-copy"><h3>${esc(book.title)}</h3><p>${esc([book.author,book.category].filter(Boolean).join('，')||'作者未填')}</p>
      ${total?`<div class="bk-track" style="--p:${(page/total*100).toFixed(2)}%"><input type="range" min="0" max="${total}" value="${page}" data-book-page aria-label="读到第几页"${edit?'':' disabled'}></div>
        <div class="bk-page"><label>读到第 <input type="number" min="0" max="${total}" value="${page}" data-book-page-number aria-label="页数"${edit?'':' disabled'}> 页</label><span>共 ${total} 页</span><output>${pace?`照这个速度，${day(pace.end)}读完`:'拖动书签记进度'}</output></div>`:'<div class="bk-page"><span>补上总页数，就能拖书签记进度</span></div>'}
      ${edit?`<div class="bk-do">${total?'<button type="button" class="primary-button" data-book-save hidden>记下</button>':''}<button type="button" class="secondary-button" data-book-status="completed">读完了</button><button type="button" class="secondary-button" data-book-status="paused">先放一放</button><button type="button" class="link-button" data-life-edit="book" data-life-id="${esc(book.id)}">编辑</button></div>`:''}</div></article>`;
}
function detail(book,{showCover,posterVersion,edit}){
  const facts=[['页数',book.totalPages?book.totalPages+' 页':''],['读完',book.finishedAt&&day(book.finishedAt)],['用了',book.startedAt&&book.finishedAt?Math.max(1,between(book.startedAt,book.finishedAt))+' 天':''],['豆瓣',Number(book.doubanRating)>0?Number(book.doubanRating).toFixed(1):''],['分类',book.category]].filter(([,v])=>v);
  const act=(status,label,main='')=>`<button type="button" class="${main?'primary':'secondary'}-button" data-book-status="${status}">${label}</button>`;
  return `<section class="bk-detail" data-book-detail="${esc(book.id)}" style="${vars(book)}"><div class="bk-stand" aria-hidden="true">${cover(book,showCover,{eager:true,posterVersion})}<i></i></div><div class="bk-detail-copy"><h3 tabindex="-1">${esc(book.title)}</h3><p>${esc(book.author||'作者未填')}</p>
    ${book.status==='completed'?stars(book,edit):''}${facts.length?`<dl>${facts.map(([k,v])=>`<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`:''}${book.notes?`<blockquote>${esc(book.notes)}</blockquote>`:''}
    ${edit?`<div class="bk-do">${book.status==='planned'?act('reading','开始读','main'):book.status==='paused'?act('reading','接着读','main')+act('completed','读完了'):book.status==='completed'?act('reading','再读一遍'):''}<button type="button" class="secondary-button" data-life-edit="book" data-life-id="${esc(book.id)}">编辑</button><button type="button" class="link-button" data-life-archive="book" data-life-id="${esc(book.id)}">${book.status==='archived'?'放回架上':'归档'}</button></div>`:''}</div>
    <button type="button" class="close-button" data-book-close aria-label="收起">×</button></section>`;
}
const LIMIT=60;
function listItem(book,opts){
  const id=esc(book.id);
  const current=Number(book.currentPage)||0,total=Number(book.totalPages)||0;
  const label=book.status==='completed'?[book.finishedAt||'已读',total?total+' 页':''].filter(Boolean).join(' · '):
    book.status==='paused'||book.status==='reading'?`${current}${total?' / '+total:''} 页`:book.status==='archived'?'已归档':'想读';
  return `<button type="button" class="bk-line" data-book="${id}" data-record-card="${id}" aria-expanded="${opts.selected===book.id}" style="${vars(book)}">
    <i aria-hidden="true"></i><span><strong>${esc(book.title)}</strong><small>${esc([book.author,book.category].filter(Boolean).join(' · '))}</small></span>
    <span>${book.rating>0&&book.status==='completed'?`<b>★ ${Number(book.rating).toFixed(1)}</b>`:''}<small>${esc(label)}</small></span>
    ${uiIcon('chevron')}</button>`;
}
function pileItem(book,index,selected){
  return `<button type="button" data-book="${esc(book.id)}" data-record-card="${esc(book.id)}" aria-expanded="${selected===book.id}" style="${vars(book)};--i:${index};--x:${hash(book.title)%26-13}px;--l:${230+hash(book.title)%70}px"><b>${esc(book.title)}</b><span>${esc(book.author||'')}</span></button>`;
}
function board(key,title,note,books,opts,kind=''){
  if(!books.length)return '';
  const wish=kind==='wish';
  const limit=opts.list?40:wish?14:LIMIT;
  const selectedIndex=books.findIndex(b=>b.id===opts.selected);
  const pages=Math.ceil(books.length/limit);
  const page=selectedIndex>=0?Math.floor(selectedIndex/limit):clamp(opts.pages[key]||0,0,pages-1);
  const shown=books.slice(page*limit,(page+1)*limit),open=books[selectedIndex];
  const pager=pages>1?`<nav class="bk-pager" aria-label="${esc(title)}分页">
    <button type="button" class="secondary-button" data-bk-section="${key}" data-bk-index="${page-1}" ${!page?'disabled':''}>上一页</button>
    <span>${page+1} / ${pages}</span>
    <button type="button" class="secondary-button" data-bk-section="${key}" data-bk-index="${page+1}" ${page+1===pages?'disabled':''}>下一页</button></nav>`:'';
  const draw=wish&&books.length>1?`<button type="button" class="secondary-button" data-book-draw>${uiIcon('sparkles')}帮我抽一本</button>`:'';
  const items=opts.list?shown.map(b=>listItem(b,opts)+(b===open?detail(b,opts):'')).join(''):
    shown.map((book,index)=>wish?pileItem(book,index,opts.selected):spine(book,{...opts,index})).join('');
  return `<section class="bk-row${kind?' is-'+kind:''}" data-bk-group="${key}">
    <header><h3>${esc(title)}</h3><span>${esc(note)}</span>${draw}${pager}</header>
    <div class="${opts.list?'bk-lines':wish?'bk-pile':'bk-shelf'}">${items}</div>${open&&!opts.list?detail(open,opts):''}</section>`;
}
export function bookshelfHTML(books,{showCover=true,posterVersion='',selected='',edit=true,list=false,pages={}}={}){
  const of=status=>books.filter(b=>b.status===status),recent=(a,b)=>String(b.finishedAt||b.updatedAt||'').localeCompare(String(a.finishedAt||a.updatedAt||''));
  const opts={showCover,posterVersion,selected,edit,list,pages};
  const now=of('reading'),done=of('completed').sort(recent),wish=of('planned').sort(recent),years=new Map();
  for(const book of done){
    const year=/^\d{4}-/u.test(book.finishedAt)?book.finishedAt.slice(0,4):'';
    if(!years.has(year))years.set(year,[]);
    years.get(year).push(book);
  }
  const pageSum=list=>list.reduce((n,b)=>n+(Number(b.totalPages)||0),0);
  return `<div class="bk">${now.length?`<section class="bk-desk" aria-label="正在读">${now.map(book=>reading(book,opts)).join('')}</section>`:''}
    ${[...years].map(([year,items])=>board(year||'undated',year?year+' 年读过':'读过，没记日期',`${items.length} 本${pageSum(items)?`，${pageSum(items).toLocaleString('zh-CN')} 页`:''}`,items,opts)).join('')}
    ${board('planned','想读',wish.length+' 本',wish,opts,'wish')}
    ${board('paused','先放一放',of('paused').length+' 本',of('paused').sort(recent),opts,'quiet')}
    ${board('archived','归档',of('archived').length+' 本',of('archived').sort(recent),opts,'quiet')}</div>`;
}


export function createBookshelfUI({root,getState,getWishlist,afterSave,commit,notify,render}){
  let selected='',pages={};
  const book=id=>(getState().books||[]).find(row=>row.id===id);
  const redraw=async change=>{const y=window.scrollY;await change?.();render();window.scrollTo(0,y);};
  async function save(row,patch,message){
    try{await commit({...row,...patch,recordType:'book'});if(patch.status)afterSave?.(patch.status);if(message)notify(message);return true;}catch(error){notify(error.message,'error');return false;}
  }
  function preview(card,page){
    const row=book(card.dataset.bookNow),total=Number(row.totalPages),value=clamp(Math.round(page)||0,0,total),pace=bookPace(row,financeDay(),value);
    card.querySelector('.bk-track').style.setProperty('--p',(value/total*100).toFixed(2)+'%');card.querySelector('[data-book-page]').value=value;const number=card.querySelector('[data-book-page-number]');if(document.activeElement!==number)number.value=value;
    card.querySelector('output').textContent=value>=total?'读到最后一页了':pace?`照这个速度，${day(pace.end)}读完`:'拖动书签记进度';
    const button=card.querySelector('[data-book-save]');button.hidden=value===(Number(row.currentPage)||0);button.textContent=value>=total?'读完了，放上书架':`记下第 ${value} 页`;return value;
  }
  const show=(id,focus=true)=>{
    selected=selected===id?'':id;redraw();const panel=root.querySelector('[data-book-detail]');if(!panel)return;
    if(!calm())panel.animate([{opacity:0,transform:'translateY(-12px)'},{opacity:1,transform:'none'}],{duration:420,easing:'cubic-bezier(.16,1,.3,1)'});
    panel.scrollIntoView({block:'nearest',behavior:calm()?'auto':'smooth'});if(focus)panel.querySelector('h3').focus({preventScroll:true});
  };
  const loadCover=node=>{const img=node?.querySelector('img[data-cover-src]');if(!img)return;img.src=img.dataset.coverSrc;delete img.dataset.coverSrc;};
  root.addEventListener('pointerover',event=>{const item=event.target.closest?.('.bk-book');if(item)loadCover(item);});
  root.addEventListener('focusin',event=>{const item=event.target.closest?.('.bk-book');if(item)loadCover(item);});
  root.addEventListener('input',event=>{if(event.target.matches('[data-book-page],[data-book-page-number]'))preview(event.target.closest('[data-book-now]'),event.target.value);});
  root.addEventListener('keydown',event=>{if(event.key==='Enter'&&event.target.matches('[data-book-page-number]'))event.target.closest('[data-book-now]').querySelector('[data-book-save]').click();if(event.key==='Escape'&&selected&&event.target.closest('[data-book-detail]')){const id=selected;show(id,false);root.querySelector(`[data-book="${CSS.escape(id)}"]`)?.focus();}});
  root.addEventListener('click',async event=>{
    const at=s=>event.target.closest(s);let node;
    if(at('[data-book-save]')){const card=at('[data-book-now]'),row=book(card.dataset.bookNow),page=preview(card,card.querySelector('[data-book-page]').value),end=page>=Number(row.totalPages);if(await save(row,end?{status:'completed',currentPage:page,finishedAt:financeDay()}:{currentPage:page,startedAt:row.startedAt||financeDay()},end?`《${row.title}》读完了`:`读到第 ${page} 页`)){if(end)selected=row.id;redraw();}return;}
    if(node=at('[data-book-status]')){
      const id=(at('[data-book-now]')?.dataset.bookNow)||(at('[data-book-detail]')?.dataset.bookDetail),row=book(id),status=node.dataset.bookStatus,today=financeDay();
      const patch={completed:{status,finishedAt:today,startedAt:row.startedAt||''},reading:{status,startedAt:row.status==='paused'?row.startedAt||today:today,finishedAt:'',...(row.status==='completed'?{currentPage:0}:{})},paused:{status}}[status];
      if(await save(row,patch,{completed:`《${row.title}》读完了`,reading:'放到手边了',paused:'先放一放'}[status])){selected=status==='completed'?id:'';redraw();if(status==='reading')root.querySelector('.bk-desk')?.scrollIntoView({block:'nearest',behavior:calm()?'auto':'smooth'});}return;
    }
    if(node=at('[data-book-star]')){const row=book(at('[data-book-detail]').dataset.bookDetail),n=Number(node.dataset.bookStar);if(await save(row,{rating:Math.round(Number(row.rating)||0)===n?0:n}))redraw();return;}
    if(at('[data-book-close]')){const id=selected;show(id,false);root.querySelector(`[data-book="${CSS.escape(id)}"]`)?.focus({preventScroll:true});return;}
    if(node=at('[data-bk-index]')){
      const key=node.dataset.bkSection;
      pages[key]=Number(node.dataset.bkIndex);selected='';render();
      const board=root.querySelector(`[data-bk-group="${CSS.escape(key)}"]`);
      board?.querySelector('[data-book]')?.focus({preventScroll:true});
      board?.scrollIntoView({block:'start'});return;
    }
    if(node=at('[data-book-draw]')){
      const all=getWishlist?.()||getState().books.filter(b=>b.status==='planned');
      const pick=all[Math.floor(Math.random()*all.length)];
      if(!pick)return;
      selected='';show(pick.id);
      const bookNode=root.querySelector(`[data-book="${CSS.escape(pick.id)}"]`);
      if(bookNode&&!calm())bookNode.animate([{translate:'0'},{translate:'10px 0'},{translate:'0'}],{duration:400});
      return;
    }
    if(node=at('[data-book]')){const id=node.dataset.book;if(at('.bk-desk')){root.querySelector(`[data-book-now="${CSS.escape(id)}"] [data-book-page]`)?.focus();return;}show(id);}
  });
  return {selected:()=>selected,pages:()=>pages,reset(){selected='';pages={};}};
}

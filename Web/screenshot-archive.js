import {activityEmpty} from './activity-tools.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';

const esc=text=>String(text??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const base='/api/v1/possession-screenshots';
const date=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
const price=new Intl.NumberFormat('zh-CN',{style:'currency',currency:'CNY'});
const filters={all:'全部',pending:'待处理',ledger:'收支',goods:'待买',place:'想去'};
const modes={expense:'付款凭证',income:'收款凭证',place:'想去地点',goods:'待买物品',unknown:'图片'};

export function photoStatus(row){
  if(row.missing||row.ledgerStatus==='removed')return ['原记录已移除'];
  if(row.status==='ledger'){
    if(row.ledgerStatus==='pending')return ['待确认','在钉钉打开「待确认」选择账户或修改草稿。'];
    if(row.ledgerStatus==='recorded')return ['已入账'];
    if(row.ledgerStatus==='cancelled')return ['已取消'];
  }
  if(row.status==='review')return ['待核对','在钉钉打开「待处理图片」继续核对。'];
  if(row.batchCount&&row.status==='stored')return ['已归档'];
  if(row.status==='stored')return [row.purchaseStatus==='planned'||!row.purchaseStatus?'已加入待买':'已购入'];
  if(row.status==='trip')return [row.tripTitle?'行程候选':'已收藏到想去'];
  if(['needs_name','retry'].includes(row.status))return ['待补名称','补充名称后可加入待买清单。'];
  return ['已存档'];
}
export function photoHTML(row,readOnly,categories=[]){
  if(!/^shot-[a-f0-9]{48}$/.test(row.id))return '';
  const url=base+'/'+row.id,[state,guide]=photoStatus(row);
  const mode=Object.hasOwn(modes,row.mode)?row.mode:row.status==='trip'?'place':'goods';
  const title=row.name||(row.choices>1?row.choices+(mode==='place'?' 个候选地点':' 个候选物品'):mode==='unknown'?'待选择用途':'待补名称');
  const id=row.id;
  const writable=!readOnly&&mode==='goods'&&['needs_name','retry'].includes(row.status);
  const when=Number.isFinite(Date.parse(row.at))?date.format(new Date(row.at)):'';
  const details=mode==='place'?[row.batchCount&&row.batchCount+' 处地点',row.city,row.tripTitle&&'行程 · '+row.tripTitle]:
    mode==='goods'?[row.batchCount?row.batchCount+' 件物品':row.choices?'':row.category,
      row.price==null&&!row.batchCount&&row.name&&'价格待补']:[row.category,row.date&&'交易日 '+row.date];
  const links=(row.linkedTargets||[]).map(target=>mode==='place'
    ?`<a class="link-button" href="#travel?trip=${encodeURIComponent(target.id)}">${esc(target.name||'查看行程')}${uiIcon('chevron')}</a>`
    :`<button class="link-button" type="button" data-open-possession="${esc(target.id)}">${esc(target.name||'查看物品')}${uiIcon('chevron')}</button>`);
  const money=Number.isFinite(row.price)&&row.price>0&&(mode==='goods'||mode==='expense'||mode==='income')?
    (mode==='goods'?'标价 ':'')+price.format(row.price):'';
  return `<article class="shot-item"><div class="screenshot-row">
    <a class="screenshot-thumb" href="${url}" target="_blank" rel="noopener" aria-label="查看${esc(title)}的原图"><img src="${url}" alt="" loading="lazy" decoding="async"></a>
    <div class="screenshot-body">
      <div class="screenshot-meta"><span>${modes[mode]}</span><span class="screenshot-state${guide?' is-pending':''}">${state}</span>${when?`<time datetime="${esc(row.at)}">${when}</time>`:''}</div>
      <div class="screenshot-title"><strong>${esc(title)}</strong>${money?`<b>${money}</b>`:''}</div>
      ${details.some(Boolean)?`<small>${esc(details.filter(Boolean).join(' · '))}</small>`:''}
      ${links.length?`<div class="shot-targets">${links.join('')}</div>`:''}
      ${guide?`<small class="screenshot-guide">${esc(guide)}</small>`:''}
    </div>
    <div class="screenshot-actions">
      ${row.possessionID?`<button type="button" class="link-button" data-open-possession="${esc(row.possessionID)}">查看物品</button>`:''}
      ${row.recordId?`<button type="button" class="link-button" data-log-id="${esc(row.recordId)}">查看流水</button>`:''}
      ${row.tripID?`<a class="link-button" href="#travel?trip=${encodeURIComponent(row.tripID)}">查看行程</a>`:''}
      ${writable?`<button class="secondary-button" type="button" data-review-shot aria-expanded="false">核对商品</button>`:''}
      <a class="screenshot-open" href="${url}" target="_blank" rel="noopener">查看原图</a>
      ${readOnly?'':`<button class="screenshot-remove" data-remove-screenshot="${row.id}" type="button">移除原图</button>`}
    </div>
    </div>
    ${writable?`<form class="shot-review" data-confirm-shot="${id}" hidden>
      <label>商品名称<input name="name" required minlength="2" maxlength="80" placeholder="填写图中的商品名" autocomplete="off"></label>
      <label>分类<select name="category">${categories.map(name=>`<option>${esc(name)}</option>`).join('')}</select></label>
      <label>参考价（元）<input name="price" inputmode="decimal" maxlength="11" placeholder="选填"></label>
      <button class="primary-button" type="submit">${uiIcon('plus')}加入待买清单</button>
      <small role="status">保存到愿景的购物清单。实际购买后再登记支出。</small></form>`:''}
    </article>`;
}

export function createScreenshotArchive({getUser,isReady,onExpired,confirmAction,notify,onRecorded}){
  const list=document.querySelector('#screenshot-archive-items'),status=document.querySelector('#screenshot-archive-status');
  const more=document.querySelector('#screenshot-archive-more'),fresh=document.querySelector('#screenshot-archive-refresh');
  const tabs=document.querySelector('#screenshot-archive-filters');
  let owner='',revision=0,next=null,filter='all';
  async function api(path,options){
    const response=await fetch(base+path,{cache:'no-store',...options});
    if(response.status===401)onExpired();
    const data=await response.json();
    if(!response.ok)throw Error(data.error||'无法读取图片存档。');
    return data;
  }
  function updateTabs(counts){
    if(!tabs)return;
    tabs.hidden=!counts?.all;
    if(tabs.hidden)return;
    if(!tabs.children.length)tabs.innerHTML=Object.entries(filters).map(([key,label])=>
      `<button type="button" data-filter="${key}">${label}<span></span></button>`).join('');
    for(const button of tabs.children){
      const key=button.dataset.filter;
      button.setAttribute('aria-pressed',String(filter===key));
      button.querySelector('span').textContent=counts[key]??0;
    }
  }
  async function load(append=false){
    if(!owner)return;
    const check=++revision;
    status.textContent='正在读取…';more.disabled=true;fresh.disabled=true;
    list.setAttribute('aria-busy','true');
    try{
      const params=new URLSearchParams({filter});
      if(append)params.set('offset',next);
      const data=await api('?'+params);
      if(revision!==check)return;
      next=data.next;
      updateTabs(data.counts);
      const html=data.items.map(row=>photoHTML(row,getUser()?.sharedRole==='read',data.categories)).join('');
      if(append)list.insertAdjacentHTML('beforeend',html);else list.innerHTML=html;
      more.hidden=next===null;
      if(!list.childElementCount)list.innerHTML=activityEmpty('screenshots',{filtered:filter!=='all'});
      status.textContent='';
    }catch(error){if(revision===check)status.textContent=error.message;}
    finally{if(revision===check){more.disabled=false;fresh.disabled=false;list.setAttribute('aria-busy','false');}}
  }
  fresh.onclick=()=>load();
  more.onclick=()=>load(true);
  tabs?.addEventListener('click',event=>{
    const target=event.target.closest('button')?.dataset.filter;
    if(!Object.hasOwn(filters,target)||filter===target)return;
    filter=target;next=null;more.hidden=true;list.replaceChildren();
    for(const button of tabs.children)button.setAttribute('aria-pressed',String(button.dataset.filter===target));
    load();
  });
  list.addEventListener('submit',async event=>{
    const form=event.target.closest('[data-confirm-shot]');
    if(!form)return;
    event.preventDefault();
    const active=owner;
    const save=form.querySelector('button[type=submit]');
    if(!active||save.disabled||getUser()?.sharedRole==='read')return;
    save.disabled=true;
    const feedback=form.querySelector('[role=status]');
    feedback.textContent='正在加入待买清单…';
    try{
      await api('/'+encodeURIComponent(form.dataset.confirmShot),{method:'POST',headers:{'content-type':'application/json'},
        body:JSON.stringify(Object.fromEntries(new FormData(form)))});
      if(active!==owner)return;
      notify('已加入购物愿望，尚未产生支出');
      await load();
      if(active===owner)await onRecorded();
    }catch(error){
      if(active===owner){feedback.textContent=error.message;save.disabled=false;}
    }
  });
  list.addEventListener('click',async event=>{
    if(event.target.closest('[data-history-reset]')){filter='all';load();return;}
    const edit=event.target.closest('[data-review-shot]');
    if(edit){
      const form=edit.closest('.shot-item').querySelector('form');
      form.hidden=!form.hidden;edit.textContent=form.hidden?'核对商品':'收起';
      edit.setAttribute('aria-expanded',String(!form.hidden));
      if(!form.hidden)form.elements.name.focus();return;
    }
    const button=event.target.closest('[data-remove-screenshot]');
    if(!button||!owner||getUser()?.sharedRole==='read')return;
    const active=owner;
    if(!await confirmAction({title:'移除这张原图？',text:'移除后无法再从图片存档核对。已生成的记账草稿、流水、物品和行程都会保留。',confirmLabel:'移除原图'}))return;
    if(owner!==active)return;
    button.disabled=true;
    try{await api('/'+encodeURIComponent(button.dataset.removeScreenshot),{method:'DELETE'});if(owner===active){await load();if(owner===active)await onRecorded?.();}}
    catch(error){if(owner===active){status.textContent=error.message;button.disabled=false;}}
  });
  return {render(active){
    const current=active&&isReady()?getUser()?.id||'':'';
    if(current===owner){
      if(active&&!current)status.textContent='连接服务器并登录后即可查看。';
      return;
    }
    owner=current;revision++;filter='all';next=null;list.replaceChildren();more.hidden=true;status.textContent='';
    if(tabs){tabs.hidden=true;tabs.replaceChildren();}
    if(owner)load();
  }};
}

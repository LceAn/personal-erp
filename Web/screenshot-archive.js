const esc=text=>String(text??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const base='/api/v1/possession-screenshots';
const date=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
const price=new Intl.NumberFormat('zh-CN',{style:'currency',currency:'CNY'});
export function createScreenshotArchive({getUser,isReady,onExpired,confirmAction}){
  const list=document.querySelector('#screenshot-archive-items'),status=document.querySelector('#screenshot-archive-status');
  const more=document.querySelector('#screenshot-archive-more'),fresh=document.querySelector('#screenshot-archive-refresh');
  let owner='',revision=0,next=null;
  async function api(path,options){
    const response=await fetch(base+path,{cache:'no-store',...options});
    if(response.status===401)onExpired();
    const data=await response.json();
    if(!response.ok)throw Error(data.error||'无法读取截图存档。');
    return data;
  }
  async function load(append=false){
    if(!owner)return;
    const check=++revision;
    status.textContent='正在读取…';more.disabled=true;fresh.disabled=true;
    try{
      const data=await api(append?'?offset='+next:'');
      if(revision!==check)return;
      next=data.next;
      const html=data.items.map(row=>{
        const url=base+'/'+esc(row.id);
        return `<article class="screenshot-row"><a class="screenshot-thumb" href="${url}" target="_blank" rel="noopener" aria-label="查看原图"><img src="${url}" alt="" loading="lazy"></a><div><strong>${esc(row.name||'待核对截图')}</strong><small>${date.format(new Date(row.at))} · ${row.status==='stored'?row.price==null?'价格待补':price.format(row.price):'待补商品名'}</small>${row.status==='stored'?'':`<small>在钉钉回复「待买 ${esc(row.id)} 物品名」</small>`}</div><div class="screenshot-actions"><a class="link-button" href="${url}" target="_blank" rel="noopener">查看原图</a>${getUser()?.sharedRole==='read'?'':`<button class="link-button danger-text" data-remove-screenshot="${esc(row.id)}" type="button">移除原图</button>`}</div></article>`;
      }).join('');
      if(append)list.insertAdjacentHTML('beforeend',html);else list.innerHTML=html;
      more.hidden=next===null;
      status.textContent=list.children.length?'':'暂无截图档案。';
    }catch(error){if(revision===check)status.textContent=error.message;}
    finally{if(revision===check){more.disabled=false;fresh.disabled=false;}}
  }
  fresh.onclick=()=>load();
  more.onclick=()=>load(true);
  list.addEventListener('click',async event=>{
    const button=event.target.closest('[data-remove-screenshot]');
    if(!button||!owner)return;
    const active=owner;
    if(!await confirmAction({title:'移除原始截图',text:'这会从存档删除原图。已登记的待买物品会保留。',confirmLabel:'移除原图'}))return;
    if(owner!==active)return;
    button.disabled=true;
    try{await api('/'+encodeURIComponent(button.dataset.removeScreenshot),{method:'DELETE'});if(owner===active)load();}
    catch(error){if(owner===active){status.textContent=error.message;button.disabled=false;}}
  });
  return {render(active){
    const current=active&&isReady()?getUser()?.id||'':'';
    if(current===owner)return;
    owner=current;revision++;list.replaceChildren();more.hidden=true;status.textContent='';
    if(owner)load();
  }};
}

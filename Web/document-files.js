import {language} from './locale.js?v=20270101.12';
import {t} from './ui-copy.js?v=20270101.12';
import {documentPage,exportReview,inspector,viewer,maskedNumber} from './document-archive.js?v=20270101.12';
import {catalog,catalogCSV,exportInfo,initialCatalog,resumeText} from './document-catalog.js?v=20270101.12';
import {icon} from './document-art.js?v=20270101.12';
import {financeDay} from './recurrence.js?v=20270101.12';

const endpoint='/api/document-files';
const post=data=>({method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)});
async function request(path='',opts={}){
  const response=await fetch(endpoint+path,{cache:'no-store',...opts});
  if(!response.ok){
    const data=await response.json().catch(()=>null);
    throw Error(data?.error||'凭证服务不可用，请检查连接后重试');
  }
  return path==='/export'?response.blob():response.json();
}
function readFile(file){
  return new Promise((resolve,reject)=>{
    const r=new FileReader();
    r.onerror=()=>reject(Error('无法读取文件'));
    r.onload=()=>resolve(r.result.split(',')[1]);
    r.readAsDataURL(file);
  });
}
async function prepare(file){
  if(!file.size||file.size>20*1024*1024)throw Error('请选择非空且不超过 20 MB 的文件');
  const item={name:file.name,data:await readFile(file)};
  if(/\.pdf$/i.test(file.name))return item;
  const temp=URL.createObjectURL(file);
  try{
    const image=new Image();image.src=temp;await image.decode();
    const jpeg=(bound,quality)=>{
      const ratio=Math.min(1,bound/Math.max(image.naturalWidth,image.naturalHeight));
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      return canvas.toDataURL('image/jpeg',quality).split(',')[1];
    };
    item.thumb=jpeg(520,.8);
    if(/\.hei[cf]$/i.test(file.name))item.preview=jpeg(1800,.82);
  }catch{
    // Keep original HEIC bytes even where this browser cannot decode them.
    if(!/\.hei[cf]$/i.test(file.name))throw Error('图片无法打开，请检查文件');
  }finally{URL.revokeObjectURL(temp);}
  return item;
}

// Keep presentation state scoped to the current ledger. Never persist search terms or revealed numbers.
export function createDocumentFiles({context,edit,archive,confirm,notify,copy,download,defaults,remember}){
  const root=document.querySelector('#documents-content'),dialog=document.querySelector('#document-file-dialog');
  const rows=()=>context().state.documents||[],find=id=>rows().find(r=>r.id===id);
  const readOnly=()=>context().user?.sharedRole==='read';
  const selected=new Set(),attachments=id=>files.get(id)||[];
  let scope='',epoch=0,files=new Map(),error='',loaded=0,loading=false,busy=false,generation=0;
  let f=initialCatalog(),selecting=false,compact=false,mode='',backToDetail=false,revealed='',pending='',focusID='',model;
  let zoom=1,rotation=0,numberTimer,progress='';
  const key=()=>{const {user,online}=context();return online&&user?.id?[user.id,!!user.sharedLedger,user.sharedRole].join('/') : '';};
  const valid=token=>token===epoch&&!!scope&&scope===key();
  const options=()=>({files,selected,selecting,compact,preview:f.preview,revealed,readOnly:readOnly(),
    offline:!scope,loading,error,ready:!!scope&&!!loaded&&!error,detail:backToDetail});
  const selectedRows=()=>[...selected].map(find).filter(Boolean);
  const getModel=()=>catalog(rows(),f,options());
  function reset(settings=defaults()){
    f=initialCatalog(settings);revealed='';selected.clear();selecting=false;
  }
  function close(){
    mode='';backToDetail=false;
    if(dialog.open)dialog.close();
    dialog.replaceChildren();
    if(compact||f.layout==='grid')revealed='';
  }
  function clear(){
    epoch++;generation++;scope='';files.clear();loaded=0;loading=false;model=null;pending='';focusID='';
    clearTimeout(numberTimer);error='';busy=false;progress='';close();reset();root.replaceChildren();
  }
  function syncScope(){
    if(scope!==key()){clear();scope=key();}
  }
  function leave(){
    close();reset();pending='';focusID='';model=null;clearTimeout(numberTimer);
    root.replaceChildren();
  }
  async function refresh(force=false){
    if(!scope||(loading&&!force))return;
    const token=epoch,version=++generation;
    loading=true;
    try{
      const response=await request();
      if(!valid(token)||version!==generation)return;
      const next=new Map();
      for(const file of response.files){
        if(!next.has(file.documentID))next.set(file.documentID,[]);
        next.get(file.documentID).push(file);
      }
      files=next;loaded=Date.now();error='';
    }catch(e){if(valid(token)&&version===generation)error=e.message;}
    finally{
      if(valid(token)&&version===generation){
        loading=false;
        if(!busy&&context().active)paint({modal:mode!=='viewer'});
      }
    }
  }
  function message(text,bad=false){
    const slot=dialog.open?dialog.querySelector('[data-da-message]'):null;
    if(slot){
      slot.textContent=text;slot.hidden=!text;slot.classList.toggle('is-error',bad);
    }else if(text)notify(text,bad?'error':undefined);
  }
  function lock(value){
    busy=value;
    for(const node of [root,dialog]){
      node.setAttribute('aria-busy',String(value));
      for(const el of node.querySelectorAll('[data-df],input,select')){
        if(value&&!el.disabled){el.dataset.daLocked='';el.disabled=true;}
        if(!value&&el.hasAttribute('data-da-locked')){delete el.dataset.daLocked;el.disabled=false;}
      }
    }
  }
  function fit(){
    const box=dialog.querySelector('.da-lightbox'),img=box?.querySelector('img');
    if(!img?.naturalWidth||!img.naturalHeight)return;
    const turn=rotation%180!==0;
    const w=turn?img.naturalHeight:img.naturalWidth,h=turn?img.naturalWidth:img.naturalHeight;
    const scale=Math.min((box.clientWidth-24)/w,(box.clientHeight-24)/h)*zoom;
    Object.assign(img.parentElement.style,{width:Math.round(w*scale)+'px',height:Math.round(h*scale)+'px'});
    Object.assign(img.style,{width:Math.round(img.naturalWidth*scale)+'px',height:Math.round(img.naturalHeight*scale)+'px',transform:`translate(-50%, -50%) rotate(${rotation}deg)`});
    box.scrollLeft=(box.scrollWidth-box.clientWidth)/2;
    box.scrollTop=(box.scrollHeight-box.clientHeight)/2;
    dialog.querySelector('[data-df=fit]').textContent=Math.round(zoom*100)+'%';
    dialog.querySelector('[data-df=smaller]').disabled=zoom<=.5;
    dialog.querySelector('[data-df=larger]').disabled=zoom>=4;
  }
  function show(next){
    if(!next)return;
    if(!model.current&&next!=='review'||next==='review'&&!selected.size){close();return;}
    if(next==='viewer'&&!model.originals[model.page]){close();return;}
    if(next==='viewer'&&mode!=='viewer')backToDetail=mode==='detail';
    mode=next;
    const v=options(),wasOpen=dialog.open,oldFocus=dialog.querySelector(':focus')?.dataset.df;
    const content=mode==='review'?exportReview(selectedRows(),v):mode==='viewer'?viewer(model,v):inspector(model,v,true);
    dialog.dataset.daMode=mode;
    dialog.innerHTML=content+'<p role="status" data-da-message hidden></p>';
    if(!wasOpen)dialog.showModal();
    if(mode==='viewer'){zoom=1;rotation=0;fit();}
    const focus=[...dialog.querySelectorAll('[data-df]')].find(el=>el.dataset.df===oldFocus&&!el.disabled);
    (focus||dialog.querySelector('[data-df=close]'))?.focus({preventScroll:true});
    if(progress)message(progress);
  }
  function back(){
    if(busy)return;
    if(mode==='viewer'&&backToDetail){
      backToDetail=false;show('detail');
    }else close();
  }
  const rowNode=id=>[...root.querySelectorAll('.da-item')].find(el=>el.dataset.documentId===id);
  function updateFocus(id,keyboard=false){
    const el=rowNode(id);
    if(!el)return;
    if(keyboard)el.focus({preventScroll:true});
    const box=el.closest('.da-scroll');
    const rect=el.getBoundingClientRect(),frame=box.getBoundingClientRect();
    if(box.scrollHeight>box.clientHeight+1){
      if(rect.top<frame.top+36||rect.bottom>frame.bottom)box.scrollTop+=rect.top-frame.top-(frame.height-rect.height)/2;
    }else if(rect.top<80||rect.bottom>window.innerHeight-88)el.scrollIntoView({block:'center'});
  }
  function paint({top=false,typing=false,follow='',keyboard=false,modal=true}={}){
    if(!context().active)return;
    const active=new Set(rows().map(r=>r.id));
    for(const id of selected)if(!active.has(id))selected.delete(id);
    compact=root.clientWidth>0&&root.clientWidth<824;
    const oldID=f.id,oldFile=model?.originals[model.page]?.id;
    const oldFocus=root.contains(document.activeElement)?document.activeElement:null;
    const pos=new Map([...document.querySelectorAll('[data-da-scroll]')].map(el=>[el.dataset.daScroll,el.scrollTop]));
    const selection=oldFocus?.matches('[data-archive-search]')?[oldFocus.selectionStart,oldFocus.selectionEnd]:null;
    const expanded=root.querySelector('.da-notes')?.open;
    const tabOffset=root.querySelector('.da-tabs')?.scrollLeft||0;
    model=getModel();
    f.id=model.current?.id||'';
    if(oldID!==f.id){f.page=0;model.page=0;revealed='';}
    else f.page=model.page;
    if(mode==='viewer'&&oldFile!==model.originals[f.page]?.id)modal=true;
    const html=documentPage(model,f,options());
    if(typing&&root.querySelector('.da-browser')){
      // Preserve the actual input node through IME composition and native search cancellation.
      const tpl=document.createElement('template');tpl.innerHTML=html;
      const next=tpl.content.querySelector('.da-browser'),browser=root.querySelector('.da-browser');
      browser.querySelector('.da-selectors').replaceWith(next.querySelector('.da-selectors'));
      browser.querySelectorAll(':scope > :not(.da-filters)').forEach(el=>el.remove());
      browser.append(...next.querySelectorAll(':scope > :not(.da-filters)'));
      root.querySelector('.da-inspector')?.remove();
      const inspector=tpl.content.querySelector('.da-inspector');
      if(inspector)root.querySelector('.da-columns').append(inspector);
      root.querySelector('.da-workspace').className=tpl.content.querySelector('.da-workspace').className;
    }else{
      root.innerHTML=html;
      const tabs=root.querySelector('.da-tabs');
      if(tabs)tabs.scrollLeft=tabOffset;
      if(oldFocus){
        const target=oldFocus.matches('.da-item')?rowNode(oldFocus.dataset.documentId):
          [...root.querySelectorAll('[data-df],[data-da-filter],[data-archive-search]')].find(node=>
            node.dataset.df===oldFocus.dataset.df&&node.dataset.tab===oldFocus.dataset.tab&&node.dataset.daFilter===oldFocus.dataset.daFilter);
        target?.focus({preventScroll:true});
        if(selection&&target?.matches('[data-archive-search]'))target.setSelectionRange(...selection);
      }
    }
    const rowsBox=root.querySelector('[data-da-scroll=rows]');
    if(rowsBox&&!top)rowsBox.scrollTop=pos.get('rows')||0;
    if(modal&&mode)show(mode);
    if(oldID===f.id&&!top)for(const node of document.querySelectorAll('[data-da-scroll]:not([data-da-scroll=rows])'))node.scrollTop=pos.get(node.dataset.daScroll)||0;
    if(!top&&oldID===f.id&&expanded&&root.querySelector('.da-notes'))root.querySelector('.da-notes').open=true;
    if(follow)updateFocus(follow,keyboard);
    if(busy)lock(true);
  }
  function locate(id){syncScope();pending=id;}
  function position(id,showDialog){
    const row=find(id);
    if(!row)return;
    if(!getModel().rows.some(r=>r.id===id)){
      Object.assign(f,{tab:row.status==='archived'?'archived':'all',type:'all',year:'all',query:''});
    }
    f.id=id;f.page=0;revealed='';focusID=id;
    if(showDialog){selecting=false;selected.clear();}
  }
  function render(){
    syncScope();
    if(scope&&!error&&Date.now()-loaded>15000&&!busy)void refresh();
    const focus=pending;pending='';
    if(focus)position(focus,true);
    paint({follow:focusID});
    focusID='';
    if(focus&&model?.current?.id===focus&&(compact||f.layout==='grid'))show('detail');
  }
  function saved(id){syncScope();position(id,false);}
  function setFilters(patch,typing=false){
    Object.assign(f,{page:0,id:''},patch);revealed='';
    paint({top:true,typing});
  }
  function choose(id,keyboard=false){
    if(selecting){
      if(selected.has(id))selected.delete(id);else selected.add(id);
      paint({follow:id,keyboard});return;
    }
    if(f.id!==id){f.page=0;revealed='';}
    f.id=id;
    paint({top:false,follow:keyboard?id:'',keyboard});
    if(compact||f.layout==='grid')show('detail');
  }

  async function run(action){
    if(busy)return;
    const token=epoch;
    lock(true);
    try{await action(token);}
    catch(e){if(token===epoch)message(e.message||'操作失败，请重试',true);}
    finally{
      if(token===epoch){progress='';lock(false);}
    }
  }
  async function upload(id,items,fromForm=false){
    if(!items.length||busy||readOnly())return;
    syncScope();
    if(!scope){notify('档案已暂存。连接服务器后请重新上传原件。','error');return;}
    await run(async token=>{
      const failures=[];let added=0,duplicate=0,latest='';
      for(const [i,file] of [...items].entries()){
        if(!valid(token))return;
        progress=`正在上传原件 ${i+1} / ${items.length}`;
        if(dialog.open||!i)message(progress);
        try{
          const payload=await prepare(file);
          if(!valid(token))return;
          const result=await request('',post({...payload,documentID:id}));
          if(result.duplicate)duplicate++;
          else{added++;latest=result.file.id;}
        }catch(e){failures.push(file.name+' · '+e.message);}
      }
      if(!valid(token))return;
      await refresh(true);
      if(!valid(token))return;
      if(f.id===id&&latest)f.page=Math.max(0,attachments(id).findIndex(file=>file.id===latest));
      progress='';paint({follow:f.id===id?id:''});
      const summary=[added?'已保存 '+added+' 个原件':'',duplicate?'跳过 '+duplicate+' 个重复文件':'',
        failures.length?failures.length+' 个未上传，'+failures[0]:''].filter(Boolean).join(' · ');
      message((fromForm?'档案已保存。':'')+summary,!!failures.length);
    });
  }
  async function bundle(list){
    const {reason}=exportInfo(list,options());
    if(reason)return message(reason,true);
    await run(async token=>{
      message('正在整理原件…');
      const blob=await request('/export',post({ids:list.map(row=>row.id),language:language()}));
      if(!valid(token))return;
      const href=URL.createObjectURL(blob),a=document.createElement('a');
      a.href=href;a.download=t('证件档案-')+financeDay()+'.zip';
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),30000);
      message('已发起下载，压缩包包含原件和清单');
    });
  }
  async function remove(){
    const file=model.originals[model.page],token=epoch;
    if(!file||readOnly()||!await confirm({title:'移除这份原件？',text:file.name+' 将从平台删除，档案资料和其他原件会保留。',confirmLabel:'移除',danger:true}))return;
    if(!valid(token)||busy)return;
    await run(async()=>{
      await request('/'+encodeURIComponent(file.id)+'/delete',{method:'DELETE'});
      if(valid(token))await refresh(true);
      if(valid(token)){paint();message('已移除该原件');}
    });
  }
  async function changeArchive(row){
    const archived=row.status!=='archived',token=epoch;
    if(readOnly()||!await confirm(archived?
      {title:'归档这份资料？',text:'保留档案和原件，停止到期提醒。可随时从「已归档」恢复。',confirmLabel:'归档'}:
      {title:'恢复到在册档案？',text:'如已设置到期日，将恢复对应提醒。',confirmLabel:'恢复'}))return;
    if(token!==epoch||busy)return;
    await run(async()=>{
      await archive(row.id,archived);
      if(token!==epoch)return;
      close();selected.delete(row.id);
      if(!archived)position(row.id,false);
      else if(!getModel().rows.length)Object.assign(f,{tab:'all',year:'all',type:'all',query:''});
      render();notify(archived?'已归档，原件已保留':'已恢复到在册档案');
    });
  }
  function toggleNumber(button,row,hide=false){
    clearTimeout(numberTimer);
    const visible=!hide&&button.getAttribute('aria-pressed')!=='true';
    button.closest('.da-number').querySelector('[data-da-number]').textContent=visible?row.number:maskedNumber(row);
    button.innerHTML=icon(visible?'hidden':'eye');
    button.title=visible?'隐藏编号':'显示完整编号';
    button.setAttribute('aria-label',button.title);button.setAttribute('aria-pressed',String(visible));
    if(visible)numberTimer=setTimeout(()=>{if(button.isConnected)toggleNumber(button,row,true);},20000);
  }
  function step(by){
    if(!model.originals[f.page+by])return;
    f.page+=by;paint();
  }
  async function click(event){
    const b=event.target.closest('[data-df]');
    if(!b||busy||b.disabled)return;
    const id=b.closest('[data-document-id]')?.dataset.documentId;
    const row=id&&find(id);
    if(id&&!row)return;
    const action=b.dataset.df;
    switch(action){
      case 'reload':await refresh();return;
      case 'tab':{
        const tab=b.dataset.tab,archiveChange=(f.tab==='archived')!==(tab==='archived');
        setFilters({tab,...(archiveChange?{year:'all',type:'all',query:''}:{}),order:tab==='due'?'expiry':f.tab==='due'?defaults().order||'newest':f.order});
        return;
      }
      case 'clear':setFilters({query:'',year:'all',type:'all',...(b.dataset.all?{tab:'all'}:{})});return;
      case 'list':case 'grid':f.layout=action;remember('layout',action);revealed='';paint({follow:f.id});return;
      case 'privacy':f.preview=!f.preview;remember('preview',f.preview);revealed='';paint();return;
      case 'pick':choose(id);return;
      case 'edit':if(!readOnly()){close();edit(id);}return;
      case 'archive':await changeArchive(row);return;
      case 'select':case 'cancel':selecting=!selecting;selected.clear();paint();return;
      case 'none':selected.clear();paint();return;
      case 'all':{
        const remove=model.rows.every(r=>selected.has(r.id));
        for(const r of model.rows)remove?selected.delete(r.id):selected.add(r.id);
        paint();return;
      }
      case 'exclude':selected.delete(id);paint();return;
      case 'review':show('review');return;
      case 'export':await bundle(selectedRows());return;
      case 'single':await bundle([row]);return;
      case 'csv':{
        const list=selectedRows();
        await download({content:catalogCSV(list,model.count),type:'text/csv;charset=utf-8',name:t('证件清单-')+financeDay()+'.csv'});
        message(`已导出 ${list.length} 份档案的清单`);return;
      }
      case 'resume':case 'resumes':{
        const list=action==='resume'?[row]:selectedRows();
        await copy(resumeText(list));message(`已复制 ${list.length} 条履历`);return;
      }
      case 'number':toggleNumber(b,row);return;
      case 'copy-number':await copy(row.number);message('已复制完整编号');return;
      case 'close':back();return;
      case 'prev':case 'next':step(action==='prev'?-1:1);return;
      case 'open':show('viewer');return;
      case 'reveal':case 'conceal':revealed=action==='reveal'?id:'';paint();return;
      case 'upload':b.closest('.da-media').querySelector('[data-df-picker]')?.click();return;
      case 'remove':await remove();return;
      case 'rotate':rotation=(rotation+90)%360;fit();return;
      case 'fit':zoom=1;fit();return;
      case 'larger':case 'smaller':zoom=Math.max(.5,Math.min(4,zoom+(action==='larger'?.25:-.25)));fit();return;
    }
  }
  for(const node of [root,dialog]){
    node.addEventListener('click',event=>click(event).catch(e=>message(e.message||'操作失败',true)));
    node.addEventListener('change',event=>{
      const el=event.target;
      if(el.matches('[data-da-filter]'))setFilters({[el.dataset.daFilter]:el.value});
      if(el.matches('[data-df-picker]')){
        const list=[...el.files];el.value='';
        void upload(el.closest('[data-document-id]').dataset.documentId,list);
      }
    });
    node.addEventListener('error',event=>{
      const img=event.target;
      if(img.matches?.('.da-thumb img'))img.remove();
      else if(img.matches?.('.da-photo img,.da-canvas img')){
        if(img.src.endsWith('/thumb')){img.src=img.src.slice(0,-5)+'view';return;}
        const hint=document.createElement('div');hint.className='da-standin';hint.textContent='预览暂不可用，请重试或下载原件';
        img.parentElement.replaceWith(hint);
      }
    },true);
    for(const name of ['dragover','dragleave','drop'])node.addEventListener(name,event=>{
      const target=event.target.closest('[data-da-drop]');
      if(!target||busy)return;
      event.preventDefault();
      target.classList.toggle('is-over',name==='dragover');
      if(name==='drop')void upload(target.closest('[data-document-id]').dataset.documentId,[...event.dataTransfer.files]);
    });
  }
  const search=e=>{
    if(e.target.matches('[data-archive-search]')&&!e.isComposing&&e.target.value!==f.query)setFilters({query:e.target.value},true);
  };
  root.addEventListener('input',search);root.addEventListener('compositionend',search);
  root.addEventListener('keydown',event=>{
    if(busy||f.layout!=='list'||compact||selecting||!event.target.matches('.da-item'))return;
    const offset=event.key==='ArrowDown'?1:event.key==='ArrowUp'?-1:0;
    if(!offset)return;
    event.preventDefault();
    const index=model.rows.findIndex(r=>r.id===event.target.dataset.documentId);
    if(model.rows[index+offset])choose(model.rows[index+offset].id,true);
  });
  dialog.addEventListener('cancel',event=>{event.preventDefault();back();});
  dialog.addEventListener('keydown',event=>{
    if(busy||mode!=='viewer'||!['ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();step(event.key==='ArrowRight'?1:-1);
  });
  dialog.addEventListener('load',event=>{if(event.target.matches?.('.da-canvas img'))fit();},true);
  window.addEventListener('resize',()=>{if(mode==='viewer')fit();});
  if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>{
    if(!model||!root.clientWidth||compact===(root.clientWidth<824))return;
    paint();
  }).observe(root);
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden||!model)return;
    for(const b of document.querySelectorAll('[data-df=number][aria-pressed=true]'))toggleNumber(b,model.current,true);
    if(revealed){revealed='';if(mode==='viewer')back();paint();}
  });
  return {clear,reset,render,leave,saved,locate,upload,formContext(id){
    syncScope();
    return {allowFiles:!!scope&&!readOnly(),existing:loaded?attachments(id).length:null,type:['all','identity'].includes(f.type)?'':f.type};
  }};
}

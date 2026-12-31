import {esc} from './life.js?v=20261231.6';
import {uiIcon} from './icons.js?v=20261231.6';

const endpoint='/api/document-files';
const types='.jpg,.jpeg,.png,.webp,.heic,.heif,.pdf';
const help='支持 JPG、PNG、WebP、HEIC 和 PDF，可多选，单个文件不超过 20 MB。';
const url=(f,action)=>endpoint+'/'+encodeURIComponent(f.id)+'/'+action;
const size=n=>!n?'0 KB':n<1048576?Math.max(1,Math.round(n/1024))+' KB':(n/1048576).toFixed(1)+' MB';
const icon=key=>key==='download'?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>':uiIcon(key);
const act=(id,title,attrs='')=>`<button type="button" data-df="${id}" ${attrs}>${title}</button>`;
const download=f=>`<a href="${url(f,'download')}" download>${icon('download')}下载原件</a>`;
const picker=()=>`<input type="file" accept="${types}" multiple data-df-picker aria-label="上传证书凭证">`;
const previewable=f=>f.ext!=='pdf'&&(f.ext!=='heic'||f.hasPreview);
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

export function createDocumentFiles({context,render,confirm,notify}){
  const root=document.querySelector('#documents-content'),dialog=document.querySelector('#document-file-dialog');
  let scope='',epoch=0,files=new Map(),selected=new Set(),selecting=false,missingOnly=false;
  let error='',loaded=0,loading=false,visible=[],opened='',index=0,busy=false;
  const rows=()=>context().state.documents||[];
  const find=id=>rows().find(r=>r.id===id);
  const attachments=id=>files.get(id)||[];
  const readOnly=()=>context().user?.sharedRole==='read';
  const key=()=>{const {user,online}=context();return online&&user?.id?[user.id,!!user.sharedLedger,user.sharedRole].join('/') : '';};
  const valid=token=>token===epoch&&scope&&scope===key();
  function close(){
    if(dialog.open)dialog.close();
    opened='';dialog.replaceChildren();
  }
  function clear(){
    epoch++;scope='';files.clear();selected.clear();loaded=0;loading=false;
    error='';busy=false;selecting=false;missingOnly=false;visible=[];close();root.replaceChildren();
  }
  function syncScope(){
    if(scope!==key()){clear();scope=key();}
  }
  async function refresh(){
    if(!scope||loading)return;
    const token=epoch;
    loading=true;
    try{
      const response=await request();
      if(!valid(token))return;
      const next=new Map();
      for(const f of response.files){
        if(!next.has(f.documentID))next.set(f.documentID,[]);
        next.get(f.documentID).push(f);
      }
      files=next;loaded=Date.now();error='';
    }catch(e){if(valid(token))error=e.message;}
    finally{
      if(valid(token)){
        loading=false;
        if(context().active)render(true);
        if(opened&&dialog.open&&!busy)show(opened,index);
      }
    }
  }
  function options(){
    syncScope();
    if(scope&&!error&&Date.now()-loaded>15000&&!busy)refresh();
    const active=new Set(rows().map(r=>r.id));
    for(const id of selected)if(!active.has(id))selected.delete(id);
    const ready=!!scope&&!!loaded&&!error;
    return {
      has:id=>!ready||attachments(id).length>0,
      missingOnly:ready&&missingOnly,
      command:scope?act('select',selecting?'退出选择':icon('download')+'批量导出',ready?'':'disabled'):'',
      controls(list){
        visible=list.map(r=>r.id);
        const withFiles=visible.filter(id=>attachments(id).length).length;
        const all=!!visible.length&&visible.every(id=>selected.has(id));
        if(selecting&&ready)return `<div class="df-tools df-select">
          <label><input type="checkbox" data-df-all ${all?'checked':''} ${visible.length?'':'disabled'}> 全选当前结果（${list.length}）</label>
          <span role="status">已选 ${selected.size} 份</span>${act('none','清空')}
          ${act('review','导出所选',selected.size?'class="df-primary"':'disabled')}${act('cancel','取消')}</div>`;
        const prompt=!scope?'连接服务器后可管理原件':error?esc(error):!loaded?'正在核对凭证…':
          `<b>${withFiles}</b> 份已留档 · ${list.length-withFiles} 份待补件`;
        return `<div class="df-tools"><span role="status">共 ${list.length} 份　${prompt}</span>
          ${ready?act('missing',missingOnly?'显示全部':'只看待补件','aria-pressed="'+missingOnly+'"'):''}
          ${scope?act('reload',error?'重试':'刷新凭证',loading?'disabled':''):''}</div>`;
      },
      card(d){
        if(!ready)return '';
        const list=attachments(d.id),f=list[0];
        const check=selecting?`<label class="df-pick"><input type="checkbox" data-df-id="${esc(d.id)}" ${selected.has(d.id)?'checked':''}>选择此证书</label>`:'';
        if(!f)return check+act('open',icon('file')+'<span>暂无凭证<small>'+(readOnly()?'仅有档案信息':'上传图片或 PDF')+'</small></span>','class="df-cover df-empty"');
        const art=f.thumbnail?`<img src="${url(f,'thumb')}" loading="lazy" alt="${esc(d.title)}凭证">`:
          previewable(f)?`<img loading="lazy" src="${url(f,'view')}" alt="凭证">`:icon('file')+f.ext.toUpperCase();
        return check+act('open',art+`<span class="df-qty">${list.length} 份凭证</span>`,'class="df-cover" aria-label="查看 '+esc(d.title)+' 的凭证"');
      },
      actions(d){
        if(!ready||selecting)return '';
        const list=attachments(d.id);
        return `<span class="df-shortcuts">${list.length===1?download(list[0]):list.length?act('single','下载全部'):''}
          ${readOnly()?'':act('upload',list.length?'追加':'上传凭证')}</span>`;
      }
    };
  }

  function show(id,pos=0){
    const doc=find(id);
    if(!doc||!scope)return close();
    opened=id;
    const list=attachments(id);
    index=Math.min(Math.max(0,pos),Math.max(0,list.length-1));
    const f=list[index];
    dialog.innerHTML=`<header><div><small>证书凭证 ${f?'· '+(index+1)+' / '+list.length:''}</small><h2 id="df-heading">${esc(doc.title)}</h2></div>
      ${act('close','×','aria-label="关闭"')}</header>
      <div class="df-body">
      ${f?`<div class="df-stage">${previewable(f)?`<a href="${url(f,'view')}" target="_blank" rel="noopener" title="在新窗口查看大图"><img src="${url(f,'view')}" alt="${esc(f.name)}"></a>`:
          `<div>${icon('file')}<p>${f.ext==='pdf'?`<a href="${url(f,'view')}" target="_blank" rel="noopener">打开 PDF 预览</a>`:'此 HEIC 请下载原件查看'}</p></div>`}</div>
        <div class="df-facts"><span>${esc(f.name)}</span><small>${size(f.size)}</small>${download(f)}${readOnly()?'':act('remove','移除')}</div>
        ${list.length>1?`<div class="df-pages">${list.map((x,i)=>act('page',x.thumbnail?`<img src="${url(x,'thumb')}" alt="第 ${i+1} 份">`:x.ext.toUpperCase()+' '+(i+1),
          `data-page="${i}" aria-pressed="${index===i}"`)).join('')}${act('single','下载全部')}</div>`:''}`:
        '<div class="df-stage df-blank">'+icon('file')+'<p>这份档案还没有上传凭证</p></div>'}
      ${readOnly()?'':`<label class="df-picker">${picker()}<b>＋ 上传凭证</b><small>${help}</small></label>`}
      <p role="status" data-df-status></p></div>`;
    if(!dialog.open)dialog.showModal();
  }
  function review(){
    const docs=[...selected].map(find).filter(Boolean);
    if(!docs.length)return;
    opened='';
    const list=docs.flatMap(d=>attachments(d.id)),missing=docs.filter(d=>!attachments(d.id).length).length;
    dialog.innerHTML=`<header><div><small>批量导出 · ZIP</small><h2 id="df-heading">${docs.length} 份档案，${list.length} 个原件</h2></div>
      ${act('close','×','aria-label="关闭"')}</header>
      <div class="df-body df-review">
        <p>按证书分文件夹，附可用 Excel 打开的证书清单。清单不含证件编号和备注，原件中的个人信息将保留。</p>
        ${missing?`<p class="df-warn">${missing} 份尚无原件，仅列入清单。</p>`:''}
        <ol>${docs.map(d=>`<li><span>${esc(d.title)}</span><small>${attachments(d.id).length?attachments(d.id).length+' 个原件':'仅清单'}</small></li>`).join('')}</ol>
        <div class="df-facts"><small>原件共 ${size(list.reduce((n,f)=>n+f.size,0))}</small>
        ${act('close','返回选择')}${act('export','下载 ZIP','class="df-primary"')}</div><p role="status" data-df-status></p>
      </div>`;
    dialog.showModal();
  }

  function message(text,bad=false){
    const slot=dialog.open&&dialog.querySelector('[data-df-status]');
    if(slot){slot.textContent=text;slot.classList.toggle('df-warn',bad);}
    else notify(text,bad?'error':undefined);
  }
  function lock(value){
    busy=value;
    if(!dialog.open)return;
    for(const e of dialog.querySelectorAll('button,input'))e.disabled=value;
    dialog.setAttribute('aria-busy',String(value));
  }
  async function upload(id,items,fromForm=false){
    if(!items.length||busy||readOnly())return;
    syncScope();
    if(!scope){notify('档案已暂存。连接服务器后请重新上传凭证。','error');return;}
    const token=epoch,failures=[];
    let added=0,duplicate=0;
    lock(true);
    try{
      for(const [i,file] of items.entries()){
        if(!valid(token))return;
        if(!fromForm)message(`正在上传 ${i+1} / ${items.length}`);
        try{
          const payload=await prepare(file);
          if(!valid(token))return;
          const result=await request('',post({...payload,documentID:id}));
          if(result.duplicate)duplicate++;else added++;
        }catch(e){failures.push(file.name+' · '+e.message);}
      }
      if(!valid(token))return;
      await refresh();
      if(!valid(token))return;
      if(!fromForm&&dialog.open)show(id,added?attachments(id).length-1:index);
      const summary=[added?'已保存 '+added+' 个原件':'',duplicate?'跳过 '+duplicate+' 个重复文件':'',
        failures.length?failures.length+' 个未上传，'+failures[0]:''].filter(Boolean).join(' · ');
      message((fromForm?'档案已保存。':'')+summary,!!failures.length);
    }finally{if(valid(token))lock(false);}
  }
  async function bundle(ids){
    const token=epoch;
    lock(true);
    try{
      if(dialog.open)message('正在整理原件…');
      const blob=await request('/export',post({ids}));
      if(!valid(token))return;
      const href=URL.createObjectURL(blob),a=document.createElement('a');
      a.href=href;a.download='证书与凭证-'+new Date().toISOString().slice(0,10)+'.zip';
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),60000);
      if(!opened)close();
      message('已生成 ZIP 文件');
    }catch(e){if(valid(token))message(e.message,true);}
    finally{if(valid(token))lock(false);}
  }
  function actOnPick(event){
    const input=event.target;
    if(input.matches('[data-df-picker]')){
      const items=[...input.files];input.value='';
      if(opened)upload(opened,items);
      return;
    }
    const ids=input.matches('[data-df-all]')?visible:input.dataset.dfId?[input.dataset.dfId]:null;
    if(!ids)return;
    for(const id of ids)if(input.checked)selected.add(id);else selected.delete(id);
    render(true);
    const check=input.dataset.dfId?[...root.querySelectorAll('[data-df-id]')].find(e=>e.dataset.dfId===input.dataset.dfId):root.querySelector('[data-df-all]');
    check?.focus({preventScroll:true});
  }
  async function click(event){
    const b=event.target.closest('[data-df]');
    if(!b||busy)return;
    const id=b.closest('[data-document-id]')?.dataset.documentId||opened;
    switch(b.dataset.df){
      case 'reload':await refresh();break;
      case 'missing':missingOnly=!missingOnly;render(true);break;
      case 'select':case 'cancel':selecting=!selecting;selected.clear();render();break;
      case 'none':selected.clear();render(true);break;
      case 'review':review();break;
      case 'export':await bundle([...selected]);break;
      case 'single':await bundle([id]);break;
      case 'close':close();break;
      case 'page':show(id,Number(b.dataset.page));break;
      case 'open':case 'upload':
        if(selecting){
          if(selected.has(id))selected.delete(id);else selected.add(id);
          render(true);return;
        }
        show(id);
        if(b.dataset.df==='upload')dialog.querySelector('[data-df-picker]')?.click();
        break;
      case 'remove':{
        const file=attachments(id)[index],token=epoch;
        if(!file||readOnly()||!await confirm({title:'移除这份凭证？',text:file.name+' 将从平台删除，档案资料和其他原件会保留。',confirmLabel:'移除',danger:true}))return;
        if(!valid(token))return;
        lock(true);
        try{
          await request('/'+file.id+'/delete',{method:'DELETE'});
          if(valid(token))await refresh();
          if(valid(token)){show(id,index);message('已移除该原件');}
        }catch(e){if(valid(token))message(e.message,true);}
        finally{if(valid(token))lock(false);}
        break;
      }
    }
  }
  for(const node of [root,dialog]){
    node.addEventListener('click',click);
    node.addEventListener('change',actOnPick);
  }
  dialog.addEventListener('cancel',e=>{e.preventDefault();if(!busy)close();});
  return {options,clear,upload,reset(){missingOnly=false;},form(){
    syncScope();
    return scope&&!readOnly()?`<label class="df-form-file">追加凭证（可选）${picker()}<small>${help}</small></label>`:'';
  }};
}

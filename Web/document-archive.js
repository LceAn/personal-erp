import {t} from './ui-copy.js?v=20270101.12';
import {DOCUMENT_TYPES} from './life-model.js?v=20270101.12';
import {starterHTML,presetAttrs} from './record-scenes.js?v=20270101.12';
import {archiveOrders,archiveYear,catalog,credential,evidenceLabel,exportInfo,initialCatalog,typeLabel,validity} from './document-catalog.js?v=20270101.12';
import {art,artKey,icon} from './document-art.js?v=20270101.12';

export const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const fileURL=(file,action)=>'/api/document-files/'+encodeURIComponent(file.id)+'/'+action;
export const fileSize=n=>!n?'0 KB':n<1048576?Math.max(1,Math.round(n/1024))+' KB':(n/1048576).toFixed(1)+' MB';
export const fileInput=(extra='')=>`<input type="file" accept=".jpg,.jpeg,.png,.webp,.heic,.heif,.pdf" multiple hidden data-df-picker aria-label="上传原件" ${extra}>`;
export const previewable=file=>file.ext!=='pdf'&&(file.ext!=='heic'||file.hasPreview);
export const protectedRow=row=>!credential(row);
export const maskedNumber=row=>'•••• '+(String(row.number).length>4?String(row.number).slice(-4):'');
const btn=(id,title,attrs='',cls='')=>`<button type="button" class="da-btn ${cls}" data-df="${id}" ${attrs}>${title}</button>`;
const little=(id,symbol,label,attrs='')=>btn(id,icon(symbol),`title="${label}" aria-label="${label}" ${attrs}`,'da-square');
const opt=(value,label,selected)=>`<option value="${esc(value)}"${value===selected?' selected':''}>${esc(label)}</option>`;
const join=items=>items.filter(Boolean).map(esc).join(' · ');
const tag=(text,tone='muted')=>`<span class="da-tag da-${tone}">${esc(text)}</span>`;
const idOf=row=>`data-document-id="${esc(row.id)}"`;
const download=(file,label='下载原件')=>`<a class="da-btn" href="${fileURL(file,'download')}" download>${icon('download')}${label}</a>`;
const dueTag=(row,today)=>{
  const v=validity(row,today);
  return v.due?tag(v.label,v.days<=0?'danger':'warn'):'';
};

function start(vault){
  if(vault.readOnly)return `<div class="da-empty">${art('qualification')}<h3>还没有共享档案</h3><p>成员登记后，你可以在这里查阅。</p></div>`;
  const templates=[['idcard','身份证','badge','记录有效期，提前换证',90],['passport','护照','globe','出国前留足换发时间',180],
    ['license','驾照','car','保留签发和换证日期',90],['contract','合同','file','租房、劳动或服务合同',30],
    ['qualification','资格与等级','medal','证书编号、等级与扫描件',30],['competition','赛事获奖','target','参赛年份、成绩与凭证',30],
    ['honor','荣誉表彰','badge','记录所获荣誉与颁发单位',30],['appointment','聘书','user','留存职务和聘期',30]];
  return starterHTML({tone:'docs',title:'建立第一份证件档案',note:'可先登记名称和年份，随时补充原件。设置有效期后，日历和待办会提前提醒。',
    options:templates.map(([docType,label,symbol,hint,remindBefore])=>({icon:symbol,label,hint,
      attrs:presetAttrs('document',{docType,title:label,remindBefore})})),
    fallback:'<button type="button" data-life-add="document">新增档案</button>'});
}

function controls(model,f,v){
  const {groups,tab,available,totalFiles}=model;
  const tabs=[['all','在册','全部在册档案'],['stored','有原件',`共 ${totalFiles} 个原件`],['missing','未附原件','包括仅有文字的档案'],
    ['due','到期关注','已到期、90 天内到期或已进入提醒期'],['archived','已归档','已归档的档案不再提醒']];
  const privacy=v.preview!==false;
  return `<div class="da-toolbar">
    <nav class="da-tabs" aria-label="档案状态">${tabs.map(([id,label,tip])=>{
      const disabled=!available&&['stored','missing'].includes(id);
      return btn('tab',`${label}<b>${disabled?'–':groups[id].length}</b>`,`data-tab="${id}" aria-pressed="${tab===id}" title="${tip}" ${disabled?'disabled':''}`,id==='due'&&groups.due.length?'has-alert':'');
    }).join('')}</nav>
    <div class="da-tools"><div class="da-segment" role="group" aria-label="切换浏览方式">
      ${little('list','list','列表浏览',`aria-pressed="${f.layout==='list'}"`)}${little('grid','grid','卡片浏览',`aria-pressed="${f.layout==='grid'}"`)}
    </div>${little('privacy',privacy?'eye':'hidden',privacy?'隐藏原件预览':'显示证书预览',`aria-pressed="${!privacy}"`)}
    ${btn(v.selecting?'cancel':'select',v.selecting?icon('close')+'退出选择':icon('download')+'批量导出','','da-outline')}</div>
  </div>`;
}

function filters(model,f){
  const {types,years,sort}=model;
  const choices=[['all','全部类型'],['identity','个人证件'],...Object.entries(DOCUMENT_TYPES).filter(([id])=>types.has(id)||id===f.type)];
  const orderMenu=Object.entries(archiveOrders).map(([k,label])=>opt(k,label,sort)).join('');
  const reset=f.query||f.year!=='all'||f.type!=='all';
  return `<div class="da-filters">
    <label class="da-query">${icon('search')}<input type="search" placeholder="搜索名称、机构、奖项或编号" aria-label="搜索档案" value="${esc(f.query)}" data-archive-search autocomplete="off"></label>
    <div class="da-selectors">
      <label>${icon('folder')}<select aria-label="档案类型" data-da-filter="type">${choices.map(([k,s])=>opt(k,s,f.type)).join('')}</select>${icon('down')}</label>
      <label><select aria-label="取得年份" data-da-filter="year">${opt('all','全部年份',f.year)}${years.map(y=>opt(y,y==='unknown'?'年份待补':y+' 年',f.year)).join('')}</select>${icon('down')}</label>
      <label class="da-order" title="${archiveOrders[sort]}">${icon('sort')}<select aria-label="档案排序" data-da-filter="order">${orderMenu}</select>${icon('down')}</label>
      ${reset?little('clear','close','清除搜索和筛选'):''}
    </div></div>`;
}

function rowHint(row,model){
  const count=model.count(row);
  const flag=dueTag(row,model.today);
  if(flag&&row.status!=='archived')return flag;
  if(count==null)return '';
  if(count)return `<span class="da-clip" aria-label="${count} 份原件">${icon('clip')}${count}</span>`;
  return tag(evidenceLabel(row,0),row.evidence==='check'?'warn':'muted');
}
function item(row,model,f,v){
  const grid=f.layout==='grid',chosen=v.selecting?v.selected.has(row.id):model.current.id===row.id;
  const file=model.available&&v.files?.get(row.id)?.[0];
  const showImage=grid&&v.preview&&!protectedRow(row)&&file&&previewable(file);
  const secondary=[row.result,row.issuer].filter(Boolean);
  if(!secondary.length)secondary.push(t(typeLabel(row)));
  const year=archiveYear(row);
  const checked=v.selecting?`<span class="da-check">${chosen?icon('check'):''}</span>`:'';
  const date=row.expiresAt&&(model.sort==='expiry'||!credential(row))?t(row.expiresAt+' 到期'):'';
  return `<button class="da-item" type="button" data-df="pick" ${idOf(row)} data-art="${artKey(row.docType)}"
    aria-pressed="${chosen}" title="${esc(row.title)}">
    ${checked}
    ${grid?`<span class="da-thumb">${art(row.docType)}${showImage?`<img alt="" loading="lazy" src="${fileURL(file,'thumb')}">`:''}</span>`:art(row.docType)}
    <span class="da-item-copy" translate="no"><strong>${esc(row.title)}</strong>
      <span>${join([model.sort==='name'&&year, date,...secondary])}</span>
    </span>
    ${grid?`<span class="da-card-foot"><span>${join([year,typeLabel(row)])}</span>${rowHint(row,model)}</span>`:rowHint(row,model)}
  </button>`;
}
function listing(model,f,v){
  const {rows,tab,sort}=model;
  if(!rows.length){
    if(!model.available&&['missing','stored'].includes(tab))return `<div class="da-empty">${art('other')}<h3>${v.loading?'正在核对原件…':'无法核对原件状态'}</h3>${btn('clear','返回在册档案','data-all="true"','da-outline')}</div>`;
    const filter=f.query||f.year!=='all'||f.type!=='all';
    const titles={all:'暂无在册档案',archived:'还没有已归档的资料',due:'近期没有到期事项',missing:'所有在册档案都附有原件',stored:'还没有上传原件'};
    const explanation=tab==='due'?'这里显示已到期、90 天内到期或已进入提醒期的证件。':'';
    return `<div class="da-empty">${art(filter?'other':tab==='due'?'qualification':'appointment')}
      <h3>${filter?'没有符合条件的档案':titles[tab]}</h3>${!filter&&explanation?`<p>${explanation}</p>`:''}
      ${btn('clear',filter?'清除筛选':'返回在册档案',filter?'':'data-all="true"','da-outline')}</div>`;
  }
  const sections=new Map();
  for(const row of rows){
    const heading=sort==='name'?'档案名称':sort==='expiry'?(row.expiresAt?row.expiresAt.slice(0,4)+' 年到期':'未设到期日'):(archiveYear(row)?archiveYear(row)+' 年':'年份待补');
    if(!sections.has(heading))sections.set(heading,[]);
    sections.get(heading).push(row);
  }
  return `<div class="da-scroll" data-da-scroll="rows"><div class="da-stack">${[...sections].map(([title,items])=>`<section class="da-section">
    <h3>${esc(title)}<span>${items.length} 份档案</span></h3>
    <div class="da-entries">${items.map(row=>item(row,model,f,v)).join('')}</div></section>`).join('')}</div></div>`;
}
function selectionBar(model,v){
  const n=model.rows.filter(row=>v.selected.has(row.id)).length,all=n&&n===model.rows.length;
  return `<div class="da-selection">
    ${btn('all',all?'取消当前全选':'全选当前结果',model.rows.length?'':'disabled')}
    ${btn('none','清空',v.selected.size?'':'disabled')}
    ${btn('review',`导出所选 · ${v.selected.size}`,v.selected.size?'':'disabled','da-primary')}
  </div>`;
}

function pager(files,index){
  if(files.length<2)return '';
  return `<div class="da-paging">${little('prev','prev','上一个原件',index===0?'disabled':'')}
    <span aria-live="polite">${index+1} / ${files.length}</span>${little('next','next','下一个原件',index===files.length-1?'disabled':'')}</div>`;
}
function stage(row,model,v){
  const {originals,page,available}=model,file=originals[page];
  const hidden=!v.preview||protectedRow(row);
  const open=v.revealed===row.id||!hidden;
  const add=!v.readOnly&&available;
  let preview='',actions='';
  if(!available){
    preview=`<div class="da-standin">${icon(v.loading?'refresh':'cloud')}<b>${v.loading?'正在读取原件…':'原件服务未连接'}</b>
      ${v.error?btn('reload','重新连接','','da-outline'):''}</div>`;
  }else if(!file){
    preview=`<div class="da-standin">${art(row.docType)}<b>${evidenceLabel(row,0)}</b>
      ${add?btn('upload',icon('upload')+'上传原件','title="也可以把原件拖到这里"','da-outline'):''}</div>`;
  }else if(!open){
    preview=`<div class="da-standin">${icon('shield')}<b>原件已隐藏</b>${btn('reveal','仅本次查看','','da-outline')}</div>`;
  }else if(previewable(file)){
    preview=`<button type="button" class="da-photo" data-df="open" aria-label="放大查看原件"><img src="${fileURL(file,'thumb')}" alt="第 ${page+1} 份原件">
      <span class="da-zoom">${icon('expand')}</span></button>`;
  }else{
    const pdf=file.ext==='pdf';
    preview=`<div class="da-standin">${icon('file')}<b>${pdf?'PDF 文档':'此设备无法预览 HEIC'}</b>
      ${pdf?`<a class="da-btn da-outline" href="${fileURL(file,'view')}" target="_blank" rel="noopener noreferrer">${icon('newWindow')}打开 PDF</a>`:'<span>可下载原件在本机查看</span>'}</div>`;
  }
  if(file){
    actions=`<div class="da-fileline">
      <span class="da-filename">${open?esc(file.name):`原件 ${page+1}`}</span><span>${fileSize(file.size)}</span>
      ${open&&hidden?little('conceal','hidden','隐藏本次预览'):''}
      ${!v.readOnly?little('remove','trash','移除当前原件'):''}</div>
      <div class="da-filetools">${download(file)}${originals.length>1?btn('single',icon('archive')+'全部打包'):''}
        ${add?btn('upload',icon('plus')+'追加原件'):''}</div>`;
  }
  return `<div class="da-media" ${add?'data-da-drop':''}>
    <div class="da-stage">${preview}${pager(originals,page)}</div>${actions}${add?fileInput():''}</div>`;
}
function info(row,model){
  const v=validity(row,model.today);
  const number=row.number?`<span class="da-number"><span data-da-number>${esc(maskedNumber(row))}</span>
    ${little('number','eye','显示完整编号','aria-pressed="false"')}${little('copy-number','copy','复制编号')}</span>`:'';
  const reminder=row.expiresAt&&v.start&&row.status!=='archived'&&v.days>=0?
    `<span class="da-reminder">${icon('bell')}${v.reminding?'提醒期内':v.start+' 起提醒'} · 提前 ${v.lead} 天</span>`:'';
  const appointment=row.docType==='appointment';
  const facts=[
    [credential(row)?'颁发单位':'签发机构',esc(row.issuer),true],
    [appointment?'聘任日期':'签发日期',esc(row.issuedAt)],
    ['有效期限',row.expiresAt?`${esc(row.expiresAt)} ${dueTag(row,model.today)}${reminder}`:row.longTerm?'长期有效':''],
    ['编号',number],
  ].filter(([,value])=>value);
  return `${facts.length?`<dl class="da-facts">${facts.map(([label,value,original])=>`<div><dt>${label}</dt><dd${original?' translate="no"':''}>${value}</dd></div>`).join('')}</dl>`:''}
    ${row.notes?`<details class="da-notes"><summary>${icon('chevron')}备注</summary><p>${esc(row.notes)}</p></details>`:''}`;
}
export function inspector(model,v,asDialog=false){
  const row=model.current;
  if(!row)return '';
  const archived=row.status==='archived';
  return `<article class="da-inspector" ${idOf(row)} data-art="${artKey(row.docType)}">
    <div class="da-inspector-head">
      <div><div class="da-kicker">${join([typeLabel(row),archiveYear(row)&&archiveYear(row)+' 年',archived&&'已归档'])}</div>
        <h2 ${asDialog?'id="df-heading"':''}>${esc(row.title)}</h2></div>
      ${row.result?`<span class="da-result">${icon('medal')}${esc(row.result)}</span>`:''}
      ${asDialog?little('close','close','关闭详情'):''}
    </div>
    <div class="da-scroll da-detailbody" data-da-scroll="detail">${stage(row,model,v)}${info(row,model)}</div>
    <div class="da-actions">
      ${!v.readOnly?btn('archive',icon(archived?'restore':'archive')+(archived?'恢复在册':'归档')):''}
      ${btn('resume',icon('copy')+'复制履历','title="仅复制年份、名称、奖项和机构"')}
      ${!v.readOnly?btn('edit',icon('edit')+'编辑资料','','da-primary'):''}
    </div>
  </article>`;
}

export function documentPage(model,f,v){
  if(!model.all.length)return start(v);
  const hasDetail=!!model.current&&f.layout==='list';
  return `<div class="da-workspace da-${f.layout}${v.selecting?' is-selecting':''}${hasDetail?' has-detail':''}">
    ${controls(model,f,v)}
    ${v.error||v.offline?`<div class="da-error" role="status">${esc(v.error||'离线浏览中，暂时无法查看或上传原件。')}${v.error?btn('reload',icon('refresh')+'重试'):''}</div>`:''}
    <div class="da-columns">
      <section class="da-browser" aria-label="档案目录">
        ${filters(model,f)}${v.selecting?selectionBar(model,v):''}
        ${listing(model,f,v)}
        <footer class="da-summary">
          <span aria-live="polite">${model.rows.length} 份档案${model.available?' · '+model.rows.reduce((n,row)=>n+model.count(row),0)+' 个原件':''}</span>
          ${v.selecting?`<span>已选 ${v.selected.size} 份</span>`:v.offline?'':little('reload','refresh','刷新原件',v.loading?'disabled':'')}
        </footer>
      </section>
      ${hasDetail&&!v.compact?inspector(model,v):''}
    </div></div>`;
}
// Keep the HTML entry point for server-side previews and read-only integrations.
export function documentsHTML(state,filter='all',query='',order='newest',vault={}){
  const f={...initialCatalog({defaultFilter:filter,order}),query,...vault.filters};
  const v={files:new Map(),selected:new Set(),preview:f.preview,...vault};
  return documentPage(catalog(state.documents,f,v),f,v);
}

export function viewer(model,v){
  const {current:row,originals,page}=model,file=originals[page];
  if(!file||!row)return '';
  const content=previewable(file)
    ?`<div class="da-canvas"><img src="${fileURL(file,'view')}" alt="${esc(row.title)}原件" draggable="false"></div>`
    :`<div class="da-standin">${icon('file')}${file.ext==='pdf'?`<a class="da-btn da-outline" href="${fileURL(file,'view')}" target="_blank" rel="noopener noreferrer">打开 PDF</a>`:'此格式请下载后查看'}</div>`;
  return `<div class="da-viewer" ${idOf(row)}>
    <div class="da-modal-head"><div><h2 translate="no" id="df-heading">${esc(row.title)}</h2><p translate="no">${esc(file.name)} · ${fileSize(file.size)}</p></div>
      ${little('close','close',v.detail?'返回档案详情':'关闭预览')}</div>
    <div class="da-lightbox">${content}</div>
    <div class="da-view-tools">
      ${pager(originals,page)}
      ${previewable(file)?`<div class="da-adjust">${little('smaller','minus','缩小')}${btn('fit','100%','title="适应窗口" aria-label="适应窗口"')}${little('larger','plus','放大')}${little('rotate','rotate','顺时针旋转')}</div>`:''}
      ${download(file)}
    </div></div>`;
}
export function exportReview(rows,v){
  const {files,missing,bytes,reason}=exportInfo(rows,v);
  return `<section class="da-review">
    <header class="da-modal-head"><div><h2 id="df-heading">导出档案</h2>
      <p>${rows.length} 份档案${v.ready?` · ${files} 个原件 · ${fileSize(bytes)}`:''}</p></div>${little('close','close','返回选择')}</header>
    <div class="da-export-list da-scroll" data-da-scroll="review">${rows.map(row=>`<div ${idOf(row)}>
      ${art(row.docType)}<span><strong>${esc(row.title)}</strong><span>${join([archiveYear(row),row.result||typeLabel(row)])}</span></span>
      ${tag(evidenceLabel(row,v.ready?v.files.get(row.id)?.length||0:null))}${little('exclude','close','从本次导出中移除')}</div>`).join('')}</div>
    <div class="da-export-foot">
      ${reason?`<p>${reason}</p>`:missing?`<p>其中 ${missing} 份没有原件，仅列入清单。</p>`:''}
      <p>履历和清单不含证件编号、私人备注。原件保留完整内容，请谨慎分享。</p>
      <div>${btn('resumes',icon('copy')+'复制履历')}${btn('csv',icon('list')+'清单 CSV')}
      ${btn('export',icon('download')+'原件与清单 ZIP',reason?'disabled':'','da-primary')}</div>
    </div></section>`;
}

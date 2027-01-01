import {ARCHIVE_CREDENTIALS, DOCUMENT_TYPES} from './life-model.js?v=20270101.12';
import {art,icon} from './document-art.js?v=20270101.12';
import {esc,fileInput,fileSize} from './document-archive.js?v=20270101.12';
import {validity} from './document-catalog.js?v=20270101.12';

const sources={personal:'自行登记',original:'持有原件',timeline:'文字记录',check:'待核实'};
const examples={
  qualification:['证书名称','如 信息系统项目管理师','等级','如 高级'],
  competition:['赛事名称','如 城市定向挑战赛','奖项 / 名次','如 团体一等奖'],
  honor:['荣誉名称','如 年度优秀志愿者','荣誉 / 称号','如 优秀个人'],
  appointment:['聘书名称','如 社团特聘讲师','聘任职务','如 讲师']
};
const staged=new WeakMap();
export const pendingOriginals=form=>staged.get(form.querySelector('.da-editor'))||[];
export function documentFormHTML(row={}){
  const type=row.docType||'qualification';
  const options=(values,picked)=>Object.entries(values).map(([key,text])=>`<option value="${key}" ${key===picked?'selected':''}>${text}</option>`).join('');
  const field=(key,label,attributes='',kind='text')=>`<label class="da-field da-field-${key}"><span>${label}</span><input id="life-${key}" name="${key}" type="${kind}" value="${esc(row[key])}" ${attributes}></label>`;
  return `<div class="da-editor">
    <section class="da-edit-details">
      <div class="da-kind"><div data-da-art>${art(type)}</div><label class="da-field"><span>档案类型</span>
        <select name="docType" id="life-docType">${options(DOCUMENT_TYPES,type)}</select></label></div>
      ${field('title','档案名称','required maxlength="120" autocomplete="off"')}
      ${field('eventYear','取得年份','min="1900" max="2199" step="1" inputmode="numeric" placeholder="四位年份"','number')}
      ${field('result','奖项 / 等级','maxlength="90"')}
      ${field('issuer','签发机构','maxlength="120" placeholder="填写完整机构名称"')}
      ${field('number','证件编号','maxlength="80" autocomplete="off" placeholder="选填，保存后默认隐藏"')}
      <label class="da-field"><span>资料来源</span><select name="evidence" id="life-evidence">${options(sources,row.evidence||'personal')}</select></label>
      <label class="da-field da-field-notes"><span>私人备注</span><textarea id="life-notes" name="notes" rows="3" maxlength="6000" placeholder="选填，不写入导出清单">${esc(row.notes)}</textarea></label>
    </section>
    <section class="da-edit-more">
      <div class="da-edit-term">
        <h3>${icon('calendar')}日期与提醒</h3>
        ${field('issuedAt','签发日期','','date')}
        <label class="da-field"><span>有效期限</span>
          <select data-da-term>
            <option value="open">未设期限</option>
            <option value="fixed" ${row.expiresAt?'selected':''}>指定到期日</option>
            <option value="long" ${row.longTerm?'selected':''}>长期有效</option>
          </select>
        </label>
        <input type="hidden" name="longTerm" value="false" id="life-longTerm">
        ${field('expiresAt','到期日期','','date')}
        ${field('remindBefore','提前提醒（天）','min="1" max="180" step="1" required inputmode="numeric"','number')}
        <small data-document-hint aria-live="polite"></small>
      </div>
      <div class="da-edit-upload">
        <h3>${icon('clip')}凭证原件<span data-da-file-count></span></h3>
        <div data-da-stage>
          <button type="button" class="da-drop">${icon('upload')}${row.id?'追加原件':'选择原件'}<small>可多选，或拖放至此</small></button>
          ${fileInput()}<div data-da-queue></div>
          <small>JPG、PNG、WebP、HEIC、PDF · 每个不超过 20 MB</small>
          <small data-da-file-error role="alert"></small>
        </div>
        <small data-da-offline hidden>连接服务器后可在档案详情补充原件。</small>
      </div>
    </section>
  </div>`;
}
function bindUpload(editor,{allowFiles,existing}){
  const area=editor.querySelector('[data-da-stage]'),count=editor.querySelector('[data-da-file-count]');
  area.hidden=!allowFiles;editor.querySelector('[data-da-offline]').hidden=allowFiles;
  if(!allowFiles)return;
  const picker=area.querySelector('[data-df-picker]'),queue=area.querySelector('[data-da-queue]'),items=[];
  staged.set(editor,items);
  const paint=()=>{
    count.textContent=[existing?`已存 ${existing} 个`:'',items.length?`待上传 ${items.length} 个`:''].filter(Boolean).join(' · ');
    queue.innerHTML=items.map((file,i)=>`<div><span>${esc(file.name)}</span><small>${fileSize(file.size)}</small>
      <button type="button" aria-label="移除待上传文件" data-da-unpick="${i}">${icon('close')}</button></div>`).join('');
  };
  const add=files=>{
    const rejected=[];
    for(const file of files){
      if(items.length+(existing||0)>=20){rejected.push('每份档案最多保存 20 个原件');break;}
      if(!file.size||file.size>20*1024*1024||!/\.(jpe?g|png|webp|hei[cf]|pdf)$/i.test(file.name)){rejected.push('请检查 '+file.name+' 的格式和大小');continue;}
      if(items.some(f=>f.name===file.name&&f.size===file.size&&f.lastModified===file.lastModified))continue;
      items.push(file);
    }
    area.querySelector('[data-da-file-error]').textContent=rejected.join(' · ');
    paint();
  };
  area.querySelector('.da-drop').onclick=()=>picker.click();
  picker.onchange=()=>{add(picker.files);picker.value='';};
  queue.onclick=e=>{
    const button=e.target.closest('[data-da-unpick]');if(!button)return;
    items.splice(Number(button.dataset.daUnpick),1);paint();
  };
  for(const name of ['dragover','dragleave','drop'])area.addEventListener(name,event=>{
    event.preventDefault();area.classList.toggle('is-over',name==='dragover');
    if(name==='drop')add(event.dataTransfer.files);
  });
  paint();
}

export function bindDocumentEditor(root,options){
  const editor=root.querySelector('.da-editor'),term=editor.querySelector('[data-da-term]');
  const get=key=>editor.querySelector('#life-'+key);
  const label=(key,text)=>get(key).closest('label').querySelector('span').textContent=text;
  const hint=editor.querySelector('[data-document-hint]');
  const reminder=get('remindBefore');
  if(!reminder.value)reminder.value=30;
  function enable(key,value){
    get(key).disabled=!value;get(key).closest('label').hidden=!value;
  }
  function updateTerm(){
    const fixed=term.value==='fixed';
    enable('expiresAt',fixed);enable('remindBefore',fixed);
    get('expiresAt').required=fixed;
    get('expiresAt').min=get('issuedAt').value;
    get('longTerm').value=String(term.value==='long');
    const v=validity({expiresAt:get('expiresAt').value,remindBefore:reminder.value});
    hint.textContent=!fixed?'不安排到期提醒。':!v.start?'可提前 1 至 180 天提醒。':v.days<0?'这份档案已过期，可继续留存。':
      v.days===0?'今天到期。':v.reminding?'已进入提醒期，可在待办与提醒中查看。':`${v.start} 起提醒，${get('expiresAt').value} 到期。`;
  }
  function updateType(){
    const type=get('docType').value,credential=ARCHIVE_CREDENTIALS.includes(type);
    const [title,placeholder,result,resultHint]=examples[type]||['档案名称','如 我的'+DOCUMENT_TYPES[type],'',''];
    for(const key of ['result','eventYear','evidence'])enable(key,credential);
    label('title',title+' *');get('title').placeholder=placeholder;
    label('result',result);get('result').placeholder=resultHint;
    label('eventYear',type==='competition'?'参赛年份':'取得年份');
    label('issuer',credential?'颁发单位':'签发机构');label('number',credential?'证书编号':'证件编号');
    label('issuedAt',type==='appointment'?'聘任日期':'签发日期');
    editor.querySelector('[data-da-art]').innerHTML=art(type);
    term.querySelector('[value=open]').disabled=!credential;
    term.querySelector('[value=long]').disabled=['passport','visa'].includes(type);
    if(term.selectedOptions[0]?.disabled)term.value='fixed';
    else if(credential&&!get('expiresAt').value&&term.value==='fixed')term.value='open';
    updateTerm();
  }
  get('docType').onchange=updateType;
  term.onchange=updateTerm;
  for(const key of ['expiresAt','issuedAt','remindBefore'])get(key).oninput=updateTerm;
  updateType();bindUpload(editor,options);
}

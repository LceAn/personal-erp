import {uiIcon} from './icons.js?v=20270101.12';

const BOT='bot-list', FORMAT='jiadice.plugin/v1';
const permissions = pkg => pkg.kind===BOT?'通过原有库存接口读写，受只读开关限制':pkg.source===BOT?'只读当前 BOT_list 库存、项目和出入库记录':
  pkg.kind==='web'?'在新标签页打开你配置的网页':'只读你配置的 JSON 接口';
const version = pkg => 'v'+pkg.version;
const fileName = pkg => pkg.id+'-'+pkg.version+'.jdcplugin';
const plain = pkg => JSON.stringify(pkg,null,2);
const details = pkg => pkg.report?.metrics.map(m=>m.label).join('、') || '';
const strings = {value:'直接显示',count:'计数',sum:'求和',avg:'平均值',min:'最小值',max:'最大值'};

export function createPackageUI({dialog,esc,action,dialogHeader,message,request,update,platform,context,confirmAction}) {
  let review, examples=[],target,source;
  function reset() { review=null; target=null; source=null; }
  function show(html) {
    dialog.innerHTML=html;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop=0;
    dialog.querySelector('.close-button')?.focus({preventScroll:true});
  }
  function status(text,error=true) {
    message(dialog.querySelector('.pc-status'),text,error);
  }
  function download(pkg) {
    platform.downloadFile({content:plain(pkg)+'\n',name:fileName(pkg),type:'application/json'});
  }
  function library(row) {
    reset();
    target=row;
    const template = examples.map((pkg,i)=>{
      if (row && pkg.id!==row.package.id) return '';
      const installed = [context().bot,...context().apps].find(r=>r.package?.id===pkg.id);
      const current = installed?.package.version===pkg.version;
      return `<div class="pk-example">
        <div class="pc-line"><b class="pc-grow">${esc(pkg.name)} <small>${version(pkg)}</small></b>
        <button type="button" class="pc-quiet" data-pc="kit-download" data-num="${i}">下载</button>
        <button type="button" class="secondary-button" data-pc="kit-example" data-num="${i}" ${current?'disabled':''}>${current?'使用中':'预览'}</button></div>
        <small>${esc(pkg.description)}</small></div>`;
    }).join('');
    show(`<div class="pc-board">${dialogHeader(row?'更新 '+row.name:'安装插件包','box')}
      ${row?`<p>当前版本 ${version(row.package)} · ${esc(row.package.id)}。更新时保留原有地址、令牌和开关。</p>`:''}
      <label class="pk-drop">${uiIcon('box')}<b>选择或拖入 .jdcplugin 文件</b>
        <small>UTF-8 JSON · 最大 32 KiB</small><input type="file" accept=".jdcplugin,.json,application/json" aria-label="选择插件包"></label>
      <p class="pc-status" role="status"></p>
      <p>插件包描述如何连接和显示已有服务。请先运行外部应用。源码压缩包、安装脚本和 Docker 镜像无法直接导入。</p>
      ${template?`<div class="pk-library"><h3>随附示例</h3>${template}</div>`:''}
      <div class="pc-line pc-actions">${action('kit-code',uiIcon('edit')+'编辑 JSON')}${row?'':action('kit-create','制作插件包')}</div></div>`);
  }
  async function open(row) {
    library(row);
    if (examples.length) return;
    const node=dialog.firstElementChild;
    try {
      examples=(await request(null,'/examples')).examples;
      if (dialog.open && dialog.firstElementChild===node && !node.dataset.uploading) library(row);
    } catch(error) { if (dialog.firstElementChild===node) status(error.message); }
  }
  async function inspect(pkg) {
    const node=dialog.firstElementChild, current=context();
    status('正在检查包格式和版本…',false);
    const plan=await request({action:'inspect',id:target?.id,package:pkg});
    if (current!==context() || !dialog.open || node!==dialog.firstElementChild) return;
    review=plan;
    source=plan.package;
    const p=source, bot=p.kind===BOT, local=p.source===BOT, web=p.kind==='web';
    const row=plan.id && [current.bot,...current.apps].find(r=>r.id===plan.id);
    const label=row?'确认更新':'安装并启用';
    show(`<form data-kit="install" autocomplete="off">${dialogHeader(row?'确认更新':'确认安装',p.icon)}
      <div class="pk-preview"><strong>${esc(p.name)}</strong> <b>${row?'v'+plan.version+' → ':''}${version(p)}</b>
        <small>${esc(p.id)}${p.author?' · 作者自述 '+esc(p.author):''}</small>
        <p>${esc(p.description)}</p></div>
      <div><b>需要的权限</b><p>${permissions(p)}。不访问财务账本。</p></div>
      ${details(p)?`<p>统计指标 · ${esc(details(p))}${p.report.groups?' · 分类图':''}${p.report.table?' · 明细表':''}</p>`:''}
      ${row?`<p>将保留显示偏好、授权和当前${row.enabled?'启用':'停用'}状态。${row.enabled && !web?'安装前会试读当前连接。':''}更新后可回退上一版。</p>`:`
        ${bot?'':`<label>显示名称<input name="name" value="${esc(p.name)}" maxlength="32" required></label>`}
        ${local?'':`<label>${web?'网页地址':bot?'服务根地址':'JSON 接口地址'}<input name="url" type="url" required maxlength="1024" value="${bot?esc(current.defaultURL):''}" placeholder="https://…" autocomplete="off"></label>`}
        ${!local&&!bot&&!web?'<label>原应用网址（选填）<input name="appURL" type="url" maxlength="1024" placeholder="填写后可从看板打开原应用"></label>':''}
        ${local||web?'':`<label>访问令牌（选填）<input name="token" type="password" autocomplete="new-password" maxlength="2048" ${window.isSecureContext?'':'disabled'}
          placeholder="${!window.isSecureContext?'通过 HTTPS 访问后填写':bot?'默认连接留空沿用服务器令牌':'仅用于此接口'}"></label><small>内网接口需要在服务器上授权。请勿将密钥放在网址中。</small>`}
        ${bot?'<label class="pc-check"><input name="readOnly" type="checkbox" checked>只读模式</label>':'<label class="pc-check"><input name="pinned" type="checkbox" checked>固定到侧栏和「全部功能」</label>'}`}
      <details><summary>检查插件包内容</summary><pre>${esc(plain(p))}</pre></details>
      <p class="pc-status" role="status"></p>
      <div class="pc-line pc-actions">${action('kit-back','返回','pc-quiet')}${action('kit-download','下载包')}<div class="pc-grow"></div>
        <button class="primary-button" type="submit">${label}</button></div></form>`);
  }
  async function upload(file) {
    if (!file) return;
    const node=dialog.firstElementChild;
    try {
      node.dataset.uploading='1';
      if (file.size>32768 || !/\.(jdcplugin|json)$/i.test(file.name)) throw new Error('请选择不超过 32 KiB 的 .jdcplugin 或 JSON 文件。');
      const pkg=JSON.parse(await file.text());
      if (node===dialog.firstElementChild && dialog.open) await inspect(pkg);
    } catch(e) { if (node===dialog.firstElementChild) status(e instanceof SyntaxError?'无法读取 JSON，请检查文件内容。':e.message); }
  }
  function metric() {
    return `<div class="pk-field"><div class="pc-line">
      <input name="label" aria-label="指标名称" maxlength="32" placeholder="指标名称" required>
      <select name="op" aria-label="统计方法">${Object.entries(strings).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select>
      ${action('kit-less','移除','pc-quiet')}</div>
      <div class="pc-line"><input name="path" aria-label="字段路径" placeholder="字段路径，如 data.total" required>
        <input name="unit" aria-label="单位" placeholder="单位" maxlength="16"></div>
      <input name="field" aria-label="数组内数值字段" placeholder="数组内数值字段，如 amount（纯数字数组留空）" hidden></div>`;
  }
  function create() {
    reset();
    show(`<form data-kit="create">${dialogHeader('制作插件包','box')}
      <p>为已运行的工具制作可分享的连接配置。地址和访问令牌在安装时单独填写。</p>
      <label>接入方式<select name="type"><option value="http">JSON 接口 · 自定义统计</option><option value="web">网页应用 · 新标签页</option><option value="bot-list">BOT_list · 只读统计</option></select></label>
      <label>插件名称<input name="name" required maxlength="32" placeholder="例如 家庭网络统计"></label>
      <div class="pc-fields"><label>唯一 ID<input name="identity" required maxlength="64" placeholder="my.home-stats"></label>
      <label>版本<input name="version" required value="1.0.0"></label></div>
      <small>发布更新时保持 ID 和接入方式不变，并调高版本号。</small>
      <div class="pk-mapping"><h3>指标映射</h3>
        <p>嵌套字段用点号分隔。例如把 <code>{"data":{"total":8}}</code> 的字段路径写成 <code>data.total</code>。对列表计数时填列表路径。</p>
        <div class="pk-rows">${metric()}</div>${action('kit-more',uiIcon('plus')+'添加指标')}</div>
      <p class="pc-status" role="status"></p>
      <div class="pc-line pc-actions">${action('kit-code','高级 JSON','pc-quiet')}<div class="pc-grow"></div>
        <button class="primary-button" type="submit">生成并预览</button></div></form>`);
  }
  function build(form) {
    const f=form.elements,web=f.type.value==='web';
    const pkg={format:FORMAT,id:f.identity.value.trim(),version:f.version.value.trim(),kind:web?'web':'dashboard',
      icon:web?'globe':'chart',name:f.namedItem('name').value.trim()};
    if (!web) {
      pkg.source=f.type.value;
      pkg.report={metrics:[...form.querySelectorAll('.pk-field')].map(block=>{
        const attr=k=>block.querySelector('[name="'+k+'"]').value.trim();
        const op=attr('op');
        return {label:attr('label'),path:attr('path'),op,unit:attr('unit'),...(!['value','count'].includes(op)?{field:attr('field')}:{})};
      })};
    }
    return pkg;
  }

  function editor(pkg) {
    show(`<form data-kit="editor">${dialogHeader('编辑插件包','box')}
      <p>保留 ID 并提高版本即可更新。包内请勿填写私人地址、密钥或个人资料。可参考随附示例添加分组图和表格。</p>
      <label>插件 JSON<textarea name="json" spellcheck="false" rows="15" required>${esc(plain(pkg))}</textarea></label>
      <p class="pc-status" role="status"></p><div class="pc-line pc-actions">${action('kit-back','返回')}
      <div class="pc-grow"></div><button type="submit" class="primary-button">检查并预览</button></div></form>`);
  }
  async function act(key,row,button) {
    const state=context();
    try {
      if (key==='kit-library') return open(row);
      if (key==='kit-create') return create();
      if (key==='kit-more') {
        const list=dialog.querySelector('.pk-rows');
        if (list.children.length>=12) return status('最多添加 12 项指标。');
        list.insertAdjacentHTML('beforeend',metric());
        list.lastElementChild.querySelector('input').focus();
      }
      if (key==='kit-less') {
        const block=button.closest('.pk-field');
        if (block.parentElement.children.length===1) return status('请保留至少一个指标。');
        block.remove();
      }
      if (key==='kit-back') return open(target);
      if (key==='kit-code') {
        if (row) target=row;
        const form=button.form;
        return editor(form?.dataset.kit==='create'?build(form):row?.package || target?.package || source || examples.at(-1) ||
          {format:FORMAT,id:'my.tool',kind:'web',version:'1.0.0',name:'我的工具'});
      }
      if (key==='kit-example') await inspect(examples[button.dataset.num]);
      if (key==='kit-download') download(row?.package || (button.dataset.num!==undefined?examples[button.dataset.num]:source));
      if (key==='kit-rollback' || key==='kit-uninstall') {
        const back=key==='kit-rollback';
        const ok=await confirmAction({title:back?'回退至 v'+row.previousVersion+'？':'卸载「'+row.name+'」？',
          text:back?'将恢复上一版插件包，保留当前连接配置。本操作不会还原或修改业务数据。':
            '将移除此账号的插件和连接配置。外部服务与数据保留。'+(row.kind===BOT?'使用此库存的看板也会暂时无法读取。':''),
          confirmLabel:back?'回退':'卸载',danger:!back});
        if (ok && context()===state) return update({id:row.id,action:back?'rollback':row.kind===BOT?'uninstall':'remove'});
      }
    } catch(e) { if (context()===state) status(e.message); }
  }
  async function submit(form) {
    try {
      if (form.dataset.kit==='create') return await inspect(build(form));
      if (form.dataset.kit==='editor') return await inspect(JSON.parse(form.elements.json.value));
      if (!review) return;
      const f=new FormData(form);
      await update({action:'install',id:review.id,reviewedVersion:review.version||'',package:review.package,
        ...Object.fromEntries(f),pinned:f.has('pinned'),readOnly:f.has('readOnly')},form.querySelector('.pc-status'));
    } catch(e) { if (form.isConnected) status(e instanceof SyntaxError?'JSON 格式有误，请核对括号、引号与逗号。':e.message); }
  }
  dialog.addEventListener('change',event=>{
    const el=event.target;
    if (el.type==='file') { upload(el.files[0]); el.value=''; }
    if (el.name==='type') {
      const block=dialog.querySelector('.pk-mapping');
      block.hidden=el.value==='web';
      block.querySelectorAll('input,select').forEach(node=>node.disabled=block.hidden);
      if (el.value===BOT) block.querySelector('p').textContent='可选择 inventory、projects、movements 三个数组，例如对 inventory 计数，或对 quantity 字段求和。';
      else block.querySelector('p').textContent='嵌套字段用点号分隔，例如 data.total。对列表计数时填列表路径。';
    }
    if (el.name==='op') el.closest('.pk-field').querySelector('[name=field]').hidden=['value','count'].includes(el.value);
  });
  for (const event of ['dragover','drop']) dialog.addEventListener(event,e=>{
    e.preventDefault();
    if (event==='drop' && e.target.closest('.pk-drop')) upload(e.dataTransfer.files[0]);
  });
  return {act,submit,reset};
}

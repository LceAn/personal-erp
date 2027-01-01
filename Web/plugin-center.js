import {createPackageUI} from './plugin-packages.js?v=20270101.12';
import {reportHTML} from './plugin-report.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';

const icons = {globe:'网页',server:'服务器',home:'家庭',chart:'统计',box:'物品',calendar:'日历',chip:'芯片',cloud:'云端',book:'阅读',device:'设备'};
const types = {web:'网页应用',dashboard:'数据看板','bot-list':'原生插件'};
const botID = 'bot-list';
const checked = value => value ? ' checked' : '';
const icon = name => uiIcon(Object.hasOwn(icons,name) ? name : 'globe');
const action = (key,label,style='secondary-button') =>
  `<button type="button" class="${style}" data-pc="${key}">${label}</button>`;
function message(el,text,error=false) {
  if (!el) return;
  el.textContent=text;
  el.classList.toggle('pc-error',error);
}
function summary(result) {
  if (result.metrics) return `已连接 · 读取到 ${result.metrics.length} 项指标`;
  return `${result.degraded?'回退数据，只能查看':'已连接'} · ${result.inventory} 种元器件 · ${result.projects} 个项目 · ${result.parts} 条 BOM`;
}

export function createPluginCenter({settings,platform,confirmAction,esc,expire,notify,changed,defaultTab,tabOptions,saveTab}) {
  const dialog = document.getElementById('plugin-dialog');
  let owner='', account, catalog, busy=false, legacyKey='', viewOnly=false;
  const find = id => id===botID ? catalog.bot : catalog.apps.find(row=>row.id===id);
  const kits=createPackageUI({dialog,esc,action,dialogHeader,message,request,update,platform,context:()=>catalog,confirmAction});
  function tools(row) {
    if (!row.package || viewOnly) return '';
    return `<details class="pk-tools"><summary>插件包 · v${esc(row.package.version)}</summary>
      <p>${esc(row.package.id)} · ${esc(row.package.description || row.name)}</p>
      <div class="pc-line">${action('kit-library','更新插件')}${action('kit-code','编辑包')}${action('kit-download','导出包')}
      ${row.previousVersion?action('kit-rollback','回退至 v'+esc(row.previousVersion)):''}
      ${action('kit-uninstall','卸载','pc-quiet pc-red')}</div></details>`;
  }
  function card(row) {
    if (row.installed===false) return '';
    const bot = row.id===botID, locked = bot && catalog.locked;
    const detail = bot ? (row.defaultConnection ? '默认连接' : '自定义连接')+' · '+(row.readOnly?'只读':'可读写')
      : types[row.kind] + (row.pinned?' · 已固定到导航':'');
    const launch = bot ? document.getElementById('plugin-open-stock').innerHTML :
      action('open',row.kind==='web'?'打开网页 ↗':'查看看板','primary-button');
    return `<article class="card pc-card" data-row="${esc(row.id)}">
      <div class="pc-line"><span class="pc-icon">${icon(bot?'chip':row.icon)}</span>
        <div class="pc-grow"><h3>${esc(row.name)}${bot?' <span>BOT_list</span>':''}</h3><p>${detail}</p></div>
        <span class="pc-state ${row.enabled?'pc-enabled':''}">${locked?'服务器已禁用':row.enabled?'已启用':'已停用'}</span>
      </div>
      ${bot?`<div class="pc-route">
        <strong>${uiIcon('home')}家底册</strong><span>→</span><strong>${uiIcon('server')}BOT_list</strong><span>→</span><strong>${uiIcon('database')}独立库存</strong>
      </div><p>元器件、项目 BOM 和出入库记录保存在 BOT_list，不计入家庭净资产。停用插件会保留库存。</p>` :
        row.description ? `<p>${esc(row.description)}</p>` : ''}
      <div class="pc-address"><code>${row.package?.source===botID?'数据来源 · 当前 BOT_list':esc(row.url)}</code>${row.hasToken?`<span>${uiIcon('key')}${row.tokenSource==='environment'?'服务器令牌':'已配置令牌'}</span>`:''}</div>
      <p class="pc-status" role="status"></p>
      <div class="pc-line pc-actions">
        ${row.enabled?launch:''}
        ${!locked&&!viewOnly?`${action('edit',uiIcon('sliders')+'配置')}${row.kind!=='web'?action('test','测试连接'):''}
          <div class="pc-grow"></div>${action('toggle',row.enabled?'停用':'启用',row.enabled?'pc-quiet':'primary-button')}
          ${!bot&&!row.package?action('remove','移除','pc-quiet pc-red'):''}`:''}
      </div>
      ${locked?'':tools(row)}
    </article>`;
  }
  function paint() {
    const {bot,apps} = catalog;
    settings.innerHTML = `<div class="pc-line pc-head">
      <div class="pc-grow"><h2>已接入的服务</h2><p>${viewOnly?'当前为只读模式。':'连接配置跟随当前管理员账号，在各设备间同步。'}</p></div>
      ${action('refresh',uiIcon('refresh')+'刷新','pc-quiet')}
      ${viewOnly?'':action('new','添加连接')+action('kit-library',uiIcon('plus')+'上传安装','primary-button')}
    </div>
    <p class="pc-status" role="status"></p>
    ${viewOnly?'':`<div class="pk-entry pc-line"><span class="pc-icon">${uiIcon('box')}</span>
      <div class="pc-grow"><h3>插件包</h3><p>安装 .jdcplugin 文件，或为已有网页和 JSON 接口制作插件。</p></div>
      ${action('kit-library','查看示例','pc-quiet')}${action('kit-create',uiIcon('edit')+'制作插件包')}</div>`}
    ${card(bot)}
    <h3 class="pc-sub">外置插件 <span>${apps.length}</span></h3>
    ${apps.length?apps.map(card).join(''):`<div class="pc-starters">${['web','dashboard'].map(kind=>
      `<button type="button" data-pc="${kind}" ${viewOnly?'disabled':''}>${uiIcon(kind==='web'?'globe':'chart')}
      <span><b>${types[kind]}</b><small>${kind==='web'?'添加已有工具的网址，在新标签页打开':'连接 JSON 接口，在家底册内查看指标'}</small></span>${uiIcon('plus')}</button>`).join('')}</div>`}`;
  }
  function renderShortcuts() {
    document.querySelectorAll('.pc-shortcuts').forEach(el=>el.remove());
    const apps = catalog?.apps.filter(row=>row.pinned && row.enabled);
    if (!apps?.length) return;
    const buttons = mobile => apps.map(row=>`<button type="button" data-pc-open="${esc(row.id)}"
      ${mobile?`data-plugin-label="${esc(row.name+' '+row.description+' '+types[row.kind])}"`:'class="nav-item"'}
      title="${esc(row.name)}" aria-label="${esc(row.name)}">${icon(row.icon)}<span>${mobile?
        `<strong>${esc(row.name)}</strong><small>${types[row.kind]}${row.kind==='web'?' ↗':''}</small>`:esc(row.name)}</span></button>`).join('');
    document.querySelector('.nav-list')?.insertAdjacentHTML('beforeend',`<div class="rail-section pc-shortcuts"><p class="nav-label">扩展插件</p>${buttons(false)}</div>`);
    document.querySelector('.feature-directory-groups')?.insertAdjacentHTML('beforeend',`<section class="mobile-more-section pc-shortcuts" data-feature-section><h2>已接入的服务</h2><div class="mobile-more-grid">${buttons(true)}</div></section>`);
  }
  async function request(input,path='') {
    const {signal} = account;
    const response = await fetch('/api/plugins'+path,{cache:'no-store',signal,...(input?
      {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...input,revision:catalog.revision})}:{})});
    const body = await response.json();
    signal.throwIfAborted();
    if (response.status===401) expire();
    if (!response.ok) throw new Error(body.error || '加载失败，请刷新重试。');
    return body;
  }
  async function update(input, hint=settings.querySelector('.pc-status')) {
    if (busy || !account) return;
    busy=true;
    const target = dialog.open ? dialog : settings;
    const session = account;
    target.setAttribute('aria-busy','true');
    message(hint,input?.action==='test'?'正在测试连接…':'正在处理…');
    try {
      const next = await request(input);
      if (session!==account) return;
      if (input?.action==='test') return message(hint,summary(next.result),next.result.degraded);
      if (dialog.open) dialog.close();
      catalog = next;
      try {
        if (catalog.bot.connection) localStorage.removeItem(legacyKey);
        else if (localStorage.getItem(legacyKey)==='0') catalog.bot.enabled=false;
      } catch {}
      paint();
      changed(catalog.bot,input?.id===botID && input.enabled===true || input?.action==='install' && next.affected===botID && catalog.bot.enabled);
      if (input) {
        if (input.id===botID && input.action==='save' && input.defaultTab!==defaultTab()) saveTab(input.defaultTab);
        const notices = {install:input.reviewedVersion?'插件已更新，可在插件包中回退':'插件已安装并启用',rollback:'已回退插件版本',uninstall:'插件已卸载，库存已保留',toggle:input.enabled?'已启用插件':'已停用插件，数据已保留',reset:'已恢复默认连接',save:'插件配置已保存',remove:'已移除插件，外部服务未改变'};
        notify(notices[input.action]);
        if (next.result) {
          const row = next.affected ? find(next.affected) : input.id ? find(input.id) : catalog.apps.at(-1);
          message(settings.querySelector(`[data-row="${row.id}"] .pc-status`),summary(next.result));
        }
        try { localStorage.setItem('personal-erp.plugins.changed',Date.now().toString()); } catch {}
      }
    } catch (error) {
      if (session!==account) return;
      if (!catalog) {
        settings.innerHTML = `<p class="pc-status" role="alert"></p>${action('refresh','重新加载')}`;
        hint=settings.querySelector('.pc-status');
      }
      message(hint,error.message || '连接失败，请检查网络。',true);
    } finally {
      if (session===account) { busy=false; target.removeAttribute('aria-busy'); }
    }
  }
  function syncUser(user) {
    const key = user?.role==='admin' && user.id ? user.id+'|'+(user.sharedRole||'') : '';
    if (key===owner && settings.childNodes.length) return false;
    kits.reset();
    owner=key;
    account?.abort();
    account=null;
    catalog=null;
    busy=false;
    viewOnly=user?.sharedRole==='read';
    if (dialog.open) dialog.close();
    for (const el of [dialog,settings]) { el.replaceChildren(); el.removeAttribute('aria-busy'); }
    if (!key) settings.textContent='请使用管理员账号登录后管理扩展插件。';
    else {
      legacyKey='personal-erp.plugins.bot-list:'+user.id;
      account=new AbortController();
      settings.textContent='正在读取插件设置…';
      update();
    }
    return true;
  }
  window.addEventListener('storage',e=>{
    if (e.key==='personal-erp.plugins.changed' && account && !dialog.open) update();
  });

  function dialogHeader(title,mark) {
    return `<div class="pc-line"><span class="pc-icon">${icon(mark)}</span><h2 id="plugin-title" class="pc-grow">${esc(title)}</h2><button type="button" aria-label="关闭" data-pc="close" class="close-button">×</button></div>`;
  }
  function edit(row, kind=row?.kind || 'web') {
    const bot = kind===botID, web = kind==='web', local=row?.package?.source===botID;
    const choice = key=>`<button type="button" data-pc="${key}" aria-pressed="${key===kind}">${uiIcon(key==='web'?'globe':'chart')}${types[key]}</button>`;
    const secret = row?.tokenSource==='environment'?'使用服务器令牌':row?.hasToken?'已保存令牌':'未配置令牌';
    const url = row?.url || '';
    const secure = window.isSecureContext;
    dialog.innerHTML = `<form autocomplete="off" data-row="${esc(row?.id)}" data-kind="${kind}">
      ${dialogHeader(bot?'配置 BOT_list':row?'配置'+types[kind]:'添加插件',bot?'chip':row?.icon||'globe')}
      ${row?'':`<div class="pc-choice">${choice('web')}${choice('dashboard')}</div>`}
      <p>${local?'复用当前 BOT_list 连接。本看板只能读取统计数据。':bot?'只修改家底册的连接方式。切换地址不会搬迁库存，也不会改变原服务的令牌。':web?
        '用新标签页打开已有网站。需要登录时，请在该网站登录。':'家底册通过 GET 读取指标，打开看板时更新。接口不会收到你的账本或登录信息。'}</p>
      ${bot?'':`<div class="pc-fields"><label>名称<input name="name" autocomplete="off" maxlength="32" value="${esc(row?.name)}" placeholder="例如 家庭服务器" required></label>
        <label>图标<select name="icon">${Object.entries(icons).map(([key,label])=>`<option value="${key}" ${key===(row?.icon || (web?'globe':'chart'))?'selected':''}>${label}</option>`).join('')}</select></label></div>`}
      <label ${local?'hidden':''}>${web?'网页地址':bot?'服务根地址':'JSON 接口地址'}<input name="url" ${local?'disabled':''} type="url" maxlength="1024" spellcheck="false" autocomplete="off" value="${esc(url)}" placeholder="${web?'https://example.com/':bot?esc(catalog.defaultURL):'https://example.com/metrics'}" required></label>
      ${!local&&!web&&!bot?`<label>原应用网址（选填）<input type="url" name="appURL" maxlength="1024" placeholder="填写后可从看板打开原应用" value="${esc(row?.appURL)}"></label>`:''}
      ${bot?'':`<label>用途说明（选填）<input name="description" maxlength="160" placeholder="简要说明这个工具的用途" value="${esc(row?.description)}"></label>`}
      ${local?'':web?'<p>请填写可信的 HTTP 或 HTTPS 网址，地址中不要包含账号、密码或查询参数。</p>':`
        <label>${bot?'访问令牌':'Bearer 令牌'}（选填）<input name="token" type="password" autocomplete="new-password" maxlength="2048" ${secure?'':'disabled'}
          placeholder="${secure?secret+(row?.hasToken?'，留空保留':''):'请通过 HTTPS 访问家底册后填写'}"></label>
        ${row?.hasToken?'<label class="pc-check"><input name="clearToken" type="checkbox">不使用令牌</label>':''}
        <p data-pc-warning hidden>新地址不会收到原令牌。请提供新令牌，或选择不使用令牌。</p>
        <details><summary>${bot?'可连接的地址与默认设置':'接口格式与内网连接'}</summary>
          ${bot?`<p>默认地址为 <code>${esc(catalog.defaultURL)}</code>。只填根地址，不带 /api/data。恢复默认连接会恢复服务器的地址和令牌，保留开关与只读设置。</p>`:row?.package?.report?`<p>已按插件包定义的字段读取，连接时请提供对应的 JSON 数据。</p>`:`
          <p>返回 1 至 12 个指标。每项填写名称和数值，可附单位。示例</p>
          <pre>{"metrics":[{"label":"在线设备","value":8,"unit":"台"}],"note":"家庭网络"}</pre>`}
          <p>支持公网 HTTPS 标准端口。新增内网服务时，请先把根地址加入家底册服务器的 ERP_PLUGIN_ORIGINS 环境变量并重启。令牌单独填写，网址中不要放密钥。</p>
        </details>`}
      ${bot?`<label>打开库存时显示（本设备）<select name="defaultTab">${Object.entries(tabOptions).map(([key,label])=>
        `<option value="${key}" ${defaultTab()===key?'selected':''}>${esc(label)}</option>`).join('')}</select></label>
        <label class="pc-check"><input type="checkbox" name="readOnly"${checked(row.readOnly)}>只读模式，禁止通过家底册修改库存</label>`:
        `<label class="pc-check"><input type="checkbox" name="pinned"${checked(row?.pinned!==false)}>固定到侧栏和「全部功能」</label>`}
      <p role="status" class="pc-status"></p>
      <div class="pc-line pc-actions">
        ${bot&&!row.defaultConnection?action('reset','恢复默认连接','pc-quiet'):''}
        ${action(web?'preview':'test',web?'预览网页 ↗':'测试连接')}
        <div class="pc-grow"></div><button type="submit" class="primary-button">${row?'保存配置':'添加并启用'}</button>
      </div></form>`;
    if (!dialog.open) dialog.showModal();
  }
  function draft(form) {
    const fields = new FormData(form);
    return {id:form.dataset.row || undefined,kind:form.dataset.kind,draft:true,
      ...Object.fromEntries(fields),readOnly:fields.has('readOnly'),clearToken:fields.has('clearToken'),pinned:fields.has('pinned')};
  }
  function launchWeb(value) {
    const url=URL.parse(value);
    if (!url || !['https:','http:'].includes(url.protocol) || url.username || url.password || url.search)
      return message(dialog.querySelector('.pc-status'),'请填写完整网址，不含账号、密码或查询参数。',true);
    window.open(url.href,'_blank','noopener,noreferrer');
  }
  async function launch(row) {
    if (!row?.enabled || busy) return;
    document.getElementById('mobile-more-sheet')?.close();
    if (row.kind==='web') return launchWeb(row.url);
    dialog.innerHTML=`<div class="pc-board" data-row="${esc(row.id)}">${dialogHeader(row.name,row.icon)}
      <div class="pk-report"></div><p role="status" class="pc-status">正在读取看板…</p>
      <div class="pc-line">${action('open',uiIcon('refresh')+'刷新')}${row.appURL?action('external','打开原应用 ↗'):''}<small>只读 · ${row.package?.source===botID?'BOT_list':esc(new URL(row.url).host)}</small></div></div>`;
    if (!dialog.open) dialog.showModal();
    const panel=dialog.querySelector('.pk-report');
    const hint=dialog.querySelector('.pc-status');
    try {
      const data=await request(null,'/dashboard/'+row.id);
      panel.innerHTML=reportHTML(data,esc);
      message(hint,data.degraded?'库存回退数据，仅供核对':data.note||'');
    } catch(error) { message(hint,error.message,true); }
  }
  async function act(event) {
    const key=event.target.closest('[data-pc]')?.dataset.pc;
    if (!key || busy) return;
    if (key==='close') return dialog.close();
    if (key==='refresh') return update();
    const container=event.target.closest('[data-row]');
    const id=container?.dataset.row;
    const row=id && find(id);
    if (key==='open') return launch(row);
    if (key==='external' && row?.enabled && row.appURL) return launchWeb(row.appURL);
    if (viewOnly) return;
    if (key.startsWith('kit-')) return kits.act(key,row,event.target.closest('[data-pc]'));
    const form=event.target.closest('form');
    const hint=container?.querySelector('.pc-status');
    if (key==='edit' || key==='new') return edit(row);
    if (key==='web' || key==='dashboard') {
      if (form?.dataset.kind===key) return;
      const saved=form && draft(form);
      edit(null,key);
      if (saved) {
        const fields=dialog.querySelector('form').elements;
        for (const field of ['name','description','url']) fields.namedItem(field).value=saved[field];
        fields.pinned.checked=saved.pinned;
      }
      return;
    }
    if (key==='preview') return launchWeb(form.elements.url.value);
    if (key==='test') {
      if (form && !form.reportValidity()) return;
      return update({action:key,id,...(form?draft(form):{})},hint);
    }
    if (key==='toggle') return update({action:key,id,enabled:!row.enabled},hint);
    if (key==='remove' || key==='reset') {
      const session=account, state=catalog;
      const confirmed=await confirmAction(key==='remove'?
        {title:'移除「'+row.name+'」？',text:'将删除本账号保存的插件配置和令牌。外部服务及其数据会保留。',confirmLabel:'移除',danger:true}:
        {title:'恢复默认连接？',text:'将使用服务器默认地址和令牌。当前自定义连接会被替换，两边的库存都不会改变。',confirmLabel:'恢复默认'});
      if (confirmed && session===account && catalog===state) return update({action:key,id},hint);
    }
  }
  settings.addEventListener('click',act);
  dialog.addEventListener('click',act);
  dialog.addEventListener('close',()=>{if (!dialog.open) { dialog.replaceChildren(); kits.reset(); }});
  dialog.addEventListener('cancel',event=>{if (busy) event.preventDefault();});
  dialog.addEventListener('submit',event=>{
    event.preventDefault();
    if (event.target.dataset.kit) return kits.submit(event.target);
    update({...draft(event.target),action:'save'},dialog.querySelector('.pc-status'));
  });
  dialog.addEventListener('input',event=>{
    const form=event.target.form;
    if (!form) return;
    message(form.querySelector('.pc-status'),'');
    const {clearToken,token,url}=form.elements;
    if (clearToken) {
      token.disabled=clearToken.checked || !window.isSecureContext;
      if (clearToken.checked) token.value='';
      const prev=find(form.dataset.row);
      const next=URL.parse(url.value);
      const address=prev.kind===botID?next?.origin:next?.href;
      form.querySelector('[data-pc-warning]').hidden=address===prev.url || clearToken.checked || !!token.value;
    }
  });
  document.addEventListener('click',event=>{
    const button=event.target.closest('[data-pc-open]');
    if (button && catalog) launch(find(button.dataset.pcOpen));
  });
  return {syncUser,renderShortcuts};
}

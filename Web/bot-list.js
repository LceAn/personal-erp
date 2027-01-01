import {recordCSV} from './record-tools.js?v=20270101.12';
import {reportHTML} from './plugin-report.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';
import {bomStatuses, partKey, planPurchases, restockNeeded, stockValue} from './bot-list-model.js?v=20270101.12';

const num = value => Number(value).toLocaleString('zh-CN');
const price = value => '¥' + value.toLocaleString('zh-CN', {minimumFractionDigits:2, maximumFractionDigits:2});
const settingsLink = '<a class="bl-link" href="#settings?tab=integrations&amp;section=plugins">插件设置</a>';


export function mountBotList({root, signal, readOnly, expire, notify, esc, platform, defaultTab}) {
  let perPage = 40;
  let data, plan, shortage, low, project, pending, busy = false;
  let tab = defaultTab(), query = '', category = '', lowOnly = false, page = 0;
  const canEdit = () => !readOnly && !data.readOnly && !data.degraded;
  const button = (action, label, id = '', primary = false) =>
    `<button type="button" class="bl-btn${primary ? ' bl-primary' : ''}" data-bl="${action}" data-id="${esc(id)}">${label}</button>`;
  const edit = (...args) => canEdit() ? button(...args) : '';
  const empty = message => `<p class="bl-empty">${message}</p>`;
  const options = (list, selected) => list.map(value =>
    `<option value="${esc(value)}" ${value === selected ? 'selected' : ''}>${esc(value)}</option>`).join('');
  const identity = item => `<div class="bl-name"><strong>${esc(item.name)}</strong><small>${esc([
    item.model !== item.name && item.model, item.category, item.package, item.fromPack, item.note,
  ].filter(Boolean).join(' · '))}</small></div>`;
  const partActions = (part, row) => !canEdit() ? '' : `<div class="bl-actions">
    ${part.allocation ? edit('return', '退回库存', part.id) :
      `${row && !row.missing ? edit('allocate', '从库存领用', part.id, true) : ''}
       ${part.quantity ? edit('status', '改状态', part.id) : ''}`}
  </div>`;

  function header() {
    const ready = plan.length - shortage.length;
    const total = data.inventory.reduce((sum, item) => sum + stockValue(item), 0);
    const tabs = [['stock','总库存',data.inventory.length],['bom','项目 BOM',data.projects.length],
      ['shopping','待购',shortage.length],['history','出入库',data.movements.length]];
    return `<div class="bl-top"><div class="bl-status"><i></i>BOT_list <span>·</span> r${data.revision}${!canEdit() ? ' · 只读' : ''}</div>
      <div class="bl-actions">${button('refresh', uiIcon('refresh') + '刷新')}${button('export', '导出 JSON')}${settingsLink}</div>
      </div>
      ${data.degraded ? '<p class="bl-alert" role="alert">BOT_list 正在使用回退数据。请先检查原服务和备份，恢复后刷新。</p>' : ''}
      <div class="bl-stats">
        <div class="bl-value"><span>库存估值</span><strong>${price(total)}</strong><small>独立库存，不计入净资产</small>${uiIcon('chip')}</div>
        <button type="button" data-bl="low" class="bl-stat"><span>需补货 ${uiIcon('chevron')}</span><strong>${num(low.length)} <small>种</small></strong><small>共 ${num(data.inventory.length)} 种规格</small></button>
        <button type="button" data-bl="shopping" class="bl-stat"><span>采购缺口 ${uiIcon('chevron')}</span><strong>${num(shortage.length)} <small>项</small></strong><small>另有 ${ready} 项可领用</small></button>
      </div>
      ${data.report?`<details class="pk-stock"><summary>库存统计与分类分布</summary><div class="pk-report">${reportHTML(data.report,esc)}</div></details>`:''}
      ${data.reportError?'<p>插件包内的统计字段不匹配，请检查插件版本。</p>':''}
      <nav class="bl-tabs" aria-label="库存分区">${tabs.map(([id,label,count]) =>
        `<button type="button" data-bl="${id}" aria-pressed="${tab === id}">${label}<small>${num(count)}</small></button>`).join('')}</nav>`;
  }

  function stock() {
    const categories = [...new Set(data.inventory.map(row => row.category).filter(Boolean))];
    if (!categories.includes(category)) category = '';
    return `<div class="bl-tools">
      <label class="bl-search">${uiIcon('search')}<input type="search" value="${esc(query)}" placeholder="名称、型号、封装、位置" aria-label="搜索库存" data-bl-search></label>
      <select aria-label="库存分类" data-bl-category><option value="">全部分类</option>${options(categories,category)}</select>
      <button type="button" class="bl-btn" aria-pressed="${lowOnly}" data-bl="filter">需补货</button>
      ${button('clear','清除筛选')}${button('stockCsv','导出库存')}
      ${edit('addItem',uiIcon('plus')+'新增器件','',true)}</div>
      <div data-bl-items></div>`;
  }

  function pageList(rows, rowHTML) {
    page = Math.max(0, Math.min(page, Math.ceil(rows.length / perPage) - 1));
    const start = page * perPage;
    return rows.slice(start, start + perPage).map(rowHTML).join('') +
      (rows.length > perPage ? `<footer class="bl-pager">${page ? button('prev','上一页') : ''}
        <span>${start + 1}–${Math.min(rows.length, start + perPage)} / ${num(rows.length)}</span>
        ${start + perPage < rows.length ? button('next','下一页') : ''}</footer>` : '');
  }

  function stockRows() {
    const words = partKey(query).split(/\s+/).filter(Boolean);
    return (lowOnly ? low : data.inventory).filter(item => {
      if (category && category !== item.category) return false;
      const text = partKey([item.name,item.model,item.package,item.location,item.category,item.note,item.fromPack,item.tags].join(' '));
      return words.every(word => text.includes(word));
    });
  }

  function renderStock() {
    const rows = stockRows();
    root.querySelector('[data-bl="stockCsv"]').disabled=!rows.length;
    root.querySelector('[data-bl="clear"]').hidden=!(query||category||lowOnly);
    root.querySelector('[data-bl-items]').innerHTML = rows.length ? `
      <div class="bl-stock-row bl-columns"><span>器件 / 规格 · ${num(rows.length)}</span><span>位置</span><span>库存</span><span>估值</span><span></span></div>
      ${pageList(rows, item => {
        const need = restockNeeded(item);
        return `<div class="bl-stock-row">
          ${canEdit() ? `<button type="button" class="bl-detail" data-bl="editItem" data-id="${esc(item.id)}" aria-label="编辑 ${esc(item.name)}">${identity(item)}${uiIcon('edit')}</button>` : identity(item)}
          <span class="bl-location">${esc(item.location || '未标位置')}</span>
          <div class="bl-count${need ? ' bl-warn' : ''}"><strong>${num(item.quantity)}</strong> ${esc(item.unit || '个')}
            ${need ? `<small>建议补 ${num(need)}</small>` : ''}</div>
          <span class="bl-price">${price(stockValue(item))}</span>
          <div class="bl-actions">${edit('restock','入库',item.id)}${item.quantity ? edit('consume','领用',item.id) : ''}</div>
        </div>`;
      })}` : empty(data.inventory.length ? '没有符合条件的器件。' : canEdit()?'还没有元器件，可以先新增一条库存。':'连接的库存中还没有元器件。');
  }

  function downloadTable(name,columns,rows,cell) {
    if(!rows.length)return notify('当前没有可导出的记录');
    try{
      platform.downloadFile({name:name+'-r'+data.revision+'.csv',type:'text/csv;charset=utf-8',content:recordCSV({columns,rows,cell})});
    }catch(error){notify(error.message,'error');}
  }

  function bom() {
    const current = data.projects.find(row => row.id === project) || data.projects[0];
    project = current?.id;
    const active = current?.bom.filter(row => row.status !== '排除') || [];
    const done = active.filter(row => row.status !== '待购').length;
    const rows = new Map(plan.filter(row => row.project === current).map(row => [row.part, row]));
    return `<div class="bl-tools">
      ${current ? `<select class="bl-project" aria-label="选择项目" data-bl-project>${data.projects.map(p =>
        `<option value="${esc(p.id)}" ${p === current ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>` : ''}
      ${edit('addProject','新建项目')}${current ? edit('addPart',uiIcon('plus')+'新增明细','',true) : ''}</div>
      ${!current ? empty('还没有项目。') : `<div class="bl-paragraph"><b>已备齐 ${done} / ${active.length} 项</b>
        <progress value="${done}" max="${active.length || 1}"></progress>
        ${current.description ? `<p>${esc(current.description)}</p>` : ''}</div>
        ${current.bom.length ? current.bom.map(part => {
          const row = rows.get(part);
          return `<div class="bl-part"><b>${esc(part.refDes)}</b>${identity(part)}
            <span>× ${num(part.quantity)}</span><span class="${row?.missing ? 'bl-warn' : ''}">${esc(part.status)}
            ${row ? `<small>${row.missing ? '还缺 '+row.missing : '可领用'}</small>` : ''}</span>
            ${partActions(part,row)}</div>`;
        }).join('') : empty('还没有 BOM 明细。')}`}`;
  }

  function shopping() {
    const list = rows => rows.map(({part,project,missing}) => `<div class="bl-line">
      ${identity(part)}<span>${esc(project.name)} · ${esc(part.refDes)}</span>
      <strong class="${missing ? 'bl-warn' : ''}">${missing ? '缺 '+missing+' / '+part.quantity : '可领 '+part.quantity}</strong>
      ${button('openProject','查看项目',project.id)}</div>`).join('');
    return `<div class="bl-paragraph">按项目顺序核对待购物料。型号和封装相同的库存只分配一次，确认领用后才扣减。</div>
      <div class="bl-gap-header"><h3>仍需采购 · ${shortage.length}</h3>${shortage.length?button('shortageCsv','导出采购缺口'):''}</div>${list(shortage) || empty('没有待采购的物料。')}
      <h3>库存可满足 · ${plan.length - shortage.length}</h3>${list(plan.filter(row => !row.missing)) || empty('暂无可直接领用的物料。')}`;
  }

  function history() {
    const types = {restock:'入库', consume:'领用', reversal:'冲销', adjust:'调整'};
    const rows = [...data.movements].sort((a,b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    const reversed = new Set(rows.map(row => row.reversalOf).filter(Boolean));
    return pageList(rows, row => {
      const delta = row.newQty - row.previousQty;
      const manual = ['consume','restock'].includes(row.type) && !row.allocationId && !row.sourceBomId && !row.orphaned;
      return `<div class="bl-line"><div class="bl-name"><strong>${esc(row.itemName)}</strong>
        <small>${esc([row.sourceProjectName,row.note].filter(Boolean).join(' · '))}</small></div>
        <span>${esc(types[row.type] || row.type)} <b>${delta > 0 ? '+' : ''}${num(delta)} ${esc(row.unit)}</b></span>
        <span>${num(row.previousQty)} → ${num(row.newQty)}</span>
        <div class="bl-actions"><time>${esc(new Date(row.createdAt).toLocaleString('zh-CN',{hour12:false}))}</time>
          ${reversed.has(row.id) ? '<small>已冲销</small>' : manual ? edit('reverse','撤销',row.id) : ''}</div></div>`;
    }) || empty('还没有出入库记录。');
  }

  function render() {
    root.innerHTML = `${header()}<section class="bl-panel">${({stock,bom,shopping,history})[tab]()}</section>
      <dialog id="bl-dialog" aria-labelledby="bl-title"></dialog>`;
    if (tab === 'stock') renderStock();
  }

  function editor(action, id) {
    if (!canEdit()) return;
    const field = (key, label, attrs = '') => `<label>${label}<input name="${key}" maxlength="500" ${attrs}></label>`;
    const note = field('note','备注');
    const count = (value, attrs = '') => field('quantity','数量',`required type="number" step="1" value="${value}" ${attrs}`);
    const fields = [field('name','器件名称','required'),field('model','型号'),field('category','分类'),field('package','封装')].join('');
    const titles = {addItem:'新增器件', editItem:'编辑器件', reverse:'撤销出入库', addProject:'新建项目', addPart:'新增 BOM 明细', consume:'领用', restock:'入库',
      allocate:'从库存领用', return:'退回库存', status:'修改 BOM 状态'};
    pending = {action, revision:data.revision, connection:data.connection};
    let content;
    let existing;
    if (action === 'addItem' || action === 'editItem') {
      if (action === 'editItem') {
        existing = data.inventory.find(item => item.id === id);
        pending.itemId = id;
      }
      content = fields + field('location','存放位置') + (existing ? '' : field('unit','单位','value="个"') + count(1,'min="0"')) +
        (existing?.fromPack ? '<p>套装单价按整包分摊</p>' : field('unitPrice','单价（元）','type="number" step="any" min="0" required value="0"')) +
        field('minStock','补货线','type="number" min="0" placeholder="默认"') +
        field('targetStock','目标库存','type="number" min="1" placeholder="默认"') + note;
    } else if (action === 'reverse') {
      const row = data.movements.find(row => row.id === id);
      pending.movementId = id;
      content = `<p class="bl-wide">${esc(row.itemName)} 将${row.type === 'consume' ? '退回' : '扣减'} ${num(row.quantity)} ${esc(row.unit)}。将新增一笔冲销记录，保留原记录。</p>`;
    } else if (action === 'addProject') {
      content = field('name','项目名称','required') + field('description','项目说明');
    } else if (action === 'addPart') {
      pending.projectId = project;
      content = field('refDes','位号','required placeholder="例如 R1"') + count(1,'min="1"') + fields + note;
    } else if (['consume','restock'].includes(action)) {
      const item = data.inventory.find(row => row.id === id);
      pending.itemId = id;
      content = `<div class="bl-wide">${identity(item)}<p>当前库存 ${num(item.quantity)} ${esc(item.unit)} · ${esc(item.location || '未标位置')}</p></div>`
        + (action === 'consume' ? count(1,`min="1" max="${item.quantity}"`) : count(restockNeeded(item) || 1,'min="1"')) + note;
    } else {
      const part = data.projects.find(row => row.id === project).bom.find(row => row.id === id);
      pending.projectId = project;
      pending.bomId = id;
      content = `<div class="bl-wide"><p>${esc(part.refDes)} · ${num(part.quantity)} 件</p>${identity(part)}</div>`;
      if (action === 'status') {
        content += `<label class="bl-wide">状态<select name="status">${options(bomStatuses, part.status)}</select></label><p class="bl-wide">仅更新备料状态，不变更库存。</p>`;
      } else {
        const lines = part.allocation?.lines || plan.find(row => row.part === part).lines;
        content += `<div class="bl-wide">${lines.map(line => {
          const item = data.inventory.find(row => row.id === line.itemId);
          return `<p>${esc(line.itemName)} · ${esc(item?.location || '未标位置')} · ${action === 'return' ? '+' : '−'}${num(line.quantity)} ${esc(item?.unit)}</p>`;
        }).join('')}</div>`;
      }
    }
    const dialog = root.querySelector('dialog');
    dialog.innerHTML = `<form><h2 id="bl-title">${titles[action]}</h2><div class="bl-fields">${content}</div>
      <p class="bl-error" role="alert"></p><footer class="bl-actions">${button('cancel','取消')}
      <button type="submit" class="bl-btn bl-primary">确认${['restock','consume','allocate','return','reverse'].includes(action) ? titles[action] : '保存'}</button></footer></form>`;
    if (existing) for (const input of dialog.querySelectorAll('input')) {
      input.value = existing[input.name] ?? input.value;
    }
    dialog.oncancel = event => { if (busy) event.preventDefault(); };
    dialog.showModal();
  }

  async function request(command) {
    const response = await fetch('/api/plugins/bot-list', {
      signal, cache:'no-store', ...(command ? {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(command)} : {}),
    });
    if (signal.aborted) return;
    if (response.status === 401) { expire(); return; }
    const result = await response.json();
    if (!response.ok) throw Object.assign(new Error(result.error), {status:response.status});
    return result;
  }

  async function load(command) {
    if (busy) return;
    busy = true;
    const dialog = root.querySelector('dialog');
    if (command) {
      dialog.querySelectorAll('button').forEach(b => b.disabled = true);
      dialog.querySelector('.bl-error').textContent = '';
    } else root.innerHTML = empty('正在连接 BOT_list…');
    try {
      const result = await request(command);
      if (signal.aborted || !result) return;
      data = result;
      perPage=data.pageSize || 40;
      plan = planPurchases(data);
      shortage = plan.filter(row => row.missing > 0);
      low = data.inventory.filter(restockNeeded);
      if (command) {
        dialog.close();
        if (command.action === 'addProject') project = data.projects.at(-1).id;
        if (command.action === 'addItem') {
          query = category = '';
          lowOnly = false;
          page = Math.floor((data.inventory.length - 1) / perPage);
        }
        notify('已保存到 BOT_list');
      }
      render();
    } catch (error) {
      if (signal.aborted) return;
      const message = error.status ? error.message : command ? '无法确认保存结果，请刷新库存再核对。' : '连接失败，请检查网络或库存服务。';
      if (command && error.status === 422) {
        dialog.querySelector('.bl-error').textContent = message;
        dialog.querySelectorAll('button').forEach(b => b.disabled = false);
      } else {
        if (dialog?.open) dialog.close();
        root.innerHTML = `<div class="bl-panel bl-empty"><p role="alert">${esc(message)}</p>${button('refresh','刷新库存')} ${settingsLink}</div>`;
      }
    } finally { busy = false; }
  }

  root.addEventListener('submit', event => {
    event.preventDefault();
    if (!pending || busy || !canEdit()) return;
    const command = {...pending, ...Object.fromEntries(new FormData(event.target))};
    for (const field of ['quantity','unitPrice','minStock','targetStock']) {
      if (field in command) command[field] = command[field] === '' ? null : Number(command[field]);
    }
    load(command);
  }, {signal});
  root.addEventListener('input', event => {
    if (!event.target.matches('[data-bl-search]')) return;
    query = event.target.value;
    page = 0;
    renderStock();
  }, {signal});
  root.addEventListener('change', event => {
    if (event.target.matches('[data-bl-category]')) {
      category = event.target.value;
      page = 0;
      renderStock();
    }
    if (event.target.matches('[data-bl-project]')) {
      project = event.target.value;
      render();
    }
  }, {signal});
  root.addEventListener('click', event => {
    const control = event.target.closest('[data-bl]');
    if (!control || busy) return;
    const {bl:action, id} = control.dataset;
    if (action === 'cancel') return root.querySelector('dialog').close();
    if (action === 'refresh') return load();
    if(action==='stockCsv')return downloadTable('元器件库存',
      ['名称','型号','封装','分类','位置','库存','单位','建议补货','估值（元）'],stockRows(),
      item=>[item.name,item.model,item.package,item.category,item.location,item.quantity,item.unit||'个',restockNeeded(item),stockValue(item).toFixed(2)]);
    if(action==='shortageCsv')return downloadTable('项目缺料',
      ['项目','位号','名称','型号','封装','需求','可分配数量','仍需采购'],shortage,
      ({project,part,missing})=>[project.name,part.refDes,part.name,part.model,part.package,part.quantity,part.quantity-missing,missing]);
    if (action === 'export') {
      const {inventory,projects,movements,revision,schema_version} = data;
      try {
        platform.downloadFile({name:'BOT_list-r'+revision+'.json',type:'application/json',
          content:JSON.stringify({inventory,projects,movements,revision,schema_version},null,2)});
      } catch (error) { notify(error.message,'error'); }
      return;
    }
    if (['stock','bom','shopping','history'].includes(action)) { tab = action; page = 0; }
    else if (action === 'low') { tab = 'stock'; lowOnly = true; query = category = ''; page = 0; }
    else if (action === 'clear') { query=category=''; lowOnly=false; page=0; }
    else if (action === 'filter') { lowOnly = !lowOnly; page = 0; }
    else if (action === 'openProject') { tab = 'bom'; project = id; }
    else if (action === 'prev' || action === 'next') page += action === 'next' ? 1 : -1;
    else return editor(action,id);
    render();
    if (['next','prev'].includes(action)) root.querySelector('.bl-tabs').scrollIntoView({block:'start'});
    root.querySelector(`.bl-tabs [data-bl="${tab}"]`)?.focus({preventScroll:true});
  }, {signal});
  signal.addEventListener('abort', () => root.querySelector('dialog[open]')?.close(), {once:true});
  load();
}

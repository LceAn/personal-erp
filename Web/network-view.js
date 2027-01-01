import { NETWORK_KINDS, NETWORK_LINKS, NETWORK_STATUS, NETWORK_SITE_KINDS, networkGraph, networkLocation, networkSiteNames } from './life-model.js?v=20270101.12';
import { uiIcon } from './icons.js?v=20270101.12';
import { deviceObject, objectImg, objectURL } from './objects.js?v=20270101.12';
import { starterHTML } from './record-scenes.js?v=20270101.12';

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const siteIcons = { home:'home', hometown:'home', office:'grid', datacenter:'server', other:'globe' };
const kindLabel = (row) => NETWORK_KINDS[row.kind] || '其他设备';
const statusOf = (row) => Object.hasOwn(NETWORK_STATUS, row.status) ? row.status : 'unknown';
const statusLabel = (row) => NETWORK_STATUS[statusOf(row)] || '未标记';
const siteName = (row) => String(row.name || row.title || '').trim();
const linkOf = (row) => NETWORK_LINKS[row.linkType] || '网线';
const statusChip = (row) => `<span class="nt-status" data-status="${statusOf(row)}">${statusLabel(row)}</span>`;
const deviceTitle = (row, showAddress) => {
  const value = String(row.title || '未命名设备');
  if (!row.ip || showAddress || value === row.ip) return !showAddress && value === row.ip ? kindLabel(row) : value;
  return value.replaceAll(row.ip, '').trim() || kindLabel(row);
};

export function networkSiteMeta(state, name) {
  return (state.networkSites || []).find((site) => siteName(site) === name);
}

function stats(rows) {
  return rows.reduce((counts, row) => {
    counts[statusOf(row)]++;
    return counts;
  }, { online:0, offline:0, retired:0, unknown:0 });
}

function crossSiteLinks(devices, byId) {
  const links=[];
  for (const child of devices) {
    const parent=byId.get(child.parentID);
    if (parent && parent.status !== 'retired' && networkLocation(parent) !== networkLocation(child)) links.push({parent,child});
  }
  return links;
}

function sitePreview(rows) {
  if (!rows.length) return '<span class="nt-preview-empty">尚无设备</span>';
  const order = ['internet','router','firewall','switch','ap','nas','server'], rank = (row) => { const i = order.indexOf(row.kind); return i < 0 ? 9 : i; };
  return `<span class="nt-lineup">${[...rows].sort((a,b)=>rank(a)-rank(b)).slice(0,5).map((row)=>objectImg(deviceObject(row.kind,row.title))).join('')}</span>`;
}

function overviewCard(name, archive, rows, links, showAddress) {
  const count=stats(rows);
  const kind=archive?.kind || 'other';
  const outside=links.filter(({parent,child})=>[networkLocation(parent),networkLocation(child)].includes(name)).length;
  return `<button class="nt-site-card" type="button" data-site-kind="${esc(kind)}" data-net-open-site="${esc(name)}">
    <span class="nt-card-map">${sitePreview(rows)}</span>
    <span class="nt-site-ident"><small>${esc(NETWORK_SITE_KINDS[kind]||'其他')}${showAddress && archive?.network?' · '+esc(archive.network):''}</small><strong>${esc(name)}</strong></span>
    <span class="nt-site-count"><strong>${rows.length}</strong><small>在用设备</small></span>
    <span class="nt-site-links"><span>${count.online} 在线</span>${count.offline?`<span class="nt-site-offline">${count.offline} 离线</span>`:''}${count.unknown?`<span>${count.unknown} 未标记</span>`:''}${outside?`<span>${outside} 条跨区连接</span>`:''}<b aria-hidden="true"></b></span></button>`;
}

function bridgeList(links, showAddress) {
  if (!links.length) return '';
  const endpoint=(item)=>`<button type="button" data-net-endpoint="${esc(item.id)}"><small>${esc(networkLocation(item))}</small><strong>${esc(deviceTitle(item,showAddress))}</strong></button>`;
  return `<section class="nt-bridges"><h3>${uiIcon('transfer')}跨区域连接 <small>${links.length} 条</small></h3>
    ${links.map(({parent,child})=>`<div class="nt-bridge-row">${endpoint(parent)}<span><b aria-hidden="true"></b>${esc(linkOf(child))}</span>${endpoint(child)}</div>`).join('')}</section>`;
}

function fitText(value, width, font) {
  let text = '', used = 0;
  for (const char of Array.from(String(value || ''))) {
    used += char.codePointAt(0) > 255 ? font : font * .59;
    if (used > width) return text + '…';
    text += char;
  }
  return text;
}

// ── 从入口往下长的树：带下级的设备各占一枝，末端设备在上级下面排成几列，再多也不会拉成一长条 ──
const CELL = 148, LEVEL = 208, LEAF = 164, PROP = 96;
export function networkTree(graph) {
  const byId = new Map(graph.nodes.map((node) => [node.device.id, { device: node.device, kids: [], link: null, parent: null }]));
  for (const edge of graph.edges) { const child = byId.get(edge.to.device.id), parent = byId.get(edge.from.device.id); child.parent = parent; child.link = edge.linkType; parent.kids.push(child); }
  const size = (node) => 1 + node.kids.reduce((n, kid) => n + size(kid), 0);
  const place = (node) => {
    const branches = node.kids.filter((kid) => kid.kids.length).map(place), leaves = node.kids.filter((kid) => !kid.kids.length);
    const columns = Math.min(leaves.length, branches.length ? 3 : leaves.length > 8 ? 5 : 4), leafWidth = columns * CELL, width = Math.max(CELL, branches.reduce((n, b) => n + b.width, 0) + leafWidth);
    const height = LEVEL + Math.max(0, ...branches.map((b) => b.height), leaves.length ? Math.ceil(leaves.length / columns) * LEAF - LEVEL + LEVEL : 0);
    return { node, width, height, put(x, y) {
      node.x = x + width / 2; node.y = y; let at = x + (width - branches.reduce((n, b) => n + b.width, 0) - leafWidth) / 2;
      const half = Math.ceil(branches.length / 2), run = (list) => { for (const b of list) { b.put(at, y + LEVEL); at += b.width; } };
      run(branches.slice(0, half));
      leaves.forEach((leaf, index) => { const row = Math.floor(index / columns), inRow = Math.min(columns, leaves.length - row * columns); leaf.x = at + leafWidth / 2 + (index % columns - (inRow - 1) / 2) * CELL; leaf.y = y + LEVEL + row * LEAF; });
      at += leafWidth; run(branches.slice(half));
      if (branches.length + leaves.length) { const xs = node.kids.map((kid) => kid.x); node.x = (Math.min(...xs) + Math.max(...xs)) / 2; }
    } };
  };
  const roots = [...byId.values()].filter((node) => !node.parent).map(place); let x = 28;
  for (const root of roots) { root.put(x, 26); x += root.width + 26; }
  const nodes = [...byId.values()].map((node) => ({ ...node, below: size(node) - 1 })), xs = nodes.map((node) => node.x), left = Math.min(...xs) - CELL / 2 - 14, right = Math.max(...xs) + CELL / 2 + 14, bottom = Math.max(...nodes.map((node) => node.y)) + LEAF;
  return { left, width: Math.max(320, right - left), height: bottom + 6, nodes: nodes.map((node) => ({ ...node, parentID: node.parent?.device.id || '' })), at: (id) => byId.get(id) };
}
export function networkTrace(devices, id) {
  const byId = new Map(devices.map((row) => [row.id, row])), path = [], below = [], seen = new Set();
  for (let row = byId.get(id); row && !seen.has(row.id); row = byId.get(row.parentID)) { seen.add(row.id); path.unshift(row); }
  const walk = (parent) => { for (const row of devices) if (row.parentID === parent && row.status !== 'retired' && row.id !== id && !below.includes(row)) { below.push(row); walk(row.id); } };
  walk(id);
  return { path, below, blocked: path.slice(0, -1).find((row) => row.status === 'offline') || null };
}

function graphHTML(graph, name, byId, showAddress) {
  const tree = networkTree(graph), { left, width, height } = tree;
  const node = ({ device, x, y, below, parentID }, index) => {
    const parent = byId.get(device.parentID), omitted = Boolean(device.parentID) && !parentID, outside = omitted && parent && networkLocation(parent) !== name;
    const title = deviceTitle(device, false), detail = showAddress && device.ip ? device.ip : [device.vendor, device.model].filter(Boolean).join(' ') || kindLabel(device);
    return `<g class="net-node nt-node${parentID ? '' : ' is-root'}" data-node-status="${statusOf(device)}" data-network-device="${esc(device.id)}" role="button" tabindex="0" aria-label="${esc([title, kindLabel(device), statusLabel(device), below ? '下面有 ' + below + ' 台' : ''].filter(Boolean).join(' · '))}" aria-expanded="false" aria-controls="network-inspector" transform="translate(${(x - left).toFixed(1)},${y})" style="--i:${index}">
      <title>${esc(title)}</title><rect class="nt-hit" x="${-CELL / 2 + 6}" y="-10" width="${CELL - 12}" height="150" rx="22"/><ellipse class="nt-pad" cy="${PROP - 9}" rx="52" ry="14"/>
      <image href="${objectURL(deviceObject(device.kind,device.title))}" x="${-PROP / 2}" y="-4" width="${PROP}" height="${PROP}" preserveAspectRatio="xMidYMax meet"/>
      <circle class="nt-node-status" cx="40" cy="8" r="6"/>${below ? `<g class="nt-below" transform="translate(-44,8)"><rect x="-15" y="-11" width="30" height="22" rx="11"/><text text-anchor="middle" y="4.5">${below}</text></g>` : ''}
      ${omitted ? `<text class="nt-node-bridge" x="0" y="-14" text-anchor="middle">${outside ? '连到 ' + esc(networkLocation(parent)) : '上级待核对'}</text>` : ''}
      <text class="nt-node-name" y="${PROP + 21}" text-anchor="middle">${esc(fitText(title, CELL - 18, 14))}</text><text class="nt-node-sub" y="${PROP + 39}" text-anchor="middle">${esc(fitText(detail, CELL - 16, 11.6))}</text></g>`;
  };
  const cable = ({ from, to, linkType }) => {
    const a = tree.at(from.device.id), b = tree.at(to.device.id), x1 = a.x - left, y1 = a.y + PROP + 48, x2 = b.x - left, y2 = b.y + 8, drop = x1 === x2 ? 0 : (y2 - y1) * .62, d = `M${x1.toFixed(1)} ${y1} C${x1.toFixed(1)} ${(y1 + drop).toFixed(1)},${x2.toFixed(1)} ${(y2 - drop).toFixed(1)},${x2.toFixed(1)} ${y2}`;
    const style = linkType === 'vpn' ? 'vpn' : linkType === 'wifi' ? 'wifi' : linkType === 'fiber' ? 'fiber' : 'wired', down = [from, to].some(({ device }) => device.status === 'offline'), length = Math.hypot(x2 - x1, y2 - y1);
    return `<g class="nt-cable" data-link-kind="${style}"${down ? ' data-down' : ''} data-net-from="${esc(from.device.id)}" data-net-to="${esc(to.device.id)}"><path class="nt-edge" d="${d}"/>${down ? '' : `<path class="nt-flow" pathLength="100" d="${d}" style="--t:${(1.5 + length / 260).toFixed(2)}s;--w:${(-(x2 + y2) % 230 / 100).toFixed(2)}s"/>`}</g>`;
  };
  const kindsUsed = new Set(graph.edges.map((edge) => edge.linkType)), legend = [['fiber', '光纤'], ['wired', '网线'], ['wifi', '无线'], ['vpn', 'VPN']].filter(([key]) => key === 'wired' ? [...kindsUsed].some((k) => !['fiber', 'wifi', 'vpn'].includes(k)) : kindsUsed.has(key));
  return `<section class="nt-canvas" aria-label="拓扑画布">
    <div class="nt-scroll" role="region" tabindex="0" aria-label="${esc(name)}拓扑，可滚动或拖动画布"><svg viewBox="0 0 ${Math.round(width)} ${Math.round(height)}" width="${Math.round(width)}" height="${Math.round(height)}" role="group" aria-label="${esc(name)}的设备连接">${graph.edges.map(cable).join('')}${[...tree.nodes].sort((a, b) => a.y - b.y).map(node).join('')}</svg></div>
    <div class="nt-canvas-bar"><div class="nt-legend" aria-label="连接图例">${legend.map(([key, label]) => `<span data-link-kind="${key}">${label}</span>`).join('')}</div>
      <div class="nt-canvas-actions" role="group" aria-label="拓扑缩放"><button type="button" data-net-zoom="out" aria-label="缩小拓扑">−</button><output class="nt-zoom-value">100%</output><button type="button" data-net-zoom="in" aria-label="放大拓扑">＋</button><button type="button" data-net-zoom="center" aria-label="居中定位所选设备或入口" title="居中定位所选设备或入口">${uiIcon('target')}</button><button type="button" data-net-zoom="fit">看全貌</button></div></div>
  </section>`;
}

function directoryHTML(rows, activeStatus, byId, showAddress) {
  const choices = [['all','全部'],['online','在线'],['offline','离线'],['retired','退役']];
  if (rows.some((row) => statusOf(row) === 'unknown')) choices.push(['unknown','未标记']);
  const ordered = [...rows].sort((a,b) => networkLocation(a).localeCompare(networkLocation(b),'zh') || String(a.title||'').localeCompare(String(b.title||''),'zh'));
  return `<section class="nt-directory" aria-labelledby="network-directory-title">
    <div class="nt-directory-head"><h2 id="network-directory-title">设备清单</h2><small data-net-found role="status">${rows.length} 台</small></div>
    <div class="nt-directory-tools"><label class="nt-search">${uiIcon('search')}<input type="search" data-net-device-search placeholder="搜索名称、类型或地址" aria-label="搜索设备"></label>
      <label class="nt-select"><span>状态</span><select data-net-status-filter>${choices.map(([value,label]) => `<option value="${value}"${activeStatus===value?' selected':''}>${label}</option>`).join('')}</select></label></div>
    <div class="nt-device-table">
      <div class="nt-table-head" aria-hidden="true"><span>设备</span><span>区域</span><span>上级连接</span><span>状态</span></div>
      ${ordered.map((row) => {
        const parent = byId.get(row.parentID);
        const relation = parent ? `${deviceTitle(parent,showAddress)} · ${linkOf(row)}` : row.parentID ? '上级待核对' : '顶层设备';
        const text = [deviceTitle(row,showAddress),kindLabel(row),showAddress && row.ip,row.vendor,row.model].filter(Boolean);
        return `<button type="button" class="nt-device-row" data-network-device="${esc(row.id)}" data-device-status="${statusOf(row)}" aria-controls="network-inspector" aria-expanded="false">
          <span class="nt-device-identity"><span class="nt-device-icon">${objectImg(deviceObject(row.kind,row.title))}</span><span><strong>${esc(text[0])}</strong><small>${esc(text.slice(1).join(' · '))}</small></span></span>
          <span class="nt-row-site">${esc(networkLocation(row))}</span><span class="nt-row-parent">${esc(relation)}</span>${statusChip(row)}
        </button>`;
      }).join('')}
    </div>
    <p class="nt-directory-empty" data-net-empty hidden>没有匹配的设备</p></section>`;
}

export function networkDetailHTML(state, id, { canEdit = true, showAddress = true } = {}) {
  const devices = state.networkDevices || [];
  const row = devices.find((device) => device.id === id);
  if (!row) return `<div class="nt-inspector-blank"><span>${uiIcon('grid')}</span><h3>设备详情</h3><p>选择拓扑节点或清单中的设备，查看它的上下级连接与档案。</p></div>`;
  const parent = devices.find((device) => device.id === row.parentID);
  const children = devices.filter((device) => device.parentID === id && device.id !== id);
  const liveChildren = children.filter((device) => device.status !== 'retired');
  const meta = networkSiteMeta(state, networkLocation(row));
  const trace = networkTrace(devices, id);
  const fact = (label,value) => value ? `<div><dt>${label}</dt><dd>${esc(value)}</dd></div>` : '';
  const connection = (device, label) => `<button type="button" class="nt-relation" data-net-follow="${esc(device.id)}"><span class="nt-device-icon">${objectImg(deviceObject(device.kind,device.title))}</span><span><strong>${esc(deviceTitle(device,showAddress))}</strong><small>${esc(label)}${device.status==='retired'?' · 已退役':''}</small></span>${uiIcon('chevron')}</button>`;
  return `<div class="nt-inspector-stage" data-status="${statusOf(row)}">${objectImg(deviceObject(row.kind,row.title))}</div><div class="nt-inspector-head"><div><small>${kindLabel(row)}</small><h3>${esc(deviceTitle(row,showAddress))}</h3></div><button type="button" class="close-button" data-network-close aria-label="关闭设备详情">×</button></div>
    <div class="nt-inspector-meta">${statusChip(row)}<span>${esc(networkLocation(row))}</span></div>
    ${row.status==='retired'?'':`<section class="nt-inspector-section nt-trace"><h4>怎么上网</h4><ol>${trace.path.map((step)=>`<li data-status="${statusOf(step)}"${step.id===row.id?' aria-current="true"':''}>${step.id===row.id?`<span>${esc(deviceTitle(step,showAddress))}</span>`:`<button type="button" data-net-follow="${esc(step.id)}">${esc(deviceTitle(step,showAddress))}</button>`}</li>`).join('')}</ol>
      ${trace.blocked?`<p class="is-bad">「${esc(deviceTitle(trace.blocked,showAddress))}」离线，这台多半也上不了网。</p>`:''}<p>${trace.below.length?`它断了，下面 ${trace.below.length} 台都会受影响：${esc(trace.below.slice(0,4).map((step)=>deviceTitle(step,showAddress)).join('、'))}${trace.below.length>4?'等':''}。`:'它断了只影响自己。'}</p></section>`}
    <section class="nt-inspector-section"><h4>连接关系</h4>
      <div class="nt-inspector-label">上级设备</div>
      ${parent ? connection(parent,[linkOf(row),networkLocation(parent)!==networkLocation(row)?networkLocation(parent):''].filter(Boolean).join(' · '))
        : `<p>${row.parentID?'上级设备未找到，请核对连接':'顶层设备，无上级连接'}</p>`}
      <div class="nt-inspector-label">下级设备 <small>${liveChildren.length} 台在用</small></div>
      ${children.length ? children.map((device) => connection(device,[linkOf(device),networkLocation(device)!==networkLocation(row)?networkLocation(device):''].filter(Boolean).join(' · '))).join('') : '<p>暂无下级设备</p>'}
    </section>
    <section class="nt-inspector-section"><h4>设备档案</h4><dl>
      ${fact('IPv4 / IPv6 / 主机名',showAddress ? row.ip : '')}${fact('MAC',showAddress ? row.mac : '')}
      ${fact('品牌与型号',[row.vendor,row.model].filter(Boolean).join(' · '))}${fact('区域网段',showAddress ? meta?.network : '')}
      ${fact('备注',row.notes)}</dl></section>
    ${canEdit ? `<footer class="nt-inspector-actions"><button type="button" class="primary-button" data-life-edit="networkDevice" data-life-id="${esc(row.id)}">编辑设备</button>${row.status!=='retired'?'<button type="button" class="secondary-button" data-net-add-child>添加下级</button>':''}</footer>` : ''}`;
}

export function networkHTML(state, filter = '', options = {}) {
  const locations=networkSiteNames(state);
  const mode=options.mode || (filter || locations.length===1 ? 'graph' : 'sites');
  const {status='all',canEdit=true,showAddress=true}=options;
  const all=state.networkDevices || [];
  const devices=all.filter((row)=>row.status!=='retired');
  const byId=new Map(all.map((row)=>[row.id,row]));
  const scope=mode==='sites' ? '' : locations.includes(filter) ? filter : mode==='graph' ? locations[0] || '' : '';
  const site=scope && networkSiteMeta(state,scope);
  const local=scope ? devices.filter((row)=>networkLocation(row)===scope) : devices;
  const totals=stats(local);
  const links=crossSiteLinks(devices,byId);
  const controls=`<div class="nt-controls"><div class="nt-view-switch" role="group" aria-label="网络视图">${[['sites','区域总览','globe'],['graph','区域拓扑','grid'],['list','设备清单','file']].map(([key,label,icon])=>
    `<button type="button" data-net-mode="${key}" aria-pressed="${mode===key}">${uiIcon(icon)}${label}</button>`).join('')}</div>
    ${canEdit?'<div class="nt-env-actions"><button type="button" class="secondary-button" data-life-add="networkSite" title="新增区域">'+uiIcon('plus')+'<span>新增区域</span></button></div>':''}</div>`;
  const picker=mode!=='sites' && locations.length ? `<label class="nt-select nt-region-picker"><span>切换区域</span><select data-net-site-select>${mode==='list'?'<option value="">全部区域</option>':''}
    ${locations.map((name)=>`<option value="${esc(name)}"${name===scope?' selected':''}>${esc(name)}</option>`).join('')}</select></label>` : '';
  const graph=mode==='graph' && scope ? networkGraph({networkDevices:local}) : null;
  const title=scope || (mode==='list'?'全部设备':'我的网络区域');
  const meta=scope ? [site && NETWORK_SITE_KINDS[site.kind],showAddress && site?.network,site?.address].filter(bit=>bit && bit!==scope)
    : [locations.length+' 个区域'];
  if(graph)meta.push(graph.edges.length+' 条区内连接');
  const scopeBar=picker?`<div class="nt-scope-bar">${picker}${scope && canEdit ? (site?`<button type="button" class="nt-text-action" data-life-edit="networkSite" data-life-id="${esc(site.id)}">编辑区域</button>`:`<button type="button" class="nt-text-action" data-net-create-profile="${esc(scope)}">补全区域档案</button>`):''}</div>`:'';
  const summary=`<header class="nt-site-summary"><div class="nt-heading"><span class="nt-site-icon">${uiIcon(siteIcons[site?.kind]||'globe')}</span><div><h2>${esc(title)}</h2><p>${esc(meta.join(' · '))}</p></div></div>
    ${scopeBar}<div class="nt-summary-stats" aria-label="设备登记状态"><span>在用设备 <b>${local.length}</b></span><span data-status="online">在线 <b>${totals.online}</b></span><span data-status="offline">离线 <b>${totals.offline}</b></span>${totals.unknown?`<span>未标记 <b>${totals.unknown}</b></span>`:''}</div></header>`;
  const start=controls+summary;
  if (!locations.length && mode!=='list') return canEdit?controls+`<div class="nt-network-empty is-starter">${starterHTML({tone:'garage',title:'谁连着谁，画成一张图',note:'先建一个区域，再把光猫、路由器和设备挂上去。切换区域查看设备清单和上下级关系。',heading:'先建一个区域',
    options:[['home','家','home','宽带、路由器和智能设备'],['office','公司','grid','工位网络和共享设备'],['hometown','老家','home','帮家人远程看一眼'],['datacenter','机房','server','服务器、交换机和机柜']].map(([kind,label,icon,hint])=>({icon,label,hint,attrs:`data-net-create-profile="${label}" data-net-create-kind="${kind}"`}))})}</div>`:start+`<div class="nt-network-empty">${uiIcon('globe')}<h3>暂无网络区域</h3></div>`;
  if (mode==='sites') {
    const grouped=new Map(locations.map((name)=>[name,[]]));
    for (const row of devices) grouped.get(networkLocation(row)).push(row);
    return start+`<div class="nt-site-grid">${locations.map((name)=>overviewCard(name,networkSiteMeta(state,name),grouped.get(name),links,showAddress)).join('')}</div>`+bridgeList(links,showAddress);
  }
  const directory=scope ? all.filter((row)=>networkLocation(row)===scope) : all;
  const content=mode==='list' ? directoryHTML(directory,status,byId,showAddress) : local.length ? graphHTML(graph,scope,byId,showAddress)
    : `<div class="nt-network-empty">${uiIcon('router')}<h3>${esc(scope)}还没有在用设备</h3>${canEdit?'<button type="button" class="secondary-button" data-net-first-device>登记第一台设备</button>':''}</div>`;
  const localLinks=scope?links.filter(({parent,child})=>networkLocation(parent)===scope || networkLocation(child)===scope):[];
  return start+`<div class="nt-workspace" data-net-site="${esc(scope)}"><div class="nt-main">${content}${bridgeList(localLinks,showAddress)}</div><aside class="nt-inspector" id="network-inspector" aria-label="设备详情"></aside></div>`;
}

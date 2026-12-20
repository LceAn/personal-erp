import { NETWORK_KINDS, NETWORK_LINKS, NETWORK_STATUS, NETWORK_SITE_KINDS, networkGraph, networkLocation, networkSiteNames } from './life-model.js?v=20261220.6';
import { uiIcon } from './icons.js?v=20261220.6';

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const kinds = { internet:'globe', router:'router', ap:'wifi', switch:'grid', firewall:'shield', nas:'server', server:'server', pc:'device', phone:'phone', camera:'camera', tv:'film', printer:'file', iot:'box', other:'chip' };
const siteIcons = { home:'home', hometown:'home', office:'grid', datacenter:'server', other:'globe' };
const tones = { internet:'blue', router:'green', ap:'green', switch:'violet', firewall:'amber', nas:'blue', server:'blue' };
const kindLabel = (row) => NETWORK_KINDS[row.kind] || '其他设备';
const statusOf = (row) => Object.hasOwn(NETWORK_STATUS, row.status) ? row.status : 'unknown';
const statusLabel = (row) => NETWORK_STATUS[statusOf(row)] || '未标记';
const siteName = (row) => String(row.name || row.title || '').trim();
const linkOf = (row) => NETWORK_LINKS[row.linkType] || '网线';
const topologyKinds = new Set(['internet','router','ap','switch','firewall']);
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
  const {nodes,edges,width,height,nodeSize}=networkGraph({networkDevices:rows});
  const point=(node)=>[12+(node.x+nodeSize.width/2)/width*150,7+(node.y+nodeSize.height/2)/height*57];
  const position=(node)=>point(node).join(' ');
  return `<svg class="nt-preview" viewBox="0 0 174 71" aria-hidden="true">
    ${edges.map(({from,to})=>`<path d="M${position(from)} L${position(to)}"/>`).join('')}
    ${nodes.map((node)=>{const [x,y]=point(node);return `<circle cx="${x}" cy="${y}" r="${node.side==='root'?4:2.7}"/>`;}).join('')}</svg>`;
}

function overviewCard(name, archive, rows, links, showAddress) {
  const count=stats(rows);
  const kind=archive?.kind || 'other';
  const outside=links.filter(({parent,child})=>[networkLocation(parent),networkLocation(child)].includes(name)).length;
  return `<button class="nt-site-card" type="button" data-site-kind="${esc(kind)}" data-net-open-site="${esc(name)}">
    <span class="nt-card-map"><span class="nt-site-icon">${uiIcon(siteIcons[kind]||'globe')}</span>${sitePreview(rows)}</span>
    <span class="nt-site-ident"><small>${esc(NETWORK_SITE_KINDS[kind]||'其他')}${showAddress && archive?.network?' · '+esc(archive.network):''}</small><strong>${esc(name)}</strong></span>
    <span class="nt-site-count"><strong>${rows.length}</strong><small>在用设备</small></span>
    <span class="nt-site-links"><span>${count.online} 在线</span>${count.offline?`<span class="nt-site-offline">${count.offline} 离线</span>`:''}${count.unknown?`<span>${count.unknown} 未标记</span>`:''}${outside?`<span>${outside} 条跨区连接</span>`:''}<b aria-hidden="true">→</b></span></button>`;
}

function bridgeList(links, showAddress) {
  if (!links.length) return '';
  const endpoint=(item)=>`<button type="button" data-net-endpoint="${esc(item.id)}"><small>${esc(networkLocation(item))}</small><strong>${esc(deviceTitle(item,showAddress))}</strong></button>`;
  return `<section class="nt-bridges"><h3>${uiIcon('transfer')}跨区域连接 <small>${links.length} 条</small></h3>
    ${links.map(({parent,child})=>`<div class="nt-bridge-row">${endpoint(parent)}<span><b aria-hidden="true">→</b>${esc(linkOf(child))}</span>${endpoint(child)}</div>`).join('')}</section>`;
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

function edgePath(from, to, half) {
  const fromCenter = from.x + half, toCenter = to.x + half;
  const y1 = from.y + 41, y2 = to.y + 41;
  const gap = 7;
  if (from.x === to.x) {
    const side = from.side === 'left' ? -1 : 1;
    const port = fromCenter + side * (half - gap);
    const rail = port + side * (21 + from.depth % 3 * 7);
    const bend = Math.sign(y2 - y1) * Math.min(15, Math.abs(y2 - y1) / 2);
    return `M${port} ${y1} Q${rail} ${y1},${rail} ${y1+bend} L${rail} ${y2-bend} Q${rail} ${y2},${port} ${y2}`;
  }
  const dir = to.x > from.x ? 1 : -1;
  const x1 = fromCenter + dir * (half - gap), x2 = toCenter - dir * (half - gap);
  const curve = (x2 - x1) * .55;
  return `M${x1} ${y1} C${x1 + curve} ${y1},${x2 - curve} ${y2},${x2} ${y2}`;
}

function graphHTML(graph, name, byId, showAddress) {
  const {width,height} = graph;
  const w = graph.nodeSize.width, mid = w / 2;
  const targets = new Set(graph.edges.map((edge) => edge.to.device.id));
  const node = ({device,x,y,side}) => {
    const root = side === 'root';
    const parent = byId.get(device.parentID);
    const omittedLink = Boolean(device.parentID) && !targets.has(device.id);
    const outOfSite = omittedLink && parent && networkLocation(parent) !== name;
    const title = deviceTitle(device, false);
    const detail = showAddress && device.ip ? device.ip : kindLabel(device);
    return `<g class="net-node nt-node${root?' is-root':''}" data-node-tone="${tones[device.kind] || 'neutral'}" data-node-status="${statusOf(device)}"
       data-network-device="${esc(device.id)}" role="button" tabindex="0" aria-label="${esc([title,kindLabel(device),statusLabel(device)].join(' · '))}"
       aria-expanded="false" aria-controls="network-inspector" transform="translate(${x},${y})">
      <title>${esc(title)}</title><rect class="nt-node-card" x="7" y="5" width="${w-14}" height="73" rx="12"/>
      ${root?`<rect class="nt-root-rim" x="3" y="1" width="${w-6}" height="81" rx="15"/>`:''}
      <rect class="nt-node-icon-tile" x="${mid-14}" y="11" width="28" height="27" rx="7"/>
      <g class="nt-node-icon" transform="translate(${mid-9},15)">${uiIcon(kinds[device.kind]||'chip').replace('<svg','<svg width="18" height="18"')}</g>
      <circle class="nt-node-status" cx="${w-20}" cy="18" r="3.7"/>
      ${omittedLink?`<text class="nt-node-bridge" x="16" y="23">${outOfSite?'↗':'!'}</text>`:''}
      <text class="nt-node-name" x="${mid}" y="52" text-anchor="middle">${esc(fitText(title,w-34,13))}</text>
      <text class="nt-node-sub" x="${mid}" y="67" text-anchor="middle">${esc(fitText(detail,w-28,10.7))}</text>
    </g>`;
  };
  const edge = ({from,to,linkType}) => {
    const style = linkType === 'vpn' ? 'vpn' : linkType === 'wifi' ? 'wifi' : 'wired';
    return `<path class="nt-edge" data-link-kind="${style}" data-net-from="${esc(from.device.id)}" data-net-to="${esc(to.device.id)}" d="${edgePath(from,to,mid)}"/>`;
  };
  return `<section class="nt-canvas" aria-label="拓扑画布">
    <div class="nt-canvas-bar"><div class="nt-legend" aria-label="连接图例"><span data-link-kind="wired">有线</span><span data-link-kind="wifi">无线</span><span data-link-kind="vpn">VPN</span></div>
      <div class="nt-canvas-actions" role="group" aria-label="拓扑缩放">
        <button type="button" data-net-zoom="out" aria-label="缩小拓扑">−</button><button type="button" data-net-zoom="in" aria-label="放大拓扑">＋</button>
        <button type="button" data-net-zoom="fit">适配</button><button type="button" data-net-zoom="center" title="定位选中设备或主节点">定位</button>
        <output class="nt-zoom-value">100%</output></div></div>
    <div class="nt-scroll" role="region" tabindex="0" aria-label="${esc(name)}拓扑，可滚动或拖动画布">
      <svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="group" aria-label="${esc(name)}的设备连接">${graph.edges.map(edge).join('')}${graph.nodes.map(node).join('')}</svg>
    </div>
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
          <span class="nt-device-identity"><span class="nt-device-icon">${uiIcon(kinds[row.kind]||'chip')}</span><span><strong>${esc(text[0])}</strong><small>${esc(text.slice(1).join(' · '))}</small></span></span>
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
  const fact = (label,value) => value ? `<div><dt>${label}</dt><dd>${esc(value)}</dd></div>` : '';
  const connection = (device, label) => `<button type="button" class="nt-relation" data-net-follow="${esc(device.id)}"><span class="nt-device-icon">${uiIcon(kinds[device.kind] || 'chip')}</span><span><strong>${esc(deviceTitle(device,showAddress))}</strong><small>${esc(label)}${device.status==='retired'?' · 已退役':''}</small></span>${uiIcon('chevron')}</button>`;
  return `<div class="nt-inspector-head"><span class="nt-device-icon">${uiIcon(kinds[row.kind]||'chip')}</span><div><small>${kindLabel(row)}</small><h3>${esc(deviceTitle(row,showAddress))}</h3></div><button type="button" class="close-button" data-network-close aria-label="关闭设备详情">×</button></div>
    <div class="nt-inspector-meta">${statusChip(row)}<span>${esc(networkLocation(row))}</span></div>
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
  if (!locations.length && mode!=='list') return start+`<div class="nt-network-empty">${uiIcon('globe')}<h3>暂无网络区域</h3>${canEdit?'<p>从「新增区域」开始，给家里或公司的设备建立独立拓扑。</p>':''}</div>`;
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

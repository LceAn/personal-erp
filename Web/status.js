import { PRODUCT, VERSION_LABEL } from './product-config.js?v=20270101.12';
import { uiIcon } from './icons.js?v=20270101.12';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const EXTERNAL_SERVICES = [
  { name: '豆瓣', use: '影视评分与条目', where: 'm.douban.com', trigger: '登记影视、拉评分时' },
  { name: 'Steam', use: '游戏封面与详情', where: 'store.steampowered.com · cdn.cloudflare.steamstatic.com', trigger: '游戏库同步封面' },
  { name: 'Epic', use: '登录与游戏库同步', where: 'epicgames.com', trigger: '手动点「同步 Epic」' },
  { name: 'OpenFreeMap', use: '旅行地图底图', where: 'tiles.openfreemap.org', trigger: '打开旅行地图' },
  { name: '汇率接口', use: '外币折算', where: 'open.er-api.com', trigger: '有外币账户时' },
  { name: 'ntfy.sh', use: '浏览器之外的推送', where: 'ntfy.sh', trigger: '启用 ntfy 通知' },
  { name: '钉钉 / 飞书', use: '消息通知与 MCP 集成', where: 'open.dingtalk.com · open.feishu.cn', trigger: '配置后主动推送' },
  { name: '云端 AI', use: '在线模型查询与推理', where: '当前配置的模型服务商', trigger: '使用云端模型或手动测试时' },
  { name: 'Ollama', use: '本地大模型', where: '已配置的 Ollama 地址', trigger: '模型选「本地」时' },
];

const formatter = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
function moment(value) {
  const date = new Date(value || NaN);
  return Number.isFinite(date.getTime()) ? formatter.format(date) : '—';
}

function uptime(seconds) {
  if (!Number.isFinite(seconds)) return '—';
  const minutes = Math.max(0, Math.floor(seconds / 60));
  if (minutes >= 1440) return `${Math.floor(minutes / 1440)} 天 ${Math.floor(minutes / 60) % 24} 小时`;
  if (minutes >= 60) return `${Math.floor(minutes / 60)} 小时 ${minutes % 60} 分钟`;
  return minutes ? `${minutes} 分钟` : '不到 1 分钟';
}

function device(agent = '') {
  const browser = /Edg\//.test(agent) ? 'Edge' : /Firefox\//.test(agent) ? 'Firefox' : /Chrome\//.test(agent) ? 'Chrome' : /Safari\//.test(agent) ? 'Safari' : '浏览器';
  const system = /iPhone|iPad|iPod/.test(agent) ? 'iOS' : /Android/.test(agent) ? 'Android' : /Mac OS X/.test(agent) ? 'macOS' : /Windows/.test(agent) ? 'Windows' : /Linux/.test(agent) ? 'Linux' : '未知系统';
  return `${browser} · ${system}`;
}

function facts(rows) {
  return `<dl class="runtime-facts">${rows.map(([label,value,key])=>`<div><dt>${esc(label)}</dt><dd id="runtime-${key}">${esc(value||'—')}</dd></div>`).join('')}</dl>`;
}

async function request(path, signal, options) {
  try {
    const response = await fetch(path, { cache: 'no-store', ...options, signal });
    const data = await response.json().catch(() => null);
    return { ok: response.ok && Boolean(data), data, status: response.status };
  } catch {
    return { ok: false, data: null };
  }
}

function statusCard(label, icon, value, note, tone, link = '') {
  return `<article class="card runtime-card" data-tone="${tone}">
    <header><span class="runtime-icon">${uiIcon(icon)}</span><h3>${label}</h3></header>
    <strong>${esc(value)}</strong><p>${esc(note)}</p>${link}
  </article>`;
}

const modelLink = '<a class="link-button" href="#settings?tab=integrations&amp;section=models">AI 模型设置</a>';
const notificationLink = '<a class="link-button" href="#settings?tab=notifications&amp;section=channels">通知渠道</a>';
const storageLink = '<a class="link-button" href="#settings?tab=data&amp;section=storage">存储与同步</a>';

function modelCard(result) {
  if (!result.ok) return statusCard('AI 模型', 'chip', '状态未知', '暂时无法读取模型配置', 'neutral', modelLink);
  const { active, model, cloud, providers = [] } = result.data;
  if (active === 'off' || !model) return statusCard('AI 模型', 'chip', '未启用', '可在设置中选择本地或云端模型', 'neutral', modelLink);
  const provider = providers.find(row => row.id === active)?.label || (cloud ? '云端服务' : 'Ollama');
  const link = cloud ? modelLink : '<button class="link-button" id="runtime-model-check" type="button">检测本地模型</button>' + modelLink;
  return statusCard('AI 模型', 'chip', provider, `${model} · 已配置`, 'neutral', link);
}

function notificationCard(settings, available) {
  if (!available) return statusCard('通知通道', 'bell', '状态未知', '账本连接恢复后可核对通知配置', 'neutral', notificationLink);
  const channels = (settings?.channels || []).filter(item => item.enabled);
  const latest = (settings?.deliveryHistory || []).filter(entry => channels.some(item => item.id === entry.channelID || item.name === entry.channelName))
    .reduce((last, entry) => !last || String(entry.at) > String(last.at) ? entry : last, null);
  if (!channels.length) {
    const note = settings?.pushEnabled ? '已打开浏览器推送设置' : '当前没有启用外部通知渠道';
    return statusCard('通知通道', 'bell', settings?.pushEnabled ? '浏览器推送' : '未启用', note, 'neutral', notificationLink);
  }
  const note = latest ? `${latest.status === 'failed' ? '最近投递失败' : '最近投递成功'} · ${moment(latest.at)}` : '暂无这些渠道的投递记录';
  return statusCard('通知通道', 'bell', `${channels.length} 个已启用`, note, latest?.status === 'failed' ? 'warn' : 'neutral', notificationLink);
}

function template() {
  return `<article class="card runtime-hero" data-tone="neutral">
    <div class="runtime-hero-copy"><div class="runtime-kicker"><i></i>运行状态</div><h2 id="runtime-headline">正在读取运行状态</h2><p id="runtime-check-time" role="status">${esc(VERSION_LABEL)}</p></div>
    <button class="secondary-button" id="runtime-refresh" type="button">${uiIcon('repeat')}<span>刷新状态</span></button>
  </article>
  <div class="card runtime-route" id="runtime-route"></div>
  <div class="runtime-card-grid" id="runtime-summary" aria-live="polite"></div>
  <div class="runtime-details-grid">
    <article class="card runtime-panel"><header><h2>当前连接</h2></header><div id="runtime-connection"></div></article>
    <article class="card runtime-panel"><header><h2>服务端信息</h2></header><div id="runtime-server"></div></article>
  </div>
  <article class="card runtime-panel">
    <header><div><h2>登录设备 <span class="runtime-count" id="runtime-session-count" hidden></span></h2><p id="runtime-note">这里只读显示当前会话，可在「账号与安全」中退出其他设备。</p></div>
    <button class="link-button" id="runtime-manage-sessions" type="button">管理设备</button></header>
    <div id="runtime-sessions"></div>
  </article>
  <details class="card runtime-panel runtime-external">
    <summary><div><h2>按需连接的外部服务</h2><p>查看各服务的用途和触发条件</p></div><span aria-hidden="true">${uiIcon('expand')}</span></summary>
    <ul>${EXTERNAL_SERVICES.map(row => `<li><div><strong>${esc(row.name)}</strong><small>${esc(row.where)}</small></div><span>${esc(row.use)}</span><span>${esc(row.trigger)}</span></li>`).join('')}</ul>
  </details>`;
}

export function createRuntimeStatus({ root, getUser, getState, isOnline, getPending=()=>0, manageSessions }) {
  root.innerHTML = template();
  const $ = selector => root.querySelector(selector);
  let controller, owner, renderedAt = 0;
  function drawDetails(data) {
    const listen = data?.listen;
    const address = listen?.address?.includes(':') ? '[' + listen.address + ']' : listen?.address;
    const browserPort=location.port||({ 'https:':'443','http:':'80' })[location.protocol];
    $('#runtime-connection').innerHTML = facts([
      ['访问地址',location.origin==='null'?'本机文件':location.origin,'origin'],
      ['浏览器端点',browserPort?`${location.hostname} · ${browserPort} 端口 · ${location.protocol.slice(0,-1).toUpperCase()}`:'','host'],
      ['浏览器环境',window.isSecureContext?'安全上下文':'普通 HTTP · 非安全上下文','secure'],
      ['服务端监听',address&&listen.port?[address+':'+listen.port,listen.family].filter(Boolean).join(' · '):address,'listen'],
      ['运行时长',uptime(data?.uptimeSeconds),'uptime'],
    ]);
    $('#runtime-server').innerHTML = facts([
      ['构建版本',`前端 ${VERSION_LABEL} · 服务端 ${data?.version?'v'+data.version:'待连接'}`,'version'],
      ['服务运行时',data?[data.node,data.platform,data.timeZone].filter(Boolean).join(' · '):'','runtime'],
      ['主机名',data?.hostname,'hostname'],
      ['服务器时钟（北京时间）',data?.serverTime?moment(data.serverTime):'','clock'],
      ['启动时间（北京时间）',data?.startedAt?moment(data.startedAt):'','started'],
    ]);
    const sessions = Array.isArray(data?.sessions?.list) ? data.sessions.list : [];
    const badge = $('#runtime-session-count');
    badge.hidden = !data?.sessions;
    badge.textContent = data?.sessions ? `${sessions.length} 台` : '';
    $('#runtime-manage-sessions').hidden = !getUser();
    $('#runtime-sessions').innerHTML = sessions.length
      ? `<ul class="runtime-device-list">${sessions.map(session => `<li${session.current?' aria-current="true"':''}><span class="runtime-icon">${uiIcon('device')}</span><div><strong>${esc(device(session.userAgent))}</strong><small>登录于 ${moment(session.createdAt)} · 有效期至 ${moment(session.expiresAt)}</small></div>${session.current ? '<span class="runtime-count">本设备</span>' : ''}</li>`).join('')}</ul>`
      : `<p class="runtime-empty">${data?.sessions ? '当前没有有效会话。' : '暂时无法读取登录设备。'}</p>`;
  }

  function paintRoute(storage, info, healthy) {
    const pending=getPending(),sync=info?.sync;
    const step=(icon,title,value,note,tone='neutral')=>
      `<div class="runtime-hop" data-tone="${tone}"><span class="runtime-icon">${uiIcon(icon)}</span><div><small>${esc(title)}</small><strong>${esc(value)}</strong><p>${esc(note)}</p></div></div>`;
    const deviceOK=healthy&&isOnline();
    const items=[
      step('device','当前设备',pending?pending+' 条待上传':deviceOK?'已连接':'等待连接',pending?'请先上传本机操作':'本机队列为空',pending||!deviceOK?'warn':'good'),
      step('database','主存储',storage==='mysql'?'MySQL':storage==='json'?'JSON 文件':'状态未知',
        deviceOK?numberOfLogs()+' 笔流水':'等待账本连接',deviceOK?'good':'neutral')
    ];
    if(storage==='json'&&getUser()?.role==='admin'){
      const status=!sync?'读取失败':!sync.configured?'尚未设置':sync.running?'正在同步':!sync.enabled?'定时已暂停':sync.lastError?'等待补同步':sync.pending?'等待首次同步':'每日 '+sync.time;
      const note=sync?.lastSuccessAt?'上次成功 · '+moment(sync.lastSuccessAt):sync?.configured?'暂无成功记录':'可在存储设置中配置';
      items.push(step('server','MySQL 副本',status,note,sync?.lastError||!sync?'warn':sync?.enabled&&!sync.pending?'good':'neutral'));
    }
    const footer=sync?.nextAt?'下次'+(sync.lastError?'重试':'同步')+' · '+moment(sync.nextAt)+'（北京时间）':'';
    $('#runtime-route').innerHTML=`<div class="runtime-path">${items.join('<span class="runtime-arrow" aria-hidden="true"></span>')}</div>
      <footer><span>${esc([sync?.lastError,footer].filter(Boolean).join(' · '))}</span>${storageLink}</footer>`;
  }

  function numberOfLogs(){return (getState()?.logs?.length||0).toLocaleString('zh-CN');}
  function paint(health, details, model, replica) {
    const service = health.data || {};
    const runtime = details.ok ? details.data : null;
    const good = health.ok && service.ok === true;
    const healthy = good || Boolean(runtime);
    const storage = runtime?.storage || (good ? service.storage : '');
    const info=replica.ok?replica.data:null;
    paintRoute(storage,info,healthy);
    const hero = $('.runtime-hero');
    const mismatch=runtime?.version&&runtime.version!==PRODUCT.version;
    const warning=service.migrating?'正在切换存储后端':!healthy?'暂时连不上服务':!runtime?'运行详情暂不可用':
      mismatch?'前端与服务端版本不一致，保存后请刷新':getPending()?'有本机操作待上传':info?.sync?.lastError?'MySQL 副本同步异常':'';
    hero.dataset.tone = warning ? 'warn' : 'good';
    $('#runtime-headline').textContent = warning || '应用服务在线';
    $('#runtime-check-time').textContent = `${PRODUCT.name} v${PRODUCT.version} · ${moment(Date.now())} 检查`;
    $('#runtime-summary').innerHTML = [
      statusCard('应用服务', 'pulse', healthy ? '在线' : '连接失败', healthy ? '已运行 ' + uptime(runtime?.uptimeSeconds ?? service.uptimeSeconds) : '可刷新状态重新检查', healthy ? 'good' : 'warn'),

      modelCard(model),
      notificationCard(getState()?.notificationSettings, isOnline()),
    ].join('');
    drawDetails(runtime);
  }

  function cancel() {
    controller?.abort();
    controller = null;
    root.removeAttribute('aria-busy');
    $('#runtime-refresh').disabled = false;
  }

  async function load(force = false) {
    const userID = getUser()?.id || '';
    if (owner !== userID) {
      cancel();
      owner = userID;
      renderedAt = 0;
      $('#runtime-route').replaceChildren();
      $('#runtime-summary').replaceChildren();
      drawDetails(null);
    }
    if (!force && (controller || Date.now() - renderedAt < 20_000)) return;
    cancel();
    const current = new AbortController();
    controller = current;
    root.setAttribute('aria-busy', 'true');
    $('#runtime-refresh').disabled = true;
    $('#runtime-check-time').textContent = '正在检查本机服务…';
    const timer = setTimeout(() => current.abort(), 8000);
    const [health, details, model, replica] = await Promise.all([
      request('/api/health', current.signal),
      request('/api/runtime', current.signal),
      userID ? request('/api/integrations/ai-models', current.signal) : { ok: false },
      getUser()?.role==='admin' ? request('/api/admin/storage',current.signal) : {ok:false},
    ]);
    clearTimeout(timer);
    if (controller !== current) return;
    renderedAt = Date.now();
    paint(health, details, model, replica);
    cancel();
  }

  $('#runtime-refresh').addEventListener('click', () => load(true));
  $('#runtime-manage-sessions').addEventListener('click', manageSessions);
  root.addEventListener('click', async event => {
    const button = event.target.closest('#runtime-model-check');
    if (!button || button.disabled) return;
    button.disabled = true;
    button.textContent = '检测中…';
    const currentOwner = owner;
    const check = await request('/api/integrations/ai-models/local', AbortSignal.timeout(8000), {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}',
    });
    if (owner !== currentOwner || !button.isConnected) return;
    const note = button.closest('article').querySelector('p');
    note.textContent = check.ok ? `本地服务可访问 · ${check.data.models?.length || 0} 个模型` : '暂时无法连接 Ollama';
    button.closest('article').dataset.tone = check.ok ? 'good' : 'warn';
    button.textContent = '重新检测';
    button.disabled = false;
  });
  return { load, cancel, clear() {
    cancel();
    owner = undefined;
    renderedAt = 0;
    $('#runtime-route').replaceChildren();
      $('#runtime-summary').replaceChildren();
    drawDetails(null);
  } };
}

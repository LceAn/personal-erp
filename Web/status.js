// 服务状态：一屏看清"哪些在跑、哪些没配、哪些是按需外连"。
// 只对**本机/自有**服务做主动探测（应用、模型、海报缓存），外部站点一律标"按需"，不替用户偷偷发请求。
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const EXTERNAL_SERVICES = [
  { name: '豆瓣', use: '影视评分与条目', where: 'm.douban.com', trigger: '登记影视、拉评分时', optional: true },
  { name: 'Steam', use: '游戏封面与详情', where: 'store.steampowered.com · cdn.cloudflare.steamstatic.com', trigger: '游戏库同步封面', optional: true },
  { name: 'Epic', use: '登录与游戏库同步', where: 'epicgames.com', trigger: '手动点「同步 Epic」', optional: true },
  { name: 'OpenFreeMap', use: '旅行地图底图', where: 'tiles.openfreemap.org', trigger: '打开旅行地图', optional: true },
  { name: '汇率接口', use: '外币折算', where: 'open.er-api.com', trigger: '有外币账户时', optional: true },
  { name: 'ntfy.sh', use: '浏览器之外的推送', where: 'ntfy.sh', trigger: '启用 ntfy 通知', optional: true },
  { name: '钉钉 / 飞书', use: '消息通知与 MCP 集成', where: 'open.dingtalk.com · open.feishu.cn', trigger: '配置后主动推送', optional: true },
  { name: 'OpenRouter', use: '在线大模型', where: 'openrouter.ai', trigger: '模型选「云端」时', optional: true },
  { name: 'Ollama', use: '本地大模型', where: '局域网地址（默认 192.168.x.x:11434）', trigger: '模型选「本地」时', optional: true },
  { name: '家底册云服务', use: '小程序数据同步', where: 'mp-api.app.workbuddy.host', trigger: '小程序用「云同步」时', optional: true },
];

export function statusSkeletonHTML() {
  return `<section class="st-layout">
    <div class="st-grid" id="st-grid">
      <div class="card st-card is-pending"><small>应用服务</small><b>检测中…</b></div>
      <div class="card st-card is-pending"><small>数据后端</small><b>检测中…</b></div>
      <div class="card st-card is-pending"><small>模型服务</small><b>检测中…</b></div>
      <div class="card st-card is-pending"><small>通知通道</small><b>检测中…</b></div>
    </div>
    <div class="card st-external">
      <header><div><h2>外连服务</h2><p>这些只在对应操作时才访问，平时不发请求</p></div><span class="st-note">按需</span></header>
      <div class="st-ext-table">
        ${EXTERNAL_SERVICES.map((row) => `<div class="st-ext-row"><b>${esc(row.name)}</b><span>${esc(row.use)}</span><code>${esc(row.where)}</code><em>${esc(row.trigger)}</em></div>`).join('')}
      </div>
    </div>
  </section>`;
}

/** 把时间说成人话：刚刚 / 12 分钟前 / 3 小时前 / 12-04 09:00 */
function ago(isoString) {
  const t = new Date(isoString);
  if (Number.isNaN(t.getTime())) return '';
  const mins = Math.floor((Date.now() - t) / 60000);
  if (mins < 1) return '刚刚';
  if (mins < 60) return `${mins} 分钟前`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  if (days <= 7) return `${days} 天前`;
  return `${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')} ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
}

function fmtUptime(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d) return `${d} 天 ${h} 小时`;
  if (h) return `${h} 小时 ${m} 分`;
  return `${m} 分钟`;
}

function card({ label, value, note, tone }) {
  return `<div class="card st-card ${tone || ''}"><small>${esc(label)}</small><b>${esc(value)}</b><span>${esc(note || '')}</span></div>`;
}

/** 主动探测：应用健康、模型可达性、通知配置。失败也如实显示，不静默。 */
export async function probeStatus(state) {
  const results = {};

  try {
    const response = await fetch('/api/health', { cache: 'no-store' });
    results.health = await response.json();
  } catch (error) {
    results.health = { ok: false, error: error.message };
  }

  const started = Date.now();
  try {
    const response = await fetch('/api/integrations/ai-models/local', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    const data = await response.json();
    results.localModels = { ok: response.ok && !data.error, count: (data.models || []).length, error: data.error, ms: Date.now() - started };
  } catch (error) {
    results.localModels = { ok: false, error: error.message, ms: Date.now() - started };
  }

  try {
    const response = await fetch('/api/integrations/ai-models');
    results.modelConfig = await response.json();
  } catch (_) {
    results.modelConfig = null;
  }

  try {
    const response = await fetch('/api/notification-settings');
    const data = await response.json();
    const enabled = (data.channels || []).filter((c) => c.enabled);
    // 配置过 ≠ 在工作。投递历史在 state 里（notificationSettings.deliveryHistory），
    // 成功条目不写 status，失败才有 status:'failed'。
    const history = (state?.notificationSettings?.deliveryHistory) || [];
    const lastOk = new Map();
    const lastFail = new Map();
    for (const row of history) {
      const key = row.channelName || row.channelID || '通道';
      const target = row.status === 'failed' ? lastFail : lastOk;
      const prev = target.get(key);
      if (!prev || String(row.at || '') > String(prev.at || '')) target.set(key, row);
    }
    results.notify = {
      ok: true,
      enabled: enabled.map((c) => c.name || c.type || '通道'),
      lastOk: [...lastOk.entries()].map(([name, row]) => ({ name, at: row.at, count: row.count || 0 })),
      lastFail: [...lastFail.entries()].map(([name, row]) => ({ name, at: row.at, error: row.error || '' })),
    };
  } catch (_) {
    results.notify = { ok: false, enabled: [] };
  }

  const health = results.health || {};
  const model = results.modelConfig || {};
  const provider = model.cloud ? '云端（OpenRouter）' : model.model ? '本地（Ollama）' : '未配置';
  const local = results.localModels || {};
  const logs = Array.isArray(state?.logs) ? state.logs.length : 0;

  return [
    card({
      label: '应用服务',
      value: health.ok ? '正常' : '异常',
      note: health.ok ? `${fmtUptime(health.uptimeSeconds)} · v${health.version || '—'} · ${health.storage || '—'}` : (health.error || '健康检查失败'),
      tone: health.ok ? 'is-good' : 'is-bad',
    }),
    card({
      label: '数据后端',
      value: health.storage === 'mysql' ? 'MySQL' : 'JSON 文件',
      note: `当前账本 ${logs} 条流水 · 只读探测`,
      tone: 'is-good',
    }),
    card({
      label: '模型服务',
      value: provider,
      note: local.ok ? `本地可达 · ${local.count} 个模型 · ${local.ms}ms` : `本地不可达${local.error ? '：' + local.error : ''}`,
      tone: provider === '未配置' ? 'is-idle' : local.ok || model.cloud ? 'is-good' : 'is-warn',
    }),
    (() => {
      const n = results.notify;
      if (!n.enabled.length) {
        return card({ label: '通知通道', value: '未启用', note: '只用页面内提示，不发送任何外部消息', tone: 'is-idle' });
      }
      const ok = (n.lastOk || []).sort((a, b) => String(b.at).localeCompare(String(a.at)))[0];
      const fail = (n.lastFail || []).sort((a, b) => String(b.at).localeCompare(String(a.at)))[0];
      const failIsNewer = fail && (!ok || String(fail.at) > String(ok.at));
      const note = failIsNewer
        ? `最近一次失败 ${ago(fail.at)}：${fail.error || '未知原因'}`
        : ok
          ? `最近投递 ${ago(ok.at)} · ${ok.count} 条 · ${n.enabled.join(' / ')}`
          : `已配置但从未成功投递 · ${n.enabled.join(' / ')}`;
      return card({
        label: '通知通道',
        value: `${n.enabled.length} 个已启用`,
        note,
        tone: failIsNewer ? 'is-warn' : ok ? 'is-good' : 'is-idle',
      });
    })(),
  ].join('');
}

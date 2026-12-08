// 平台与版本：说清"有哪几个端、数据放哪、能不能离线"。
// 这一页是静态说明，不读数据也不发请求——它的作用是让部署的人知道自己在选什么。
import { PRODUCT } from './product-config.js?v=20261208.12';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ENDPOINTS = [
  {
    name: 'Web 版', state: '已上线', where: '浏览器',
    note: '功能最全：记账、资产、日历、兴趣、角色、管理台、运维台',
    access: '就是当前这个地址',
    download: '无需下载：浏览器直接开，或「安装为应用」',
    version: `${PRODUCT.version} · ${PRODUCT.build}`,
  },
  {
    name: '微信小程序', state: '开发中', where: '微信',
    note: '随手记账：概览、账本、我的（云同步 / 仅本机双模式）',
    access: '尚未提交审核，暂不可公开搜索',
    download: '暂无下载入口；绑定小程序后可用开发版/体验版',
    version: '0.1.0（开发版）',
  },
  {
    name: '桌面端', state: '计划中', where: 'macOS / Windows',
    note: '外壳 + 同一套 Web 资源，连接本地或远程服务端',
    access: '未发布',
    download: '仓库内已有源码与打包配置，可自行构建',
    version: '0.1.0（脚手架）',
  },
];

const TOPOLOGIES = [
  {
    title: '本地部署（完整离线）',
    badge: '最私密',
    rows: [['前端', '本机静态资源，无 CDN'], ['服务端', '本机 Node 进程（就是 server/ 目录）'], ['数据', '本机 JSON 文件或本机 MySQL'], ['联网', '完全不需要，断网可用']],
    who: '只要自己用、不想把账目放到任何外部机器',
  },
  {
    title: '自建服务器',
    badge: '多设备',
    rows: [['前端', '部署在你自己的服务器或 NAS'], ['服务端', '同一个 Node 进程，独立部署'], ['数据', '你服务器上的存储'], ['联网', '局域网或公网，取决于你怎么开']],
    who: '手机、电脑、平板都要看同一份账',
  },
  {
    title: '小程序 + 云同步',
    badge: '移动优先',
    rows: [['前端', '微信小程序'], ['服务端', '托管云服务（PostgREST）'], ['数据', '云端库，按账号隔离'], ['联网', '需要网络']],
    who: '主要在手机上记账，接受云端托管',
  },
  {
    title: '小程序 + 仅本机',
    badge: '不上云',
    rows: [['前端', '微信小程序'], ['服务端', '不涉及'], ['数据', '手机本地存储'], ['联网', '记账不需要网络']],
    who: '不信任云端，接受"换机需自己导出"',
  },
];

export function platformHTML() {
  return `<section class="pf-wrap">
    <div class="card pf-hero">
      <h2>一个项目，多个端</h2>
      <p>代码只有一套：<code>Web/</code> 是界面，<code>server/</code> 是服务端，<code>miniprogram/</code> 是小程序。
         桌面端将来只是给 Web 加一层外壳，服务端仍然是同一个进程。</p>
      <div class="pf-release">
        <div><small>当前发布</small><b>v${PRODUCT.version}</b><span>${PRODUCT.build} · ${PRODUCT.releasedAt}</span></div>
        <div><small>项目仓库</small><a href="${PRODUCT.repo}" target="_blank" rel="noopener noreferrer">${esc(PRODUCT.repo.replace(/^https?:\/\//, ''))}</a></div>
        <div><small>历史版本</small><a href="${PRODUCT.releases}" target="_blank" rel="noopener noreferrer">查看 Releases</a><span>下载与变更说明</span></div>
      </div>
      <div class="pf-endpoints">
        ${ENDPOINTS.map((row) => `<div class="pf-endpoint">
          <div class="pf-endpoint-head"><b>${esc(row.name)}</b><span class="pf-state ${row.state === '已上线' ? 'is-live' : ''}">${esc(row.state)}</span></div>
          <small>${esc(row.where)} · ${esc(row.note)}</small>
          <dl class="pf-endpoint-meta">
            <div><dt>版本</dt><dd>${esc(row.version)}</dd></div>
            <div><dt>访问</dt><dd>${esc(row.access)}</dd></div>
            <div><dt>获取</dt><dd>${esc(row.download)}</dd></div>
          </dl>
        </div>`).join('')}
      </div>
    </div>

    <div class="pf-note card">
      <b>关键一句</b>
      <p>只有<b>本地部署的 Web 版</b>是"完整的本地"。它连的不是某个公网服务，而是你机器上的
         <code>server/</code> 进程；这个进程可以单独部署在任何地方——NAS、树莓派、一台 VPS。
         小程序和未来的桌面端，本质上都是"连不连这个服务端"的选择。</p>
    </div>

    <div class="pf-grid">
      ${TOPOLOGIES.map((topo) => `<article class="card pf-topo">
        <header><h3>${esc(topo.title)}</h3><span class="pf-badge">${esc(topo.badge)}</span></header>
        <div class="pf-rows">${topo.rows.map(([k, v]) => `<div><small>${esc(k)}</small><span>${esc(v)}</span></div>`).join('')}</div>
        <p class="pf-who">适合：${esc(topo.who)}</p>
      </article>`).join('')}
    </div>

    <div class="card pf-plan">
      <h3>桌面端的打算</h3>
      <ul>
        <li>技术上不重写界面：打包现有 <code>Web/</code> 资源 + 一个本地服务端进程。</li>
        <li>两种连接模式：<b>本地模式</b>（内嵌服务端，完全离线）与<b>远程模式</b>（填自己的服务器地址）。</li>
        <li>先做本地模式，因为"打开就能用、数据在自己机器上"才是它存在的理由。</li>
      </ul>
      <p class="pf-tip">现在想试桌面体验，可以在 Chrome/Edge 里「安装为应用」——PWA 已经可用，离线也能开。</p>
    </div>
  </section>`;
}

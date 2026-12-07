// 离线与外连：给别人看的安全说明书。
// 这一页不做任何网络请求——它本身就是"这个项目连了什么"的答案。
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const EXTERNAL = [
  { name: '豆瓣', purpose: '影视评分与条目信息', where: 'm.douban.com', when: '登记影视或刷新评分', off: '不点"拉评分"即可，不影响已存数据' },
  { name: 'Steam', purpose: '游戏封面、详情与库同步', where: 'store.steampowered.com / cdn.cloudflare.steamstatic.com', when: '同步游戏库或补封面', off: '本地已有封面时完全不访问' },
  { name: 'Epic Games', purpose: '账号登录与游戏库同步', where: 'www.epicgames.com', when: '手动点"同步 Epic"', off: '不做同步就从不访问' },
  { name: 'OpenFreeMap', purpose: '旅行地图底图瓦片', where: 'tiles.openfreemap.org', when: '打开旅行地图视图', off: '不看地图就不加载' },
  { name: '汇率接口', purpose: '外币折算人民币', where: 'open.er-api.com', when: '存在外币账户时刷新汇率', off: '可只用本币，汇率可按手填固定值' },
  { name: 'ntfy.sh', purpose: '浏览器之外的推送通知', where: 'ntfy.sh', when: '启用 ntfy 通道后发送提醒', off: '设置里关掉该通道' },
  { name: '钉钉 / 飞书', purpose: '工作通知与 MCP 集成', where: 'open.dingtalk.com / open.feishu.cn', when: '配置并启用后主动推送', off: '不配置即完全离线' },
  { name: 'OpenRouter', purpose: '在线大模型（AI 记账、问答）', where: 'openrouter.ai', when: '模型选"云端"并调用助手时', off: '改用本地 Ollama 或选"模板"模式' },
  { name: 'Ollama', purpose: '本地大模型推理', where: '局域网地址，例如 http://192.168.1.100:11434', when: '模型选"本地"并调用助手时', off: '不调用助手即不访问；地址由你自己填' },
  { name: '家底册云服务', purpose: '微信小程序数据同步', where: 'mp-api.app.workbuddy.host', when: '小程序选择"云同步"模式时', off: '小程序选"仅本机"完全不上云' },
];

const OFFLINE_FACTS = [
  ['前端资源', '全部本地：CSS/JS/图标/字体均打包在项目内，不走 CDN'],
  ['数据存储', 'JSON 文件或你自己的 MySQL，都在你控制的机器上'],
  ['登录校验', '本机完成，不经过第三方身份服务'],
  ['地图与图表', '渲染库随项目分发（vendor 目录），不依赖在线 JS'],
  ['AI 助手', '可选能力：不配置模型时用模板回复，不会联网'],
  ['小程序', '云同步是可选模式；"仅本机"模式下数据不出手机'],
];

function row(svc) {
  return `<tr>
    <td><b>${esc(svc.name)}</b></td>
    <td>${esc(svc.purpose)}</td>
    <td><code>${esc(svc.where)}</code></td>
    <td>${esc(svc.when)}</td>
    <td class="is-off">${esc(svc.off)}</td>
  </tr>`;
}

export function connectivityHTML() {
  return `<section class="cx-wrap">
    <div class="card cx-hero">
      <span class="cx-badge">离线优先</span>
      <h2>这个页面本身，就是离线的</h2>
      <p>断网状态下，家底册的记账、账户、资产、日历、兴趣、角色档案全部可用。
         只有当你主动点击"同步/拉取/问 AI"这类动作时，才会访问外部服务。</p>
      <div class="cx-facts">
        ${OFFLINE_FACTS.map(([k, v]) => `<div><small>${esc(k)}</small><span>${esc(v)}</span></div>`).join('')}
      </div>
    </div>

    <div class="card">
      <header class="cx-head"><div><h2>外连清单</h2><p>下面这些地址是项目里<b>真实存在</b>的外连，没有别的。每一行都写了"什么时候才会访问"和"怎么关掉"。</p></div></header>
      <div class="cx-table-wrap">
        <table class="cx-table">
          <thead><tr><th>服务</th><th>用途</th><th>地址</th><th>触发时机</th><th>如何关闭</th></tr></thead>
          <tbody>${EXTERNAL.map(row).join('')}</tbody>
        </table>
      </div>
    </div>

    <div class="card cx-note">
      <h3>数据会流向哪里</h3>
      <ul>
        <li><b>本机</b>：账本、账户、资产、兴趣、角色档案，默认只写自己的存储。</li>
        <li><b>你自己的局域网</b>：若配置了本地 Ollama 或自建 API，请求不经过公网。</li>
        <li><b>公网</b>：仅上表列出的服务，且只在你触发对应操作时发生。</li>
        <li><b>云服务</b>：只有小程序选择"云同步"时，账单级数据才会写入云端数据库；云端每行按账号隔离。</li>
      </ul>
      <p class="cx-warn">没有任何统计、埋点或第三方分析脚本。想核对可以直接在浏览器网络面板过滤域名，或全局搜索代码里的域名列表。</p>
    </div>
  </section>`;
}

import { PRODUCT } from './product-config.js?v=20261209.8';
import { uiIcon } from './icons.js?v=20261209.8';

const clients=[
  ['desktop','浏览器与网页应用','可用','通过浏览器访问。HTTPS 地址可在支持的浏览器中安装到桌面或主屏幕。'],
  ['phone','原生客户端','开发中','iOS 有原生工作台源码。微信小程序和桌面壳也在开发，公开 Web 仓库提供网页端与服务端。'],
];

export function platformHTML(){
  return `<section class="ab-system-layout">
    <article class="ab-card ab-system-current"><div class="ab-system-title"><span class="ab-glyph">${uiIcon('device')}</span><div><h2>当前运行环境</h2><p>核对使用的版本、访问方式和账本存储。</p></div></div>
      <dl class="ab-system-data">
        <div><dt>版本</dt><dd id="about-version-line">v${PRODUCT.version} <code>${PRODUCT.build}</code></dd></div>
        <div><dt>发布日</dt><dd>${PRODUCT.releasedAt}</dd></div>
        <div><dt>本机访问方式</dt><dd id="about-client-mode">Web 浏览器</dd></div>
        <div><dt>服务与存储</dt><dd id="about-platform-storage" role="status">正在检查连接</dd></div>
        <div><dt>当前地址</dt><dd><code id="about-origin"></code></dd></div>
      </dl>
      <div class="ab-inline-actions"><button class="secondary-button" type="button" data-about-copy-version>复制版本信息</button><a class="secondary-button" href="#settings?tab=data&section=runtime">查看运行状态</a></div>
    </article>
    <article class="ab-card ab-system-side"><div class="ab-system-title"><span class="ab-glyph">${uiIcon('server')}</span><div><h2>部署与源码</h2><p>在电脑、服务器或 NAS 上部署。</p></div></div>
      <dl class="ab-system-data"><div><dt>账本存储</dt><dd>JSON 文件或 MySQL</dd></div><div><dt>公开授权</dt><dd>Web 项目使用 AGPL-3.0</dd></div></dl>
      <div class="ab-support-actions"><a href="${PRODUCT.publicRepo}" target="_blank" rel="noopener noreferrer">查阅公开仓库 ${uiIcon('outgoing')}</a><a href="#about?tab=manual&doc=operations-deploy">阅读部署手册 ${uiIcon('chevron')}</a></div>
    </article>
  </section>
  <section class="ab-section"><h2>客户端</h2><div class="ab-client-grid">
    ${clients.map(([icon,title,status,description])=>`<article class="ab-card ab-client"><span class="ab-glyph">${uiIcon(icon)}</span><div><h3>${title}</h3><span class="ab-client-status">${status}</span><p>${description}</p></div></article>`).join('')}
  </div></section>`;
}

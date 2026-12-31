// Browser help for the public Web application. Each id is a shareable URL.
const docs = 'https://github.com/LceAn/personal-erp/blob/main/docs/';
const guide = (file, label) => `<a href="${docs}${file}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`;
const page = (id, title, body) => ({ id, title, html: `<h1>${title}</h1>${body}` });

export const WIKI = {
  groups: [
    { label: '开始记账', pages: [
      page('getting-started-first-record', '记下第一笔开销', `
        <p>新账本已有现金账户和零钱账户，余额从零开始。第一次可以先选「稍后设置」。</p>
        <ol><li>在<a href="#logs">收支账本</a>点「记一笔」，手机点下方的 ＋。</li>
        <li>选「支出」，填金额和用途。例如今天花 28 元吃午餐，金额填 28，用途填「午餐」，分类选「餐饮」。</li>
        <li>点「选择付款账户」，选实际付款的账户，然后点「保存记录」。返回账本搜索「午餐」，核对日期和金额。</li></ol>
        <p>准备正式记账时，在<a href="#assets?tab=accounts">账户明细</a>核对期初余额。给自己的账户转钱选「转账」，避免把转账算成新消费。</p>`),
      page('statement-import', '从微信或支付宝迁入', `
        <p>在<a href="#settings?tab=integrations&amp;section=access">数据导入</a>里选择解压后的微信支付 CSV 或 XLSX、支付宝 CSV，也可下载通用 CSV 模板。</p>
        <ul><li>手里有第一笔之前的余额，选「追加流水」。</li><li>已录入今天的余额，想补以前的记录，选「补录历史」并保留余额。</li></ul>
        <p>同一平台的同一单号出现不同金额或收支方向时，整组暂停入账。跨平台同日同额、商户相同的收支默认不勾选。点「下载筛选内待核对」可一次核对所有页的原始行号和原因。</p>
        <p>先用一小段时间的明细核对账户、重复项和余额变化。提交后核对新增笔数。${guide('statement-import-rules.md', '文件格式与撤销条件')}</p>`),
      page('review', '核对一个月的钱去了哪里', `
        <p>打开<a href="#review">回顾</a>，选择月度回顾。点击净支出查看对应的流水，按账户或分类筛选。打开年度回顾，点柱状图可切换月份。</p>
        <p>如果一笔钱在预算和账户余额中表现不同，先检查它是否属于转账、退款或还款，再检查日期与筛选条件。</p>
        <p>在<a href="#about?tab=features">功能地图</a>搜索「信用卡」「旅行」或「证件」，可以直接进入对应页面。</p>`)
    ] },
    { label: '自托管', pages: [
      page('operations-deploy', '部署与关闭注册', `
        <p>只有部署者需要配置服务。已有网站地址的家庭成员可直接登录。</p>
        <p>安装 Docker 后在项目根目录运行 <code>docker compose up -d</code>，本机打开 <code>http://127.0.0.1:4173</code>。首位注册者拥有管理员权限。</p>
        <p>创建所需账号后，在 Compose 的 <code>.env</code> 里设置 <code>ERP_DISABLE_REGISTRATION=1</code>，再次运行启动命令。通过反向代理访问时启用 HTTPS。${guide('SELF-HOSTING.md', '部署指南')}</p>`),
      page('operations-backup-restore', '备份与恢复', `
        <p>到<a href="#settings?tab=data">数据与备份</a>选择「导出完整备份」，妥善保存文件。「仅导出账本」不包含附件原件。</p>
        <p>升级或搬迁整台服务前，停服并备份整个数据卷或目录、部署配置与连接密钥。使用 MySQL 时还需备份数据库。保留原卷，在空目录试恢复并检查登录、流水和附件。</p>
        <p>恢复前先保留现状，核对预览范围和记录数。${guide('SELF-HOSTING.md#备份与恢复', '备份与恢复命令')}</p>`),
      page('operations-troubleshooting', '连接或数据异常', `
        <p>打开<a href="#settings?tab=data&amp;section=runtime">运行状态</a>，核对服务地址、当前账号、登录状态和版本。离线时先保留当前浏览器的数据，联网后核对待同步项目，避免重复录入。</p>
        <p>升级后出现空账本，先暂停写入。核对原账号、Compose 项目名和卷挂载。确认连到原数据前不要重置或导入。${guide('SELF-HOSTING.md#排障', '排障步骤')}</p>`),
      page('ai-access', '让 AI 只读查询', `
        <p>记账不需要 AI。需要外部助手查账时，打开<a href="#settings?tab=integrations&amp;section=api">API 与 MCP</a>，为这个应用选择「只读」和有效期，再创建令牌。</p>
        <p>在可信客户端的密钥设置中保存令牌。用 Streamable HTTP 连接此站的 <code>/mcp</code>，先请求工具和业务目录。不要把密钥发到聊天窗口。云端客户端可能把查询结果发送给模型服务商。${guide('AI.md', '连接与测试')}</p>`)
    ] }
  ]
};

// Public browser help. Keep page IDs stable so bookmarks work after upgrades.
const docs = 'https://github.com/LceAn/personal-erp/blob/main/docs/';
const guide = (file, label) => `<a href="${docs}${file}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`;
const article = (title, body) => ({title, html: `<h1>${title}</h1>${body}`});
const page = (id, zhTitle, zh, enTitle, en) => ({id, ...article(zhTitle, zh), en: article(enTitle, en)});

export const WIKI = {
  groups: [
    { label: '开始记账', en: 'Getting started', pages: [
      page('getting-started-welcome', '欢迎与首次设置', `
        <p>初次打开站点，点「看看怎么用」预览日历、财务总览和助手。演示数字不会写进账本。已有账号直接登录。</p>
        <ol><li>注册后选择界面语言、外观和金额格式。语言只影响此浏览器的显示，不会换算币种或改写记录。</li>
        <li>选择默认首页。经常按日期查账，可以选「全景日历」。想先看收支和余额，可以选「财务总览」。</li>
        <li>最后一步可以添加账户、导入账单、记一笔，或先看看工作台。打开表单后仍要核对并保存。</li></ol>
        <p>在<a href="#settings?tab=appearance&amp;section=theme">外观设置</a>切换语言，或到<a href="#about?tab=intro">关于家底册</a>重新打开欢迎页。</p>`,
        'Welcome and setup', `
        <p>Choose Take a tour on the welcome page to preview the calendar, overview and assistant. Demo numbers stay out of your ledger. Sign in if you already have an account.</p>
        <ol><li>Choose your language, theme and number format. Language is local to this browser. It does not convert currencies or change your records.</li>
        <li>Choose Calendar as your home page to look up dates, or Overview to check totals and balances.</li>
        <li>Add an account, import statements, record a transaction or explore the workspace. Opening a form does not save an entry.</li></ol>
        <p>Switch languages in <a href="#settings?tab=appearance&amp;section=theme">Appearance</a> or reopen the guide from <a href="#about?tab=intro">About</a>.</p>`),
      page('getting-started-first-record', '记下第一笔开销', `
        <p>新账本的起始余额是零。正式记账前，先在<a href="#assets?tab=accounts">账户明细</a>核对期初余额。</p>
        <ol><li>在<a href="#logs">收支账本</a>点「记一笔」。手机先点底部「账本」，再点 ＋。</li>
        <li>例如午餐花了 28 元，选「支出」，金额填 28，用途填「午餐」，分类选「餐饮」。</li>
        <li>选实际付款账户，点「保存记录」。返回账本搜索「午餐」，核对日期、金额和账户。自己的账户之间转钱请选「转账」。</li></ol>`,
        'Record a purchase', `
        <p>New accounts start at zero. Check opening balances in <a href="#assets?tab=accounts">Account details</a> before reconciling transactions.</p>
        <ol><li>Open <a href="#logs">Ledger</a> and choose Add entry. On a phone, tap Ledger and then ＋.</li>
        <li>For a ¥28 lunch, enter 28 and Lunch as an expense and select Dining. You can also enter <code>Lunch 28</code> as a sentence and review the draft.</li>
        <li>Select the account that paid and choose Save entry. Search for Lunch to check the date, amount and account. Use a transfer when moving money between your own accounts.</li></ol>`),
      page('statement-import', '从微信或支付宝迁入', `
        <p>打开<a href="#settings?tab=integrations&amp;section=access">数据导入</a>，选择解压后的微信支付 CSV 或 XLSX、支付宝 CSV，也可下载通用 CSV 模板。英文模板的金额列为人民币。</p>
        <ul><li>手里有第一笔之前的余额，选「追加流水」。</li><li>已录入今天的余额，想补以前的记录，选「补录历史」并保留余额。</li></ul>
        <p>如果手工记过同一笔，先核对账户、日期、商户与金额，选原单补上来源。两笔付款确实都发生时才另记一笔。需要修改金额或账户时，可从原单解除来源再编辑。</p>
        <p>先预览一小段明细。相同平台的同一单号出现不同金额或方向时，整组暂停入账。跨平台同日同额同商户的交易默认不勾选。点「下载筛选内待核对」核对各页原始行号和原因。${guide('statement-import-rules.md','文件格式与撤销条件')}</p>`,
        'Import statements', `
        <p>In <a href="#settings?tab=integrations&amp;section=access">Import data</a>, use an extracted WeChat Pay CSV or XLSX, an Alipay CSV, or download the generic template. The English template requires <code>Amount (CNY)</code>. Do not relabel another currency as CNY.</p>
        <p>Append transactions if the account starts at its balance before the statement. If you already entered today’s balance, add history and keep that balance.</p>
        <p>If you entered the purchase earlier, check the account, date, merchant and amount, then attach the statement row to the existing payment. Create a second entry only for a second payment. Detach the source from the payment before editing its amount or account.</p>
        <p>Preview a small date range first. Conflicting amounts or directions for a single provider ID hold back the whole group. Similar payments across providers start unchecked. Download the review list to see original row numbers and reasons across pages.</p>`)
    ] },
    { label: '日常使用', en: 'Everyday use', pages: [
      page('features-calendar', '全景日历与旅行', `
        <p>打开<a href="#calendar">全景日历</a>。「全年」里点月份进入「地形」，日期格越高，净支出越多。橙色立柱代表收入。切到「平面」能查看跨日行程。点「待办」只核对提醒。</p>
        <p>在旅行地图点选站点，用「记本站开销」带入行程、站点和过去的到访日。提前付款请保留实际支付日期。账单待核对里会优先显示站名和到访日都吻合的消费。确认前不会分配站点。</p>
        <p>点日期格，再点「查看当天流水」核对明细。点「记支出」会带入所选日期。已经入账的车票和住宿可以在<a href="#travel">旅行</a>里关联到站点，保留原分类和账户。</p>`,
        'Calendar and travel', `
        <p>Open <a href="#calendar">Calendar</a>. Select a month in Year to open Terrain. Taller days mean more spending after refunds. Orange columns mark income. Use Flat for multi-day trips or Tasks to focus on reminders.</p>
        <p>Select a stop on a trip map and choose Add at stop. Check the suggested visit date and keep the actual payment date for advance purchases. Find payments highlights matching place names and visit dates. Confirm to link a stop.</p>
        <p>Select a date tile and choose View day’s entries. Add expense uses the selected date. In <a href="#travel">Travel</a>, link existing expenses to stops so the same ticket or hotel stay keeps its category and account.</p>`),
      page('payment-matching', '已付款，怎样核对和撤销', `
        <p>从日历或待办进入本期核对，查看周期收支、订阅、手机套餐和保费。家庭共享套餐按整组处理，先核实充值是否就是本期缴费。</p>
        <p>默认由你确认。可以在单项设置中开启或关闭精确匹配。开启后，账户、名称、金额和日期符合规则且归属唯一的实际付款可以自动关联。金额有差异、多处争用或已退款的付款需要复核。只有到期日不会产生一笔付款。</p>
        <p>一次最多确认 50 个可选项目。撤销最近批次会保留原单。其他成员改动过时，请刷新核对。发生退款的项目要单独处理。</p>`,
        'Review and undo payment matches', `
        <p>Open a reminder or calendar item to check a recurring entry, subscription, phone bill or insurance premium. A shared phone plan has one bill. Check whether a top-up paid that bill.</p>
        <p>Start with manual review or enable exact matching for an individual item. A real payment can match automatically when the account, name, amount and date meet the rule and the match is unique. Review changes, conflicting matches or refunds individually. A due date alone is no proof of payment.</p>
        <p>Confirm up to 50 eligible matches at a time. Undoing a batch keeps the original payments. If another member changed an item, reload and review the latest details.</p>`),
        page('features-documents', '证件档案', `
        <p>在<a href="#documents">证件档案</a>新建档案，填写名称、类型和日期，再按需添加原件。用「到期关注」找出已过期、90 天内到期或进入提醒期的资料。归档会保留原件并暂停提醒。</p>
        <p>「复制履历」只包含年份、名称、奖项和机构。分享前仍请核对文字。批量导出时检查选中的档案和文件范围。下载的原件、清单和备份都要妥善保管。</p>`,
        'Documents', `
        <p>Open <a href="#documents">Documents</a>, add a record with a title, type and dates, then attach originals if needed. Check for records that have expired, expire within 90 days or are inside their reminder window. Archiving keeps originals and pauses reminders.</p>
        <p>Copying a résumé includes only the year, title, result and issuer. Review the text before sharing it. When exporting multiple documents, check the selection and keep downloaded originals, indexes and backups private.</p>`),
      page('review', '核对一个月的钱去了哪里', `
        <p>在<a href="#review">回顾</a>中选择年度，点柱状图切到某月，再点净支出查到具体流水。转账和还款不重复计入消费。</p>
        <p>周、月、年回顾中的旅行收支按实际日期统计。点「本期」查看当期付款和退款，点累计查看截至当时的全部收支。站点按到访日归集开销，账本按实际支付日统计。</p>
        <p>在<a href="#dashboard">财务总览</a>分别看收支结余和现金净变动。信用卡消费和还款可能发生在不同月份，所以两项金额可能不同。</p>`,
        'Review your spending', `
        <p>Open <a href="#review">Review</a> and select a month in the annual chart. Follow net expenses to the transactions. Transfers and repayments do not count as new purchases.</p>
        <p>Open the period amount for a trip to see the payments and refunds posted that week, month or year. The cumulative amount includes earlier entries through the cutoff. Stops group costs by visit date and the ledger keeps payment dates.</p>
        <p>Compare the surplus and change in cash in <a href="#dashboard">Overview</a>. A card purchase and its repayment can fall in different months.</p>`)
    ] },
    { label: '自托管', en: 'Self-hosting', pages: [
      page('operations-deploy', '部署与关闭注册', `
        <p>已有家庭站点的成员直接登录。公开版提供浏览器应用与服务端。桌面客户端、手机 App 和微信小程序的状态见<a href="#about?tab=roadmap">未来规划</a>。</p>
        <p>全新安装先只在本机开放端口，打开 <code>http://127.0.0.1:4173</code>。首位注册者拥有管理员权限。创建所需账号后，在 Compose 的 <code>.env</code> 设置 <code>ERP_DISABLE_REGISTRATION=1</code> 并执行 <code>docker compose up -d</code>。核对关闭注册后，再通过 HTTPS 让其他设备访问。</p>
        <p>${guide('SELF-HOSTING.md','部署、验收与升级')}</p>`,
        'Deploy and close registration', `
        <p>Already have a household site? Sign in there. This release provides the web app and server. See the <a href="#about?tab=roadmap">roadmap</a> for planned desktop, mobile and WeChat clients.</p>
        <p>Start on loopback and open <code>http://127.0.0.1:4173</code> on the host. The first account becomes administrator. Once everyone has an account, set <code>ERP_DISABLE_REGISTRATION=1</code> in the Compose <code>.env</code> and run <code>docker compose up -d</code>. Verify registration is closed before enabling HTTPS access from other devices.</p>
        <p>${guide('SELF-HOSTING.en.md','Installation, checks and upgrades')}</p>`),
      page('operations-backup-restore', '备份与恢复', `
        <p>到<a href="#settings?tab=data">数据与备份</a>导出完整备份。「仅导出账本」不含附件原件。恢复前先保存现状，核对预览中的范围与数量。</p>
        <p>升级或搬家时，停止写入，备份整个数据卷或目录、部署配置和密钥。使用 MySQL 时另存数据库。保留原卷，在空目录试恢复，核对登录、流水和附件。${guide('SELF-HOSTING.md#备份与恢复','整机备份与恢复')}</p>`,
        'Backup and restore', `
        <p>Choose Full backup in <a href="#settings?tab=data">Data &amp; backups</a> to include original attachments. Ledger only omits those files. Keep a fresh copy before restoring and check the preview.</p>
        <p>For server upgrades or moves, stop writes. Back up the entire data volume or directory, configuration and keys, plus the database if using MySQL. Keep the original volume and test a restore separately. Check sign-in, recent transactions and an attachment. ${guide('SELF-HOSTING.en.md#backup-and-restore','Server backup and restore')}</p>`),
      page('operations-troubleshooting', '连接或数据异常', `
        <p>在<a href="#settings?tab=data&amp;section=runtime">运行状态</a>核对服务地址、账号和版本。离线时保留浏览器数据，联网后核对待同步记录。</p>
        <p>升级后出现空账本，先暂停录入，核对原账号、项目名、挂载和存储类型。确认连到原数据前不要重置或导入。${guide('SELF-HOSTING.md#排障','排障步骤')}</p>`,
        'Troubleshooting', `
        <p>Check the site, account and version in <a href="#settings?tab=data&amp;section=runtime">server status</a>. If offline, keep browser data and check pending records when reconnected.</p>
        <p>If a ledger looks empty after an upgrade, pause writes and check the account, project name, mount and storage backend. Avoid resetting or importing until you have found the original data. ${guide('SELF-HOSTING.en.md#troubleshooting','Troubleshooting steps')}</p>`),
      page('ai-access', '让 AI 只读查询', `
        <p>日常记账不需要 AI。外部助手要查账，在<a href="#settings?tab=integrations&amp;section=api">API 与 MCP</a>为该应用创建有期限的只读令牌。</p>
        <p>用可信客户端的密钥管理器保存令牌，通过 Streamable HTTP 连接本站的 <code>/mcp</code>，先检查工具和业务目录。只读仍可接触敏感数据，核对模型服务商的接收范围。${guide('AI.md','连接与测试')}</p>`,
        'Read-only AI access', `
        <p>AI is optional. In <a href="#settings?tab=integrations&amp;section=api">API &amp; MCP</a>, create a separate, time-limited read-only token for a trusted client.</p>
        <p>Store it in the client’s secret manager. Use Streamable HTTP at <code>/mcp</code> and inspect available tools and permissions first. Even read access can expose personal records to a model provider. ${guide('AI.md#mcp','MCP settings')}</p>`)
    ] }
  ]
};

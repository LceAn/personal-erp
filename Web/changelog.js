// Public releases, newest first. Dates match the release tags.
export const ROADMAP = [
  { title: '桌面客户端', en: 'Desktop app',
    note: '计划推出独立的桌面客户端。目前可以用电脑浏览器记账和导入账单。',
    noteEn: 'A dedicated desktop app is planned. Today you can use a desktop browser to keep your ledger and import statements.' },
  { title: '手机 App', en: 'Mobile app',
    note: '计划推出独立的手机 App。目前可以用手机浏览器访问自己的站点，支持的浏览器还可以添加到主屏幕。',
    noteEn: 'A mobile app is planned. For now, visit your site in a mobile browser and add it to your home screen where supported.' },
  { title: '微信小程序', en: 'WeChat mini program',
    note: '计划提供微信内的使用入口。目前网页版可以导入微信支付账单。',
    noteEn: 'A mini program is planned for use inside WeChat. The web app already imports WeChat Pay statements.' },
];
export const CHANGELOG = [
  {
    version: '1.6.0', date: '2027-01-01', title: '核对已付款项，追踪每趟旅行的实际开销',
    items: [
      '周期收支、订阅、手机套餐和保费可与真实流水核对。按需开启精确匹配，遇到差额、争用或退款会留待确认。',
      '已经手记的收支可以补上账单来源。多项匹配可一起确认或撤销，原有付款和余额保留。',
      '点选旅行站点后可直接记开销。车票、机票和历史消费可以核对原单，周月年回顾按实际付款与退款日期汇总。',
      '已有独立号码时也能创建共享套餐，保存前核对所选号码的最新缴费状态。改进跨页返回、写入重试与启动恢复。',
      '联网后先检查服务是否支持待同步的关联。服务过旧或回执不完整时，本机保留记录，可按原编号重试。'
    ],
    en: { title: 'Match payments and trace the cost of a trip', items: [
      'Check recurring payments, subscriptions, phone plans and premiums against real transactions. Opt into exact matching. Differences, competing matches and refunds stay in review.',
      'Attach statement details to existing entries. Confirm or undo a group of matches without changing the original payments or balances.',
      'Record expenses at a stop and match purchases to trips or tickets. Weekly, monthly and yearly reviews follow the dates when payments and refunds actually reached the ledger.',
      'Create a shared plan from standalone lines. Check for changes on selected lines before saving. Improved return navigation, retries and startup recovery.',
      'Reconnecting checks support for queued links. An outdated service or incomplete receipt leaves the entry on your device to retry with the same ID.'
    ] }
  },
  {
    version: '1.5.0', date: '2026-12-31', title: '欢迎导览、中英文界面与证件档案',
    items: [
      '注册前可以预览日历、财务总览和助手。首次设置可以选择语言、外观、金额格式和首页。',
      '支持中英文搜索手册、英文一句话记账和英文人民币账单模板。切换语言保留原始记录、币种和账务日期。',
      '证件档案新增卡片与列表视图、到期筛选和批量导出。归档后保留原件，暂停提醒。',
      '导入账单时整组拦截同一来源的单号冲突，跨平台相似交易默认留待核对。改进静态资源缓存的跨平台兼容性。'
    ],
    en: { title: 'Welcome guide, English interface and documents', items: [
      'Preview the calendar, overview and assistant before signup. Choose a language, theme, number format and home page during setup.',
      'Search the manual in either language, enter expenses in English and use an English CSV template for CNY. Changing language preserves original records, currencies and accounting dates.',
      'Browse documents as cards or a list, filter by expiry and export a selection. Archiving keeps originals and pauses reminders.',
      'Imports hold back conflicting transaction IDs together and flag similar payments across providers. Cached assets work more reliably across platforms.'
    ] }
  },
  {
    version: '1.4.0', date: '2026-12-31', title: '从一年收支查到一笔开销',
    en: { title: 'From a year of spending to a single purchase', items: [
      'Open a month from the annual review and follow totals to transactions. Add notes, export Markdown or save a card without amounts.',
      'Enter the purpose and amount, choose an account and check the effect of correcting a transaction.',
      'Review daily trip stops, tickets and costs. Include document originals in a full backup.',
      'Light and dark themes, a medal gallery, plugins and improved date selection on phones.',
      'Expanded help for first entries, registration, recovery and read-only AI access.'
    ] },
    items: [
      '从年度回顾选择月份，点开收入或支出核对流水。可写下手记，导出 Markdown 或保存不显示金额的纪念卡。',
      '记账时先填用途和金额，再选付款账户。录错账时可核对余额变化，更正金额或付款账户。',
      '旅行可按天看行程、站点、票据和开销。证件支持保存原件，导出完整备份时可以一并带走附件。',
      '新增浅色和深色外观、勋章陈列室与扩展插件。改进手机上的筛选和月份选择。',
      '自托管手册新增首笔记录、关闭注册、备份恢复和只读 AI 接入步骤。'
    ]
  },
  {
    version: '1.3.0', date: '2026-12-20', title: '导入账单与备份',
    en: { title: 'Imports and backups', items: [
      'Preview several statements, check accounts and duplicates, collect cloud files, schedule backups and manage MySQL replicas and account security.'
    ] },
    items: ['多份账单一起预览，核对账户和重复项。支持云盘收件、定时备份、MySQL 副本及账号安全管理。']
  },
  {
    version: '1.2.0', date: '2026-12-12', title: '工作台助手',
    en: { title: 'Assistant', items: [
      'Use the available width for conversations, copy messages and stop waiting for a reply.'
    ] },
    items: ['全宽对话、复制消息和停止等待，输入区随可用空间调整。']
  },
  {
    version: '1.1.0', date: '2026-12-09', title: '手机号套餐与兴趣档案',
    en: { title: 'Mobile plans and hobbies', items: [
      'Check plan costs by billing period and currency. Record workouts and hobby expenses.'
    ] },
    items: ['按账期和币种核对套餐费用，记录运动过程与兴趣开销。']
  },
  {
    version: '1.0.0', date: '2026-12-08', title: '首个稳定版本',
    en: { title: 'First stable release', items: [
      'Manage household transactions, budgets, accounts and records in a browser. Deploy with Docker or Node.js.'
    ] },
    items: ['用浏览器管理个人账本、预算、账户和生活档案。支持 Docker 和 Node.js 部署。']
  }
];

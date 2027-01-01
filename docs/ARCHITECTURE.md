# 架构速览

```
┌────────────┐   登录/Cookie   ┌──────────────────┐
│  Web (PWA) │ ──────────────▶ │  Node 服务器      │
│  app.js    │ ◀── gzip/304 ── │  index.js        │
│  model.js  │                 │  auth.js         │
└────────────┘                 │  persistence.js  │
                               └───────┬──────────┘
                              JSON 文件 │ MySQL 双存储
                         data/state-<uid>.json · erp_state
```

- **Universal Log** 是唯一事实源：余额/负债/权益库存/统计全部由日志投影计算（`Web/model.js` 中有按状态缓存的台账投影）。
- **API 分层**：`/api/health` 是公开接口（容器健康检查、未登录首页都要用），只给 `ok/storage/version/uptime`；网络拓扑（监听地址、主机名）与会话明细放在需登录的 `/api/runtime`，供「设置 · 运行状态」读取。监听地址取自 `request.socket.localAddress/localPort` 而不是 `HOST` 环境变量——绑定 `0.0.0.0` 时前者才是用户真正关心的网卡地址。
- **生活档案**（`Web/life-model.js` + `Web/life.js`）：书籍、电影、旅行、愿景、保单、持仓、证件、健康记录、贷款、车辆、宠物、捐赠、药物全部走同一条 `applyLifeRecord` 写入通道，**一律不产生账本流水**（要记钱就去账本）；`medications` 这类带库存的档案只做「库存 ÷ 日均」推算，不做每日打卡。效期类档案（证件/药物）投影到 `attentionEvents`，日历与待办同源。
- **Web 产品框架**（`Web/workspace.js`）：统一页面元数据、二级导航与 URL 参数校验；`app.js` 负责恢复页面上下文和浏览器历史。预算草稿按账户、月份隔离，最近输入与模板也使用账户独立的浏览器存储。外观偏好与侧边栏显示项保持浏览器级别（`personal-erp.preferences.v1`，不进账本）。
- **Web 标品底座**：`tokens.css` 集中默认设计变量，`foundation.css` 定义跨页面框架；`navigation.js` 为侧栏、功能目录、搜索及指南提供同一组目标，并按用户偏好过滤被隐藏的入口（`hiddenNav` 存 item.id，因此同一视图的多个入口可以分别收起）；`workspacePage` 解释具体分区身份。`product-config.js` 是应用版本来源，`scripts/sync-web-shell.mjs` 生成并检查资源版本与离线清单。
- **设备适配边界**（`Web/platform.js`）：Web 复制、导出及安装状态集中处理，领域模型不调用平台能力。
- **信用卡年费与账期引擎**（`Web/model.js`）：`buildLedger` 为每张卡维护一条**带符号**的流水时间线（正数消费、负数还款），年费周期与账单周期都以**账单日为锚点**而非自然年——年费按发卡周年日入账、由本周期消费决定减免；账单从上一个账单日到本期账单日，并推导本期账单金额、最低还款额、到期还款日与免息期。免年费方式支持笔数/金额/积分三种口径，同一额度池的主附卡默认合并计算进度。
- **存储层**：`MultiUserJsonStore`（每用户独立 JSON + 用户/会话/快照/附件文件）与 `MultiUserMySQLStore`（erp_user/erp_session/erp_state/erp_snapshot/erp_push/erp_audit 表），共享账本用户共同读写 `state-shared`。
- **备份**：账本导出不能替代整机备份。文件、数据库和连接密钥的恢复范围见 [部署指南](SELF-HOSTING.md)。
- **安全**：scrypt 密码、HttpOnly Cookie 会话（滑动续期、设备管理）、按 IP 限流、CSP/安全头、fsync 原子写、审计日志。

## 账单预览与写入

`Web/model.js` 的 `statementConflicts` 在第一笔写入前按来源与单号比较带方向的分值。浏览器预览、旧版单账户接口和批次导入共用这一检查。整组冲突逐行返回原位置，只有成功的流水进入批次合计、余额校准与撤销范围。

`Web/statement-import.js` 先按财务日、方向与分值建立历史索引，再按归一化商户查找不同来源。跨来源相似记录只提示核对，用户可以确认入账。来源、日期、关键词和状态筛选只影响预览和清单范围，翻页不改变冲突判定。

## 关联核对与离线回执

**原始流水决定金额。** 周期计划、会员、手机套餐和保单在各自档案里维护。`billing-sources.js` 通过来源类型与档案编号区分它们。`recurring-match.js` 和 `renewal-match.js` 以实际收付、档案及期次为依据。启用精确匹配后仍需满足相应规则。差额、候选冲突、部分退款等情况交给用户核对。核对不会向银行扣款，付款日与权益到期日分别保留。

**一次写入，多处读取。** 导入预览由 `statement-reconcile.js` 查找已记过的原单。确认匹配时给现有流水补来源，保留账户余额。`receipt-queue.js` 在提交一批核对前重新验证全部快照。账本、预算、日历与回顾读取同一批原单。`trip-ledger.js` 以流水号索引行程与退款。`trip-assignment.js` 保留所选站点，按原单分配退款，回顾仍按每笔实际发生日期统计。

**同步和权限。** 客户端在已登录的 `GET /api/auth/me` 中读取能力版本。Web 同步前先检查队列的账本身份与服务能力。服务端再次校验会话、角色与可选的 `X-Ledger-Context`。遇到不完整的流水回执时，客户端保留原请求和原编号待核对。共享账本可根据 `receiptRevision` 刷新，编辑中的草稿继续留在当前设备。字段和重试规则见 [账本会话与流水核对](API.md#receipt-matching)。

用 `npm run test:web-links` 在临时账本里验证账单匹配、冲突拦截、部分退款、撤销、权限变化、断网重试和旅行站点归属。浏览器验证需要 Chromium。

## 静态文件响应

`server/asset-cache.js` 按文件路径、版本和压缩格式复用读取任务。原文和 gzip 共用 24 MiB、768 项的最近使用缓存，超限文件可直接返回。读取失败可重试，过期任务不会替换新版本。只有静态资源走这个缓存，账本 API 与会话响应单独处理。

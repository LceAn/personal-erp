# Personal ERP API 参考

外部应用请先读 [应用授权](#应用授权) 和 [AI 使用指南](AI.md)。下方的 [网页接口](#api-一览) 使用登录会话，批量覆盖、恢复与重置会改写当前账本。

<a id="plugins"></a>
## 扩展插件管理

[随附插件包](../server/plugin-kits/)包含字段映射、分类图和明细表示例。服务端通过以下接口处理包，版本和配置按账号隔离。

- `GET /api/plugins/examples` 返回随附的插件包数组 `examples`。已安装包在 `GET /api/plugins` 的 `bot.package` 和 `apps[].package` 中，`previousVersion` 表示可回退的版本。导出文件仅序列化 `package`。
- 下列写操作均使用 `POST /api/plugins`，携带最近读取的配置 `revision`。先发 `action: "inspect"` 和 `package` 对象，返回规范化的包。命中已安装 ID 时还会返回本账号对应的 `id` 和旧 `version`。此步骤不访问外部服务。
- 安装或更新时发 `action: "install"`、`package`、`reviewedVersion`（新安装传空字符串，更新传刚确认的旧版本）及返回的 `id`。新安装可以配置 `url`、`token`、`pinned`、`name`，HTTP 看板可另配 `appURL`。库存插件重新安装时缺省只读。更新时沿用个人连接、令牌、只读、启停及固定设置。插件包内禁止配置 URL 或令牌。
- `action: "rollback"` 和 `id` 恢复上一版包。`action: "uninstall"` 与 `id: "bot-list"` 卸载库存连接，`action: "remove"` 与实例 `id` 卸载其他插件。卸载不会删除外部服务数据。

使用家底册管理员会话访问 `/#settings?tab=integrations&section=plugins`。每位管理员有独立配置，普通成员和业务令牌均无权访问，处于共享账本只读状态时不能修改配置。服务端将配置保存在数据目录下的 `plugin-connections/`。新令牌按账号、插件 ID 和地址加密保存，复用模型连接的密钥。整机迁移时一并保留密钥文件 `model-connections/.key` 或外部主密钥。插件配置与库存均不属于账本导出。

| 接口 | 说明 |
| --- | --- |
| `GET /api/plugins` | 返回 `revision`、`bot`、`apps`、`defaultURL` 和 `locked`。令牌只展示是否已配置及来源。 |
| `POST /api/plugins` | 使用 JSON 传当前配置版本 `revision` 和操作 `action`。版本过期返回 409，需刷新后重试。 |
| `GET /api/plugins/dashboard/<id>` | 即时读取启用的看板，返回经过校验的 `metrics` 和 `note`。 |

- `save` 新增时传 `kind`、`name`、`url`，可选 `description`、`icon`、`pinned`，默认启用并固定。编辑时还需传 `id`，类型不变。最多 40 个外置插件。
- `test` 测试已保存的 `id`。测试草稿时传 `draft: true` 和表单字段。看板及 BOT_list 保存前都会试读，失败保留原配置。网页应用通过浏览器预览。
- `toggle` 传 `id` 和布尔值 `enabled`。`remove` 只删除该账号的外置插件配置。`reset` 仅用于 `id: "bot-list"`，恢复服务器默认地址和令牌，保留开关和只读设置。
- 看板与 BOT_list 可传 `token`。使用 HTTPS 或本机 localhost 页面录入。留空沿用相同地址的原令牌，换地址时需重新输入或明确选择 `clearToken: true`。地址不能带用户信息或查询参数，接口不能带片段。
- `kind: "web"` 在浏览器新标签页打开 HTTP 或 HTTPS 地址。家底册不代理页面，不会运行外部插件脚本。
- `kind: "dashboard"` 在打开或手动刷新时发起 GET。有令牌时附带 `Authorization: Bearer <token>`。服务应在 8 秒内返回 HTTP 200，JSON 上限 64 KiB，包含 1 至 12 项指标。每项需有 `label` 和数字或文本 `value`，`unit` 和顶层 `note` 可省略。示例响应如下。

```json
{"metrics":[{"label":"在线设备","value":8,"unit":"台"},{"label":"磁盘占用","value":68,"unit":"%"}],"note":"家庭网络"}
```

服务端只自动连接可解析到公网 IPv4 的 HTTPS 标准端口，不跟随重定向。已有 `ERP_BOTLIST_URL` 属于已授权地址。其他受信任内网接口需按源授权，例如 `ERP_PLUGIN_ORIGINS=http://metrics:8080,https://storage.local:8443`，并确保家底册容器可直接访问目标。修改环境变量后重建容器。只加入你控制并愿意提供给管理员访问的服务。网页应用通过浏览器访问，不需要此授权。

<a id="bot-list"></a>
## BOT_list 元器件库存插件

在「设置 → 连接与自动化 → 扩展插件」配置并启用后，打开「资产与设备 → 元器件库存」。首次进入和点击「刷新」都会读取当前库存。可在插件配置或「视图偏好」选择本设备默认分区。服务端会拒绝已停用插件的库存访问及只读模式下的库存写入。管理员仍可从配置页发起只读试连。

家底册服务端访问独立的 BOT_list 实例。显式设置 `ERP_BOTLIST_URL` 后默认启用。连接同一地址的管理员操作同一份库存。`save` 传 `id: "bot-list"`、`url` 和 `readOnly`，只改变家底册的连接方式，不移动库存、不改变外部服务的令牌。家底册不会将账本、Cookie 或账户资料发送给 BOT_list。

| 家底册服务端变量 | 用法 |
| --- | --- |
| `ERP_BOTLIST_URL` | 留空仅允许管理员在服务器本机用回环地址直接访问，默认连接 `http://127.0.0.1:8000`。设置为 `off` 可在服务端全面停用。手机、反向代理、NAS、Docker 需显式指定家底册服务端能访问的根地址，不带路径、口令或查询参数。 |
| `ERP_BOTLIST_TOKEN` | 对应 BOT_list 的 `BOTLIST_TOKEN` 或 `--token`。仅由家底册服务端发送为 `X-BOTList-Token`。 |

例如，两个服务在同一台主机上运行、需要用手机访问家底册时，启动家底册前显式设置 `ERP_BOTLIST_URL=http://127.0.0.1:8000`。Docker Compose 通过环境变量或未提交的 `.env` 传入配置，容器内的回环地址指向容器本身。跨主机连接建议使用受保护的 HTTPS 服务和令牌。修改环境后重启对应服务或重建容器。

- `GET /api/plugins/bot-list` 读取 BOT_list 的 `/api/data`，支持 schema v1 的库存、项目、流水、版本和回退状态。回退数据只读。
- `POST /api/plugins/bot-list` 接收 JSON 单项操作，必填库存 `revision` 和 `action`。如果读取结果含 `connection`，也要原样携带。连接变更后旧页面的写入返回 409。操作包括 `addItem`、`editItem`、`restock`、`consume`、`reverse`、`addProject`、`addPart`、`status`、`allocate` 和 `return`。例如 `{"revision":15,"action":"restock","itemId":"i_example","quantity":3}`。
- 保存前重新读取数据，以 `base_revision` 提交给 BOT_list。版本不一致返回 409，刷新后核对再操作。连接中断时也应先刷新，避免重复入库。插件不使用家底册离线写入队列。
- 待购按项目和明细顺序匹配相同型号（缺省用名称）和封装的批次。只有能完整领用时才允许扣减，退回会按原批次追加冲销。停产库存跳过分配，闲置和停产规格不提示补货。补货线采用单项设置，未设置时使用内置值，不读取原站浏览器的类别偏好。

## 应用授权

打开「设置 → 连接与自动化 → API 与 MCP」，填写应用名称、选择有效期并创建令牌。将密钥保存在接入程序中。REST 与 MCP 共用同一枚业务令牌，所属账本、成员权限、到期时间和撤销状态在服务端校验。

| 授权 | 可执行的业务操作 |
|---|---|
| 只读 | 查询目录、列表、详情、汇总与日历 |
| 读写 | 另可登记流水、保存档案、修改流水描述和执行目录内的业务动作 |
| 完整管理 | 另可归档、恢复和删除目录中支持这些操作的记录，关联账目沿用页面的核对规则 |

使用环境变量 `ERP_URL` 和 `ERP_TOKEN` 查询实际授权。

```sh
curl -H "Authorization: Bearer $ERP_TOKEN" "$ERP_URL/api/v1/catalog"
```

目录的 `domains[].resources[].actions` 包含资源支持的操作，`allowed` 是当前授权可以调用的子集。资源走 `/api/v1/records/{resource}`，分页使用 `limit` 和 `offset`，单条查询加 `/{id}`。POST 提交完整业务表单，使用固定的 `id`。月度预算按月份、回顾按周期返回实际记录 ID。流水描述通过 PATCH 更新，金额更正遵循账本规则。归档和恢复分别 POST 至记录的 `/archive` 和 `/restore`。删除使用 DELETE。复合业务走 `/api/v1/commands/{command}`，可用命令在目录的 `commands` 中。

MCP 客户端使用 Streamable HTTP 地址 `$ERP_URL/mcp`，请求头为 `Authorization: Bearer <令牌>`。连接后调用 `tools/list` 发现工具，再用 `get_business_catalog` 获取业务能力和示例。专用自然语言记账令牌继续只提供消息记账工具。账号管理、卡号保险箱和服务器配置使用各自原有的登录及验证流程。

查询单一资源的字段、可用动作和示例可用 `GET /api/v1/catalog?resource=books`。净资产目标、汇率、账单归类规则与个人装备各有一条配置记录，固定 ID 为 `current`。确认月度工资和社保时，先读取 `monthly-confirmations`，再将对应月份、种类和 `revisionKey` 提交到 `monthly-confirm`。

## API 一览

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | /api/auth/register · login · logout | 注册 / 登录 / 登出（限流） |
| GET | /api/auth/me · /api/auth/sessions | 当前会话 / 设备列表（含 `registrationOpen`） |
| PUT | /api/auth/password | 修改密码（吊销其他设备） |
| PATCH | /api/auth/profile | 修改显示名称 |
| DELETE | /api/auth/account · /api/auth/sessions/:id | 注销账户 / 踢单个会话 |
| POST | /api/auth/sessions/revoke-others | 退出其他设备 |
| GET | /api/state · /api/prompts?days= · /api/health · /api/snapshot/daily | 状态 / 提醒 / 健康 / 每日净值快照 |
| POST | /api/snapshot/backfill | 按月回填历史净值 |
| POST | /api/log · /api/account · /api/record · /api/reset | 记账 / 账户 / 档案 / 恢复示例 |
| PATCH·DELETE | /api/log/:id | 编辑描述字段 / 删除日志 |
| POST | /api/import/transactions | 微信/支付宝账单批量导入 |
| POST | /api/integrations/transactions · /api/integrations/messages | 快捷指令写入 · AI 聊天自动入账、草稿、确认与取消（Bearer 令牌） |
| GET | /api/integrations/message-settings | 当前聊天记账解析模式与模型（需要登录） |
| GET·PUT·POST | /api/integrations/ai-models · /test · /local | 当前账号的模型配置、固定测试与 Ollama 模型发现 |
| POST | /api/integrations/assistant | 网页自然语言查询、自动入账或返回待确认草稿（需要登录） |
| POST | /api/integrations/assistant/analysis | 对已有查询结果按需生成 AI 分析（需要登录） |
| GET·POST | /api/integrations/message-log · /api/integrations/message-log/:id | AI 记账审计、修改草稿并确认、取消（需要登录） |
| POST | /mcp | Streamable HTTP，按业务令牌权限发现、调用工具，也支持专用消息记账令牌 |
| GET·POST | /api/push/key · /api/push/subscribe · /api/push/unsubscribe | Web Push |
| GET·POST·DELETE | /api/attachment/:logID(/view/:file · /delete/:file) | 日志附件（PNG/JPEG ≤400KB） |
| GET·PATCH·DELETE | /api/admin/users(/:id)(/copy-ledger·reset-password) | 管理员用户管理（`?from=` 指定复制源） |
| GET | /api/admin/stats · /api/admin/audit?event=&user=&limit= | 统计 / 审计（可筛选） |
| PUT | /api/state · /api/notification-settings · /api/auth/* | 全量覆盖（导入）/ 通知设置（含 webhookURL） |

共享账本：管理员把成员标记 `sharedLedger` 后，其读写指向同一账本池（JSON 为 `state-shared.json`，MySQL 为 `state_id=shared`）。

应用接入步骤与只读验证见 [AI 使用指南](AI.md)。

## Steam 订单与账单对账

进入「游戏库 → 游戏开销 → 同步购买记录」可粘贴 [Steam 消费历史](https://store.steampowered.com/account/history/?l=schinese) 的表格，或导入保存的 HTML。分批加载时请先展开目标日期范围。用同一入口导入 [许可表格](https://store.steampowered.com/account/licenses/?l=schinese) 可区分免费领取、零售激活和礼物。

[Steam 游戏库接口](https://partner.steamgames.com/doc/webapi/IPlayerService?l=schinese) 用于获取游戏清单和时长。消费历史需要登录后另行读取。对账程序只需要表格字段，不需要 Steam 登录凭据。

### 写入与重放

对接程序使用读写授权调用 `POST /api/v1/commands/steam-history`。下面的示例包含一笔两款游戏的订单。金额采用收据折后金额。第五列可选，顺序与商品行一致，合计必须等于订单总额。

```json
{
  "id": "store-2026-01",
  "orders": [
    ["2026-01-01", "示例甲\n示例乙", "购买\n支付宝", "¥ 30.00", ["示例甲 - ¥ 18.00", "示例乙 - ¥ 12.00"]]
  ],
  "licenses": [
    ["2026-01-03", "示例丙", "免费赠送"]
  ]
}
```

响应中的 `added` 是新增订单数，`orders` 是已有记录总数，`linked` 是当前关联的原始流水数。单纯更新许可可以传空的 `orders`。已核对支付优惠时，第六列可提供实际外部扣款的整数分。未确认时省略，系统不会根据接近的价格猜测。导入时按日期、交易类型、币种、金额、支付渠道、商品和同批同额序号合并，缺少平台订单号时应一次提交当天全部同类订单。

### 统计与限制

- 仅在交易日期、渠道、商户、扣款方向和金额匹配，且双方都只有一个候选时关联。组合支付仅匹配微信或支付宝支付的部分。新流水导入后自动重新匹配。
- 合购未提供逐项金额时保留整单。外币按原币汇总，送礼单独统计。能找到同名同额原订单的全额退款扣减净开销。部分退款、缺少总计或未识别的币种需要另外核对。
- 通过 `GET /api/v1/records/game-costs` 查询已归到具体游戏的人民币开销。同一订单的多项可共享 `orderID` 和 `logID`，不要把原流水再加到开销上。
- 清除 Steam 同步记录会同时清除同步的价格和许可匹配，手动登记的开销和原始流水保持不变。

<a id="receipt-matching"></a>
## 账本会话与流水核对

本节适用于使用同一服务端的已登录账本客户端。公开集成仍按 `GET /api/v1/catalog` 返回的权限调用。核对只更新已有流水的归属和计划状态，不发起真实扣款。

- **能力协商**。已登录的 `GET /api/auth/me` 在 `serverVersion` 旁返回 `ledgerCapabilities`。产品版本用于显示，客户端按 [supportsLedger](../Web/ledger-context.js) 检查具体能力的正整数版本。当前 `ledgerContext`、`receiptRevision`、`recurringMatch`、`renewalMatch`、`phoneBilling`、`phonePlanMembers`、`policyDecision`、`receiptBatch`、`scheduleLink`、`statementMatch`、`paymentSource`、`tripReceipt`、`tripVisit` 的合约版本均为 1。`statementMatch` 包含导入关联与撤销，`tripVisit` 包含按站记账和改派。能力不代替用户权限。服务未声明所需能力时保留待处理请求，勿丢弃关联字段降级写入，或将同一笔拆成两笔。恢复连接后先核对会话和能力，再按原顺序重试。
- **账本身份**。写入建议带上 [ledgerHeaders](../Web/ledger-context.js) 生成的 `X-Ledger-Context`，值为 `encodeURIComponent(JSON.stringify([user.id, !!user.sharedLedger]))`。服务器仍检查会话和角色。会话过期返回 401，只读写入返回 403，账本身份不符返回 409。切换用户或账本后不可重放上一账本的操作。
- **核对操作**。`POST /api/record` 返回更新后的账本。快照由下面的模块根据用户看到的数据生成。请求丢失时复用原操作号和完全相同的内容，检查返回的操作记录。快照过期、权限变化或重试仍无回执时，重新拉取数据核实结果。禁止静默刷新快照并替用户确认。
- **变更通知**。`GET /api/prompts?changes=1` 的 `activity.receiptRevision` 用作刷新提示。无本地待同步或未保存编辑时再加载最新账本。变更提示本身不参与鉴权。

| 业务 | 入口和合约 | 结果与边界 |
| --- | --- | --- |
| 周期收支、订阅、话费和保费 | [核对队列](../Web/receipt-queue.js) 提供建议。用 `receiptBatchRequest(rows,id)` 构建 `recordType: "receiptBatch"`，只选 1 至 50 个可确认项 | 服务器按来源、日期、账户和原单重新校验，任一项变化即整批拒绝。`undoReceiptBatchRequest` 仅解除仍符合条件的整批关联，保留原流水 |
| 绑定手机套餐 | `phonePlan` 的 `memberIDs` 可带同序 `expectedMembers`，用 [phoneLineStamp](../Web/billing-sources.js) 生成。新套餐 `expectedPhone` 为空字符串 | 只核对选中号码的版本与缴费状态。改绑已有套餐继续核对原成员。登记套餐不生成付款 |
| 同一月费登记多次 | [scheduleRequest](../Web/schedule-links.js) 生成 `scheduleLink` | 将周期计划关联到档案，保留付款明细。存在冲突时需核对 |
| 导入碰到已记过的消费或收入 | `POST /api/import/transactions` 的 [batchPlanChoices](../Web/statement-reconcile.js) 候选可带 `existingReceipt`。`attach` 传 `logID` 和 `expected`，`separate` 传 `expected` | 附加账单来源不会再次改变余额。确认另一笔才新增。普通收支用 [sourceRequest](../Web/payment-sources.js) 生成 `paymentSource` 解除来源 |
| 票据匹配 | [ticketRequest](../Web/trip-receipts.js) 构造 `tripReceipt`，包含独立操作号和行程快照 | 核对班次、方向和票价，退款跟随原单。票价不自动记为消费 |
| 站点归属 | `POST /api/log` 的支出可带 `tripID` 和 [entryVisit](../Web/trip-assignment.js) 生成的 `tripVisit`。已有支出用 `visitRequest` 构造 `tripLogLink` 并加唯一 `tripOperation` | 前者按流水 `id` 重试，后者在行程最近 60 项 `recentEdits` 核对回执。按 `visitID` 归属，付款与退款日保持不变。只传 `tripID` 的原有记账方式继续可用 |

合成数据回归可运行 `npm run test:web-links`。浏览器部分需要本机 Chromium，可将 `CHROMIUM_PATH` 指向测试浏览器可执行文件。

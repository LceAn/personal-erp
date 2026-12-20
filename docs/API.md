# Personal ERP API 参考

## 应用授权

打开「设置 → 连接与导入 → API 与 MCP」，填写应用名称、选择有效期并创建令牌。将密钥保存在接入程序中。REST 与 MCP 共用同一枚业务令牌，所属账本、成员权限、到期时间和撤销状态在服务端校验。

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

聊天记账的消息格式、Ollama 配置及各平台建议见 [聊天记账与本地模型](docs/chat-capture.md)。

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

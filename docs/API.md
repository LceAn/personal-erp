# Personal ERP API 参考\n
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
| POST | /mcp | Streamable HTTP，查询和自然语言记账使用各自的 Bearer 令牌 |
| GET·POST | /api/push/key · /api/push/subscribe · /api/push/unsubscribe | Web Push |
| GET·POST·DELETE | /api/attachment/:logID(/view/:file · /delete/:file) | 日志附件（PNG/JPEG ≤400KB） |
| GET·PATCH·DELETE | /api/admin/users(/:id)(/copy-ledger·reset-password) | 管理员用户管理（`?from=` 指定复制源） |
| GET | /api/admin/stats · /api/admin/audit?event=&user=&limit= | 统计 / 审计（可筛选） |
| PUT | /api/state · /api/notification-settings · /api/auth/* | 全量覆盖（导入）/ 通知设置（含 webhookURL） |

共享账本：管理员把成员标记 `sharedLedger` 后，其读写指向同一账本池（JSON 为 `state-shared.json`，MySQL 为 `state_id=shared`）。

聊天记账的消息格式、Ollama 配置及各平台建议见 [聊天记账与本地模型](docs/chat-capture.md)。

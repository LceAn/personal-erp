# Personal ERP

**自托管的个人财务与生活管理面板** —— 一本账，管住收支、资产、负债、订阅与设备。

一个不依赖云服务的家庭账本：浏览器打开即用，数据存在你自己的机器上。

[![License: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)
[![Latest release](https://img.shields.io/github/v/release/LceAn/personal-erp)](https://github.com/LceAn/personal-erp/releases)
[![CI](https://github.com/LceAn/personal-erp/actions/workflows/ci.yml/badge.svg)](https://github.com/LceAn/personal-erp/actions/workflows/ci.yml)
[![Docker](https://github.com/LceAn/personal-erp/actions/workflows/docker.yml/badge.svg)](https://github.com/LceAn/personal-erp/actions/workflows/docker.yml)
![Node](https://img.shields.io/badge/node-%E2%89%A522-2f7d5b)
![Docker](https://img.shields.io/badge/docker-compose-2f7d5b)

> A self-hosted personal finance & life management app. Ledger, budgets, assets, liabilities, cards, subscriptions and home network — in one place, on your own machine.

---

## 为什么做这个

记账软件通常只管流水，资产在表格里，信用卡账单日在日历里，订阅续费靠记忆，家里的网络设备又是一套后台。
真正需要回答的问题往往跨着好几处：

- 这个月还能花多少？（收入 − 固定支出 − 预算）
- 三张信用卡哪张快到还款日？免息期还能用几天？
- 那些年付订阅下个月要扣多少钱？
- 净资产这个月是涨了还是跌了，为什么？

Personal ERP 把这些放进同一份数据里，用同一套投影计算，避免每个页面各算一遍、互相对不上。

## 功能

**收支与预算**
- 收支账本：分类、标签、账户、搜索与批量筛选；支持退款与原单关联
- 收入与薪税：月度工资、个税与五险一金测算，年度汇总
- 周期收支：固定收入 / 固定支出 / 分期，到期自动入账
- 月度与年度预算：三分法（必要 / 生活 / 储蓄），超支与结余可视化
- 收支分析：分类构成、趋势、同比环比

**资产与账户**
- 资产总览：净资产、资产构成、负债率、历史走势
- 支付方式：信用卡（账单日、还款日、额度、免息期）、储蓄卡、虚拟账户
- 账户与负债、实物资产（含位置、编号、保修）、车辆与用车成本
- 投资理财：持仓、成本、估值、多币种折算
- 贷款负债：剩余本金与还款进度
- 保险中心、社保公积金、生活权益（贵宾厅、权益次数与到期）

**生活与计划**
- 全景日历：账本流水、账单日、续费日、到期提醒汇总到一条时间线
- 订阅会员：自动续期日期推进与年化成本
- 旅行：行程、路线地图、花费统计
- 手机号：多国号码、运营商、实体卡 / 虚拟卡、ICCID、在用状态与月租
- 网络拓扑：按环境（家 / 公司 / 老家）绘制设备树，点击设备看详情
- 药物、健康、证件、宠物、捐赠、兴趣爱好、游戏库、电影、书架、愿景

**系统能力**
- 多用户与登录（scrypt + 会话 Cookie），管理控制台
- 账单导入：微信支付 / 支付宝官方 CSV，按交易单号去重，可重复导入
- 数据备份与恢复、回收站、CSV 导出
- 可选接入：AI 助手（本地 Ollama 或云端模型）、Telegram / 钉钉通知、MCP

## 截图

| 收支账本 | 网络拓扑 |
| --- | --- |
| ![收支账本](docs/screenshots/ledger.png) | ![网络拓扑](docs/screenshots/network.png) |

| 手机号 | 信用卡 |
| --- | --- |
| ![手机号](docs/screenshots/phones.png) | ![信用卡](docs/screenshots/cards.png) |

## 快速开始

### Docker（推荐）

镜像已发布在 GHCR（linux/amd64 与 linux/arm64 多架构），不用克隆代码：

```bash
docker run -d --name personal-erp \
  -p 4173:4173 \
  -v erp-data:/app/data \
  --restart unless-stopped \
  ghcr.io/lcean/personal-erp:latest
```

打开 <http://localhost:4173>，首次访问注册管理员账号即可。

或者用 compose（仓库里的 `docker-compose.yml` 已经指向这个镜像）：

```bash
git clone https://github.com/LceAn/personal-erp.git
cd personal-erp
docker compose up -d
```

数据保存在 `erp-data` 卷里。想换成宿主机目录（方便备份）：

```yaml
volumes:
  - ./data:/app/data
```

想自己构建镜像，把 compose 里的 `image:` 换成 `build: .`，再 `docker compose up -d --build`。

固定版本而不是跟 `latest`：

```bash
docker pull ghcr.io/lcean/personal-erp:1.0.0
```

### 从源码运行

需要 Node.js 22 或更高版本（用到了内置的 `node:sqlite`）。

```bash
npm install
npm start
# http://localhost:4173
```

只想看界面、不启后端：

```bash
npm run serve:web   # http://localhost:4174，自动回退到示例账本
```

### 首次使用

1. 注册管理员账号（数据全部存在本地，没有云端账号）
2. 在「资产与账户 → 账户与负债」建立现金 / 储蓄卡 / 信用卡
3. 记第一笔收支，或在「数据与备份 → 账单导入」导入微信 / 支付宝账单
4. 需要的话，在「数据与备份 → 备份与恢复」配置定时备份

## 架构

```
Web/            零依赖前端：原生 ES 模块 + CSS，无框架、无构建步骤
server/         Node 后端：HTTP 服务、认证、存储、通知与集成
  persistence.js  MultiUserJsonStore（JSON 文件，按用户分文件）
  schema.sql      可选 MySQL 后端
docs/           架构、API、自托管与账单解析规则
scripts/        回归探针、截图与布局审计工具
tests/          node --test 单元与集成测试
```

- **前端零依赖**：没有打包器，改完刷新即生效；`Web/model.js` 是领域模型的唯一实现，浏览器和 Node 测试共用。
- **后端无框架**：Node 原生 `http`，路由手写，减少依赖面。
- **存储可选**：默认 JSON 文件（每用户一个），需要时切换 MySQL。
- **测试分两层**：`node --test` 覆盖领域逻辑与接口，`scripts/probe-*.mjs` 用真实浏览器跑交互回归。

## 数据与隐私

- 所有数据保存在你自己的机器（`data/` 目录或 Docker 卷），**没有云端同步、没有遥测**。
- 密码用 scrypt 加盐哈希，会话通过 HttpOnly Cookie 维持。
- 账单导入只解析本地文件，不上传任何内容。
- 建议：对外暴露时放在反向代理后面并启用 HTTPS，详见 [docs/SELF-HOSTING.md](docs/SELF-HOSTING.md)。

## 开源范围

这个仓库**只包含 Web 应用与 Docker 部署**：

| 部分 | 状态 |
| --- | --- |
| Web 前端（`Web/`） | ✅ 开源 |
| Node 后端（`server/`） | ✅ 开源 |
| Docker 部署（`Dockerfile`、`docker-compose.yml`） | ✅ 开源 |
| iOS / macOS 原生客户端 | ❌ 暂不开源 |
| 微信小程序 | ❌ 暂不开源 |
| 桌面端 | ❌ 暂不开源 |

未开源的客户端与 Web 版共用同一份数据格式和 HTTP 接口，如果你需要客户端，可以基于本仓库的 API 自行实现（见 [docs/API.md](docs/API.md)）。

## 版本号

公开版从 **1.0.0** 起独立计版本，按语义化递增：修复 → `1.0.x`，新功能 → `1.x.0`，破坏性变更 → `2.0.0`。
内部开发迭代有自己的编号，与这里的版本号不一一对应。

## 开发

```bash
npm install

npm run test:all      # 领域模型 + 接口测试（node --test）
npm run probe         # 浏览器交互回归（需要 playwright-core 与 chromium）
npm run release:check # 发布前体检：测试 + 冒烟 + 探针
```

首次跑探针需要浏览器：

```bash
npx playwright install chromium
```

只想跑某几个探针：

```bash
PROBE_ONLY=network,statement npm run probe
```

更多约定见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 文档

- [架构说明](docs/ARCHITECTURE.md) —— 数据模型、投影与前后端边界
- [HTTP 接口](docs/API.md) —— 认证、状态读写与业务接口
- [自托管指南](docs/SELF-HOSTING.md) —— 部署、备份、升级与反向代理
- [账单解析规则](docs/statement-import-rules.md) —— 微信 / 支付宝 CSV 的字段映射与入账判定

## 贡献

欢迎提 Issue 与 Pull Request。提交前请先跑 `npm run test:all`；涉及界面的改动建议附一张截图。
详细约定见 [CONTRIBUTING.md](CONTRIBUTING.md)，安全问题请按 [SECURITY.md](SECURITY.md) 私下反馈。

## License

[GNU Affero General Public License v3.0](LICENSE) © 2026 LceAn

这是一个 **copyleft** 协议：你可以自由使用、修改和自托管，但如果把本程序（或修改版）作为网络服务提供给他人使用，必须向这些使用者提供完整的对应源代码。个人自用不受额外约束。

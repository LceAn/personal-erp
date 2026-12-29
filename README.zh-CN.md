# Personal ERP

> 自托管的个人财务与生活管理面板 —— 一本账，管住收支、资产、负债、订阅与设备。

[![License: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)
[![Latest release](https://img.shields.io/github/v/release/LceAn/personal-erp)](https://github.com/LceAn/personal-erp/releases)
[![CI](https://github.com/LceAn/personal-erp/actions/workflows/ci.yml/badge.svg)](https://github.com/LceAn/personal-erp/actions/workflows/ci.yml)
[![Docker](https://github.com/LceAn/personal-erp/actions/workflows/docker.yml/badge.svg)](https://github.com/LceAn/personal-erp/actions/workflows/docker.yml)
[![Node 22+](https://img.shields.io/badge/node-%E2%89%A522-2f7d5b)](https://nodejs.org)

[English](README.md) · 简体中文

Personal ERP 是一个自托管的家庭财务与生活记录 Web 应用。记账软件通常只管流水，资产留在表格里，信用卡还款日靠在日历上，订阅续费全凭记忆。Personal ERP 把这些放进同一份数据，用同一个模型算出净资产、预算、信用卡账期、即将到来的续费，避免每页各算一遍、互相对不上。所有东西都跑在你自己的机器上：前端是原生 ES 模块，没有构建步骤；后端是一个 Node.js 进程；用 Docker 一条命令即可启动。界面目前为简体中文。

## 截图

| 收支账本 | 网络拓扑 |
| --- | --- |
| ![收支账本](docs/screenshots/ledger.png) | ![网络拓扑](docs/screenshots/network.png) |

| 手机号 | 信用卡 |
| --- | --- |
| ![手机号](docs/screenshots/phones.png) | ![信用卡](docs/screenshots/cards.png) |

## 功能特性

- **账本与分析**：流水支持分类、标签、账户、搜索与批量筛选；退款可关联原消费；收入与薪税测算；月度与年度预算（必要 / 生活 / 储蓄三分法）；收支趋势与同比环比。
- **周期收支**：固定收入、固定支出与分期到期自动入账；订阅自动推进续期日期并计算年化成本。
- **账户与负债**：净资产、资产构成、负债率与历史走势；信用卡支持账单日、还款日、额度、免息期与年费进度；另含储蓄卡、虚拟账户、实物资产、车辆、投资理财、贷款、保险、社保公积金与生活权益。
- **生活记录**：把流水、账单日、续费日与到期提醒汇总到一条日历时间线；手机号（多国号码、运营商、实体卡 / 虚拟卡、ICCID、状态、月租）；按环境（家 / 公司 / 老家）绘制的网络拓扑；带路线地图的旅行；以及证件、健康、药物、宠物、捐赠、兴趣爱好、游戏库、影视、书架与愿景。
- **账单导入**：支持微信支付（CSV / XLSX）与支付宝（CSV）官方账单，按交易单号去重，可重复导入；通用 CSV 模板可用于其他记账工具。原始文件在浏览器里读取，只把确认后的收支和账户提交到服务端。
- **账号与安全**：多用户，密码用 scrypt 加盐哈希，会话走 HttpOnly Cookie；可选 TOTP 两步验证；按 IP 限流；会话 / 设备管理；管理控制台与审计日志。
- **备份**：内置备份与恢复，每日定时 tar 备份与 JSON 导出，回收站与 CSV 导出。
- **可选集成**：AI 助手（本地 Ollama 或云端模型）；通过聊天渠道（钉钉、企业微信、飞书、Telegram）的自然语言记账；钉钉、Webhook 与 Web Push 通知；带权限范围令牌的 MCP 端点与 REST API。

## 快速开始

### Docker（推荐）

镜像已发布在 GHCR，支持 `linux/amd64` 与 `linux/arm64`，不用克隆代码：

```bash
docker run -d --name personal-erp \
  -p 4173:4173 \
  -v erp-data:/app/data \
  --restart unless-stopped \
  ghcr.io/lcean/personal-erp:latest
```

打开 <http://localhost:4173>，首次访问注册管理员账号即可。

或者用 Compose —— 仓库里的 `docker-compose.yml` 已经指向这个镜像：

```bash
git clone https://github.com/LceAn/personal-erp.git
cd personal-erp
docker compose up -d
```

数据保存在 `erp-data` 卷里。想换成宿主机目录（方便备份），改 `docker-compose.yml`：

```yaml
volumes:
  - ./data:/app/data
```

想自己构建镜像，把 Compose 文件里的 `image:` 换成 `build: .`，再执行 `docker compose up -d --build`。要固定版本而不是跟随 `latest`：

```bash
docker pull ghcr.io/lcean/personal-erp:1.3.0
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

该脚本用 Python 的 `http.server` 托管 `Web/`，所以需要 Python 3。

### 首次使用

1. 注册管理员账号。数据全部保存在本地，没有云端账号。
2. 在「资产与账户 → 账户与负债」建立现金、储蓄卡、信用卡账户。
3. 记第一笔收支，或在「数据与备份 → 账单导入」导入微信 / 支付宝账单。
4. 需要的话，在「数据与备份 → 备份与恢复」配置定时备份。

## 配置

服务端使用的环境变量：

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `HOST` | `0.0.0.0` | 监听地址，只想本机访问改成 `127.0.0.1` |
| `PORT` | `4173` | HTTP 端口 |
| `ERP_DATA_FILE` | `data/state.json` | 数据文件；服务端按此路径所在目录存放每个用户的数据 |
| `ERP_DATA_DIR` | `ERP_DATA_FILE` 所在目录 | 辅助数据文件的目录 |
| `ERP_SESSION_TTL_DAYS` | `7`（`docker-compose.yml` 设为 `30`） | 会话有效期（天） |
| `ERP_STORAGE` | `json` | 存储后端：`json` 或 `mysql` |
| `MYSQL_HOST` / `MYSQL_PORT` | `127.0.0.1` / `3306` | `ERP_STORAGE=mysql` 时的 MySQL 地址和端口 |
| `MYSQL_USER` / `MYSQL_PASSWORD` / `MYSQL_DATABASE` | `root` / 空 / `personal_erp` | MySQL 账号、密码与库名 |
| `DATABASE_URL` | 未设置 | MySQL 连接 URL；设置后优先于上面的 `MYSQL_*` 变量 |
| `ERP_DISABLE_REGISTRATION` | `0` | 设为 `1` 关闭自助注册，账号改由管理员创建 |
| `ERP_CARD_VAULT_ORIGIN` | 未设置 | 允许访问完整卡号保险箱的 HTTPS 来源（如 `https://erp.example.com`）；本机访问 `localhost` / `127.0.0.1` 始终允许。反向代理需保留 `Host` 并传递 `X-Forwarded-Proto: https` |
| `ERP_BODY_LIMIT` | `2000000` | JSON 请求体基础上限（字节，最小 `100000`） |
| `ERP_ACCESS_LOG` | 未设置 | 设为 `1` 时每个请求向标准输出打印一行访问日志 |

使用 MySQL 需要先安装可选依赖 `mysql2`（`npm install mysql2`）。不设 `ERP_STORAGE` 时，也可以在「设置 → 数据与备份」里切换存储后端。

## 数据与隐私

- 所有数据都保存在你自己的机器上（`data/` 目录或 Docker 卷），没有云端同步，没有遥测。
- 密码用加盐 scrypt 哈希保存，会话通过 HttpOnly Cookie 维持；可开启 TOTP 两步验证。
- 账单文件在本地解析，只把确认后的结构化收支和账户发送到自己的服务器，不会上传到其他地方。
- 内置认证面向单个家庭使用，未做多租户隔离审计，请不要给不信任的第三方开账号。
- 对外暴露时请放在带 HTTPS 的反向代理后面，详见 [docs/SELF-HOSTING.md](docs/SELF-HOSTING.md)。

## 开源范围

这个仓库只包含 Web 应用与 Docker 部署：

| 部分 | 状态 |
| --- | --- |
| Web 前端（`Web/`） | 开源 |
| Node 后端（`server/`） | 开源 |
| Docker 部署（`Dockerfile`、`docker-compose.yml`） | 开源 |
| iOS / macOS 原生客户端 | 暂不开源 |
| 微信小程序 | 暂不开源 |
| 桌面端 | 暂不开源 |

未开源的客户端与 Web 版共用同一份数据格式和 HTTP 接口。如果需要原生客户端，可以基于 [docs/API.md](docs/API.md) 中的接口自行实现。

## 项目结构

```
Web/            零依赖前端：原生 ES 模块 + CSS，无框架、无构建步骤
server/         Node 后端：HTTP 服务、认证、存储、通知与集成
  persistence.js  多用户 JSON 存储（每用户一个文件）与可选 MySQL 存储
  schema.sql      MySQL 表结构
docs/           架构、API、自托管与账单解析规则
scripts/        回归探针、截图与布局审计工具
tests/          node --test 单元与集成测试
```

- **前端**：没有打包器，没有框架。`Web/model.js` 是领域模型的唯一实现，浏览器和 Node 测试共用。
- **后端**：使用 Node 原生 `http` 模块，路由手写；运行时依赖只有 `@xmldom/xmldom`，另有可选的 `mysql2`。
- **存储**：默认每个用户一个 JSON 文件；设置 `ERP_STORAGE=mysql` 可切换到 MySQL。
- **测试**：`node --test` 覆盖领域模型与 HTTP 接口；`scripts/probe-*.mjs` 用真实浏览器跑交互回归。

## 开发

```bash
npm install

npm run test:all      # 领域模型 + 接口测试（node --test）
npm run probe         # 浏览器交互回归（需要 playwright-core 与 Chromium）
npm run release:check # 发布前体检：测试 + 冒烟 + 探针
```

首次跑探针需要浏览器：

```bash
npx playwright install chromium
```

只跑某几个探针：

```bash
PROBE_ONLY=network,statement npm run probe
```

CI 在 Node 22 上运行 `npm run test:all`，并检查服务能启动且响应 `GET /api/health`。更多约定见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 文档

- [架构说明](docs/ARCHITECTURE.md) —— 数据模型、投影与前后端边界
- [HTTP 接口](docs/API.md) —— 认证、状态读写与业务接口
- [自托管指南](docs/SELF-HOSTING.md) —— 部署、备份、升级与反向代理
- [账单解析规则](docs/statement-import-rules.md) —— 微信 / 支付宝账单的字段映射与入账判定
- [贡献指南](CONTRIBUTING.md)
- [安全策略](SECURITY.md)

## 版本号

公开版从 **1.0.0** 起按语义化版本递增：修复 → `1.0.x`，新功能 → `1.x.0`，破坏性变更 → `2.0.0`。内部开发构建另有编号，与这里的版本号不一一对应。

## 贡献

欢迎提 Issue 与 Pull Request。提交前请先跑 `npm run test:all`；涉及界面的改动建议附一张截图。详细约定见 [CONTRIBUTING.md](CONTRIBUTING.md)，安全问题请按 [SECURITY.md](SECURITY.md) 私下反馈。

## 许可证

GNU Affero General Public License v3.0 —— 见 [LICENSE](LICENSE)。© 2026 LceAn

这是一个 **copyleft** 协议：你可以自由使用、修改和自托管，但如果把本程序（或修改版）作为网络服务提供给他人使用，必须向这些使用者提供完整的对应源代码。个人自用不受额外约束。

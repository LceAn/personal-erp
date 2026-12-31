# Personal ERP · 家底册

**English**　·　[简体中文](README.zh-CN.md)　　[Quick start](#quick-start)　·　[Upgrading](docs/SELF-HOSTING.md#升级与回退)　·　[AI and MCP](docs/AI.md)　·　[For developers](AGENTS.md)　·　[llms.txt](llms.txt)

**A self-hosted household ledger.** Log a lunch, see how much you spent on food this month, then click through the annual review to find that same purchase. Track card payments, subscriptions and trips alongside everyday expenses.

[![Latest release](https://img.shields.io/github/v/release/LceAn/personal-erp)](https://github.com/LceAn/personal-erp/releases/latest)
[![Tests](https://github.com/LceAn/personal-erp/actions/workflows/ci.yml/badge.svg)](https://github.com/LceAn/personal-erp/actions/workflows/ci.yml)
[![Docker](https://github.com/LceAn/personal-erp/actions/workflows/docker.yml/badge.svg)](https://github.com/LceAn/personal-erp/actions/workflows/docker.yml)
[![AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/year-dark.png">
  <img src="docs/screenshots/year.png" alt="Annual review showing monthly income and expenses, spending by category and a link to the selected month">
</picture>

*The interface is in Simplified Chinese. All screenshots use a fictional household. A new ledger starts with no transactions.*

## Quick start

Run this on the computer that will store your ledger. Docker images are available for `linux/amd64` and `linux/arm64`. You can start without a cloud account, an AI key or a separate database.

```bash
docker run -d --name personal-erp \
  -p 127.0.0.1:4173:4173 \
  -v erp-data:/app/data \
  --restart unless-stopped \
  ghcr.io/lcean/personal-erp:1.4.0
```

1. On **that computer**, open <http://127.0.0.1:4173>. Choose **创建账本** (create ledger), enter a username and password, then click **创建账户** (create account). **The first person to register becomes the administrator.**
2. Choose **稍后设置** (set up later) to try a transaction, or **导入已有账单** to import statements.
3. Once everyone has an account, [close registration](docs/SELF-HOSTING.md#首次登录与关闭注册) with `ERP_DISABLE_REGISTRATION=1`. For phone or remote access, keep the port local and set up an [HTTPS reverse proxy](docs/SELF-HOSTING.md#配置与远程访问).

Prefer Compose or Node.js? Pick **one** of the [other installation methods](#other-installation-methods). Already running an older version? [Back up before upgrading](docs/SELF-HOSTING.md#升级与回退). The command above uses a volume called `erp-data`. Compose normally adds a project prefix to the volume name.

## Record a purchase and find it again

Try this in a test ledger with a ¥28 lunch. Use a real transaction if you are keeping the ledger.

1. Open **收支与复盘 → 收支账本** (ledger) and choose **记一笔** (new entry). On a phone, tap **＋** at the bottom.
2. Choose **支出** (expense). Enter `28` for the amount and `午餐` for the purpose. Choose **餐饮** (food), then **选择付款账户 → 现金账户** (cash account). Click **保存记录** (save).
3. Refresh and search for `午餐`. You should see **−¥28.00** and the payment account. Select today in **全景日历** (calendar) to check the same transaction.

Cash starts at zero. Set opening balances under **账户与保障 → 账户明细** before using the balances for reconciliation. Search **全部功能** (all features) for a missing page, or open **关于与指南 → 使用手册** for the built-in guide.

## Where to go next

| Goal | Find it in the app | Try this |
| --- | --- | --- |
| Import WeChat Pay, Alipay or CSV data | 设置 → 连接与自动化 → 数据导入 | Preview a small date range. Check account matches, duplicates and balance changes. [Supported formats](docs/statement-import-rules.md) |
| Check spending against a budget | 收支与复盘 → 预算与分析 | Set a monthly target, then open a total to see its transactions |
| Track payments and renewals | 账户与保障 → 支付方式 or 资产与设备 → 虚拟资产 | Add a due date or renewal and check 待办与提醒 |
| See the cost of a trip | 兴趣与计划 → 旅行 | Add stops and link existing expenses to avoid counting a purchase twice |
| Review the year | 收支与复盘 → 回顾 | Select 年度回顾, pick a month and export your review as Markdown |
| Share with family | 管理控制台 | Accounts start with separate ledgers. Choose read or write access for a shared ledger |

> **Already entered today’s balances?** Choose **补录历史 → 保留余额** to add past transactions while preserving those balances. Use **追加流水** to change balances when starting from the amount held before the imported period. [Import rules](docs/statement-import-rules.md#选择操作)

<p>
  <img src="docs/screenshots/trip.png" width="69%" alt="A four-stop trip with its route, total cost and expenses for the selected stop">
  <img src="docs/screenshots/calendar-mobile.png" width="28%" alt="Mobile calendar in dark mode with daily cash flow and travel dates">
</p>

## Other installation methods

<details>
<summary>Docker Compose · prebuilt image</summary>

```bash
git clone https://github.com/LceAn/personal-erp.git
cd personal-erp
docker compose up -d
```

The default image tag is `latest`. To pin a version, put `ERP_VERSION=1.4.0` in the project's `.env` file. After creating your accounts, add `ERP_DISABLE_REGISTRATION=1` and rerun `docker compose up -d`.

</details>

<details>
<summary>From source · Node.js 22.13+ with built-in SQLite</summary>

```bash
git clone https://github.com/LceAn/personal-erp.git
cd personal-erp
npm ci
HOST=127.0.0.1 npm start
```

The last command uses a POSIX shell. Keep the process running and visit <http://127.0.0.1:4173>. Node stores files in `data/` by default. Serving `Web/` alone does not start the login or ledger APIs.

</details>

## Data and upgrades

- Keep your volume. Before upgrading or moving, stop writes and back up the **whole data directory**, configuration and keys. Back up MySQL separately if enabled. A ledger export alone omits original attachments. [Backup and restore](docs/SELF-HOSTING.md#备份与恢复)
- For manual imports the browser reads the statement file and sends confirmed structured records to your server. Maps, weather, exchange rates, cover images, cloud drives, notifications and AI features can contact external services. See **关于与指南 → 离线与外连**.
- Check [server health](http://127.0.0.1:4173/api/health) for `"ok":true`. If a ledger appears empty after an upgrade, pause writes and check the account and volume mount first. [Troubleshooting](docs/SELF-HOSTING.md#排障)

## Using AI

| Goal | Start here |
| --- | --- |
| Have an assistant install the app | [Deployment prompt](docs/AI.md#帮我部署). No ledger access is needed |
| Query your ledger from a trusted client | [Read-only MCP and REST setup](docs/AI.md#让助手只读查账). Read access can reveal sensitive information |
| Ask questions inside the app | Open **工作台助手**. Configure optional models under **设置 → 连接与自动化 → AI 模型** |
| Change the code with an agent | Read [AGENTS.md](AGENTS.md), [architecture](docs/ARCHITECTURE.md) and the [API reference](docs/API.md) |

## Project and license

This repository includes the browser app, Node.js server, Docker configuration and tests. Use the web interface on desktop or mobile. Native clients, mini programs and standalone third-party bridges are outside this distribution.

[Contribute](CONTRIBUTING.md) · [Report a bug](https://github.com/LceAn/personal-erp/issues) · [Report security issues privately](SECURITY.md)

[AGPL-3.0-only](LICENSE). If you modify the program and let users interact with it over a network, offer those users the corresponding source of your modified version under section 13. See also the [vendored libraries](Web/vendor/), [icon license](Web/objects/LICENSE.txt) and [object credits](Web/props/CREDITS.txt).

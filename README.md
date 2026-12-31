# Personal ERP · 家底册

**English**　·　[简体中文](README.zh-CN.md)　　[Quick start](#quick-start) · [First entry](#record-a-purchase-and-find-it-again) · [Upgrading](docs/SELF-HOSTING.md#升级与回退) · [AI and MCP](#using-ai) · [For developers](AGENTS.md) · [llms.txt](llms.txt)

**A self-hosted household ledger built around a calendar.** Record a purchase on your phone, check a month of spending on your desktop or follow a train ticket and a lunch from one day’s transactions to the cost of a whole trip.

[![Latest release](https://img.shields.io/github/v/release/LceAn/personal-erp)](https://github.com/LceAn/personal-erp/releases/latest) [![Tests](https://github.com/LceAn/personal-erp/actions/workflows/ci.yml/badge.svg)](https://github.com/LceAn/personal-erp/actions/workflows/ci.yml) [![Docker](https://github.com/LceAn/personal-erp/actions/workflows/docker.yml/badge.svg)](https://github.com/LceAn/personal-erp/actions/workflows/docker.yml) [![AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)

## Panoramic calendar

[Mobile](#check-a-day-on-your-phone) · [Trip map](#how-much-did-the-whole-trip-cost) · [Money flow](#where-the-money-went) · [Year in review](#a-year-in-review)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/calendar-dark.webp">
  <img src="docs/screenshots/calendar.webp" alt="3D calendar for December. Rent makes the 5th the tallest day. An orange column marks payday on the 8th. The selected 19th shows two expenses and a trip in the sidebar.">
</picture>

*The interface is in Simplified Chinese. Screenshots use a fictional household. A new ledger starts with no transactions.*

**Which day cost the most?** Each tile represents one day. The more you spent after refunds, the taller the tile. The peak on December 5 is ¥2,600 in rent. The orange columns show income, including a paycheck on the 8th.

**What’s coming due?** Switch to **平面** (flat) to see that the December 19–22 trip overlaps a credit card due date. Choose **待办** for reminders or **记录** for transactions already entered.

<details>
<summary><strong>Watch the calendar in motion</strong> · Zoom from a year into December, then switch to a flat calendar</summary>

In **全年** (year), select a month to open **地形** (terrain), then select a day for details. Flat view also works in browsers without WebGL.

<p align="center">
  <img src="docs/screenshots/calendar-tour.webp" width="640" alt="The calendar zooms from twelve months of daily spending into December, then flattens to show an orange trip spanning the 19th to the 22nd.">
</p>

</details>

### Check a day on your phone

**Where did that ¥273 go?** Tap the **19th** in **全景日历** (calendar), then **查看当天流水** (view transactions). The ledger opens with that date already selected. A ¥178 train ticket and a ¥95 lunch both came out of travel savings. Missed an expense? Tap **记支出** on the day’s detail screen to enter it with the date filled in.

<p align="center">
  <img src="docs/screenshots/calendar-mobile.png" width="31%" alt="Step 1. Select December 19 on the mobile calendar. The tile shows ¥273 spent.">
  <img src="docs/screenshots/day-mobile.webp" width="31%" alt="Step 2. The day view shows two expenses, a link to transactions and the trip.">
  <img src="docs/screenshots/ledger-mobile.webp" width="31%" alt="Step 3. The ledger is filtered to December 19. Both transactions came out of travel savings.">
</p>

### How much did the whole trip cost?

Return to the 19th and open **档案与行程 → 冬日江南** (the trip listed under that day). Follow the route from Shanghai through Hangzhou and Shaoxing to Ningbo. The first stop cost **¥273**. Four days and four stops came to **¥1,091**. Choose **关联已有支出** (link existing expenses) at a stop to count the ticket and lunch toward the trip without entering them twice.

![Four stops on a route map, with two expenses for Shanghai and five for the whole trip.](docs/screenshots/trip.png)

### Where the money went

Go to **收支与复盘 → 预算与分析 → 收支分析 → 资金流向** (money flow). Read left to right. Salary and freelance work brought in **¥13,450** in December. After **¥6,235.70** in expenses, the orange band shows the **¥7,214.30** left over. Select a branch for details.

![December income flows into housing, food, transport, household items, travel and other categories. The orange branch shows the surplus.](docs/screenshots/money-flow.webp)

**Why does the travel category show only ¥508?** That was the guesthouse. The train tickets are under transport, and lunch is under food. Use categories to see what you spent on meals this month. Open the trip to see everything you spent while away.

<details>
<summary><strong>Financial overview</strong> · Why does the monthly surplus differ from the change in cash?</summary>

A credit card purchase counts as spending when you make it. Cash leaves your account when you pay the bill. **财务总览** (financial overview) shows both figures alongside assets, debts and a 90-day net worth chart.

![Monthly surplus of ¥7,214.30 and cash increase of ¥7,172.10 above a net worth chart and a list of assets and liabilities.](docs/screenshots/overview.webp)

</details>

### A year in review

**381 transactions. Which month cost the most?** Open **收支与复盘 → 回顾 → 年度回顾** (annual review). Select February, the tallest expense bar, then **查看月度回顾** (monthly review) to find out why. Add a note and export the review as Markdown.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/year-dark.png">
  <img src="docs/screenshots/year.png" alt="Annual review with monthly income and spending, top expense categories and a link to the selected month of February.">
</picture>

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

1. Open **收支与复盘 → 收支账本** (ledger) and choose **记一笔** (new entry). On a phone, tap **账本** (ledger) in the bottom bar, then **＋**.
2. Choose **支出** (expense). Enter `28` for the amount and `午餐` for the purpose. Choose **餐饮** (food), then **选择付款账户 → 现金账户** (cash account). Click **保存记录** (save).
3. Refresh and enter `午餐` in **搜索流水** (search). You should see **−¥28.00** paid from **现金账户**.
4. Open **全景日历 → 平面** (flat calendar) and select today’s date tile to find the same lunch. On a phone, tap **日常** at the bottom first.

Cash starts at zero. Set opening balances under **账户与保障 → 账户明细** before using the balances for reconciliation. Search **全部功能** (all features) for a missing page, or open **关于与指南 → 使用手册** for the built-in guide.

<details>
<summary>Follow along on a phone · Record, search and check the calendar</summary>

<p align="center">
  <img src="docs/screenshots/first-lunch.webp" width="31%" alt="Enter ¥28 for lunch under food, select the cash account and save.">
  <img src="docs/screenshots/first-search.webp" width="31%" alt="A search for lunch returns a single ¥28 cash expense.">
  <img src="docs/screenshots/first-calendar.webp" width="31%" alt="The calendar shows that same lunch in today’s transactions.">
</p>

</details>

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

If one source reports different amounts or directions for the same order ID, all copies are held for review. Same-day matches across sources with the same merchant, direction and amount start unchecked. Download the filtered review CSV to see source row numbers and reasons across all pages.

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

An assistant can install the app using the public docs alone. Grant ledger access separately and store tokens in the client’s secret manager.

| Goal | Start here |
| --- | --- |
| Have an assistant install the app | [Deployment prompt](docs/AI.md#帮我部署). No ledger access is needed |
| Query your ledger from a trusted client | [Read-only MCP and REST setup](docs/AI.md#让助手只读查账). Read access can reveal sensitive information |
| Ask questions inside the app | Open **工作台助手**. Configure optional models under **设置 → 连接与自动化 → AI 模型** |
| Change the code with an agent | Read [AGENTS.md](AGENTS.md), [architecture](docs/ARCHITECTURE.md) and the [API reference](docs/API.md) |

Try this prompt with a read-only MCP client.

> Check for read-only access and the `month_summary` tool. If either check fails, stop and tell me. Get summaries for the last two complete calendar months in Beijing time. Show income, expenses and surplus for each month in a table. Calculate the change in surplus. Use only the summaries. Do not read individual transactions or modify the ledger.

## Project and license

This repository includes the browser app, Node.js server, Docker configuration and tests. Use the web interface on desktop or mobile. Native clients, mini programs and standalone third-party bridges are outside this distribution.

[Contribute](CONTRIBUTING.md) · [Report a bug](https://github.com/LceAn/personal-erp/issues) · [Report security issues privately](SECURITY.md)

[AGPL-3.0-only](LICENSE). If you modify the program and let users interact with it over a network, offer those users the corresponding source of your modified version under section 13. See also the [vendored libraries](Web/vendor/), [icon license](Web/objects/LICENSE.txt) and [object credits](Web/props/CREDITS.txt).

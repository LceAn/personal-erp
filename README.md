# Personal ERP · 家底册

**English**　·　[简体中文](README.zh-CN.md)　　[Quick start](#quick-start) · [Self-hosting](docs/SELF-HOSTING.en.md) · [Upgrade](docs/SELF-HOSTING.en.md#upgrade-and-roll-back) · [First entry](#record-a-purchase-and-find-it-again) · [AI and MCP](#using-ai) · [For developers](AGENTS.md) · [llms.txt](llms.txt)

**A self-hosted household ledger built around a calendar.** Record a train ticket on your phone. Later, open the calendar on your computer to see what you spent that day, how much the trip cost and where it fits in your yearly spending.

**Available now**　The web app (Jiadice) runs in English and Simplified Chinese on desktop and mobile. Supported browsers can add it to your home screen.<br>
**Coming later**　We plan to release a **desktop app, a mobile app and a WeChat mini program**. None of these clients is available yet. Follow [releases](https://github.com/LceAn/personal-erp/releases) for platforms and timing.

[![Latest release](https://img.shields.io/github/v/release/LceAn/personal-erp)](https://github.com/LceAn/personal-erp/releases/latest) [![Tests](https://github.com/LceAn/personal-erp/actions/workflows/ci.yml/badge.svg)](https://github.com/LceAn/personal-erp/actions/workflows/ci.yml) [![Docker](https://github.com/LceAn/personal-erp/actions/workflows/docker.yml/badge.svg)](https://github.com/LceAn/personal-erp/actions/workflows/docker.yml) [![AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)

## Panoramic calendar

[Mobile](#check-a-day-on-your-phone) · [Trip map](#how-much-did-the-whole-trip-cost) · [Money flow](#where-the-money-went) · [Year in review](#a-year-in-review) · [Documents](#documents)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/en/calendar-dark.webp">
  <img src="docs/screenshots/en/calendar.webp" alt="3D calendar for December. Rent makes the 5th the tallest day. An orange column marks payday on the 8th. The selected 19th shows two expenses and a trip in the sidebar.">
</picture>

*These screenshots show a fictional household in the English interface. A new ledger starts with no transactions.*

**Which day cost the most?** Each tile represents one day. The more you spent after refunds, the taller the tile. The peak on December 5 is ¥2,600 in rent. The orange columns show income, including a paycheck on the 8th.

**What’s coming due?** Switch to **Flat** to see that the December 19–22 trip overlaps a credit card due date. Choose **Tasks** for reminders or **Records** for transactions already entered.

<details>
<summary><strong>Watch the calendar in motion</strong> · Zoom from a year into December, then switch to a flat calendar</summary>

In **Year**, select a month to open **Terrain**, then select a day for details. Flat view also works in browsers without WebGL.

<p align="center">
  <img src="docs/screenshots/en/calendar-tour.webp" width="640" alt="The calendar zooms from twelve months of daily spending into December, then flattens to show an orange trip spanning the 19th to the 22nd.">
</p>

</details>

### Check a day on your phone

**Where did that ¥273 go?** Tap the **19th** in **Calendar**, then **View day’s entries**. The ledger opens with that date already selected. A ¥178 train ticket and a ¥95 lunch both came out of travel savings. Missed an expense? Tap **Add expense** on the day’s detail screen to enter it with the date filled in.

<p align="center">
  <img src="docs/screenshots/en/calendar-mobile.webp" width="31%" alt="Step 1. Select December 19 on the mobile calendar. The tile shows ¥273 spent.">
  <img src="docs/screenshots/en/day-mobile.webp" width="31%" alt="Step 2. The day view shows two expenses, a link to transactions and the trip.">
  <img src="docs/screenshots/en/ledger-mobile.webp" width="31%" alt="Step 3. The ledger is filtered to December 19. Both transactions came out of travel savings.">
</p>

### How much did the whole trip cost?

Return to the 19th and open **Records and trips → Winter in Jiangnan**. Follow the route from Shanghai through Hangzhou and Shaoxing to Ningbo. The first stop cost **¥273**. Four days and four stops came to **¥1,091**. Choose **Link existing expense** at a stop to count the ticket and lunch toward the trip without entering them twice.

![Four stops on a route map, with two expenses for Shanghai and five for the whole trip.](docs/screenshots/en/trip.webp)

### Where the money went

Go to **Finances → Budget & insights → Insights → Cash flow**. Read left to right. Salary and freelance work brought in **¥13,450** in December. After **¥6,235.70** in expenses, the orange band shows the **¥7,214.30** left over. Select a branch for details.

![December income flows into housing, food, transport, household items, travel and other categories. The orange branch shows the surplus.](docs/screenshots/en/money-flow.webp)

**Why does the travel category show only ¥508?** That was the guesthouse. The train tickets are under transport, and lunch is under food. Use categories to see what you spent on meals this month. Open the trip to see everything you spent while away.

<details>
<summary><strong>Financial overview</strong> · Why does the monthly surplus differ from the change in cash?</summary>

A credit card purchase counts as spending when you make it. Cash leaves your account when you pay the bill. **Overview** shows both figures alongside assets, debts and a 90-day net worth chart.

![Monthly surplus of ¥7,214.30 and cash increase of ¥7,172.10 above a net worth chart and a list of assets and liabilities.](docs/screenshots/en/overview.webp)

</details>

### A year in review

**381 transactions. Which month cost the most?** Open **Finances → Review → Year in review**. Select February, the tallest expense bar, then **View monthly review** to find out why. Add a note and export the review as Markdown.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/en/year-dark.webp">
  <img src="docs/screenshots/en/year.webp" alt="Annual review with monthly income and spending, top expense categories and a link to the selected month of February.">
</picture>

### Documents

**What expires next month?** In **Family → Documents → Expiry**, you can find the library card due in 18 days. A title and dates are enough to get started. Attach the original later. Select a record on the left to preview the file and check the expiry and reminder dates on the right.

![The list shows two records to check for expiry, including a library card. The selected language course has a preview and a reminder date.](docs/screenshots/en/documents.webp)

Switch to cards to browse by thumbnail. **Archive** keeps the files and pauses reminders. **Copy résumé** copies just the year, title, result and issuer. Use **Batch export** for original files and check the selection before sharing.

## Quick start

**Someone already runs Personal ERP for your household?** Ask for the site address and sign in. If you are the one running it, choose one path.

| Your situation | Start here |
| --- | --- |
| You have Docker on this computer | Run the command below |
| You want a long-running service or a NAS install | [Docker Compose](docs/SELF-HOSTING.en.md#docker-compose) · [First signup over SSH](docs/SELF-HOSTING.en.md#first-signup-on-a-remote-server) |
| You want to run the source | [Node.js 22.13+](docs/SELF-HOSTING.en.md#nodejs-source) |
| You already have an installation | [Find your data](docs/SELF-HOSTING.en.md#find-your-existing-data) → [Back up](docs/SELF-HOSTING.en.md#backup-and-restore) → [Upgrade](docs/SELF-HOSTING.en.md#upgrade-and-roll-back) |

Use this command for a **new installation**. It stores data on the `erp-data` volume and supports `linux/amd64` and `linux/arm64`. You can start without a cloud account, an AI key or a separate database.

```bash
docker run -d --name personal-erp \
  -p 127.0.0.1:4173:4173 \
  -v erp-data:/app/data \
  --restart unless-stopped \
  ghcr.io/lcean/personal-erp:1.5.0
```

1. Open <http://127.0.0.1:4173> **on the Docker host**. Choose **Take a tour** to preview Calendar, Overview and Assistant. Demo values stay out of your ledger.
2. Choose **Create a ledger**, enter a username and password, then select **Create account**. **The first person to register becomes the administrator.** Complete this part yourself.
3. Choose a language, theme and number format. Try **Calendar** as your home screen and **Add entry** as your first action, or select **Skip for now**. Switching languages preserves your original records, currencies and amounts.
4. After creating the accounts you need, [close registration and verify the installation](docs/SELF-HOSTING.en.md#first-sign-in-and-closing-registration). On a phone, `127.0.0.1` points to the phone itself. Configure [HTTPS](docs/SELF-HOSTING.en.md#configuration-and-remote-access) and open your site address instead.

<p align="center">
  <img src="docs/screenshots/en/welcome.webp" width="31%" alt="Use the language menu, take a tour or create a ledger.">
  <img src="docs/screenshots/en/home.webp" width="31%" alt="Choose Calendar, Overview or Assistant for the home screen.">
  <img src="docs/screenshots/en/ready.webp" width="31%" alt="Explore, set up an account, import statements or start a new entry.">
</p>

*From left to right, the welcome screen, the home screen choice and the first action. You can reopen setup in Settings → About Jiadice.*

## Record a purchase and find it again

Try a **¥28 lunch** in a test ledger. Use an actual purchase if you plan to keep the ledger.

1. Open **Finances → Ledger → Add entry**. On a phone, tap **Ledger** in the bottom bar and then **＋**.
2. Choose **Expenses**. Enter `28` for **Amount**, `Lunch` for **Description** and **Dining** for the category. Select **Choose payment account → Cash account**, then **Save entry**.
3. Refresh the page and search the ledger for `Lunch`. Check for **−¥28.00** paid from **Cash account**.
4. Open **Calendar → Flat** and select today’s tile. You should find the same lunch. On a phone, tap **Today** first.

Cash starts at zero. Set opening balances under **Accounts → Account details** before reconciling. Search **All features** for a missing page or open **About & help → Manual**.

<details>
<summary>Follow along on a phone · Record, search and check the calendar</summary>

<p align="center">
  <img src="docs/screenshots/en/first-lunch.webp" width="31%" alt="Enter ¥28 for lunch under food, select the cash account and save.">
  <img src="docs/screenshots/en/first-search.webp" width="31%" alt="A search for lunch returns a single ¥28 cash expense.">
  <img src="docs/screenshots/en/first-calendar.webp" width="31%" alt="The calendar shows that same lunch in today’s transactions.">
</p>

</details>

## Where to go next

| Goal | Find it in the app | Try this |
| --- | --- | --- |
| Import WeChat Pay, Alipay or CSV data | Settings → Connections & automation → Import data | Preview a small date range. Check account matches, duplicates and balance changes. [English CSV example](docs/statement-import-rules.md#英文表格) |
| Check spending against a budget | Finances → Budget & insights | Set a monthly target, then open a total to see its transactions |
| Track payments and renewals | Accounts → Payment methods or Assets & gear → Digital assets | Add a due date or renewal and check Reminders |
| See the cost of a trip | Lifestyle → Travel | Add stops and link existing expenses to avoid counting a purchase twice |
| Review the year | Finances → Review | Select Year in review, pick a month and export the review as Markdown |
| Find an original file | Family → Documents | Select Expiry to check renewal and reminder dates |
| Share with family | Admin console | Accounts start with separate ledgers. Grant read or write access to a shared ledger |

> **Already entered today’s balances?** Choose **Backfill · Keep balances** when importing past transactions. Use **Append · Update balances** if you entered balances from before the imported period. Both statement templates use CNY. Keep the English `Amount (CNY)` header.

If one source reports different amounts or directions for the same order ID, all copies are held for review. Same-day matches across sources with the same merchant, direction and amount start unchecked. Download the filtered review CSV to see source row numbers and reasons across all pages.

## Data and upgrades

- For a ledger with its attachments, choose **Settings → Data & backups → Backup & restore → Full backup**. A ledger-only export omits original files. Keep the data volume. Back up the **whole directory**, configuration and keys before upgrading or moving the server. Include MySQL separately if enabled. [Backup and restore](docs/SELF-HOSTING.en.md#backup-and-restore)
- For manual imports the browser reads the file and sends confirmed structured records to your server. Maps, weather, exchange rates, cover images, cloud drives, notifications and AI features may contact external services. See **About & help → Offline & connections**.
- Check [server health](http://127.0.0.1:4173/api/health) for `"ok":true`. If a ledger looks empty after an upgrade, pause writes and check the account and volume mount. [Troubleshooting](docs/SELF-HOSTING.en.md#troubleshooting)

## Using AI

An assistant can install the app using the public docs alone. Grant ledger access separately and store tokens in the client’s secret manager.

| Goal | Start here |
| --- | --- |
| Have an assistant install the app | [Deployment prompt](docs/AI.md#install-with-an-assistant). No ledger access is needed |
| Query your ledger from a trusted client | [Read-only MCP and REST setup](docs/AI.md#read-only-access). Read access can reveal sensitive information |
| Ask questions inside the app | Open **Assistant**. Configure optional models under **Settings → Connections & automation → AI models** |
| Change the code with an agent | Read [AGENTS.md](AGENTS.md), [architecture](docs/ARCHITECTURE.md) and the [API reference](docs/API.md) |

Try this prompt with a read-only MCP client.

> Check for read-only access and the `month_summary` tool. If either check fails, stop and tell me. Get summaries for the last two complete calendar months in Beijing time. Show income, expenses and surplus for each month in a table. Calculate the change in surplus. Use only the summaries. Do not read individual transactions or modify the ledger.

## Project and license

This repository includes the browser app, Node.js server, Docker configuration, documentation and tests. See **About Jiadice** in the app for plans for the desktop app, mobile app and WeChat mini program. Check [release announcements](https://github.com/LceAn/personal-erp/releases) for supported platforms and downloads as they become available.

[Contribute](CONTRIBUTING.md) · [Report a bug](https://github.com/LceAn/personal-erp/issues) · [Report security issues privately](SECURITY.md)

[AGPL-3.0-only](LICENSE). If you modify the program and let users interact with it over a network, offer those users the corresponding source of your modified version under section 13. See also the [vendored libraries](Web/vendor/), [icon license](Web/objects/LICENSE.txt) and [object credits](Web/props/CREDITS.txt).

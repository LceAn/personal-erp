# Personal ERP · 家底册

[简体中文](README.zh-CN.md) · [Quick start](#quick-start) · [Upgrade](docs/SELF-HOSTING.en.md#upgrade-and-roll-back) · [AI setup](docs/AI.md#install-with-an-assistant)

I built 家底册 (Jiadice) to keep our household accounts on a server we control. I wanted to see where the money went between paydays, so I made a calendar. The more you spend, the taller the day.

<p align="center">
  <img src="docs/screenshots/en/calendar-tour.webp" width="520" alt="The calendar zooms from a year of daily spending into December. The raised tiles flatten into a month view showing a trip from the 19th to the 22nd.">
</p>

In this sample ledger, the tallest day in December is the 5th. That's ¥2,600 in rent. The orange spike on the 8th is payday. Switch to **Flat** and the credit card bill falls right in the middle of the family trip.

I've kept adding things I wanted to remember, from [when the cloud storage bill hits](#two-dates-for-one-subscription) to [what a whole trip cost](#how-much-did-the-whole-trip-cost). You can even look up the rating you gave a movie years ago.

## Quick start

For a **fresh install** on a computer with Docker, run this command. The image supports `linux/amd64` and `linux/arm64`. It stores your data in the `erp-data` volume and uses JSON by default. You can run it without a separate database or an AI key.

```bash
docker run -d --name personal-erp \
  -p 127.0.0.1:4173:4173 \
  -v erp-data:/app/data \
  --restart unless-stopped \
  ghcr.io/lcean/personal-erp:1.6.0
```

Open <http://127.0.0.1:4173> **on the computer running Docker**. Select **Take a tour** to try Calendar, Overview and Assistant before you sign up. Your own ledger starts empty.

**The first person to register becomes the administrator.** Choose **Create a ledger** and sign up first. Your family can use the same address. Ledgers are separate by default. The admin console lets you grant read or write access to a shared ledger. [Close registration](docs/SELF-HOSTING.en.md#first-sign-in-and-closing-registration) once everyone has an account.

<p align="center">
  <img src="docs/screenshots/en/welcome.webp" width="31%" alt="Use the language menu, take a tour or create a ledger.">
  <img src="docs/screenshots/en/home.webp" width="31%" alt="Choose Calendar, Overview or Assistant for the home screen.">
  <img src="docs/screenshots/en/ready.webp" width="31%" alt="Explore, set up an account, import statements or start a new entry.">
</p>

Want to see the calendar every time you sign in? Pick **Calendar** in step two. Try [recording a purchase](#record-a-purchase-and-find-it-again), [importing statements](#bringing-in-older-statements) or [typing a one-line entry](#using-ai).

- **NAS or VPS** · Use [Docker Compose](docs/SELF-HOSTING.en.md#docker-compose) and [sign up over SSH](docs/SELF-HOSTING.en.md#first-signup-on-a-remote-server). On a phone, `127.0.0.1` points back to the phone. [Set up HTTPS](docs/SELF-HOSTING.en.md#configuration-and-remote-access) and use your server's address.
- **From source** · Follow the [Node.js 22.13+ instructions](docs/SELF-HOSTING.en.md#nodejs-source).
- **Already running a copy?** [Find your volume](docs/SELF-HOSTING.en.md#find-your-existing-data), [back it up](docs/SELF-HOSTING.en.md#backup-and-restore) and [upgrade in place](docs/SELF-HOSTING.en.md#upgrade-and-roll-back).

The web app works in desktop and mobile browsers in English and Simplified Chinese. A **desktop app, a mobile app and a WeChat mini program** are planned. I'll post updates on the [releases page](https://github.com/LceAn/personal-erp/releases).

## Two dates for one subscription

The family cloud plan below expires on January 5. It renews on January 3. Wait until the 5th to cancel and you've already paid for another year.

That's why **Assets & gear → Digital assets → Memberships** keeps the next charge and the expiry date separate. Add in the VPS for the blog and the domain name, and those three annual bills work out to ¥480 a year, or ¥40 a month.

When the ¥168 charge shows up in the ledger, open the renewal reminder and check the payment. If you opt into exact matching and the payment is unambiguous, the reminder updates automatically. A price change stays in the review queue. You can also check shared phone plans and insurance premiums there.

![Three annual subscriptions. Cloud storage costs ¥168, the blog VPS ¥240 and the domain ¥72. The next charge and the expiry appear as separate items.](docs/screenshots/en/subscriptions.webp)

## Panoramic calendar

Sometimes all I remember about a purchase is that it was the day we left town. Select the 19th and there's the train ticket, lunch and the trip, all in the sidebar. If you missed an expense, **Add expense** fills in the date for you.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/en/calendar-dark.webp">
  <img src="docs/screenshots/en/calendar.webp" alt="December 19 selected in the calendar. The sidebar shows a ¥178 ticket, a ¥95 lunch and the Winter in Jiangnan trip.">
</picture>

### Check a day on your phone

Tap **Today → Calendar**, select the **19th** and tap **View day’s entries**. The ledger opens with just those two purchases. You can stay in **Flat** view if you prefer a regular calendar. Browsers without WebGL use it automatically.

<p align="center">
  <img src="docs/screenshots/en/calendar-mobile.webp" width="31%" alt="Select December 19 on the mobile calendar.">
  <img src="docs/screenshots/en/day-mobile.webp" width="31%" alt="Day view with both purchases and the trip.">
  <img src="docs/screenshots/en/ledger-mobile.webp" width="31%" alt="The ledger shows only the two purchases paid from travel savings that day.">
</p>

### How much did the whole trip cost?

The family went from Shanghai to Hangzhou, Shaoxing and Ningbo. Lunch went under Dining and the train ticket under Transport. Under **Lifestyle → Travel**, open **Winter in Jiangnan**, select Shanghai and choose **Link payment** for each purchase. The Shanghai stop comes to ¥273. All four days come to ¥1,091.

For a new purchase, select the stop and choose **Add at stop**. If you bought the ticket last month, keep that payment date. **Review** shows the payment in that month and any later refund on the date it arrived. Open either amount to find the original purchase.

![The four stops on the map, with two purchases linked to Shanghai and the full cost of the trip on the right.](docs/screenshots/en/trip.webp)

## Where the money went

Look at **Insights → Cash flow** and you'll see just ¥508 under Travel. That's the guesthouse. The ¥95 lunch still counts toward the month's food bill. You can find it in both the trip and the dining total, and it only came out of the account once.

![December income splits into rent, meals, transport and other expenses. The orange branch shows what's left over.](docs/screenshots/en/money-flow.webp)

There's a small gap between the December surplus and the increase in cash in [Overview](docs/screenshots/en/overview.webp). The timing of a credit card payment can make those numbers differ. Lunch counts as spending today. Cash leaves your bank account when you pay the bill.

### A year in review

There are 381 entries here. February stands out right away. Under **Review → Year in review**, select February and choose **View monthly review** to see what happened. You can write a note and export the review as Markdown.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/en/year-dark.webp">
  <img src="docs/screenshots/en/year.webp" alt="Annual income and spending by month. February has the highest net spending.">
</picture>

## Documents

A name and an expiry date are enough to start. Attach a scan whenever you have it handy. **Family → Documents → Expiry** shows that the library card below has 18 days left. Archiving a document keeps its files and stops its reminders.

![The document list shows two upcoming expiries. The selected course record has a file preview and a reminder date.](docs/screenshots/en/documents.webp)

## Record a purchase and find it again

Try a ¥28 lunch in a test ledger. For a ledger you intend to keep, use a real purchase. Cash starts at zero, so set the opening balance under **Accounts → Account details** before the first entry.

1. Choose **Finances → Ledger → Add entry**. On a phone, tap **Ledger** in the bottom bar, then **＋**.
2. Choose **Expenses**, enter `28` for the amount and `Lunch` for the description. Pick **Dining**, then **Choose payment account → Cash account**. Select **Save entry**.
3. Refresh and search for `Lunch`. Look for `−¥28.00` in the cash account. Open **Calendar → Flat** and tap today's date to find the same lunch.

<p align="center">
  <img src="docs/screenshots/en/first-lunch.webp" width="31%" alt="Record a ¥28 lunch paid in cash.">
  <img src="docs/screenshots/en/first-search.webp" width="31%" alt="Search for lunch and find the ¥28 expense.">
  <img src="docs/screenshots/en/first-calendar.webp" width="31%" alt="See the same lunch in today's calendar.">
</p>

If you've already recorded a purchase, use **Balance adjustment** and enter the amount you actually have left. The adjustment won't count as income or spending.

### Bringing in older statements

In **Settings → Connections & automation → Import data**, start with a few days of WeChat Pay or Alipay transactions. If you already entered lunch, match the statement row to that purchase. The ledger keeps your entry, adds the statement source and leaves your balance unchanged. Only choose a separate entry if you paid twice. Matching transactions across providers start unchecked so you can decide how many payments actually took place.

If you entered **today's balances**, choose **Backfill · Keep balances** for last month's transactions. Use **Append · Update balances** if your starting balances predate those purchases. The [English CSV example](docs/statement-import-rules.md#英文表格) uses CNY. Changing the interface language won't convert the amounts.

## Where to go next

Search **All features** for any of these names.

| Search for | What you'll find |
| --- | --- |
| Monthly budget | What's left to spend and the purchases behind each total |
| Income & tax | Take-home pay, income tax, social insurance and housing fund contributions in China |
| Digital assets | Subscriptions, phone plans, software licenses and a breakdown of AI spending |
| Movies & TV | Titles you've watched, your ratings and notes |
| Game library | [Steam purchases and the payments behind them](docs/API.md#steam-订单与账单对账) |
| Documents | Upcoming expiries and original files |

## Using AI

You can type a short entry like `Lunch 28` into **Assistant**. When it needs clarification, it leaves a draft for review. To connect a model, open **Settings → Connections & automation → AI models**. Logging purchases from DingTalk or Feishu requires a bot and a separate message bridge. You can choose to confirm each entry or allow automatic posting.

For installation, give your assistant [these instructions](docs/AI.md#install-with-an-assistant). It doesn't need your password or access to your ledger. For questions about your finances, [set up read-only access](docs/AI.md#read-only-access) separately. Read access can still reveal private details. Store the token in a trusted client's secret manager.

Here's a question a connected MCP client can answer with just two monthly summaries.

> In which of the last two complete calendar months did I save more? Use Beijing time. Show each month's income, expenses and surplus, then the difference in surplus. Check for read-only access and the `month_summary` tool first. If either is missing, stop and tell me. Use only the summaries. Don't read individual entries or change the ledger.

## Data and upgrades

The Docker command above keeps your ledger and attachments on your machine in `erp-data`. For manual statement imports, the browser reads the original file and sends confirmed records to your server. Maps, weather, exchange rates, covers, cloud drives, notifications and cloud models may contact other services. See **About & help → Offline & connections**.

- **Export your ledger** · Choose **Settings → Data & backups → Backup & restore → Full backup** to include original files. A ledger-only export leaves those out.
- **Move or upgrade the server** · [Back up the data directory and configuration](docs/SELF-HOSTING.en.md#backup-and-restore). Include a separate MySQL backup if enabled. If the ledger looks empty after an upgrade, check the account and volume mount before adding entries.
- **Can't reach the app?** Check [server health](http://127.0.0.1:4173/api/health) on the host for `"ok":true`. See [troubleshooting](docs/SELF-HOSTING.en.md#troubleshooting).

## Project and license

If a step doesn't make sense or a total looks off, please [open an issue](https://github.com/LceAn/personal-erp/issues). A small example with made-up numbers helps me reproduce the problem. Keep real statements private. [Pull requests](CONTRIBUTING.md) are welcome. Please [report security issues privately](SECURITY.md).

[Developer notes](AGENTS.md) · [llms.txt](llms.txt) · [Architecture](docs/ARCHITECTURE.md) · [API](docs/API.md) · [Self-hosting](docs/SELF-HOSTING.en.md) · [Releases](https://github.com/LceAn/personal-erp/releases)

Community link · [LINUX DO](https://linux.do/)

[AGPL-3.0-only](LICENSE). If you modify the program and let users interact with it over a network, offer those users the corresponding source of your modified version under section 13. See also the [vendored libraries](Web/vendor/), [icon license](Web/objects/LICENSE.txt) and [object credits](Web/props/CREDITS.txt).

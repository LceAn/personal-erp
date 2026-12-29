# Personal ERP

> A self-hosted personal finance and life management panel: one ledger for income and expenses, assets, liabilities, cards, subscriptions and home network.

[![License: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)
[![Latest release](https://img.shields.io/github/v/release/LceAn/personal-erp)](https://github.com/LceAn/personal-erp/releases)
[![CI](https://github.com/LceAn/personal-erp/actions/workflows/ci.yml/badge.svg)](https://github.com/LceAn/personal-erp/actions/workflows/ci.yml)
[![Docker](https://github.com/LceAn/personal-erp/actions/workflows/docker.yml/badge.svg)](https://github.com/LceAn/personal-erp/actions/workflows/docker.yml)
[![Node 22+](https://img.shields.io/badge/node-%E2%89%A522-2f7d5b)](https://nodejs.org)

English · [简体中文](README.zh-CN.md)

Personal ERP is a self-hosted web app for a household's money and records. Bookkeeping tools usually stop at the transaction log, leaving assets in a spreadsheet, card due dates in a calendar and subscription renewals in memory. Personal ERP keeps all of it in one data set and derives every figure — net worth, budgets, card billing cycles, upcoming renewals — from the same model, so different pages do not disagree. Everything runs on your own machine: the web UI is native ES modules with no build step, the backend is a single Node.js process, and Docker brings it up with one command. The interface is currently in Simplified Chinese.

## Screenshots

| Ledger | Network topology |
| --- | --- |
| ![Ledger](docs/screenshots/ledger.png) | ![Network topology](docs/screenshots/network.png) |

| Phone numbers | Credit cards |
| --- | --- |
| ![Phone numbers](docs/screenshots/phones.png) | ![Credit cards](docs/screenshots/cards.png) |

## Features

- **Ledger and analysis**: categorized transactions with tags, accounts, search and bulk filters; refunds linked to the original expense; income and payroll-tax estimates; monthly and annual budgets (needs / wants / savings split); trends and period-over-period comparisons.
- **Recurring money**: fixed income, fixed expenses and installments, posted automatically on their due date; subscriptions with renewal dates advanced automatically and annualized cost.
- **Accounts and debt**: net worth, asset allocation, debt ratio and history; credit cards with statement date, due date, credit limit, interest-free period and annual-fee progress; debit cards, virtual accounts, physical assets, vehicles, investments, loans, insurance, social security / housing fund and lifestyle benefits.
- **Life records**: a single calendar for transactions, statement dates, renewals and expiry reminders; phone numbers (multiple countries, carriers, physical / virtual SIM, ICCID, status, monthly rent); network topology per environment (home / office / hometown); travel with route maps; documents, health, medications, pets, donations, hobbies, games library, movies, books and visions.
- **Statement import**: official WeChat Pay and Alipay statements (CSV; WeChat Pay also XLSX), deduplicated by transaction number and safe to re-import; a generic CSV template covers other tools. Files are read in the browser; only the confirmed entries and accounts are sent to the server.
- **Accounts and security**: multiple users with scrypt-hashed passwords and HttpOnly session cookies, optional TOTP two-step verification, per-IP rate limiting, session / device management, an admin console and an audit log.
- **Backups**: built-in backup and restore, scheduled daily tar backup and JSON export, a recycle bin and CSV export.
- **Optional integrations**: AI assistant with a local Ollama model or a cloud model; natural-language chat bookkeeping through messaging channels (DingTalk, WeCom, Feishu, Telegram); DingTalk, webhook and Web Push notifications; an MCP endpoint and a REST API with scoped tokens.

## Quick Start

### Docker (recommended)

Images are published on GHCR for `linux/amd64` and `linux/arm64`; no clone is required.

```bash
docker run -d --name personal-erp \
  -p 4173:4173 \
  -v erp-data:/app/data \
  --restart unless-stopped \
  ghcr.io/lcean/personal-erp:latest
```

Open <http://localhost:4173> and register the administrator account on first visit.

Or use Compose — the `docker-compose.yml` in this repository already points at the published image:

```bash
git clone https://github.com/LceAn/personal-erp.git
cd personal-erp
docker compose up -d
```

Data is stored in the `erp-data` volume. To keep it in a host directory instead (easier to back up), change the volume in `docker-compose.yml`:

```yaml
volumes:
  - ./data:/app/data
```

To build the image yourself, replace `image:` with `build: .` in the Compose file and run `docker compose up -d --build`. To pin a release instead of following `latest`:

```bash
docker pull ghcr.io/lcean/personal-erp:1.3.0
```

### From source

Requires Node.js 22 or newer (the built-in `node:sqlite` module is used).

```bash
npm install
npm start
# http://localhost:4173
```

To preview only the UI without the backend:

```bash
npm run serve:web   # http://localhost:4174, falls back to the sample ledger
```

This script serves `Web/` with Python's `http.server`, so Python 3 is required.

### First steps

1. Register the administrator account. All data stays local; there is no cloud account.
2. Create cash, debit card and credit card accounts under 「资产与账户 → 账户与负债」 (Assets & Accounts → Accounts & Liabilities).
3. Record your first transaction, or import a WeChat Pay / Alipay statement under 「数据与备份 → 账单导入」 (Data & Backup → Statement import).
4. Optionally configure scheduled backups under 「数据与备份 → 备份与恢复」 (Data & Backup → Backup & restore).

## Configuration

Environment variables used by the server:

| Variable | Default | Description |
| --- | --- | --- |
| `HOST` | `0.0.0.0` | Listen address. Set `127.0.0.1` to allow local access only. |
| `PORT` | `4173` | HTTP port. |
| `ERP_DATA_FILE` | `data/state.json` | Data file. The server stores each user's data in the directory of this path. |
| `ERP_DATA_DIR` | directory of `ERP_DATA_FILE` | Directory for auxiliary data files. |
| `ERP_SESSION_TTL_DAYS` | `7` (`docker-compose.yml` sets `30`) | Session lifetime in days. |
| `ERP_STORAGE` | `json` | Storage backend: `json` or `mysql`. |
| `MYSQL_HOST` / `MYSQL_PORT` | `127.0.0.1` / `3306` | MySQL host and port when `ERP_STORAGE=mysql`. |
| `MYSQL_USER` / `MYSQL_PASSWORD` / `MYSQL_DATABASE` | `root` / empty / `personal_erp` | MySQL credentials and database name. |
| `DATABASE_URL` | unset | MySQL connection URL, used instead of the individual `MYSQL_*` variables when set. |
| `ERP_DISABLE_REGISTRATION` | `0` | Set to `1` to close self-registration; accounts are then created by the administrator. |
| `ERP_CARD_VAULT_ORIGIN` | unset | HTTPS origin (for example `https://erp.example.com`) allowed to access the full card-number vault. Local requests to `localhost` / `127.0.0.1` are always allowed. A reverse proxy must preserve `Host` and pass `X-Forwarded-Proto: https`. |
| `ERP_BODY_LIMIT` | `2000000` | Base JSON request body limit in bytes (minimum `100000`). |
| `ERP_ACCESS_LOG` | unset | Set to `1` to print one line per request to stdout. |

For MySQL, the optional `mysql2` dependency must be installed (`npm install mysql2`). Without `ERP_STORAGE`, the storage backend can also be chosen under 「设置 → 数据与备份」 (Settings → Data & Backup).

## Data and privacy

- All data lives on your own machine (`data/` or a Docker volume). There is no cloud sync and no telemetry.
- Passwords are salted scrypt hashes; sessions use HttpOnly cookies. TOTP two-step verification is optional.
- Statement files are parsed locally; only confirmed structured entries and accounts are sent to your own server. Nothing is uploaded anywhere else.
- Authentication is designed for a single household; multi-tenant isolation has not been audited, so do not give accounts to untrusted third parties.
- When exposing the app beyond localhost, put it behind a reverse proxy with HTTPS. See [docs/SELF-HOSTING.md](docs/SELF-HOSTING.md).

## Open-source scope

This repository contains the web application and the Docker deployment only:

| Component | Status |
| --- | --- |
| Web front end (`Web/`) | Open source |
| Node backend (`server/`) | Open source |
| Docker deployment (`Dockerfile`, `docker-compose.yml`) | Open source |
| iOS / macOS native clients | Not open source |
| WeChat mini program | Not open source |
| Desktop client | Not open source |

The closed-source clients share the data format and HTTP API of the web app. If you need a native client, you can build one against the API documented in [docs/API.md](docs/API.md).

## Project Structure

```
Web/            Zero-dependency front end: native ES modules and CSS, no framework, no build step
server/         Node backend: HTTP server, auth, storage, notifications and integrations
  persistence.js  Multi-user JSON store (one file per user) and optional MySQL store
  schema.sql      MySQL schema
docs/           Architecture, API, self-hosting and statement import rules
scripts/        Regression probes, screenshot and layout audit tools
tests/          Unit and integration tests, run with node --test
```

- **Front end**: no bundler, no framework. `Web/model.js` is the single implementation of the domain model and is shared by the browser and the Node tests.
- **Backend**: Node's native `http` module with hand-written routing; the only runtime dependency is `@xmldom/xmldom`, plus optional `mysql2`.
- **Storage**: a JSON file per user by default; MySQL can be enabled with `ERP_STORAGE=mysql`.
- **Testing**: `node --test` covers the domain model and the HTTP API; `scripts/probe-*.mjs` drives a real browser for interaction regressions.

## Development

```bash
npm install

npm run test:all      # domain model + API tests (node --test)
npm run probe         # browser interaction regression (needs playwright-core and Chromium)
npm run release:check # pre-release check: tests + smoke + probes
```

The first probe run needs a browser:

```bash
npx playwright install chromium
```

To run only selected probes:

```bash
PROBE_ONLY=network,statement npm run probe
```

CI runs `npm run test:all` on Node 22 and checks that the server starts and answers `GET /api/health`. See [CONTRIBUTING.md](CONTRIBUTING.md) for conventions.

## Documentation

- [Architecture](docs/ARCHITECTURE.md) — data model, projections and the front-end / back-end boundary
- [HTTP API](docs/API.md) — authentication, state read / write and business endpoints
- [Self-hosting guide](docs/SELF-HOSTING.md) — deployment, backups, upgrades and reverse proxy
- [Statement import rules](docs/statement-import-rules.md) — field mapping and posting rules for WeChat Pay / Alipay statements
- [Contributing guide](CONTRIBUTING.md)
- [Security policy](SECURITY.md)

## Versioning

Public releases start at **1.0.0** and follow semantic versioning: fixes bump `1.0.x`, features bump `1.x.0`, breaking changes bump `2.0.0`. Internal development builds use a separate numbering that does not map to these versions.

## Contributing

Issues and pull requests are welcome. Run `npm run test:all` before submitting; for interface changes, attach a screenshot. See [CONTRIBUTING.md](CONTRIBUTING.md) for details. Report security issues privately as described in [SECURITY.md](SECURITY.md).

## License

GNU Affero General Public License v3.0 — see [LICENSE](LICENSE). © 2026 LceAn

This is a **copyleft** license: you are free to use, modify and self-host the software, but if you make this program or a modified version available to others as a network service, you must offer those users the complete corresponding source code. Private, personal use adds no extra obligations.

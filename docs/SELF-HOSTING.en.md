# Self-hosting Personal ERP

[简体中文](SELF-HOSTING.md) · [Project home](../README.md) · [Upgrade](#upgrade-and-roll-back) · [Backup](#backup-and-restore) · [Troubleshooting](#troubleshooting) · [AI assistance](AI.md#install-with-an-assistant)

**One household needs one server.** Run it on a computer, NAS or server. Everyone else opens the site in a browser. Accounts start with separate ledgers. An administrator can share a ledger and grant read or write access.

| Situation | Start here |
| --- | --- |
| Someone in your household already runs the server | Ask for the site address and sign in with your own account |
| You want to keep the service running on a computer or NAS | [Docker Compose](#docker-compose) keeps image, registration and storage settings together |
| You have Docker and want to start without Git | [Docker run](#docker-run) |
| You want to run the source | [Node.js](#nodejs-source) serves both the browser app and the API |
| The server has no display, or you want phone access | [Forward a local port](#first-signup-on-a-remote-server) first, then configure [HTTPS](#configuration-and-remote-access) |
| You have MySQL or want a second copy | Compare [replicas and primary storage](#optional-mysql) before migrating |
| You already have a deployment, including one running `latest` | [Find your data](#find-your-existing-data), back it up and [upgrade](#upgrade-and-roll-back) |

The web app supports English and Simplified Chinese. Desktop and mobile apps and a WeChat mini program are planned. The web release runs without those clients, an AI service, a cloud account or a separate database.

## Choose one installation

Examples use **v1.5.0** and Bash on Linux, macOS or WSL with Docker access. Published images support `linux/amd64` and `linux/arm64`. If using Docker, make sure your terminal is connected to the intended Docker host.

```bash
docker context show
docker version
docker ps -a --filter name=personal-erp
docker volume ls --filter name=erp-data
```

Check any matching containers or volumes before proceeding. The examples all use port 4173. **The first person to register becomes administrator.** Start on loopback with external access disabled. [Docker’s port publishing guide](https://docs.docker.com/engine/network/port-publishing/) notes that engines older than 28.0.0 may expose loopback ports to peers on the same network segment. On an older NAS, update the engine or restrict access with a firewall before setup.

### Docker Compose

Requires Git and Compose v2. Use a fresh directory. The example creates `.env` only if absent, pins the version and enables initial signup.

```bash
git clone --depth 1 --branch v1.5.0 https://github.com/LceAn/personal-erp.git &&
cd personal-erp &&
(test -e .env || printf '%s\n' 'ERP_VERSION=1.5.0' 'ERP_DISABLE_REGISTRATION=0' > .env) &&
docker compose config --quiet &&
docker compose config --images &&
docker compose pull &&
docker compose up -d &&
docker compose ps
```

The image should be `ghcr.io/lcean/personal-erp:1.5.0`. Run future Compose commands in this directory. Without `ERP_VERSION` the supplied configuration uses `latest`. Variables exported in the shell [can override your .env file](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/).

**Using a NAS dashboard?** Import the [Compose file](../docker-compose.yml) as a project and set the two variables above. Verify that the port binds only to `127.0.0.1` and the data mount ends at `/app/data`. For a writable host folder, change `erp-data:/app/data` to `./data:/app/data` before the first start. Changing a mount does not move any existing data.

Continue to [first sign-in](#first-sign-in-and-closing-registration).

### Docker run

This single command creates a container backed by a named volume called `erp-data`.

```bash
docker run -d --name personal-erp \
  -p 127.0.0.1:4173:4173 \
  -v erp-data:/app/data \
  --restart unless-stopped \
  ghcr.io/lcean/personal-erp:1.5.0
```

In PowerShell, put the command on one line without the trailing backslashes. Use `docker stop personal-erp` and `docker start personal-erp` to stop and resume it. Continue to [first sign-in](#first-sign-in-and-closing-registration).

### Node.js source

Use Git and a Node.js build with [`node:sqlite`](https://nodejs.org/docs/latest-v22.x/api/sqlite.html). A current 22.x patch release is recommended, with 22.13 as the minimum. There is no separate front-end build.

```bash
git clone --depth 1 --branch v1.5.0 https://github.com/LceAn/personal-erp.git &&
cd personal-erp &&
node -v &&
npm ci --omit=dev &&
HOST=127.0.0.1 PORT=4173 npm start
```

Keep this terminal open and use a second one for checks. In PowerShell set `$env:HOST="127.0.0.1"` and `$env:PORT="4173"` before running `npm start`. Without `HOST` the server listens on all interfaces. The static preview command `npm run serve:web` cannot handle login or store ledger entries.

## First sign-in and closing registration

1. On the server computer, open <http://127.0.0.1:4173>. For a headless server, [forward a port](#first-signup-on-a-remote-server). Choose **Take a tour** for a preview with sample figures. This adds nothing to your ledger.
2. Choose **Create a ledger → Create account**. Use 2–32 lowercase letters, digits, dots, underscores or hyphens for the username and 8–128 characters for the password. The owner should enter the password personally.
3. Pick the display options, home page and first action, or choose **Skip for now**. Reopen the guide from **Settings → About Jiadice**. Language is saved in this browser. Switching it preserves currencies and amounts.
4. Create the accounts you need while access is restricted, then close registration. Existing accounts can still sign in.

| Installation | Close self-registration |
| --- | --- |
| Compose | In the original `.env` change `ERP_DISABLE_REGISTRATION` to `1`. Keep one line per variable and run `docker compose up -d` |
| Docker run | [Recreate the container](#recreate-the-container) with its original volume and `-e ERP_DISABLE_REGISTRATION=1` |
| Node.js | Stop the process and restart it with its original data path and settings plus `ERP_DISABLE_REGISTRATION=1`. For the default path use `HOST=127.0.0.1 PORT=4173 ERP_DISABLE_REGISTRATION=1 npm start` |

### Verify the installation

On the host, run both checks. Substitute your host port if you changed it.

```bash
curl -fsS http://127.0.0.1:4173/api/health
curl -fsS http://127.0.0.1:4173/api/auth/me
```

- Expect `"ok":true` and `"version":"1.5.0"`, with `"storage":"json"` by default. Startup can take a few seconds.
- After registration closes, the second response should include `"registrationOpen":false`. Seeing `"authenticated":false` is normal for a request without a session cookie. If registration stays open, check the project directory and environment. Restarting the same container does not apply new environment variables.
- In a fresh test ledger, try the [sample lunch](../README.md#record-a-purchase-and-find-it-again). In a real ledger use an actual purchase. Check the date, account and amount again after a restart. For upgrades, check an existing transaction and attachment.

### First signup on a remote server

If SSH is available, replace `user@server.example.com` with your login and host. Run this on your own computer and leave the terminal open. Visit <http://127.0.0.1:14173> locally. Press Ctrl+C when finished. [SSH local forwarding](https://man.openbsd.org/ssh.1#L)

```bash
ssh -N -o ExitOnForwardFailure=yes -L 127.0.0.1:14173:127.0.0.1:4173 user@server.example.com
```

## Find your existing data

Record the image, container name, Compose project and mount before changing a running installation. Substitute the container name if yours differs. These commands print the relevant fields without dumping environment variables.

```bash
docker inspect personal-erp --format '{{.Config.Image}} {{.Image}} {{index .Config.Labels "com.docker.compose.project"}}'
docker inspect personal-erp --format '{{range .Mounts}}{{println .Destination .Type .Name .Source}}{{end}}'
docker port personal-erp 4173
```

| Installation | Where the data lives |
| --- | --- |
| Docker run example | Named volume `erp-data` mounted at `/app/data` |
| Compose default | Usually `personal-erp_erp-data`, with a prefix derived from the project. Use the actual name from the inspection |
| Bind mount | The host directory mapped to `/app/data`. Moving the project can change a relative path |
| Node.js | `data/` under the startup directory by default. With `ERP_DATA_FILE` preserve its **entire parent directory** |

To move a manually created container to Compose, stop the old service and free up the container name first. Replace the top-level `volumes` section with the following and set `name` to the verified volume name. Keep `erp-data:/app/data` under the service. An [external volume](https://docs.docker.com/reference/compose-file/volumes/#external) causes startup to fail if it is missing, preventing an accidental blank ledger.

```yaml
volumes:
  erp-data:
    external: true
    name: erp-data
```

## Backup and restore

| Recovery goal | What you need |
| --- | --- |
| One ledger with its files | After syncing, choose **Settings → Data & backups → Backup & restore → Full backup**. Select a file and review the restore preview. Ledger only omits original attachments |
| All users and the whole service | Stop writes and preserve the entire data directory, deployment settings, keys and any external database. Include accounts, sessions, ledgers, attachments, SQLite files and hidden files |
| A MySQL installation | Also back up the database at the same point in time and save its connection settings. The volume alone is insufficient |

The JSON export and the archives below are unencrypted. Encrypt copies, keep one on another device and test recovery regularly. Keep backups, `.env`, tokens and raw logs out of public issues.

### Back up the service

**Docker with default file storage.** Run the Bash block on the host. It briefly stops a running container, uses its existing image and [mounts its data read-only](https://docs.docker.com/engine/storage/volumes/#back-up-restore-or-migrate-data-volumes). Confirm that `/app/data` is mounted and the output directory sits outside that mount. With MySQL, coordinate a separate maintenance window and database backup. The default container is `personal-erp`. Set `export ERP_CONTAINER=your-container-name` for a custom name. With a checkout, `bash scripts/backup-docker.sh` runs the same [script](../scripts/backup-docker.sh).

```bash
bash <<'BACKUP'
set -euo pipefail
umask 077
mkdir -p backups
container="${ERP_CONTAINER:-personal-erp}"
image=$(docker inspect -f '{{.Image}}' "$container")
test "$(docker inspect -f '{{.State.Running}}' "$container")" = true
test "$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/app/data"}}mounted{{end}}{{end}}' "$container")" = mounted
archive="backups/erp-volume-$(date +%Y%m%d-%H%M%S).tar.gz"
test ! -e "$archive"
tmp=$(mktemp "$archive.partial.XXXXXX")
trap 'docker start "$container" >/dev/null' EXIT
docker stop "$container" >/dev/null
docker run --rm --network none --volumes-from "$container":ro \
  --entrypoint tar "$image" -C /app -czf - data > "$tmp"
tar -tzf "$tmp" >/dev/null
mv "$tmp" "$archive"
echo "$archive"
BACKUP
```

The script attempts to restart the container on exit. Check that it printed an archive path and [verify the service](#verify-the-installation). If interrupted, check the old container and discard any incomplete `.partial.*` file. Save the Compose file, `.env` and proxy configuration separately. Keep users from entering new records between backup and upgrade.

**Node.js with the default data directory.** Stop the service, run the following at the repository root and restart with the original settings. This command keeps the most recent 14 matching archives. Adjust the source if you use a different directory.

```bash
bash scripts/backup.sh data backups 14
```

### Restore the service

1. Preserve the current installation and pause writes. Use a trusted archive and the app version that created it. Restored copies can contain scheduled jobs, sessions and credentials. Keep test restores offline and away from production databases.
2. Extract to a fresh directory. For the default layouts above, replace the sample path with the archive you verified.

```bash
archive=/absolute/path/to/backup.tar.gz
restore_dir=$(mktemp -d) &&
tar -xzf "$archive" -C "$restore_dir" &&
test -d "$restore_dir/data" &&
printf '%s\n' "$restore_dir/data"
```

3. After a successful extraction move the restored `data/` to a new persistent location. For Docker, mount the absolute path at `/app/data`. For Node.js set `ERP_DATA_FILE=/absolute/path/to/restored/data/state.json`. Restore MySQL separately and check the storage settings inside the recovered directory before starting the app.
4. Verify login, recent transactions, original attachments and sharing permissions before switching over. Preserve the old copy. Never run two writers against the same data directory or database.

## Upgrade and roll back

**Record the version, image, account, mount, project name and configuration. Make a [full service backup](#backup-and-restore).** Read the [release notes](https://github.com/LceAn/personal-erp/releases). Have everyone finish syncing and pause writes.

- **Compose** — In your existing directory set `ERP_VERSION=1.5.0` in `.env`. Preserve registration and database settings. Confirm the image with `docker compose config --images` and run `docker compose pull && docker compose up -d`. If the old file hardcodes `:latest`, compare it with the [current configuration](../docker-compose.yml). Avoid `docker compose down -v`, which can delete volumes.
- **Docker run** — Run `docker pull ghcr.io/lcean/personal-erp:1.5.0` and follow the next section.
- **Node.js** — Save your current version and local edits. Stop the process. In the original directory run `git fetch --tags`, `git switch --detach v1.5.0` and `npm ci --omit=dev` in order. Start with the original environment and data directory.

[Verify](#verify-the-installation) the version, registration and records. For a rollback, preserve any new records and the post-upgrade data. Restore the old application and its matching pre-upgrade backup separately and verify them before switching back. A version change alone cannot undo data changes.

### Recreate the container

Only for the default `docker run` example above. This also closes registration. Reuse any custom ports, mounts, networks and environment variables. Choose another unused name if `personal-erp-old` already exists.

```bash
docker volume inspect erp-data >/dev/null &&
docker pull ghcr.io/lcean/personal-erp:1.5.0 &&
docker stop personal-erp &&
docker rename personal-erp personal-erp-old &&
docker run -d --name personal-erp \
  -p 127.0.0.1:4173:4173 \
  -v erp-data:/app/data \
  -e ERP_DISABLE_REGISTRATION=1 \
  --restart unless-stopped \
  ghcr.io/lcean/personal-erp:1.5.0
```

Leave the old container stopped. If startup fails, check which containers exist, which one is running and where the volume is mounted before taking further action.

## Configuration and remote access

On a phone, `127.0.0.1` points to the phone itself. After creating the administrator and closing registration, open your HTTPS site on the phone. Supported browsers can add it to the home screen.

This [Nginx example](https://nginx.org/en/docs/http/ngx_http_proxy_module.html) assumes a dedicated HTTPS site with a certificate, a proxy directly accepting client connections on the Docker host and the app at the root of the domain. Forward the full site so login, the API, MCP and static files share one origin.

```nginx
location / {
    proxy_pass http://127.0.0.1:4173;
    proxy_http_version 1.1;
    proxy_set_header Host $http_host;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_buffering off;
    proxy_read_timeout 300s;
    client_max_body_size 256m;
}
```

**Verify the HTTPS site as well.** Check `/api/health` and `/api/auth/me` at your domain for the version and registration state. Sign in, refresh and check an existing transaction and file you are authorized to see. If only local access works, check the proxy, domain and certificate. Use an isolated copy to test a restore.

If the proxy runs in a separate container, its loopback address points to itself. Join both services to a controlled Docker network and use `http://personal-erp:4173` as the upstream. Keep port 4173 off the public internet.

Size the [request body limit](https://nginx.org/en/docs/http/ngx_http_core_module.html#client_max_body_size) for actual uploads. The full backup restore endpoint accepts up to 256 MiB. Other endpoints enforce their own limits. Use a smaller proxy limit if large remote restores are unnecessary. Check every proxy in the chain.

| Setting | Purpose |
| --- | --- |
| `ERP_DATA_FILE` | Defaults to `data/state.json` under Node.js and `/app/data/state.json` in Docker. Multi-user data lives in its parent directory |
| `ERP_SESSION_TTL_DAYS` | Defaults to 7 days. The supplied Compose file sets 30 days |
| `ERP_STORAGE` | Defaults to `json`. Optional `mysql`. Saved `storage-config.json` settings take precedence. Use the in-app migration flow for an existing installation. Changing a variable does not move records |
| `ERP_CARD_VAULT_ORIGIN` | If using full card numbers, set the exact HTTPS origin when needed, such as `https://erp.example.com` |
| `EPIC_CLIENT_SECRET` | Only needed for Epic game library authorization |

Compose passes settings declared in the service configuration. Set variables in the process environment when launching Node.js directly. Map, weather, cloud, notification and AI features may contact external services. Check the connectivity page under About & help.

## Optional MySQL

**A household can start with the default JSON storage.** Preserve the service directory, including accounts and originals. Installing MySQL alone leaves the existing ledger in place. Administrators can choose a mode under **Settings → Data & backups → Storage & sync**.

| Mode | Where changes go | What to check |
| --- | --- | --- |
| JSON only | The service data directory | Health returns `"storage":"json"` |
| Scheduled sync | JSON remains primary. The app copies to MySQL in one direction | Health still says `json`. Check the last successful sync and verification in Settings. Leave the replica untouched |
| MySQL primary | MySQL serves the ledger. Keep the service directory mounted as well | After a restart health says `mysql`. Sign in with the same account and open an original file |

1. **Back up and pause writes.** Sync all devices. Prepare a MySQL server reachable from the app, a dedicated empty database and a dedicated account. The app needs permission to create tables and update their schema. Use a separate database for other applications.
2. **Select a mode and test the connection.** On a shared [Compose network](https://docs.docker.com/compose/how-tos/networking/), use the database service name and container port, such as `db` and `3306`. This repository’s Compose file starts only Personal ERP. You supply the database. Initialize the empty database when prompted.
3. **Review the preview.** Compare counts of users, ledgers, transactions and attachments. For a replica, choose **Scheduled sync** and run once or daily at a specified Beijing time. To change the primary, choose **MySQL primary → Migrate and switch**. The app saves a source backup and verifies the target. Switching back to JSON replaces the previous JSON files.
4. **Sign in again.** Check that the service has restarted after a primary switch. If you use `npm start` without a process manager, restart it from the same directory with your original settings. Verify the table above before resuming writes. On a failed migration, check the active storage type and keep both copies.

For a fresh deployment with an existing MySQL server, create a dedicated database and set `ERP_STORAGE=mysql`, `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_DATABASE`, `MYSQL_USER` and `MYSQL_PASSWORD` for the server process. Explicitly pass them to a container as well. Keep passwords outside version-controlled Compose files. Settings saved by an administrator take precedence. Environment variables alone will not migrate an existing ledger.

**Replicas track source changes.** Keep independent, dated backups. Save the service directory, configuration and a matching [database backup](https://dev.mysql.com/doc/refman/8.4/en/backup-methods.html). Isolate test restores from the live database, especially when they contain saved connection settings.

## Troubleshooting

| Symptom | Check first |
| --- | --- |
| Docker is unreachable | Look for a Server section in `docker version`. Check the engine and active context |
| Container name in use | Run `docker ps -a --filter name=personal-erp`. Identify the deployment and mount before changing anything |
| Page unreachable or port busy | Check health and `docker logs --tail 50 personal-erp`. Change only the host port, e.g. `127.0.0.1:4180:4173`, and update the browser, proxy and checks |
| Some page resources failed to load | Startup can retry an interrupted module once. Check connectivity and select Reload. If this recurs, check whether the proxy is returning sign-in HTML or stale responses for scripts such as `/app.js`. Preserve unsynced browser data |
| No registration button | Check `/api/auth/me`. If no administrator exists, keep access local, temporarily apply `ERP_DISABLE_REGISTRATION=0` and close it again after signup |
| Repeated sign-in prompts | Check HTTPS host and scheme, forwarded headers and whether `/api/` returns JSON |
| Restore fails with 413 | Check the unpacked JSON size, proxy limits and selected endpoint. For oversized backups, use server files and the database |
| Ledger appears empty after an upgrade | Pause writes. Check account, shared ledger, project name, mount and database. Avoid a reset or reimport until you find the original data |
| Missing `node:sqlite` | Check `node -v`, switch to a supported Node.js build and reinstall dependencies |

[Project home](../README.md) · [AI guide](AI.md) · [API](API.md) · [Report security issues privately](../SECURITY.md)

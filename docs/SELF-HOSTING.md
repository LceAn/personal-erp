# 部署家底册

[English](SELF-HOSTING.en.md) · [项目首页](../README.zh-CN.md) · [从旧版升级](#升级与回退) · [备份与恢复](#备份与恢复) · [排障](#排障) · [让 AI 帮忙](AI.md#帮我部署)

**先确定谁负责运行服务。** 一家人只需一台电脑、NAS 或服务器运行家底册。其他人用浏览器打开这台机器上的站点。不同账号默认有各自的账本，需要共用时由管理员设置共享与权限。

| 你的情况 | 从这里开始 |
| --- | --- |
| 家里已经有人部署好了 | 向管理员要站点地址，用自己的账号登录 |
| 电脑或 NAS 长期运行 | [Docker Compose](#docker-compose)，把镜像版本、注册开关和挂载放在一起维护 |
| 已装 Docker，想先在电脑上用 | [Docker run](#docker-run)，无需 Git 和源码 |
| 想运行源码 | [Node.js](#nodejs-源码)，服务端和浏览器界面一起启动 |
| 服务器没有显示器，或想用手机 | 先用 [SSH 转发](#在服务器上首次注册)，再设置 [HTTPS](#配置与远程访问) |
| 想用 MySQL，或已有数据库 | 先了解[副本和主存储的区别](#可选的-mysql)再决定是否迁移 |
| 已有旧版本或一直在用 `latest` | [记录现有配置](#先找到原来的数据)，备份后升级，跳过全新安装 |

当前发布的是中英文 Web 应用与 Node.js 服务端。后续计划推出桌面客户端、手机 App 和微信小程序。当前安装不需要这些客户端、外部 AI、云账号或独立数据库。

## 选一种启动方式

以下以 **v1.6.0** 为例。多行命令使用 Bash，适用于 Linux、macOS 和已接通 Docker 的 WSL。Docker 预构建镜像支持 `linux/amd64` 和 `linux/arm64`。选择 Docker 时，先确认终端连接的是你要部署的主机。

```bash
docker context show
docker version
docker ps -a --filter name=personal-erp
docker volume ls --filter name=erp-data
```

看到旧容器或数据卷时先停下，查清用途。不同安装方式都用 4173 端口，不要依次启动三套。**首位注册者是管理员。** 初次安装只绑定回环地址，先不要开放代理或公网端口。[Docker 端口说明](https://docs.docker.com/engine/network/port-publishing/)提示，早于 28.0.0 的引擎可能让同一二层网络的其他设备访问回环端口。旧 NAS 请先更新引擎或用防火墙限制访问。

### Docker Compose

需要 Git 和 Compose v2。下面的命令用于全新目录。`.env` 只在不存在时创建，固定镜像版本，首次允许注册。

```bash
git clone --depth 1 --branch v1.6.0 https://github.com/LceAn/personal-erp.git &&
cd personal-erp &&
(test -e .env || printf '%s\n' 'ERP_VERSION=1.6.0' 'ERP_DISABLE_REGISTRATION=0' > .env) &&
docker compose config --quiet &&
docker compose config --images &&
docker compose pull &&
docker compose up -d &&
docker compose ps
```

镜像应为 `ghcr.io/lcean/personal-erp:1.6.0`。之后都在这个目录运行 Compose 命令。省略 `ERP_VERSION` 时仓库配置跟随 `latest`，终端里已导出的变量可能覆盖 `.env`。[Compose 变量优先级](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/)

**用 NAS 图形界面**时，可以把[仓库的 Compose 文件](../docker-compose.yml)作为项目导入，设置上述两个变量。确认端口只绑定 `127.0.0.1`，容器内的数据目录是 `/app/data`。若要用宿主机目录，在第一次启动前把 `erp-data:/app/data` 改为 `./data:/app/data`，确保该目录可写。更换挂载不会搬迁已有数据。

启动后跳到[首次登录与关闭注册](#首次登录与关闭注册)。

### Docker run

只运行下面这一条命令即可，使用名为 `erp-data` 的持久卷。

```bash
docker run -d --name personal-erp \
  -p 127.0.0.1:4173:4173 \
  -v erp-data:/app/data \
  --restart unless-stopped \
  ghcr.io/lcean/personal-erp:1.6.0
```

PowerShell 可以将这条命令写在一行，去掉所有行尾的 `\`。暂停和继续分别用 `docker stop personal-erp`、`docker start personal-erp`。下一步是[创建管理员](#首次登录与关闭注册)。

### Node.js 源码

需要 Git 和支持内置 [`node:sqlite`](https://nodejs.org/docs/latest-v22.x/api/sqlite.html) 的 Node.js，建议使用 22.x 的更新补丁版本，最低 22.13。浏览器资源随服务提供，无需另行构建。

```bash
git clone --depth 1 --branch v1.6.0 https://github.com/LceAn/personal-erp.git &&
cd personal-erp &&
node -v &&
npm ci --omit=dev &&
HOST=127.0.0.1 PORT=4173 npm start
```

保持终端运行，另开终端做检查。PowerShell 启动前依次设置 `$env:HOST="127.0.0.1"`、`$env:PORT="4173"`，再执行 `npm start`。未设 `HOST` 时服务默认监听所有网卡。`npm run serve:web` 只能预览静态资源，无法登录或保存账本。

## 首次登录与关闭注册

1. 在运行服务的机器打开 <http://127.0.0.1:4173>。服务器没有桌面时，先看[端口转发](#在服务器上首次注册)。点「看看怎么用」可以预览示例，预览不会写入账本。
2. 选 **创建账本 → 创建账户**。用户名允许 2–32 位小写字母、数字、点、下划线和短横线，密码长度 8–128 位。管理员本人输入密码，无需交给部署助手。
3. 依次选择显示偏好、首页和起步操作，或点「稍后设置」。欢迎页可从 **设置 → 关于家底册** 重新打开。语言随当前浏览器保存，切换语言不换算金额。
4. 在受控访问下建好需要的账号，然后关闭自助注册。已有账号仍能登录。

| 方式 | 如何关闭注册 |
| --- | --- |
| Compose | 在原 `.env` 把 `ERP_DISABLE_REGISTRATION` 改成 `1`，只保留一行，运行 `docker compose up -d` |
| Docker run | 依照[重建容器](#重建容器)保留原数据卷，加入 `-e ERP_DISABLE_REGISTRATION=1` |
| Node.js | 停止旧进程，保留原环境和数据路径，启动时增加 `ERP_DISABLE_REGISTRATION=1`。默认路径示例为 `HOST=127.0.0.1 PORT=4173 ERP_DISABLE_REGISTRATION=1 npm start` |

### 验收

在服务所在的主机上运行。若你更改了宿主机端口，下面也要一起改。

```bash
curl -fsS http://127.0.0.1:4173/api/health
curl -fsS http://127.0.0.1:4173/api/auth/me
```

- 健康检查应返回 `"ok":true` 以及 `"version":"1.6.0"`，默认存储为 `"storage":"json"`。容器启动初期可能需要等几秒。
- 关闭注册后，第二个请求应显示 `"registrationOpen":false`。命令未带浏览器会话，`"authenticated":false` 正常。若配置后仍开放，核对原目录和环境变量，并重新创建容器。只重启不会应用新的容器环境。
- 新装可用[第一笔午餐](../README.zh-CN.md#记下第一笔再查回来)演练，正式账本用真实收支。记下日期和金额，重启服务后再登录核对。升级时直接核对已有记录和附件。

### 在服务器上首次注册

如果服务器提供 SSH，在你自己的电脑运行下方命令，将 `user@server.example.com` 换成实际登录目标。保持终端打开，用本机浏览器访问 <http://127.0.0.1:14173>。结束后按 Ctrl+C 关闭隧道。[SSH 本地转发](https://man.openbsd.org/ssh.1#L)

```bash
ssh -N -o ExitOnForwardFailure=yes -L 127.0.0.1:14173:127.0.0.1:4173 user@server.example.com
```

## 先找到原来的数据

Docker 的容器名、镜像版本、Compose 项目名和实际挂载都值得记下。以下命令只输出需要核对的字段。如果改过容器名，请替换示例名。

```bash
docker inspect personal-erp --format '{{.Config.Image}} {{.Image}} {{index .Config.Labels "com.docker.compose.project"}}'
docker inspect personal-erp --format '{{range .Mounts}}{{println .Destination .Type .Name .Source}}{{end}}'
docker port personal-erp 4173
```

| 部署方式 | 数据实际位置 |
| --- | --- |
| Docker run 示例 | `erp-data` 卷挂到 `/app/data` |
| Compose 默认 | 通常是 `personal-erp_erp-data`，项目名不同会改变前缀。以检查结果为准 |
| 绑定目录 | `/app/data` 对应的宿主机目录。相对路径换项目目录后可能改变 |
| Node.js | 默认是启动目录的 `data/`。设置 `ERP_DATA_FILE` 时，保留该文件的**整个父目录** |

手动部署转 Compose 时，先停旧服务，处理同名容器，再在 Compose 文件底部用下列配置指向已确认的卷。服务里的挂载行保持 `erp-data:/app/data`。`external: true` 让缺失的卷直接报错，避免误建空卷。[外部卷说明](https://docs.docker.com/reference/compose-file/volumes/#external)

```yaml
volumes:
  erp-data:
    external: true
    name: erp-data
```

## 备份与恢复

| 想恢复什么 | 准备什么 |
| --- | --- |
| 一个账本及其附件 | 同步完成后在 **设置 → 数据与备份 → 备份与恢复** 点「导出完整备份」。恢复时用「选择备份文件」预览并确认。「仅导出账本」不含附件原件 |
| 整台服务和所有用户 | 在停止写入的同一时段备份整个数据目录、部署配置、密钥及外置数据库。目录包含账号、会话、账本、附件、SQLite 文件和隐藏文件 |
| 使用 MySQL 的实例 | 还需要对应时间点的数据库备份和连接配置。文件卷本身无法还原完整实例 |

应用导出的 JSON 和下面的压缩包均未加密。加密后将副本放到另一台设备，定期试恢复。避免把备份、`.env`、令牌或原始日志上传到公开 Issue。

### 备份整个服务

**使用 Docker 默认文件存储时**，在宿主机运行以下 Bash 代码，短暂停止一个正在运行的容器。它使用容器当前的镜像和[只读数据挂载](https://docs.docker.com/engine/storage/volumes/#back-up-restore-or-migrate-data-volumes)，不需要猜卷名。先确认 `/app/data` 已挂载，备份目录在卷外。容器名默认为 `personal-erp`，自定义时先设置 `export ERP_CONTAINER=你的容器名`。有源码时也可直接执行 `bash scripts/backup-docker.sh`，与下方[脚本](../scripts/backup-docker.sh)相同。使用 MySQL 时自行协调停写窗口并同期备份数据库。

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

命令会尝试重新启动原容器。确认输出了备份路径，再做一次[验收](#验收)。中断后先核对原容器的运行状态，`.partial.*` 文件不能作为可用备份。另存 Compose 文件、`.env` 和代理配置。正式升级前保持暂停录入，避免在备份之后漏掉新交易。

**使用 Node.js 默认数据目录时**，停服后在项目根目录执行以下命令，然后按原配置启动。脚本仅备份指定目录，保留最近 14 份同类归档。自定义路径需改为实际目录。

```bash
bash scripts/backup.sh data backups 14
```

### 恢复整个服务

1. 保留现状，停止写入。用可信的备份和备份时的应用版本，在独立位置操作。恢复副本可能带有定时任务、会话和连接凭据。演练时隔离外部网络，不要连接生产数据库。
2. 在空目录还原。下面的命令针对上述两个默认示例，将文件名替换为实际压缩包。

```bash
archive=/absolute/path/to/backup.tar.gz
restore_dir=$(mktemp -d) &&
tar -xzf "$archive" -C "$restore_dir" &&
test -d "$restore_dir/data" &&
printf '%s\n' "$restore_dir/data"
```

3. 确认成功后，把还原出的 `data/` 移至新的持久目录。Docker 将该目录的绝对路径挂到 `/app/data`。Node.js 以 `ERP_DATA_FILE=/absolute/path/to/restored/data/state.json` 启动。MySQL 请先还原到独立数据库，并核对随数据恢复的存储配置。
4. 核对登录、最近一笔流水、原始附件和共享权限，再切换访问地址。保留原数据，避免两个实例同时写入同一目录或同一数据库。

## 升级与回退

**先记下现有版本、镜像标识、账号、挂载、项目名和环境配置，再做好[整机备份](#备份与恢复)。** 查看[发布说明](https://github.com/LceAn/personal-erp/releases)。切换前先让使用者完成同步并暂停录入。

- **Compose**　在原目录更新 `.env` 中的 `ERP_VERSION=1.6.0`，保留注册开关和数据库配置。用 `docker compose config --images` 检查版本，执行 `docker compose pull && docker compose up -d`。旧文件若写死 `:latest`，先对照[当前配置](../docker-compose.yml)合并差异。不要执行会删除卷的 `docker compose down -v`。
- **Docker run**　运行 `docker pull ghcr.io/lcean/personal-erp:1.6.0`，然后按下节重建。
- **Node.js**　先保存原来的版本与本地改动，停服后在原目录依次执行 `git fetch --tags`、`git switch --detach v1.6.0`、`npm ci --omit=dev`。带上原有环境变量和数据目录启动。

升级后按[验收步骤](#验收)核对版本、注册状态和数据。需要回退时，先另存升级后的数据，保留新增记录。用旧版本和升级前的备份在独立位置恢复，确认无误后再切换。仅切换程序版本无法撤销数据变化。

### 重建容器

只适用于上面的 `docker run` 默认示例，以下命令同时关闭注册。自定义卷、端口、网络、数据库或环境变量请沿用原启动参数。若旧容器名已被占用，请先另选保留名称。

```bash
docker volume inspect erp-data >/dev/null &&
docker pull ghcr.io/lcean/personal-erp:1.6.0 &&
docker stop personal-erp &&
docker rename personal-erp personal-erp-old &&
docker run -d --name personal-erp \
  -p 127.0.0.1:4173:4173 \
  -v erp-data:/app/data \
  -e ERP_DISABLE_REGISTRATION=1 \
  --restart unless-stopped \
  ghcr.io/lcean/personal-erp:1.6.0
```

旧容器保持停止，直到新版通过验收。若重建失败，先检查新容器是否已创建、端口是否有占用，以及原卷还在哪里，避免两个容器共写。

## 配置与远程访问

手机上的 `127.0.0.1` 指向手机自己。完成首次注册并关闭自助注册后，让手机浏览器打开你配置的 HTTPS 站点。支持的浏览器可以将网页添加到主屏幕。

以下 [Nginx](https://nginx.org/en/docs/http/ngx_http_proxy_module.html) 示例放在已配置证书的专用 HTTPS 站点中，假定代理直接接收客户端请求、运行在 Docker 宿主机上，应用位于域名根路径。转发整个站点，以便登录、API、MCP 和静态资源使用同一个来源。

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

**切换到 HTTPS 后再验收一次。** 用站点域名打开 `/api/health` 和 `/api/auth/me`，确认版本和注册状态。用浏览器登录后刷新页面，在有权限的账号内核对一条已有记录和一份附件。若本机正常而域名下异常，先核对代理、域名和证书。不要把真实备份导回日常使用的账本来试错。

反向代理若也在容器里，里面的回环地址指向代理本身。应让两个服务加入同一受控 Docker 网络，改用 `http://personal-erp:4173` 作为上游。不要把 4173 直接暴露到互联网。

[请求体大小](https://nginx.org/en/docs/http/ngx_http_core_module.html#client_max_body_size)需覆盖实际上传。完整备份恢复接口上限为 256 MiB，其他接口仍有各自限制。无需远程恢复大备份时可调低代理上限。代理链上的每一层都要核对。

| 配置 | 何时需要 |
| --- | --- |
| `ERP_DATA_FILE` | Node 默认 `data/state.json`，容器默认 `/app/data/state.json`。服务使用其父目录存放多用户数据 |
| `ERP_SESSION_TTL_DAYS` | 默认 7 天，仓库 Compose 文件设为 30 天 |
| `ERP_STORAGE` | 默认 `json`，可选 `mysql`。管理界面保存的 `storage-config.json` 优先。已运行的服务请走应用内迁移流程，切换变量不会搬迁账本 |
| `ERP_CARD_VAULT_ORIGIN` | 使用完整卡号功能时按需配置确切 HTTPS 来源，例如 `https://erp.example.com` |
| `EPIC_CLIENT_SECRET` | 仅在使用 Epic 游戏库授权时需要 |

Compose 只传入配置文件明确声明的变量。Node.js 直接启动时把变量放在进程环境中。地图、天气、云盘、通知和 AI 等功能可能连接外部服务，可在「关于与指南 → 离线与外连」核对。

## 可选的 MySQL

**一个家庭从默认 JSON 开始就可以。** 账本文件、账号和原件都要保留在服务的数据目录里。安装 MySQL 不会自动接管已有账本。管理员可以在 **设置 → 数据与备份 → 存储与同步** 选择以下方式。

| 存储方式 | 平时读写哪里 | 如何验收 |
| --- | --- | --- |
| 仅用 JSON | 服务端的数据目录 | 健康接口显示 `"storage":"json"` |
| 定时同步 | 仍然读写 JSON，按计划单向复制到 MySQL | 健康接口仍为 `json`。在设置中看上次成功时间和校验结果，不要直接编辑副本 |
| MySQL 主存储 | 账本由 MySQL 提供。服务的数据目录仍需持久化 | 服务重启后健康接口为 `mysql`，原账号能登录，原件可打开 |

1. **先备份并暂停录入。** 确保所有设备都已同步。准备可从家底册服务访问的 MySQL、专用空库和专用账号。初始化需要建表和更新表结构的权限。不要使用存有其他业务数据的库。
2. **选方式并测试连接。** 若 MySQL 也在 Docker 中，同一 [Compose 网络](https://docs.docker.com/compose/how-tos/networking/)下可使用数据库服务名和容器端口，例如 `db`、`3306`。仓库的 Compose 文件只启动家底册，`db` 需要你另行提供。首次使用按提示初始化空库。
3. **核对预览。** 对比用户、账本、流水和附件数量。只要副本时选「定时同步」，可以仅同步一次或设北京时间的每日计划。要切换读写位置才选「MySQL 主存储 → 迁移并切换」。切换时程序会先备份源数据，再校验目标。迁回 JSON 会替换原有 JSON 文件。
4. **重新登录。** 切换主存储后检查进程是否已重新启动。若用 `npm start` 且没有进程管理器，请在原目录用原参数再次启动。核对上表结果，再恢复录入。迁移失败时先看当前存储类型，保留两边数据。

全新实例直接使用已有 MySQL 时，先创建专用库，在服务进程中设置 `ERP_STORAGE=mysql`、`MYSQL_HOST`、`MYSQL_PORT`、`MYSQL_DATABASE`、`MYSQL_USER` 和 `MYSQL_PASSWORD`。容器也需要显式传入这些变量。不要把密码写进仓库里的 Compose 文件。已有实例以管理界面保存的配置为准。切换环境变量不会迁移数据。

**同步副本会跟着源数据变化。** 保留独立的历史备份。备份服务目录和配置的同时，按[数据库备份说明](https://dev.mysql.com/doc/refman/8.4/en/backup-methods.html)保存数据库。恢复演练要隔离原库，避免还原出的配置直接连接线上数据库。

## 排障

| 现象 | 下一步 |
| --- | --- |
| 连不上 Docker | 先看 `docker version` 有没有 Server 部分，再确认 Docker 引擎已启动、上下文正确 |
| 容器名冲突 | 执行 `docker ps -a --filter name=personal-erp`，核对原有挂载和部署方式，不要直接删除 |
| 页面打不开或端口冲突 | 先查健康接口和 `docker logs --tail 50 personal-erp`。改映射时只改宿主机端口，如 `127.0.0.1:4180:4173`，浏览器、代理和检查地址一起改 |
| 提示「页面资源加载不完整」 | 首次加载中断时，应用会尝试自动重载一次。仍有提示时确认网络，点「重新加载」。若经常发生，检查代理是否将 `/app.js` 等脚本返回成登录页或旧版缓存。保留尚未同步的浏览器数据 |
| 看不到注册按钮 | 查看 `/api/auth/me`。新装且管理员尚未创建时，保持回环访问，临时设 `ERP_DISABLE_REGISTRATION=0` 并重新应用，建好账号再关闭 |
| 登录后返回登录页 | 核对 HTTPS 域名、代理 Host 和协议，确认 `/api/` 请求未被转发成 HTML |
| 恢复时出现 413 | 核对压缩前的 JSON 文件大小、代理上限和所用接口。大于完整备份限制时改用服务端目录和数据库备份 |
| 升级后像是空账本 | 暂停写入，核对登录账号、共享账本、Compose 项目名、挂载及数据库。找到原数据前不要重置或重新导入 |
| 提示找不到 `node:sqlite` | 运行 `node -v`，更换支持该模块的 Node.js 版本，再安装依赖 |

[返回中文首页](../README.zh-CN.md) · [AI 使用指南](AI.md) · [HTTP API](API.md) · [私下报告安全问题](../SECURITY.md)

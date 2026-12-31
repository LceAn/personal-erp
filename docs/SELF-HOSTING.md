# 自托管家底册 · Personal ERP

初次安装建议用 [Docker Compose](#docker-compose)。已有账本请先看[备份与恢复](#备份与恢复)和[升级与回退](#升级与回退)。以下命令在 macOS 或 Linux 终端执行。

> **第一位注册者拥有管理员权限。** 先在本机完成注册，再决定是否允许其他设备访问。记账无需配置数据库、AI 模型或第三方账号。

## 选一种启动方式

### Docker Compose

需要 Git、Docker 和 Compose v2。以下命令使用发布的镜像，后续 Compose 命令都在同一目录运行。

```bash
git clone https://github.com/LceAn/personal-erp.git
cd personal-erp
docker compose up -d
docker compose ps
```

默认跟随 `latest`。要固定版本，先在 `docker-compose.yml` 同目录的 `.env` 添加 `ERP_VERSION=1.4.0`，再启动。保留已有配置，每个变量只写一行。

### Docker run

无需下载源码。以下命令固定使用 1.4.0。

```bash
docker run -d --name personal-erp \
  -p 127.0.0.1:4173:4173 \
  -v erp-data:/app/data \
  --restart unless-stopped \
  ghcr.io/lcean/personal-erp:1.4.0
```

两种 Docker 方式都把数据挂到容器的 `/app/data`，**实际使用的卷名通常不同**。直接运行用 `erp-data`，Compose 默认加项目名前缀，例如 `personal-erp_erp-data`。切换方式或改项目目录名之前，先查当前挂载。沿用原卷时，把原卷名传给 `-v`，或在 Compose 的[外部卷配置](https://docs.docker.com/reference/compose-file/volumes/#external)中指定卷名。

```bash
docker inspect personal-erp --format '{{range .Mounts}}{{println .Destination .Type .Name .Source}}{{end}}'
```

想直接使用宿主机目录，可在**首次启动前**将 Compose 服务中的 `- erp-data:/app/data` 改为 `- ./data:/app/data`。修改挂载不会自动搬运已有数据。

### Node.js 源码

使用 Node.js 22.13+，推荐最新的 22.x，以便直接使用 [`node:sqlite`](https://nodejs.org/api/sqlite.html#sqlite)。克隆仓库后，在项目根目录运行并保持终端开启。

```bash
npm ci --omit=dev
HOST=127.0.0.1 PORT=4173 npm start
```

不指定 `HOST` 时，Node 默认监听所有网卡。Docker 容器内保留默认监听地址，在宿主机的端口映射上限制访问。静态预览命令 `npm run serve:web` 不会启动账户和账本服务。

## 首次登录与关闭注册

1. 打开 <http://127.0.0.1:4173>，点「创建账本」，填写用户名和密码，点「创建账户」。用户名可用 2–32 位小写字母、数字、点、下划线或短横线，密码长度为 8–128 位。
2. 在「设置你的工作台」选择「添加账户」或「导入已有账单」。也可以先点「稍后设置」。新注册的用户默认各有独立账本。
3. 所需账户都建好后，按下表关闭自助注册。已有账户仍可登录。

| 部署方式 | 如何关闭注册 |
| --- | --- |
| Compose | 在 `.env` 中加入 `ERP_DISABLE_REGISTRATION=1`，执行 `docker compose up -d` |
| Docker run | 按[重建容器](#重建容器)操作，将 `-e ERP_DISABLE_REGISTRATION=1` 加在镜像名前 |
| Node.js | 停止原进程，执行 `HOST=127.0.0.1 ERP_DISABLE_REGISTRATION=1 npm start`，以后每次启动都保留该变量 |

在另一终端运行以下命令，应分别看到 `"ok":true` 与 `"registrationOpen":false`。若还没建好管理员，先在本机把变量改为 `0` 并重新应用配置，注册后再关闭。

```bash
curl -fsS http://127.0.0.1:4173/api/health
curl -fsS http://127.0.0.1:4173/api/auth/me
```

## 备份与恢复

| 目的 | 备份内容和操作 |
| --- | --- |
| 找回某个账本或附件 | 在线同步完成后，在「设置 → 数据与备份 → 备份与恢复」点「导出完整备份」。恢复时点「选择备份文件」，预览后确认范围。「仅导出账本」不包含附件原件。 |
| 换机器、升级、恢复所有用户 | 停服后复制整个数据目录，包括账户、会话、账本、附件、SQLite 文件和隐藏密钥。另存部署配置。使用 MySQL 时还要在同一停写期间备份数据库。 |

备份可能包含个人信息和凭据。应用导出的 JSON 未加密，请加密保存到另一台设备，定期试恢复。不要把备份、`.env` 或诊断日志原文发到公开 Issue。

### 备份整个服务

**Docker 命名卷** · 在宿主机上运行。下面的命令短暂停服，利用现有镜像[只读挂载数据卷](https://docs.docker.com/engine/storage/volumes/#back-up-restore-or-migrate-data-volumes)，将压缩包写到当前目录的 `backups/`。

```bash
bash <<'BACKUP'
set -eu
umask 077
mkdir -p backups
archive="backups/erp-volume-$(date +%Y%m%d-%H%M%S).tar.gz"
image=$(docker inspect --format '{{.Image}}' personal-erp)
docker stop personal-erp
trap 'docker start personal-erp' EXIT
docker run --rm --network none --volumes-from personal-erp:ro \
  --entrypoint tar "$image" -C /app -czf - data > "$archive"
tar -tzf "$archive" >/dev/null
echo "$archive"
BACKUP
```

确认已打印压缩包路径。如中途报错，请检查服务已重启，并重新备份。

**Node.js 或宿主机目录** · 停服后在含 `data/` 的仓库根目录执行，再启动服务。脚本保留最近 14 份压缩包，仅适用于宿主机能直接访问的数据目录。

```bash
bash scripts/backup.sh data backups 14
```

### 恢复整个服务

1. 核对备份日期，停止写入并保留当前卷或目录。若用 MySQL，同时恢复对应时间的数据库和凭据。
2. 在新的空目录执行 `tar -xzf /备份文件的绝对路径.tar.gz`，确认解出了 `data/` 和其中的文件。
3. Docker 将服务挂载改为 `/新目录的绝对路径/data:/app/data`，再用 Compose 启动或[重建容器](#重建容器)。Node 以 `ERP_DATA_FILE=/新目录的绝对路径/data/state.json` 启动。将示例路径换为实际路径。
4. 先用备份时的版本核对登录、最近一笔流水和一个附件，再恢复访问。

## 升级与回退

先记录 `/api/health` 中的版本，核对挂载并备份整个服务。查看[发布说明](https://github.com/LceAn/personal-erp/releases)中的升级提示。

- **Compose** · 已固定版本时先更新 `.env` 的 `ERP_VERSION`。执行 `docker compose pull && docker compose up -d`。旧版 Compose 文件若写死 `:latest`，先对照[当前配置](../docker-compose.yml)合并端口、镜像和环境变量，保留原项目名及数据挂载。避免执行会删除卷的 `docker compose down -v`。
- **Docker run** · 先拉取目标镜像，再按下节重建容器。
- **Node.js** · 停服，切换到目标发布标签，如 `git fetch --tags && git switch --detach v1.4.0`，重新运行 `npm ci --omit=dev`，带原环境变量启动。

升级后核对版本、登录、近期流水与附件。若发现异常，停止写入、另存升级后新增的记录，再用旧版本和升级前的服务备份一起恢复。

### 重建容器

仅用于上面的 `docker run` 部署。核实已挂载数据卷后，执行 `docker stop personal-erp && docker rename personal-erp personal-erp-old`。若旧名已被占用，另取一个未用名称。重新执行原启动命令，保留相同的卷、端口和环境变量，只改所需参数。旧容器保持停止，避免两个实例同时写同一份数据。

## 配置与远程访问

| 配置 | 默认行为 |
| --- | --- |
| `ERP_DATA_FILE` | Node 使用 `data/state.json`，容器使用 `/app/data/state.json`。服务取其父目录存放多用户数据，只复制这个文件无法恢复整个服务。 |
| `ERP_SESSION_TTL_DAYS` | 默认 7 天，仓库中的 Compose 设为 30 天 |
| `ERP_STORAGE` | 默认 `json`，可选 `mysql`。管理界面保存的 `storage-config.json` 优先于环境变量。切换存储时使用应用内迁移流程。 |
| `ERP_CARD_VAULT_ORIGIN` | 可指定完整卡号访问所需的 HTTPS 来源，如 `https://erp.example.com`。通过 Docker 端口转发的请求可能无法通过本机来源校验。 |
| `EPIC_CLIENT_SECRET` | 可选，仅用于 Epic 游戏库授权。无需此功能可留空。 |

Compose 只会将配置中声明的环境变量传入容器。Node 直接启动时请在进程环境中设置变量。启用外部模型、云端同步或通知服务前，先核对将发送的内容和接收方。

需要跨设备使用时，先关闭注册，再由同机 HTTPS 反向代理转发整个站点，保留本机端口绑定。以下片段用于直接接收客户端连接且已配置证书的 Nginx 站点。

```nginx
location / {
    proxy_pass http://127.0.0.1:4173;
    proxy_set_header Host $http_host;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Proto $scheme;
    client_max_body_size 32m;
}
```

## 排障

| 现象 | 先检查 |
| --- | --- |
| 页面打不开 | 用 `curl` 检查健康接口。Docker 查看 `docker logs --tail 50 personal-erp`。端口冲突时将映射改为 `127.0.0.1:4180:4173`，浏览器改用 4180。 |
| 旧账本看起来变空了 | 暂停录入，核对原登录账号、卷名、Compose 项目名、数据目录和存储类型。先找回原挂载，再考虑恢复。 |
| 登录后反复跳回登录页 | 核对访问域名和协议，确认代理转发了 `/api/`、Cookie 和原始协议。 |
| Node 找不到 `node:sqlite` | 运行 `node -v`，换用支持该模块的版本后重新安装依赖。 |

[返回中文首页](../README.zh-CN.md) · [HTTP API](API.md) · [报告安全问题](../SECURITY.md)

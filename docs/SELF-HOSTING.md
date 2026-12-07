# 自托管指南

## 部署方式

### Docker Compose（推荐）

```bash
git clone https://github.com/LceAn/personal-erp.git
cd personal-erp
docker compose up -d
```

默认监听 `0.0.0.0:4173`，数据保存在 `erp-data` 卷。

想用宿主机目录存放数据（方便备份），改 `docker-compose.yml`：

```yaml
volumes:
  - ./data:/app/data
```

只想让本机访问，把端口映射改成 `127.0.0.1:4173:4173`。

### 从源码运行

```bash
npm ci --omit=dev
HOST=127.0.0.1 PORT=4173 node server/index.js
```

### 环境变量

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `HOST` | `0.0.0.0` | 监听地址，只想本机用改成 `127.0.0.1` |
| `PORT` | `4173` | 端口 |
| `ERP_DATA_FILE` | `data/state.json` | 数据文件；服务端按此路径的**目录**存放每个用户的数据 |
| `ERP_SESSION_TTL_DAYS` | `30` | 会话有效期（天） |
| `ERP_STORAGE` | `json` | 存储后端，可选 `mysql` |
| `ERP_REGISTRATION` | 开启 | 设为 `off` 关闭自助注册 |

## 数据与备份

- 每个用户一个文件：`data/state-<uid>.json`；会话在 `data/sessions.json`；账号在 `data/users.json`。
- 部分模块（模型调用记录、机器人活动）用 SQLite，也在 `data/` 下。
- 备份：

```bash
bash scripts/backup.sh data backups 14   # 保留最近 14 份
```

建议用 cron 每天跑一次，并把备份同步到另一台机器或对象存储。**备份文件和数据库不要放在同一块盘。**

## 反向代理

Nginx 示例：

```nginx
server {
  listen 443 ssl http2;
  server_name erp.example.com;

  ssl_certificate     /etc/letsencrypt/live/erp.example.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/erp.example.com/privkey.pem;

  client_max_body_size 32m;   # 账单与附件上传

  location / {
    proxy_pass http://127.0.0.1:4173;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

放在反代后面时建议把容器端口绑到 `127.0.0.1`，不要直接暴露 4173。

## 升级

```bash
git pull
docker compose up -d --build
```

升级前先备份 `data/`。数据结构变更会通过 `schemaVersion` 自动迁移，迁移是幂等的，但仍建议保留升级前的备份。

## 排障

| 现象 | 检查 |
| --- | --- |
| 页面能打开但提示「暂时无法读取账本」 | 后端没起来，或反代把 `/api` 拦了 |
| 登录后立刻退出 | 反向代理没有透传 Cookie，或 `X-Forwarded-Proto` 与实际协议不一致 |
| 数据目录为空 | `ERP_DATA_FILE` 指向的位置没有挂载进容器 |
| 探针大面积失败 | 需要先 `npx playwright install chromium`，且服务必须是带认证的真实后端（用 `npm run probe` 而不是静态预览） |

// 公开版帮助文档（由 scripts/sync-public.mjs 生成，请勿手改）。
// 私有仓库的版本由 scripts/build-wiki.mjs 从 wiki/ 生成，包含部署细节，不进公开仓库。
export const WIKI = {
  "generatedAt": "1970-01-01T00:00:00.000Z",
  "groups": [
    {
      "label": "概览",
      "pages": [
        {
          "title": "这个项目是什么",
          "id": "index",
          "html": "<h1>Personal ERP</h1><p>自托管的个人财务与生活管理面板：收支账本、预算、资产与负债、信用卡、订阅、手机号簿与网络拓扑，数据全部保存在你自己的机器上。</p><p>本页是应用内的简要说明，完整文档在仓库里：</p><ul><li><strong>README</strong> —— 功能概览与快速开始</li><li><strong>docs/SELF-HOSTING.md</strong> —— 部署、备份、升级与反向代理</li><li><strong>docs/API.md</strong> —— HTTP 接口</li><li><strong>docs/statement-import-rules.md</strong> —— 账单导入的字段映射与入账判定</li></ul><p>源码与问题反馈：github.com/LceAn/personal-erp</p>"
        }
      ]
    },
    {
      "label": "部署",
      "pages": [
        {
          "title": "用 Docker 运行",
          "id": "deploy",
          "html": "<h1>用 Docker 运行</h1><pre><code data-lang=\"bash\">docker run -d --name personal-erp \\\n  -p 4173:4173 \\\n  -v erp-data:/app/data \\\n  --restart unless-stopped \\\n  ghcr.io/lcean/personal-erp:latest</code></pre><p>打开 http://localhost:4173，首次访问注册管理员账号。数据保存在 <code>erp-data</code> 卷里。</p><p>也可以克隆仓库后 <code>docker compose up -d</code>；想自己构建镜像，把 compose 里的 <code>image:</code> 换成 <code>build: .</code>。</p><h2>只让本机访问</h2><p>把端口映射改成 <code>127.0.0.1:4173:4173</code>。需要外网访问时放在反向代理后面并启用 HTTPS。</p>"
        }
      ]
    },
    {
      "label": "数据",
      "pages": [
        {
          "title": "备份与恢复",
          "id": "backup",
          "html": "<h1>备份与恢复</h1><p>所有数据都在 <code>data/</code> 目录（或 Docker 卷）里：每个用户一个 <code>state-&lt;uid&gt;.json</code>，会话在 <code>sessions.json</code>，账号在 <code>users.json</code>。</p><h2>备份</h2><pre><code data-lang=\"bash\">bash scripts/backup.sh data backups 14</code></pre><p>建议用 cron 每天跑一次，并把备份同步到另一台机器。备份和数据不要放在同一块盘。</p><h2>恢复</h2><p>先停容器，把现状目录改名留底，再用备份覆盖，然后启动并检查 <code>/api/health</code> 返回 <code>ok:true</code>。</p>"
        }
      ]
    }
  ]
};

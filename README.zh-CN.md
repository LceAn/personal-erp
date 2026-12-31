# 家底册 · Personal ERP

[English](README.md)　·　**简体中文**　　[开始使用](#开始使用)　·　[升级与备份](docs/SELF-HOSTING.md#升级与回退)　·　[让 AI 帮忙](docs/AI.md)　·　[开发指南](AGENTS.md)　·　[llms.txt](llms.txt)

**一个可以自己部署的家庭账本。** 记一笔午餐钱，月底看看餐饮花了多少，年底还能从图表点回那天的流水。信用卡还款、会员续费和旅行开销也可以一起管。

[![最新版本](https://img.shields.io/github/v/release/LceAn/personal-erp)](https://github.com/LceAn/personal-erp/releases/latest)
[![测试](https://github.com/LceAn/personal-erp/actions/workflows/ci.yml/badge.svg)](https://github.com/LceAn/personal-erp/actions/workflows/ci.yml)
[![Docker](https://github.com/LceAn/personal-erp/actions/workflows/docker.yml/badge.svg)](https://github.com/LceAn/personal-erp/actions/workflows/docker.yml)
[![许可 AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/year-dark.png">
  <img src="docs/screenshots/year.png" alt="年度回顾。左侧选中回顾，右侧显示月度收支对比、分类排行和查看月度回顾的入口。">
</picture>

*图中为虚构的示例家庭。新建账本没有示例流水。*

## 开始使用

装好 Docker 后，在准备存放账本的电脑上运行下面的命令。支持 Intel、AMD 和 ARM64 设备。**无需云账号、API 密钥或额外数据库。**

```bash
docker run -d --name personal-erp \
  -p 127.0.0.1:4173:4173 \
  -v erp-data:/app/data \
  --restart unless-stopped \
  ghcr.io/lcean/personal-erp:1.4.0
```

1. 在**同一台电脑**打开 <http://127.0.0.1:4173>。点 **创建账本**，填用户名和密码，点 **创建账户**。首位注册者是管理员。
2. 想先试一笔，点 **稍后设置**。已有历史账单，可以直接选 **导入已有账单**。
3. 建好所需账号后[关闭自助注册](docs/SELF-HOSTING.md#首次登录与关闭注册)。要用手机或从别处访问，请先配置 [HTTPS 反向代理](docs/SELF-HOSTING.md#配置与远程访问)。

用 [Docker Compose](docs/SELF-HOSTING.md#docker-compose) 或 [Node.js](docs/SELF-HOSTING.md#nodejs-源码) 也可以启动，选一种即可。已有实例请先[备份并升级](docs/SELF-HOSTING.md#升级与回退)。上面的命令使用 `erp-data` 卷，Compose 通常会在卷名上加项目前缀。

## 记下第一笔，再查回来

以一笔 **28 元的午餐** 为例。正式使用时请填真实发生的收支。

1. 打开 **收支与复盘 → 收支账本 → 记一笔**。手机上点底部的 **＋**。
2. 选 **支出**，金额填 `28`，用途填 `午餐`，分类选 **餐饮**。点 **选择付款账户 → 现金账户**，再点 **保存记录**。
3. 刷新后在收支账本搜索 `午餐`。应看到 **−¥28.00** 和对应的付款账户。再从 **全景日历** 点今天，核对同一笔记录。

现金账户的期初余额默认为零。准备长期用时，到 **账户与保障 → 账户明细** 核对起始余额。找不到某个入口，点 **全部功能** 搜索，或打开 **关于与指南 → 使用手册**。

## 你想做什么？

| 想做的事 | 在哪里操作 | 第一步 |
| --- | --- | --- |
| 搬入微信、支付宝或表格账单 | 设置 → 连接与自动化 → 数据导入 | 先导入小段明细，预览账户、重复项和余额变化。[查看文件格式](docs/statement-import-rules.md) |
| 看这个月还能花多少 | 收支与复盘 → 预算与分析 | 设月度预算，点开支出查看明细 |
| 记信用卡还款、管理续费 | 账户与保障 → 支付方式，或资产与设备 → 虚拟资产 | 登记账单日、还款日或续费时间，在待办与提醒中核对 |
| 看一趟旅行花了多少 | 兴趣与计划 → 旅行 | 新增行程和站点，关联已有支出，避免重复记账 |
| 回看过去一年 | 收支与复盘 → 回顾 | 选年度回顾，点某月的柱形查看当月收支，可导出 Markdown |
| 和家人一起用 | 管理控制台 | 默认每个账号独立，按需设置共享账本和只读或读写权限 |

> **已经填好今天的余额？** 补以前的账单时选「补录历史 → 保留余额」。如果手里是这批交易发生前的余额，选「追加流水」。两种方式对余额的影响见[导入规则](docs/statement-import-rules.md#选择操作)。

<p>
  <img src="docs/screenshots/trip.png" width="69%" alt="旅行工作台显示四个站点、路线及全程和当前站的开销">
  <img src="docs/screenshots/calendar-mobile.png" width="28%" alt="手机深色模式下的全景日历，逐日显示收支与行程">
</p>

## 数据在哪里？

- 这套 Web 应用由你自己运行。上面的 Docker 命令把数据留在 `erp-data` 卷里。**不要删除数据卷**。换机或升级前按[备份与恢复](docs/SELF-HOSTING.md#备份与恢复)保存整个服务，使用 MySQL 时还要备份数据库。
- 网页手动导入账单时，浏览器读取原文件，确认后的结构化记录交给你的服务器。地图、天气、汇率、封面、云盘、通知和云端模型等功能可能访问外部服务。可在 **关于与指南 → 离线与外连** 核对。
- 打不开页面，先看 [健康检查](http://127.0.0.1:4173/api/health) 是否有 `"ok":true`。升级后出现空账本，先停止录入，核对账号和原数据卷。[排障指南](docs/SELF-HOSTING.md#排障)

## 和 AI 一起用

| 目标 | 从这里开始 |
| --- | --- |
| 帮我在电脑上装好 | 把[部署提示词](docs/AI.md#帮我部署)交给助手。部署不需要读取账本 |
| 让外部助手帮我查账 | [创建只读令牌，连接 MCP 或 HTTP API](docs/AI.md#让助手只读查账)。只读仍能看到敏感数据 |
| 我想在网页里问问题 | 打开 **工作台助手**。要接入模型，去 **设置 → 连接与自动化 → AI 模型** |
| 请编程助手改项目 | 先读 [AGENTS.md](AGENTS.md)，再看[架构](docs/ARCHITECTURE.md)和[接口](docs/API.md) |

## 参与项目

公开版包含浏览器端、Node.js 服务、Docker 配置和测试。界面为简体中文，桌面和手机均可用浏览器访问。此仓库不提供原生客户端、小程序或独立的第三方连接器。

[贡献指南](CONTRIBUTING.md) · [反馈问题](https://github.com/LceAn/personal-erp/issues) · [私下报告安全问题](SECURITY.md)

采用 [AGPL-3.0-only](LICENSE)。如果你修改程序并通过网络提供给用户，请按许可证第 13 条向这些用户提供修改版对应源码。第三方资源见 [前端库](Web/vendor/)、[图标](Web/objects/LICENSE.txt)和[道具图署名](Web/props/CREDITS.txt)。

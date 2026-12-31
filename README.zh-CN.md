# 家底册 · Personal ERP

[English](README.md)　·　**简体中文**　　[开始使用](#开始使用) · [记第一笔](#记下第一笔再查回来) · [升级与备份](docs/SELF-HOSTING.md#升级与回退) · [让 AI 帮忙](#和-ai-一起用) · [开发指南](AGENTS.md) · [llms.txt](llms.txt)

**把家里的收支记在日历上。** 家底册是一个可以自己部署的家庭账本，手机和电脑都能用。你可以从一整年的开销查到某天的车票和午餐，也能沿着旅行路线算清全程花费。

[![最新版本](https://img.shields.io/github/v/release/LceAn/personal-erp)](https://github.com/LceAn/personal-erp/releases/latest) [![测试](https://github.com/LceAn/personal-erp/actions/workflows/ci.yml/badge.svg)](https://github.com/LceAn/personal-erp/actions/workflows/ci.yml) [![Docker](https://github.com/LceAn/personal-erp/actions/workflows/docker.yml/badge.svg)](https://github.com/LceAn/personal-erp/actions/workflows/docker.yml) [![许可 AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)

## 全景日历

[手机查账](#手机上查一天的账) · [旅行路线](#一趟旅行花了多少) · [资金流向](#这个月的钱去了哪里) · [年度回顾](#年度回顾)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/calendar-dark.webp">
  <img src="docs/screenshots/calendar.webp" alt="全景日历的地形视图。12 月 5 日支出 2,600 元，8 日收到工资，19 日被选中，右侧列出高铁和午餐两笔支出及冬日江南行程。">
</picture>

*图中是虚构的示例家庭。新账本没有预置流水。*

**哪天花得最多？** 日期格越高，当天的净支出越多。12 月最高的是 5 日，交了 2,600 元房租。橙色立柱代表收入，8 日那根是工资。

**哪天该还款？** 切到「平面」，就能看到信用卡还款日（21 日）正好赶上旅行（19 日至 22 日）。点「待办」单独核对到期事项，点「记录」查看已经入账的流水。

<details>
<summary><strong>看日历动图</strong>　从全年放大到 12 月，再切到平面月历</summary>

在「全年」点月份进入「地形」，再点某一天看明细。也可以直接切到「平面」。浏览器不支持立体显示时会自动使用平面月历。

<p align="center">
  <img src="docs/screenshots/calendar-tour.webp" width="640" alt="全景日历操作演示。全年十二个月的地形放大到十二月，随后铺平成月历，19 日到 22 日出现橙色行程条。">
</p>

</details>

### 手机上查一天的账

**19 日的 273 元花在哪儿了？** 在全景日历点 **19 日 → 查看当天流水**，收支账本会自动筛到这一天。高铁票 178 元，午餐 95 元，都用「旅行储蓄」支付。如果还有漏记的开销，回到当天点 **记支出**，日期已经填好。

<p align="center">
  <img src="docs/screenshots/calendar-mobile.png" width="31%" alt="第一步，在手机平面月历选中 12 月 19 日，当日支出 273 元。">
  <img src="docs/screenshots/day-mobile.webp" width="31%" alt="第二步，当天详情列出高铁和午餐，点查看当天流水。">
  <img src="docs/screenshots/ledger-mobile.webp" width="31%" alt="第三步，收支账本已按 12 月 19 日筛选，显示从旅行储蓄支付的两笔流水。">
</p>

### 一趟旅行花了多少

回到 19 日，点 **档案与行程 → 冬日江南**，就能沿着地图从上海一路看到杭州、绍兴和宁波。上海这一站花了 **273 元**，四天四站一共 **1,091 元**。车票和午餐已经记过账？选中站点，点 **关联已有支出**，就能把它们算进行程，不用再记一次。

![冬日江南的四站路线图。左侧选中第一站上海，右下角对照本站两笔开销和全程五笔开销。](docs/screenshots/trip.png)

### 这个月的钱去了哪里

打开 **收支与复盘 → 预算与分析 → 收支分析 → 资金流向**。从左往右看，12 月工资和兼职合计 **13,450 元**，支出 **6,235.70 元**，橙色的部分是留下的 **7,214.30 元**。点一条分支就能看明细。

![12 月资金流向图。左侧是工资和兼职，右侧分为结余、住房、餐饮、交通、日用和旅行等。](docs/screenshots/money-flow.webp)

**为什么图里的「旅行」只有 508 元？** 这是民宿那一笔。车票归交通，午餐归餐饮。想知道这个月吃饭花了多少，看餐饮分类。想知道这趟旅行花了多少，看行程总额。

<details>
<summary><strong>财务总览</strong>　为什么收支结余和现金净变动不一样？</summary>

刷信用卡时记下消费，还款时现金才从还款账户转出。同一笔消费只算一次。打开 **财务总览** 可以分别核对收支结余和现金净变动，再看资产、负债和近 90 天的净资产走势。

![财务总览分列本月结余 7,214.30 元和现金净变动 7,172.10 元，下方是净资产走势和资产负债明细。](docs/screenshots/overview.webp)

</details>

### 年度回顾

这一年记了 **381 笔**，哪个月花得最多？在 **收支与复盘 → 回顾 → 年度回顾** 里，选中净支出最高的 **2 月**，点 **查看月度回顾**，就能接着查那个月的钱花在了哪里。还可以写几句话，把回顾导出为 Markdown。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/year-dark.png">
  <img src="docs/screenshots/year.png" alt="年度回顾显示 12 个月的收入、净支出及分类排行。已选中净支出最高的 2 月，下方提供查看月度回顾的入口。">
</picture>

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

1. 打开 **收支与复盘 → 收支账本 → 记一笔**。手机上先点底部 **账本**，再点 **＋**。
2. 选 **支出**，金额填 `28`，用途填 `午餐`，分类选 **餐饮**。点 **选择付款账户 → 现金账户**，再点 **保存记录**。
3. 刷新后在 **搜索流水** 里输入 `午餐`，核对 **−¥28.00** 和 **现金账户**。
4. 打开 **全景日历 → 平面**，点今天的日期格，就能看到同一笔午餐。手机上先点底部 **日常**。

现金账户的期初余额默认为零。准备长期用时，到 **账户与保障 → 账户明细** 核对起始余额。找不到某个入口，点 **全部功能** 搜索，或打开 **关于与指南 → 使用手册**。

<details>
<summary>对照手机截图 · 记一笔、搜索流水、在日历里核对</summary>

<p align="center">
  <img src="docs/screenshots/first-lunch.webp" width="31%" alt="在记支出表单填入 28 元、午餐、餐饮，选择现金账户，点保存记录。">
  <img src="docs/screenshots/first-search.webp" width="31%" alt="在收支账本搜索午餐，只有一笔 28 元的现金支出。">
  <img src="docs/screenshots/first-calendar.webp" width="31%" alt="在全景日历点今天的日期格，午餐出现在当日收支中。">
</p>

</details>

## 常用功能速查

| 想做的事 | 在哪里操作 | 第一步 |
| --- | --- | --- |
| 搬入微信、支付宝或表格账单 | 设置 → 连接与自动化 → 数据导入 | 先导入小段明细，预览账户、重复项和余额变化。[查看文件格式](docs/statement-import-rules.md) |
| 看这个月还能花多少 | 收支与复盘 → 预算与分析 | 设月度预算，点开支出查看明细 |
| 记信用卡还款、管理续费 | 账户与保障 → 支付方式，或资产与设备 → 虚拟资产 | 登记账单日、还款日或续费时间，在待办与提醒中核对 |
| 看一趟旅行花了多少 | 兴趣与计划 → 旅行 | 新增行程和站点，关联已有支出，避免重复记账 |
| 回看过去一年 | 收支与复盘 → 回顾 | 选年度回顾，点某月的柱形查看当月收支，可导出 Markdown |
| 和家人一起用 | 管理控制台 | 默认每个账号独立，按需设置共享账本和只读或读写权限 |

> **已经填好今天的余额？** 补以前的账单时选「补录历史 → 保留余额」。如果手里是这批交易发生前的余额，选「追加流水」。两种方式对余额的影响见[导入规则](docs/statement-import-rules.md#选择操作)。

同一平台的同一单号出现不同金额或收支方向时，整组暂停入账。跨平台同日同额、商户相同的收支默认不勾选。点「下载筛选内待核对」可一次核对所有页的原始行号和原因。

## 数据在哪里？

- 这套 Web 应用由你自己运行。上面的 Docker 命令把数据留在 `erp-data` 卷里。**不要删除数据卷**。换机或升级前按[备份与恢复](docs/SELF-HOSTING.md#备份与恢复)保存整个服务，使用 MySQL 时还要备份数据库。
- 网页手动导入账单时，浏览器读取原文件，确认后的结构化记录交给你的服务器。地图、天气、汇率、封面、云盘、通知和云端模型等功能可能访问外部服务。可在 **关于与指南 → 离线与外连** 核对。
- 打不开页面，先看 [健康检查](http://127.0.0.1:4173/api/health) 是否有 `"ok":true`。升级后出现空账本，先停止录入，核对账号和原数据卷。[排障指南](docs/SELF-HOSTING.md#排障)

## 和 AI 一起用

先选任务。只想安装，给助手公开文档就够了。查账需要单独授权，密钥留在客户端的密钥管理器里。

| 目标 | 从这里开始 |
| --- | --- |
| 帮我在电脑上装好 | 把[部署提示词](docs/AI.md#帮我部署)交给助手。部署不需要读取账本 |
| 让外部助手帮我查账 | [创建只读令牌，连接 MCP 或 HTTP API](docs/AI.md#让助手只读查账)。只读仍能看到敏感数据 |
| 我想在网页里问问题 | 打开 **工作台助手**。要接入模型，去 **设置 → 连接与自动化 → AI 模型** |
| 请编程助手改项目 | 先读 [AGENTS.md](AGENTS.md)，再看[架构](docs/ARCHITECTURE.md)和[接口](docs/API.md) |

连好只读 MCP 客户端后，可以把这段话发给助手。

> 先检查权限，确认只有读取权限且提供 `month_summary` 工具。按北京时间取最近两个完整自然月的汇总，用表格列出每月收入、支出和结余，算出结余增加或减少了多少。只查汇总，不读取单笔流水，不修改账本。权限或工具不符就停下来告诉我。

## 参与项目

公开版包含浏览器端、Node.js 服务、Docker 配置和测试。界面为简体中文，桌面和手机均可用浏览器访问。此仓库不提供原生客户端、小程序或独立的第三方连接器。

[贡献指南](CONTRIBUTING.md) · [反馈问题](https://github.com/LceAn/personal-erp/issues) · [私下报告安全问题](SECURITY.md)

采用 [AGPL-3.0-only](LICENSE)。如果你修改程序并通过网络提供给用户，请按许可证第 13 条向这些用户提供修改版对应源码。第三方资源见 [前端库](Web/vendor/)、[图标](Web/objects/LICENSE.txt)和[道具图署名](Web/props/CREDITS.txt)。

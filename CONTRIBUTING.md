# 贡献指南

感谢愿意帮忙。这个项目是个人自托管工具，优先保证**数据正确**与**可回退**，其次才是功能数量。

## 开发环境

- Node.js 22.13+，推荐最新 22.x（使用内置 `node:sqlite`）。先阅读 [开发与测试指南](AGENTS.md)
- 浏览器回归测试需要 `playwright-core` 与 Chromium：`npx playwright-core install chromium --only-shell`

```bash
npm ci
HOST=127.0.0.1 ERP_DATA_FILE="$(mktemp -d)/state.json" npm start  # 在独立终端运行
npm run test:all   # 领域模型 + 接口
npm run probe      # 浏览器交互回归
```

只跑部分探针：

```bash
PROBE_ONLY=network,phones npm run probe
```

## 提交前

1. `npm run test:all` 必须全绿。
2. 改了界面或交互，补一条 `scripts/probe-*.mjs` 断言，并跑一次 `PROBE_ONLY=<你的模块> npm run probe`。
3. 改了领域模型（`Web/model.js` 或 `Web/life-model.js`），同步更新 `docs/ARCHITECTURE.md`。
4. 新增依赖要有理由。前端目前**使用原生 ES 模块，直接加载，无需构建**，请尽量保持。

## 代码风格

- 前端是原生 ES 模块，不用框架；样式按功能拆分，通用变量见 `Web/tokens.css`，优先使用 `:root` 里的设计 token（间距、字号、圆角、层级）。
- 注释写「为什么」，不写「是什么」：如果一段代码看起来可以简化，注释里应当解释它为什么不能简化。
- 中英文混排时，中文与数字 / 英文之间留空格。

## 数据与隐私

- **不要**提交任何真实账本、账号、IP、Cookie、密钥。
- 测试数据一律用合成值（示例账号、示例号码、`192.168.1.x` 这类通用地址）。
- 请用 `npm run probe` 自动创建隔离的示例账本。`POST /api/reset` 会覆盖账本，禁止在已有实例上运行。

## 提 Issue

请说明：

- 版本号（设置页底部或关于页可见）
- 复现步骤（哪个视图、点了什么）
- 期望结果与实际结果
- 如果是界面问题，附截图；如果是数据问题，说明数据形态（**不要贴真实金额与账号**）

## Pull Request

- 一个 PR 只做一件事，标题写清楚改了什么、为什么。
- 涉及界面改动请附前后对比截图。
- 涉及数据结构的改动，请说明老数据如何兼容（这个项目有真实用户，不能破坏已有账本）。

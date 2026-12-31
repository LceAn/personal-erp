// 启动健康探针：每个视图整页加载后断言「零 pageerror + 目标视图已激活 + boot 真正跑完」。
//
// 缘起：`$("#export-repayment-csv").addEventListener` 绑定了 renderCardBilling()
// 动态渲染的元素，顶层执行时元素还不存在 → TypeError 把 app.js 顶层连同 boot
// 一起炸掉。症状是所有视图都停在静态骨架、同步徽章永远"正在读取数据"，
// 而单测全绿（node --test 不进浏览器）。这个探针就是防它复发的。
//
// 视图清单直接从 index.html 解析 `id="view-*"`，增删视图无需同步本文件。
//
// 用法：先起静态服务，再运行（默认 4173；静态预览被真实后端占用时用
//   PREVIEW_BASE=http://127.0.0.1:4174 python3 -m http.server 4174 --directory Web
//   PREVIEW_BASE=http://127.0.0.1:4174 node scripts/probe-boot.mjs）
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("./lib/probe-chromium.cjs");

const BASE = process.env.PREVIEW_BASE || "http://127.0.0.1:4173";
const EXECUTABLE = process.env.CHROMIUM_PATH;

const html = await (await fetch(`${BASE}/index.html`)).text();
const routes = [...html.matchAll(/id="view-([a-z-]+)"/g)].map((match) => match[1]);
if (!routes.length) {
  console.error("✗ 没有从 index.html 解析到任何 view-* 路由，检查正则或服务是否可用");
  process.exit(1);
}

const browser = await chromium.launch({ executablePath: EXECUTABLE });
const page = await browser.newPage({ viewport: { width: 1440, height: 1200 } });

const results = [];
const check = (name, pass, detail = "") => {
  results.push({ name, pass });
  console.log(`${pass ? "✓" : "✗"} ${name}${detail ? `  — ${detail}` : ""}`);
};

let pageErrors = [];
let consoleErrors = [];
let failedResources = [];
page.on("requestfailed", request => {
  const url = new URL(request.url());
  if (url.origin !== new URL(BASE).origin) return;
  failedResources.push(url.pathname+" "+request.failure()?.errorText);
});
let apiNotFound = 0;
let promptRequests = [];
page.on("pageerror", (error) => pageErrors.push(error.message));
page.on("console", (message) => { if (message.type() === "error") consoleErrors.push(message.text()); });
page.on("response", (response) => {
  const url = new URL(response.url());
  if (response.status() >= 400 && url.origin === new URL(BASE).origin) {
    failedResources.push(url.pathname+" "+response.status());
  }
  if (response.status() === 404 && /\/api\//.test(response.url())) apiNotFound += 1;
});
page.on("request", (request) => {
  if (request.url().includes("/api/prompts")) promptRequests.push(request.url());
});
// 静态预览下 /api/* 的 404 是预期（无后端，前端退回示例账本），且这类
// console error 的文本里不含 URL，只能用「该次加载里确实出现过 api 404」来豁免。
const isExpectedApi404 = () => apiNotFound > 0 && consoleErrors.every((text) => /Failed to load resource.*404/.test(text));

// hash 路由只在启动时读一次；换视图必须整页重载。
async function fresh(hash) {
  pageErrors = [];
  consoleErrors = [];
  apiNotFound = 0;
  await page.goto("about:blank");
  failedResources = [];
  try {
    await page.goto(`${BASE}/index.html#${hash}`, { waitUntil: "networkidle" });
    await page.waitForSelector('#workspace[data-ledger-status="ready"]',{timeout:8000});
    await page.waitForSelector('#view-'+hash.split('?')[0]+'.active',{timeout:5000});
  } catch (error) {
    const status = await page.evaluate(() => document.querySelector("#workspace")?.dataset.ledgerStatus).catch(() => "");
    console.error("Boot failed", hash, { status, failedResources: failedResources.slice(-8),
      pageErrors: pageErrors.length, consoleErrors: consoleErrors.length });
    await browser.close();
    throw error;
  }
}

for (const route of routes) {
  await fresh(route);
  const snapshot = await page.evaluate(() => {
    const active = [...document.querySelectorAll(".view.active")].map((view) => view.id);
    const sync = document.querySelector("#workspace")?.dataset.ledgerStatus || "";
    // 「记一笔」在任何一页都只能有一个可见入口：关于页曾把页内工具条
    // （含一个 data-open-log）提升到顶栏，撞上右侧主按钮，一屏出现两个。
    const visible = (el) => {
      const cs = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      return cs.display !== "none" && cs.visibility !== "hidden" && box.width > 0 && box.height > 0;
    };
    const logEntries = [...document.querySelectorAll("[data-open-log]")].filter(visible).length;
    return { active, sync, logEntries, bodyAuth: document.body.classList.contains("auth-active") };
  });
  check(`#${route} 无 pageerror`, pageErrors.length === 0, pageErrors.join(" | ").slice(0, 160));
  check(`#${route} 无非预期 console error`, isExpectedApi404() ? true : consoleErrors.length === 0, consoleErrors.join(" | ").slice(0, 160));
  check(`#${route} 恰好激活 view-${route}`, snapshot.active.length === 1 && snapshot.active[0] === `view-${route}`, `实际: ${snapshot.active.join(",") || "无"}`);
  check(`#${route} boot 已完成`, snapshot.sync === "ready"&&!snapshot.bodyAuth, `徽章: ${snapshot.sync}`);
  check(`#${route}「记一笔」入口不超过一个`, snapshot.logEntries <= 1, `${snapshot.logEntries} 个可见入口`);
}

// 关键交互冒烟：记账/档案两个弹窗是调用渲染函数最密集的路径，缺一个函数定义
// 就会在这里 ReferenceError（reorderRecentCategories 就是这样炸的 —— 当时
// 启动探针全绿，因为崩在「打开弹窗」而不是「加载页面」）。
promptRequests = [];
await fresh("dashboard");
const promptsDayOK = promptRequests.length > 0 && promptRequests.every(url=>/days=\d+/.test(url));
check("prompts 请求带合法 days 参数", promptsDayOK, promptRequests[0] || "未发出请求");

// 裸 n / c 都是「记一笔」（c 是别名，probe-shortcuts 有断言），档案弹窗要从资产页入口开。
await fresh("dashboard");
await page.keyboard.press("n");
await page.waitForTimeout(500);
const logDialog = await page.evaluate(() => {
  const el = document.querySelector("#log-dialog");
  return { open: Boolean(el?.open), options: el ? el.querySelectorAll("select option").length : 0 };
});
check("按 n 打开记账弹窗", logDialog.open);
check("记账弹窗渲染无 pageerror", pageErrors.length === 0, pageErrors.join(" | ").slice(0, 160));
check("记账弹窗渲染出完整表单", logDialog.options > 0, `${logDialog.options} 个下拉选项`);
await page.keyboard.press("Escape");
await page.waitForTimeout(250);

// 档案弹窗没有常驻快捷键入口：`data-create-record` 只在空态出现。
// 资产页改成「总览 / 账户与负债 / 实物资产 …」分区后，「编辑」按钮只在
// 对应分区里可见（总览页里 4 个按钮全是 0 高的隐藏节点）。所以先切到
// 「账户与负债」，再点第一个**可见**的编辑按钮——直接 page.$ 会拿到隐藏节点，
// click() 会 30 秒超时并让整个探针崩溃（此前就是这样挂掉的）。
await fresh("assets?tab=accounts");
await page.waitForTimeout(400);
const editClicked = await page.evaluate(() => {
  const button = [...document.querySelectorAll("[data-edit-record]")].find((el) => el.getBoundingClientRect().height > 0);
  if (!button) return false;
  button.click();
  return true;
});
if (!editClicked) console.log("  （资产页没有可见的编辑入口，跳过）");
await page.waitForTimeout(500);
const recordDialog = await page.evaluate(() => {
  const el = document.querySelector("#record-dialog");
  return { open: Boolean(el?.open), options: el ? el.querySelectorAll("select option").length : 0 };
});
check("资产页编辑入口打开档案弹窗", recordDialog.open);
check("档案弹窗渲染无 pageerror", pageErrors.length === 0, pageErrors.join(" | ").slice(0, 160));
check("档案弹窗渲染出完整表单", recordDialog.options > 0, `${recordDialog.options} 个下拉选项`);

// Fail a real module request on a separate page. A hard failure must leave a
// usable button, while a transient error may reload only the unopened app.
const startup=await browser.newPage({serviceWorkers:'block',locale:'en-US'});
startup.setDefaultTimeout(10000);
await startup.addInitScript(()=>localStorage.setItem('jiadice.language','en'));
let attempts=0,interruptions=1;
await startup.route('**/entry-language.js?*',route=>{
  attempts++;
  return attempts<=interruptions?route.abort('failed'):route.continue();
});
const startURL=BASE+'/index.html#dashboard?month=2026-07';
await startup.goto(startURL);
const ready='#workspace[data-ledger-status="ready"]';
await startup.waitForSelector(ready);
check('模块中断后只自动重载一次，保留页面地址',attempts===2&&startup.url()===startURL);
await startup.keyboard.press('n');
await startup.locator('#log-title').fill('Unsubmitted');
await startup.locator('script[type="module"]').dispatchEvent('error');
await startup.waitForTimeout(950);
check('填写表单时资源错误不会刷新页面',attempts===2&&await startup.locator('#log-title').inputValue()==='Unsubmitted');
await startup.keyboard.press('Escape');
interruptions=4;
await startup.reload();
await startup.waitForSelector('#startup-retry:visible');
await startup.waitForTimeout(950);
check('连续两次失败后显示英文手动重试，不循环刷新',attempts===4&&await startup.locator('#startup-retry').innerText()==='Reload');
await startup.locator('#startup-retry').click();
await startup.waitForSelector(ready);
check('手动重载成功后恢复应用',attempts===5);
await startup.context().close();

await browser.close();
const failed = results.filter((item) => !item.pass).length;
console.log(`\n${results.length - failed}/${results.length} 通过`);
process.exit(failed ? 1 : 0);

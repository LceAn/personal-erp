// 弹窗全量冒烟：每个 <dialog> 都打开一次，断言「打开了 + 期间零 pageerror」。
//
// 为什么要单独一个探针：启动类探针只覆盖「页面加载」这条路径，而渲染函数最密的
// 地方是弹窗——缺一个函数定义、少一个字段，崩的都是「点开的那一刻」而不是刷新页面。
// 历史上 reorderRecentCategories 就是这样躲过启动探针的。
//
// 用法：node scripts/probe-dialogs.mjs（默认 http://127.0.0.1:4173）
//   PREVIEW_BASE=http://127.0.0.1:4174 node scripts/probe-dialogs.mjs
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("./lib/probe-chromium.cjs");

const BASE = process.env.PREVIEW_BASE || "http://127.0.0.1:4173";
const EXECUTABLE = process.env.CHROMIUM_PATH;

const browser = await chromium.launch({ executablePath: EXECUTABLE });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });

const results = [];
const check = (name, pass, detail = "") => {
  results.push({ name, pass });
  console.log(`${pass ? "✓" : "✗"} ${name}${detail ? `  — ${detail}` : ""}`);
};

let pageErrors = [];
page.on("pageerror", (error) => pageErrors.push(error.message));

async function fresh(hash) {
  pageErrors = [];
  await page.goto("about:blank");
  await page.goto(`${BASE}/index.html#${hash}`, { waitUntil: "networkidle" });
  await page.waitForSelector('#workspace[data-ledger-status="ready"]');
  await page.waitForSelector('#view-'+hash.split('?')[0]+'.active');
}

const isOpen = (selector) => page.evaluate((sel) => Boolean(document.querySelector(sel)?.open), selector);
const closeAll = async () => {
  await page.keyboard.press("Escape");
  await page.waitForTimeout(250);
};

// 动态渲染的按钮常有多个副本（隐藏的面板里也有），只点可见的那个；
// Playwright 的 click() 会因为不可见直接超时。
const clickFirst = (selector) => page.evaluate((sel) => {
  const el = [...document.querySelectorAll(sel)].find((item) => item.offsetWidth || item.offsetHeight);
  if (!el) return false;
  el.click();
  return true;
}, selector);

// [名称, 路由, 选择器（或快捷键）, 断言的 dialog]
const CASES = [
  ["记账弹窗", "dashboard", "#kind-picker", "#log-dialog"],
  ["档案弹窗", "assets?tab=accounts", "[data-edit-record]", "#record-dialog"],
  ["卡片弹窗", "cards-manage", "[data-view-primary][data-new-credit-card]", "#card-dialog"],
  ["日志详情", "logs", "#all-logs [data-log-id]", "#detail-dialog"],
  ["账户流水", "assets?tab=accounts", "[data-account-ledger]", "#account-ledger-dialog"],
  ["单卡分析", "cards-manage", "[data-card-analytics]", "#card-analytics-dialog"],
  ["组合健康报告", "cards-strategy", "#portfolio-health-cta", "#portfolio-health-dialog"],
  ["标签管理", "logs", "[data-open-tag-manager]", "#tag-manager-dialog"],
  ["净资产目标", "dashboard", "#set-goal", "#goal-dialog"],
  ["命令面板", "dashboard", "Control+k", "#command-palette"],
];

for (const [name, route, trigger, dialog, assetTab] of CASES) {
  await fresh(route);
  if (assetTab) {
    await page.evaluate((tab) => document.querySelector(`[data-asset-tab="${tab}"]`)?.click(), assetTab);
    await page.waitForTimeout(400);
  }
  if (trigger === "[data-open-tag-manager]") await page.click("#log-filter-toggle");
  if (trigger === "Control+k") await page.keyboard.press(trigger);
  else if (trigger === "#kind-picker") await page.keyboard.press("n");
  else await clickFirst(trigger);
  await page.locator(dialog+'[open]').waitFor({state:'visible',timeout:4000}).catch(()=>{});
  const open = await isOpen(dialog);
  check(`${name}打开`, open, dialog);
  check(`${name}渲染零 pageerror`, pageErrors.length === 0, pageErrors.join(" | ").slice(0, 160));
  if (open) {
    const filled = await page.evaluate((sel) => {
      const el = document.querySelector(sel);
      if (!el) return 0;
      return el.querySelectorAll("input, select, button, dd, li, p").length;
    }, dialog);
    check(`${name}有内容`, filled > 0, `${filled} 个可交互/文本节点`);
  }
  await closeAll();
}

await browser.close();
const failed = results.filter((item) => !item.pass).length;
console.log(`\n${results.length - failed}/${results.length} 通过`);
process.exit(failed ? 1 : 0);

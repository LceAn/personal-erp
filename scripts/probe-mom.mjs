// 验证四张指标卡的「较上月末」变动率：先往本机账本注入两笔本月流水，
// 再看卡片右上角是否变成带箭头与方向色的百分比。
// 用法：node scripts/probe-mom.mjs
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("./lib/probe-chromium.cjs");

const BASE = process.env.PREVIEW_BASE || "http://127.0.0.1:4173";
const EXECUTABLE = process.env.CHROMIUM_PATH;
const STATE_KEY = "personal-erp.web.v1:guest";

const browser = await chromium.launch({ executablePath: EXECUTABLE });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();

const readMetrics = () => page.evaluate(() => [...document.querySelectorAll("#asset-metrics .metric")].map((card) => {
  const change = card.querySelector(".metric-change");
  return {
    label: card.querySelector(".metric-label").textContent,
    value: card.querySelector(".metric-value").textContent,
    change: change.textContent,
    tone: change.className.replace("metric-change", "").trim(),
    title: change.title,
  };
}));

const show = (title, rows) => {
  console.log(`\n${title}`);
  for (const row of rows) console.log(`  ${row.label.padEnd(7)} ${row.value.padStart(8)}   右上角: ${row.change.padEnd(8)} ${row.tone || "（中性）"}`);
};

async function open() {
  await page.goto("about:blank");
  await page.goto(`${BASE}/index.html#dashboard`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(900);
}

// 1. 基线：种子数据只有 6 月流水，上月末与当前应当持平。
await open();
show("基线（无本月流水）", await readMetrics());

// 2. 注入本月流水：现金 +3,000，信用卡消费 +1,000（负债上升）。
const injected = await page.evaluate(async ({ key }) => {
  const model = await import("./model.js");
  let state = model.seededState();
  state = model.applyLog(state, { kind: "income", amount: 3_000, accountID: "cmb_debit", title: "临时收入", occurredAt: new Date().toISOString() });
  state = model.applyLog(state, { kind: "expense", amount: 1_000, accountID: "cmb_credit_main", title: "临时消费", occurredAt: new Date().toISOString() });
  localStorage.setItem(key, JSON.stringify(state));
  return state.logs.length;
}, { key: STATE_KEY });

await open();
const after = await readMetrics();
show(`注入 2 笔本月流水后（共 ${injected} 条）`, after);

// 3. 断言方向语义：资产增加应为绿，负债增加应为红。
const cash = after.find((row) => row.label === "现金账户");
const debt = after.find((row) => row.label === "总负债");
const arrow = (row) => (row.change.startsWith("↑") ? "↑" : row.change.startsWith("↓") ? "↓" : row.change);
console.log("\n方向语义检查：");
console.log(`  现金账户 ${arrow(cash)}  → 期望绿色：${cash.tone === "tone-green" ? "是" : `否（${cash.tone || "中性"}）`}`);
console.log(`  总负债   ${arrow(debt)}  → 期望红色：${debt.tone === "tone-red" ? "是" : `否（${debt.tone || "中性"}）`}`);
console.log(`  现金卡片 title：${cash.title}`);

await browser.close();

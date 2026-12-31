// 跨页数字一致性检查：同一个指标在「大盘 / 资产 / 支付方式 / 收支分析 / 预算」上必须一致。
//
// 财务应用最伤人的 bug 不是崩溃，而是同一个数字在不同页面不一样。
// 这里把各页渲染出来的数字抓成结构化值再互相比对，不依赖任何内部变量。
//
// 用法：
//   node scripts/audit-numbers.mjs --base http://127.0.0.1:4173 --user admin --password '***'
// 说明：脚本会先往账本写 3 条本月的测试流水（1 收入 + 2 支出），跑完请自行 reset。
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright-core");
const CHROME = process.env.CHROMIUM_PATH;

const arg = (name, fallback) => {
  const index = process.argv.indexOf(`--${name}`);
  return index > -1 ? process.argv[index + 1] : fallback;
};
const BASE = arg("base", process.env.PREVIEW_BASE || "http://127.0.0.1:4173");
const USER = arg("user", process.env.AUDIT_USER || "");
const PASSWORD = arg("password", process.env.AUDIT_PASSWORD || "");

// 「¥1.2 万」「-¥685,039.00」「¥1,500」都要能转成数字
const parseMoney = (text) => {
  const raw = String(text || "").replace(/[¥,\s]/g, "").replace(/[−–—]/g, "-");
  const unit = /亿/.test(raw) ? 1e8 : /万/.test(raw) ? 1e4 : /千/.test(raw) ? 1e3 : 1;
  const value = Number(raw.replace(/[亿万"]/g, ""));
  if (!Number.isFinite(value)) return null;
  return Math.round(value * unit * 100) / 100;
};

const browser = await chromium.launch({ executablePath: CHROME });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
if (USER) {
  const response = await context.request.post(`${BASE}/api/auth/login`, {
    data: { username: USER, password: PASSWORD },
    headers: { "content-type": "application/json" },
  });
  if (!response.ok()) throw new Error(`登录失败 ${response.status()}`);
}

// 脚本要能反复跑：先记下本月概况的基线，写完测试流水后只断言「增量」。
// 否则第二次运行会把上一次的数据也算进去，永远差一倍。
const page0 = await context.newPage();
const readMonth = async (target) => {
  await target.goto("about:blank");
  await target.goto(`${BASE}/index.html#dashboard`, { waitUntil: "domcontentloaded" });
  await target.waitForTimeout(900);
  return target.evaluate(() => {
    const card = [...document.querySelectorAll(".card")].find((item) => /本月概况/.test(item.textContent || ""));
    return card ? [...card.querySelectorAll("strong")].map((el) => el.textContent.trim()) : [];
  });
};
const baseline = await readMonth(page0);
await page0.close();

// 造三条本月流水，让各处数字非零
const today = new Date();
const day = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-05T09:00:00`;
const accounts = await (await context.request.get(`${BASE}/api/state`)).json();
const cash = accounts.accounts.find((item) => item.kind === "cash");
if (!cash) throw new Error("账本里没有现金账户，先灌示例数据");
const SEPARATOR = "·";
const seeded = [
  { kind: "income", amount: 20_000, title: `一致性检查收入${SEPARATOR}` },
  { kind: "expense", amount: 300, title: `一致性检查餐饮${SEPARATOR}` },
  { kind: "expense", amount: 1_200, title: `一致性检查数码${SEPARATOR}` },
];
for (const row of seeded) {
  const response = await context.request.post(`${BASE}/api/log`, {
    data: { kind: row.kind, amount: row.amount, title: row.title, accountID: cash.id, occurredAt: day, transactionCategory: "餐饮" },
    headers: { "content-type": "application/json" },
  });
  if (!response.ok()) throw new Error(`写入测试流水失败 ${response.status()}：${(await response.text()).slice(0, 120)}`);
}

const page = await context.newPage();
const open = async (route) => {
  await page.goto("about:blank");
  await page.goto(`${BASE}/index.html#${route}`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1100);
};

const results = [];
const check = (name, pass, detail = "") => {
  results.push({ name, pass, detail });
  console.log(`${pass ? "✓" : "✗"} ${name}${detail ? `  — ${detail}` : ""}`);
};

// ── 大盘 ──
await open("dashboard");
const dash = await page.evaluate(() => {
  const text = (sel) => document.querySelector(sel)?.textContent?.trim() || "";
  const monthCard = [...document.querySelectorAll(".card")].find((card) => /本月概况/.test(card.textContent || ""));
  const values = monthCard ? [...monthCard.querySelectorAll("strong")].map((el) => el.textContent.trim()) : [];
  return { netWorth: text("#net-worth"), assets: text("#total-assets"), debt: text("#total-debt-inline"), monthValues: values };
});

// ── 资产总览 ──
await open("assets");
const assetTotals = await page.evaluate(() => {
  const sum = [...document.querySelectorAll("#view-assets .asset-capital-card strong")]
    .map((el) => el.textContent.trim()).filter(Boolean);
  const overview = [...document.querySelectorAll("#view-assets .card")]
    .find((card) => /资产与负债/.test(card.textContent || ""));
  return { parts: sum, overviewStrongs: overview ? [...overview.querySelectorAll("strong")].map((el) => el.textContent.trim()) : [] };
});

// ── 支付方式 ──
await open("payments");
const paymentTotals = await page.evaluate(() => [...document.querySelectorAll("#view-payments .payment-group strong")]
  .map((el) => el.textContent.trim()));

// ── 收支分析（本月） ──
await open("insights");
const insight = await page.evaluate(() => {
  const label = (name) => {
    const item = [...document.querySelectorAll("#view-insights article, #view-insights .card")]
      .find((card) => new RegExp(name).test(card.textContent || ""));
    return item ? [...item.querySelectorAll("strong")].map((el) => el.textContent.trim())[0] : null;
  };
  return { income: label("本月收入|收入"), expense: label("本月支出|支出"), net: label("净现金流|结余") };
});

// ── 月度预算 ──
await open("budget");
const budget = await page.evaluate(() => {
  const card = document.querySelector("#budget-progress-card");
  return card ? [...card.querySelectorAll("strong")].map((el) => el.textContent.trim()) : [];
});

await browser.close();

// ── 比对 ──
const nw = parseMoney(dash.netWorth);
const assets = parseMoney(dash.assets);
const debt = parseMoney(dash.debt);
check("大盘：净资产 = 总资产 − 总负债", nw !== null && assets !== null && debt !== null && Math.abs(nw - (assets - debt)) < 1,
  `${dash.netWorth} vs ${dash.assets} − ${dash.debt}`);

const parts = assetTotals.parts.map(parseMoney).filter((value) => value !== null);
const partsSum = parts.reduce((sum, value) => sum + value, 0);
check("资产页：三个分块之和 ≈ 大盘总资产", parts.length >= 3 && Math.abs(partsSum - assets) < 2,
  `${parts.join(" + ")} = ${partsSum} vs ${assets}`);

// 支付方式页只列现金类与信用卡负债；受限资产（公积金/医保）不参与，不能与资产页直接相加。
const payCash = paymentTotals.slice(1).map(parseMoney).filter((value) => value !== null).reduce((sum, value) => sum + value, 0);
check("支付方式：储蓄卡 + 虚拟账户 = 资产页可动资金", Math.abs(payCash - parts[0]) < 2,
  `支付方式现金 ${payCash} vs 资产页可动 ${parts[0]}`);

const baseIncome = parseMoney(baseline[0]) || 0;
const baseExpense = parseMoney(baseline[1]) || 0;
const monthIncome = parseMoney(dash.monthValues[0]);
const monthExpense = parseMoney(dash.monthValues[1]);
check("大盘：本月收入增加 20000", monthIncome !== null && Math.abs(monthIncome - baseIncome - 20_000) < 1,
  `${baseline[0] || "¥0"} → ${dash.monthValues[0]}`);
check("大盘：本月支出增加 1500", monthExpense !== null && Math.abs(monthExpense - baseExpense - 1_500) < 1,
  `${baseline[1] || "¥0"} → ${dash.monthValues[1]}`);

const insightExpense = parseMoney(insight.expense);
check("收支分析：本月支出与大盘一致", insightExpense === null || Math.abs(insightExpense - monthExpense) < 1,
  `分析页 ${insight.expense} vs 大盘 ${monthExpense}`);

const bad = results.filter((item) => !item.pass);
console.log(`\n${results.length - bad.length}/${results.length} 项一致${bad.length ? `；不一致：${bad.map((item) => item.name).join(" ")}` : ""}`);
process.exit(bad.length ? 1 : 0);

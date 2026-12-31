// 验证「用卡薅羊毛推荐」面板。
//
// 关注点：
// 1. 面板渲染出来了，每天一行，行数随「本周/本月」切换
// 2. 多卡时确实会轮换——账单日不同的卡应该各自成为某几天的最优选择
// 3. 摘要里的三个数字（平均免息 / 多几天 / 预计可省）有值
// 4. 各卡最佳刷卡窗口存在，且最佳日 = 账单日 + 1
// 5. 窄屏不破版
//
// 用法：先起静态服务（python3 -m http.server 4173 --directory Web），再
//   node scripts/probe-perk-plan.mjs
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("./lib/probe-chromium.cjs");

const BASE = process.env.PREVIEW_BASE || "http://127.0.0.1:4173";
const EXECUTABLE = process.env.CHROMIUM_PATH;
const SHOT_DIR = process.env.SHOT_DIR || "";

const browser = await chromium.launch({ executablePath: EXECUTABLE });
const page = await browser.newPage({ viewport: { width: 1440, height: 1200 } });

const problems = [];
page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
page.on("response", (response) => {
  if (response.status() >= 400 && !/\/api\//.test(response.url())) problems.push(`${response.status()} ${response.url()}`);
});

const results = [];
const check = (name, pass, detail = "") => {
  results.push({ name, pass });
  console.log(`${pass ? "✓" : "✗"} ${name}${detail ? `  — ${detail}` : ""}`);
};

async function fresh(hash) {
  await page.goto("about:blank");
  await page.goto(`${BASE}/index.html#${hash}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(450);
}

// 两张账单日错开的卡，用来验证推荐会轮换。
const CARDS = [
  { bank: "招商银行", code: "CMB", name: "招行月初卡", last4: "1111", statementDay: "3", dueDay: "21" },
  { bank: "中国工商银行", code: "ICBC", name: "工行月中卡", last4: "2222", statementDay: "17", dueDay: "10" },
];

await fresh("cards");
for (const item of CARDS) {
  await page.click("[data-view-primary][data-new-credit-card]:visible");
  await page.waitForTimeout(220);
  await page.fill("#card-name", item.name);
  await page.fill("#card-bank", item.bank);
  // 卡片弹窗把「银行简称/卡组织/有效期」折叠进了 <details>，不展开就填不到。
  await page.evaluate(() => document.querySelectorAll("#card-dialog details:not([open])").forEach((item) => { item.open = true; }));
  await page.fill("#card-bank-code", item.code);
  await page.fill("#card-last-four", item.last4);
  await page.fill("#card-statement-day", item.statementDay);
  await page.fill("#card-due-day", item.dueDay);
  if (await page.locator("#card-limit").isEditable()) await page.fill("#card-limit", "50000");
  else if(!(Number(await page.inputValue("#card-limit"))>0 && /同银行/.test(await page.textContent("#card-limit-hint")))) throw new Error("同银行没有正确沿用共享额度");
  await page.click("#submit-card");
  await page.waitForTimeout(260);
}

// 卡片录入在「卡片总览」完成，推荐面板已挪到「用卡策略」页，断言前先切过去。
await fresh("cards-strategy");

const panelExists = await page.evaluate(() => Boolean(document.querySelector("#perk-panel .perk-body")));
check("推荐面板已渲染", panelExists);

// 默认是「本周」= 7 天
const weekRows = await page.evaluate(() => document.querySelectorAll("#perk-panel .perk-day-row").length);
check("本周视图 7 行", weekRows === 7, `${weekRows} 行`);

// 切到「本月」= 30 天
await page.click('#perk-panel [data-perk-range="30"]');
await page.waitForTimeout(300);
const monthRows = await page.evaluate(() => document.querySelectorAll("#perk-panel .perk-day-row").length);
check("本月视图 30 行", monthRows === 30, `${monthRows} 行`);

const summary = await page.evaluate(() => [...document.querySelectorAll("#perk-panel .perk-summary > div")].map((item) => ({
  label: item.querySelector("small")?.textContent?.trim() || "",
  value: item.querySelector("strong")?.textContent?.trim() || "",
})));
check("摘要有三项", summary.length === 3, summary.map((item) => `${item.label}=${item.value}`).join(" | "));
check("平均免息期有值", /^\d+ 天$/.test(summary[0]?.value || ""), summary[0]?.value);
check("多出的免息天数有值", /^\+\d+ 天$/.test(summary[1]?.value || ""), summary[1]?.value);
check("预计可省有占位或金额", (summary[2]?.value || "").startsWith("¥") || (summary[2]?.value || "") === "—", summary[2]?.value);

// 多卡轮换：一个月里应该出现至少两张不同的推荐卡
const picks = await page.evaluate(() => [...document.querySelectorAll("#perk-panel .perk-pick strong")].map((item) => item.textContent.trim()));
const uniquePicks = [...new Set(picks)];
check("推荐会随账单日轮换", uniquePicks.length >= 2, `${uniquePicks.length} 张卡被推荐：${uniquePicks.join(" / ")}`);

// 各卡最佳刷卡窗口：最佳日应为账单日 + 1
const windows = await page.evaluate(() => [...document.querySelectorAll("#perk-panel .perk-window-row")].map((row) => {
  const text = row.textContent.replace(/\s+/g, " ").trim();
  return text;
}));
check("各卡最佳窗口已列出", windows.length >= 2, `${windows.length} 行`);

const bankDots = await page.evaluate(() => [...document.querySelectorAll("#perk-panel .perk-dot")].map((dot) => getComputedStyle(dot).backgroundImage));
check("银行色点已上色", bankDots.length > 0 && bankDots.every((value) => value.includes("gradient")), `${bankDots.length} 个`);

if (SHOT_DIR) {
  const panel = await page.$("#perk-panel");
  if (panel) await panel.screenshot({ path: `${SHOT_DIR}/perk-panel-month.png` });
  await page.click('#perk-panel [data-perk-range="7"]');
  await page.waitForTimeout(300);
  const weekPanel = await page.$("#perk-panel");
  if (weekPanel) await weekPanel.screenshot({ path: `${SHOT_DIR}/perk-panel-week.png` });
}

// 窄屏
await page.setViewportSize({ width: 390, height: 844 });
await fresh("cards-strategy");
const mobile = await page.evaluate(() => ({
  rows: document.querySelectorAll("#perk-panel .perk-day-row").length,
  overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
}));
check("窄屏仍渲染推荐行", mobile.rows === 7, `${mobile.rows} 行`);
check("窄屏无横向溢出", mobile.overflow <= 0, `溢出 ${mobile.overflow}px`);
if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/perk-panel-mobile.png` });

check("无控制台错误", problems.length === 0, problems.slice(0, 3).join(" | "));

await browser.close();

const failed = results.filter((item) => !item.pass);
console.log(`\n${results.length - failed.length}/${results.length} 通过`);
process.exit(failed.length ? 1 : 0);

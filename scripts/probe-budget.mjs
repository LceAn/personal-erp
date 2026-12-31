// 验证「月度预算」二级页面。
//
// 关注点：
// 1. 侧边栏二级菜单存在且能切到新页面
// 2. 收入为空时是空态引导，不是一排填不动的输入框
// 3. 金额 → 占比、占比 → 金额双向联动
// 4. 一键套用 20/60/20 与复制上月
// 5. 顶部可花额度、分配合计及剩余额度同步变化
// 6. 超分配时提示拦得住，负数就地拦下
// 7. 保存后重新进页面能读到配置
// 8. 窄屏不破版
//
// 用法：PROBE_ONLY=budget npm run probe（使用临时测试账本）。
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

// hash 路由只在启动时读一次，换视图必须整页重载。
async function fresh(hash) {
  await page.goto("about:blank");
  await page.goto(`${BASE}/index.html#${hash}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(450);
}

const readSummary = () => page.evaluate(() => [...document.querySelectorAll("#budget-summary .bg-fact")].map((item) => ({
  label: item.querySelector("small")?.textContent?.trim() || "",
  value: item.querySelector("strong")?.textContent?.trim() || "",
})));

const readRows = () => page.evaluate(() => [...document.querySelectorAll("#budget-alloc-list .budget-alloc-row")].map((row) => ({
  name: row.querySelector(".budget-alloc-name strong")?.textContent?.trim() || "",
  amount: row.querySelector('[data-budget-mode="amount"]')?.value || "",
  percent: row.querySelector('[data-budget-mode="percent"]')?.value || "",
  used: row.querySelector(".budget-alloc-used")?.textContent?.replace(/\s+/g, " ").trim() || "",
  over: row.classList.contains("is-over"),
})));

await fresh("budget");

// 1. 二级菜单（收支账本分组现在有 6 项：收入与薪税 / 周期收支 / 月度预算 /
// 年度预算 / 收支分析 / 收支账本，断言"恰好两项"已过期）
const subNav = await page.evaluate(() => [...document.querySelectorAll(".nav-sub-item")].filter((item) => item.getClientRects().length > 0).map((item) => ({ view: item.dataset.view, label: item.textContent.trim(), active: item.classList.contains("active") })));
check("侧边栏有二级菜单且含月度预算", subNav.length >= 2 && subNav.some((item) => item.view === "budget"), subNav.map((item) => item.label).join(" / "));
check("二级菜单含「月度预算」且已选中", subNav.some((item) => item.view === "budget" && item.active));
// 侧边栏改版后父级不再挂 .active，而是把所在分组自动展开（.expanded）并高亮子项。
// 旧断言找 [data-nav-children] 必然为 false——这不是产品回归，是标记换了。
const parentState = await page.evaluate(() => {
  const group = [...document.querySelectorAll("[data-sidebar-group]")]
    .find((el) => el.querySelector('.nav-sub-item.active[data-view="budget"]'));
  return group ? { expanded: group.classList.contains("expanded"), activeChildren: group.querySelectorAll(".nav-sub-item.active").length } : null;
});
check("所在分组自动展开并高亮子项", Boolean(parentState?.expanded) && parentState.activeChildren === 1, JSON.stringify(parentState));
const pageTitle = await page.textContent("#page-title");
check("页面标题是月度预算", pageTitle.trim() === "月度预算", pageTitle.trim());

// 2. 空态
const emptyState = await page.evaluate(() => ({
  empty: Boolean(document.querySelector("#budget-summary .bg-hero-card.is-empty [data-budget-focus-income]")),
  rows: document.querySelectorAll("#budget-alloc-list .budget-alloc-row").length,
  hasIncomeInput: Boolean(document.querySelector("#budget-income")),
}));
check("收入为空时显示空态引导", emptyState.empty && emptyState.rows === 3);
check("空态下收入输入框仍然可见", emptyState.hasIncomeInput);
const emptySummary = await readSummary();
check("未配置时先用实际收支和历史预算作参考", emptySummary.map(r=>r.label).join(" ")==="本月已花 本月实际收入 本月结余 最近预算"&&emptySummary.every(r=>r.value), emptySummary.map((item) => `${item.label}=${item.value}`).join(" | "));

// 3. 填收入 → 出现三行
await page.fill("#budget-income", "12000");
await page.waitForTimeout(260);
const filled = await readRows();
check("录入收入后出现三项分配", filled.length === 3, filled.map((item) => item.name).join(" / "));

// 4. 一键套用 20 / 60 / 20
await page.click("#budget-apply-default");
await page.waitForTimeout(280);
const applied = await readRows();
check("套用建议比例后金额正确", applied.map((item) => item.amount).join(",") === "2400,7200,2400", applied.map((item) => `${item.name}=${item.amount}`).join(" | "));
check("套用建议比例后占比正确", applied.map((item) => item.percent).join(",") === "20,60,20", applied.map((item) => `${item.name}=${item.percent}%`).join(" | "));

const summaryAfter = await readSummary();
check("顶部汇总四项齐全", summaryAfter.length === 4, summaryAfter.map((item) => `${item.label}=${item.value}`).join(" | "));
// 顶部汇总改成了紧凑格式（¥1.2 万 / ¥0），不能再按 "12000.00" 字符串比对。
const money = (text) => {
  const raw = String(text).replace(/[¥,\s]/g, "");
  const value = Number(raw.replace("万", ""));
  if (!Number.isFinite(value)) return NaN;
  return raw.includes("万") ? value * 10000 : value;
};
check("顶部可花额度不含储蓄",money(summaryAfter[1]?.value)===9600 && money(summaryAfter[3]?.value)===2400);
check("三项合计等于收入", money(await page.textContent('[data-budget-allocated]')) === 12000);
check("剩余可分配为 0", money(await page.textContent('[data-budget-unallocated]')) === 0);

// 5. 金额 → 占比联动
await page.fill('#budget-alloc-list [data-budget-field="savings"][data-budget-mode="amount"]', "3600");
await page.waitForTimeout(240);
const byAmount = await readRows();
check("改金额后占比自动换算", byAmount[0].percent === "30", `占比 ${byAmount[0].percent}%`);

// 6. 占比 → 金额联动
await page.fill('#budget-alloc-list [data-budget-field="lifestyle"][data-budget-mode="percent"]', "10");
await page.waitForTimeout(240);
const byPercent = await readRows();
check("改占比后金额自动换算", byPercent[2].amount === "1200", `金额 ${byPercent[2].amount}`);

// 7. 超分配校验
await page.fill('#budget-alloc-list [data-budget-field="essential"][data-budget-mode="amount"]', "9000");
await page.waitForTimeout(240);
check("超分配时明确展示超额金额",await page.locator('[data-budget-unallocated].tone-red').isVisible() && money(await page.textContent('[data-budget-unallocated]'))===1800);
await page.click("#budget-save");
await page.waitForTimeout(320);
const overError = await page.textContent("#budget-form-error");
check("超分配被拦下并给出提示", /已超出月收入/.test(overError.trim()), overError.trim());

// 8. 负数拦截：还原来不及生效前的值，而不是静默改成 0
await page.fill('#budget-alloc-list [data-budget-field="essential"][data-budget-mode="amount"]', "-500");
await page.waitForTimeout(240);
const negative = await readRows();
const negativeError = (await page.textContent("#budget-form-error")).trim();
check("负数被就地拦下", negative[1].amount === "9000", `金额 ${negative[1].amount}`);
check("负数有明确提示", /只能填 0 或正数/.test(negativeError), negativeError);
await page.fill('#budget-alloc-list [data-budget-field="lifestyle"][data-budget-mode="percent"]', "-5");
await page.waitForTimeout(240);
const negativePercent = await readRows();
check("负占比同样被拦下", negativePercent[2].percent === "10", `占比 ${negativePercent[2].percent}%`);

// 9. 保存并回读
await page.fill('#budget-alloc-list [data-budget-field="essential"][data-budget-mode="amount"]', "6600");
await page.waitForTimeout(200);
await page.click("#budget-save");
await page.waitForTimeout(460);
const saved = await readRows();
check("保存后立刻回读到落库值", saved.map((item) => item.amount).join(",") === "3600,6600,1200", saved.map((item) => `${item.name}=${item.amount}`).join(" | "));
// 视图来回切一次：草稿被丢弃后必须能从 state 重建，否则说明压根没写进去。
await page.click('#workspace-subnav [data-view="insights"]');
await page.waitForTimeout(320);
await page.click('#workspace-subnav [data-view="budget"]');
await page.waitForTimeout(320);
await page.reload({waitUntil:'networkidle'});
await page.waitForSelector('#workspace[data-ledger-status="ready"]');
const persisted = await readRows();
check("切换视图后仍读到落库配置", persisted.map((item) => item.amount).join(",") === "3600,6600,1200", persisted.map((item) => `${item.name}=${item.amount}`).join(" | "));
const persistedIncome = await page.inputValue("#budget-income");
check("收入也一并落库", persistedIncome === "12000", persistedIncome);

// 10. 复制上月
const monthInput = await page.inputValue("#budget-month");
const nextMonth = await page.evaluate((value) => {
  const [year, month] = value.split("-").map(Number);
  const date = new Date(year, month, 1, 9);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}, monthInput);
await page.fill("#budget-month", nextMonth);
await page.waitForTimeout(320);
await page.click("#budget-copy-previous");
await page.waitForTimeout(320);
const copied = await readRows();
check("复制上月带上了上月的金额", copied.map((item) => item.amount).join(",") === "3600,6600,1200", copied.map((item) => `${item.name}=${item.amount}`).join(" | "));
const copiedIncome = await page.inputValue("#budget-income");
check("复制上月也带上了收入", copiedIncome === "12000", copiedIncome);

if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/budget-desktop.png`, fullPage: true });

// 11. 窄屏
await page.setViewportSize({ width: 390, height: 844 });
await fresh("budget");
await page.waitForTimeout(300);
const mobile = await page.evaluate(() => ({
  overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  rows: document.querySelectorAll("#budget-alloc-list .budget-alloc-row, #budget-summary .bg-hero-card.is-empty [data-budget-focus-income]").length,
}));
check("窄屏无横向溢出", mobile.overflow <= 0, `溢出 ${mobile.overflow}px`);
check("窄屏仍渲染预算区", mobile.rows > 0, `${mobile.rows} 块`);
if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/budget-mobile.png`, fullPage: true });

check("无控制台错误", problems.length === 0, problems.slice(0, 3).join(" | "));

await browser.close();

const failed = results.filter((item) => !item.pass);
console.log(`\n${results.length - failed.length}/${results.length} 通过`);
process.exit(failed.length ? 1 : 0);

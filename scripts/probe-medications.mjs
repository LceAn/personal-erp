// 药物管理视图回归：入口 → 空态 → 新增（含库存天数）→ 筛选 → 编辑 → 校验 → 窄屏。
//
// 重点不在「页面能打开」，而在三个业务口径：
//   1. 剩余天数 = 库存 ÷ 每日消耗（不是拍脑袋的百分比）
//   2. 「该补药了」只算服用中且天数 ≤ 7 的药，停用的不算
//   3. 有效期必填、不能早于开方日期，缺了要在弹窗里拦住
//
// 用法：npm run probe（run-probes 会自起后端并注入会话）
import { financeDay,addFinanceDays } from "../Web/recurrence.js";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("./lib/probe-chromium.cjs");

const BASE = process.env.PREVIEW_BASE || "http://127.0.0.1:4173";
const EXECUTABLE = process.env.CHROMIUM_PATH;

const browser = await chromium.launch({ executablePath: EXECUTABLE });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });

const testDate = offset => addFinanceDays(financeDay(),offset);
const results = [];
const check = (name, pass, detail = "") => {
  results.push({ name, pass });
  console.log(`${pass ? "✓" : "✗"} ${name}${detail ? `  — ${detail}` : ""}`);
};
const pageErrors = [];
page.on("pageerror", (error) => pageErrors.push(error.message));

// hash 路由只在启动时读一次；换页必须整页重载。
async function fresh(hash) {
  await page.goto("about:blank");
  await page.goto(`${BASE}/index.html#${hash}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(700);
}

const openAdd = async () => {
  await page.locator('[data-view-primary][data-life-add="medication"]:visible').first().click();
  await page.waitForTimeout(260);
};

const fillMedication = async ({ title, stock, dailyUse, expiresAt, status = "active", prescribedAt = "" }) => {
  await page.fill("#life-title", title);
  await page.selectOption("#life-medType", "prescription");
  await page.selectOption("#life-dosageForm", "tablet");
  if (status) await page.selectOption("#life-status", status);
  await page.fill("#life-stock", String(stock));
  await page.selectOption("#life-stockUnit", "tablet");
  await page.fill("#life-dailyUse", String(dailyUse));
  if (prescribedAt) await page.fill("#life-prescribedAt", prescribedAt);
  await page.fill("#life-expiresAt", expiresAt);
  await page.fill("#life-forWhom", "本人");
};

const submit = async () => {
  await page.click("#save-life");
  await page.waitForTimeout(480);
};

const cards = () => page.evaluate(() => [...document.querySelectorAll("#medications-content .life-record-card")].map((card) => ({
  title: card.querySelector("h3")?.textContent?.trim() || "",
  text: card.textContent.replace(/\s+/g, " ").trim(),
  expired: card.classList.contains("is-expired"),
})));
// 筛选和搜索在药品清单上方，顶栏只放新增操作。
const chipCounts = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll("#medications-content button[data-life-filter]")]
  .map((button) => [button.dataset.lifeFilter, Number((button.textContent.match(/(\d+)/) || [])[1] ?? -1)])));
const kpis = () => page.evaluate(() => [...document.querySelectorAll("#medications-content .life-metrics article")]
  .map((card) => ({ label: card.querySelector("small")?.textContent?.trim(), value: card.querySelector("strong")?.textContent?.trim() })));

// ── 1. 入口与空态 ────────────────────────────────────────────
await fresh("medications");

const nav = await page.evaluate(() => ({
  entry: [...document.querySelectorAll('.sidebar [data-view="medications"]')].filter((el) => el.getClientRects().length > 0).map((el) => el.textContent.trim()),
  active: document.querySelector("section.view.active")?.id || "",
  heading: document.querySelector("#page-title")?.textContent?.trim() || "",
}));
check("侧边栏「生活与计划」下有药物管理入口", nav.entry.length === 1 && nav.entry[0].includes("药物管理"), nav.entry.join(" / "));
check("直接打开 #medications 视图激活", nav.active === "view-medications", nav.active);
check("页面标题为「药物管理」", nav.heading === "药物管理", nav.heading);

const empty = await page.evaluate(() => ({
  text: document.querySelector("#medications-content .life-empty")?.textContent?.replace(/\s+/g, " ").trim() || "",
  toolbar: Boolean(document.querySelector("#medications-content .life-toolbar")),
}));
check("药箱空态给出可选模板", empty.text.includes("长期用药") && empty.text.includes("家庭常备"), empty.text.slice(0, 40));
check("空药箱不展示无效筛选", empty.toolbar === false);

const mainAdd = page.locator('[data-view-primary][data-life-add="medication"]:visible');
check("顶栏只有一个新增药品主操作", await mainAdd.count() === 1 && await mainAdd.first().getAttribute('aria-label')==='新增药品');
const preset = page.locator('#medications-content [data-life-preset]').filter({hasText:'家庭常备'});
await preset.click();
check('常备药模板预选非处方药',await page.inputValue('#life-medType')==='otc');
await page.keyboard.press('Escape');

// ── 2. 新增第一张药：40 片 / 每天 2 片 → 20 天 ────────────────
await openAdd();
check("新增弹窗标题正确", (await page.textContent("#life-dialog-title")).trim() === "新增药品");
// 直接提交空表单，看弹窗是否被模型拦下并给出可读文案。
await page.click("#save-life");
await page.waitForTimeout(320);
// 名称字段带原生 required：空表单在浏览器层就被拦下，不会走到模型校验，
// 所以这里断言「弹窗仍开着 + 名称是必填」，模型层的校验由下一条覆盖。
const needTitle = await page.evaluate(() => ({
  open: document.getElementById("life-dialog").open,
  titleRequired: document.getElementById("life-title").required,
  error: document.getElementById("life-error").textContent.trim(),
}));
check("空表单提交被必填校验拦下", needTitle.open === true && needTitle.titleRequired === true, `error=${needTitle.error || "(原生拦截)"}`);

await page.fill("#life-title", "二甲双胍");
await page.click("#save-life");
await page.waitForTimeout(320);
const blocked = await page.evaluate(() => ({ open: document.getElementById("life-dialog").open, error: document.getElementById("life-error").textContent.trim() }));
check("缺有效期提交被拦下且弹窗不关闭", blocked.open === true && blocked.error.length > 0, blocked.error.slice(0, 40));

await fillMedication({ title: "二甲双胍", stock: 40, dailyUse: 2, expiresAt: testDate(180), prescribedAt: testDate(-40) });
await submit();
let list = await cards();
check("保存后出现一张药品卡片", list.length === 1, `${list.length} 张`);
check("库存与剩余天数按日耗推算", list[0]?.text.includes("剩余 40") && list[0]?.text.includes("约 20 天"), list[0]?.text.match(/剩余[^期]*/)?.[0] || "");

check('有数据后启用筛选和搜索',await page.locator('#medications-content [data-life-filter=low]:visible').count()===1 && await page.isVisible('#medications-content [data-life-search=medications]'));
let kpi = await kpis();
const activeKpi = kpi.find((row) => row.label === "服用中");
check("KPI「服用中」计为 1 种", activeKpi?.value === "1 种", `${activeKpi?.label}=${activeKpi?.value}`);

// ── 3. 库存告急与过期筛选 ────────────────────────────────────
await openAdd();
await fillMedication({ title: "降压药", stock: 6, dailyUse: 2, expiresAt: testDate(90) });
await submit();
await openAdd();
await fillMedication({ title: "过期感冒药", stock: 10, dailyUse: 1, expiresAt: testDate(-5), prescribedAt: testDate(-350) });
await submit();

list = await cards();
const counts = await chipCounts();
check("三张药都在列表里", list.length === 3, `${list.length} 张`);
check("「该补药了」只算不足 7 天的药", counts.low === 1, `low=${counts.low}`);
check("「已过期」只算过期未停用的药", counts.expired === 1, `expired=${counts.expired}`);
check("过期药品卡片有独立描边标记", list.filter((card) => card.expired).length === 1, list.filter((card) => card.expired).map((card) => card.title).join("/"));

await page.click('[data-life-filter="low"]');
await page.waitForTimeout(320);
const lowOnly = await cards();
check("「该补药了」筛选只剩低库存那张", lowOnly.length === 1 && lowOnly[0].title === "降压药", lowOnly.map((card) => card.title).join("/"));

await page.click('[data-life-filter="all"]');
await page.waitForTimeout(320);

// ── 4. 编辑：值回填 + 状态改成已停用后不再告急 ─────────────────
// 卡片按有效期升序，第一张不一定是二甲双胍，按药名精确定位。
await page.locator('#medications-content .life-record-card', { hasText: "二甲双胍" }).locator('[data-life-edit="medication"]').click();
await page.waitForTimeout(320);
const filled = await page.evaluate(() => ({
  title: document.getElementById("life-title").value,
  stock: document.getElementById("life-stock").value,
  expires: document.getElementById("life-expiresAt").value,
}));
check("编辑时回填原值", filled.stock === "40" && filled.expires === testDate(180), `${filled.title} · ${filled.stock} · ${filled.expires}`);

await page.fill('#life-stock','0');
await submit();
check('实际用完后可以将库存更新到零',(await chipCounts()).low===2);
await page.locator('#medications-content .life-record-card', {hasText:'二甲双胍'}).locator('[data-life-edit="medication"]').click();
await page.selectOption("#life-status", "finished");
await submit();
const afterFinish = await chipCounts();
check("改为已停用后「服用中」减一", afterFinish.active === 2, `active=${afterFinish.active}`);
check("已停用的药不再计入「该补药了」", afterFinish.low === 1, `low=${afterFinish.low}`);

// ── 5. 窄屏不破版 ───────────────────────────────────────────
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(360);
const narrow = await page.evaluate(() => ({
  overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  cards: document.querySelectorAll("#medications-content .life-record-card").length,
}));
check("窄屏无横向溢出", narrow.overflow === false, `溢出=${narrow.overflow}`);
check("窄屏卡片仍然渲染", narrow.cards === 3, `${narrow.cards} 张`);

check("全程无 pageerror", pageErrors.length === 0, pageErrors.slice(0, 2).join(" | "));

await browser.close();
const failed = results.filter((row) => !row.pass).length;
console.log(`\n${results.length - failed}/${results.length} 通过`);
process.exit(failed ? 1 : 0);

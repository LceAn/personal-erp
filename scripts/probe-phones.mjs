// 手机号簿回归：录入 → 分组 → 状态筛选 → 搜索 → 折叠 → 窄屏。
//
// 这条链路的价值在「按国家分组 + 状态可辨」：号码多了以后，
// 找不到哪张卡要续费才是真问题，所以断言围绕分组和「需处理」展开。
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("./lib/probe-chromium.cjs");

const BASE = process.env.PREVIEW_BASE || "http://127.0.0.1:4173";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });

const results = [];
const check = (name, pass, detail = "") => {
  results.push({ name, pass });
  console.log(`${pass ? "✓" : "✗"} ${name}${detail ? `  — ${detail}` : ""}`);
};
const pageErrors = [];
page.on("pageerror", (error) => pageErrors.push(error.message));

async function fresh(hash) {
  await page.goto("about:blank");
  await page.goto(`${BASE}/index.html#${hash}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(700);
}

const rowsOf = () => page.evaluate(() => ({
  groups: [...document.querySelectorAll(".phone-group")].map((group) => ({
    country: group.dataset.phoneCountry,
    rows: group.querySelectorAll(".phone-row").length,
  })),
  rows: [...document.querySelectorAll(".phone-row")].map((row) => row.textContent.replace(/\s+/g, " ").trim()),
  attention: document.querySelectorAll(".phone-row.is-attention").length,
}));

await fresh("phones");
await page.waitForTimeout(400);

// ── 1. 入口与空态 ───────────────────────────────────────────
check("手机号视图可通过导航进入", await page.evaluate(() => Boolean(document.querySelector('#view-phones.active'))));
check("空态给出添加入口", await page.evaluate(() => Boolean(document.querySelector('[data-life-add="phone"]'))));

// ── 2. 录入一张实体卡 ───────────────────────────────────────
const addPhone = async ({ number, country, carrier, kind = "physical", status = "active", iccid = "", expiresAt = "" }) => {
  await page.click('[data-life-add="phone"]:visible');
  await page.waitForTimeout(400);
  await page.fill("#life-number", number);
  await page.fill("#life-country", country);
  if (carrier) await page.fill("#life-carrier", carrier);
  await page.selectOption("#life-kind", kind);
  await page.selectOption("#life-status", status);
  if (iccid) await page.fill("#life-iccid", iccid);
  if (expiresAt) await page.fill("#life-expiresAt", expiresAt);
  await page.click("#save-life");
  await page.waitForTimeout(700);
};

await addPhone({ number: "+852 96539402", country: "香港", carrier: "ClubSIM", iccid: "8944125626620038938" });
let state = await rowsOf();
check("录入后按国家分组", state.groups.length === 1 && state.groups[0].country === "香港", JSON.stringify(state.groups));
check("号码与运营商可读", /\+852 96539402/.test(state.rows[0]) && /ClubSIM/.test(state.rows[0]), state.rows[0]?.slice(0, 40));
check("ICCID 截断显示但保留全量", await page.evaluate(() => {
  const chip = document.querySelector(".phone-iccid");
  return Boolean(chip) && (chip.getAttribute("title") || "").includes("8944125626620038938");
}));

// ── 3. ICCID 校验 ───────────────────────────────────────────
await page.click('[data-life-add="phone"]:visible');
await page.waitForTimeout(350);
await page.fill("#life-number", "+852 11112222");
await page.fill("#life-country", "香港");
await page.fill("#life-iccid", "12345");
await page.click("#save-life");
await page.waitForTimeout(400);
check("非法 ICCID 被拦下", await page.evaluate(() => /ICCID/.test(document.querySelector("#life-error")?.textContent || "")), await page.evaluate(() => document.querySelector("#life-error")?.textContent || "无报错"));
await page.click("#cancel-life, [data-close-life]").catch(() => {});
await page.waitForTimeout(300);

// ── 4. 「需处理」筛选只留下要续费/停用的卡 ──────────────────
await addPhone({ number: "+852 97411708", country: "香港", carrier: "my3", status: "expired" });
await addPhone({ number: "+86 19270645685", country: "中国", status: "active" });
state = await rowsOf();
check("多个国家各自成组，中国排第一", state.groups[0]?.country === "中国" && state.groups.length === 2, state.groups.map((g) => g.country).join(","));
check("到期卡被打上标记", state.attention === 1, `${state.attention} 行需处理`);

await page.click('#phones-content [data-phone-filter="attention"]');
await page.waitForTimeout(500);
state = await rowsOf();
check("「需处理」只留下到期/欠费的卡", state.rows.length === 1 && /97411708/.test(state.rows[0]), `${state.rows.length} 行`);

await page.click('#phones-content [data-phone-filter="all"]');
await page.waitForTimeout(400);

// ── 5. 搜索与折叠 ───────────────────────────────────────────
await page.fill('[data-life-search="phones"]', "ClubSIM");
await page.waitForTimeout(500);
state = await rowsOf();
check("搜索按运营商过滤", state.rows.length === 1 && /ClubSIM/.test(state.rows[0]), `${state.rows.length} 行`);
await page.fill('[data-life-search="phones"]', "");
await page.waitForTimeout(400);

const collapsible = await page.evaluate(() => {
  const details = document.querySelector(".phone-group details");
  if (!details) return { ok: false, why: "没有 details" };
  const total = details.querySelectorAll(".phone-row").length;
  details.open = false;
  const list = details.querySelector(".phone-list");
  const visible = [...details.querySelectorAll(".phone-row")].filter((row) => row.getBoundingClientRect().height > 0).length;
  const listDisplay = list ? getComputedStyle(list).display : "无列表";
  const openAfter = details.open;
  details.open = true;
  return { ok: total > 0 && visible === 0, total, visible, listDisplay, openAfter };
});
check("国家分组可折叠", collapsible.ok === true, `共 ${collapsible.total} 行，收起后仍可见 ${collapsible.visible} · display=${collapsible.listDisplay} · open=${collapsible.openAfter}`);

// ── 6. 窄屏 ─────────────────────────────────────────────────
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(500);
const narrow = await page.evaluate(() => ({
  overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  rows: document.querySelectorAll(".phone-row").length,
}));
check("窄屏无横向溢出", narrow.overflow === false, `${narrow.rows} 行`);

check("全程无 pageerror", pageErrors.length === 0, pageErrors.slice(0, 2).join(" | "));

await browser.close();
const failed = results.filter((row) => !row.pass).length;
console.log(`\n${results.length - failed}/${results.length} 通过`);
process.exit(failed ? 1 : 0);

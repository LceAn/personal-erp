// 旅行视图回归：列表 / 地图 / 路线面板 三块是否协同。
//
// 这一版旅行页是「左侧行程列表 + 右侧路线地图 + 底部停靠点」的工作台结构，
// 旧的省级点阵已被街景地图取代，断言随之改为围绕这三块展开。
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
// 地图底图可以是本地矢量，但不能依赖在线瓦片；这里记录外部请求供断言兜底。
const externalRequests = [];
page.on("request", (request) => {
  const url = request.url();
  if (/^https?:/i.test(url) && !url.startsWith(BASE)) externalRequests.push(url);
});

async function fresh(hash) {
  await page.goto("about:blank");
  await page.goto(`${BASE}/index.html#${hash}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(900);
}

const shell = () => page.evaluate(() => ({
  workspace: Boolean(document.querySelector(".travel-workspace")),
  rail: Boolean(document.querySelector(".travel-rail")),
  canvas: Boolean(document.getElementById("travel-map-canvas")),
  zoomButtons: document.querySelectorAll("[data-map-zoom]").length,
  legend: Boolean(document.getElementById("travel-map-legend")),
  heading: document.getElementById("travel-map-heading")?.textContent.replace(/\s+/g, " ").trim() || "",
  trips: document.querySelectorAll(".travel-trip-button").length,
}));

await fresh("travel");
let state = await shell();
check("旅行页是「列表 + 地图」工作台", state.workspace && state.rail && state.canvas);
check("地图提供缩放控件", state.zoomButtons >= 2, `${state.zoomButtons} 个按钮`);
check("地图下方有图例", state.legend === true);

// ── 新增一条行程，列表与地图标题都应跟上 ────────────────────
const addTrip = async ({ title, destination, places, status, start, end }) => {
  await page.click('[data-life-add="trip"]:visible');
  await page.waitForTimeout(450);
  await page.fill("#life-title", title);
  await page.fill("#life-destination", destination);
  if (places) await page.fill("#life-places", places);
  await page.selectOption("#life-status", status);
  if (start) await page.fill("#life-startDate", start);
  if (end) await page.fill("#life-endDate", end);
  await page.click("#save-life");
  await page.waitForTimeout(800);
};

await addTrip({ title: "杭州周末", destination: "杭州", places: "乌镇", status: "completed", start: "2026-04-03", end: "2026-04-06" });
state = await shell();
check("新增行程出现在列表", state.trips >= 1, `${state.trips} 条行程`);
check("地图标题跟随选中行程", /杭州|2026/.test(state.heading), state.heading.slice(0, 40));

// ── 路线停靠点面板 ─────────────────────────────────────────
const route = await page.evaluate(() => ({
  panel: Boolean(document.querySelector(".travel-route-panel")),
  text: document.querySelector(".travel-route-panel")?.textContent.replace(/\s+/g, " ").trim().slice(0, 80) || "",
}));
check("给出路线停靠点面板", route.panel === true, route.text);

// ── 行程状态筛选与搜索 ─────────────────────────────────────
// 状态筛选是下拉（select[data-travel-status]），搜索框的键是 travel 而不是 trips。
const filters = await page.evaluate(() => ({
  states: document.querySelectorAll("[data-travel-status] option").length,
  search: Boolean(document.querySelector('[data-life-search="travel"]')),
}));
check("提供状态筛选与搜索", filters.states >= 2 && filters.search === true, `${filters.states} 个筛选项`);

// ── 窄屏：地图与列表要能各自使用，不能横向溢出 ──────────────
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(700);
const narrow = await page.evaluate(() => ({
  overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  canvasHeight: Math.round(document.getElementById("travel-map-canvas")?.getBoundingClientRect().height || 0),
}));
check("窄屏无横向溢出", narrow.overflow === false);
check("窄屏地图仍有可用高度", narrow.canvasHeight >= 200, `${narrow.canvasHeight}px`);

check("不依赖在线瓦片服务", externalRequests.length === 0, externalRequests.slice(0, 2).join(" | "));
check("全程无 pageerror", pageErrors.length === 0, pageErrors.slice(0, 2).join(" | "));

await browser.close();
const failed = results.filter((row) => !row.pass).length;
console.log(`\n${results.length - failed}/${results.length} 通过`);
process.exit(failed ? 1 : 0);

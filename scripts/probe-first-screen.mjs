// 量化「大盘」首屏：在若干常见桌面视口下，核心 KPI 是否落在首屏内。
// 用法：node scripts/probe-first-screen.mjs
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("./lib/probe-chromium.cjs");

const BASE = process.env.PREVIEW_BASE || "http://127.0.0.1:4173";
const EXECUTABLE = process.env.CHROMIUM_PATH;

const VIEWPORTS = [
  { name: "1440x900", width: 1440, height: 900 },
  { name: "1440x800", width: 1440, height: 800 },
  { name: "1280x720", width: 1280, height: 720 },
  { name: "1152x720", width: 1152, height: 720 },
];

const browser = await chromium.launch({ executablePath: EXECUTABLE });

for (const vp of VIEWPORTS) {
  const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
  await page.goto(`${BASE}/index.html#dashboard`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(700);

  const report = await page.evaluate((viewportHeight) => {
    const pick = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), height: Math.round(r.height) };
    };
    const nodes = [
      ["topbar", ".topbar"],
      ["welcome", ".welcome-row"],
      ["hero", ".hero-grid"],
      ["netWorthCard", ".net-worth-card"],
      ["healthCard", ".health-card"],
      ["metrics", "#asset-metrics"],
      ["dashGrid", ".dashboard-grid"],
    ];
    const rows = nodes.map(([label, sel]) => [label, pick(sel)]);
    const metrics = nodes[5][1] ? null : null;
    return {
      rows,
      viewportHeight,
      metricVisible: (() => {
        const el = document.querySelector("#asset-metrics");
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), fullyInFirstScreen: r.bottom <= viewportHeight };
      })(),
      metricCount: document.querySelectorAll("#asset-metrics > *").length,
      firstMetricBottom: (() => {
        const el = document.querySelector("#asset-metrics > *:last-child");
        if (!el) return null;
        return Math.round(el.getBoundingClientRect().bottom);
      })(),
    };
  }, vp.height);

  console.log(`\n=== ${vp.name} (viewport ${vp.height}px) ===`);
  for (const [label, box] of report.rows) {
    console.log(`  ${label.padEnd(14)} top=${String(box ? box.top : "-").padStart(5)}  bottom=${String(box ? box.bottom : "-").padStart(5)}  h=${String(box ? box.height : "-").padStart(4)}`);
  }
  // 元素缺失或零高度时必须判失败：空页面（如被登录屏挡住）不该得到「首屏内: 是」。
  const measurable = report.firstMetricBottom !== null && report.firstMetricBottom > 0 && report.metricCount > 0;
  const verdict = !measurable ? "否（指标卡未渲染，测量无效）" : report.firstMetricBottom <= vp.height ? "是" : `否（超出 ${report.firstMetricBottom - vp.height}px）`;
  console.log(`  指标卡 ${report.metricCount} 个，最后一个底部 y=${report.firstMetricBottom} → 首屏内: ${verdict}`);
  if (!measurable) process.exitCode = 1;
  await page.close();
}

await browser.close();

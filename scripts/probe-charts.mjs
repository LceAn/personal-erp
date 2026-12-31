// 检查大盘图表：Y 轴刻度文案、标签是否重叠、构成环图例是否换行、
// 健康度游标落点，以及 hover 提示是否真的出现。
// 用法：node scripts/probe-charts.mjs
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("./lib/probe-chromium.cjs");

const BASE = process.env.PREVIEW_BASE || "http://127.0.0.1:4173";
const EXECUTABLE = process.env.CHROMIUM_PATH;

const browser = await chromium.launch({ executablePath: EXECUTABLE });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
await page.goto(`${BASE}/index.html#dashboard`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(900);

const report = await page.evaluate(() => {
  const axis = [...document.querySelectorAll(".chart-axis span")].map((el) => el.textContent);
  const labels = [...document.querySelectorAll(".chart-labels span")];
  const labelBoxes = labels.map((el) => {
    const r = el.getBoundingClientRect();
    return { text: el.textContent, left: Math.round(r.left), right: Math.round(r.right) };
  });
  // 相邻标签是否水平重叠
  const overlaps = [];
  for (let i = 1; i < labelBoxes.length; i += 1) {
    if (labelBoxes[i].left < labelBoxes[i - 1].right - 1) overlaps.push(`${labelBoxes[i - 1].text}×${labelBoxes[i].text}`);
  }
  const legend = [...document.querySelectorAll("#networth-donut-legend .legend-row")].map((row) => {
    const r = row.getBoundingClientRect();
    return { text: row.textContent.trim(), height: Math.round(r.height) };
  });
  const cursor = document.querySelector("#health-cursor");
  const track = document.querySelector("#health-track");
  const cursorBox = cursor.getBoundingClientRect();
  const trackBox = track.getBoundingClientRect();
  const zones = [...document.querySelectorAll(".health-zone")].map((el) => {
    const r = el.getBoundingClientRect();
    return { cls: el.className, left: Math.round(r.left), right: Math.round(r.right) };
  });
  const cursorCenter = cursorBox.left + cursorBox.width / 2;
  const hitCount = document.querySelectorAll(".chart-hit").length;
  const tipCount = document.querySelectorAll(".chart-tip").length;
  const plotBox = document.querySelector(".chart-plot").getBoundingClientRect();
  return {
    axis, labelBoxes, overlaps, legend, hitCount, tipCount,
    cursorPercent: +((cursorCenter - trackBox.left) / trackBox.width * 100).toFixed(1),
    zones,
    plot: { w: Math.round(plotBox.width), h: Math.round(plotBox.height) },
    trendCaption: document.querySelector("#trend-caption").textContent,
  };
});

console.log("Y 轴刻度:", report.axis.join("  |  "));
console.log("趋势图说明:", report.trendCaption);
console.log("绘图区尺寸:", `${report.plot.w}×${report.plot.h}`);
console.log(`数据点 ${report.hitCount} 个，提示 ${report.tipCount} 个`);
console.log("X 标签:", report.labelBoxes.map((item) => `${item.text}@${item.left}-${item.right}`).join("  "));
console.log("标签水平重叠:", report.overlaps.length ? report.overlaps.join(", ") : "无");

console.log("\n构成环图例：");
for (const row of report.legend) console.log(`  ${row.text.padEnd(16)} 行高=${row.height}${row.height > 24 ? "  ← 换行了" : ""}`);

console.log(`\n健康度游标位置: ${report.cursorPercent}%`);
console.log("三段分区:");
for (const zone of report.zones) console.log(`  ${zone.cls}  ${zone.left}–${zone.right}`);
// 把游标的百分比位置折算回分区坐标系，看它落在哪一段。
// 容差 ±2%：分区之间有 3px 间隙，游标中心不必严格落在色块内。
const hit = report.zones.find((zone) => {
  const pct = report.cursorPercent;
  const left = (zone.left - report.zones[0].left) / (report.zones.at(-1).right - report.zones[0].left) * 100;
  const right = (zone.right - report.zones[0].left) / (report.zones.at(-1).right - report.zones[0].left) * 100;
  return pct >= left - 2 && pct <= right + 2;
});
console.log(`游标落在: ${hit ? hit.cls : "（未匹配到分区）"}`);

// hover 提示：把指针移到最后一个点上，看提示是否可见
const lastHit = page.locator(".chart-hit").last();
await lastHit.hover();
await page.waitForTimeout(250);
const tipVisible = await page.evaluate(() => {
  const tip = document.querySelector(".chart-hit:last-child .chart-tip");
  if (!tip) return null;
  const style = getComputedStyle(tip);
  const box = tip.getBoundingClientRect();
  const card = document.querySelector(".trend-card").getBoundingClientRect();
  return {
    display: style.display,
    text: tip.textContent,
    insideCard: box.left >= card.left - 1 && box.right <= card.right + 1 && box.top >= card.top - 1,
    box: { left: Math.round(box.left), right: Math.round(box.right), top: Math.round(box.top) },
    card: { left: Math.round(card.left), right: Math.round(card.right), top: Math.round(card.top) },
  };
});
console.log("\nhover 最后一个点：", JSON.stringify(tipVisible, null, 2));

await browser.close();

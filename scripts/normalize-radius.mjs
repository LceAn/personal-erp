// 把 styles.css 里散落的 border-radius 字面量收敛到 --radius-* 阶梯。
// 关键点：必须单遍替换。若顺序替换，15px→11px 之后又会被 11px→9px 命中，
// 产生链式塌陷。这里先把每个原值换成唯一占位符，再把占位符换成目标值。
//
// 用法：node scripts/normalize-radius.mjs [--apply]
//       不带 --apply 只打印将发生的改动，不落盘。
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const FILE = resolve(here, "../Web/styles.css");
const apply = process.argv.includes("--apply");

// 原值 → 目标值。目标值写成 CSS 变量表达式或字面量。
const MAP = new Map([
  ["26px", "var(--radius-overlay)"], // 登录卡片：全屏遮罩上唯一的面
  ["22px", "var(--radius-overlay)"], // 各类弹窗
  ["20px", "var(--radius-overlay)"], // 信用卡外框、命令面板
  ["19px", "var(--radius-card)"],    // 底部移动导航
  ["16px", "var(--radius-card)"],    // 卡面
  ["15px", "var(--radius-card)"],    // 统计小卡、洞察 KPI
  ["14px", "var(--radius-panel)"],
  ["13px", "var(--radius-panel)"],
  ["12px", "var(--radius-control)"],
  ["11px", "var(--radius-control)"],
  ["10px", "var(--radius-control)"],
  ["9px", "var(--radius-tile)"],
  ["8px", "var(--radius-tile)"],
  ["99px", "var(--radius-pill)"],
  ["999px", "var(--radius-pill)"],
]);

// 7px / 6px 是 23–31px 微型标记的专用值，为两处单独开一档不划算；
// 5px/4px/3px/2px 是图表柱与图例点的顶部圆角；50% 是圆形；inherit 随父级。
const KEEP = new Set(["7px", "6px", "5px", "4px", "3px", "2px", "50%", "inherit"]);

const source = readFileSync(FILE, "utf8");
const lines = source.split("\n");

// 第 1 遍：把每个可映射的字面量换成唯一占位符。
// 用 (?<![\d.]) 保证 999px 不会被 99px 命中、19px 不会被 9px 命中。
const placeholders = [];
let staged = source;
for (const [oldValue] of MAP) {
  const escaped = oldValue.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`(?<=border-radius\\s*:\\s*)(?<![\\d.])${escaped}(?![\\d.])`, "g");
  staged = staged.replace(pattern, () => {
    const token = `/*R${placeholders.length}*/`;
    placeholders.push(oldValue);
    return token;
  });
}

// 第 2 遍：占位符 → 目标值。
placeholders.forEach((oldValue, index) => {
  staged = staged.replaceAll(`/*R${index}*/`, MAP.get(oldValue));
});

const changed = [];
source.split("\n").forEach((line, index) => {
  const after = staged.split("\n")[index];
  if (line !== after) changed.push({ line: index + 1, before: line, after });
});

// 统计每个原值被替换的次数，用于自检。
const counts = new Map();
for (const item of changed) {
  const before = item.before.match(/border-radius\s*:\s*([^;}]+)/g) || [];
  const after = item.after.match(/border-radius\s*:\s*([^;}]+)/g) || [];
  before.forEach((entry, i) => {
    if (entry.replace(/\s+/g, "") === (after[i] || "").replace(/\s+/g, "")) return;
    const raw = entry.replace(/border-radius\s*:\s*/, "").trim();
    counts.set(raw, (counts.get(raw) || 0) + 1);
  });
}

console.log(`涉及 ${changed.length} 行；按原值统计：`);
for (const [raw, count] of [...counts.entries()].sort((a, b) => b[1] - a[1])) {
  console.log(`  ${raw.padEnd(10)} ×${String(count).padStart(3)}  →  ${MAP.get(raw) ?? "?"}`);
}

// 自检：改完之后不应再出现 19/20/22/26px，也不应有占位符残留。
const leftovers = staged.match(/border-radius\s*:\s*(?:19px|20px|22px|26px)/g) || [];
const strayTokens = staged.match(/\/\*R\d+\*\//g) || [];
console.log(`\n残留大圆角: ${leftovers.length}  ｜ 残留占位符: ${strayTokens.length}`);
const unaccounted = (staged.match(/border-radius\s*:\s*([^;}]+)/g) || [])
  .map((entry) => entry.replace(/border-radius\s*:\s*/, "").trim())
  .filter((value) => !KEEP.has(value) && !value.startsWith("var(") && !value.includes(" "))
  .filter((value) => /^\d/.test(value));
console.log(`未纳入阶梯的裸数值: ${unaccounted.length ? [...new Set(unaccounted)].join(", ") : "无"}`);

if (apply) {
  writeFileSync(FILE, staged);
  console.log(`\n已写入 ${FILE}`);
} else {
  console.log("\n（预览模式，未落盘。加 --apply 执行。）");
}

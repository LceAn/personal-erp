// 审计：声明了 padding 却渲染成别的值的卡片。
//
// 背景：styles.css 末尾的「04 卡片系统」写了 `.card { padding: var(--card-pad) }`。
// 它同优先级、位置靠后，会盖掉文件前半部分所有 `.xxx-card { padding: ... }`。
// 于是那些声明变成了「看着像在生效、其实从来没生效」的死代码，排查布局时极具误导性。
//
// 这个脚本把「CSS 里声明了什么」与「浏览器实际渲染成什么」并排列出来，不一致的即为死声明。
// 用法：先起静态服务（python3 -m http.server 4173 --directory Web），再
//   node scripts/probe-card-padding.mjs
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

// 必须按本文件的 URL 建 require：之前写死 workspace 目录，共享模块解析不到，
// 一运行就 MODULE_NOT_FOUND。
const require = createRequire(import.meta.url);
const { chromium } = require("./lib/probe-chromium.cjs");
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const EXE = process.env.CHROMIUM_PATH;
const BASE = process.env.PREVIEW_URL || `${process.env.PREVIEW_BASE || "http://127.0.0.1:4173"}/index.html`;
// 路由从 index.html 解析，别手写（手写会漏掉后来加的 20 多个视图，也会留着改名的 profile）。
const ROUTES = [...readFileSync(join(ROOT, "Web", "index.html"), "utf8").matchAll(/id="view-([a-z-]+)"/g)].map((match) => match[1]);
const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
];

const css = readFileSync(join(ROOT, "Web/styles.css"), "utf8");

// 粗略切出所有规则块：selector { body } —— 足够覆盖本项目的扁平写法。
function collectPaddingRules(source) {
  const rules = [];
  const stripped = source.replace(/\/\*[\s\S]*?\*\//g, ""); // 去注释，避免注释里的花括号干扰
  for (const block of stripped.split("}")) {
    const brace = block.indexOf("{");
    if (brace < 0) continue;
    const selectorText = block.slice(0, brace).trim();
    const body = block.slice(brace + 1);
    const decl = body.match(/(?:^|;)\s*padding(-(?:top|right|bottom|left|inline|block)(?:-(?:start|end))?)?\s*:\s*([^;]+)/);
    if (!decl) continue;
    if (!/(-card\b|\.card\b|card-)/.test(selectorText)) continue;
    rules.push({ selectorText, prop: decl[1] ? `padding${decl[1]}` : "padding", value: decl[2].trim() });
  }
  return rules;
}

const declared = collectPaddingRules(css);
const browser = await chromium.launch({ executablePath: EXE });
const findings = new Map(); // key: selector+prop -> { declared, rendered:Set }

for (const vp of VIEWPORTS) {
  for (const route of ROUTES) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await ctx.newPage();
    await page.goto("about:blank");
    await page.goto(`${BASE}#${route}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(220);
    const rendered = await page.evaluate((rules) => {
      const out = [];
      for (const rule of rules) {
        for (const sel of rule.selectorText.split(",")) {
          const s = sel.trim();
          if (!s || s.startsWith("@")) continue;
          let nodes = [];
          try { nodes = [...document.querySelectorAll(s)]; } catch { continue; }
          for (const node of nodes.slice(0, 3)) {
            const cs = getComputedStyle(node);
            const box = node.getBoundingClientRect();
            if (!box.width || !box.height) continue; // 隐藏的实例跳过
            const key = rule.prop === "padding"
              ? [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft].join(" ")
              : cs[rule.prop.replace(/-([a-z])/g, (_, c) => c.toUpperCase())];
            out.push({ selector: s, prop: rule.prop, declared: rule.value, rendered: String(key).trim(), node: `${node.tagName.toLowerCase()}.${String(node.className).split(" ").slice(0, 3).join(".")}` });
          }
        }
      }
      return out;
    }, declared);
    for (const row of rendered) {
      const key = `${row.selector} | ${row.prop}`;
      if (!findings.has(key)) findings.set(key, { ...row, rendered: new Set() });
      findings.get(key).rendered.add(row.rendered);
    }
    await ctx.close();
  }
}
await browser.close();

const lines = [];
let dead = 0;
for (const entry of [...findings.values()].sort((a, b) => a.selector.localeCompare(b.selector))) {
  const renders = [...entry.rendered];
  const verdict = classify(entry.declared, renders);
  if (verdict === "dead") dead += 1;
  const tag = verdict === "dead" ? "死声明" : verdict === "token" ? "令牌  " : "生效  ";
  lines.push(`${tag}  ${entry.selector}\n        声明 ${entry.prop}: ${entry.declared}\n        实际 ${renders.join("  /  ")}\n        元素 ${entry.node}`);
}

// 简写 → 四值的展开比较。必须按数值比较：CSS 里 `0` 与 `0px` 等价，
// 字符串比较会把合法的 3 值简写误判成「被覆盖」。
function toPx(value) {
  const v = String(value).trim();
  if (v === "0") return 0;
  const m = v.match(/^(-?[\d.]+)(px|%)$/);
  return m ? Number(m[1]) : NaN;
}

function expandShorthand(declared) {
  const parts = declared.trim().split(/\s+/);
  if (parts.length === 1) return [parts[0], parts[0], parts[0], parts[0]];
  if (parts.length === 2) return [parts[0], parts[1], parts[0], parts[1]];
  if (parts.length === 3) return [parts[0], parts[1], parts[2], parts[1]];
  if (parts.length === 4) return parts;
  return null;
}

function equalsFour(renderedFour, declared) {
  const expected = expandShorthand(declared);
  if (!expected) return false;
  const actual = renderedFour.trim().split(/\s+/);
  if (actual.length !== 4) return false;
  return expected.every((v, i) => {
    const a = toPx(v);
    const b = toPx(actual[i]);
    if (Number.isNaN(a) || Number.isNaN(b)) return String(v).trim() === actual[i].trim();
    return a === b;
  });
}

function classify(declared, renders) {
  // var() 之类的令牌无法静态求值，交给浏览器算——只标出来，不算死声明。
  if (/var\(/.test(declared)) return "token";
  // 判定标准是「声明的值在任何视口下都没出现过」。
  // 只要哪怕一个视口匹配上了，就说明这条声明是活的（只是被媒体查询按需覆盖）——
  // 用 every() 会把合法的响应式覆盖误判成死声明。
  const anyMatch = renders.some((r) => String(r).trim() === declared.trim() || equalsFour(r, declared));
  return anyMatch ? "live" : "dead";
}

console.log(lines.join("\n\n"));
console.log(`\n共 ${findings.size} 条候选声明，其中被后续 .card 规则覆盖的死声明：${dead} 条`);


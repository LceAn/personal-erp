// 布局审计：量化各视图的列不平衡、卡片内部空白、横向溢出。
// 用法：
//   node scripts/audit-layout.mjs [--viewport desktop|mobile] [--theme light|dark]
//   node scripts/audit-layout.mjs --base http://127.0.0.1:4173 --user admin --password '***'
//   node scripts/audit-layout.mjs --base http://127.0.0.1:4180 --user audit --password 'Audit!2026' --register
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright-core");
const CHROME = process.env.CHROMIUM_PATH;

// 视图清单从 index.html 解析，避免产品扩到 34 个视图后还在审 13 个。
const ROUTES = (() => {
  const html = fs.readFileSync(new URL("../Web/index.html", import.meta.url), "utf8");
  const routes = [...html.matchAll(/id="view-([a-z-]+)"/g)].map((match) => match[1]);
  if (!routes.length) throw new Error("没有从 Web/index.html 解析到任何 view-* 路由");
  return routes;
})();
const VIEWPORTS = { desktop: { width: 1440, height: 1000 }, mobile: { width: 390, height: 844 } };

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const viewportName = arg("viewport", "desktop");
const theme = arg("theme", "light");
// 基地址可用 PREVIEW_BASE 或 --base 覆盖；默认本机完整服务。
// 完整服务已不允许匿名读账本，必须显式给账号；否则每个视图都会审到
// 「暂时无法读取账本」错误态，审计结果毫无意义（脚本会直接报错退出）。
const BASE = arg("base", process.env.PREVIEW_BASE || "http://127.0.0.1:4173");
const USER = arg("user", process.env.AUDIT_USER || "");
const PASSWORD = arg("password", process.env.AUDIT_PASSWORD || "");
const REGISTER = process.argv.includes("--register");

const browser = await chromium.launch({ executablePath: CHROME });
const context = await browser.newContext({ viewport: VIEWPORTS[viewportName], deviceScaleFactor: 1 });
await context.addInitScript((t) => { try { localStorage.setItem("personal-erp.preferences.v1", JSON.stringify({...JSON.parse(localStorage.getItem("personal-erp.preferences.v1") || "{}"), theme: t})); } catch {} }, theme);
const page = await context.newPage();
if (USER) {
  const endpoint = REGISTER ? "register" : "login";
  const response = await context.request.post(`${BASE}/api/auth/${endpoint}`, {
    data: { username: USER, password: PASSWORD, displayName: USER },
    headers: { "content-type": "application/json" },
  });
  if (!response.ok()) throw new Error(`${endpoint} 失败 ${response.status()}：${(await response.text()).slice(0, 200)}`);
}
await page.goto(`${BASE}/index.html`, { waitUntil: "domcontentloaded" }).catch(() => {});
await page.waitForTimeout(600);
const blocked = await page.evaluate(() => /暂时无法读取账本|请先登录|登录后查看/.test(document.body.innerText || ""));
if (blocked && !USER) throw new Error("页面停在错误态或登录态：这个审计需要 --user/--password，请对着隔离实例跑并显式给账号");

const report = {};
for (const route of ROUTES) {
  await page.goto("about:blank");
  await page.goto(`${BASE}/index.html#${route}`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1200);

  report[route] = await page.evaluate(() => {
    const main = document.querySelector(".main-content");
    const view = document.querySelector(".view.active");
    const out = { mainScrollHeight: main?.scrollHeight ?? 0, docOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth, cards: [], grids: [], overflow: [] };

    // 每个 .card：内容实际高度 vs 卡片高度，差值即卡片内部空白
    view?.querySelectorAll(".card").forEach((card) => {
      const inner = [...card.children].reduce((sum, child) => {
        const style = getComputedStyle(child);
        if (style.display === "none") return sum;
        return sum + child.getBoundingClientRect().height + parseFloat(style.marginTop || 0) + parseFloat(style.marginBottom || 0);
      }, 0);
      const pad = parseFloat(getComputedStyle(card).paddingTop || 0) + parseFloat(getComputedStyle(card).paddingBottom || 0);
      const height = card.getBoundingClientRect().height;
      const slack = Math.round(height - inner - pad);
      const label = card.id || card.className.split(" ").filter((c) => c !== "card").join(" ") || "(card)";
      if (slack > 45) out.cards.push({ label, height: Math.round(height), content: Math.round(inner + pad), slack });
    });

    // 每个 main 级别的 grid：各列高度差
    view?.querySelectorAll("*").forEach((el) => {
      const style = getComputedStyle(el);
      if (style.display !== "grid" || el.children.length < 2) return;
      const kind = style.gridTemplateColumns.split(" ").length;
      if (kind < 2) return;
      const tops = [...el.children].map((c) => c.getBoundingClientRect());
      const spread = Math.round(Math.max(...tops.map((r) => r.bottom)) - Math.min(...tops.map((r) => r.bottom)));
      if (spread > 80) out.grids.push({ selector: el.id || el.className.split(" ").slice(0, 2).join("."), columns: kind, spread });
    });

    // 横向溢出：元素右边界超出 main 或视口
    const limit = Math.min(main?.getBoundingClientRect().right ?? innerWidth, innerWidth);
    view?.querySelectorAll("*").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0) return;
      if (r.right > limit + 2) {
        const label = `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}${el.className && typeof el.className === "string" ? "." + el.className.split(" ").slice(0, 2).join(".") : ""}`;
        if (!out.overflow.some((o) => o.label === label)) out.overflow.push({ label, overBy: Math.round(r.right - limit) });
      }
    });
    out.overflow = out.overflow.slice(0, 8);
    return out;
  });
}

await browser.close();

for (const [route, data] of Object.entries(report)) {
  console.log(`\n=== ${route}  (页面高 ${data.mainScrollHeight}px${data.docOverflowX > 0 ? `, 横向溢出 ${data.docOverflowX}px` : ""}) ===`);
  if (data.cards.length) data.cards.forEach((c) => console.log(`  卡片空白 ${String(c.slack).padStart(4)}px  ${c.label}  (卡 ${c.height} / 内容 ${c.content})`));
  if (data.grids.length) data.grids.forEach((g) => console.log(`  列不平衡 ${String(g.spread).padStart(4)}px  ${g.selector}  (${g.columns} 列)`));
  if (data.overflow.length) data.overflow.forEach((o) => console.log(`  溢出 ${o.overBy}px  ${o.label}`));
  if (!data.cards.length && !data.grids.length && !data.overflow.length) console.log("  （无异常）");
}

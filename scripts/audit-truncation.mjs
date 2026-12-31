// 截断审计：找出「文字被容器切掉 / 变成省略号」的元素。
//
// 为什么单独做一个：布局审计只能看出「卡片里空多少」，看不出「用户能不能读全」。
// 财务界面里被截断的常常正是关键信息（日历事件名、账户名、账单标签），
// 缩略图看不出来，靠人眼逐页翻 34 个视图也不现实。
//
// 用法：
//   node scripts/audit-truncation.mjs --base http://127.0.0.1:4173 --user admin --password '***'
//   node scripts/audit-truncation.mjs --base http://127.0.0.1:4180 --user audit --password 'Audit!2026' --register
import { createRequire } from "node:module";
import fs from "node:fs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright-core");
const CHROME = process.env.CHROMIUM_PATH;

const ROUTES = (() => {
  const html = fs.readFileSync(new URL("../Web/index.html", import.meta.url), "utf8");
  const routes = [...html.matchAll(/id="view-([a-z-]+)"/g)].map((match) => match[1]);
  if (!routes.length) throw new Error("没有从 Web/index.html 解析到任何 view-* 路由");
  return routes;
})();

const arg = (name, fallback) => {
  const index = process.argv.indexOf(`--${name}`);
  return index > -1 ? process.argv[index + 1] : fallback;
};
const BASE = arg("base", process.env.PREVIEW_BASE || "http://127.0.0.1:4173");
const USER = arg("user", process.env.AUDIT_USER || "");
const PASSWORD = arg("password", process.env.AUDIT_PASSWORD || "");
const REGISTER = process.argv.includes("--register");
const VIEWPORT = arg("viewport", "desktop") === "mobile" ? { width: 390, height: 844 } : { width: 1440, height: 1000 };
const LIMIT_PER_ROUTE = Number(arg("limit", "8"));

const browser = await chromium.launch({ executablePath: CHROME });
const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
const page = await context.newPage();
if (USER) {
  const endpoint = REGISTER ? "register" : "login";
  const response = await context.request.post(`${BASE}/api/auth/${endpoint}`, {
    data: { username: USER, password: PASSWORD, displayName: USER },
    headers: { "content-type": "application/json" },
  });
  if (!response.ok()) throw new Error(`${endpoint} 失败 ${response.status()}：${(await response.text()).slice(0, 200)}`);
}

const findings = {};
for (const route of ROUTES) {
  await page.goto("about:blank");
  await page.goto(`${BASE}/index.html#${route}`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1100);

  findings[route] = await page.evaluate(() => {
    const visible = (el) => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 2 || rect.height <= 2) return false;
      if (getComputedStyle(el).visibility === "hidden") return false;
      // 排除屏幕外的抽屉/侧边栏：窄屏下 .sidebar 被压成 1px 并移出视口，
      // 里面的品牌文字会一直报"被截断"，但用户根本看不到它。
      if (rect.right < 0 || rect.left > innerWidth) return false;
      for (let node = el.parentElement; node; node = node.parentElement) {
        if (node.getBoundingClientRect().width <= 3) return false;
      }
      return true;
    };
    const label = (el) => {
      const cls = typeof el.className === "string" ? el.className.trim().split(/\s+/).slice(0, 2).join(".") : "";
      return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}${cls ? `.${cls}` : ""}`;
    };
    const seen = new Set();
    const out = [];
    // 只看叶子节点：父节点被截断通常是子节点被截断的重复计数。
    for (const el of document.querySelectorAll("body *")) {
      if (el.children.length) continue;
      if (!visible(el)) continue;
      const text = (el.textContent || "").trim();
      if (text.length < 2) continue;
      const style = getComputedStyle(el);
      const clipped = el.scrollWidth > el.clientWidth + 2;
      const ellipsis = style.textOverflow === "ellipsis";
      if (!clipped || (!ellipsis && style.overflowX === "visible")) continue;
      // 单价、数字这类本来就短的跳过噪声
      const key = `${label(el)}|${text.slice(0, 12)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        el: label(el),
        text: text.slice(0, 32),
        visible: Math.round(el.clientWidth),
        needed: Math.round(el.scrollWidth),
        cut: Math.round(el.scrollWidth - el.clientWidth),
      });
    }
    return out.sort((a, b) => b.cut - a.cut);
  });
}

await browser.close();

let total = 0;
for (const [route, rows] of Object.entries(findings)) {
  if (!rows.length) continue;
  total += rows.length;
  console.log(`\n=== ${route}   ${rows.length} 处截断 ===`);
  for (const row of rows.slice(0, LIMIT_PER_ROUTE)) {
    console.log(`  切 ${String(row.cut).padStart(4)}px  ${row.el.padEnd(34)} 「${row.text}」 (可见 ${row.visible} / 需要 ${row.needed})`);
  }
  if (rows.length > LIMIT_PER_ROUTE) console.log(`  …还有 ${rows.length - LIMIT_PER_ROUTE} 处`);
}
console.log(`\n合计 ${total} 处文字截断，覆盖 ${Object.keys(findings).filter((route) => findings[route].length).length}/${ROUTES.length} 个视图`);
process.exit(total ? 0 : 0);

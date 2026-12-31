// 逐视图功能体检：一次性把 34 个页面的「空态、主动作、可疑数值、文案重复、内容密度」拉平对比，
// 用来定位「哪个页面其实没做完」，而不是靠人眼翻截图。
//
// 用法：
//   node scripts/audit-features.mjs --base http://127.0.0.1:4173 --user admin --password '***'
//   node scripts/audit-features.mjs --base http://127.0.0.1:4180 --user audit --password 'Audit!2026' --register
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

const browser = await chromium.launch({ executablePath: CHROME });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
const page = await context.newPage();
if (USER) {
  const endpoint = REGISTER ? "register" : "login";
  const response = await context.request.post(`${BASE}/api/auth/${endpoint}`, {
    data: { username: USER, password: PASSWORD, displayName: USER },
    headers: { "content-type": "application/json" },
  });
  if (!response.ok()) throw new Error(`${endpoint} 失败 ${response.status()}`);
}

const rows = [];
for (const route of ROUTES) {
  await page.goto("about:blank");
  await page.goto(`${BASE}/index.html#${route}`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(900);

  rows.push(await page.evaluate((name) => {
    const view = document.querySelector("section.view.active");
    const visible = (el) => el.getBoundingClientRect().height > 2;
    const text = (view?.innerText || "").replace(/\s+/g, " ").trim();
    const primary = [...(view?.querySelectorAll(".primary-button") || [])].filter(visible);
    const emptyStates = [...(view?.querySelectorAll(".empty-state, .panel-empty, .budget-empty, .calendar-empty-hint") || [])].filter(visible);
    // 可疑数值：只有 0 的指标行 / 占位符 / 负零 / 未定义
    const suspicious = [];
    const push = (label, value) => suspicious.push(`${label}=${value}`);
    for (const pattern of [/\bNaN\b/, /\bundefined\b/, /-\s?¥0(?!\d)/, /¥0(\.00)?(?!\d)/]) {
      const hit = text.match(pattern);
      if (hit) push(pattern.source, hit[0]);
    }
    // 段落重复：同一段副标题出现两次
    const paragraphs = [...(view?.querySelectorAll("p,small") || [])].filter(visible)
      .map((el) => (el.textContent || "").trim()).filter((t) => t.length >= 10);
    const dupParagraph = paragraphs.find((item, index) => paragraphs.indexOf(item) !== index) || "";
    // 主要动作：第一条 primary button 的文案
    const mainAction = primary[0]?.textContent?.trim().slice(0, 14) || "";
    const heading = view?.querySelector("h1, h2")?.textContent?.trim() || "";
    return {
      route: name, actual: view?.id?.replace(/^view-/, "") || "",
      heading,
      height: Math.round(view?.getBoundingClientRect().height || 0),
      cards: [...(view?.querySelectorAll(".card") || [])].filter(visible).length,
      primaryActions: primary.length,
      mainAction,
      emptyStates: emptyStates.length,
      emptyText: emptyStates[0]?.textContent?.replace(/\s+/g, " ").trim().slice(0, 40) || "",
      suspicious: [...new Set(suspicious)].slice(0, 3),
      dupParagraph: dupParagraph.slice(0, 40),
      textLength: text.length,
    };
  }, route));
}

await browser.close();

const pad = (value, width) => String(value).padEnd(width);
console.log(`${pad("视图", 16)}${pad("高度", 7)}${pad("卡片", 5)}${pad("主动作", 5)}${pad("空态", 5)}${pad("文案", 7)}可疑/问题`);
console.log("-".repeat(96));
for (const row of rows) {
  const flags = [];
  if(row.actual!==row.route)flags.push("实际打开 "+row.actual);
  if (row.primaryActions === 0) flags.push("无主动作");
  if (row.suspicious.length) flags.push(row.suspicious.join(","));
  if (row.dupParagraph) flags.push(`重复文案「${row.dupParagraph}」`);
  if (row.height < 500) flags.push("内容过空");
  console.log(`${pad(row.route, 16)}${pad(row.height, 7)}${pad(row.cards, 5)}${pad(row.primaryActions, 5)}${pad(row.emptyStates, 5)}${pad(row.textLength, 7)}${flags.join(" · ") || "—"}`);
}
const broken = rows.filter((row) => row.primaryActions === 0 || row.suspicious.length || row.dupParagraph || row.height < 500);
console.log(`\n${rows.length} 个视图，${broken.length} 个有信号：${broken.map((row) => row.route).join(" ")}`);

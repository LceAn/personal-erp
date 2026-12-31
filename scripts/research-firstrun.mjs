// 首次使用者体验调研取证脚本（只观察、不修复）。
//
// 目的：以「刚注册、什么都不懂」的视角走一遍完整流程，把每一步的
// 控制台报错、渲染异常、交互反馈与版式问题落成结构化 JSON + 截图，
// 供 docs/first-run-research.md 引用。所有断言都是「取证」而非「判定通过」。
//
// 用法（必须跑在独立数据目录上，不要污染真实 data/）：
//   ERP_DATA_FILE=/tmp/fr-research/data/state.json PORT=4179 node server/index.js &
//   BASE=http://127.0.0.1:4179 node scripts/research-firstrun.mjs
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { mkdir, writeFile } from "node:fs/promises";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright-core");

const BASE = process.env.BASE || "http://127.0.0.1:4179";
const OUT = process.env.OUT || "/tmp/fr-research";
const SHOTS = `${OUT}/shots`;
const EXECUTABLE = process.env.CHROMIUM_PATH;

await mkdir(SHOTS, { recursive: true });

const stamp = Date.now().toString().slice(-6);
const USER = { username: `firstrun${stamp}`, password: "FirstRun!2026", displayName: "首次体验" };

const browser = await chromium.launch({ executablePath: EXECUTABLE });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
const page = await context.newPage();

const report = { base: BASE, user: USER.username, startedAt: new Date().toISOString(), steps: [] };
let errors = [];
let consoleErrors = [];
let failedRequests = [];

page.on("pageerror", (error) => errors.push(String(error.stack || error).split("\n")[0]));
page.on("console", (message) => {
  if (message.type() === "error") consoleErrors.push(message.text().slice(0, 300));
});
page.on("response", (response) => {
  const url = response.url();
  if (response.status() >= 400 && !url.includes("/favicon")) failedRequests.push(`${response.status()} ${response.request().method()} ${url.replace(BASE, "")}`);
});

// ---- DOM 体检：每次快照都跑，专门找「用户能看见但代码里没打算露出来」的东西 ----
async function scan() {
  return page.evaluate(() => {
    const visible = (el) => {
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return false;
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    };
    const text = document.body.innerText || "";
    const anomalies = [];
    for (const pattern of [/undefined/g, /NaN/g, /Infinity/g, /\$\{/g, /\[object Object\]/g, /null(?![a-z])/gi]) {
      const found = text.match(pattern);
      if (found) anomalies.push(`${pattern.source} × ${found.length}`);
    }
    const ids = {};
    const duplicateIDs = [];
    for (const el of document.querySelectorAll("[id]")) {
      if (ids[el.id]) duplicateIDs.push(el.id);
      ids[el.id] = true;
    }
    const namelessInteractive = [...document.querySelectorAll("button, a, [role=button]")]
      .filter((el) => visible(el))
      .filter((el) => !(el.textContent || "").trim() && !el.getAttribute("aria-label") && !el.getAttribute("title"))
      .map((el) => el.className || el.tagName);
    const tinyTargets = [...document.querySelectorAll("button, a, input, select, [role=button]")]
      .filter((el) => visible(el))
      .map((el) => ({ el, rect: el.getBoundingClientRect() }))
      .filter(({ rect }) => rect.height < 28 || rect.width < 28)
      .map(({ el, rect }) => `${(el.textContent || el.tagName).trim().slice(0, 12)} ${Math.round(rect.width)}×${Math.round(rect.height)}`);
    const overflowing = [...document.querySelectorAll("section.view.active *")]
      .filter((el) => {
        if (!visible(el)) return false;
        const style = getComputedStyle(el);
        if (style.overflowX === "auto" || style.overflowX === "scroll") return false;
        return el.scrollWidth > el.clientWidth + 4 && el.clientWidth > 0;
      })
      .slice(0, 8)
      .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]} ${el.scrollWidth}>${el.clientWidth}`);
    const clipped = [...document.querySelectorAll("section.view.active *")]
      .filter((el) => visible(el) && el.children.length === 0)
      .filter((el) => {
        const style = getComputedStyle(el);
        return (style.overflow === "hidden" || style.textOverflow === "ellipsis") && el.scrollHeight > el.clientHeight + 4 && (el.textContent || "").trim();
      })
      .slice(0, 6)
      .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]} "${(el.textContent || "").trim().slice(0, 24)}"`);
    const activeView = document.querySelector("section.view.active")?.id || "(none)";
    const pageTitle = document.querySelector("#page-title")?.textContent?.trim() || "";
    return {
      activeView,
      pageTitle,
      documentOverflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
        ? `${document.documentElement.scrollWidth}>${document.documentElement.clientWidth}` : null,
      anomalies,
      duplicateIDs,
      namelessInteractive,
      tinyTargets,
      overflowing,
      clipped,
      bodyTextLength: text.length,
      visibleCards: [...document.querySelectorAll("section.view.active .card")].filter((el) => el.getBoundingClientRect().height > 0).length,
      emptyTexts: [...document.querySelectorAll("section.view.active .empty-state, section.view.active .empty")].map((el) => (el.textContent || "").trim().slice(0, 80)),
    };
  });
}

async function shot(name) {
  await page.waitForTimeout(320);
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: false });
}

async function step(name, action) {
  errors = [];
  consoleErrors = [];
  failedRequests = [];
  const entry = { name, at: new Date().toISOString() };
  try {
    await action();
    await page.waitForTimeout(260);
    entry.dom = await scan();
    await shot(name);
  } catch (error) {
    entry.error = String(error.message || error).split("\n")[0];
    try { await shot(`${name}--ERROR`); } catch (_) { /* 截图失败不影响取证 */ }
  }
  entry.pageErrors = [...errors];
  entry.consoleErrors = [...consoleErrors];
  entry.failedRequests = [...failedRequests];
  report.steps.push(entry);
  console.log(`${entry.error ? "✗" : "·"} ${name}${entry.error ? ` — ${entry.error}` : ""}${entry.pageErrors.length ? `  [pageerror ${entry.pageErrors.length}]` : ""}`);
  return entry;
}

async function gotoHash(hash) {
  // hash 路由只在启动时读一次，必须整页重载才能切视图。
  await page.goto("about:blank");
  await page.goto(`${BASE}/index.html${hash}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(420);
}

const clickText = async (selector) => {
  const handles = await page.$$(selector);
  for (const handle of handles) {
    if (await handle.isVisible()) { await handle.click(); return true; }
  }
  return false;
};

// ============ 1. 匿名首次访问 ============
await step("01-anon-landing", async () => {
  await gotoHash("");
});

// ============ 2. 注册（真实注册流程，第一个用户即管理员）============
await step("02-register-form", async () => {
  await page.click('[data-auth-tab="register"]');
  await page.fill("#auth-username", USER.username);
  await page.fill("#auth-display-name", USER.displayName);
  await page.fill("#auth-password", "12345678");
  await page.waitForTimeout(200);
});

await step("03-register-submit", async () => {
  await page.fill("#auth-password", USER.password);
  await page.click("#auth-submit");
  await page.waitForTimeout(1400);
});

// ============ 3. 首次进入大盘（新账户的真实首屏）============
await step("04-first-dashboard", async () => {
  await page.waitForTimeout(900);
});

// ============ 4. 侧边栏逐项点击（不是改 hash，而是真的点导航）============
const NAV = [
  ["05-nav-dashboard", "dashboard"],
  ["06-nav-cards", "cards"],
  ["07-nav-cards-manage", "cards-manage"],
  ["08-nav-cards-billing", "cards-billing"],
  ["09-nav-cards-strategy", "cards-strategy"],
  ["10-nav-assets", "assets"],
  ["11-nav-hobbies", "hobbies"],
  ["12-nav-insights", "insights"],
  ["13-nav-budget", "budget"],
  ["14-nav-logs", "logs"],
  ["15-nav-notifications", "notifications"],
  ["16-nav-settings", "settings"],
  ["17-nav-admin", "admin"],
];
for (const [name, view] of NAV) {
  await step(name, async () => {
    const ok = await clickText(`.nav-item[data-view="${view}"], .nav-sub-item[data-view="${view}"], .sidebar-tool[data-view="${view}"]`);
    if (!ok) throw new Error(`侧边栏找不到 ${view} 入口`);
    await page.waitForTimeout(420);
  });
}

// ============ 5. 记第一笔（键盘 n 打开弹窗，含空值提交）============
await step("18-log-dialog-open", async () => {
  await gotoHash("#dashboard");
  await page.keyboard.press("n");
  await page.waitForTimeout(420);
});

await step("19-log-empty-submit", async () => {
  await clickText("#submit-log");
  await page.waitForTimeout(400);
});

await step("20-log-fill-first", async () => {
  await page.fill("#log-amount", "38.5");
  await page.fill("#log-title", "楼下便利店");
  await page.waitForTimeout(200);
});

await step("21-log-submit-first", async () => {
  await clickText("#submit-log");
  await page.waitForTimeout(1200);
});

// ============ 6. 负数与 0 的边界输入 ============
await step("22-log-negative-amount", async () => {
  await page.keyboard.press("n");
  await page.waitForTimeout(320);
  await page.fill("#log-amount", "-500");
  await page.fill("#log-title", "负数测试");
  await clickText("#submit-log");
  await page.waitForTimeout(700);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
});

// ============ 7. 新增信用卡（含空提交校验）============
await step("23-card-dialog-empty", async () => {
  await gotoHash("#cards");
  await clickText("#add-card-button");
  await page.waitForTimeout(420);
  await clickText("#submit-card");
  await page.waitForTimeout(400);
});

await step("24-card-fill", async () => {
  await page.fill("#card-name", "经典白金卡");
  await page.fill("#card-bank", "招商银行");
  await page.fill("#card-limit", "50000");
  await page.fill("#card-last-four", "8888");
  await page.waitForTimeout(300);
});

await step("25-card-submit", async () => {
  await clickText("#submit-card");
  await page.waitForTimeout(1200);
});

// ============ 8. 预算：空态 + 一键套用 ============
await step("26-budget-empty", async () => {
  await gotoHash("#budget");
});

// ============ 9. 导入账单 ============
await step("27-import-missing", async () => {
  await gotoHash("#logs");
  const input = await page.$('input[type="file"]');
  if (!input) throw new Error("日志页没有找到导入入口");
});

// ============ 10. 全局搜索 ============
await step("28-command-palette", async () => {
  await gotoHash("#dashboard");
  await page.keyboard.press(process.platform === "darwin" ? "Meta+k" : "Control+k");
  await page.waitForTimeout(500);
  await page.keyboard.type("招商");
  await page.waitForTimeout(500);
});

// ============ 11. 设置四个分区 ============
for (const panel of ["account", "appearance", "notifications", "data"]) {
  await step(`29-settings-${panel}`, async () => {
    await page.keyboard.press("Escape");
    await gotoHash("#settings");
    await clickText(`[data-settings-tab="${panel}"]`);
    await page.waitForTimeout(420);
  });
}

// ============ 12. 深色主题 ============
await step("30-dark-theme", async () => {
  // 必须先落在应用源上才能写 localStorage（about:blank 会抛 SecurityError）。
  await gotoHash("#dashboard");
  await page.evaluate(() => localStorage.setItem("personal-erp.preferences.v1", JSON.stringify({...JSON.parse(localStorage.getItem("personal-erp.preferences.v1") || "{}"), theme: "dark"})));
  await gotoHash("#dashboard");
  await page.waitForTimeout(600);
});

// ============ 13. 移动端 390×844 ============
await page.setViewportSize({ width: 390, height: 844 });
for (const [name, hash] of [["31-mobile-dashboard", "#dashboard"], ["32-mobile-cards", "#cards"], ["33-mobile-budget", "#budget"], ["34-mobile-settings", "#settings"], ["35-mobile-log-dialog", "#dashboard"]]) {
  await step(name, async () => {
    await gotoHash(hash);
    if (name === "31-mobile-dashboard") {
      await page.evaluate(() => localStorage.setItem("personal-erp.preferences.v1", JSON.stringify({...JSON.parse(localStorage.getItem("personal-erp.preferences.v1") || "{}"), theme: "light"})));
      await gotoHash(hash);
    }
    if (name === "35-mobile-log-dialog") {
      if (!(await clickText("[data-open-log]"))) throw new Error("移动端找不到「记一笔」入口");
      await page.waitForTimeout(500);
    }
  });
}

report.finishedAt = new Date().toISOString();
await writeFile(`${OUT}/findings.json`, JSON.stringify(report, null, 2));

// ---- 终端摘要：只看「有东西可看」的步骤 ----
console.log("\n===== 摘要 =====");
for (const step of report.steps) {
  const flags = [];
  if (step.pageErrors?.length) flags.push(`pageerror:${step.pageErrors.length}`);
  if (step.consoleErrors?.length) flags.push(`console:${step.consoleErrors.length}`);
  if (step.failedRequests?.length) flags.push(`http:${step.failedRequests.length}`);
  if (step.dom?.anomalies?.length) flags.push(`文案异常:${step.dom.anomalies.join(",")}`);
  if (step.dom?.overflowing?.length) flags.push(`溢出:${step.dom.overflowing.length}`);
  if (step.dom?.tinyTargets?.length) flags.push(`小目标:${step.dom.tinyTargets.length}`);
  if (step.dom?.duplicateIDs?.length) flags.push(`重复id:${step.dom.duplicateIDs.join(",")}`);
  if (step.dom?.namelessInteractive?.length) flags.push(`无名控件:${step.dom.namelessInteractive.length}`);
  if (flags.length) console.log(`${step.name.padEnd(24)} ${flags.join("  ")}`);
}
await browser.close();

// 回归：设置 · 快捷键、侧边栏「更多」与版本号显示。
//
// 覆盖：
//   1. 侧边栏底部有「全部功能」入口，点开就是全部功能目录
//   2. 侧边栏与设置页都显示版本号（vX.Y.Z · build）
//   3. 快捷键可以改键，改完新键生效、旧键失效
//   4. 可以停用，停用后按键不再触发
//   5. 改到已被占用的键会被拒绝并提示
//   6. 「恢复默认」能回到初始键位
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("./lib/probe-chromium.cjs");

const BASE = process.env.PROBE_BASE || process.env.PREVIEW_BASE || "http://127.0.0.1:4173";
const EXECUTABLE = process.env.CHROMIUM_PATH;
const PREFS_KEY = "personal-erp.preferences.v1";

const results = [];
const check = (name, pass, detail = "") => {
  results.push({ name, pass });
  console.log(`${pass ? "✓" : "✗"} ${name}${detail ? `  — ${detail}` : ""}`);
};

const browser = await chromium.launch({ executablePath: EXECUTABLE });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const pageErrors = [];
page.on("pageerror", (error) => pageErrors.push(error.message));

const open = async (hash) => {
  await page.goto("about:blank");
  await page.goto(`${BASE}/index.html#${hash}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(900);
};

const logOpen = () => page.evaluate(() => Boolean(document.querySelector("#log-dialog")?.open));

// 0) 干净偏好
await open("dashboard");
await page.evaluate((key) => localStorage.removeItem(key), PREFS_KEY);
await page.reload({ waitUntil: "networkidle" });
await page.waitForTimeout(1000);

// 1) 更多入口
check("侧边栏底部有「全部功能」入口", await page.evaluate(() => {
  const button = document.querySelector(".sidebar-persistent [data-open-features]");
  return Boolean(button) && button.textContent.includes("全部功能") && button.getAttribute("aria-controls")==="mobile-more-sheet";
}));
await page.click(".sidebar-persistent [data-open-features]");
await page.waitForTimeout(600);
check("「全部功能」打开功能目录", await page.evaluate(() => Boolean(document.querySelector("#mobile-more-sheet")?.open)));
await page.keyboard.press("Escape");
await page.waitForTimeout(300);

// 2) 版本号
const version = await page.textContent("#app-version");
check("侧边栏显示版本号", /^v\d+\.\d+\.\d+ · \d{8}\.\d+$/.test(version.trim()), version.trim());
await open("settings?tab=account");
const detail = await page.textContent("#app-version-detail");
check("设置页显示版本与发布日期", /版本|v\d+\.\d+\.\d+/.test(detail) && /发布于/.test(detail), detail.trim());

// 3) 改键：记一笔 n → b
await open("settings?tab=shortcuts");
const rows = await page.evaluate(() => document.querySelectorAll("[data-shortcut-row]").length);
check("快捷键分区列出全部动作", rows >= 5, `${rows} 条`);
await page.click('[data-shortcut-edit="new-log"]');
await page.waitForTimeout(200);
await page.keyboard.press("b");
await page.waitForTimeout(400);
check("改键后键位显示更新", (await page.textContent('[data-shortcut-edit="new-log"]')).trim() === "B");
await open("dashboard");
await page.keyboard.press("b");
await page.waitForTimeout(500);
check("新键触发记一笔", await logOpen());
await page.keyboard.press("Escape");
await page.waitForTimeout(300);
await page.keyboard.press("n");
await page.waitForTimeout(400);
check("旧键不再触发", !(await logOpen()));

// 4) 冲突：把「记一笔」改成已经占用的 j
await open("settings?tab=shortcuts");
await page.click('[data-shortcut-edit="new-log"]');
await page.waitForTimeout(200);
await page.keyboard.press("j");
await page.waitForTimeout(400);
check("冲突的键被拒绝", (await page.evaluate(() => [...document.querySelectorAll(".toast")].map((el) => el.textContent).join(" "))).includes("已被"));

// 5) 停用
await page.uncheck('[data-shortcut-enable="new-log"]');
await page.waitForTimeout(400);
check("停用后显示「已停用」", (await page.textContent('[data-shortcut-edit="new-log"]')).includes("已停用"));
await open("dashboard");
await page.keyboard.press("b");
await page.waitForTimeout(400);
check("停用后按键不再触发", !(await logOpen()));

// 6) 恢复默认
await open("settings?tab=shortcuts");
await page.click("#shortcuts-reset");
await page.waitForTimeout(500);
await open("dashboard");
await page.keyboard.press("n");
await page.waitForTimeout(500);
check("恢复默认后 N 重新生效", await logOpen());
await page.keyboard.press("Escape");

check("全程无 pageerror", pageErrors.length === 0, pageErrors.join(" | ").slice(0, 160));

await browser.close();
const failed = results.filter((item) => !item.pass).length;
console.log(`\n${results.length - failed}/${results.length} 通过`);
process.exit(failed ? 1 : 0);

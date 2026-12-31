// 验证全局快捷键：N / C 唤起记一笔，且不干扰输入框与已打开的弹窗。
// 用法：node scripts/probe-shortcuts.mjs
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("./lib/probe-chromium.cjs");

const BASE = process.env.PREVIEW_BASE || "http://127.0.0.1:4173";
const EXECUTABLE = process.env.CHROMIUM_PATH;

const browser = await chromium.launch({ executablePath: EXECUTABLE });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

const results = [];
const check = (name, pass, detail = "") => {
  results.push({ name, pass, detail });
  console.log(`${pass ? "✓" : "✗"} ${name}${detail ? `  — ${detail}` : ""}`);
};

async function fresh(view = "dashboard") {
  await page.goto("about:blank");
  await page.goto(`${BASE}/index.html#${view}`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(450);
}

const logDialogOpen = () => page.evaluate(() => {
  const dialog = document.querySelector(".log-dialog");
  return Boolean(dialog && dialog.open);
});

// 1. 裸 N 唤起记一笔
await fresh();
await page.keyboard.press("n");
await page.waitForTimeout(250);
check("按 N 打开记一笔弹窗", await logDialogOpen());

// 2. 弹窗已开时按 N 不应重复触发（不报错、弹窗仍开）
await page.keyboard.press("n");
await page.waitForTimeout(200);
check("弹窗已开时按 N 不重复触发", await logDialogOpen());
await page.keyboard.press("Escape");
await page.waitForTimeout(200);

// 3. 裸 C 唤起
await fresh();
await page.keyboard.press("c");
await page.waitForTimeout(250);
check("按 C 打开记一笔弹窗", await logDialogOpen());
await page.keyboard.press("Escape");
await page.waitForTimeout(200);

// 4. 输入框内打字含 n/c 不应弹窗（最关键：别吞输入）
await fresh();
await page.click('[data-open-command]');
await page.waitForTimeout(300);
await page.fill("#command-input", "credit");
await page.waitForTimeout(250);
check("命令行输入框内输入含 c 的文本不弹记一笔", !(await logDialogOpen()), `输入值="${await page.inputValue("#command-input")}"`);
await page.keyboard.press("Escape");
await page.waitForTimeout(200);

// 5. 日志搜索框同理
await fresh("logs");
await page.click("#log-search");
await page.type("#log-search", "nc");
await page.waitForTimeout(250);
check("日志搜索框内输入 nc 不弹记一笔", !(await logDialogOpen()), `输入值="${await page.inputValue("#log-search")}"`);

// 6. 顶栏按钮可直接点开
await fresh();
await page.click(".topbar-log");
await page.waitForTimeout(300);
check("点击顶栏「记一笔」按钮打开弹窗", await logDialogOpen());
await page.keyboard.press("Escape");
await page.waitForTimeout(200);

// 7. Alt+N 不应触发（留给浏览器/系统）
await fresh();
await page.keyboard.press("Alt+n");
await page.waitForTimeout(250);
check("Alt+N 不触发记一笔", !(await logDialogOpen()));

// 8. Ctrl+N 仍应触发
await page.keyboard.press("Control+n");
await page.waitForTimeout(250);
check("Ctrl+N 触发记一笔", await logDialogOpen());

// 9. 「记一笔」在任何断点都只能有一个入口。
//    桌面走顶栏（.topbar-log），≤800px 走底部导航的悬浮按钮（.mobile-add）——
//    这两个断点此前各留了一个可见入口，390px 下同一个「＋」在一屏里出现两次。
const visibleEntries = () => page.evaluate(() => {
  const show = (el) => {
    const cs = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    return cs.display !== "none" && cs.visibility !== "hidden" && box.width > 0 && box.height > 0;
  };
  // 不能取 className.split(" ")[0]：顶栏按钮的类名是 `primary-button topbar-log`，
  // 首类会得到 primary-button。用类名列表本身来判定。
  return [...document.querySelectorAll("[data-open-log]")].filter(show).map((el) => String(el.className));
});

await page.setViewportSize({ width: 1440, height: 900 });
await fresh();
const desktopEntries = await visibleEntries();
check(
  "桌面端「记一笔」入口唯一（顶栏）",
  desktopEntries.length === 1 && desktopEntries[0].includes("topbar-log"),
  desktopEntries.join(" | ") || "无",
);

await page.setViewportSize({ width: 390, height: 844 });
await fresh();
const mobileEntries = await visibleEntries();
check(
  "窄屏「记一笔」入口唯一（底部导航）",
  mobileEntries.length === 1 && mobileEntries[0].includes("mobile-add"),
  mobileEntries.join(" | ") || "无",
);

// 10. 窄屏那个入口要真的能打开弹窗，而不只是「可见」
await page.click(".mobile-add");
await page.waitForTimeout(300);
check("点击底部导航「记一笔」打开弹窗", await logDialogOpen());

// 11. 日志页 j/k 键盘导航 + Enter 打开详情（列表行必须带 data-log-id）
await fresh("logs");
const kbIndex = () => page.evaluate(() => [...document.querySelectorAll("#all-logs [data-log-id]")].findIndex((row) => row.classList.contains("kb-active")));
await page.keyboard.press("j");
await page.keyboard.press("j");
await page.waitForTimeout(250);
check("日志页按 j 下移选中行", await kbIndex() === 1, `index=${await kbIndex()}`);
await page.keyboard.press("k");
await page.waitForTimeout(250);
check("日志页按 k 上移选中行", await kbIndex() === 0, `index=${await kbIndex()}`);
await page.keyboard.press("Enter");
await page.waitForTimeout(350);
check("日志页 Enter 打开选中行详情", await page.evaluate(() => Boolean(document.querySelector("#detail-dialog")?.open)));

await browser.close();

const failed = results.filter((item) => !item.pass);
console.log(`\n${results.length - failed.length}/${results.length} 通过`);
process.exit(failed.length ? 1 : 0);

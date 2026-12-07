// 回归：设置 · 侧边栏与视图（专注模式）。
//
// 覆盖用户真正会做的动作，而不只是"按钮存在"：
//   1. 清单渲染出所有导航条目
//   2. 取消勾选 → 侧边栏立刻消失、计数徽章更新
//   3. 刷新后仍然隐藏（偏好落 localStorage，不是内存态）
//   4. 「全部功能」与搜索同步隐藏
//   5. 极简模式只留三个常用入口
//   6. 不允许把入口全部关掉（至少保留一个）
//   7. 全部显示能恢复
//
// 用法：node scripts/probe-nav-customize.mjs（PREVIEW_BASE / PROBE_COOKIE 由 run-probes 注入）
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("./lib/probe-chromium.cjs");

const BASE = process.env.PROBE_BASE || process.env.PREVIEW_BASE || "http://127.0.0.1:4173";
const PREFS_KEY = "personal-erp.preferences.v1";

const results = [];
const check = (name, pass, detail = "") => {
  results.push({ name, pass });
  console.log(`${pass ? "✓" : "✗"} ${name}${detail ? `  — ${detail}` : ""}`);
};

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const pageErrors = [];
page.on("pageerror", (error) => pageErrors.push(error.message));

const openNavSettings = async () => {
  await page.goto("about:blank");
  await page.goto(`${BASE}/index.html#settings?tab=navigation`, { waitUntil: "networkidle" });
  await page.waitForTimeout(900);
};

// 从一个干净偏好开始，避免上一次运行残留影响断言
await page.goto(`${BASE}/index.html#settings?tab=navigation`, { waitUntil: "domcontentloaded" });
await page.evaluate((key) => localStorage.removeItem(key), PREFS_KEY);
await page.reload({ waitUntil: "networkidle" });
await page.waitForTimeout(1000);

const total = await page.evaluate(() => document.querySelectorAll("[data-nav-toggle-item]").length);
check("设置分区渲染出全部导航条目", total >= 25, `${total} 项`);
// 分区在 R89 改名为「显示与操作」，「侧边栏与视图」降为它的子页。
check("页面标题跟随分区", (await page.textContent("#page-title")).trim() === "显示与操作", await page.textContent("#page-title"));

const sidebarHas = (word) => page.evaluate((text) => (document.querySelector(".nav-list")?.textContent || "").includes(text), word);
check("初始状态侧边栏含「游戏库」", await sidebarHas("游戏库"));

// 2. 取消勾选
await page.evaluate(() => {
  const box = document.querySelector('[data-nav-toggle-item="games"]');
  box.checked = false;
  box.dispatchEvent(new Event("change", { bubbles: true }));
});
await page.waitForTimeout(500);
check("取消勾选后侧边栏不再有「游戏库」", !(await sidebarHas("游戏库")));
check("计数徽章显示已隐藏数量", /已隐藏 1 项/.test(await page.textContent("#nav-visibility-count")), await page.textContent("#nav-visibility-count"));
check("偏好写入 localStorage", await page.evaluate((key) => JSON.parse(localStorage.getItem(key) || "{}").hiddenNav?.includes("games") === true, PREFS_KEY));

// 3. 刷新后仍隐藏
await page.reload({ waitUntil: "networkidle" });
await page.waitForTimeout(1000);
check("刷新后仍然隐藏", !(await sidebarHas("游戏库")));

// 4. 全部功能与搜索
await page.evaluate(() => document.querySelector("[data-open-features]")?.click());
await page.waitForTimeout(600);
const directory = await page.evaluate(() => ({
  hasGames: /游戏库/.test(document.querySelector("#mobile-more-sheet")?.textContent || ""),
  items: document.querySelectorAll("#mobile-more-sheet [data-feature-item]").length,
}));
check("「全部功能」里也不再出现", !directory.hasGames, `${directory.items} 个入口`);
await page.fill("#feature-search", "旅行");
await page.waitForTimeout(400);
check("重渲染后搜索仍然可用", /找到 \d+ 个功能入口/.test(await page.textContent("#feature-search-status")), await page.textContent("#feature-search-status"));
await page.keyboard.press("Escape");
await page.waitForTimeout(300);

// 5. 场景预设 + 撤销
await openNavSettings();
const presets = await page.evaluate(() => document.querySelectorAll("[data-nav-preset]").length);
// 预设会随场景增加（记账 / 家庭资产 / 生活记录 / 极简 / …），只断言「至少四个起点」。
check("提供场景预设作为起点", presets >= 4, `${presets} 个预设`);
// 此时账本里已经隐藏了「游戏库」，撤销应当精确回到这个状态（而不是清零）
const beforePreset = await page.evaluate((key) => (JSON.parse(localStorage.getItem(key) || "{}").hiddenNav || []).slice().sort().join(","), PREFS_KEY);
// 分组数会随产品加模块变化，先读一次现状，撤销后与它比较。
const groupsBefore = await page.evaluate(() => document.querySelectorAll("[data-sidebar-group]").length);
await page.click('[data-nav-preset="minimal"]');
// 套用预设会重渲染侧边栏，等「日常财务」入口真的出现再读，否则会读到渲染前的空列表。
await page.waitForSelector(".nav-list > .nav-item", { timeout: 5000 }).catch(() => {});
await page.waitForTimeout(400);
const focus = await page.evaluate(() => ({
  groups: document.querySelectorAll("[data-sidebar-group]").length,
  primary: [...document.querySelectorAll(".nav-list > .nav-item:not(.nav-directory)")].map((el) => el.textContent.trim()),
  active: document.querySelector("[data-nav-preset].is-active")?.dataset.navPreset,
}));
// 侧边栏的「日常财务」已合并成单个入口（点进去再由 home 视图内部分流），
// 不再是三个并列按钮，断言跟着改成「只剩这一个入口」。
check("「极简」预设只保留日常财务入口", focus.groups === 0 && focus.primary.length === 1 && /日常财务/.test(focus.primary[0]), `${focus.groups} 个分组 / ${focus.primary.join("、")}`);
check("预设套用后自身高亮", focus.active === "minimal", String(focus.active));
check("批量改动给出撤销入口", await page.evaluate(() => Boolean(document.querySelector(".toast-action"))));
await page.click(".toast-action");
await page.waitForTimeout(600);
const undone = await page.evaluate((key) => ({
  groups: document.querySelectorAll("[data-sidebar-group]").length,
  stored: (JSON.parse(localStorage.getItem(key) || "{}").hiddenNav || []).slice().sort().join(","),
}), PREFS_KEY);
check("撤销能精确还原到操作前", undone.groups === groupsBefore && undone.stored === beforePreset, `${undone.stored || "(空)"} vs ${beforePreset || "(空)"} · ${undone.groups}/${groupsBefore} 组`);

// 5b. 整组开关（条数会随产品加模块变化，先从表头读出总数再断言）
const lifeTotal = await page.evaluate(() => {
  const text = document.querySelector('[data-nav-group="life"] .nav-visibility-group-actions b')?.textContent || "";
  return Number(text.split("/")[1] || 0);
});
await page.click('[data-nav-group-toggle="life"]');
await page.waitForTimeout(600);
const grouped = await page.evaluate(() => ({
  hasTravel: /旅行/.test(document.querySelector(".nav-list")?.textContent || ""),
  count: document.querySelector('[data-nav-group="life"] .nav-visibility-group-actions b')?.textContent,
}));
check("整组隐藏会一次收起该组全部入口", !grouped.hasTravel && grouped.count === `0/${lifeTotal}`, `剩余 ${grouped.count}（该组共 ${lifeTotal} 项）`);

// 5c. 列表搜索只过滤显示
const beforeSearch = await page.evaluate(() => [...document.querySelectorAll("[data-nav-row]")].filter((row) => !row.hidden).length);
await page.fill("#nav-visibility-search", "预算");
await page.waitForTimeout(400);
// 不写死 id 清单：导航会随产品扩展新增入口（「AI 助手」就自带「预算」字样）。
// 断言的是「过滤生效且只留下命中项」，而不是「恰好这三条」。
const filtered = await page.evaluate(() => [...document.querySelectorAll("[data-nav-row]")]
  .filter((row) => !row.hidden)
  .map((row) => ({ id: row.dataset.navRow, text: row.textContent })));
check(
  "搜索只过滤列表、不改配置",
  filtered.length >= 2 && filtered.length < beforeSearch && filtered.every((row) => row.text.includes("预算")),
  `${filtered.length}/${beforeSearch} 条：${filtered.map((row) => row.id).join(",")}`,
);
await page.fill("#nav-visibility-search", "");

// 6. 全部关掉的守卫：逐个取消，最后一项必须留住
await page.click("#nav-visibility-show-all");
await page.waitForTimeout(500);
for (let i = 0; i < 40; i += 1) {
  const next = await page.evaluate(() => {
    const box = [...document.querySelectorAll("[data-nav-toggle-item]")].find((el) => el.checked);
    if (!box) return "none";
    box.checked = false;
    box.dispatchEvent(new Event("change", { bubbles: true }));
    return box.dataset.navToggleItem;
  });
  if (next === "none") break;
  await page.waitForTimeout(90);
}
const guarded = await page.evaluate((key) => ({
  checked: document.querySelectorAll("[data-nav-toggle-item]:checked").length,
  stored: (JSON.parse(localStorage.getItem(key) || "{}").hiddenNav || []).length,
  navEntries: document.querySelectorAll(".nav-list .nav-item:not(.nav-directory), .nav-list .nav-sub-item").length,
}), PREFS_KEY);
check("不允许把入口全部关掉", guarded.checked === 1 && guarded.navEntries >= 1, `仍勾选 ${guarded.checked} 项 / 侧边栏 ${guarded.navEntries} 个入口`);

// 7. 全部显示
await page.click("#nav-visibility-show-all");
await page.waitForTimeout(600);
const restored = await page.evaluate((key) => ({
  checked: document.querySelectorAll("[data-nav-toggle-item]:checked").length,
  total: document.querySelectorAll("[data-nav-toggle-item]").length,
  stored: (JSON.parse(localStorage.getItem(key) || "{}").hiddenNav || []).length,
  groups: document.querySelectorAll("[data-sidebar-group]").length,
}), PREFS_KEY);
check("「全部显示」恢复所有入口", restored.checked === restored.total && restored.stored === 0 && restored.groups === groupsBefore, JSON.stringify(restored));

check("全程无 pageerror", pageErrors.length === 0, pageErrors.join(" | ").slice(0, 160));

await browser.close();
const failed = results.filter((item) => !item.pass).length;
console.log(`\n${results.length - failed}/${results.length} 通过`);
process.exit(failed ? 1 : 0);

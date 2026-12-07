// 验证设置页：分区导航、单一入口、以及「每个开关只出现一次」。
//
// 背景：全站配置原先散在个人中心（偏好）、消息中心右侧栏（提醒开关/Webhook）
// 和顶栏「数据管理」弹窗三处，且没有设置页。收拢成设置页后，
// UI 上最容易回归的是「同一个控件又跑回别处」或「分区切不动」。
//
// 用法：先起静态服务（python3 -m http.server 4173 --directory Web），再
//   node scripts/probe-settings.mjs
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("./lib/probe-chromium.cjs");

const BASE = process.env.PREVIEW_BASE || "http://127.0.0.1:4173";
const SHOT_DIR = process.env.SHOT_DIR || "";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

const problems = [];
// 静态预览服务没有后端，/api/* 的 404 是预期行为（前端会退回示例账本），
// 不能因为它们就把探针判红。真正要抓的是静态资源缺失与脚本报错。
const isApiCall = (url) => /\/api\//.test(url || "");
page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
page.on("response", (response) => {
  if (response.status() >= 400 && !isApiCall(response.url())) problems.push(`${response.status()} ${response.url()}`);
});
page.on("console", (message) => {
  if (message.type() !== "error") return;
  // 资源加载失败的 console 文本里没有 URL，得靠 location().url 判断来源。
  if (isApiCall(message.location()?.url)) return;
  if (/Failed to load resource/.test(message.text()) && problems.some((item) => item.startsWith("40") || item.startsWith("50"))) return;
  problems.push(`console: ${message.text()}`);
});

const results = [];
const check = (name, pass, detail = "") => {
  results.push({ name, pass });
  console.log(`${pass ? "✓" : "✗"} ${name}${detail ? `  — ${detail}` : ""}`);
};

// 应用只在启动时读一次 location.hash，没有 hashchange 监听 —— 每次必须整页重载。
async function fresh(hash = "dashboard") {
  await page.goto("about:blank");
  await page.goto(`${BASE}/index.html#${hash}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(350);
}

const visible = (selector) => page.evaluate((sel) => {
  const el = document.querySelector(sel);
  if (!el) return false;
  const cs = getComputedStyle(el);
  const box = el.getBoundingClientRect();
  return cs.display !== "none" && cs.visibility !== "hidden" && box.width > 0 && box.height > 0;
}, selector);

const activeTab = () => page.evaluate(() => document.querySelector("#settings-nav .settings-nav-item.active")?.dataset.settingsTab || "");
const visiblePanels = () => page.evaluate(() => [...document.querySelectorAll("[data-settings-panel]")].filter((p) => getComputedStyle(p).display !== "none").map((p) => p.dataset.settingsPanel));

// 1-2. 设置页可达，且一次只显示一个分区
await page.setViewportSize({ width: 1440, height: 900 });
// 0. 设置入口：侧边栏底部工具行的齿轮（与主题、数据管理同款图标按钮）。
// 以前是「更多」旁边的文字项，横向占一整行；现在收成图标，且必须与另两个工具按钮同尺寸。
await fresh("dashboard");
const gear = await page.evaluate(() => {
  const tool = document.querySelector('.sidebar-tools [data-view="settings"]');
  if (!tool) return { found: false };
  const box = tool.getBoundingClientRect();
  const tools = [...document.querySelectorAll(".sidebar-tools .sidebar-tool")].map((el) => {
    const r = el.getBoundingClientRect();
    return { w: Math.round(r.width), h: Math.round(r.height), label: el.getAttribute("aria-label") || "" };
  });
  return {
    found: true,
    w: Math.round(box.width),
    h: Math.round(box.height),
    visible: box.width > 0 && box.height > 0,
    sameSize: tools.every((t) => t.w === Math.round(box.width) && t.h === Math.round(box.height)),
    toolCount: tools.length,
    labels: tools.map((t) => t.label),
    textItems: [...document.querySelectorAll('.sidebar-persistent .nav-item[data-view="settings"]')].length,
  };
});
check("设置入口是工具行的图标按钮", gear.found && gear.visible, gear.found ? `${gear.w}×${gear.h}` : "未找到");
check("设置按钮与主题、数据管理同尺寸", gear.sameSize === true, `${gear.toolCount} 个工具：${gear.labels.join(" / ")}`);
check("侧边栏不再保留文字版设置项", gear.textItems === 0, `${gear.textItems} 个`);

await page.click('.sidebar-tools [data-view="settings"]');
await page.waitForTimeout(600);
const opened = await page.evaluate(() => ({
  view: document.querySelector("section.view.active")?.id || "",
  active: document.querySelector('.sidebar-tools [data-view="settings"]')?.classList.contains("active") || false,
}));
check("点齿轮进入设置页并高亮自身", opened.view === "view-settings" && opened.active === true, `${opened.view} · active=${opened.active}`);

// 折叠态：三个图标纵向排列，必须全部落在侧边栏宽度内（曾被父级 overflow 裁掉齿轮）。
await page.evaluate(() => document.body.classList.add("sidebar-collapsed"));
await page.waitForTimeout(400);
const collapsed = await page.evaluate(() => {
  const sidebar = document.querySelector(".sidebar");
  const limit = sidebar.getBoundingClientRect().right;
  const buttons = [...document.querySelectorAll(".sidebar-tools .sidebar-tool")].map((el) => el.getBoundingClientRect());
  return {
    count: buttons.length,
    clipped: buttons.filter((r) => r.right > limit + 1 || r.width === 0).length,
    column: (() => { const rows = new Set(buttons.map((r) => Math.round(r.y))); return rows.size === buttons.length; })(),
  };
});
check("折叠态三个图标都完整可见", collapsed.count === 3 && collapsed.clipped === 0, `${collapsed.count} 个，被裁 ${collapsed.clipped}`);
check("折叠态图标纵向排列", collapsed.column === true);
await page.evaluate(() => document.body.classList.remove("sidebar-collapsed"));

// 0b. 关于入口：从设置分区导航移到了版本号旁的圆圈感叹号（设置页里不再多一个「关于与指南」）。
await fresh("settings");
const aboutEntry = await page.evaluate(() => {
  const nav = document.querySelector("#settings-nav");
  const button = document.querySelector(".sidebar-version-info");
  const version = document.getElementById("app-version");
  const box = button?.getBoundingClientRect();
  const vbox = version?.getBoundingClientRect();
  // 非管理员视角：管理控制台与分隔线都应一并消失，否则会留下一条孤线。
  document.body.classList.remove("is-admin");
  const adminVisible = [...document.querySelectorAll('#settings-nav [data-view="admin"]')].filter((el) => el.getClientRects().length > 0).length;
  const dividerVisible = [...document.querySelectorAll("#settings-nav .settings-nav-divider")].filter((el) => el.getClientRects().length > 0).length;
  document.body.classList.add("is-admin");
  return {
    aboutInNav: nav.querySelectorAll('[data-view="about"]').length,
    found: Boolean(button),
    size: box ? `${Math.round(box.width)}×${Math.round(box.height)}` : "",
    sameRow: Boolean(box && vbox && Math.abs((box.top + box.bottom) / 2 - (vbox.top + vbox.bottom) / 2) < 8),
    leftOfVersion: Boolean(box && vbox && box.right <= vbox.left + 2),
    adminVisible,
    dividerVisible,
  };
});
check("设置分区导航里不再有「关于与指南」", aboutEntry.aboutInNav === 0, `${aboutEntry.aboutInNav} 个`);
check("关于入口是版本号旁的圆圈图标", aboutEntry.found && aboutEntry.sameRow && aboutEntry.leftOfVersion, `${aboutEntry.size} · 同排=${aboutEntry.sameRow}`);
check("非管理员看不到管理控制台与分隔线", aboutEntry.adminVisible === 0 && aboutEntry.dividerVisible === 0, `控制台 ${aboutEntry.adminVisible} · 分隔线 ${aboutEntry.dividerVisible}`);

await page.click(".sidebar-version-info");
await page.waitForTimeout(700);
const aboutOpen = await page.evaluate(() => ({
  view: document.querySelector("section.view.active")?.id || "",
  title: document.getElementById("page-title")?.textContent?.trim() || "",
  infoActive: document.querySelector(".sidebar-version-info")?.classList.contains("active") || false,
  gearActive: document.querySelector("[data-sidebar-system]")?.classList.contains("active") || false,
}));
check("点圆圈图标进入关于页", aboutOpen.view === "view-about", `${aboutOpen.view} · ${aboutOpen.title}`);
check("关于页点亮圆圈图标而非设置齿轮", aboutOpen.infoActive === true && aboutOpen.gearActive === false, `info=${aboutOpen.infoActive} gear=${aboutOpen.gearActive}`);

await fresh("settings");
check("设置视图存在且可见", await visible("#view-settings"));

// 分区会随产品扩展（现在已有 account / appearance / notifications / data /
// integrations / api …），断言"恰好四个"会一直误报。这里改成结构性断言：
// 至少四个、彼此不重复、并且每个 tab 都能落到同名面板上（下面逐项验证）。
const tabs = await page.evaluate(() => [...document.querySelectorAll("#settings-nav [data-settings-tab]")]
  .map((el) => el.dataset.settingsTab)
  .filter(Boolean));
check("分区导航至少四项且不重复", tabs.length >= 4 && new Set(tabs).size === tabs.length, tabs.join(", "));

// 2b. 分区导航已经分组：九个平铺项要按「账户 / 偏好与交互 / 接入与系统」聚合，
// 否则用户得从第一条扫到最后一条。描述必须单行——曾有一条换行把整列行高拉花。
const grouping = await page.evaluate(() => ({
  labels: [...document.querySelectorAll("#settings-nav .settings-nav-label")].map((el) => el.textContent.trim()),
  // 单行高度 = line-height（实测 19.2px）；超过 1.5 倍才说明折了行。
  multiLine: [...document.querySelectorAll("#settings-nav .settings-nav-item small")]
    .filter((el) => {
      const cs = getComputedStyle(el);
      const lineHeight = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4 || 16;
      return el.getBoundingClientRect().height > lineHeight * 1.5;
    })
    .map((el) => el.textContent.trim()),
  ariaCurrent: document.querySelectorAll('#settings-nav [data-settings-tab][aria-current="page"]').length,
}));
check("分区导航按三组聚合", grouping.labels.length === 3, grouping.labels.join(" / "));
check("分区描述都是单行", grouping.multiLine.length === 0, grouping.multiLine.join(" / ") || "全部单行");
check("当前分区带 aria-current", grouping.ariaCurrent === 1, `${grouping.ariaCurrent} 个`);

const perTab = [];
for (const tab of tabs) {
  await page.click(`#settings-nav [data-settings-tab="${tab}"]`);
  await page.waitForTimeout(180);
  const shown = await visiblePanels();
  perTab.push(`${tab}:${shown.join("+")}/active=${await activeTab()}`);
  const ok = shown.length === 1 && shown[0] === tab && (await activeTab()) === tab;
  check(`切换到「${tab}」只显示该分区`, ok, shown.join("+"));
  if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/settings-${tab}.png` });
}

// 2c. 分区内的三级页签：有页签的分区，点每一页都应只显示它自己，aria 同步。
const subpageGroups = await page.evaluate(() => [...document.querySelectorAll("[data-settings-panel]")]
  .filter((panel) => panel.querySelector("[data-settings-subpage]"))
  .map((panel) => ({
    tab: panel.dataset.settingsPanel,
    pages: [...panel.querySelectorAll("[data-settings-subpage]")].map((button) => button.dataset.settingsSubpage),
  })));
check("内容跨意图的分区都提供了页内页签", subpageGroups.length >= 4, subpageGroups.map((g) => `${g.tab}×${g.pages.length}`).join(" "));
for (const group of subpageGroups) {
  await page.click(`#settings-nav [data-settings-tab="${group.tab}"]`);
  await page.waitForTimeout(200);
  for (const subpage of group.pages) {
    await page.click(`[data-settings-panel="${group.tab}"] [data-settings-subpage="${subpage}"]`);
    await page.waitForTimeout(150);
    const state = await page.evaluate(({ tab }) => {
      const panel = document.querySelector(`[data-settings-panel="${tab}"]`);
      return {
        visible: [...panel.querySelectorAll("[data-settings-subpage-panel]")].filter((section) => !section.hidden).map((section) => section.dataset.settingsSubpagePanel),
        selected: [...panel.querySelectorAll("[data-settings-subpage]")].filter((button) => button.getAttribute("aria-selected") === "true").map((button) => button.dataset.settingsSubpage),
      };
    }, { tab: group.tab });
    check(`${group.tab} / ${subpage} 只显示本页且状态同步`, state.visible.length === 1 && state.visible[0] === subpage && state.selected.length === 1 && state.selected[0] === subpage, `可见 ${state.visible.join("+")} · aria ${state.selected.join("+")}`);
  }
}

// 2d. 记忆：切走再切回同一分区，应回到上次停留的子页而不是第一页。
await page.click('#settings-nav [data-settings-tab="data"]');
await page.waitForTimeout(200);
await page.click('[data-settings-panel="data"] [data-settings-subpage="recycle"]');
await page.waitForTimeout(200);
await page.click('#settings-nav [data-settings-tab="account"]');
await page.waitForTimeout(200);
await page.click('#settings-nav [data-settings-tab="data"]');
await page.waitForTimeout(250);
const remembered = await page.evaluate(() => [...document.querySelectorAll('[data-settings-panel="data"] [data-settings-subpage-panel]')]
  .filter((section) => !section.hidden).map((section) => section.dataset.settingsSubpagePanel));
check("切回分区时恢复上次停留的子页", remembered.join() === "recycle", remembered.join(",") || "(空)");

// 3. 每个偏好控件在 DOM 里只出现一次（防止旧位置被偷偷加回来）。
// webhook-url / save-webhook / test-webhook 已随集成面板改版被
// integration-account / integration-endpoint 取代，旧 id 直接写在这里会永远 0 个。
// 断言同时区分「缺失」与「重复」：以前把 0 个也叫"重复"，排查时会被带偏。
const dup = await page.evaluate(() => {
  const ids = ["preference-theme", "preference-page-size", "preference-money", "preference-days", "notification-push-toggle", "integration-account", "integration-endpoint", "enable-push", "recycle-list", "data-ledger-stats", "restore-pre-import"];
  return ids.map((id) => ({ id, count: document.querySelectorAll(`#${id}`).length }));
});
const missing = dup.filter((item) => item.count === 0).map((item) => item.id);
const repeated = dup.filter((item) => item.count > 1).map((item) => `${item.id}×${item.count}`);
check("每个设置控件在 DOM 中唯一", missing.length === 0 && repeated.length === 0,
  [missing.length ? `缺失: ${missing.join(", ")}` : "", repeated.length ? `重复: ${repeated.join(", ")}` : ""].filter(Boolean).join(" · ") || `${dup.length} 项各 1 个`);

// 4. 消息中心不再夹带设置；只有一个入口指向设置页
await fresh("notifications");
const notificationPage = await page.evaluate(() => ({
  aside: Boolean(document.querySelector(".notification-settings")),
  entries: [...document.querySelectorAll("#view-notifications [data-settings-tab]")].map((el) => el.dataset.settingsTab),
  hasPushToggle: Boolean(document.querySelector("#view-notifications [data-toggle-push]")),
}));
check("消息中心不再夹带提醒设置", !notificationPage.aside && !notificationPage.hasPushToggle);
// 只要求「有入口但不夹带设置本体」：页头 CTA 和卡片内的「管理」都指向提醒设置，
// 属于同一目的的两个入口，不算重复配置。
check("消息中心保留提醒设置入口", notificationPage.entries.length >= 1, `${notificationPage.entries.length} 个入口`);
if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/notifications-after.png` });

// 5. 从消息中心的「提醒设置 →」跳过去，应落在提醒分区
await page.click("#view-notifications [data-settings-tab]");
await page.waitForTimeout(300);
check("「提醒设置 →」落到设置页的提醒分区", (await activeTab()) === "notifications" && (await visible("#view-settings")), `activeTab=${await activeTab()}`);

// 6. 顶栏「数据管理」也应落到数据与备份分区，且内容已填充
await fresh("dashboard");
await page.click("[data-open-data-menu]");
await page.waitForTimeout(350);
const dataPanel = await page.evaluate(() => ({
  tab: document.querySelector("#settings-nav .settings-nav-item.active")?.dataset.settingsTab,
  ledger: document.querySelector("#data-ledger-stats")?.textContent || "",
  pending: document.querySelector("#pending-data-summary")?.textContent || "",
  recycle: document.querySelector("#recycle-list")?.textContent?.trim() || "",
}));
check("顶栏「数据管理」落到数据与备份分区", dataPanel.tab === "data", `activeTab=${dataPanel.tab}`);
check("数据分区已填充存储概览", dataPanel.ledger.includes("条日志") && dataPanel.pending.length > 0, `${dataPanel.ledger.slice(0, 40)}…`);
check("回收站有内容或空态说明", dataPanel.recycle.length > 0, dataPanel.recycle.slice(0, 30));

// 7. 收拢后「记一笔」仍只有 1 个可见入口（防止回归）
for (const [name, width] of [["桌面", 1440], ["窄屏", 390]]) {
  await page.setViewportSize({ width, height: 900 });
  await fresh("settings");
  const entries = await page.evaluate(() => [...document.querySelectorAll("[data-open-log]")].filter((el) => {
    const cs = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    return cs.display !== "none" && box.width > 0 && box.height > 0;
  }).map((el) => String(el.className)));
  check(`${name}下「记一笔」入口仍唯一`, entries.length === 1, entries.join(" | ") || "无");
}

// 8. 窄屏（390）下设置页自身不能破版：导航横排可滚、分区仍互斥、页面不横向溢出
await page.setViewportSize({ width: 390, height: 844 });
await fresh("settings");
const mobile = await page.evaluate(() => {
  const nav = document.querySelector("#settings-nav");
  const navBox = nav.getBoundingClientRect();
  const items = [...nav.querySelectorAll(".settings-nav-item")].map((el) => el.getBoundingClientRect());
  return {
    navOverflowX: getComputedStyle(nav).overflowX,
    // 横排时各条目应大致在同一行（top 相差不超过一行的高度）
    sameRow: items.length > 1 && Math.max(...items.map((b) => b.top)) - Math.min(...items.map((b) => b.top)) < 8,
    docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  };
});
check("窄屏分区导航横排且可横向滚动", mobile.navOverflowX === "auto" && mobile.sameRow, `overflowX=${mobile.navOverflowX} 同行=${mobile.sameRow}`);
check("窄屏设置页无横向溢出", mobile.docOverflow <= 0, `溢出 ${mobile.docOverflow}px`);

// 同样要过滤空值：.settings-nav-item 里混着没有 data-settings-tab 的装饰节点，
// 用 [data-settings-tab=""] 去点会命中别的元素（被相邻按钮挡住，30 秒超时）。
const mobileTabs = await page.evaluate(() => [...document.querySelectorAll("#settings-nav .settings-nav-item")]
  .map((el) => el.dataset.settingsTab)
  .filter(Boolean));
for (const tab of mobileTabs) {
  // 窄屏分区导航是横向滚动条 + sticky 定位，Playwright 的 click 会被相邻按钮
  // 挡住而 30 秒超时；这里直接触发元素 click（只关心切换结果，不测命中区域）。
  await page.evaluate((value) => document.querySelector(`#settings-nav [data-settings-tab="${value}"]`)?.click(), tab);
  await page.waitForTimeout(160);
  const shown = await visiblePanels();
  check(`窄屏切换到「${tab}」只显示该分区`, shown.length === 1 && shown[0] === tab, shown.join("+"));
}

// 9. 控制台无报错
check("无控制台错误", problems.length === 0, problems.slice(0, 3).join(" | "));

await browser.close();

const failed = results.filter((item) => !item.pass);
console.log(`\n${results.length - failed.length}/${results.length} 通过`);
process.exit(failed.length ? 1 : 0);

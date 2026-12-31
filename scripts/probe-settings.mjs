// 验证设置页：分区导航、单一入口、以及「每个开关只出现一次」。
//
// 背景：全站配置原先散在个人中心（偏好）、消息中心右侧栏（提醒开关/Webhook）
// 和账号菜单「数据与备份」弹窗三处，且没有设置页。收拢成设置页后，
// UI 上最容易回归的是「同一个控件又跑回别处」或「分区切不动」。
//
// 用法：先起静态服务（python3 -m http.server 4173 --directory Web），再
//   node scripts/probe-settings.mjs
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("./lib/probe-chromium.cjs");

const BASE = process.env.PREVIEW_BASE || "http://127.0.0.1:4173";
const EXECUTABLE = process.env.CHROMIUM_PATH;
const SHOT_DIR = process.env.SHOT_DIR || "";

const browser = await chromium.launch({ executablePath: EXECUTABLE });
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
// 设置、关于与数据管理已集中到账号菜单。
await fresh("calendar");
await page.click('#sidebar-account-toggle');
check("账号菜单同时提供设置、主题和数据管理",await page.locator('#account-shell-menu :is([data-account-menu-profile],#theme-toggle,[data-settings-tab=data]):visible').count()===3);
await page.click('[data-account-menu-profile]');
await page.waitForTimeout(350);
check("账号入口进入账号与安全",await visible("#view-settings")&&(await activeTab())==='account');
await page.evaluate(()=>document.body.classList.add('sidebar-collapsed'));
await page.waitForTimeout(450);
check("折叠后账号菜单未裁切",await page.evaluate(()=>{
  const side=document.querySelector('.sidebar').getBoundingClientRect(),box=document.querySelector('#sidebar-account-toggle').getBoundingClientRect();
  return box.width>0&&box.left>=side.left-1&&box.right<=side.right+1;
}));
await page.click('#sidebar-account-toggle');
check("关于菜单包含版本号",await visible('#account-shell-menu #app-version')&&await page.locator('#settings-nav [data-view=about]').count()===0);
await page.click('#account-shell-menu [data-view=about]');
await page.waitForTimeout(400);
check("关于可达",await visible('#view-about'));
await page.evaluate(()=>document.body.classList.remove('sidebar-collapsed'));

await fresh("settings");
check("设置视图存在且可见", await visible("#view-settings"));

// 分区会随产品扩展（现在已有 account / appearance / notifications / data /
// integrations / api …），断言"恰好四个"会一直误报。这里改成结构性断言：
// 至少四个、彼此不重复、并且每个 tab 都能落到同名面板上（下面逐项验证）。
const tabs = await page.evaluate(() => [...document.querySelectorAll("#settings-nav [data-settings-tab]")]
  .map((el) => el.dataset.settingsTab)
  .filter(Boolean));
check("分区导航至少四项且不重复", tabs.length >= 4 && new Set(tabs).size === tabs.length, tabs.join(", "));

// 2b. 分区导航按个人使用和数据与连接聚合，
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
check("分区导航按用途分组", grouping.labels.join("/") === "个人使用/数据与连接", grouping.labels.join(" / "));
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
  entries: [...document.querySelectorAll("#view-notifications [data-attention-policy]")].map((el) => el.dataset.settingsTab),
  hasPushToggle: Boolean(document.querySelector("#view-notifications [data-toggle-push]")),
}));
check("消息中心不再夹带提醒设置", !notificationPage.aside && !notificationPage.hasPushToggle);
// 只要求「有入口但不夹带设置本体」：页头 CTA 和卡片内的「管理」都指向提醒设置，
// 属于同一目的的两个入口，不算重复配置。
check("消息中心保留提醒设置入口", notificationPage.entries.length >= 1, `${notificationPage.entries.length} 个入口`);
if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/notifications-after.png` });

// 5. 消息中心的提醒设置在当前页打开计划编辑器。
await page.click("#view-notifications [data-attention-policy]");
await page.waitForTimeout(300);
check("提醒设置可直接编辑计划",await visible("#attention-policy-form"));
await page.keyboard.press("Escape");

// 6. 账号菜单「数据与备份」也应落到数据与备份分区，且内容已填充
await fresh("dashboard");
await page.click('#sidebar-account-toggle');
await page.click('#account-shell-menu [data-settings-tab=data]');
await page.waitForTimeout(350);
const dataPanel = await page.evaluate(() => ({
  tab: document.querySelector("#settings-nav .settings-nav-item.active")?.dataset.settingsTab,
  ledger: document.querySelector("#data-ledger-stats")?.textContent || "",
  pending: document.querySelector("#pending-data-summary")?.textContent || "",
  recycle: document.querySelector("#recycle-list")?.textContent?.trim() || "",
}));
check("账号菜单「数据与备份」落到数据与备份分区", dataPanel.tab === "data", `activeTab=${dataPanel.tab}`);
check("数据分区已填充存储概览", dataPanel.ledger.includes("条日志") && dataPanel.pending.length > 0, `${dataPanel.ledger.slice(0, 40)}…`);
check("回收站有内容或空态说明", dataPanel.recycle.length > 0, dataPanel.recycle.slice(0, 30));

// 7. 收拢后「记一笔」仍只有 1 个可见入口（防止回归）
for (const [name, width] of [["桌面", 1440], ["窄屏", 390]]) {
  await page.setViewportSize({ width, height: 900 });
  await fresh("logs");
  const entries = await page.evaluate(() => [...document.querySelectorAll("[data-view-primary]")].filter((el) => {
    const cs = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    return cs.display !== "none" && box.width > 0 && box.height > 0;
  }).map((el) => String(el.className)));
  check(`${name}下「记一笔」入口仍唯一`, entries.length === 1, entries.join(" | ") || "无");
}

// 8. 窄屏（390）下分类下拉切换、分区互斥、页面不横向溢出。
await page.setViewportSize({ width: 390, height: 844 });
await fresh("settings");
const mobile = await page.evaluate(()=>({docOverflow:document.documentElement.scrollWidth-innerWidth}));
const mobileChoices=await page.locator('#settings-mobile-category option').evaluateAll(items=>items.map(el=>el.value));
check("手机端分类含全部分区和关于入口",await visible('#settings-mobile-category')&&
  JSON.stringify(mobileChoices)===JSON.stringify([...tabs,'about']),mobileChoices.join(', '));
check("窄屏设置页无横向溢出", mobile.docOverflow <= 0, `溢出 ${mobile.docOverflow}px`);

// 同样要过滤空值：.settings-nav-item 里混着没有 data-settings-tab 的装饰节点，
// 用 [data-settings-tab=""] 去点会命中别的元素（被相邻按钮挡住，30 秒超时）。
const mobileTabs = await page.evaluate(() => [...document.querySelectorAll("#settings-nav .settings-nav-item")]
  .map((el) => el.dataset.settingsTab)
  .filter(Boolean));
for (const tab of mobileTabs) {
  await page.selectOption('#settings-mobile-category',tab);
  await page.waitForTimeout(160);
  const shown = await visiblePanels();
  check(`窄屏切换到「${tab}」只显示该分区`, shown.length === 1 && shown[0] === tab, shown.join("+"));
}

// “关于”跳出设置分区，打开已有账号的引导，返回时保留登录与页面。
await page.selectOption('#settings-mobile-category','about');
await page.locator('#about-intro [data-reopen-setup]').waitFor({state:'visible'});
await page.click('#about-intro [data-reopen-setup]');
check("窄屏从关于重开欢迎页",await visible('#welcome-screen[data-entry-review]')&&
  await visible('#entry-configure')&&!await visible('#welcome-screen [data-entry-auth=register]'));
await page.click('#entry-return');
check("窄屏关闭引导返回关于",await visible('#about-intro [data-reopen-setup]')&&!await visible('#welcome-screen'));

// 9. 控制台无报错
check("无控制台错误", problems.length === 0, problems.slice(0, 3).join(" | "));

await browser.close();

const failed = results.filter((item) => !item.pass);
console.log(`\n${results.length - failed.length}/${results.length} 通过`);
process.exit(failed.length ? 1 : 0);

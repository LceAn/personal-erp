// 网络拓扑回归：第一台设备能否保存、环境如何分组、多环境是否各画各的图。
//
// 这里最先要锁住的是**死锁**：parentID 曾被表单按「以 ID 结尾」一律加 required，
// 而第一台设备没有任何上级可选 —— 用户点了「添加设备」就再也存不进去。
//
// 用法：npm run probe
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("./lib/probe-chromium.cjs");

const BASE = process.env.PREVIEW_BASE || "http://127.0.0.1:4173";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });

const results = [];
const check = (name, pass, detail = "") => {
  results.push({ name, pass });
  console.log(`${pass ? "✓" : "✗"} ${name}${detail ? `  — ${detail}` : ""}`);
};
const pageErrors = [];
page.on("pageerror", (error) => pageErrors.push(error.message));

async function fresh(hash) {
  await page.goto("about:blank");
  await page.goto(`${BASE}/index.html#${hash}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
}

const board = () => page.evaluate(() => ({
  sites: [...document.querySelectorAll("[data-net-site]")].map((el) => ({
    name: el.dataset.netSite,
    nodes: el.querySelectorAll(".net-node").length,
    edges: el.querySelectorAll(".net-edge").length,
    hasSvg: Boolean(el.querySelector("svg")),
  })),
  chips: [...document.querySelectorAll("#topbar-tools .life-tabs [data-life-filter]")]
    .map((button) => button.textContent.replace(/\s+/g, " ").trim()),
}));

const addSite = async ({ name, kind, network }) => {
  await page.click('[data-life-add="networkSite"]');
  await page.waitForTimeout(300);
  await page.fill("#life-title", name);
  await page.selectOption("#life-kind", kind);
  if (network) await page.fill("#life-network", network);
  await page.click("#save-life");
  await page.waitForTimeout(600);
};

const addDevice = async ({ title, kind, location, parentLabel, ip }) => {
  await page.click('[data-life-add="networkDevice"]');
  await page.waitForTimeout(300);
  await page.fill("#life-title", title);
  await page.selectOption("#life-kind", kind);
  await page.fill("#life-location", location);
  if (parentLabel) await page.selectOption("#life-parentID", { label: parentLabel });
  if (ip) await page.fill("#life-ip", ip);
  await page.click("#save-life");
  await page.waitForTimeout(600);
};

// ── 1. 空态给两条路 ─────────────────────────────────────────
await fresh("network");
const empty = await page.evaluate(() => ({
  emptyText: document.querySelector("#network-content .life-empty")?.textContent.replace(/\s+/g, " ").trim() || "",
  siteButton: Boolean(document.querySelector('[data-life-add="networkSite"]')),
  deviceButton: Boolean(document.querySelector('[data-life-add="networkDevice"]')),
}));
check("空态同时给「新增环境」与「添加设备」", empty.siteButton && empty.deviceButton);
check("空态说明点出「每个环境一张图」", empty.emptyText.includes("环境") && empty.emptyText.includes("拓扑"), empty.emptyText.slice(0, 40));

// ── 2. 建环境 ───────────────────────────────────────────────
await addSite({ name: "家", kind: "home", network: "192.168.1.0/24" });
let current = await board();
check("建环境后出现该环境的空图", current.sites.length === 1 && current.sites[0].name === "家" && current.sites[0].nodes === 0, JSON.stringify(current.sites));

// ── 3. 第一台设备（无上级）必须能保存 ───────────────────────
await addDevice({ title: "电信光猫", kind: "internet", location: "家", ip: "192.168.1.1" });
current = await board();
const dialogOpen = await page.evaluate(() => document.getElementById("life-dialog")?.open || false);
check("第一台设备可以没有上级就保存（不再死锁）", current.sites[0]?.nodes === 1 && dialogOpen === false, `节点 ${current.sites[0]?.nodes} · 弹窗开着=${dialogOpen}`);

// ── 4. 有上级的设备会连一条线 ───────────────────────────────
await addDevice({ title: "主路由", kind: "router", location: "家", parentLabel: "电信光猫（家）", ip: "192.168.1.2" });
current = await board();
check("上级设备会画出一条连线", current.sites[0]?.nodes === 2 && current.sites[0]?.edges === 1, JSON.stringify(current.sites[0]));

// ── 4b. 可读性：根节点独立样式、文字不出框、不横向滚动 ────────
const layout = await page.evaluate(() => {
  const board = document.querySelector("[data-net-site]");
  const scroll = board?.querySelector(".net-scroll");
  const nodes = [...board.querySelectorAll(".net-node")];
  // 节点是 130 宽的图标单元：文字宽度超过它就会和相邻列顶在一起。
  const overflow = nodes.filter((node) =>
    [...node.querySelectorAll("text")].some((text) => text.getBBox().width > 130),
  ).length;
  return {
    nodes: nodes.length,
    roots: board.querySelectorAll(".net-node.is-root").length,
    overflow,
    scrollWidth: scroll?.scrollWidth || 0,
    clientWidth: scroll?.clientWidth || 0,
  };
});
check("根节点有独立样式（is-root）", layout.roots === 1, `${layout.roots} 个根`);
check("节点文字不出框", layout.overflow === 0, `${layout.overflow} 个溢出`);
check("拓扑图不横向滚动", layout.scrollWidth <= layout.clientWidth + 1, `${layout.scrollWidth} / ${layout.clientWidth}`);

// ── 5. 多个环境 → 总览网格（不再每个都摊一张大图）─────────
await addSite({ name: "公司", kind: "office", network: "10.8.0.0/16" });
await addDevice({ title: "公司防火墙", kind: "firewall", location: "公司", ip: "10.8.0.1" });
current = await board();
const overview = await page.evaluate(() => ({
  cards: [...document.querySelectorAll(".net-overview-card")].map((card) => card.dataset.lifeFilter),
  boards: document.querySelectorAll("[data-net-site]").length,
  hasCards: document.querySelectorAll(".net-overview-card").length,
}));
check("两个环境时先给总览网格", overview.hasCards === 2 && overview.boards === 0, `${overview.cards.join(",")}`);
check("总览卡片按环境列出", overview.cards.join() === "家,公司", overview.cards.join(","));
check("筛选 chips 按环境计数", current.chips.join(" | ").includes("全部 3") && current.chips.join(" | ").includes("家 2"), current.chips.join(" | "));

// 点进「家」看大图
await page.click('.net-overview-card[data-life-filter="家"]');
await page.waitForTimeout(700);
current = await board();
const detail = await page.evaluate(() => ({
  back: Boolean(document.querySelector('.net-site-head [data-life-filter="all"]')),
  name: document.querySelector("[data-net-site]")?.dataset.netSite || "",
}));
check("点卡片进入该环境的拓扑图", detail.name === "家" && current.sites[0]?.nodes === 2, `${detail.name} · ${current.sites[0]?.nodes} 节点`);
check("大图提供返回总览的入口", detail.back === true);

// ── 5b. 设备详情是贴着节点的浮层，不是页面底部 ───────────────
await page.click(".net-node");
await page.waitForTimeout(450);
const popover = await page.evaluate(() => {
  const el = document.getElementById("network-popover");
  const node = document.querySelector("[data-network-device]");
  if (!el || el.hidden) return { open: false };
  const pr = el.getBoundingClientRect();
  const nr = node.getBoundingClientRect();
  return {
    open: true,
    title: el.querySelector("h3")?.textContent.trim() || "",
    near: Math.abs(pr.top + pr.height / 2 - (nr.top + nr.height / 2)) < 320,
    insideViewport: pr.left >= 0 && pr.top >= 0 && pr.right <= window.innerWidth && pr.bottom <= window.innerHeight,
  };
});
check("点设备弹出浮层", popover.open === true, popover.title || "未打开");
check("浮层贴着节点而不是页面底部", popover.near === true);
check("浮层不超出视口", popover.insideViewport === true);
await page.click("#page-title");
await page.waitForTimeout(300);
check("点外部关闭浮层", await page.evaluate(() => document.getElementById("network-popover")?.hidden === true));

// 回到总览
await page.click('.net-site-head [data-life-filter="all"]');
await page.waitForTimeout(600);
check("返回后回到总览", await page.evaluate(() => document.querySelectorAll(".net-overview-card").length === 2));

// ── 6. 编辑环境要回填原名与网段 ─────────────────────────────
// 「编辑环境」在大图头部，先点进环境。
await page.click('.net-overview-card[data-life-filter="家"]');
await page.waitForTimeout(600);
await page.click('[data-life-edit="networkSite"]');
await page.waitForTimeout(400);
const form = await page.evaluate(() => ({
  title: document.getElementById("life-title")?.value || "",
  network: document.getElementById("life-network")?.value || "",
  open: document.getElementById("life-dialog")?.open || false,
}));
check("编辑环境回填名称与网段", form.open && form.title === "家" && form.network === "192.168.1.0/24", `${form.title} · ${form.network}`);
await page.click("[data-close-life]");
await page.waitForTimeout(350);

// ── 7. 切到单个环境 ─────────────────────────────────────────
// 工具栏 chips 在总览与大图两种模式下都在，用它切换最稳（此时还在「家」的大图里）。
await page.click('#topbar-tools [data-life-filter="公司"]');
await page.waitForTimeout(500);
current = await board();
check("切到「公司」只显示该环境", current.sites.length === 1 && current.sites[0].name === "公司", current.sites.map((s) => s.name).join(","));

// ── 8. 窄屏不破版 ───────────────────────────────────────────
await page.click('#topbar-tools [data-life-filter="all"]');
await page.waitForTimeout(400);
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(500);
const narrow = await page.evaluate(() => ({
  overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  sites: document.querySelectorAll("[data-net-site]").length,
  cards: document.querySelectorAll(".net-overview-card").length,
  cardColumns: getComputedStyle(document.querySelector(".net-overview") || document.body).gridTemplateColumns.split(" ").length,
  scrollable: [...document.querySelectorAll(".net-scroll")].every((el) => el.scrollWidth >= el.clientWidth),
}));
check("窄屏无横向溢出", narrow.overflow === false);
check("窄屏总览改单列且保留两个环境", narrow.cards === 2 && narrow.cardColumns === 1, `${narrow.cards} 张 · ${narrow.cardColumns} 列`);

check("全程无 pageerror", pageErrors.length === 0, pageErrors.slice(0, 2).join(" | "));

await browser.close();
const failed = results.filter((row) => !row.pass).length;
console.log(`\n${results.length - failed}/${results.length} 通过`);
process.exit(failed ? 1 : 0);

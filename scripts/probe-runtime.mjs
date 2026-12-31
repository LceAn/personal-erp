// 设置 · 运行状态分区回归：地址解析、监听端点、服务信息与在线会话。
//
// 这一页最容易悄悄坏掉的三处：
//   1. 监听地址取自 request.socket（不是环境变量），换了绑定方式要仍能显示真实端点
//   2. 会话列表必须把「本设备」排在第一位，否则用户找不到自己
//   3. 窄屏下分区导航曾因 grid 隐式列算成 0 宽而把「账户与安全」压成竖排单字
//
// 用法：npm run probe（run-probes 会自起后端并注入会话）
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("./lib/probe-chromium.cjs");

const BASE = process.env.PREVIEW_BASE || "http://127.0.0.1:4173";
const EXECUTABLE = process.env.CHROMIUM_PATH;

const browser = await chromium.launch({ executablePath: EXECUTABLE });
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
  await page.waitForSelector('#runtime-status:not([aria-busy="true"]) #runtime-session-count:not([hidden])');
}

const field = (id) => page.evaluate((key) => document.getElementById(key)?.textContent?.trim() || "", id);

// ── 1. 分区存在且可直达 ─────────────────────────────────────
await fresh("settings?tab=runtime");

const nav = await page.evaluate(() => ({
  tabs: [...document.querySelectorAll("#settings-nav [data-settings-tab]")].map((el) => el.dataset.settingsTab),
  runtime: document.querySelector('[data-settings-panel="data"] [data-settings-subpage="runtime"]')?.getAttribute('aria-selected')==='true',
  active: document.querySelector("#settings-nav .settings-nav-item.active")?.dataset.settingsTab || "",
  panels: [...document.querySelectorAll("[data-settings-panel]")].filter((p) => p.classList.contains("active")).map((p) => p.dataset.settingsPanel),
  title: document.querySelector("#page-title")?.textContent?.trim() || "",
}));
check("设置导航里有「运行状态」分区", nav.tabs.includes("data")&&nav.runtime, nav.tabs.at(-1));
check("直达 #settings?tab=runtime 激活该分区", nav.active==="data"&&nav.panels.join()==="data"&&nav.runtime, `active=${nav.active} panels=${nav.panels.join("+")}`);
check("页面标题跟随分区", nav.title === "运行状态", nav.title);

// ── 2. 当前连接 ─────────────────────────────────────────────
const origin = await field("runtime-origin");
const host = await field("runtime-host");
const listen = await field("runtime-listen");
const secure = await field("runtime-secure");
const expectOrigin = await page.evaluate(() => location.origin);
check("访问地址等于浏览器解析到的 origin", origin === expectOrigin, origin);
check("主机与端口分开显示", /\d+ 端口/.test(host) && host.includes("HTTP"), host);
check("监听地址含端点与协议族", /:\d+/.test(listen) && /IPv[46]/.test(listen), listen);
check("安全上下文如实标注", secure.includes("安全"), secure);

// ── 3. 服务端信息 ───────────────────────────────────────────
const storage=await page.locator(".runtime-hop").filter({hasText:"主存储"}).locator("strong").innerText();
const version = await field("runtime-version");
const uptime = await field("runtime-uptime");
const runtime = await field("runtime-runtime");
const hostname = await field("runtime-hostname");
const clock = await field("runtime-clock");
check("存储后端可读", ["JSON 文件", "MySQL"].includes(storage), storage);
check("版本同时给出服务端与前端构建", version.includes("服务端") && /前端 v\d+\.\d+\.\d+/.test(version), version);
check("运行时长已格式化", /秒|分钟|小时|天/.test(uptime), uptime);
check("运行时含 Node 版本、平台与时区", /v\d+/.test(runtime) && runtime.includes("/") && runtime.split("·").length >= 3, runtime);
check("主机名非空", hostname.length > 0 && hostname !== "—", hostname);
check("服务器时间非空", clock.length > 0 && clock !== "—", clock);

// ── 4. 在线会话 ─────────────────────────────────────────────
const sessions = await page.evaluate(() => ({
  count: document.getElementById("runtime-session-count")?.textContent?.trim() || "",
  rows: [...document.querySelectorAll("#runtime-sessions .runtime-device-list li")].map((row) => ({
    text: row.textContent.replace(/\s+/g, " ").trim(),
    current: row.getAttribute("aria-current")==="true",
  })),
  note: document.getElementById("runtime-note")?.textContent?.trim() || "",
}));
check("会话总数与列表行数一致", Number((sessions.count.match(/\d+/) || [])[0]) === sessions.rows.length, `${sessions.count} / ${sessions.rows.length} 行`);
check("至少有一个当前设备会话", sessions.rows.filter((row) => row.current).length === 1, `${sessions.rows.filter((row) => row.current).length} 个`);
check("本设备排在列表第一位", sessions.rows[0]?.current === true, sessions.rows[0]?.text?.slice(0, 30) || "");
check("会话行标注登录与有效期", sessions.rows.every((row) => row.text.includes("登录于") && row.text.includes("有效期至")), sessions.rows.length + " 行");
check("说明只读并指向账号安全页", sessions.note.includes("只读") && sessions.note.includes("账号与安全"), sessions.note.slice(0, 40));

// ── 5. 刷新与跳转 ───────────────────────────────────────────
await page.click("#runtime-refresh");
await page.waitForTimeout(700);
const refreshed = await field("runtime-listen");
check("刷新按钮重新拉取并保留端点", refreshed === listen, refreshed);

await page.click("#runtime-manage-sessions");
await page.waitForTimeout(700);
const jumped = await page.evaluate(() => ({
  tab: document.querySelector("#settings-nav .settings-nav-item.active")?.dataset.settingsTab || "",
  page: document.querySelector("[data-settings-panel=account] [data-settings-subpage-panel]:not([hidden])")?.dataset.settingsSubpagePanel || "",
  rows: document.querySelectorAll("#session-list .ac-row").length,
}));
check("「管理登录设备」落到账号与安全 · 登录设备", jumped.tab === "account" && jumped.page === "devices", `${jumped.tab}/${jumped.page}`);
check("该处仍保留完整的会话列表", jumped.rows >= 1, `${jumped.rows} 行`);

// ── 6. 窄屏：导航不被压扁、无横向溢出 ────────────────────────
await fresh("settings?tab=runtime");
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(600);
const narrow = await page.evaluate(() => {
  const select=document.getElementById("settings-mobile-category");
  const available=[...select.options].filter(o=>o.value&&!o.disabled);
  const rect=select.getBoundingClientRect();
  return {
    minWidth:Math.round(rect.width),
    count:available.length,
    overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth+1,
    navReachable:rect.left>=0&&rect.right<=innerWidth+1&&rect.height>=32&&select.value==="data",
  };
});
check("窄屏设置分类下拉框有足够操作空间", narrow.minWidth>=120, `${narrow.minWidth}px · ${narrow.count} 项`);
check("窄屏各分区入口可达，运行状态归入数据与备份",narrow.count>=5&&narrow.navReachable);
await page.selectOption("#settings-mobile-category","account");
await page.waitForSelector("[data-settings-panel=account]:visible");
check("窄屏可经下拉菜单切换到账号与安全",await page.inputValue("#settings-mobile-category")==="account");
check("窄屏无横向溢出", narrow.overflow === false);

check("全程无 pageerror", pageErrors.length === 0, pageErrors.slice(0, 2).join(" | "));

await browser.close();
const failed = results.filter((row) => !row.pass).length;
console.log(`\n${results.length - failed}/${results.length} 通过`);
process.exit(failed ? 1 : 0);

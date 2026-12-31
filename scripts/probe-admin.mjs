// PROBE_ONLY=admin npm run probe uses a disposable local ledger.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("./lib/probe-chromium.cjs");
const base = process.env.PROBE_BASE;
if (!base || !process.env.PROBE_COOKIE) throw Error("请通过 npm run probe 启动临时测试账本");
const executablePath = process.env.PROBE_CHROME || process.env.CHROMIUM_PATH;
const browser = await chromium.launch({executablePath});
try {
  const ctx = await browser.newContext({viewport:{width:1366,height:850},colorScheme:"dark",serviceWorkers:"block"});
  const page = await ctx.newPage();
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.addInitScript(() => {
    // This was the last resolved color, never an explicit choice.
    localStorage.setItem("personal-erp.theme", "light");
  });
  await page.goto(base+"/#admin");
  const first = page.locator("[data-admin-user-open]").first();
  await first.waitFor();
  const theme = (p, expected) => p.waitForFunction(t => document.documentElement.dataset.theme === t &&
    getComputedStyle(document.documentElement).colorScheme === t, expected);
  await theme(page, "dark");
  await page.reload();
  await first.waitFor();
  await page.emulateMedia({colorScheme:"light"});
  await theme(page, "light");
  await page.click("#sidebar-account-toggle");
  await page.click("[data-theme-choice=dark]");
  await page.keyboard.press("Escape");
  await theme(page, "dark");
  await page.reload();
  await first.waitFor();
  await theme(page, "dark");
  const other = await ctx.newPage();
  await other.emulateMedia({colorScheme:"light"});
  await other.goto(base+"/#settings?tab=appearance&section=theme");
  await other.waitForSelector("#preference-theme input[value=dark]:checked",{state:"attached"});
  await other.locator(".appearance-theme-option").filter({hasText:"跟随系统"}).click();
  await theme(page, "light");
  await theme(other, "light");
  await other.close();

  const api = [];
  page.on("request", r => {
    if (/\/api\/(admin\/(stats|users)|posters\/stats|health)/.test(r.url())) api.push(r.url());
  });
  const input = page.locator("[data-admin-user-search]");
  const original = await input.elementHandle();
  await input.pressSequentially("missing");
  assert.equal(await page.locator("[data-admin-user-open]").count(),0);
  assert(await original.evaluate(el => el.isConnected && el === document.activeElement));
  await page.click("[data-adm-reset]");
  await page.click("[data-adm-filter=admin]");
  await first.waitFor();
  assert.deepEqual(api,[]);
  const id = await first.getAttribute("data-admin-user-open");
  await first.click();
  await page.waitForSelector("#adm-detail .adm-actions");
  assert.equal(await page.locator("[data-admin-action=delete-user],[data-admin-action=reset-password]").count(),0);
  await page.keyboard.press("Escape");
  await page.waitForSelector("#admin-user-drawer",{state:"hidden"});
  for (const width of [1024,768,390,320]) {
    await page.setViewportSize({width,height:820});
    assert(await page.evaluate(() => [...document.querySelectorAll(".adm-panel,.adm-row,.adm-tools")].every(el => el.scrollWidth<=el.clientWidth+1)),String(width));
  }
  await page.click('#adm-ops a[href="#activity?tab=admin"]');
  await page.waitForSelector(".admin-audit-row");
  await page.fill("#audit-event-filter","登录");
  const request = page.waitForRequest(r => r.url().includes("/api/admin/audit?"));
  await page.click("#audit-apply-filter");
  const params = new URL((await request).url()).searchParams;
  assert.equal(params.get("exact"),"1");
  assert.equal(params.get("event"),"login");
  await page.goto(base+"/#admin?user="+id);
  await page.waitForSelector("#adm-detail .adm-actions");
  assert.deepEqual(errors,[]);
  console.log("PASS 主题跟随、跨页同步、管理搜索、权限保护、移动布局、中文审计筛选和成员直达");
} finally {
  await browser.close();
}

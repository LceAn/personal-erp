#!/usr/bin/env node
// 全站 UI 截图工具：按 路由 × 主题 × 视口 批量出图，用于改动前后的视觉比对。
//
// 用法：
//   node scripts/shots.mjs --out /tmp/shots --themes light --viewport desktop
//   node scripts/shots.mjs --out /tmp/shots --themes light,dark --viewport desktop,mobile --routes dashboard,cards
//   # 真实后端（必须登录，否则每个视图都是「暂时无法读取账本」）：
//   node scripts/shots.mjs --base http://127.0.0.1:4173 --user admin --password '***'
//   # 全新隔离实例：注册 + 灌示例账本（会把该账号账本覆盖成 seededState）
//   node scripts/shots.mjs --base http://127.0.0.1:4180 --user shot --password 'Shots!2026' --register --seed
//
// 依赖 playwright-core（本机已装于 managed node workspace）。
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const PLAYWRIGHT_CORE = process.env.PLAYWRIGHT_MODULE || "playwright-core";
const CHROME = process.env.CHROMIUM_PATH;

const { chromium } = require(PLAYWRIGHT_CORE);

// 视图清单直接从 index.html 的 `id="view-*"` 解析：此前是手写常量，
// 产品扩到 30+ 视图后漏了 20 个（calendar/games/books/…），截图从来没覆盖过。
// 解析失败就报错退出，不允许静默退化成"只截旧视图"。
const ALL_ROUTES = (() => {
  const html = fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), "..", "Web", "index.html"), "utf8");
  const routes = [...html.matchAll(/id="view-([a-z-]+)"/g)].map((match) => match[1]);
  if (!routes.length) throw new Error("没有从 Web/index.html 解析到任何 view-* 路由");
  return routes;
})();
const VIEWPORTS = {
  desktop: { width: 1440, height: 1000 },
  tablet: { width: 834, height: 1112 },
  mobile: { width: 390, height: 844 }
};
const THEMES = [ "light", "dark" ];

function parseArgs(argv) {
  const options = { out: "/tmp/shots", themes: [ "light" ], viewports: [ "desktop" ], routes: ALL_ROUTES, base: "http://127.0.0.1:4173", user: "", password: "", register: false, seed: false };
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    const value = argv[i + 1];
    if (!flag.startsWith("--")) continue;
    const key = flag.slice(2);
    if (key === "out" || key === "base" || key === "user" || key === "password") options[key] = value;
    if (key === "themes") options.themes = value.split(",");
    if (key === "viewport") options.viewports = value.split(",");
    if (key === "routes") options.routes = value.split(",");
    if (key === "register" || key === "seed") options[key] = true;
    if (key !== "register" && key !== "seed") i += 1;
  }
  return options;
}

/**
 * 带认证的截图：真实后端已不允许匿名读取账本（会渲染「暂时无法读取账本」），
 * 所以截图必须先登录，否则 34 张图全是同一个错误态。
 * 只写进浏览器上下文的 cookie，不落盘。
 */
async function authenticate(context, base, options) {
  const { user, password, register, seed } = options;
  if (!user) return null;
  const endpoint = register ? "register" : "login";
  const response = await fetch(`${base}/api/auth/${endpoint}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: user, password, displayName: user }),
  });
  if (!response.ok) throw new Error(`${endpoint} 失败 ${response.status}: ${(await response.text()).slice(0, 200)}`);
  const raw = response.headers.getSetCookie?.() ?? [response.headers.get("set-cookie")];
  const cookies = raw.filter(Boolean).map((line) => {
    const pair = line.split(";")[0];
    const at = pair.indexOf("=");
    return { name: pair.slice(0, at), value: pair.slice(at + 1), domain: new URL(base).hostname, path: "/" };
  });
  if (!cookies.length) throw new Error("登录成功但响应里没有 set-cookie");
  await context.addCookies(cookies);
  const cookieHeader = cookies.map((item) => `${item.name}=${item.value}`).join("; ");
  if (seed) {
    // 只在隔离实例上使用：会把该账号的账本覆盖成示例账本。
    const reset = await fetch(`${base}/api/reset`, { method: "POST", headers: { cookie: cookieHeader, "content-type": "application/json" }, body: "{}" });
    if (!reset.ok) throw new Error(`重置示例账本失败 ${reset.status}`);
    console.log("· 已把该账号账本重置为示例数据");
  }
  return { user, endpoint };
}

// 等页面把异步渲染跑完：networkidle 之后仍有 rAF 批次，用固定静默期兜底。
async function settle(page) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(900);
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const { out, themes, viewports, routes, base } = options;
  for (const theme of themes) {
    if (!THEMES.includes(theme)) throw new Error(`未知主题：${theme}`);
  }
  for (const viewport of viewports) {
    if (!VIEWPORTS[viewport]) throw new Error(`未知视口：${viewport}`);
  }

  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ executablePath: CHROME });
  const manifest = [];
  let auth = null;

  for (const theme of themes) {
    for (const viewportName of viewports) {
      const viewport = VIEWPORTS[viewportName];
      const context = await browser.newContext({ viewport, deviceScaleFactor: 2, colorScheme: theme });
      // 主题取自 localStorage，需在文档脚本执行前写入。
      await context.addInitScript((value) => {
        try { window.localStorage.setItem("personal-erp.preferences.v1", JSON.stringify({...JSON.parse(localStorage.getItem("personal-erp.preferences.v1") || "{}"), theme: value})); } catch { /* 忽略 */ }
      }, theme);
      auth = await authenticate(context, base, options);
      const page = await context.newPage();

      for (const route of routes) {
        // 应用只在启动时读一次 location.hash，且没有 hashchange 监听，
        // 因此同文档改 hash 不会切视图。先离开当前文档，强制整页重新加载。
        await page.goto("about:blank");
        await page.goto(`${base}/index.html#${route}`, { waitUntil: "domcontentloaded" });
        await settle(page);
        const file = path.join(out, `${route}--${theme}--${viewportName}.png`);
        await page.screenshot({ path: file, fullPage: true });
        manifest.push({ route, theme, viewport: viewportName, file });
        console.log(`✓ ${path.basename(file)}`);
      }
      await context.close();
    }
  }

  await browser.close();
  fs.writeFileSync(path.join(out, "manifest.json"), JSON.stringify({ auth, shots: manifest }, null, 2));
  console.log(`\n共 ${manifest.length} 张 → ${out}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

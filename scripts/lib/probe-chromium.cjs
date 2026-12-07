// 探针共用的 Playwright 入口：负责把「登录会话」注入每个浏览器上下文。
//
// 背景：应用改成真实后端鉴权后，匿名访问只会看到登录页，静态预览只会看到
// 「暂时无法读取账本」。探针如果照旧直接 launch，所有断言都在审登录页，
// 看起来还有一半断言通过（静态骨架 + 标题），实际毫无意义。
//
// 用法（探针里只改 require 路径，其余不动）：
//   const { chromium } = require("./lib/probe-chromium.cjs");
// run-probes.mjs 会通过环境变量传入会话：
//   PROBE_COOKIE=<name>=<value>[, ...]   PROBE_HOST=127.0.0.1
let chromium;
try {
  ({ chromium } = require("playwright-core"));
} catch {
  console.error("缺少 playwright-core：先运行 npm install，再 npx playwright install chromium");
  process.exit(1);
}

function parseCookieHeader(raw, host) {
  return String(raw || "")
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((pair) => {
      const at = pair.indexOf("=");
      return {
        name: pair.slice(0, at).trim(),
        value: pair.slice(at + 1).trim(),
        domain: host || "127.0.0.1",
        path: "/",
      };
    })
    .filter((cookie) => cookie.name);
}

const cookieHeader = process.env.PROBE_COOKIE || "";
const host = process.env.PROBE_HOST || "127.0.0.1";
const cookies = cookieHeader ? parseCookieHeader(cookieHeader, host) : [];

if (cookies.length) {
  const launch = chromium.launch.bind(chromium);
  chromium.launch = async (options) => {
    const browser = await launch(options);
    const newContext = browser.newContext.bind(browser);
    browser.newContext = async (contextOptions = {}) => {
      const context = await newContext(contextOptions);
      await context.addCookies(cookies);
      return context;
    };
    // browser.newPage 内部也是新建 context，这里显式走一遍以便注入 cookie。
    const newPage = browser.newPage.bind(browser);
    browser.newPage = async (pageOptions = {}) => {
      const context = await browser.newContext(pageOptions);
      return context.newPage();
    };
    return browser;
  };
}

module.exports = { chromium };

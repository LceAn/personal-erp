// 生活模块「新增」端到端体检：每个模块点新增 → 填必填 → 保存 → 看结果。
//
// 为什么要写：34 个视图里有 13 个共用 #life-dialog 的动态表单，字段由类型决定。
// 单元测试只覆盖模型层，探针只覆盖少数几个入口，于是「某个模块点保存没反应」
// 这类问题只能靠人一个个点。这里把「能不能建出第一条数据」变成可重跑的一行结论。
//
// 用法：
//   node scripts/audit-life-flows.mjs --base http://127.0.0.1:4173 --user admin --password '***'
//   node scripts/audit-life-flows.mjs --base http://127.0.0.1:4180 --user audit --password 'Audit!2026' --register
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright-core");
const CHROME = process.env.CHROMIUM_PATH;

const arg = (name, fallback) => {
  const index = process.argv.indexOf(`--${name}`);
  return index > -1 ? process.argv[index + 1] : fallback;
};
const BASE = arg("base", process.env.PREVIEW_BASE || "http://127.0.0.1:4173");
const USER = arg("user", process.env.AUDIT_USER || "");
const PASSWORD = arg("password", process.env.AUDIT_PASSWORD || "");
const REGISTER = process.argv.includes("--register");

// 每个模块：路由 + 新增按钮的可见文案（正则）
const MODULES = [
  { route: "books", label: "书架", action: /新增书籍/ },
  { route: "travel", label: "旅行", action: /新增行程|新增旅行/ },
  { route: "visions", label: "愿景", action: /新增愿景/ },
  { route: "vehicles", label: "车辆", action: /新增车辆/ },
  { route: "pets", label: "宠物", action: /新增宠物/ },
  { route: "digital?tab=rights", label: "虚拟资产", action: /新增资产|新增虚拟资产/ },
  { route: "documents", label: "证件档案", action: /新增证件/ },
  { route: "health", label: "健康医疗", action: /新增健康记录/ },
  { route: "insurance", label: "保险中心", action: /新增保单/ },
  { route: "investments", label: "投资理财", action: /新增持仓/ },
  { route: "loans", label: "贷款档案", action: /新增贷款/ },
  { route: "donations", label: "公益捐赠", action: /新增捐赠/ },
  { route: "games", label: "游戏库", action: /新增游戏/ },
  { route: "hobbies", label: "兴趣爱好", action: /新增兴趣/ },
];

const browser = await chromium.launch({ executablePath: CHROME });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
const page = await context.newPage();
if (USER) {
  const endpoint = REGISTER ? "register" : "login";
  const response = await context.request.post(`${BASE}/api/auth/${endpoint}`, {
    data: { username: USER, password: PASSWORD, displayName: USER },
    headers: { "content-type": "application/json" },
  });
  if (!response.ok()) throw new Error(`${endpoint} 失败 ${response.status()}`);
}

const results = [];
const report = (record) => {
  const verdict = record.saved && record.persisted ? "✓" : record.error || !record.opened ? "✗" : "△";
  console.log(`${verdict} ${record.module.padEnd(6)} 打开=${record.opened ? "是" : "否"} 填写=${record.filled} 保存=${record.saved ? "是" : "否"} 行数=${record.rowsBefore}→${record.rowsAfter} ${record.feedback || record.error}`);
  results.push(record);
};
for (const module of MODULES) {
  const record = { module: module.label, route: module.route, opened: false, filled: 0, saved: false, feedback: "", rowsBefore: 0, rowsAfter: 0, error: "" };
  try {
    await page.goto("about:blank");
    await page.goto(`${BASE}/index.html#${module.route}`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(900);
    record.rowsBefore = await page.evaluate((route) => document.querySelectorAll(`#view-${route} [data-life-open], #view-${route} .life-card, #view-${route} .life-row, #view-${route} tbody tr`).length, module.route.split("?")[0]);

    if(REGISTER && module.route==='loans' && await page.locator('[data-setup-liability]').first().isVisible()){
      await page.locator('[data-setup-liability]').first().click();
      await page.locator('#record-name').fill('探针负债账户');
      await page.locator('#submit-record').click();
      await page.locator('#record-dialog').waitFor({state:'hidden'});
    }

    // 找到新增按钮（可见的、文案匹配）
    const clicked = await page.evaluate((pattern) => {
      const regex = new RegExp(pattern);
      const buttons = [...document.querySelectorAll("button, a")].filter((el) => el.getBoundingClientRect().height > 0);
      const target = buttons.find((el) => regex.test((el.getAttribute("aria-label") || el.textContent || "").trim()) && !el.closest("dialog"));
      if (!target) return false;
      target.click();
      return true;
    }, module.action.source);
    if (!clicked) { record.error = "找不到新增按钮"; report(record); continue; }

    await page.waitForTimeout(500);
    record.opened = await page.evaluate(() => [...document.querySelectorAll("dialog")].some((item) => item.open));
    if (!record.opened) { record.error = "新增按钮没有打开弹窗"; report(record); continue; }
    // 记录弹窗 id：各模块不共用同一个 dialog（生活模块 #life-dialog，游戏 #game-dialog…）
    const dialogId = await page.evaluate(() => [...document.querySelectorAll("dialog")].find((item) => item.open)?.id || "");

    // 填表单：文本填测试值，数字填 1，日期填今天，下拉选第一个非空选项
    record.filled = await page.evaluate(() => {
      const dialog = [...document.querySelectorAll("dialog")].find((item) => item.open);
      let count = 0;
      const today = new Date().toISOString().slice(0, 10);
      for (const field of dialog.querySelectorAll("input, select, textarea")) {
        if (field.type === "hidden" || field.disabled) continue;
        if (!field.getBoundingClientRect().height && field.tagName !== "SELECT") continue;
        if (field.type === "checkbox" || field.type === "radio") continue;
        if (field.tagName === "SELECT") {
          const options = [...field.options].filter((option) => option.value !== "");
          if (!options.length) continue;
          field.value = options[0].value;
          field.dispatchEvent(new Event("change", { bubbles: true }));
          count += 1;
          continue;
        }
        // 首期与余额校验均为可选项，不能用同日放款与还款作为有效样本。
        if (["life-firstDue","life-checkpointDate","life-checkpointBalance"].includes(field.id)) continue;
        if (field.value) { count += 1; continue; }
        if (field.type === "date") field.value = today;
        else if (field.type === "month") field.value = today.slice(0, 7);
        else if (field.type === "number") field.value = "1";
        else if (field.type === "time") field.value = "09:00";
        else field.value = field.placeholder?.includes("126") || field.type === "email" ? "probe@example.com" : "探针体检";
        field.dispatchEvent(new Event("input", { bubbles: true }));
        field.dispatchEvent(new Event("change", { bubbles: true }));
        count += 1;
      }
      return count;
    });

    // 提交：弹窗里最后一个 primary 按钮
    await page.evaluate(() => {
      const dialog = [...document.querySelectorAll("dialog")].find((item) => item.open);
      const buttons = [...dialog.querySelectorAll("button")].filter((el) => !el.type || el.type === "submit" || el.classList.contains("primary-button"));
      const submit = buttons.find((el) => el.classList.contains("primary-button")) || buttons.at(-1);
      submit?.click();
    });
    await page.waitForTimeout(1200);

    record.saved = await page.evaluate((id) => !document.querySelector(`#${id}`)?.open, dialogId);
    // 只看见 toast 不算数：重载页面后还能在列表里读到这条，才算真的落库。
    if (record.saved) {
      await page.goto("about:blank");
      await page.goto(`${BASE}/index.html#${module.route}`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(900);
      record.persisted = await page.evaluate((route) => (document.querySelector(`#view-${route}`)?.innerText || "").includes("探针体检"), module.route.split("?")[0]);
    }
    record.feedback = await page.evaluate(() => {
      const openDialog = [...document.querySelectorAll("dialog")].find((item) => item.open);
      const error = openDialog?.querySelector(".form-error, [id$=\"-error\"]")?.textContent?.trim() || "";
      const toast = [...document.querySelectorAll(".toast")].map((el) => el.textContent.trim()).join(" / ");
      return [error && `error:${error}`, toast && `toast:${toast}`].filter(Boolean).join(" · ");
    });
    record.rowsAfter = await page.evaluate((route) => document.querySelectorAll(`#view-${route} [data-life-open], #view-${route} .life-card, #view-${route} .life-row, #view-${route} tbody tr`).length, module.route.split("?")[0]);
  } catch (error) {
    record.error = String(error.message || error).split("\n")[0].slice(0, 80);
  }
  report(record);
}

await browser.close();
const bad = results.filter((item) => !(item.saved && item.persisted));
console.log(`\n${results.length - bad.length}/${results.length} 个模块能建出第一条数据${bad.length ? `；失败：${bad.map((item) => item.module).join(" ")}` : ""}`);

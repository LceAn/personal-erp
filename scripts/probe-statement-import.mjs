// 账单 CSV 导入全链路：选文件 → 预览 → 确认导入 → 重复导入去重。
//
// 这条路径此前完全没有浏览器覆盖，而它是唯一会批量写账本的功能
// （解析、去重、失败回滚都在里面），出错就是一整批脏数据。
//
// 用法：PREVIEW_BASE=http://127.0.0.1:4174 node scripts/probe-statement-import.mjs
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("./lib/probe-chromium.cjs");

const BASE = process.env.PREVIEW_BASE || "http://127.0.0.1:4173";
const EXECUTABLE = process.env.CHROMIUM_PATH;

const CSV = [
  "微信支付账单明细,,,,,,,,,,",
  "----------------------微信支付账单明细--------------------,,,,,,,,,,",
  "交易时间,交易类型,交易对方,商品,收/支,金额(元),支付方式,当前状态,交易单号,商户单号,备注",
  "2026-08-20 12:30:00,商户消费,肯德基,黄金鸡块,支出,45.00,零钱,支付成功,10001,WXP001,",
  "2026-08-19 09:00:00,微信红包,老板,工资红包,收入,888.00,零钱,已存入零钱,10002,WXP002,",
  "2026-08-18 10:00:00,转账,家人,零钱转账,/,200.00,零钱,已转账,10003,WXP003,",
].join("\n");

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "erp-statement-"));
const csvPath = path.join(tmpDir, "wechat.csv");
fs.writeFileSync(csvPath, `\uFEFF${CSV}`);

const browser = await chromium.launch({ executablePath: EXECUTABLE });
const page = await browser.newPage({ locale: "zh-CN", viewport: { width: 1440, height: 1000 } });

const results = [];
const check = (name, pass, detail = "") => {
  results.push({ name, pass });
  console.log(`${pass ? "✓" : "✗"} ${name}${detail ? `  — ${detail}` : ""}`);
};

const pageErrors = [];
page.on("pageerror", (error) => pageErrors.push(error.message));

// 账单落库位置跟运行模式有关：真后端在服务端账本，离线预览才在 localStorage。
// 以前只读 localStorage，接上真后端后永远数到 0（假失败）。这里优先问服务端，
// 拿不到再退回本地存储，两种模式都能给出真实数字。
const importedCount = () => page.evaluate(async () => {
  const match = (logs) => (logs || []).filter((item) => /肯德基|老板/.test(item.title || "")).length;
  try {
    const response = await fetch("/api/state", { headers: { accept: "application/json" } });
    if (response.ok) {
      const state = await response.json();
      if (Array.isArray(state?.logs)) return match(state.logs);
    }
  } catch { /* 离线模式没有接口，走下面的兜底 */ }
  try {
    return match(JSON.parse(localStorage.getItem("personal-erp.web.v1:guest") || "{}").logs);
  } catch { return -1; }
});

async function fresh(hash) {
  await page.goto("about:blank");
  await page.goto(`${BASE}/index.html#${hash}`, { waitUntil: "networkidle" });
  await page.locator("[data-import-statement]:visible").first().waitFor();
}

try {
  await exercise();
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
  await browser.close();
}

async function exercise() {
  await fresh("settings?tab=integrations&section=access");
  check("设置页有云盘收件入口", await page.locator('[data-cloud=access] .cx-source').count()===2);
  check("设置页有导入账单入口", await page.evaluate(() => Boolean(document.querySelector("[data-import-statement]"))));

  // 入口只负责打开弹窗；文件由投放区选（点它触发选择器、或直接把文件拖进来）。
  // 入口在页头/设置/引导各有一份，只有当前视图里的那个可见。
  await page.click("[data-import-statement]:visible");
  await page.locator("#statement-drop").waitFor();
  const shell = await page.evaluate(() => ({
    open: Boolean(document.querySelector("#statement-dialog")?.open),
    drop: Boolean(document.querySelector("#statement-drop")),
    help: Boolean(document.querySelector("#statement-guides")),
    helpSteps: document.querySelectorAll("#statement-guides .statement-guide").length,
    inputInside: Boolean(document.querySelector("#statement-drop")?.nextElementSibling?.matches("#import-statement-file")),
  }));
  check("导入弹窗有拖拽投放区", shell.open && shell.drop === true);
  check("文件输入与投放区绑定在一起", shell.inputInside === true);
  check("导入页给出各平台导出步骤", shell.help === true && shell.helpSteps >= 2, `${shell.helpSteps} 步`);

  // 投放区必须真的能唤起文件选择器（用户点「导入账单」后看到的就是它）。
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser", { timeout: 8000 }),
    page.click("#statement-drop"),
  ]);
  await chooser.setFiles(csvPath);
  await page.locator("#statement-preview .im-ready").nth(1).waitFor({state:"attached"});

  const preview = await page.evaluate(() => ({
    open: Boolean(document.querySelector("#statement-dialog")?.open),
    summary: document.querySelector("#statement-summary")?.textContent.trim() || "",
    rows: document.querySelectorAll("#statement-preview .statement-tr").length - 1,
    confirmText: document.querySelector("#statement-confirm")?.textContent.trim() || "",
    accounts: document.querySelectorAll("#statement-account option").length,
  }));
  check("导入后弹出预览弹窗", preview.open);
  check("识别为微信账单且含 2 行（转账行被跳过）", /微信支付/.test(preview.summary) && preview.rows === 2, `${preview.rows} 行 · ${preview.summary.slice(0, 40)}`);
  check("预览列出明细行", preview.rows === 2, `${preview.rows} 行`);
  check("提供目标账户下拉", preview.accounts > 0, `${preview.accounts} 个账户`);

  await page.selectOption("#statement-account",{index:1});
  await page.click("#statement-confirm");
  await page.locator("#im-review").waitFor();
  check("核对前不写入", (await importedCount())===0);
  await page.click("#statement-confirm");
  await page.waitForFunction(()=>document.querySelector("#statement-result")?.textContent.trim().length>0);
  const afterImport = await importedCount();
  check("确认后账单两笔写入账本", afterImport === 2, `账本里匹配到 ${afterImport} 笔`);

  // 导入完成后保留结果，便于核对。
  check("导入结果持续可见", /2 笔入账/.test(await page.textContent("#statement-result")));

  // 与「重新选择 CSV」按钮一致，先清空文件框，再选择同一个文件。
  await page.setInputFiles("#import-statement-file", []);
  await page.setInputFiles("#import-statement-file", csvPath);
  await page.locator("#statement-preview .im-duplicate input:disabled").nth(1).waitFor({state:"attached"});
  check("重复项不可再次提交",await page.locator('#statement-confirm').isDisabled());
  // Place an inconsistent amount on the second page. Every copy must be held.
  const conflicts = [
    "交易时间,收/支,金额,交易对方,支付方式,分类,备注,流水编号",
    ...Array.from({length: 36}, (_, i) =>
      `2026-08-18 10:00:00,支出,${i===35 ? 9 : 8},=示例书店,零钱,图书,示例,ORDER-001`),
  ].join("\n");
  await page.setInputFiles("#import-statement-file", {
    name:"conflicts.csv", mimeType:"text/csv", buffer:Buffer.from("\uFEFF"+conflicts),
  });
  await page.locator("#statement-preview .im-conflict input:disabled").first().waitFor({state:"attached",timeout:8000});
  check("同号异额整组拦截", await page.locator("#statement-confirm").isDisabled()
    && await page.locator("#statement-preview .im-conflict input:disabled").count() === 35);
  const [download] = await Promise.all([
    page.waitForEvent("download", {timeout:8000}),
    page.locator("[data-im-review-export]").click({timeout:7000}),
  ]);
  const content = fs.readFileSync(await download.path(),"utf8");
  check("待核对清单包含跨页原行与文本商户", content.trim().split(/\r?\n/).length===37
    && content.includes("table:ORDER-001") && content.includes('"37"') && content.includes('"\u0027=示例书店"'));
  await page.fill("#im-search", "没有这个商户");
  check("核对清单随预览筛选", await page.locator("[data-im-review-export]").count()===0);
  await page.click("#close-statement-dialog");
  // Verify the localized file without translating the original merchant.
  await page.evaluate(()=>localStorage.setItem("jiadice.language","en"));
  await fresh("settings?tab=integrations&section=access");
  await page.click("[data-import-statement]:visible");
  await page.setInputFiles("#import-statement-file", {
    name:"order.csv", mimeType:"text/csv", buffer:Buffer.from("\uFEFF"+conflicts),
  });
  const [english] = await Promise.all([
    page.waitForEvent("download", {timeout:8000}),
    page.locator("[data-im-review-export]").click({timeout:7000}),
  ]);
  const report=fs.readFileSync(await english.path(),"utf8");
  check("英文清单保留原商户",english.suggestedFilename()==="statement-review.csv"
    && report.includes("Source row") && report.includes("different amounts or directions") && report.includes("示例书店"));
  await page.click("#close-statement-dialog");
  await page.evaluate(()=>localStorage.setItem("jiadice.language","zh-CN"));
  await page.evaluate(() => { document.querySelector('[data-view="dashboard"]')?.click(); });
  const afterSecond = await importedCount();
  check("重复导入按交易单号去重", afterSecond === afterImport, `${afterImport} → ${afterSecond}`);
  check("全程无 pageerror", pageErrors.length === 0, pageErrors.join(" | ").slice(0, 160));
}
const failed = results.filter((item) => !item.pass).length;
console.log(`\n${results.length - failed}/${results.length} 通过`);
process.exit(failed ? 1 : 0);

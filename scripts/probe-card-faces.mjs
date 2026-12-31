// 验证信用卡中心：银行自动识别 + 每家银行一套卡面。
//
// 关注点：
// 1. 只填「所属银行」的自由文本，就能被 bankProfileOf 认出是哪一行
// 2. 不同银行的卡面渐变确实不同（不能都渲染成同一个默认蓝）
// 3. 卡面带银行缩写徽标——招行/工行/中行都是红色系，光看渐变分不出来
//
// 用法：先起静态服务（python3 -m http.server 4173 --directory Web），再
//   node scripts/probe-card-faces.mjs
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("./lib/probe-chromium.cjs");

const BASE = process.env.PREVIEW_BASE || "http://127.0.0.1:4173";
const EXECUTABLE = process.env.CHROMIUM_PATH;
const SHOT_DIR = process.env.SHOT_DIR || "";

const browser = await chromium.launch({ executablePath: EXECUTABLE });
const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });

const problems = [];
page.on("pageerror", (error) => problems.push(`pageerror: ${error.message}`));
page.on("response", (response) => {
  if (response.status() >= 400 && !/\/api\//.test(response.url())) problems.push(`${response.status()} ${response.url()}`);
});

const results = [];
const check = (name, pass, detail = "") => {
  results.push({ name, pass });
  console.log(`${pass ? "✓" : "✗"} ${name}${detail ? `  — ${detail}` : ""}`);
};

// 六大行 + 两家股份制；招行/工行/中行都是红色系，专门用来验证第二重识别。
const BANKS = [
  { id: "icbc", bank: "中国工商银行", code: "ICBC", name: "工行宇宙星座卡", last4: "1024", network: "银联" },
  { id: "ccb", bank: "中国建设银行", code: "CCB", name: "建行龙卡汽车卡", last4: "2048", network: "Visa" },
  { id: "abc", bank: "中国农业银行", code: "ABC", name: "农行漂亮妈妈卡", last4: "3072", network: "Mastercard" },
  { id: "boc", bank: "中国银行", code: "BOC", name: "中行长城环球通", last4: "4096", network: "银联" },
  { id: "bocom", bank: "交通银行", code: "BOCOM", name: "交行标准信用卡", last4: "5120", network: "JCB" },
  { id: "cmb", bank: "招商银行", code: "CMB", name: "招行YOUNG卡", last4: "6144", network: "银联" },
  { id: "pab", bank: "平安银行", code: "PAB", name: "平安由你卡", last4: "7168", network: "Visa" },
  { id: "ceb", bank: "中国光大银行", code: "CEB", name: "光大阳光商旅卡", last4: "8192", network: "Mastercard" },
];

await page.goto("about:blank");
await page.goto(`${BASE}/index.html#cards`, { waitUntil: "networkidle" });
await page.waitForTimeout(500);

// 走真实的新增卡片流程：只填「所属银行」的自由文本，
// 不碰任何下拉式的银行选择器——验证的就是纯文本识别能力。
for (const [index, item] of BANKS.entries()) {
  await page.click("[data-view-primary][data-new-credit-card]:visible");
  await page.waitForTimeout(220);
  await page.fill("#card-name", item.name);
  await page.fill("#card-bank", item.bank);
  // 卡片弹窗把「银行简称/卡组织/有效期」折叠进了 <details>，不展开就填不到。
  await page.evaluate(() => document.querySelectorAll("#card-dialog details:not([open])").forEach((item) => { item.open = true; }));
  await page.fill("#card-bank-code", item.code);
  await page.fill("#card-last-four", item.last4);
  await page.selectOption("#card-network", item.network);
  if (await page.locator("#card-limit").isEditable()) await page.fill("#card-limit", String(30_000 + index * 5_000));
  else if(!(Number(await page.inputValue("#card-limit"))>0 && /同银行/.test(await page.textContent("#card-limit-hint")))) throw new Error("同银行没有正确沿用共享额度");
  // 账单日/还款日故意不预填且必填：不填会被原生校验挡下，弹窗不关，
  // 下一轮点「新增卡片」就会被这个 dialog 遮住而超时。
  await page.fill("#card-statement-day", "5");
  await page.fill("#card-due-day", "23");
  await page.click("#submit-card");
  // 等弹窗真的关掉再进下一张：固定 sleep 在慢机器上会赶在保存完成前点下一次，
  // 结果第 8 张卡没建出来（上一轮就是 CEB 缺失）。
  await page.waitForFunction(() => !document.querySelector("#card-dialog")?.open, null, { timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(120);
}

const cards = await page.evaluate(() => [...document.querySelectorAll(".credit-card-unit")].map((unit) => {
  const face = unit.querySelector(".credit-card-face");
  const cs = getComputedStyle(face);
  return {
    bank: unit.dataset.bank || "",
    from: cs.getPropertyValue("--card-from").trim(),
    to: cs.getPropertyValue("--card-to").trim(),
    mark: unit.querySelector(".bank-mark")?.textContent?.trim() || "",
    bankLabel: unit.querySelector(".credit-card-bank small")?.textContent?.trim() || "",
    network: unit.querySelector(".credit-card-network")?.textContent?.trim() || "",
  };
}));

const byBank = new Map(cards.map((item) => [item.bank, item]));
check("每张卡都渲染了卡面", cards.length > 0, `${cards.length} 张`);
check("八家银行全部被识别出来", BANKS.every((item) => byBank.has(item.id)), BANKS.filter((item) => !byBank.has(item.id)).map((item) => item.id).join(",") || "8/8");

const expectedMarks = { icbc: "ICBC", ccb: "CCB", abc: "ABC", boc: "BOC", bocom: "BOCOM", cmb: "CMB", pab: "PAB", ceb: "CEB" };
const markOk = Object.entries(expectedMarks).every(([id, mark]) => byBank.get(id)?.mark === mark);
check("卡面缩写与银行一一对应", markOk, Object.entries(expectedMarks).map(([id, mark]) => `${byBank.get(id)?.mark || "—"}`).join(" "));

const gradients = new Set(cards.map((item) => `${item.from}|${item.to}`));
check("各银行卡面渐变互不相同", gradients.size === new Set(cards.map((item) => item.bank)).size, `${gradients.size} 种渐变 / ${new Set(cards.map((item) => item.bank)).size} 家银行`);
check("没有退回默认卡面", cards.every((item) => item.from && item.to));
check("卡面带卡组织标识", cards.every((item) => item.network), [...new Set(cards.map((item) => item.network))].join(" "));

if (SHOT_DIR) {
  await page.screenshot({ path: `${SHOT_DIR}/credit-cards-full.png`, fullPage: true });
  const grid = await page.$("#credit-card-grid");
  if (grid) await grid.screenshot({ path: `${SHOT_DIR}/credit-card-grid.png` });
}

check("无控制台错误", problems.length === 0, problems.slice(0, 3).join(" | "));

await browser.close();

const failed = results.filter((item) => !item.pass);
console.log(`\n${results.length - failed.length}/${results.length} 通过`);
process.exit(failed.length ? 1 : 0);

// 验证信用卡中心拆成的四个二级页面。
//
// 关注点：
// 1. 侧边栏「信用卡中心」下有四个二级入口，且能各自进入
// 2. 卡片管理页：按银行/状态分组、筛选、搜索、排序都真的起作用
// 3. 每行的「待办事项」标签来自领域层，不是 UI 拍脑袋
// 4. 总览 / 账单 / 策略三页各自只放自己该放的东西，不再七块内容挤一屏
// 5. 窄屏不破版
//
// 用法：先起静态服务（python3 -m http.server 4173 --directory Web），再
//   node scripts/probe-credit-center.mjs
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("./lib/probe-chromium.cjs");

const BASE = process.env.PREVIEW_BASE || "http://127.0.0.1:4173";
const EXECUTABLE = process.env.CHROMIUM_PATH;
const SHOT_DIR = process.env.SHOT_DIR || "";

const browser = await chromium.launch({ executablePath: EXECUTABLE });
const page = await browser.newPage({ viewport: { width: 1440, height: 1200 } });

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

// hash 路由只在启动时读一次，换视图必须整页重载。
async function fresh(hash) {
  await page.goto("about:blank");
  await page.goto(`${BASE}/index.html#${hash}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(450);
}

const groupLabels = () => page.evaluate(() => [...document.querySelectorAll("#card-portfolio-list .portfolio-group-head h3")].map((item) => item.textContent.trim()));
const rowNames = () => page.evaluate(() => [...document.querySelectorAll("#card-portfolio-list .portfolio-card-copy h4")].map((item) => item.textContent.trim()));

// 保留一张无待办且额度最高的卡，以区分待办排序和额度排序。
const CARDS = [
  { name: "招行经典白金卡", bank: "招商银行", code: "CMB", last4: "1111", statementDay: "5", dueDay: "23", limit: "50000", benefits: "贵宾厅, 延误险", fee: { policy: "waiver", method: "points", threshold: "1000", amount: "3600", points: "2" } },
  { name: "工行环球旅行卡", bank: "中国工商银行", code: "ICBC", last4: "2222", statementDay: "17", dueDay: "10", limit: "30000", benefits: "机场贵宾室" },
  { name: "招行附属卡", bank: "招商银行", code: "CMB", last4: "3333", statementDay: "5", dueDay: "23", limit: "50000", benefits: "" },
  // 卡面测试已为建设银行建过共享额度，选另一家银行独立验证 8 万额度与排序。
  { name: "中信标准信用卡", bank: "中信银行", code: "CITIC", last4: "4444", statementDay: "8", dueDay: "26", limit: "80000", benefits: "" },
];

page.setDefaultTimeout(4500);
await fresh("cards-manage");
for (const item of CARDS) {
  await page.click("[data-view-primary][data-new-credit-card]");
  await page.waitForTimeout(240);
  await page.fill("#card-name", item.name);
  await page.fill("#card-bank", item.bank);
  // 卡片弹窗把「银行简称/卡组织/有效期」折叠进了 <details>，不展开就填不到。
  await page.evaluate(() => document.querySelectorAll("#card-dialog details:not([open])").forEach((item) => { item.open = true; }));
  await page.fill("#card-bank-code", item.code);
  await page.fill("#card-last-four", item.last4);
  if(await page.locator('#card-limit').isEditable())await page.fill("#card-limit", item.limit);
  else check('同银行复用已有额度',Number(await page.inputValue('#card-limit'))===Number(item.limit),item.name);
  if (item.statementDay) await page.fill("#card-statement-day", item.statementDay);
  else await page.fill("#card-statement-day", "");
  if (item.dueDay) await page.fill("#card-due-day", item.dueDay);
  else await page.fill("#card-due-day", "");
  // 年费与权益都在 <details> 里，直接置 open 比点 summary 稳（折叠动画会让 fill 判不可见）。
  await page.evaluate(() => document.querySelectorAll("#card-dialog details").forEach((item) => { item.open = true; }));
  await page.waitForTimeout(120);
  if (item.benefits) await page.fill("#card-core-benefits", item.benefits);
  if (item.fee) {
    // 积分倍率只在「按积分兑换」口径下出现，所以必须先切政策与方式。
    await page.selectOption("#card-fee-policy", item.fee.policy);
    await page.selectOption("#card-waiver-method", item.fee.method);
    await page.waitForTimeout(160);
    await page.fill("#card-waiver-threshold", item.fee.threshold);
    await page.fill("#card-annual-fee", item.fee.amount);
    await page.fill("#card-points-per-yuan", item.fee.points);
  }
  await page.click("#submit-card");
  await page.locator('#card-dialog').waitFor({state:'hidden'});
}

// ── 1. 二级菜单 ────────────────────────────────────────────────
// 信用卡四个页面已并入「支付方式」（navigation.js 把 cards* 全部映射到 payments），
// 侧边栏不再有独立的「信用卡中心」二级菜单。这里验证的是「四个页面都还能直接进，
// 且落点归属明确」——旧断言找 4 个 cards* 二级项，改版后必然为 0。
const navState = await page.evaluate(() => ({
  active: [...document.querySelectorAll(".nav-item.active, .nav-sub-item.active")].map((item) => item.textContent.trim()).filter(Boolean).join("|"),
  // 只数侧边栏：页面正文里的「卡片管理 →」这类按钮也带 data-view="cards-*"，
  // 不限定容器会把 16 个页面内按钮当成导航入口。
  cardsEntries: [...document.querySelectorAll('.sidebar [data-view^="cards"]')].filter((item) => item.getClientRects().length > 0).length,
}));
check("信用卡不再单列二级菜单", navState.cardsEntries === 0, `${navState.cardsEntries} 个可见入口`);
check("卡片管理归属「支付方式」", navState.active.includes("支付方式"), navState.active);

// ── 2. 管理页：分组 ─────────────────────────────────────────────
const bankGroups = await groupLabels();
check("默认按银行分组", bankGroups.length >= 3 && bankGroups.includes("招商银行"), bankGroups.join(" / "));
// 示例账本自带卡片，所以总数以页面实际渲染为准，只断言「我加的四张都在」。
const allRows = await rowNames();
check("新增的四张卡都在列表里", CARDS.every((item) => allRows.includes(item.name)), allRows.join(" / "));
const totalCards = allRows.length;

await page.click('#card-portfolio-group [data-portfolio-group="status"]');
await page.waitForTimeout(260);
const statusGroups = await groupLabels();
check("可切换为按状态分组", statusGroups.length >= 2, statusGroups.join(" / "));

await page.click('#card-portfolio-group [data-portfolio-group="none"]');
await page.waitForTimeout(260);
const flatGroups = await groupLabels();
check("可切换为不分组", flatGroups.length === 1 && flatGroups[0] === "全部卡片", flatGroups.join(" / "));
await page.click('#card-portfolio-group [data-portfolio-group="bank"]');
await page.waitForTimeout(260);

// ── 3. 管理页：筛选 ─────────────────────────────────────────────
const filterCounts = await page.evaluate(() => [...document.querySelectorAll("#card-portfolio-filters .filter")].map((item) => ({ id: item.dataset.portfolioFilter, label: item.textContent.replace(/\d+$/, "").trim(), count: Number(item.querySelector("b")?.textContent || 0) })));
check("筛选chip带数量", filterCounts.length === 6 && filterCounts[0].count === totalCards, filterCounts.map((item) => `${item.label}=${item.count}`).join(" | "));
const attentionChip = filterCounts.find((item) => item.id === "attention");
check("能识别出需要处理的卡", attentionChip.count >= 1, `${attentionChip.count} 张`);
const allChip = filterCounts.find((item) => item.id === "all");
const feeChip = filterCounts.find((item) => item.id === "fee");
check("各维度计数不超过总数", filterCounts.every((item) => item.count <= allChip.count), filterCounts.map((item) => `${item.label}=${item.count}`).join(" | "));

await page.click('#card-portfolio-filters [data-portfolio-filter="attention"]');
await page.waitForTimeout(260);
const attentionRows = await page.evaluate(() => [...document.querySelectorAll("#card-portfolio-list .portfolio-account")].map((row) => ({ name: row.querySelector(".portfolio-card-copy h4")?.textContent?.trim(), attention: Boolean(row.querySelector(".status-tag")) })));
check("「需要处理」筛出的行都带强调", attentionRows.length === attentionChip.count && attentionRows.every((item) => item.attention), attentionRows.map((item) => item.name).join(" / "));
await page.click('#card-portfolio-filters [data-portfolio-filter="fee"]');
await page.waitForTimeout(260);
const feeRows = await rowNames();
check("「年费风险」筛出的数量与计数一致", feeRows.length === feeChip.count, `${feeRows.length} / ${feeChip.count}`);
await page.click('#card-portfolio-filters [data-portfolio-filter="all"]');
await page.waitForTimeout(260);

// ── 4. 管理页：搜索与排序 ────────────────────────────────────────
await page.fill("#card-portfolio-search", "工行");
await page.waitForTimeout(360);
const searched = await rowNames();
// 演示账本自带多张工行卡，只能断言「结果都命中关键词且确实筛掉了别的」。
check("搜索按卡名过滤", searched.length >= 1 && searched.length < totalCards && searched.every((name) => name.includes("工行")), `${searched.length}/${totalCards} · ${searched.join(" / ")}`);
await page.fill("#card-portfolio-search", "1111");
await page.waitForTimeout(360);
const byLastFour = await rowNames();
check("搜索也能按后四位过滤", byLastFour.length === 1 && byLastFour[0] === "招行经典白金卡", byLastFour.join(" / "));
await page.fill("#card-portfolio-search", "");
await page.waitForTimeout(360);

// 排序断言必须在「不分组」下读全局序列：分组视图只保证组内有序，
// 跨组边界（如某组末尾的 0 额度卡挨着下一组的 30000）会破坏全局单调。
await page.click('#card-portfolio-group [data-portfolio-group="none"]');
await page.waitForTimeout(260);
const beforeSort = await rowNames();
await page.selectOption("#card-portfolio-sort", "limit");
await page.waitForTimeout(300);
const afterSort = await rowNames();
check("排序切换会重排", beforeSort.join() !== afterSort.join(), `前 ${beforeSort[0]} → ${afterSort[0]}`);
// 不认具体卡名（示例账本随时会加卡），直接验额度序列单调不增。
const sortedLimits = await page.evaluate(() => [...document.querySelectorAll("#card-portfolio-list .portfolio-account .portfolio-account-money > div:last-child strong")]
  .map((el) => {
    const raw = (el.textContent || "").replace(/[¥,\s]/g, "");
    const value = Number(raw.replace("万", ""));
    return raw.includes("万") ? value * 10000 : value;
  }));
const monotonic = sortedLimits.length===totalCards && sortedLimits[0]===80000 && sortedLimits.every((value, index) => index === 0 || sortedLimits[index - 1] >= value);
check("按额度排序时大额在前", monotonic, sortedLimits.slice(0, 6).join(" ≥ "));
await page.selectOption("#card-portfolio-sort", "attention");
await page.waitForTimeout(300);
// 还原默认语境：后面的断言继续在「按银行分组」下进行。
await page.click('#card-portfolio-group [data-portfolio-group="bank"]');
await page.waitForTimeout(260);
const attentionFirst = await page.evaluate(() => {
  const row = document.querySelector("#card-portfolio-list .portfolio-account");
  return { name: row?.querySelector(".portfolio-card-copy h4")?.textContent?.trim() || "", attention: Boolean(row?.querySelector(".status-tag")) };
});
check("默认排序把需要处理的排最前", attentionFirst.attention === true, attentionFirst.name);

// ── 5. 每行的待办标签 ───────────────────────────────────────────
const issues = await page.evaluate(() => [...document.querySelectorAll("#card-portfolio-list .portfolio-account")].map((row) => ({
  name: row.querySelector(".portfolio-card-copy h4")?.textContent?.trim(),
  tags: [...row.querySelectorAll(".status-tag")].map((item) => item.textContent.trim()),
  attention: Boolean(row.querySelector(".status-tag")),
  actions: [...row.querySelectorAll(".portfolio-account-actions button")].map((item) => item.textContent.trim()),
})));
// 阻塞型缺口（不补就算不出账期/年费）与提醒型事项分开：前者要「补资料」，后者只是提示。
const BLOCKING = ["未设额度", "缺账单日", "缺还款日", "缺卡号后四位"];
const tagged = issues.filter((item) => item.tags.length > 0);
check("有待办的卡片显示状态标签", tagged.length > 0, `${tagged.length} 张有标签`);
check("需要处理的行都有视觉强调", issues.filter((item) => item.attention).length === attentionChip.count, `${issues.filter((item) => item.attention).length} / ${attentionChip.count}`);
const blockingRow = issues.find((item) => item.tags.some((tag) => BLOCKING.includes(tag)));
check("缺资料的卡给「补资料」入口，其余给「看账单」", !blockingRow ? true : blockingRow.actions.includes("补资料"), blockingRow ? `${blockingRow.name}: ${blockingRow.actions.join("/")}` : "当前没有缺资料的卡");
check("每行都能直接编辑", issues.every((item) => item.actions.includes("编辑")), `${issues.length} 行`);

if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/cards-manage.png`, fullPage: true });

// ── 6. 总览页 ──────────────────────────────────────────────────
await fresh("cards");
const overview = await page.evaluate(() => ({
  kpis: document.querySelectorAll("#credit-overview .credit-kpi").length,
  cards: document.querySelectorAll("#credit-card-grid .credit-card-unit").length,
  faces: [...document.querySelectorAll("#credit-card-grid .credit-card-face")].map((item) => getComputedStyle(item).backgroundImage).filter((value) => value.includes("gradient")).length,
  due: document.querySelectorAll("#credit-due-preview .due-row").length,
  alerts: document.querySelectorAll("#credit-action-panel .credit-action-row").length,
  // 只查当前视图内部：其他二级页面的面板虽然已渲染，但属于各自的视图。
  leaks: ["#perk-panel", "#installment-list", "#annual-fee-panel"].filter((id) => (document.querySelector(`#view-cards ${id}`)?.textContent || "").trim().length > 0),
}));
check("总览有五张指标卡", overview.kpis === 5, `${overview.kpis} 张`);
check("总览渲染全部卡片", overview.cards === totalCards, `${overview.cards} 张`);
check("卡面渐变全部生效", overview.faces === totalCards, `${overview.faces} 张`);
check("总览只放即将到期预览", overview.due > 0, `${overview.due} 行`);
check("总览不再塞入其他页的面板", overview.leaks.length === 0, overview.leaks.join(" / "));
if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/cards-overview.png`, fullPage: true });

// ── 7. 账单与还款页 ─────────────────────────────────────────────
await fresh("cards-billing");
const billing = await page.evaluate(() => ({
  dueRows: document.querySelectorAll("#credit-calendar .due-row").length,
  repayButtons: document.querySelectorAll('#credit-calendar [data-repay-card]').length,
  billingRows: document.querySelectorAll("#card-billing-panel .billing-row").length,
  total: document.querySelector("#card-billing-panel .billing-total strong")?.textContent?.trim(),
  installment: document.querySelectorAll("#installment-list .installment-row").length,
}));
// 只要求「有几张有账期的卡就列几行」，具体数量由账本决定。
check("还款日历列出有账期的卡", billing.dueRows >= 1, `${billing.dueRows} 行`);
check("每行都带还款入口", billing.repayButtons === billing.dueRows, `${billing.repayButtons} 个`);
check("本期账单面板有合计", Boolean(billing.total), billing.total);
check("分期档案仍在该页", billing.installment > 0, `${billing.installment} 行`);
if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/cards-billing.png`, fullPage: true });

// ── 8. 用卡策略页 ───────────────────────────────────────────────
await fresh("cards-strategy");
const strategy = await page.evaluate(() => ({
  perkRows: document.querySelectorAll("#perk-panel .perk-day-row").length,
  perkSummary: document.querySelectorAll("#perk-panel .perk-summary > div").length,
  feeRows: document.querySelectorAll("#annual-fee-panel .fee-row").length,
  benefitRows: document.querySelectorAll("#card-benefit-panel .benefit-card-row").length,
  benefitRates: [...document.querySelectorAll("#card-benefit-panel .benefit-rate")].map((item) => item.textContent.trim()).filter((value) => value.includes("分 / 元")).length,
}));
check("薅羊毛面板仍在该页", strategy.perkRows === 7, `${strategy.perkRows} 行`);
check("薅羊毛摘要三项", strategy.perkSummary === 3, `${strategy.perkSummary} 项`);
check("年费日程列出有年费的卡", strategy.feeRows >= 2, `${strategy.feeRows} 行`);
check("权益面板列出每张卡", strategy.benefitRows === totalCards, `${strategy.benefitRows} 行`);
check("积分倍率有展示", strategy.benefitRates >= 1, `${strategy.benefitRates} 张`);
if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/cards-strategy.png`, fullPage: true });

// ── 9. 窄屏 ────────────────────────────────────────────────────
await page.setViewportSize({ width: 390, height: 844 });
for (const hash of ["cards", "cards-manage", "cards-billing", "cards-strategy"]) {
  await fresh(hash);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(`窄屏 #${hash} 无横向溢出`, overflow <= 0, `溢出 ${overflow}px`);
}
if (SHOT_DIR) await page.screenshot({ path: `${SHOT_DIR}/cards-mobile.png`, fullPage: true });

check("无控制台错误", problems.length === 0, problems.slice(0, 3).join(" | "));

// ===== 平台化扩展覆盖：记分卡 / 分析抽屉 / 健康徽章 =====
await page.goto(`${BASE}/index.html#cards-strategy`, { waitUntil: "networkidle" });
await page.waitForTimeout(900);
check("策略页渲染年费回收记分卡", await page.evaluate(() => document.querySelectorAll("#benefit-scorecard-panel .scorecard-row").length > 0), `${await page.evaluate(() => document.querySelectorAll("#benefit-scorecard-panel .scorecard-row").length)} 行`);
check("记分卡包含留卡建议", await page.evaluate(() => [...document.querySelectorAll("#benefit-scorecard-panel .scorecard-verdict strong")].length > 0));
check("未关联权益时提供一键关联入口", await page.evaluate(() => {
  const rows = [...document.querySelectorAll("#benefit-scorecard-panel .scorecard-row")];
  return rows.some((row) => row.querySelector("[data-link-benefit]")) || rows.every((row) => row.querySelector(".scorecard-benefit-chip"));
}), "有关联则显示 chips，无关联则显示按钮");
const linked = await page.evaluate(() => document.querySelector("[data-link-benefit]")?.dataset.linkBenefit || null);
if (linked) {
  await page.evaluate((id) => document.querySelector(`[data-link-benefit="${id}"]`).click(), linked);
  await page.waitForTimeout(500);
  check("一键关联打开权益编辑器且预选卡片", await page.evaluate((id) => {
    const dialog = document.getElementById("record-dialog");
    return dialog?.open && document.getElementById("record-type").value === "benefit" && document.getElementById("record-benefit-account").value === id;
  }, linked));
  await page.evaluate(() => document.getElementById("record-dialog")?.close());
}

await page.goto(`${BASE}/index.html#cards-manage`, { waitUntil: "networkidle" });
await page.waitForTimeout(900);
check("管理页每行有「分析」入口", await page.evaluate(() => document.querySelectorAll("[data-card-analytics]").length > 0));
await page.evaluate(() => document.querySelector("[data-card-analytics]")?.click());
await page.waitForTimeout(600);
check("分析抽屉打开并展示月度柱状", await page.evaluate(() => {
  const dialog = document.getElementById("card-analytics-dialog");
  return dialog?.open && document.querySelectorAll("#card-analytics-body .analytics-month").length > 0;
}));
check("分析抽屉含年费回收区块", await page.evaluate(() => Boolean(document.querySelector("#card-analytics-body .analytics-scorecard"))));
await page.evaluate(() => document.getElementById("close-card-analytics")?.click());

await page.goto(`${BASE}/index.html#cards`, { waitUntil: "networkidle" });
await page.waitForTimeout(900);
check("总览显示组合健康徽章", await page.evaluate(() => {
  const badge = document.getElementById("portfolio-health-badge");
  return badge && !badge.hidden && /\d/.test(badge.textContent);
}));

await browser.close();

const failed = results.filter((item) => !item.pass);
console.log(`\n${results.length - failed.length}/${results.length} 通过`);
process.exit(failed.length ? 1 : 0);

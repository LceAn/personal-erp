// 手机号簿回归：录入 → 分组 → 状态筛选 → 搜索 → 折叠 → 窄屏。
//
// 这条链路的价值在「按国家分组 + 状态可辨」：号码多了以后，
// 找不到哪张卡要续费才是真问题，所以断言围绕分组和「需处理」展开。
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("./lib/probe-chromium.cjs");

const BASE = process.env.PREVIEW_BASE || "http://127.0.0.1:4173";
const EXECUTABLE = process.env.CHROMIUM_PATH;

const browser = await chromium.launch({ executablePath: EXECUTABLE });
const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });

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
  await page.waitForTimeout(700);
}

const rowsOf = () => page.evaluate(() => ({
  groups: [...document.querySelectorAll(".phone-group")].map((group) => ({
    country: group.dataset.phoneCountry,
    rows: group.querySelectorAll(".phone-row").length,
  })),
  rows: [...document.querySelectorAll(".phone-row")].map((row) => row.textContent.replace(/\s+/g, " ").trim()),
  attention: document.querySelectorAll(".phone-row.is-attention").length,
}));

await fresh("phones");
await page.waitForTimeout(400);

// ── 1. 入口与空态 ───────────────────────────────────────────
check('旧链接归入虚拟资产分区',page.url().endsWith('#digital?tab=phones')&&await page.locator('#phones-content .dc-tabs [aria-current=page]').getAttribute('aria-label')==='手机号');
check("手机号视图可通过导航进入", await page.evaluate(() => Boolean(document.querySelector('#view-phones.active'))));
check("空态给出添加入口", await page.evaluate(() => Boolean(document.querySelector('[data-life-add="phone"]'))));

// ── 2. 录入一张实体卡 ───────────────────────────────────────
const addPhone = async ({ number, country, carrier, kind = "physical", status = "active", iccid = "", expiresAt = "" }) => {
  await page.click('[data-life-add="phone"]:visible');
  await page.waitForTimeout(400);
  await page.fill("#life-number", number);
  await page.fill("#life-country", country);
  if (carrier) await page.fill("#life-carrier", carrier);
  await page.selectOption("#life-kind", kind);
  await page.selectOption("#life-status", status);
  if (iccid) await page.fill("#life-iccid", iccid);
  if (expiresAt) await page.fill("#life-expiresAt", expiresAt);
  await page.click("#save-life");
  await page.waitForTimeout(700);
};

await addPhone({ number: "+852 50000001", country: "香港", carrier: "ClubSIM", iccid: "8900000000000000001" });
let state = await rowsOf();
check("录入后按国家分组", state.groups.length === 1 && state.groups[0].country === "香港", JSON.stringify(state.groups));
check("号码与运营商可读", /\+852 50000001/.test(state.rows[0]) && /ClubSIM/.test(state.rows[0]), state.rows[0]?.slice(0, 40));
check("ICCID 截断显示但保留全量", await page.evaluate(() => {
  const chip = document.querySelector(".phone-iccid");
  return Boolean(chip) && (chip.getAttribute("title") || "").includes("8900000000000000001");
}));

// ── 3. ICCID 校验 ───────────────────────────────────────────
await page.click('[data-life-add="phone"]:visible');
await page.waitForTimeout(350);
await page.fill("#life-number", "+852 50000002");
await page.fill("#life-country", "香港");
await page.fill("#life-iccid", "12345");
await page.click("#save-life");
await page.waitForTimeout(400);
check("非法 ICCID 被拦下", await page.evaluate(() => /ICCID/.test(document.querySelector("#life-error")?.textContent || "")), await page.evaluate(() => document.querySelector("#life-error")?.textContent || "无报错"));
await page.click("#cancel-life, [data-close-life]").catch(() => {});
await page.waitForTimeout(300);

// ── 4. 「需处理」筛选只留下要续费/停用的卡 ──────────────────
await addPhone({ number: "+852 50000003", country: "香港", carrier: "my3", status: "expired" });
await addPhone({ number: "+86 13800000001", country: "中国", status: "active" });
state = await rowsOf();
check("多个国家各自成组，中国排第一", state.groups[0]?.country === "中国" && state.groups.length === 2, state.groups.map((g) => g.country).join(","));
check("到期卡被打上标记", state.attention === 1, `${state.attention} 行需处理`);

const deck=page.locator('#phones-content .sim-deck');
const front=deck.locator('[data-side="0"]');
const initial=await deck.getAttribute('data-current');
check('卡组默认只露尾号',await front.isVisible()&&!/50000003|50000001|13800000001/.test(await deck.innerText()));
await deck.locator('[data-deck-step="1"]').click();
check('翻卡切换选中号码',initial!==await deck.getAttribute('data-current'));
await front.focus();
await page.keyboard.press('ArrowLeft');
check('方向键能切回前一张',initial===await deck.getAttribute('data-current'));
await front.click();
check('点正面卡片定位到对应号码',await page.locator('.phone-row:focus').getAttribute('data-phone-row')===initial);
await page.click('#phones-content [data-phone-filter="attention"]');
await page.waitForTimeout(500);
state = await rowsOf();
check("「需处理」只留下到期/欠费的卡", state.rows.length === 1 && /50000003/.test(state.rows[0]), `${state.rows.length} 行`);

await page.click('#phones-content [data-phone-filter="all"]');
await page.waitForTimeout(400);

// ── 5. 搜索与折叠 ───────────────────────────────────────────
await page.fill('[data-life-search="phones"]', "ClubSIM");
await page.waitForTimeout(500);
state = await rowsOf();
check('单个结果不显示翻页器',await deck.locator('.sim-object').count()===1&&!await deck.locator('.sim-pager').isVisible());
check("搜索按运营商过滤", state.rows.length === 1 && /ClubSIM/.test(state.rows[0]), `${state.rows.length} 行`);
await page.fill('[data-life-search="phones"]', "");
await page.waitForTimeout(400);

const collapsible = await page.evaluate(() => {
  const details = document.querySelector(".phone-group details");
  if (!details) return { ok: false, why: "没有 details" };
  const total = details.querySelectorAll(".phone-row").length;
  details.open = false;
  const list = details.querySelector(".phone-list");
  const visible = [...details.querySelectorAll(".phone-row")].filter((row) => row.getBoundingClientRect().height > 0).length;
  const listDisplay = list ? getComputedStyle(list).display : "无列表";
  const openAfter = details.open;
  details.open = true;
  return { ok: total > 0 && visible === 0, total, visible, listDisplay, openAfter };
});
check("国家分组可折叠", collapsible.ok === true, `共 ${collapsible.total} 行，收起后仍可见 ${collapsible.visible} · display=${collapsible.listDisplay} · open=${collapsible.openAfter}`);

// ── 6. 窄屏 ─────────────────────────────────────────────────
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(500);
const narrow = await page.evaluate(() => ({
  overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  rows: document.querySelectorAll(".phone-row").length,
}));
check("窄屏无横向溢出", narrow.overflow === false, `${narrow.rows} 行`);

await page.setViewportSize({width:1360,height:900});
const snap=async name=>{
  if(process.env.PROBE_SCREENSHOTS)await page.screenshot({path:process.env.PROBE_SCREENSHOTS+'/phones-'+name+'.png',animations:'disabled'});
};
const content=page.locator('#phones-content');
const tabs=content.locator('[data-phone-tab]');
await tabs.filter({hasText:'套餐管理'}).click();
await page.locator('[data-life-add=phonePlan]:visible,[data-phone-new-plan]:visible').first().click();
await page.locator('#life-title').fill('旅行共享套餐');
await page.locator('#life-carrier').fill('示例网络');
await page.locator('#life-billingCurrency').selectOption('USD');
await page.locator('#life-billingAmount').fill('30');
await page.locator('#life-billingCycle').selectOption('quarterly');
await page.locator('#life-dataAllowance').fill('20 GB');
await page.locator('#life-voiceAllowance').fill('300 分钟');
await page.locator('#life-smsAllowance').fill('60 条');
const candidates=page.locator('.phone-binding-list input');
await candidates.first().check();
await candidates.nth(2).check();
await page.locator('#life-mainNumberID').selectOption(await candidates.first().inputValue());
await page.locator('#save-life').click();
const plan=content.locator('[data-phone-plan-card]').filter({hasText:'旅行共享套餐'});
await plan.waitFor();
check('套餐展示季付、用量与主副号',/30.00 \/ 季/.test(await plan.innerText())&&/主号/.test(await plan.innerText())&&/副号/.test(await plan.innerText())&&/20 GB/.test(await plan.innerText()));
check('切换套餐后使用套餐卡面',await front.isVisible()&&/旅行共享套餐/.test(await front.innerText()));
await snap('plans');
await content.locator('[data-phone-fees]').click();
const fees=content.locator('.ph-fee-dialog');
await fees.waitFor();
check('共享季付拆算并按原币展示',/USD/.test(await fees.innerText())&&/10.00 \/ 月/.test(await fees.innerText())&&await fees.locator('li').filter({hasText:'旅行共享套餐'}).count()===1);
await page.keyboard.press('Escape');
await tabs.filter({hasText:'号码目录'}).click();
await snap('desktop');
await page.selectOption('#phone-country-filter','香港');
check('按地区筛选不混入其他地区',await content.locator('.phone-group').count()===1&&await content.locator('.phone-group').getAttribute('data-phone-country')==='香港');
await content.locator('.phone-row').filter({has:page.locator('[data-phone-view-plan]')}).first().locator('[data-life-edit="phone"]').click();
const sharedFee=page.locator('#life-fields .ph-shared-billing');
check('成员号码编辑显示全组季费',await sharedFee.isVisible()&&/全组.*30.00 \/ 季/.test(await sharedFee.innerText())&&!await page.locator('#life-billingAmount').isVisible());
await page.locator('#life-planID').selectOption('');
check('移出套餐可填写自己的账期和费用',await page.locator('#life-billingAmount').isVisible()&&!await sharedFee.isVisible());
await page.locator('#life-dialog [data-close-life]').first().click();
await content.locator('[data-phone-view-plan]').first().click();
check('号码直接定位到所属套餐',await plan.evaluate(el=>el===document.activeElement)&&page.url().endsWith('#digital?tab=phones&section=plans'));
await plan.locator('[data-phone-edit-plan]').click();
await page.locator('#life-billingCycle').selectOption('yearly');
await page.locator('#save-life').click();
await plan.getByText(/30.00 \/ 年/).waitFor();
check('套餐可修改为年付',true);
await page.setViewportSize({width:390,height:844});
await page.evaluate(()=>document.documentElement.dataset.theme='dark');
await snap('mobile-plans-dark');
await tabs.filter({hasText:'号码目录'}).click();
await page.selectOption('#phone-country-filter','');
await snap('mobile');
await tabs.filter({hasText:'套餐管理'}).click();
await plan.locator('[data-phone-delete-plan]').click();
await page.click('#confirm-accept');
await plan.waitFor({state:'detached'});
await tabs.filter({hasText:'号码目录'}).click();
check('删除套餐保留号码并解除绑定',await content.locator('[data-phone-row]').count()===3&&await content.locator('[data-phone-view-plan]').count()===0);

await content.locator('[data-phone-mask]').click();
check('隐藏号码同步遮住 SIM 长号和复制按钮标签',!/50000001|8900000000000000001/.test(await content.innerHTML()));
await content.locator('[data-phone-schedule]').click();
await content.locator('.sim-schedule [data-phone-target=number]').first().click();
check('从近期事项直接定位到期号码',await content.locator('.phone-row.is-attention:focus').count()===1);
await content.locator('.dc-tabs a').first().click();
const summary=page.locator('#digital-content .dc-sim');
await summary.waitFor();
check('概览只显示号码摘要',/共 3 个/.test(await summary.innerText())&&!/50000001/.test(await summary.innerText()));
await summary.locator('.dc-more').click();
await content.locator('.phone-plans-wrap').waitFor();
check('手机端从概览直达套餐管理',page.url().endsWith('#digital?tab=phones&section=plans'));
check("全程无 pageerror", pageErrors.length === 0, pageErrors.slice(0, 2).join(" | "));

await browser.close();
const failed = results.filter((row) => !row.pass).length;
console.log(`\n${results.length - failed}/${results.length} 通过`);
process.exit(failed ? 1 : 0);

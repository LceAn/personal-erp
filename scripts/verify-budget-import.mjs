// Real browser + isolated API regression. The test never opens the user's ledger.
// PLAYWRIGHT_MODULE can point to an existing playwright-core installation.
// CHROMIUM_PATH optionally selects an installed Chromium executable.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../server/index.js';
import { currentBalance } from '../Web/model.js';
import { ALIPAY_CSV, WECHAT_MIXED_CSV } from '../tests/fixtures/statements.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const directory = await mkdtemp(join(tmpdir(), 'erp-budget-import-'));
const server = await createApp({ env: { ERP_DATA_FILE: join(directory, 'state.json'), PORT: '0', HOST: '127.0.0.1' } });
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;
let browser;
let checks = 0;
const check = (name, condition) => { assert.ok(condition, name); checks += 1; console.log(`✓ ${name}`); };
try {
  browser = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, timezoneId: 'Asia/Shanghai', colorScheme: 'light', serviceWorkers: 'block' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const post = async (path, data) => {
    const response = await context.request.post(`${base}${path}`, { data });
    assert.equal(response.status(), 200, `${path}: ${await response.text()}`);
    return response.json();
  };
  await post('/api/auth/register', { username: 'flow-tester', password: 'Synthetic-flow-2026', displayName: '流程验证' });
  const month = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit' }).format(new Date());
  await post('/api/record', { recordType: 'budget', month, income: 1000, savings: 200, essential: 600, lifestyle: 200 });
  await post('/api/log', { kind: 'income', accountID: 'cmb_debit', amount: 1000, occurredAt: `${month}-10T12:00:00+08:00` });
  await post('/api/log', { kind: 'expense', accountID: 'cmb_debit', amount: 100, occurredAt: `${month}-10T12:00:00+08:00` });

  let releaseBoot;
  const bootGate = new Promise((resolve) => { releaseBoot = resolve; });
  await page.route('**/api/state', async (route) => { await bootGate; await route.continue(); });
  await page.goto(`${base}/#budget`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('#budget-alloc-list').textContent.includes('加载中'));
  check('loading locks budget inputs and save', await page.locator('#budget-save').isDisabled() && await page.locator('#budget-income').isDisabled());
  releaseBoot();
  await page.waitForFunction(() => document.querySelector('#budget-income').value === '1000');
  await page.unroute('**/api/state');
  check('saved budget survives delayed boot', await page.locator('[data-budget-field="savings"][data-budget-mode="amount"]').inputValue() === '200');
  check('desktop budget summary is a four-column grid', await page.locator('#budget-summary').evaluate((node) => getComputedStyle(node).display === 'grid' && getComputedStyle(node).gridTemplateColumns.split(' ').length === 4));
  check('accessible input labels do not squeeze the numeric fields', await page.locator('.budget-alloc-input .sr-only').first().evaluate((node) => node.getBoundingClientRect().width <= 1));
  const savingUsage = page.locator('[data-budget-row="savings"] .budget-alloc-used');
  check('savings surplus is shown as progress', (await savingUsage.textContent()).includes('超额完成'));
  const allocation = await page.locator('[data-budget-row="savings"]').elementHandle();
  await page.locator('#budget-income').fill('1200');
  check('income edits preserve the allocation DOM', await allocation.evaluate((node) => node.isConnected));
  check('editing keeps actual cash-flow surplus separate from the plan', (await savingUsage.textContent()).includes('收支结余') && await page.locator('.budget-structure-foot > div').count() === 3);
  const percent = page.locator('[data-budget-field="savings"][data-budget-mode="percent"]');
  await percent.fill('101');
  check('percentage above 100 is rejected', Number(await percent.inputValue()) < 100 && (await page.locator('#budget-form-error').textContent()).includes('0–100'));
  await page.locator('#budget-income').fill('-5');
  check('negative income keeps the previous value', await page.locator('#budget-income').inputValue() === '1200');

  let releaseSave;
  const saveGate = new Promise((resolve) => { releaseSave = resolve; });
  await page.route('**/api/record', async (route) => { await saveGate; await route.continue(); });
  await page.locator('#budget-save').click();
  check('pending save locks month and allocations', await page.locator('#budget-month').isDisabled() && await percent.isDisabled());
  releaseSave();
  await page.waitForFunction(() => !document.querySelector('#budget-save').disabled);
  await page.unroute('**/api/record');
  check('budget save succeeds', await page.locator('#budget-form-error').textContent() === '');
  await page.reload();
  await page.waitForFunction(() => document.querySelector('#budget-income').value === '1200');
  check('edited budget survives reload', await page.locator('[data-budget-field="savings"][data-budget-mode="amount"]').inputValue() === '200');

  const upload = async (csv) => {
    await page.locator('#import-statement-file').setInputFiles({ name: 'synthetic.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await page.waitForFunction(() => document.querySelector('#statement-summary').textContent !== '正在读取账单…');
  };
  await upload(WECHAT_MIXED_CSV);
  check('file upload shows exact source lines', /第 7 行/.test(await page.locator('#statement-issues').textContent()) && /第 9 行/.test(await page.locator('#statement-issues').textContent()));
  await page.locator('#statement-category').selectOption('餐饮');
  check('preview reflects the selected fallback category', (await page.locator('.statement-tr').nth(1).textContent()).includes('餐饮'));
  const allBad = WECHAT_MIXED_CSV.replace('2026-10-20 12:00:00,商户消费,"测试餐厅', 'bad-date,商户消费,"测试餐厅');
  await upload(allBad);
  check('all-invalid file keeps row errors and disables import', await page.locator('#statement-confirm').isHidden() && (await page.locator('#statement-issues').textContent()).includes('4 行未导入'));
  await upload(ALIPAY_CSV);
  check('Alipay preview has three valid rows and two errors', (await page.locator('#statement-summary').textContent()).includes('3 行可导入') && (await page.locator('#statement-summary').textContent()).includes('2 行异常'));
  check('preview dates use min/max and preserve local midnight date', (await page.locator('#statement-summary').textContent()).includes('2026-10-19 至 2026-10-21') && (await page.locator('.statement-tr').nth(1).textContent()).includes('2026-10-19'));
  check('import selects provide a usable touch target', await page.locator('#statement-account').evaluate((node) => node.getBoundingClientRect().height >= 40));
  if (process.env.SHOT_DIR) {
    await mkdir(process.env.SHOT_DIR, { recursive: true });
    await page.screenshot({ path: join(process.env.SHOT_DIR, 'import-desktop.png') });
  }
  const before = await (await context.request.get(`${base}/api/state`)).json();
  await page.locator('#statement-confirm').click();
  await page.waitForFunction(() => document.querySelector('#statement-result').textContent.includes('导入完成'));
  const after = await (await context.request.get(`${base}/api/state`)).json();
  check('actual API import changes balance by +70', currentBalance(after, 'cmb_debit') - currentBalance(before, 'cmb_debit') === 70);
  check('result remains visible with skipped errors', (await page.locator('#statement-result').textContent()).includes('3 笔入账') && (await page.locator('#statement-issues').textContent()).includes('第 7 行'));
  await upload(ALIPAY_CSV);
  await page.locator('#statement-confirm').click();
  await page.waitForFunction(() => document.querySelector('#statement-result').textContent.includes('3 笔重复跳过'));
  const repeat = await (await context.request.get(`${base}/api/state`)).json();
  check('repeat import adds no logs or balance changes', repeat.logs.length === after.logs.length && currentBalance(repeat, 'cmb_debit') === currentBalance(after, 'cmb_debit'));

  await page.setViewportSize({ width: 390, height: 844 });
  await upload(ALIPAY_CSV);
  check('mobile import fits the dialog without horizontal scrolling', await page.locator('#statement-dialog').evaluate((node) => node.scrollWidth <= node.clientWidth + 1 && node.getBoundingClientRect().right <= innerWidth));
  if (process.env.SHOT_DIR) await page.screenshot({ path: join(process.env.SHOT_DIR, 'import-mobile.png') });
  await page.locator('#close-statement-dialog').click();
  check('toast feedback stays out of document flow', await page.locator('#toast-region').evaluate((node) => getComputedStyle(node).position === 'fixed'));
  check('mobile budget does not overflow the viewport', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (process.env.SHOT_DIR) await page.screenshot({ path: join(process.env.SHOT_DIR, 'budget-mobile.png'), fullPage: true });

  await page.setViewportSize({ width: 320, height: 740 });
  await upload(ALIPAY_CSV);
  check('small-phone import fits at 320px', await page.locator('#statement-dialog').evaluate((node) => node.scrollWidth <= node.clientWidth + 1));
  await page.locator('#close-statement-dialog').click();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.waitForFunction(() => document.querySelector('.main-content').getBoundingClientRect().left >= document.querySelector('.sidebar').getBoundingClientRect().right - 1);
  if (process.env.SHOT_DIR) await page.screenshot({ path: join(process.env.SHOT_DIR, 'budget-desktop-light.png'), fullPage: true });

  await page.locator('#theme-toggle').click();
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
  await upload(ALIPAY_CSV);
  if (process.env.SHOT_DIR) await page.screenshot({ path: join(process.env.SHOT_DIR, 'import-desktop-dark.png') });
  await page.locator('#close-statement-dialog').click();

  await page.route('**/api/**', (route) => route.abort());
  await page.reload();
  await page.waitForFunction(() => !document.querySelector('#budget-save').disabled);
  await upload(ALIPAY_CSV);
  await page.locator('#statement-confirm').click();
  check('offline signed-in import explains how to avoid losing server sync', (await page.locator('#statement-error').textContent()).includes('恢复连接'));
  check('no browser runtime errors', errors.length === 0);
  console.log(`${checks} browser checks passed; temporary ledger removed on exit.`);
} finally {
  await browser?.close();
  await server.runtime.close();
  await new Promise((resolve) => server.close(resolve));
  await rm(directory, { recursive: true, force: true });
}

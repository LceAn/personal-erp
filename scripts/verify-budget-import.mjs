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
const server = await createApp({ automation:false, env: { ERP_DATA_FILE: join(directory, 'state.json'), PORT: '0', HOST: '127.0.0.1' } });
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;
let browser;
let checks = 0;
const check = (name, condition) => { assert.ok(condition, name); checks += 1; console.log(`✓ ${name}`); };
try {
  browser = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, timezoneId: 'Asia/Shanghai', colorScheme: 'light', serviceWorkers: 'block' });
  await context.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(6500);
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
  check('desktop budget summary shows all four facts in its two-by-two grid', await page.locator('#budget-summary .bg-facts').evaluate((node) => getComputedStyle(node).display === 'grid' && getComputedStyle(node).gridTemplateColumns.split(' ').length === 2 && node.querySelectorAll('.bg-fact').length === 4));
  check('accessible input labels do not squeeze the numeric fields', await page.locator('.budget-alloc-input .sr-only').first().evaluate((node) => node.getBoundingClientRect().width <= 1));
  const savingUsage = page.locator('[data-budget-row="savings"] .budget-alloc-used');
  check('savings surplus is shown as progress', (await savingUsage.textContent()).includes('目标达成'));
  const allocation = await page.locator('[data-budget-row="savings"]').elementHandle();
  await page.locator('#budget-income').fill('1200');
  check('income edits preserve the allocation DOM', await allocation.evaluate((node) => node.isConnected));
  check('editing keeps actual cash-flow surplus separate from the plan', (await savingUsage.textContent()).includes('本月结余') && (await savingUsage.textContent()).includes('900') && await page.locator('.budget-structure-legend > div').count() === 3);
  const percent = page.locator('[data-budget-field="savings"][data-budget-mode="percent"]');
  if(await percent.count()){
    await percent.fill('101');
    check('percentage above 100 is rejected', Number(await percent.inputValue()) < 100 && (await page.locator('#budget-form-error').textContent()).includes('0–100'));
  }else{
    const savingAmount=page.locator('[data-budget-field="savings"][data-budget-mode="amount"]');
    check('derived savings ratio follows edited income',(await page.locator('[data-budget-row="savings"] .budget-alloc-share').textContent()).includes('17%'));
    await savingAmount.fill('-1');
    check('a negative allocation restores the last valid amount',await savingAmount.inputValue()==='200'&&(await page.locator('#budget-form-error').textContent()).includes('正数'));
  }
  await page.locator('#budget-income').fill('-5');
  check('negative income keeps the previous value', await page.locator('#budget-income').inputValue() === '1200');

  let releaseSave;
  const saveGate = new Promise((resolve) => { releaseSave = resolve; });
  await page.route('**/api/record', async (route) => { await saveGate; await route.continue(); });
  await page.locator('#budget-save').click();
  check('pending save locks month and allocations', await page.locator('#budget-month').isDisabled() && await page.locator('[data-budget-field="savings"][data-budget-mode="amount"]').isDisabled());
  releaseSave();
  await page.waitForFunction(() => !document.querySelector('#budget-save').disabled);
  await page.unroute('**/api/record');
  check('budget save succeeds', await page.locator('#budget-form-error').textContent() === '');
  await page.reload();
  await page.waitForFunction(() => document.querySelector('#budget-income').value === '1200');
  check('edited budget survives reload', await page.locator('[data-budget-field="savings"][data-budget-mode="amount"]').inputValue() === '200');

  const upload = async (csv) => {
    if(!await page.locator('#statement-dialog').evaluate(dialog => dialog.open)){
      await page.locator('#statement-dialog').waitFor({state:'hidden'});
      await page.evaluate(()=>{location.hash='settings?tab=integrations&section=access'});
      await page.locator('#statement-pick').click();
    }
    await page.locator('#import-statement-file').setInputFiles({ name: 'synthetic.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await page.waitForFunction(() => /2 \/ 3|请选择有效/.test(document.querySelector('#statement-summary').textContent));
  };
  await upload(WECHAT_MIXED_CSV);
  check('file upload shows exact source lines', /第 7 行/.test(await page.locator('#statement-issues').textContent()) && /第 9 行/.test(await page.locator('#statement-issues').textContent()));
  await page.locator('#statement-category').selectOption('餐饮');
  check('preview reflects the selected fallback category', (await page.locator('.statement-tr').nth(1).textContent()).includes('餐饮'));
  const allBad = WECHAT_MIXED_CSV.replace('2026-10-20 12:00:00,商户消费,"测试餐厅', 'bad-date,商户消费,"测试餐厅');
  await upload(allBad);
  check('all-invalid file keeps row errors and disables import', await page.locator('#statement-confirm').isHidden() && (await page.locator('#statement-issues').textContent()).includes('异常 4'));
  await upload(ALIPAY_CSV);
  check('Alipay preview has three valid rows and two errors', (await page.locator('#statement-summary').textContent()).includes('3 行可核对') && (await page.locator('#statement-issues').textContent()).includes('异常 2'));
  check('preview dates use min/max and preserve local midnight date', (await page.locator('#statement-summary').textContent()).includes('2026-10-19 至 2026-10-21') && (await page.locator('.statement-tr').nth(1).textContent()).includes('2026-10-19'));
  // Measure after the dialog's opening transform, not mid-transition.
  await page.locator('#statement-dialog').evaluate(dialog => Promise.allSettled(dialog.getAnimations().map(a => a.finished)));
  check('import selects provide a usable touch target', await page.locator('#statement-account').evaluate((node) => node.getBoundingClientRect().height >= 40));
  if (process.env.SHOT_DIR) {
    await mkdir(process.env.SHOT_DIR, { recursive: true });
    await page.screenshot({ path: join(process.env.SHOT_DIR, 'import-desktop.png') });
  }
  const before = await (await context.request.get(`${base}/api/state`)).json();
  await page.locator('#statement-account').selectOption('cmb_debit');
  await page.locator('#statement-confirm').click();
  check('final review shows expected balance change', (await page.locator('#im-review').textContent()).includes('70.00'));
  await page.locator('#statement-confirm').click();
  await page.waitForFunction(() => document.querySelector('#statement-summary').textContent.includes('导入完成'));
  const after = await (await context.request.get(`${base}/api/state`)).json();
  check('actual API import changes balance by +70', currentBalance(after, 'cmb_debit') - currentBalance(before, 'cmb_debit') === 70);
  check('result remains visible with skipped errors', (await page.locator('#statement-result').textContent()).includes('3 笔入账') && (await page.locator('#statement-issues').textContent()).includes('第 7 行'));
  await upload(ALIPAY_CSV);
  check('all three duplicates are intercepted before submission',await page.locator('#statement-confirm').isDisabled()&&(await page.locator('#statement-counts').textContent()).includes('重复跳过3 笔'));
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

  for(let n=0;n<2&&await page.evaluate(()=>document.documentElement.dataset.theme!=='dark');n++){
    if(!await page.locator('#theme-toggle').isVisible())await page.locator('#sidebar-account-toggle').click();
    await page.locator('#theme-toggle [data-theme-choice=dark]').click();
  }
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
  await upload(ALIPAY_CSV);
  if (process.env.SHOT_DIR) await page.screenshot({ path: join(process.env.SHOT_DIR, 'import-desktop-dark.png') });
  await page.locator('#close-statement-dialog').click();

  await page.locator('[data-im-history]').click();
  const header='交易时间,收/支,金额,交易对方,支付方式,分类,备注,流水编号';
  const many=Array.from({length:2401},(_,i)=>'2025-04-08 10:10:10,支出,3.18,通勤交通'+i+',某银行卡,交通,,X'+i);
  await upload([header,...many,'2025-05-01,收入,30.50,测试,其他账户,收入,,Y1'].join('\n'));
  await page.locator('#im-end').fill('2025-04-30');
  await page.locator('#im-end').blur();
  await page.waitForFunction(()=>document.querySelector('#statement-counts').innerText.includes('2401'));
  check('import month filter retains all in-range rows',await page.locator('[data-im-match]').count()===1);
  await page.locator('#statement-account').selectOption('@new:credit');
  await page.waitForSelector('#card-dialog[open]');
  await page.click('#cancel-card-dialog');
  await page.locator('#statement-account').selectOption('@new:debit');
  await page.fill('#record-name','工资卡测试');
  await page.fill('#record-opening-balance','3333');
  await page.click('#submit-record');
  await page.waitForFunction(()=>!document.querySelector('#record-dialog').open&&document.querySelector('#statement-account')?.value);
  const account=await page.locator('#statement-account').inputValue();
  check('new account is assigned without reloading a file', (await page.locator('#statement-account option:checked').textContent()).includes('工资卡测试'));
  await page.locator('#im-search').fill('通勤交通2400');
  check('search includes transactions outside the first page',await page.locator('[data-im-row]').count()===1);
  await page.locator('#im-search').clear();
  await page.locator('#statement-confirm').click();
  check('final review shows preserved balance', (await page.locator('#im-review').textContent()).includes('3,333.00'));
  await page.locator('#statement-confirm').click();
  await page.waitForFunction(()=>document.querySelector('#statement-result').textContent.includes('2401 笔入账'),null,{timeout:18000});
  const batch=await (await context.request.get(base+'/api/state')).json();
  check('large import adds all transactions, a single offset and no excluded income',batch.logs.length===repeat.logs.length+2402&&currentBalance(batch,account)===3333&&!batch.logs.some(r=>r.importKey==='table:Y1'));
  await page.click('[data-im-revert]');
  await page.click('#confirm-accept');
  await page.waitForFunction(()=>!document.querySelector('#statement-dialog').open);
  const undone=await (await context.request.get(base+'/api/state')).json();
  check('undo affects only the last batch and leaves the new payment account intact',undone.logs.length===repeat.logs.length&&currentBalance(undone,account)===3333&&undone.statementBatches[0].undoneAt);

  await page.route('**/api/**', (route) => route.abort());
  await page.reload();
  await page.waitForSelector('#statement-pick');
  await upload(ALIPAY_CSV.replaceAll('A00','O00'));
  await page.locator('#statement-account').selectOption('cmb_debit');
  await page.locator('#statement-confirm').click();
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

// 真实浏览器。只操作本脚本启动的临时服务，不使用当前浏览器会话、个人文件或外部账户。
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {createApp} from '../server/index.js';
import {applyLog,seededState,formatCompact} from '../Web/model.js';

const {chromium}=createRequire(import.meta.url)('./lib/probe-chromium.cjs');
const dir=await mkdtemp(join(tmpdir(),'daily-workspaces-'));
const local=await createApp({env:{ERP_DATA_FILE:join(dir,'state.json')},automation:false});
const errors=[];
let browser;
try{
  const credentials={username:'workspace_test',password:randomUUID()+'A1'};
  const user=await local.runtime.register(credentials);
  const store=await local.runtime.stateStoreFor(user);
  let state={...seededState(),logs:[],hobbies:[],hobbyPassUses:[]};
  for(const row of [
    {id:'before',title:'月末',kind:'expense',amount:12,occurredAt:'2026-11-30T15:59:59Z'},
    {id:'order',title:'餐费',transactionCategory:'餐饮',kind:'expense',amount:48,occurredAt:'2026-11-30T16:00:00Z'},
    {id:'refund',title:'部分退款',refundOfID:'order',kind:'purchaseRefund',amount:4,occurredAt:'2026-12-05T00:00:00Z'},
    {id:'other',title:'花束',transactionCategory:'礼物',kind:'expense',amount:34,occurredAt:'2026-12-15T00:00:00Z'},
  ])state=applyLog(state,{accountID:'cmb_debit',...row});
  await store.save(state);
  await new Promise(resolve=>local.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+local.address().port;
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:1366,height:768},
    timezoneId:'America/Los_Angeles',locale:'zh-CN',reducedMotion:'reduce'});
  await ctx.clearCookies();
  assert.ok((await ctx.request.post(base+'/api/auth/login',{data:credentials})).ok());
  const page=await ctx.newPage();
  page.setDefaultTimeout(10000);
  await page.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
  page.on('pageerror',error=>errors.push(error.message));
  const go=route=>page.goto(base+'/#'+route);
  const click=selector=>page.locator(selector).first().click();
  const wait=selector=>page.locator(selector).first().waitFor();
  const download=async selector=>{
    const [file]=await Promise.all([page.waitForEvent('download'),click(selector)]);
    return readFile(await file.path(),'utf8');
  };

  await go('achievements');
  await wait('.ac-card[data-status=earned]');
  await click('.ac-card[data-status=earned]');
  await click('[data-medal-pin]');
  await page.reload();
  await wait('.ac-pin');
  await click('[data-achievement-filter=locked]');
  await page.selectOption('#achievement-category','life');
  await page.fill('#achievement-search','通关');
  await click('.ac-card');
  await click('[data-ac-destination]');
  await wait('#view-games.active');
  console.log('✓ 勋章置顶、刷新、筛选、查看来源');

  await go('insights?mode=month&month=2026-12');
  await wait('#insight-kpis a');
  assert.equal(await page.locator('#insight-kpis a').nth(1).textContent(),formatCompact(78));
  const csv=await download('#insight-csv');
  assert.match(csv,/餐饮.*44/);
  await click('#expense-chart a.category-rank-row:has-text("餐饮")');
  await wait('[data-remove-log-filter=category]');
  assert.equal(await page.locator('#all-logs .log-row').count(),2);
  assert.equal(await page.locator('#log-summary strong').nth(2).textContent(),formatCompact(44));
  await click('[data-remove-log-filter=category]');
  await page.waitForFunction(()=>!location.hash.includes('category='));
  assert.equal(await page.locator('#all-logs .log-row').count(),3);
  console.log('✓ 报表到原流水、按北京时间跨月、部分退款、按范围导出');

  // 先用浏览器当前日期写入，再固定时钟测年末导航，不影响服务端的有效期检查。
  await go('hobbies');
  await click('[data-hobby-start=swim]');
  assert.equal(await page.inputValue('#record-hobby-profile'),'swim');
  await click('#submit-record');
  await click('.hb-focus [data-hobby-pass-add]');
  const form='#hobby-editor-form ';
  await page.fill(form+'[name=name]','泳池');
  await page.fill(form+'[name=total]','12');
  await click(form+'[type=submit]');
  await click('.hb-pass-line');
  await click('[data-hobby-pass-use]');
  await page.fill(form+'[name=count]','2');
  assert.match(await page.innerText('.hb-receipt'),/剩 10 次/);
  await click(form+'[type=submit]');
  await wait('.hb-history');
  await click('[data-hobby-pass-use]');
  assert.match(await page.innerText('.hb-receipt'),/这天已核销 2 次/);
  await click(form+'.dialog-actions [data-hobby-editor-close]');
  await click('[data-close-hobby-detail]');
  const saved=await store.load();
  assert.equal(saved.hobbyPassUses.length,1);
  assert.equal(saved.hobbies[0].passes[0].used,2);
  assert.equal(saved.logs.length,state.logs.length);
  console.log('✓ 兴趣模板、次卡核销、同日再次打开和取消不重复扣次');

  await page.clock.setFixedTime(new Date('2026-12-31T10:00:00+08:00'));
  await go('calendar?month=2026-12&day=2026-12-31');
  await page.reload();
  await wait('#review-invitations button');
  await click('[data-calendar-shape=flat]');
  await wait('.calendar-board[data-shape=flat]');
  const checkDay=async()=>{
    await page.evaluate(async()=>{
      await document.fonts.ready;
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    });
    await page.waitForFunction(()=>{
      const grid=document.getElementById('calendar-grid');
      const cell=grid.querySelector('[aria-pressed=true]')?.getBoundingClientRect();
      const mark=document.getElementById('calendar-pick').getBoundingClientRect();
      return cell?.height>10 && ['x','y','width','height'].every(k=>Math.abs(cell[k]-mark[k])<=1.5);
    });
    const bounds=await page.evaluate(()=>{
      const last=document.getElementById('calendar-grid').lastElementChild.getBoundingClientRect();
      const dock=document.querySelector('.mobile-nav').getBoundingClientRect();
      return {width:innerWidth,height:innerHeight,bottom:last.bottom,limit:dock.height?dock.top:innerHeight,scroll:document.scrollingElement.scrollHeight};
    });
    assert.ok(bounds.bottom<=bounds.limit+1 && bounds.scroll<=bounds.height+1,JSON.stringify(bounds));
  };
  for(const [width,height] of [[1366,768],[1024,720],[320,656],[390,844]]){
    await page.setViewportSize({width,height});
    await checkDay();
    if(width===1024){
      await wait('body.sidebar-collapsed');
      await page.waitForFunction(()=>document.querySelector('#sidebar-account-toggle').getBoundingClientRect().width<58);
      const launcher=await page.locator('#assistant-launcher').boundingBox();
      const account=await page.locator('#sidebar-account-toggle').boundingBox();
      const menu=await page.locator('.sidebar-persistent .nav-item').boundingBox();
      assert.ok(launcher.x<account.x+account.width && launcher.y+launcher.height<account.y && launcher.y>=menu.y+menu.height,JSON.stringify({launcher,account,menu}));
    }
  }
  await click('[data-calendar-day="2026-12-20"]');
  await click('.calendar-return');
  await checkDay();
  await click('#review-invitations button');
  await checkDay();
  console.log('✓ 平面日历整月可见、收起推荐后选中框对齐、助手不遮挡明细');
  assert.deepEqual(errors,[]);
}finally{
  await browser?.close();
  local.close();
  await rm(dir,{recursive:true,force:true});
}

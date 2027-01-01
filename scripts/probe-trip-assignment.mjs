import assert from 'node:assert/strict';
import {withWebLedger} from './web-flow-fixture.mjs';
import {tripFixture} from './trip-fixture.mjs';
import {applyLog,currentBalance,monthlyBudgetPlan} from '../Web/model.js';
import {visitRequest} from '../Web/trip-assignment.js';
import {tripOrigin} from '../Web/trip-activity.js';
import {travelCosts} from '../Web/travel-board.js';

const {entry,day,bare,refund,payer,trip}=tripFixture('2025-12-04');
const coffee={...entry,title:'杭州东站 咖啡',amount:30,occurredAt:day+'T09:30:00+08:00'};
const paid=applyLog(applyLog(bare,coffee),{...coffee,id:'snack',title:'点心',amount:12});
const hash='travel?trip=west&day='+day,stop='.tp-step[data-route-stop="2"]';
const add='.tp-budget [data-trip-expense]',link='.tp-budget [data-trip-link]';
const suggest='[data-tp="suggestions"]',station='[data-tp="station"]',list='.tp-dialog[open]';
const target=list+' [data-tp-payment=out-fare]';
const calc=s=>[s.logs.length,currentBalance(s,payer),monthlyBudgetPlan(s,'2025-12').spent];
const origin=(s,id=entry.id)=>tripOrigin(s,s.logs.find(l=>l.id===id))?.visit?.visitID;
const item=(s,id=entry.id)=>s.logs.find(l=>l.id===id);
const closed=(p,selector)=>p.locator(selector).waitFor({state:'hidden'});

await withWebLedger(async({store,owner,page,reader,writer,base,focus,go,req,ledger,wait,click,snap,fit})=>{
  const reset=async(p,h=hash)=>{
    focus(p);await p.goto(base+'/#'+h);await p.reload();
    await p.locator('#workspace[data-ledger-status=ready]').waitFor();
  };
  await store.save(bare);await go(page,hash);await wait(add);
  assert.equal(await page.locator(add).getAttribute('data-trip-visit'),null);
  async function fillStopExpense(title,amount){
    await click(stop);await click(add);await wait('#log-dialog[open]');
    assert.equal(await page.inputValue('#log-visit'),'arrival');
    assert.equal(await page.inputValue('#log-trip'),'west');
    assert.equal(await page.inputValue('#log-date'),day);
    await page.fill('#log-title',title);await page.fill('#log-amount',amount);
    if(await page.inputValue('#log-account')!==payer){
      await click('#entry-pay-summary');
      const option='[data-entry-account="cmb_debit"]:visible';
      if(!await page.locator(option).count()&&await page.locator('#entry-all-accounts').isVisible())await click('#entry-all-accounts');
      if(!await page.locator(option).count())await click('[data-entry-region]:not([aria-pressed=true])');
      await click(option);
    }
  }
  await fillStopExpense('站内早餐','18');
  await fit(page,'#log-dialog');await snap(page,'ts-entry');
  const submitted=[];
  await page.route('**/api/log',async route=>{
    submitted.push(route.request().postDataJSON());
    if(submitted.length===1){
      const result=await route.fetch();assert(result.ok());
      return route.fulfill({status:503,json:{error:'回执丢失'}});
    }
    return route.continue();
  },{times:2});
  const answer=page.waitForResponse(r=>r.url().endsWith('/api/log')&&r.request().method()==='POST'&&r.ok());
  await click('#submit-log');
  const posted=await answer;
  assert(posted.ok(),(await posted.text()).slice(0,160));
  const input=posted.request().postDataJSON();
  assert.equal(submitted.length,2);assert.deepEqual(submitted[0],input);
  await closed(page,'#log-dialog');await wait(station);
  assert.equal((await req(input,reader,'log')).status(),403);
  assert((await req(input,owner,'log')).ok());
  const registered=await ledger(),[n,balance,spent]=calc(bare);
  assert.deepEqual(calc(registered),[n+1,balance-18,spent+18]);
  assert.equal(origin(registered,input.id),'arrival');
  assert.deepEqual(registered.trips[0].receiptHistory.map(e=>e.action),['postedAtVisit']);
  await click(station);await click(list+' [data-tr-ledger]');await wait('#all-logs [data-log-id]');
  assert.equal(await page.locator('#all-logs [data-log-id]').count(),1);
  await click('#ledger-return');await wait(station);
  console.log('✓ 主动点选站点后带入站点与日期，一次登记同步账本、余额、预算和旅行。重复请求只入账一次');

  const r=reader.page;
  await go(r,hash+'&visit=arrival');
  await r.locator(station).waitFor();await r.locator(station).click();
  await r.locator(list+' [data-tr-ledger]').waitFor();await fit(r,list);await snap(r,'ts-reader');
  await r.keyboard.press('Escape');await r.locator('[data-tp=daily]').click();
  await r.locator(list+' .tp-ledger-item').waitFor();
  assert.equal(await r.locator(add+':visible').count(),0);
  assert.equal((await req(visitRequest(registered,registered.trips[0],item(registered,input.id),'lake'),reader)).status(),403);
  assert.equal(origin(await ledger(),input.id),'arrival');
  console.log('✓ 手机只读成员可以打开本站和当日明细，写入在服务端被拒绝');

  await store.save(paid);await reset(page);await click(suggest);await wait(target);
  assert.equal(await page.inputValue(list+' [name=assign]'),'@suggest');
  assert.match(await page.locator(target).innerText(),/地点与日期相符/);
  assert.equal(await page.locator(list+' [data-tp-payment=snack]:visible').count(),0);
  await fit(page,list);await snap(page,'ts-match');
  const refunded=await req(refund,owner,'log');assert(refunded.ok(),await refunded.text());
  await click(target+' button');await wait(list+' .tp-error:not(:empty)');
  assert.match(await page.locator(list+' .tp-error').innerText(),/退款|变化/);
  assert(!item(await ledger()).tripID);
  await page.keyboard.press('Escape');
  console.log('✓ 同日同地点的建议优先，日期相同不自动分配。确认前另一个客户端登记退款，过期请求不会覆盖');

  const m=writer.page;
  await go(m,hash);await m.locator(suggest).click();await m.locator(target).waitFor();
  const mc=selector=>m.locator(selector).first().click();
  assert.match(await m.locator(target).innerText(),/5\.00/);
  await snap(m,'ts-refund');await fit(m,list);await fit(m,list+' .tp-form');
  const calls=[];
  await m.route('**/api/record',async route=>{
    calls.push(route.request().postDataJSON());
    if(calls.length===1){
      const sent=await route.fetch();
      assert(sent.ok());return route.fulfill({status:503,json:{error:'未收到回执'}});
    }
    await route.continue();
  },{times:2});
  await mc(target+' button');await closed(m,list);
  const registeredTrip=await ledger();
  assert.equal(origin(registeredTrip),'arrival');
  assert.deepEqual(calc(registeredTrip),calc(applyLog(paid,refund)));
  assert.equal(registeredTrip.trips[0].receiptHistory.length,1);
  assert.equal(travelCosts(registeredTrip,registeredTrip.trips[0])[0].amount,5);
  assert.equal(calls.length,2);assert.deepEqual(calls[0],calls[1]);
  assert.equal((await ledger()).trips[0].receiptHistory.length,1);
  console.log('✓ 部分退款按净额建议。服务端已保存且回执丢失，原请求重试不重复关联或改动余额');

  await m.evaluate(()=>localStorage.setItem('jiadice.language','en'));
  await reset(m,hash+'&visit=arrival');await mc(link);
  await m.locator('#trip-link-dialog[open]').waitFor();
  assert.equal(await m.inputValue('#trip-link-visit'),'arrival');
  await m.fill('#trip-link-query','点心');await m.selectOption('#trip-link-log','snack');
  await fit(m,'#trip-link-dialog');await snap(m,'ts-link');
  assert.match(await m.locator('#trip-link-dialog').innerText(),/Trip stop/);
  await mc('#save-trip-link');await closed(m,'#trip-link-dialog');
  assert.equal(origin(await ledger(),'snack'),'arrival');
  await mc('[data-tp=cost]');await m.selectOption(list+' [name=assign]','lake');
  await snap(m,'ts-move');
  assert.match(await m.locator(target).innerText(),/Refunded [¥￥]25\.00/);
  await mc(list+' [data-tp-payment=snack] button');await closed(m,list);
  const moved=await ledger();
  assert.equal(origin(moved,'snack'),'lake');assert.equal(origin(moved),'arrival');
  assert.deepEqual(calc(moved),calc(registeredTrip));
  assert.equal(travelCosts(moved,moved.trips[0]).find(l=>l.id==='snack').day,trip.routeStops[2].day);
  console.log('✓ 英文手机端可搜索历史消费，点选站点并改派，付款日不变，退款与原账单保持一致');

  // Simulate a cached client reconnecting to a service without stop posting.
  // Keep the browser's original queue and id intact until a supported session.
  await store.save(bare);await reset(page);
  await fillStopExpense('站内饮品','12');
  await click('#entry-category-shortcuts [data-entry-category="餐饮"]');
  const offline=[];
  await page.route('**/api/log',async route=>{
    offline.push(route.request().postDataJSON());
    await route.abort('internetdisconnected');
  },{times:2});
  await click('#submit-log');
  await page.waitForFunction(()=>!document.querySelector('#log-dialog').open||document.querySelector('#form-error').textContent);
  assert.equal(await page.textContent('#form-error'),'',await page.textContent('#form-error')+' responses '+offline.length);
  await closed(page,'#log-dialog');
  await wait('#workspace[data-ledger-status=offline]');
  assert.equal(offline.length,2);assert.deepEqual(offline[0],offline[1]);
  const pending=()=>page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('personal-erp.pending-operations.'))
    .flatMap(k=>JSON.parse(localStorage.getItem(k))).map(op=>op.input));
  assert.deepEqual(await pending(),[offline[0]]);
  const writes=[];
  page.on('request',r=>{if(r.url().endsWith('/api/log')&&r.method()==='POST')writes.push(r.postDataJSON());});
  const old=async route=>{
    const response=await route.fetch(),data=await response.json();
    delete data.ledgerCapabilities;
    await route.fulfill({response,json:data});
  };
  await page.route('**/api/auth/me',old);
  await click('#retry-ledger');
  await page.locator('#ledger-status-message').filter({hasText:'升级服务'}).waitFor();
  assert.deepEqual(await pending(),[offline[0]]);
  assert.deepEqual(writes,[]);assert.deepEqual(calc(await ledger()),calc(bare));
  await page.unroute('**/api/auth/me',old);
  // The server has committed the new expense, but the reply is stale.
  await page.route('**/api/log',async route=>{
    const response=await route.fetch();assert(response.ok());
    await route.fulfill({response,json:bare});
  },{times:1});
  await click('#retry-ledger');
  await page.locator('#ledger-status-message').filter({hasText:'完整记账回执'}).waitFor();
  assert.deepEqual(await pending(),[offline[0]]);assert.deepEqual(writes,[offline[0]]);
  assert.equal(origin(await ledger(),offline[0].id),'arrival');
  await click('#retry-ledger');await wait('#workspace[data-ledger-status=ready]');
  assert.deepEqual(writes,offline);assert.deepEqual(await pending(),[]);
  await page.reload();await wait('#workspace[data-ledger-status=ready]');
  assert.deepEqual(writes,offline);
  const synced=await ledger();
  assert.deepEqual(calc(synced),[n+1,balance-12,spent+12]);
  assert.equal(origin(synced,offline[0].id),'arrival');
  console.log('✓ 断线记账保留站点。旧服务不发送，过期回执再试时沿用原编号，只登记一次');
});

// Exercise uploads, export and archival against a temporary authenticated ledger only.
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {createApp} from '../server/index.js';
import {applyRecord,seededState} from '../Web/model.js';
import {addFinanceDays,financeDay} from '../Web/recurrence.js';

const {chromium}=createRequire(import.meta.url)('./lib/probe-chromium.cjs');
const dir=await mkdtemp(join(tmpdir(),'archive-workspace-'));
const local=await createApp({env:{ERP_DATA_FILE:join(dir,'state.json')},automation:false});
const errors=[];
let browser;
try{
  const credentials={username:'archive_test',password:randomUUID()+'A1'};
  const user=await local.runtime.register(credentials);
  const store=await local.runtime.stateStoreFor(user);
  let state={...seededState(),documents:[]};
  const exp=addFinanceDays(financeDay(),102);
  for(const row of [
    {id:'award',title:'设计交流赛',docType:'competition',issuer:'艺术社',result:'金奖',eventYear:'2025',number:'DemoPrivate3210',notes:'私有备注'},
    {id:'old',title:'归档测试材料',docType:'appointment',issuer:'同好会',eventYear:'2023'},
    {id:'cert',title:'课程合格证',docType:'qualification',evidence:'timeline',eventYear:'2022'},
    {id:'pass',title:'出行证件',docType:'passport',expiresAt:exp,remindBefore:120,number:'DemoID4321'}
  ])state=applyRecord(state,{recordType:'document',...row});
  state=applyRecord(state,{recordType:'lifeArchive',collection:'documents',id:'old',archived:true});
  await store.save(state);
  await new Promise(resolve=>local.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+local.address().port;
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:1366,height:768},timezoneId:'Asia/Shanghai',locale:'zh-CN',reducedMotion:'reduce'});
  await ctx.clearCookies();
  assert.ok((await ctx.request.post(base+'/api/auth/login',{data:credentials})).ok());
  const page=await ctx.newPage();
  page.setDefaultTimeout(7500);
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
  const wait=selector=>page.locator(selector).first().waitFor();
  const click=selector=>page.locator(selector).first().click();
  const action=name=>click(`[data-df="${name}"]:visible`);
  const tab=name=>click(`.da-tabs [data-tab="${name}"]`);
  const pick=id=>click(`.da-item[data-document-id="${id}"]`);
  const dialog='#document-file-dialog[open]';
  const capture=async name=>{
    const [file]=await Promise.all([page.waitForEvent('download'),action(name)]);
    assert.equal(await file.failure(),null);
    return readFile(await file.path());
  };
  const latest=async()=>page.waitForFunction(()=>document.querySelector('#documents-content')?.getAttribute('aria-busy')!=='true');
  const stored=async()=> (await(await ctx.request.get(base+'/api/document-files')).json()).files;
  const addOriginals=async items=>{
    await page.locator('.da-inspector [data-df-picker]').setInputFiles(items);
    await latest();
  };
  const confirm=async()=>{await click('#confirm-accept');await latest();};
  const png=Buffer.from(await page.evaluate(()=>{
    const canvas=document.createElement('canvas');canvas.width=700;canvas.height=1000;
    const g=canvas.getContext('2d');g.fillStyle='#ffd021';g.fillRect(10,10,680,980);
    return canvas.toDataURL('image/png').split(',')[1];
  }),'base64');
  const img={name:'模拟原件.png',mimeType:'image/png',buffer:png};
  const pdf={name:'模拟原件.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\n% TEST\n%%EOF')};
  await page.goto(base+'/#documents',{waitUntil:'networkidle'});
  await wait('.da-inspector[data-document-id=award] [data-df=upload]');
  assert.equal(await page.locator('.da-item').count(),3);
  assert.doesNotMatch(await page.locator('#documents-content').innerHTML(),/DemoPrivate|DemoID/);
  await action('number');
  assert.equal(await page.locator('[data-da-number]').innerText(),'DemoPrivate3210');
  await action('number');
  await addOriginals([img,pdf,img]);
  assert.equal((await stored()).length,2);
  await wait('.da-inspector [data-df=prev]');
  await action('prev');await action('open');
  await wait('.da-canvas img');await action('rotate');await action('larger');
  assert.equal(await page.locator('[data-df=fit]').innerText(),'125%');
  await page.keyboard.press('ArrowRight');
  await wait('.da-viewer [target=_blank]');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator(dialog).count(),0);
  await action('privacy');
  assert.equal(await page.locator('.da-inspector img').count(),0);
  await action('privacy');
  await tab('due');await wait('.da-inspector[data-document-id=pass]');
  await addOriginals([img]);
  await wait('.da-inspector [data-df=reveal]');
  assert.equal(await page.locator('.da-inspector img').count(),0);
  await action('reveal');await wait('.da-inspector img');
  await tab('all');await pick('pass');await wait('.da-inspector [data-df=reveal]');
  await action('remove');await confirm();
  assert.equal((await stored()).length,2);
  console.log('✓ 真实上传、重复文件、敏感预览、翻页、旋转和单份移除');

  await tab('all');await action('select');
  await page.fill('[data-archive-search]','艺术 金奖');await action('all');
  await page.fill('[data-archive-search]','合格证');await action('all');
  await action('review');
  assert.equal(await page.locator('.da-export-list>div').count(),2);
  const csv=(await capture('csv')).toString();
  assert.match(csv,/课程合格证/);assert.match(csv,/设计交流赛/);
  assert.doesNotMatch(csv,/DemoPrivate|私有备注|出行证件/);
  const zip=await capture('export');
  assert.equal(zip.subarray(0,2).toString(),'PK');
  assert.ok(zip.includes(Buffer.from('证书清单.csv')));
  await latest();await action('exclude');await action('close');await action('cancel');
  await page.fill('[data-archive-search]','');
  await pick('award');await action('edit');
  await page.fill('#life-result','团体一等奖');await click('#save-life');
  await wait('.da-inspector[data-document-id=award] .da-result:has-text("团体一等奖")');
  await action('archive');await confirm();
  assert.equal(await page.locator('.da-item[data-document-id=award]').count(),0);
  await tab('archived');await pick('award');await action('archive');await confirm();
  await wait('.da-inspector[data-document-id=award] [data-df=single]');
  assert.equal((await stored()).length,2);
  console.log('✓ 跨条件选择、CSV / ZIP、编辑、归档和恢复，原件不丢失');

  await click('[data-view-primary]:visible');
  await page.selectOption('#life-docType','idcard');
  await page.fill('#life-title','长期证件测试');
  await page.selectOption('[data-da-term]','long');
  await page.locator('.da-editor [data-df-picker]').setInputFiles([img,pdf]);
  await click('[data-da-unpick="1"]');
  await click('#save-life');
  await wait('.da-inspector:has-text("长期证件测试") [data-df=reveal]');
  const created=(await store.load()).documents.find(r=>r.title==='长期证件测试');
  assert.equal(created.longTerm,true);
  assert.equal((await stored()).filter(r=>r.documentID===created.id).length,1);

  await page.goto(base+'/#notifications');
  await click('[data-attention-tab=messages]');
  await click('[data-prompt-source=pass]');
  await wait('.da-inspector[data-document-id=pass]');
  await page.goto(base+'/#calendar');
  await click('[data-open-command]:visible');
  await page.locator('#command-palette input').first().fill('归档测试材料');
  await click('#command-results .command-row:has-text("归档测试材料")');
  await wait('.da-inspector[data-document-id=old]');
  assert.equal(await page.locator('#life-dialog[open]').count(),0);
  await tab('all');await action('grid');await pick('award');
  await wait(dialog+' .da-inspector');await action('open');await wait('.da-canvas img');
  await page.keyboard.press('Escape');await wait(dialog+' .da-inspector');
  await page.keyboard.press('Escape');await action('list');
  await page.setViewportSize({width:390,height:844});
  await page.locator('#documents-content .da-inspector').waitFor({state:'detached'});
  await pick('award');await wait(dialog+' .da-inspector');
  await action('edit');await wait('#life-dialog[open] #life-title');
  await click('#life-dialog [data-close-life]');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]);
  console.log('✓ 新增长期证件、多文件暂存、全局搜索定位归档、卡片与手机详情');
}finally{
  await browser?.close();
  local.close();
  await rm(dir,{recursive:true,force:true});
}

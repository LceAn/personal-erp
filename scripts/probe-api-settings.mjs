// Run with PROBE_ONLY=api-settings npm run probe. The runner supplies an isolated account.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {homedir} from 'node:os';
const {chromium}=createRequire(import.meta.url)('./lib/probe-chromium.cjs');
if(!process.env.PROBE_COOKIE||!process.env.PROBE_BASE)throw Error('请通过隔离账本运行');
const executablePath=process.env.PROBE_CHROME || join(homedir(),'Library/Caches/ms-playwright/chromium-1228/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
const browser=await chromium.launch({executablePath});
try{
 const page=await browser.newPage({viewport:{width:1440,height:960}});
 const problem=[];page.on('pageerror',e=>problem.push(e.message));
 await page.goto(process.env.PROBE_BASE+'/#settings?tab=integrations&section=api');
 const root=page.locator('.api-console'),form=root.locator('#api-grant-form'),notice=root.locator('#mcp-status-line');
 const shot=async name=>{if(process.env.PROBE_SCREENSHOTS)await page.screenshot({path:join(process.env.PROBE_SCREENSHOTS,'api-settings-'+name+'.png')});};
 await form.locator('[value="api-manage"]').check();
 await form.getByLabel('应用名称').fill('桌面助手');
 await shot('grants');
 await form.getByRole('button',{name:'创建令牌'}).click();
 await root.locator('#mcp-secret-box').waitFor();
 await root.getByRole('button',{name:'测试连接'}).click();
 await notice.filter({hasText:'MCP 已发现'}).waitFor();
 await root.getByRole('button',{name:'隐藏',exact:true}).click();
 await root.locator('[data-api-tab=connect]').click();
 assert.ok((await root.locator('#api-config-example').textContent()).includes('Bearer YOUR_TOKEN'));
 assert.equal(await root.locator('#mcp-secret').inputValue(),'');
 await root.locator('[data-api-tab=catalog]').click();
 await root.locator('#api-catalogue input').fill('书架');
 await root.locator('.api-resource summary').first().click();
 assert.ok((await root.locator('#api-catalogue').innerText()).includes('/api/v1/records/books/{id}/restore'));
 await root.locator('#api-catalogue input').fill('');
 await root.locator('[data-api-method]').selectOption('DELETE');
 assert.ok(await root.locator('.api-resource').count()>0);
 await page.setViewportSize({width:360,height:800});
 await shot('catalog-mobile');
 for(const section of ['grants','connect','catalog']){
   await root.locator('[data-api-tab='+section+']').click();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),section+' horizontal overflow');
 }
 await root.locator('[data-api-tab=grants]').click();
 await root.locator('[data-api-revoke]').click();
 await page.locator('dialog[open]').getByRole('button',{name:'撤销',exact:true}).click();
 await root.locator('.api-list-empty').waitFor();
 assert.deepEqual(problem,[]);
 console.log('通过授权创建、HTTP 与 MCP 连通性、密钥清理、目录筛选、移动端与撤销检查');
}finally{await browser.close();}

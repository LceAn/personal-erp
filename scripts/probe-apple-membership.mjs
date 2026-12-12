import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {homedir} from 'node:os';
const {chromium}=createRequire(import.meta.url)('./lib/probe-chromium.cjs');
const base=process.env.PROBE_BASE,cookie=process.env.PROBE_COOKIE;
if(!base||!cookie)throw Error('请在隔离探针服务中运行');
const name='合成会员示例',id='probe-tier-pass';
const res=await fetch(base+'/api/record',{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({id,recordType:'membership',name,memberAccount:'example',acquisitionPrice:980,level:'V6',billingCycle:'unknown',renewUnknown:true,entitlements:[{name:'SVIP',end:'2027-10-30',time:'22:33'},{name:'VIP',end:'2028-06-20'}]})});assert.ok(res.ok,await res.text());
const samples=[
 {recordType:'membership',name:'声屿音乐',category:'影音',plan:'黑胶会员',entitlements:[{name:'黑胶会员',end:'2026-12-27',time:'21:00'}],billingCycle:'yearly',price:168,autoRenew:true,nextBillingDate:'2026-12-25'},
 {recordType:'membership',name:'云端空间',category:'网盘',billingCycle:'unknown',renewUnknown:true,entitlements:[{name:'云存储',end:'2027-05-10'}],benefits:['5 TB 空间']},
 {recordType:'membership',name:'山海书房',category:'阅读',billingCycle:'unknown',renewUnknown:true,entitlements:[{name:'年度会员',end:'2027-07-12'}]},
 {recordType:'digitalAsset',title:'示例剪辑软件',kind:'software',billing:'perpetual',price:128,status:'active'}
];
for(const input of samples){
 const result=await fetch(base+'/api/record',{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify(input)});
 assert.ok(result.ok,await result.text());
}
const browser=await chromium.launch({executablePath:process.env.PROBE_CHROME||join(homedir(),'Library/Caches/ms-playwright/chromium-1228/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing')});
try{
 const page=await browser.newPage({viewport:{width:1360,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const snap=async name=>{if(process.env.PROBE_SCREENSHOTS)await page.screenshot({path:join(process.env.PROBE_SCREENSHOTS,'digital-'+name+'.png'),animations:'disabled'});};
 await page.goto(base+'/#digital?tab=all');
 await page.locator('.dc-card-head').first().waitFor();
 assert.equal(await page.locator('.dc-pass').count(),3);
 await snap('overview');
 await page.locator('.dc-tabs').getByText('订阅会员').click();
 const search=page.getByRole('searchbox',{name:'搜索会员、账号或等级'});
 await search.fill('EXAMPLE');assert.equal(await page.locator('.dc-pass:visible').count(),1);
 await search.fill('不存在的搜索词');await page.getByText('没有匹配的档案').waitFor();
 await search.fill('');assert.ok(await page.locator('.dc-pass:visible').count()>=4);
 await snap('members');
 const row=page.locator('.dc-pass').filter({hasText:name});await row.waitFor();
 assert.match(await row.innerText(),/2027-10-30 22:33/);assert.match(await row.innerText(),/2028-06-20/);assert.match(await row.innerText(),/980.00/);assert.match(await row.innerText(),/续费方式待确认/);
 await row.getByRole('button',{name:'订阅设置'}).click();
 assert.equal(await page.locator('#member-terms [data-member-term]').count(),2);
 await page.locator('#member-terms [aria-label="到期时间（选填）"]').first().fill('20:45');
 const dialog=page.locator('#record-dialog');
 await dialog.locator('#submit-record').click();
 await row.getByText('2027-10-30 20:45').waitFor();
 await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await page.locator('.dc-tabs').scrollIntoViewIfNeeded();
 await snap('mobile');
 await page.locator('.dc-tabs').getByText('授权与余额').click();
 await page.getByRole('searchbox').fill('示例剪辑软件');
 assert.equal(await page.locator('.dc-right:visible').count(),1);
 assert.match(await page.locator('.dc-right:visible').innerText(),/128.00/);
 await page.evaluate(()=>document.documentElement.dataset.theme='dark');await snap('rights-dark');
 await page.locator('.dc-tabs').getByText('账单实付').click();
 await page.locator('.dc-tabs a[aria-current="page"]').filter({hasText:'账单实付'}).waitFor();
 assert.equal(await page.locator('.dc-feature').count(),0);
 await page.goto(base+'/#settings?tab=integrations&section=apple');
 const inbox=page.locator('#apple-inbox');await inbox.waitFor();
 await inbox.locator('[name=title]').fill('合成收件测试');await inbox.getByRole('button',{name:'发送',exact:true}).click();
 await inbox.locator('[data-apple-jobs] li').filter({hasText:'合成收件测试'}).waitFor({state:'attached'});
 assert.match(await inbox.locator('[data-apple-jobs]').textContent(),/待 Mac 接收/);assert.deepEqual(errors,[]);
 console.log('会员多权益、编辑与保存、手机布局、苹果收件箱入队通过');
}finally{await browser.close();}

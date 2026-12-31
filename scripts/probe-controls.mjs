// Only open forms in the isolated account created by scripts/run-probes.mjs.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('./lib/probe-chromium.cjs');
const base=process.env.PREVIEW_BASE;
assert.ok(base&&process.env.PROBE_COOKIE,'请通过 PROBE_ONLY=controls npm run probe 运行');
const forms={
  'log-dialog':['calendar','dashboard','logs','income','cards-billing'],
  'record-dialog':['assets','payment-debit','payment-virtual','hobbies','assets?tab=benefits','assets?tab=commitments','assets?tab=security'],
  'life-dialog':['insurance','investments','movies','books','travel','visions','documents','health','medications','vehicles','phones','pets','donations','network','phones?tab=plans'],
  'payslip-dialog':['income-monthly'],'payment-choice':['payments'],'meal-dialog':['payment-meal'],
  'card-dialog':['cards','cards-manage'],'game-dialog':['games'],'possession-add-dialog':['assets?tab=possessions']
};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
try {
  const page=await browser.newPage({serviceWorkers:'block',reducedMotion:'reduce',colorScheme:'dark'});
  page.setDefaultTimeout(4000);
  const errors=[];
  page.on('pageerror',e=>errors.push([page.url(),e.name]));
  await page.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
  for(const [width,height] of [[1366,865],[375,812],[320,670]]){
    await page.setViewportSize({width,height});
    await page.goto(base+'/#calendar',{waitUntil:'networkidle'});
    for(const [id,routes] of Object.entries(forms))for(const route of routes){
      await page.goto(base+'/#'+route);
      await page.waitForTimeout(140);
      try {
        await page.locator('[data-view-primary]:visible').first().click();
        const panel=page.locator('#'+id+'[open]');
        await panel.waitFor();
        const issues=await panel.evaluate(dialog=>{
          const issues=[];
          const r=dialog.getBoundingClientRect();
          if(r.x< -1||r.right>innerWidth+1||r.y< -1||r.bottom>innerHeight+1||dialog.scrollWidth>dialog.clientWidth+2)issues.push('弹窗溢出');
          for(const el of dialog.querySelectorAll('.dialog-actions,.close-button,.dialog-actions button')){
            if(!el.offsetWidth)continue;
            const css=getComputedStyle(el);
            if(css.position==='sticky'&&css.backgroundColor==='rgba(0, 0, 0, 0)')issues.push('操作栏透明');
            if(el.matches('button')&&el.offsetHeight<32)issues.push('操作按钮过小');
          }
          const amount=dialog.querySelector('#log-amount');
          if(amount?.offsetWidth&&parseFloat(getComputedStyle(amount).fontSize)<22)issues.push('记账金额字号过小');
          return issues;
        });
        if(issues.length)errors.push([width,route,issues]);
      }catch(e){errors.push([width,route,e.message.slice(0,100)]);}
      finally{
        await page.keyboard.press('Escape');
        await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
      }
    }
  }
  console.log('深色弹窗检查',Object.values(forms).flat().length,'个入口 × 3 种视口');
  assert.deepEqual(errors,[]);
}finally{await browser.close();}

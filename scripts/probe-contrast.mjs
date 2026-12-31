// Use the disposable authenticated workspace from scripts/run-probes.mjs.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('./lib/probe-chromium.cjs');
const base=process.env.PROBE_BASE;
assert.ok(base && process.env.PROBE_COOKIE,'请使用 PROBE_ONLY=contrast npm run probe');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});

// Check actual text styles against the component behind them. The active
// navigation highlight is a moving sibling, not an ancestor of its label.
async function check(page,selector,backdrop,minimum=4.5,pseudo=null){
  const result=await page.locator(selector).evaluateAll((nodes,{backdrop,pseudo})=>{
    const canvas=document.createElement('canvas').getContext('2d');
    const rgb=css=>{
      canvas.clearRect(0,0,1,1);
      canvas.fillStyle=css;
      canvas.fillRect(0,0,1,1);
      return Array.from(canvas.getImageData(0,0,1,1).data);
    };
    function luminance(c){
      const [r,g,b]=c.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
      return .2126*r+.7152*g+.0722*b+.05;
    }
    return nodes.filter(n=>n.offsetWidth&&n.offsetHeight&&getComputedStyle(n).visibility==='visible').map(n=>{
      const css=getComputedStyle(n,pseudo);
      const bg=rgb(getComputedStyle(backdrop?document.querySelector(backdrop):n).backgroundColor);
      const ink=rgb(css.webkitTextFillColor||css.color);
      let opacity=ink[3]/255*(pseudo?Number(css.opacity):1);
      for(let a=n;a;a=a.parentElement)opacity*=Number(getComputedStyle(a).opacity);
      const fg=ink.map((v,i)=>v*opacity+bg[i]*(1-opacity));
      const ratio=luminance(fg)/luminance(bg);
      return {ratio:bg[3]===255?Math.max(ratio,1/ratio):0,fg,bg};
    });
  },{backdrop,pseudo});
  assert.ok(result.length,selector+' 无可见样本');
  for(const item of result)assert.ok(item.ratio>=minimum,selector+' '+JSON.stringify(item));
}

try {
  const page=await browser.newPage({colorScheme:'light',viewport:{width:1400,height:900},serviceWorkers:'block'});
  page.setDefaultTimeout(6000);
  await page.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/#digital?tab=phones',{waitUntil:'networkidle'});
  for(const scheme of ['dark','light']){
    await page.click('#sidebar-account-toggle');
    await page.click('[data-theme-choice='+scheme+']');
    await page.waitForFunction(t=>document.documentElement.dataset.theme===t&&!document.documentElement.hasAttribute('data-changing-palette'),scheme);
    await page.waitForTimeout(380);
    await check(page,'#theme-toggle button[aria-pressed=true]',null,7);
    await check(page,'#account-menu-theme','#account-shell-menu');
    await page.keyboard.press('Escape');
    await check(page,'.sidebar .nav-item > span:first-of-type','.sidebar',7);
    await check(page,'.sidebar .nav-sub-item.active > span:first-of-type','.nav-slip',7);
    await check(page,'#page-title','.main-content',7);
    await check(page,'.topbar-log',null);
    await page.click('#sidebar-collapse');
    await page.click('.nav-item[data-nav-toggle=inventory]');
    await page.locator('#rail-flyout .nav-sub-item.active').waitFor();
    await page.waitForTimeout(420);
    await check(page,'#rail-flyout .nav-sub-item.active',null,7);
    await check(page,'#rail-flyout .nav-sub-item:not(.active)','#rail-flyout',7);
    await page.keyboard.press('Escape');
    await page.click('#sidebar-collapse');
    await page.click('.topbar-log');
    await page.waitForSelector('#life-dialog[open] #life-number');
    await page.waitForTimeout(500);
    await check(page,'#life-number',null,4.5,'::placeholder');
    await check(page,'#save-life',null);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  }
  await page.goto(base+'/#settings?tab=appearance&section=theme');
  const contrast=page.locator('#preference-contrast');
  await contrast.selectOption('more');
  await page.reload();
  await contrast.waitFor();
  assert.equal(await contrast.inputValue(),'more');
  await page.emulateMedia({colorScheme:'dark',contrast:'no-preference'});
  const root=page.locator('html');
  assert.equal(await root.getAttribute('data-theme'),'light');
  assert.equal(await root.getAttribute('data-contrast'),'more');
  await page.locator('#preference-theme input[value=system]').check();
  await contrast.selectOption('system');
  await page.waitForSelector('html[data-theme=dark][data-contrast=standard]');
  await page.emulateMedia({contrast:'more'});
  await page.waitForSelector('html[data-contrast=more]');
  for(const button of await page.locator('#preference-accent button').all()){
    await button.click();
    await page.waitForTimeout(220);
    await check(page,'.appearance-footnote','.main-content',7);
    await check(page,'.sidebar .nav-item > span:first-of-type','.sidebar',7);
  }
  await page.setViewportSize({width:390,height:844});
  await check(page,'.mobile-nav > button:not(.mobile-add)','.mobile-nav',7);
  assert.deepEqual(errors,[]);
  console.log('昼夜切换、侧栏及浮层、编辑表单、对比度偏好、六款强调色和手机导航通过');
}finally{await browser.close();}

// Run inside the authenticated, disposable ledger provided by scripts/run-probes.mjs.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {WORKSPACE_VIEWS,ASSET_TABS,SETTINGS_SUBSECTIONS,ACTIVITY_TABS,ABOUT_SECTIONS} from '../Web/workspace.js';
const {chromium}=createRequire(import.meta.url)('./lib/probe-chromium.cjs');
const base=process.env.PREVIEW_BASE;
assert.ok(base&&process.env.PROBE_COOKIE,'请通过 PROBE_ONLY=view-matrix npm run probe 运行');
const routes=[...Object.keys(WORKSPACE_VIEWS),...ASSET_TABS.slice(1).map(s=>'assets?tab='+s),
  'phones?tab=plans','digital?tab=phones','digital?tab=phones&section=plans','digital?tab=subscriptions','digital?tab=rights','digital?tab=purchases',
  ...Object.entries(SETTINGS_SUBSECTIONS).flatMap(([k,vs])=>vs.map(v=>'settings?tab='+k+'&section='+v)),
  ...ACTIVITY_TABS.map(s=>'activity?tab='+s),...ABOUT_SECTIONS.map(s=>'about?tab='+s)];
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
try{
 const page=await browser.newPage({serviceWorkers:'block'});
 const failures=[];
 await page.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
 page.on('pageerror',err=>failures.push([page.url(),err.name]));
 const screens=[[1366,885],[375,812]];
 for(const colorScheme of ['dark','light'])for(const [width,height] of screens){
   await page.emulateMedia({colorScheme,reducedMotion:'reduce'});
   await page.setViewportSize({width,height});
   for(const route of routes){
     await page.goto(base+'/#'+route);
     await page.waitForSelector('section.view.active',{timeout:5000});
     // Let hashchange, the deferred render and the opening transition settle.
     await page.waitForTimeout(135);
     const issues=await page.evaluate(expected=>{
       const active=document.querySelector('section.view.active');
       const problems=[];
       if(document.documentElement.dataset.theme!==expected)problems.push('未跟随系统外观');
       if(!active||active.innerText.trim().length<6)problems.push('空白页');
       if(document.documentElement.scrollWidth>innerWidth+1)problems.push('整页横向溢出');
       if(/undefined|NaN|\[object Object\]|Invalid Date|Infinity/.test(active?.innerText))problems.push('数据占位符异常');
       return problems;
     },colorScheme);
     if(issues.length)failures.push([colorScheme,width,route,issues]);
   }
 }
 console.log(`检查 ${routes.length} 个入口 × ${screens.length} 种视口 × 深浅外观`);
 assert.deepEqual(failures,[]);
}finally{await browser.close();}

import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {initLanguage,setLanguage} from '../Web/i18n.js';
import {LANGUAGE_KEY,safeLanguage,savedLanguage,saveLanguage,preferredLanguage} from '../Web/locale.js';
import {toEnglish} from '../Web/ui-copy.js';
import {catalogCSV} from '../Web/document-catalog.js';
import {navigationDestinations,navigationMatches} from '../Web/navigation.js';
import {formatCompact,formatDate,formatMoney,setCompactMoneyEnabled,parseStatementCSV,importStatementRows,seededState} from '../Web/model.js';
import {manualDirectoryHTML,manualNavigationHTML,manualPage,manualPages,releaseListHTML,roadmapHTML} from '../Web/about.js';
import {parseFormEntry} from '../Web/entry-language.js';
import {matchCommands} from '../Web/finance-assistant.js';
import {parseEntrySentence} from '../Web/quick-entry.js';
import {tableTemplate,tableCategory} from '../Web/statement-template.js';
import {readStatementFile,importTemplate} from '../Web/statement-files.js';
import {EXPENSE_CATEGORIES,INCOME_CATEGORIES} from '../Web/record-options.js';

const now=new Date('2026-12-31T12:00:00+08:00');
test('language falls back safely when no page or persistent storage exists',()=>{
  assert.equal(savedLanguage(),'zh-CN');
  assert.equal(saveLanguage('en'),false);
  for(const value of [null,undefined,'__proto__','toString','en-unknown',''])assert.equal(safeLanguage(value),'zh-CN');
  assert.equal(safeLanguage('en'),'en');
  assert.equal(preferredLanguage(['en-GB','zh-Hans']),'en');
  assert.equal(preferredLanguage(['zh-Hant','en-US']),'zh-CN');
  assert.equal(preferredLanguage(['fr','EN_us']),'en');
  assert.equal(preferredLanguage(['ko','de']),'zh-CN');
});
test('navigation accepts both display languages, including mixed queries, without exposing admin routes',()=>{
  const destinations=navigationDestinations();
  const docs=destinations.find(item=>item.view==='documents');
  assert.equal(navigationMatches(docs,'  Ｃｅｒｔｉｆｉｃａｔｅ  证件 '),true);
  assert.equal(navigationMatches(docs,'passport'),true);
  assert.equal(navigationMatches(docs,'Payroll'),false);
  assert.deepEqual(matchCommands('/TRIP'),matchCommands('/旅行'));
  assert.equal(destinations.some(item=>item.view==='admin'),false);
});
test('English copy handles dates and live document totals without changing unknown tokens',()=>{
  for(const [zh,en] of [['  证件档案 ','  Documents '],['1 份档案','1 record'],['5 份档案 · 3 个原件','5 records · 3 originals'],['2026 年 12 月','Dec 2026'],['2026年12月31日 周四','Thu, Dec 31, 2026'],['X-私人备注-A','X-私人备注-A'],['0 个原件','0 originals']]){
    assert.equal(toEnglish(zh),en,zh);
  }
});
test('ordinary English phrases produce structured drafts with original account names and category ids',()=>{
  for(const [text,kind,title,amount,category] of [
    ['Groceries 56 yesterday','expense','Groceries',56,'生鲜买菜'],
    ['Income 5000 salary','income','salary',5000,'工资'],
    ['Lunch 38.50','expense','Lunch',38.5,'餐饮'],
    ['Spent 9 on coffee','expense','coffee',9,'餐饮'],
    ['Received 890 freelance','income','freelance',890,'兼职']
  ]){
    const d=parseFormEntry(text,{now}).draft;
    assert.deepEqual([d.kind,d.title,d.amount,d.category],[kind,title,amount,category]);
    assert.equal(d.date,text.includes('yesterday')?'2026-12-30':'2026-12-31');
  }
  const named=parseFormEntry('Birthday 50 #Dining @"My Cash"',{now}).draft;
  assert.deepEqual([named.category,named.categorySource,named.accountName],['餐饮','explicit','My Cash']);
  assert.equal(parseFormEntry('Coffee 36 @微信余额',{now}).draft.accountName,'微信余额');
  for(const text of ['Lunch 11 tomorrow','Budget 11 coffee','Yesterday lunch 11 today','Transfer 150','Refund 20 dinner','Dinner $20','Coffee 23\nTea 45']){
    assert.equal(parseFormEntry(text,{now}).ok,false,text);
  }
  for(const text of ['拼多多买了M6*10的沉头螺丝，花了11块钱。','淘宝买了USB线花了30元','今天 9 元 奶茶 @Daily']){
    assert.deepEqual(parseFormEntry(text,{now}),parseEntrySentence(text,{now}));
  }
});
test('switching languages applies to newly opened views, is reversible and keeps user data and submitted values intact',async context=>{
  const dom=new JSDOM(`<!doctype html><html lang="zh-CN"><title>证件档案</title><body>
    <select data-language-control translate="no"><option value="zh-CN">简体中文</option><option value="en">English</option></select>
    <div id="first-setup" hidden></div>
    <button title="证件档案" aria-label="设置">设置</button>
    <form><input placeholder="设置" value="设置"><select name="tag"><option>餐饮</option><option value="other">设置</option></select></form>
    <aside translate="no">证件档案</aside><textarea placeholder="设置">设置</textarea><code>设置</code>
    <span id="account-menu-name">设置</span><strong class="da-result">设置</strong><main></main></body></html>`,
    {url:'https://localhost/'});
  const keys=['window','document','localStorage','MutationObserver','CustomEvent'];
  const original=keys.map(name=>Object.getOwnPropertyDescriptor(globalThis,name));
  for(const name of keys)Object.defineProperty(globalThis,name,{value:dom.window[name],configurable:true});
  context.after(()=>{
    setLanguage('zh-CN');
    setCompactMoneyEnabled(true);
    dom.window.close();
    keys.forEach((name,i)=>original[i]?Object.defineProperty(globalThis,name,original[i]):delete globalThis[name]);
  });
  const el=selector=>document.querySelector(selector);
  const number=formatMoney(123456.78);
  assert.match(formatCompact(123456),/万/);
  localStorage.setItem(LANGUAGE_KEY,'en');
  initLanguage();
  assert.equal(document.title,'Documents');
  for(const page of manualPages){
    assert.ok(page.en?.title&&page.en?.html,page.id);
    assert.equal(manualPage(page.id).html,page.en.html);
    assert.doesNotMatch(manualNavigationHTML(manualPage(page.id)),/\p{Script=Han}/u);
  }
  assert.match(manualDirectoryHTML('features-documents','Documents 证件档案'),/aria-current="page">Documents/);
  const result=releaseListHTML('welcome guide');
  assert.ok(result.count>0);
  assert.match(result.html,/<details [^>]+ open>/);
  assert.match(releaseListHTML('no-such-version').html,/No matching releases/);
  assert.doesNotMatch(roadmapHTML(),/\p{Script=Han}/u);
  for(const client of ['Desktop app','Mobile app','WeChat mini program'])assert.ok(roadmapHTML().includes(client));
  assert.doesNotMatch(releaseListHTML('',true).html,/\p{Script=Han}/u);
  assert.equal(document.documentElement.lang,'en');
  assert.equal(el('button').title,'Documents');
  assert.equal(el('button').getAttribute('aria-label'),'Settings');
  assert.equal(el('input').placeholder,'Settings');
  assert.equal(el('input').value,'设置');
  assert.equal(el('textarea').placeholder,'Settings');
  assert.equal(el('textarea').defaultValue,'设置');
  assert.equal(el('form option').textContent,'Dining');
  assert.equal(el('form select').value,'餐饮');
  assert.equal(el('aside').textContent,'证件档案');
  for(const node of document.querySelectorAll('textarea,code,#account-menu-name,.da-result'))assert.equal(node.textContent,'设置');
  assert.equal(formatMoney(123456.78),number);
  assert.equal(formatCompact(-12500),'-¥12.5K');
  assert.equal(formatCompact(999999),'¥1M');
  assert.equal(formatCompact(1700000),'¥1.7M');
  assert.match(formatDate(now),/Dec/);
  setCompactMoneyEnabled(false);
  assert.equal(formatCompact(123456.78),number);
  const csv=catalogCSV([{title:'设置',docType:'passport',issuer:'日历'}],()=>1);
  assert.match(csv,/"Name","Type","Year"/);
  assert.match(csv,/"设置","Passport"/);
  assert.match(csv,/"日历"/);
  assert.match(csv,/"1 original"/);
  el('main').innerHTML='<div>证件档案</div>';
  el('button').textContent='证件档案';
  el('button').title='设置';
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(el('main').textContent,'Documents');
  assert.equal(el('button').title,'Settings');
  assert.equal(el('button').textContent,'Documents');
  const language=el('[data-language-control]');
  language.value='zh-CN';
  language.dispatchEvent(new window.Event('change',{bubbles:true}));
  assert.equal(document.title,'证件档案');
  assert.equal(manualPage('features-documents').title,'证件档案');
  for(const client of ['桌面客户端','手机 App','微信小程序'])assert.ok(roadmapHTML().includes(client));
  assert.equal(el('main').textContent,'证件档案');
  assert.equal(el('button').title,'设置');
  assert.equal(el('button').textContent,'证件档案');
  assert.equal(el('form select').value,'餐饮');
  assert.equal(el('form option').textContent,'餐饮');
  assert.equal(savedLanguage(),'zh-CN');
});

test('English template uses stable category ids and preserves user-supplied names and ledger dates',async()=>{
  assert.equal(tableTemplate(),importTemplate);
  for(const [direction,categories] of [['收入',INCOME_CATEGORIES],['支出',EXPENSE_CATEGORIES]]){
    for(const name of categories.filter(c=>c!=='退款')){
      const label=toEnglish(name);
      assert.doesNotMatch(label,/\p{Script=Han}/u,name);
      assert.equal(tableCategory(label,direction),name);
    }
  }
  const csv=tableTemplate('en')+
    '2026-02-10 00:30,Expense,12.34,设置,Card,Dining,Note,A1\n'+
    '2026-02-11,INCOME,5000,ACME,Card,Salary,Food,I1\n'+
    '2026-02-11,Expense,25,Lunch,Cash,My club,,Z1\n'+
    '2026-02-12,Income,9,Shop,Card,Refund,,P1\n'+
    '2026-02-12,Expense,5,Name,Card,Transfer,,P2\n'+
    '2026-02-13,Unknown,5,Shop,Card,Dining,,X1';
  const file=new Blob(['\uFEFF',csv]);file.name='example.csv';
  const parsed=await readStatementFile(file);
  assert.equal(parsed.kind,'table');
  assert.equal(parsed.needsReview,2);
  assert.equal(parsed.errors.length,1);
  assert.deepEqual(parsed.rows.map(r=>[r.importKey,r.direction,r.category]),[
    ['table:A1','支出','餐饮'],['table:I1','收入','工资'],['table:Z1','支出','My club']
  ]);
  assert.equal(parsed.rows[0].counterparty,'设置');
  assert.equal(parsed.rows[0].occurredAt,'2026-02-09T16:30:00.000Z');
  const zh=parseStatementCSV(importTemplate+'2026-02-10 00:30,支出,12.34,设置,Card,餐饮,Note,A1');
  const result=importStatementRows({...seededState(),logs:[]},[...parsed.rows,...zh.rows],'cmb_debit');
  assert.equal(result.state.logs.length,3);
  assert.equal(result.state.logs.find(l=>l.importKey==='table:A1').category,'餐饮');
});
test('ambiguous or differently denominated tables do not silently become CNY transactions',()=>{
  for(const header of ['Date,Direction,Amount,Transaction ID','Date,Direction,Amount (USD),Transaction ID','Date,Direction,Amount (CNY)','Date,Amount (CNY),Transaction ID','Date,Direction,Amount (CNY),Transaction ID,流水编号']){
    assert.throws(()=>parseStatementCSV(header+'\n2026-01-01,Expense,9,B1'),undefined,header);
  }
});

test('statement review explains grouped conflicts and cross-source matches in English',()=>{
  assert.equal(toEnglish('本批同单号金额或方向冲突'),'This batch contains different amounts or directions for one ID');
  assert.equal(toEnglish('本批跨平台同日同额同商户，请核对'),'Same merchant, date and amount across sources. Review both files.');
  assert.equal(toEnglish('下载筛选内待核对 36 笔'),'Download 36 rows for review');
});

test('English captions preserve amounts, distinguish transfers and leave personal titles alone',()=>{
  for(const [input,output] of [
    ['60 条','60 entries'],['90 天','90 days'],['1 笔往来','1 transfer'],['4 站','4 stops'],['第 1 天','Day 1'],
    ['5 笔消费 · 预算 ¥2,400.00','5 purchases · Budget ¥2,400.00'],
    ['记账 296 天 · 381 笔流水','Logged on 296 days · 381 entries'],
    ['较上月 −¥3,330.00','−¥3,330.00 vs last month'],
    ['收入 ¥10.00，花掉 ¥6.50，留下 ¥3.50。点一条支流看细节。','¥10.00 in, ¥6.50 spent, ¥3.50 left. Select a branch for details.'],
    ['净支出 ¥6,781.00','Net spending ¥6,781.00'],
    ['第 2 天的午餐','第 2 天的午餐']
  ])assert.equal(toEnglish(input),output,input);
  assert.doesNotMatch(toEnglish('全年每个月都有结余，2 月净支出最高。'),/\p{Script=Han}/u);
});

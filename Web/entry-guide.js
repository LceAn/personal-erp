import {uiIcon} from './icons.js?v=20270101.12';
import {english,language,localText as say,savedLanguage} from './locale.js?v=20270101.12';
import {setLanguage} from './i18n.js?v=20270101.12';
import {welcomeArt} from './welcome-art.js?v=20270101.12';
import {starterArt} from './record-art.js?v=20270101.12';

const homes=['calendar','dashboard','assistant'];
const labels=()=>({
  calendar:say('全景日历','Calendar'),dashboard:say('财务总览','Overview'),assistant:say('工作台助手','Assistant'),
  light:say('浅色','Light'),dark:say('深色','Dark'),system:say('跟随系统','System'),
  account:say('添加账户','Add an account'),import:say('导入账单','Import statements'),log:say('记一笔','Add an entry')
});
const compactSample=()=>say('¥1.29 万','¥12.86K');
const sampleLine=(symbol,title,sub,amount)=>`<div class="eg-line"><i>${uiIcon(symbol)}</i><div><strong>${title}</strong><small>${sub}</small></div><b>${amount}</b></div>`;
function calendarSample(){
  const days=say(['一','二','三','四','五','六','日'],['M','T','W','T','F','S','S']);
  return `<div class="eg-days">${days.map((day,i)=>`<span class="${i===2?'is-today':''}">${day}<b>${i+8}</b></span>`).join('')}</div>
    ${sampleLine('meal',say('午餐','Lunch'),say('今天 · 日常消费','Today · Dining'),'−¥26.00')}
    ${sampleLine('repeat',say('云存储续费','Cloud storage'),say('明天 · 自动续费','Tomorrow · Renewal'),'¥6.00')}`;
}
function overviewSample(money){
  return `<div class="eg-balance"><small>${say('本月结余','This month’s balance')}</small><b>${money}</b>
    <svg viewBox="0 0 320 82" aria-hidden="true"><path d="M1 75C36 75 42 31 77 48S144 3 178 30 250 19 265 26Q282 32 315 6" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><circle cx="315" cy="6" r="5" fill="currentColor"/></svg></div>
    <div class="eg-pair"><span>${say('收入','Income')}<b>¥16,100</b></span><span>${say('支出','Expenses')}<b>¥3,240</b></span></div>`;
}
function assistantSample(){
  return `<div class="eg-chat"><p>${say('这周出行花了多少？','How much did I spend on travel this week?')}</p>
    <div>${uiIcon('sparkles')}<p>${say('这周出行共花了','Travel this week')} <strong>¥82.00</strong></p></div>
    ${sampleLine('rail',say('地铁','Metro'),say('4 笔','4 trips'),'¥22.00')}${sampleLine('car',say('打车','Taxi'),say('2 笔','2 rides'),'¥60.00')}</div>`;
}
function preview(view,money){
  const title=labels()[view];
  return `<div class="eg-board" translate="no">
    <div class="eg-window"><div class="eg-header">${uiIcon(({calendar:'calendar',dashboard:'wallet',assistant:'sparkles'})[view])}<strong>${title}</strong>
      <small>${say('示例','Demo')}</small></div>
      ${view==='assistant'?assistantSample():view==='dashboard'?overviewSample(money):calendarSample()}
    </div></div>`;
}
export function createEntryGuide({onFinish,applyTheme,refreshLanguage}){
  const setup=document.getElementById('first-setup'),welcome=document.getElementById('welcome-screen');
  const showcase=document.getElementById('entry-showcase'),tour=document.getElementById('entry-tour-content');
  const field=(name)=>setup.querySelector(`[name="first-${name}"]:checked`)?.value;
  let step=0,first=false,feature='',readOnly=false,hasAccounts=false,initialLanguage='',showing=false;
  function drawWelcome(){
    const visit=!!feature;
    showcase.innerHTML=visit?preview(feature,compactSample()):welcomeArt();
    showcase.setAttribute('aria-hidden',String(!visit));
    showcase.classList.toggle('is-tour',visit);
    const button=welcome.querySelector('[data-entry-tour]');
    button.innerHTML=(visit?say('返回封面','Back to cover'):say('看看怎么用','Take a tour'))+uiIcon(visit?'repeat':'chevron');
    button.setAttribute('aria-expanded',String(visit));
    for(const el of welcome.querySelectorAll('[data-entry-feature]'))el.setAttribute('aria-pressed',String(el.dataset.entryFeature===feature));
    welcome.toggleAttribute("data-touring",visit);
    tour.hidden=!visit;
    if(visit)tour.textContent=({
      calendar:say('选中一天，查阅收支或添加记录。还款日和续费日会出现在日历中。','Select a day to review transactions or add an entry. See payments and renewals on the same calendar.'),
      dashboard:say('添加账户或导入账单后，可以在财务总览核对收支与净资产。','Add an account or import a statement to see cash flow and net worth.'),
      assistant:say('连接助手后，可以用日常语言查账。要写入的记录可在账本里核对。','Connect an assistant to ask about spending. Review new entries in your ledger.')
    })[feature];
  }
  welcome.addEventListener('click',event=>{
    const target=event.target.closest('[data-entry-feature],[data-entry-tour]');
    if(!target)return;
    feature=target.dataset.entryFeature||(feature?'':'calendar');
    drawWelcome();
    if(feature&&target.hasAttribute('data-entry-tour'))welcome.querySelector('[data-entry-feature=calendar]').focus({preventScroll:true});
    if(feature&&window.innerWidth<780)welcome.scrollTop=0;
    else if(!feature)welcome.scrollTop=0;
  });
  document.querySelector('.entry-auth-art').innerHTML=starterArt('accounts');
  tour.setAttribute('role','status');
  drawWelcome();

  function previewTheme(){
    const theme=field('theme');
    const dark=theme==='dark'||(theme==='system'&&window.matchMedia('(prefers-color-scheme:dark)').matches);
    document.documentElement.dataset.theme=dark?'dark':'light';
    document.documentElement.style.colorScheme=dark?'dark':'light';
  }
  function drawStep(focus=false){
    const title=setup.querySelector('#first-setup-title');
    setup.dataset.step=String(step);
    title.textContent=[
      first?say('欢迎使用家底册','Welcome to Jiadice'):say('设置你的工作台','Make it yours'),
      say('打开时，先看什么？','Where do you want to start?'),
      say('准备好了','You’re all set')
    ][step];
    setup.querySelector('#first-setup-intro-text').textContent=[
      say('选好语言、外观和金额格式，在这台设备上使用。','Choose how this device displays your workspace.'),
      say('选择默认首页，之后也可以在设置中更改。','Choose your home view. You can change it in Settings.'),
      readOnly?say('你可以浏览共享账本。','You can browse the shared ledger.'):say('选择一件想做的事，或直接进入工作台。','Choose how you’d like to start.')
    ][step];
    for(const el of setup.querySelectorAll('[data-setup-step]')){
      const index=Number(el.dataset.setupStep);
      if(step===index)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');
      el.classList.toggle('is-done',index<step);
      el.querySelector('span').innerHTML=index<step?'✓':String(index+1);
    }
    for(const el of setup.querySelectorAll('[data-setup-panel]'))el.hidden=Number(el.dataset.setupPanel)!==step;
    const action=field('action'),home=field('home'),money=field('money')==='full'?'¥12,860.00':compactSample();
    const final=action==='enter'?first?say('进入工作台','Open workspace'):say('保存并返回','Save and return'):labels()[action];
    setup.querySelector('[data-setup-back]').hidden=step===0;
    setup.querySelector('[data-setup-cta]').textContent=step===2?final:say('下一步','Continue');
    setup.querySelector('#first-setup-skip').textContent=first?say('稍后设置','Skip for now'):say('取消','Cancel');
    setup.querySelector('[data-sample-compact]').textContent=compactSample();
    setup.querySelector('.entry-recap').textContent=[english()?'English':'简体中文',labels()[field('theme')],labels()[home]].join(' · ');
    setup.querySelector('[data-setup-sample]').innerHTML=preview(step===0?'dashboard':home,money);
    if(focus){setup.scrollTop=0;title.focus({preventScroll:true});}
  }
  function drawDefaultAction(){
    const enter=setup.querySelector('[value=enter]').closest('label');
    enter.querySelector('strong').textContent=first?say('先看看工作台','Explore my workspace'):say('返回原页面','Return to workspace');
    enter.querySelector('small').textContent=first?say('随时可以再添加资料。','Add your details anytime.'):say('保存显示偏好和首页选择。','Save your preferences.');
  }
  function open({preferences,initial,canEdit,accounts}){
    first=initial;readOnly=!canEdit;hasAccounts=accounts;showing=true;step=0;
    initialLanguage=savedLanguage();
    const restored={theme:preferences.theme,money:preferences.moneyStyle,home:homes.includes(preferences.defaultHome)?preferences.defaultHome:'calendar',action:'enter'};
    for(const [name,value] of Object.entries(restored))for(const input of setup.querySelectorAll(`[name=first-${name}]`))input.checked=input.value===value;
    setup.querySelector('#first-setup-next').hidden=readOnly;
    setup.querySelector('[value=log]').closest('label').hidden=!hasAccounts;
    drawDefaultAction();
    drawStep(true);
  }
  function finish(skip=false){
    if(!showing||setup.hidden)return;
    showing=false;
    if(skip){setLanguage(initialLanguage);applyTheme();}
    else setLanguage(language(),{save:true});
    const action=field('action');
    onFinish(skip?'skip':readOnly||!hasAccounts&&action==='log'?'enter':action,
      {theme:field('theme'),moneyStyle:field('money'),defaultHome:field('home')});
  }
  setup.addEventListener('change',e=>{
    if(e.target.name==='first-theme')previewTheme();
    if(!e.target.hasAttribute('data-language-control'))drawStep();
  });
  setup.addEventListener('click',e=>{
    const el=e.target.closest('button');if(!el)return;
    if(el.id==='first-setup-skip')return finish(true);
    if(el.id==='first-setup-finish'){
      if(step===2)return finish();
      step++;
    }else if(el.hasAttribute('data-setup-back'))step=Math.max(0,step-1);
    else if(el.hasAttribute('data-setup-step'))step=Number(el.dataset.setupStep);
    else return;
    drawStep(true);
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&showing&&!setup.hidden&&!e.isComposing&&!e.defaultPrevented&&!document.querySelector('dialog[open]')){
      e.preventDefault();finish(true);
    }
  });
  document.addEventListener('ui-language',()=>{
    drawWelcome();
    if(showing&&!setup.hidden){drawDefaultAction();drawStep();}
    else refreshLanguage();
  });
  return {open,reset(){feature='';drawWelcome();welcome.scrollTop=0;},cancel(){
    if(!showing)return;
    showing=false;setLanguage(initialLanguage);applyTheme();
  }};
}

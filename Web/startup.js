// The main module cannot show a useful error if one of its dependencies fails.
// Load this small fallback separately. Only retry before the app becomes interactive.
(() => {
  const retry=document.querySelector('#startup-retry');
  const message=document.querySelector('#entry-loading span');
  if(!retry||!message)return;
  const pending=()=>document.body.classList.contains('entry-pending');
  const entry=event=>event.target?.matches?.('script[type="module"][src^="./app.js?"]');
  const key='personal-erp.boot-retry';
  let failed=false,leaving=false;
  let english=document.documentElement.lang==='en';
  try {
    if(!localStorage.getItem('jiadice.language')){
      const preferred=navigator.languages?.find(lang=>/^(en|zh)(-|$)/i.test(lang));
      if(preferred)english=/^en/i.test(preferred);
    }
  } catch { /* Use the language already selected for this page. */ }
  const label=(zh,en)=>english?en:zh;
  if(english){
    message.textContent='Checking connection';
    retry.textContent='Reload';
  }
  function manual(reason){
    if(!pending()||leaving)return;
    message.textContent=reason;
    retry.hidden=false;
  }
  const fallback=()=>manual(label('页面资源加载不完整，请重新加载。','Some page resources failed to load. Reload the page.'));
  const offline=()=>label('网络暂时不可用，请检查连接后重试。','Network unavailable. Check your connection and try again.');
  const timer=setTimeout(()=>manual(navigator.onLine===false?offline():
    label('连接时间较长。可以继续等待或重新加载。','Taking longer than expected. Wait or reload.')),15000);

  // A dropped ES module stays failed in the current document. Reload once per
  // tab, leaving the URL and offline cache intact. A successful load resets it.
  window.addEventListener('pagehide',()=>{leaving=true;});
  window.addEventListener('pageshow',event=>{
    leaving=false;
    if(event.persisted&&failed)fallback();
  });
  document.addEventListener('load',event=>{
    if(!entry(event))return;
    try {sessionStorage.removeItem(key);} catch { /* Manual retry still works. */ }
  },true);
  document.addEventListener('error',event=>{
    if(!entry(event)||!pending()||leaving||failed)return;
    failed=true;
    clearTimeout(timer);
    if(navigator.onLine===false)return manual(offline());
    try {
      if(sessionStorage.getItem(key))return fallback();
      sessionStorage.setItem(key,'1');
      if(!sessionStorage.getItem(key))return fallback();
    } catch {return fallback();}
    retry.hidden=true;
    message.textContent=label('正在重新加载页面资源…','Retrying page resources…');
    setTimeout(()=>{
      if(pending()&&!leaving&&retry.hidden)location.reload();
    },700);
  },true);
  retry.addEventListener('click',()=>{if(pending()&&!leaving)location.reload();});
})();

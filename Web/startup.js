// 独立于模块图。只在首次加载悬停时给出操作，不打断已打开的表单。
(() => {
  const retry=document.querySelector('#startup-retry');
  const message=document.querySelector('#entry-loading span');
  if(!retry||!message)return;
  const pending=()=>document.body.classList.contains('entry-pending');
  function recover(reason){
    if(!pending())return;
    clearTimeout(timer);
    message.textContent=reason;
    retry.hidden=false;
  }
  const timer=setTimeout(()=>recover(navigator.onLine===false?
    '网络暂时不可用，请检查连接后重试。':'连接时间较长。可以继续等待或重新加载。'),15000);
  document.addEventListener('error',event=>{
    if(event.target?.matches?.('script[type="module"]'))recover('页面资源加载不完整，请重新加载。');
  },true);
  retry.addEventListener('click',()=>{if(pending())location.reload();});
})();

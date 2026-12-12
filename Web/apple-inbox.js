const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const names={note:'备忘录',reminder:'提醒事项'};
const time=value=>value?new Date(value).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false}):'';
export function createAppleInbox(getUser){
  const root=document.querySelector('#apple-inbox'),form=root.querySelector('form');
  const find=s=>root.querySelector(s);
  let user='',epoch=0,timer,filter='note',state={items:[],jobs:[],sync:[]};
  async function api(body){
    const response=await fetch('/api/integrations/apple',body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});
    const value=await response.json();if(!response.ok)throw Error(value.error||'连接失败');return value;
  }
  function display(){
    for(const button of root.querySelectorAll('[data-apple-kind]'))button.setAttribute('aria-pressed',String(button.dataset.appleKind===filter));
    const sync=state.sync.find(s=>s.kind===filter);
    find('[data-apple-sync]').textContent=sync?(sync.detail||'上次同步 '+time(sync.at)):'等待 Mac 同步';
    const rows=state.items.filter(r=>r.kind===filter);
    find('[data-apple-items]').innerHTML=rows.length?rows.map(r=>'<details><summary>'+esc(r.title)+(r.kind==='reminder'?' · '+(r.done?'已完成':'待完成'):'')+'</summary>'+(r.due?'<small>提醒时间 '+esc(time(r.due))+'</small>':'')+'<p>'+esc(r.body||'')+'</p>'+(r.attachments?'<small>'+r.attachments+' 个附件，原件在备忘录中</small>':'')+'</details>').join(''):'<p class="data-caption">此分区暂无已同步内容。</p>';
    find('[data-apple-jobs]').innerHTML=state.jobs.slice(0,20).map(j=>'<li><b>'+esc(j.title)+'</b> · '+names[j.kind]+' · '+({pending:'待 Mac 接收',sent:'已写入',error:'写入失败'}[j.status])+(j.detail?' · '+esc(j.detail):'')+(j.status==='error'?'<button type="button" class="link-button" data-apple-retry="'+esc(j.id)+'">重试</button>':'')+'</li>').join('')||'<li>暂无发送记录</li>';
  }
  let request=0;
  async function refresh(){
    const at=epoch,id=++request;try{const result=await api();if(at===epoch&&id===request){state=result;display();}}
    catch(e){if(at===epoch&&id===request)find('[data-apple-sync]').textContent=e.message;}
  }
  root.onclick=async event=>{
    const button=event.target.closest('button');if(!button)return;
    if(button.dataset.appleKind){filter=button.dataset.appleKind;display();}
    if(button.hasAttribute('data-apple-refresh'))await refresh();
    if(button.dataset.appleRetry){try{await api({action:'retry',id:button.dataset.appleRetry});await refresh();}catch(e){find('[data-apple-sync]').textContent=e.message;}}
  };
  form.elements.kind.onchange=()=>{form.querySelector('[data-apple-due]').hidden=form.elements.kind.value!=='reminder';};
  let submission;
  form.onsubmit=async event=>{
    event.preventDefault();const at=epoch,btn=form.querySelector('[type=submit]');btn.disabled=true;
    const values=Object.fromEntries(new FormData(form)),data={kind:values.kind,title:values.title.trim(),body:values.body.trim(),dueAt:values.kind==='reminder'&&values.due?values.due+':00+08:00':''};
    const payload=JSON.stringify(data);
    if(submission?.payload!==payload)submission={payload,id:crypto.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)};
    try{await api({...data,externalId:'web-'+submission.id});if(at!==epoch)return;submission=null;form.reset();form.elements.kind.onchange();await refresh();}
    catch(e){if(at===epoch)find('[data-apple-sync]').textContent=e.message;}
    finally{if(at===epoch)btn.disabled=getUser()?.sharedRole==='read';}
  };
  return function render(active){
    const owner=active?getUser()?.id||'':'';if(owner===user)return;
    user=owner;epoch++;clearInterval(timer);submission=null;state={items:[],jobs:[],sync:[]};form.reset();form.elements.kind.onchange();display();
    if(owner){form.querySelector('[type=submit]').disabled=getUser()?.sharedRole==='read';refresh();timer=setInterval(refresh,30000);}
  };
}

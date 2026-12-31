const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const names={note:'备忘录',reminder:'提醒事项'};
const time=value=>value?new Date(value).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false}):'';
export function createAppleInbox(getUser,getSummary,confirmAction){
  const root=document.querySelector('#apple-inbox'),form=root.querySelector('form');
  const find=s=>root.querySelector(s);
  let lastJob='',sending=false,user='',epoch=0,timer,filter='note',state={items:[],jobs:[],sync:[]};
  async function api(body){
    const response=await fetch('/api/integrations/apple',body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});
    const value=await response.json();if(!response.ok)throw Error(value.error||'连接失败');return value;
  }
  const secret=find('[data-health-result] input'),notice=find('[data-health-notice]');
  function clearSecret(){secret.type='password';secret.value='';find('[data-health-result]').hidden=true;}
  async function healthTokens(method='GET',id=''){
    const at=epoch;
    const res=await fetch('/api/integrations/tokens'+(id?'/'+encodeURIComponent(id):''),{method,cache:'no-store',
      ...(method==='POST'?{headers:{'content-type':'application/json'},body:JSON.stringify({channel:'apple-health',scope:'health-write',days:365})}:{})});
    const data=await res.json();
    if(at!==epoch)return;
    if(!res.ok)throw Error(data.error||'无法管理健康令牌');
    if(method==='POST'){secret.value='Bearer '+data.token;find('[data-health-result]').hidden=false;}
    if(method!=='GET')return healthTokens();
    find('[data-health-tokens]').innerHTML=data.tokens.filter(t=>t.channel==='apple-health').map(t=>
      '<div class="apple-status"><small>iPhone · '+esc(time(t.createdAt))+' 创建 · '+(t.invalidReason||Date.parse(t.expiresAt)<=Date.now()?'已失效':esc(time(t.expiresAt))+' 到期')+'</small><button class="link-button" data-health-revoke="'+esc(t.id)+'">撤销</button></div>').join('');
  }
  function display(){
    const readOnly=getUser()?.sharedRole==='read';
    const paused=state.paused||[];
    const stopped=paused.includes(filter);
    find('[data-health-summary]').textContent=getSummary();
    find('[data-health-endpoint]').textContent=location.origin+'/api/integrations/apple/health';
    find('[data-health-create]').disabled=readOnly;
    find('[data-apple-pause]').hidden=readOnly;
    find('[data-apple-pause]').textContent=stopped?'恢复同步':'暂停同步';
    form.querySelector('[type=submit]').disabled=readOnly||sending||paused.includes(form.elements.kind.value);
    for(const option of form.elements.kind.options)option.disabled=paused.includes(option.value);
    for(const button of root.querySelectorAll('[data-apple-kind]'))button.setAttribute('aria-pressed',String(button.dataset.appleKind===filter));
    find('[data-apple-default]').hidden=!state.systemDefault||paused.includes('reminder');
    const last=lastJob&&state.jobs.find(j=>j.id===lastJob);
    if(last)find('[data-apple-receipt]').textContent=last.status==='sent'?'已写入 Mac '+names[last.kind]+'「家底册收件箱」。':
      last.status==='pending'?'已加入队列，等待 Mac 接收。':last.detail||'写入失败，请在发送记录中重试。';
    find('[data-apple-live]').innerHTML=Object.keys(names).map(kind=>{
      const entry=state.sync.find(s=>s.kind===kind),paused=state.paused?.includes(kind);
      const recent=entry&&Date.now()-Date.parse(entry.at)<5*60000;
      const note=paused?'已暂停':entry?.detail||(recent?'已同步 · '+time(entry.at):entry?'上次连接 '+time(entry.at):'等待 Mac 连接');
      const rows=state.items.filter(item=>item.kind===kind);
      const count=kind==='reminder'?rows.filter(r=>!r.done).length+' 条待办 · '+rows.filter(r=>r.done).length+' 条已完成':rows.length+' 条备忘录';
      const status=paused?'已暂停':entry?.detail?'需检查':recent?'已连接':entry?'等待连接':'未连接';
      return '<div><strong>'+names[kind]+'<span class="cx-pill '+(status==='已连接'?'on':'')+'">'+status+'</span></strong>'+
        '<small>'+esc(count)+(kind==='reminder'&&state.binding?' · 清单尾号 '+esc(state.binding):'')+'</small><small>'+esc(note)+'</small></div>';
    }).join('');
    const sync=state.sync.find(s=>s.kind===filter);
    find('[data-apple-sync]').textContent=stopped?'已暂停 · 保留此前快照':sync?.detail?'请检查上方连接状态':state.items.filter(r=>r.kind===filter).length+' 项';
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
    if(button.hasAttribute('data-apple-pause')||button.hasAttribute('data-health-create')||button.dataset.healthRevoke||button.hasAttribute('data-health-copy')||button.hasAttribute('data-health-hide')){
      const at=epoch;
      button.disabled=true;
      notice.textContent='';
      try{
        if(button.hasAttribute('data-apple-pause')){
          await api({action:'pause',kind:filter,paused:!state.paused?.includes(filter)});
          await refresh();
        }else if(button.hasAttribute('data-health-create'))await healthTokens('POST');
        else if(button.hasAttribute('data-health-copy')){
          if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(secret.value);notice.textContent='已复制，可粘贴到快捷指令的 Authorization。';}
          else{secret.type='text';secret.select();notice.textContent='请复制选中的内容。建议使用 HTTPS 连接。';}
        }else if(button.dataset.healthRevoke){
          if(await confirmAction({title:'撤销健康令牌',text:'使用此令牌的快捷指令将无法继续同步，历史汇总保留。',confirmLabel:'撤销',danger:true})&&at===epoch){
            clearSecret();await healthTokens('DELETE',button.dataset.healthRevoke);
          }
        }else clearSecret();
      }catch(e){if(at===epoch)(button.hasAttribute('data-apple-pause')?find('[data-apple-sync]'):notice).textContent=e.message;}
      finally{button.disabled=false;}
      return;
    }
    if(button.dataset.appleKind){filter=button.dataset.appleKind;display();}
    if(button.hasAttribute('data-apple-refresh'))await refresh();
    if(button.dataset.appleRetry){try{await api({action:'retry',id:button.dataset.appleRetry});await refresh();}catch(e){find('[data-apple-sync]').textContent=e.message;}}
  };
  form.elements.kind.onchange=()=>{form.querySelector('[type=submit]').disabled=sending||getUser()?.sharedRole==='read'||Boolean(state.paused?.includes(form.elements.kind.value));form.querySelector('[data-apple-due]').hidden=form.elements.kind.value!=='reminder';};
  let submission;
  form.onsubmit=async event=>{
    event.preventDefault();
    if(sending||getUser()?.sharedRole==='read')return;
    const at=epoch,receipt=find('[data-apple-receipt]');
    sending=true;lastJob='';form.elements.kind.onchange();receipt.textContent='正在提交…';
    const values=Object.fromEntries(new FormData(form)),data={kind:values.kind,title:values.title.trim(),body:values.body.trim(),dueAt:values.kind==='reminder'&&values.due?values.due+':00+08:00':''};
    const payload=JSON.stringify(data);
    if(submission?.payload!==payload)submission={payload,id:crypto.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)};
    try{
      const job=await api({...data,externalId:'web-'+submission.id});
      if(at!==epoch)return;
      lastJob=job.id;filter=data.kind;submission=null;
      receipt.textContent='已加入队列，等待 Mac 接收。';
      form.reset();await refresh();
    }catch(e){if(at===epoch)receipt.textContent=e.message;}
    finally{if(at===epoch){sending=false;form.elements.kind.onchange();}}
  };
  return function render(active){
    const owner=active?getUser()?.id||'':'';if(owner===user)return;
    clearSecret();notice.textContent='';find('[data-health-tokens]').replaceChildren();
    user=owner;epoch++;clearInterval(timer);sending=false;lastJob='';find('[data-apple-receipt]').textContent='';submission=null;state={items:[],jobs:[],sync:[]};form.reset();form.elements.kind.onchange();display();
    if(owner){const at=epoch;healthTokens().catch(error=>{if(epoch===at)notice.textContent=error.message;});form.querySelector('[type=submit]').disabled=getUser()?.sharedRole==='read';refresh();timer=setInterval(refresh,30000);}
  };
}

const modes={
  default:{label:'服务器默认',note:'沿用部署时指定的 Ollama 地址和模型。'},
  off:{label:'仅规则解析',note:'用内置规则处理常见查询和记账格式。'},
};
const marks={default:'↳',ollama:'OL',openai:'OA',anthropic:'AN',deepseek:'DS',openrouter:'OR',compat:'API',off:'—'};
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const choiceRows=settings=>[
  {id:'default',...modes.default},
  ...settings.providers.filter(provider=>!provider.cloud),
  ...settings.providers.filter(provider=>provider.cloud),
  {id:'off',...modes.off},
];

export function aiProviderGridHTML(settings,selected=settings?.active){
  if(!settings)return '';
  return choiceRows(settings).map(row=>{
    const profile=settings.profiles[row.id];
    const active=row.id===settings.active;
    const title=profile?.model||(row.id==='default'?settings.localDefault:row.note)||'尚未配置';
    return `<button type="button" class="ai-provider" aria-pressed="${row.id===selected}" data-ai-provider="${esc(row.id)}">
      <span class="ai-provider-mark" aria-hidden="true">${marks[row.id]||'AI'}</span><span class="ai-provider-copy"><b>${esc(row.label)}</b><small title="${esc(title)}">${esc(title)}</small></span>
      ${active?'<span class="ai-provider-on">使用中</span>':''}</button>`;
  }).join('');
}

export function createAIModelSettings({getUser,isReady,onExpired,confirmAction}){
  const $=selector=>document.querySelector(selector);
  const form=$('#ai-model-form'),provider=$('#ai-model-provider'),model=$('#ai-model-id'),key=$('#ai-model-key');
  const notice=$('#ai-model-notice'),test=$('#ai-model-test'),testDraft=$('#ai-model-test-2'),save=$('#ai-model-save');
  const saveProfile=$('#ai-model-save-profile'),remove=$('#ai-model-remove'),find=$('#ai-find-local');
  const grid=$('#ai-provider-grid'),testResult=$('#ai-test-result'),chips=$('#ai-local-chips'),datalist=$('#ai-local-models');
  const backupForm=$('#ai-fallback-form'),backupModel=$('#ai-fallback-model'),backupStatus=$('#ai-fallback-status');
  const backupEnabled=$('#ai-fallback-enabled'),backupVision=$('#ai-fallback-vision'),backupVisionModel=$('#ai-fallback-vision-model');
  let visible=false,owner='',revision=0,settings=null,busy=false;
  function showBackup(row){
    backupForm.hidden=false;
    backupModel.value=row?.model||'';backupEnabled.checked=row?.enabled===true;backupVision.checked=row?.vision===true;backupVisionModel.value=row?.visionModel||'';
  }
  const current=()=>settings?.providers.find(option=>option.id===provider.value);
  const profile=()=>settings?.profiles[provider.value];
  const tell=(text='',failed=false)=>{notice.textContent=text;notice.classList.toggle('is-error',failed);};
  const draft=()=>({provider:provider.value,model:model.value,key:key.value});

  async function request(path='',method='GET',body){
    const response=await fetch('/api/integrations/ai-models'+path,{method,cache:'no-store',...(body?{headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
    if(response.status===401)onExpired();
    const data=await response.json();
    if(!response.ok)throw Error(data.error||'无法读取模型配置');
    return data;
  }
  function controls(){
    const option=current(),saved=profile();
    const selected=provider.value;
    const canConnect=Boolean(option&&(!option.cloud||saved?.hasKey||key.value.trim()));
    const canTest=selected==='default'?Boolean(settings?.localDefault):canConnect&&Boolean(model.value.trim());
    $('#ai-profile-fields').hidden=!option;
    $('#ai-key-field').hidden=!option?.cloud;
    model.required=Boolean(option);
    key.required=option?.cloud===true&&!saved?.hasKey;
    model.disabled=!option||busy;
    key.disabled=!option?.cloud||busy;
    provider.disabled=busy;
    $('#ai-rule-note').hidden=Boolean(option);
    $('#ai-rule-note').textContent=modes[selected]?.note||'';
    $('#ai-key-status').textContent=saved?.hasKey?'已加密保存，留空沿用。':'密钥加密保存在 ERP 服务器。';
    $('#ai-provider-address').textContent=option?.endpoint||'';
    $('#ai-provider-protocol').textContent=option?.protocol||'';
    $('#ai-provider-note').textContent=option?.cloud?'启用后，需要模型推理的消息将发送到此服务商。':'地址由服务器部署配置提供。';
    $('#ai-editor-title').textContent=option?.label||modes[selected]?.label||'连接配置';
    $('#ai-editor-status').textContent=selected===settings?.active?'正在为助手和机器人提供服务':saved?.model?'配置已保存，尚未启用':option?'填写连接信息后测试或保存':'选择后可立即启用';
    find.disabled=busy||!canConnect;
    save.disabled=busy||Boolean(option&&!canTest)||Boolean(!option&&selected===settings?.active);
    save.textContent=option?'保存并启用':'启用';
    saveProfile.hidden=!option||selected===settings?.active;
    saveProfile.disabled=busy||!canTest;
    test.disabled=busy||!settings?.model;
    testDraft.disabled=busy||!canTest;
    remove.hidden=!option?.cloud||!saved?.hasKey;
    remove.disabled=busy;
    grid.querySelectorAll('button').forEach(button=>{
      button.disabled=busy;
      button.setAttribute('aria-pressed',String(button.dataset.aiProvider===selected));
    });
  }
  function select(id){
    provider.value=id;
    key.value='';
    model.value=profile()?.model||(id==='ollama'?settings.localDefault:'')||'';
    datalist.replaceChildren();chips.replaceChildren();chips.hidden=true;testResult.textContent='';
    controls();
  }
  function draw(data,selected=data.active){
    settings=data;
    showBackup(data.fallback);
    provider.replaceChildren(...choiceRows(data).map(({id,label})=>{
      const item=document.createElement('option');item.value=id;item.textContent=label;return item;
    }));
    const active=data.providers.find(row=>row.id===data.active);
    const name=active?.label||modes[data.active]?.label||'模型服务';
    $('#ai-model-current').textContent=data.model?`${name} · ${data.model}`:name;
    const badge=$('#ai-model-badge');
    badge.textContent=data.model?(data.cloud?'云端':'本地'):'规则模式';
    badge.dataset.cloud=String(Boolean(data.cloud));
    $('#ai-model-hero-note').textContent=data.model?'用于当前账户的工作台助手与机器人。':'当前按内置规则处理消息。';
    grid.innerHTML=aiProviderGridHTML(data,selected);
    form.hidden=false;
    select(selected);
  }
  function clear(){
    revision++;visible=false;owner='';busy=false;settings=null;
    key.value='';model.value='';form.hidden=true;backupForm.hidden=true;backupStatus.textContent='';
    datalist.replaceChildren();chips.replaceChildren();grid.replaceChildren();testResult.textContent='';
  }
  async function render(active){
    const user=getUser()?.id||'';
    const next=Boolean(active&&user&&isReady());
    if(user===owner&&next===visible)return;
    clear();owner=user;visible=next;
    if(!next){
      $('#ai-model-current').textContent='—';
      $('#ai-model-badge').textContent='';$('#ai-model-hero-note').textContent='';
      if(active)tell('登录并连接服务器后即可配置。');
      return;
    }
    const check=revision;
    $('#ai-model-current').textContent='正在读取…';tell();
    try{const data=await request();if(check===revision)draw(data);}
    catch(error){if(check===revision)tell(error.message,true);}
  }
  provider.addEventListener('change',()=>{if(!busy){select(provider.value);tell();}});
  grid.addEventListener('click',event=>{
    const card=event.target.closest('[data-ai-provider]');
    if(card&&!busy&&card.dataset.aiProvider!==provider.value){select(card.dataset.aiProvider);tell();}
  });
  form.addEventListener('input',controls);
  async function run(task,waiting,finish){
    if(busy||!visible||!settings)return;
    const check=revision;
    busy=true;controls();tell(waiting);
    try{const result=await task();if(check===revision)finish(result);}
    catch(error){if(check===revision)tell(error.message,true);}
    finally{if(check===revision){busy=false;controls();}}
  }
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const body={...draft(),activate:event.submitter!==saveProfile};
    run(()=>request('','PUT',body),'正在保存…',data=>{
      draw(data,body.provider);tell(body.activate?'模型设置已保存并启用。':'配置已保存。');
    });
  });
  function runTest(body){
    const started=performance.now();
    testResult.textContent='';
    run(()=>request('/test','POST',body),'正在发送固定测试消息…',data=>{
      tell('连接与结构化输出测试通过。');
      testResult.innerHTML=`<span class="is-ok">${esc(data.model)}</span><em>${Math.round(performance.now()-started)} ms</em>`;
    });
  }
  test.addEventListener('click',()=>runTest({}));
  testDraft.addEventListener('click',()=>runTest(draft()));
  find.addEventListener('click',()=>{
    const body=draft();
    run(()=>request('/catalog','POST',body),'正在读取模型目录…',data=>{
      datalist.replaceChildren(...data.models.map(name=>{
        const item=document.createElement('option');item.value=name;return item;
      }));
      chips.innerHTML=data.models.slice(0,8).map(name=>`<button type="button" class="ai-chip" data-ai-model="${esc(name)}">${esc(name)}</button>`).join('');
      if(!model.value&&data.models.length===1)model.value=data.models[0];
      chips.hidden=!data.models.length;
      tell(data.models.length?`找到 ${data.models.length} 个模型，可点选或输入名称搜索。`:'服务没有返回可用模型，可手动填写。');
      requestAnimationFrame(()=>model.focus());
    });
  });
  chips.addEventListener('click',event=>{
    const item=event.target.closest('[data-ai-model]');
    if(item&&!busy){model.value=item.dataset.aiModel;controls();}
  });
  remove.addEventListener('click',async()=>{
    const choice=provider.value,check=revision;
    if(!await confirmAction({title:'移除模型密钥',text:'此服务的密钥和模型配置会被移除。若它正在使用，将切回服务器默认模型。',confirmLabel:'移除'}))return;
    if(check===revision)run(()=>request('','PUT',{provider:choice,clearKey:true}),'正在移除…',data=>{draw(data,choice);tell('模型密钥已移除。');});
  });
  backupForm.addEventListener('submit',async event=>{
    event.preventDefault();
    const check=revision,button=event.submitter;
    button.disabled=true;backupStatus.textContent='正在保存…';
    try{
      const data=await request('/fallback','PUT',{model:backupModel.value,enabled:backupEnabled.checked,vision:backupVision.checked,visionModel:backupVisionModel.value});
      if(check!==revision)return;
      showBackup(data.fallback);backupStatus.textContent='已保存。';
    }catch(error){if(check===revision)backupStatus.textContent=error.message;}
    finally{button.disabled=false;}
  });
  $('#ai-fallback-local').addEventListener('click',async event=>{
    const check=revision,button=event.currentTarget;
    button.disabled=true;
    try{
      const {models}=await request('/local','POST',{});
      if(check!==revision)return;
      $('#ai-fallback-models').replaceChildren(...models.map(name=>new Option(name)));
      backupStatus.textContent=models.length?'已读取，输入或选择模型名。':'未找到本地模型。';
      backupModel.focus();
    }catch(error){if(check===revision)backupStatus.textContent=error.message;}
    finally{button.disabled=false;}
  });
  return {render,clear};
}

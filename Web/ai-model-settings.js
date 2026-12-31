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
  const routes=document.querySelectorAll('[data-ai-role]');
  const feedback=$('#ai-test-feedback');
  function switchRole(role){
    const primary=role==='primary';
    $('.ai-control-layout').hidden=!primary;
    $('.ai-fallback-panel').hidden=primary;
    const vision=role==='vision';
    $('#ai-secondary-title').textContent=vision?'图片识别':'文本备用';
    for(const field of [backupEnabled,backupModel])field.closest('label').hidden=vision;
    for(const field of [backupVision,backupVisionModel])field.closest('label').hidden=!vision;
    backupForm.querySelector('[type=submit]').textContent=vision?'保存图片识别':'保存文本备用';
    backupStatus.textContent='';
    $('#ai-secondary-help').textContent=vision?'Mac 优先读取图中文字。信息不足时，用本地多模态模型辅助识别收支、商品和地点。留空时沿用文本备用模型。':'主力模型超时或结果未通过校验时，使用本地 Ollama 再试一次。';
    for(const button of routes)button.setAttribute('aria-pressed',String(button.dataset.aiRole===role));
    if(!primary){
      if(window.matchMedia('(max-width: 700px)').matches)$('.ai-fallback-panel').scrollIntoView({block:'center'});
      else (vision?backupVisionModel:backupModel).focus({preventScroll:true});
    }
  }
  for(const button of routes)button.onclick=()=>switchRole(button.dataset.aiRole);
  function displayRoles(data){
    const fallback=data.fallback||{};
    const identical=!data.cloud&&fallback.model===data.model&&data.model;
    const primary=data.providers.find(p=>p.id===data.active);
    const name=primary?.label||modes[data.active]?.label||'模型服务';
    $('#ai-primary-name').textContent=name;
    $('#ai-primary-note').textContent=data.model?'规则无法处理时调用':'仅使用内置规则';
    $('#ai-backup-name').textContent=fallback.model||'尚未配置';
    $('#ai-backup-note').textContent=!fallback.enabled?'未启用':data.active==='off'?'仅规则模式 · 已暂停':identical?'与主力相同 · 跳过回退':'主力失败或校验不通过时调用';
    $('#ai-vision-name').textContent=fallback.visionModel||fallback.model||'尚未配置';
    $('#ai-vision-note').textContent=fallback.vision?(fallback.visionModel?'已启用 · 钉钉识图':'已启用 · 沿用文本备用'):'未启用';
    $('#ai-model-current').textContent=data.model||'仅内置规则';
    const call=data.lastCall;
    const stage=({vision:'图片识别',fallback:'文本备用',capture:'记账',route:'意图识别',workflow:'任务拆分',analysis:'分析'})[call?.stage]||'文本';
    const result=call?.transport==='error'||call?.outcome==='error'?'失败':call?.transport==='pending'?'请求中':call?.outcome==='needs_input'?'待补充信息':'已返回';
    $('#ai-recent-call').textContent=call?'最近调用 · '+new Date(call.started).toLocaleString('zh-CN',{hour12:false})+' · '+stage+' · '+call.model+' · '+result+(call.duration?' · '+(call.duration/1000).toFixed(1)+' 秒':''):'暂无实际调用记录';
    $('#ai-model-hero-note').textContent=data.model?name+' · 工作台助手与机器人共用，规则命中时跳过模型。':'暂未启用文本主力模型。';
  }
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
    $('#ai-editor-status').textContent=selected===settings?.active?(option&&model.value!==saved?.model?'编辑中 · 保存并启用后生效':'当前已启用'):saved?.model?'配置已保存，尚未启用':option?'填写连接信息后测试或保存':'选择后可立即启用';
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
    settings={...data,lastCall:data.lastCall??settings?.lastCall};
    showBackup(data.fallback);
    provider.replaceChildren(...choiceRows(data).map(({id,label})=>{
      const item=document.createElement('option');item.value=id;item.textContent=label;return item;
    }));
    const badge=$('#ai-model-badge');
    badge.textContent=data.model?(data.cloud?'云端':'本地'):'规则模式';
    badge.dataset.cloud=String(Boolean(data.cloud));
    displayRoles(settings);
    grid.innerHTML=aiProviderGridHTML(data,selected);
    form.hidden=false;
    select(selected);
  }
  function clear(){
    switchRole('primary');feedback.textContent='';
    for(const button of routes)for(const field of button.querySelectorAll('strong,span'))field.textContent='';
    $('#ai-recent-call').textContent='';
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
    catch(error){if(check===revision){tell(error.message,true);$('#ai-model-current').textContent='读取失败';}}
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
    testResult.textContent='';feedback.textContent=body.provider?'正在测试草稿…':'正在测试生效模型…';
    run(async()=>{try{return await request('/test','POST',body);}catch(error){if(visible)feedback.textContent=error.message;throw error;}},'正在发送固定测试消息…',data=>{
      tell('连接与结构化输出测试通过。');
      feedback.textContent=(body.provider?'草稿':'当前主力')+' · '+data.model+' · 测试通过 · '+Math.round(performance.now()-started)+' ms';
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
    const check=revision,button=event.submitter||backupForm.querySelector('[type=submit]');
    if(!settings||button.disabled)return;
    const vision=$('[data-ai-role=vision]').getAttribute('aria-pressed')==='true';
    const changed=vision?{vision:backupVision.checked,visionModel:backupVisionModel.value}:{model:backupModel.value,enabled:backupEnabled.checked};
    for(const route of routes)route.disabled=true;
    button.disabled=true;backupStatus.textContent='正在保存…';
    try{
      const data=await request('/fallback','PUT',{...settings.fallback,...changed});
      if(check!==revision)return;
      settings={...settings,fallback:data.fallback};
      displayRoles(settings);backupStatus.textContent=vision?'图片识别设置已保存。':'文本备用设置已保存。';
    }catch(error){if(check===revision)backupStatus.textContent=error.message;}
    finally{button.disabled=false;for(const route of routes)route.disabled=false;}
  });
  $('#ai-fallback-local').addEventListener('click',async event=>{
    const check=revision,button=event.currentTarget;
    button.disabled=true;
    try{
      const {models}=await request('/local','POST',{});
      if(check!==revision)return;
      $('#ai-fallback-models').replaceChildren(...models.map(name=>new Option(name)));
      backupStatus.textContent=models.length?'已读取，输入或选择模型名。':'未找到本地模型。';
      ($('[data-ai-role=vision]').getAttribute('aria-pressed')==='true'?backupVisionModel:backupModel).focus();
    }catch(error){if(check===revision)backupStatus.textContent=error.message;}
    finally{button.disabled=false;}
  });
  return {render,clear};
}

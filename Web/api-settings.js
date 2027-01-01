import {API_DOMAINS,API_COMMANDS,API_OPERATIONS,API_ACTIONS,API_GRANTS,API_EXAMPLES,apiPermission} from './api-catalog.js?v=20270101.12';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const levels={read:'只读',write:'读写',manage:'完整管理'};
function resourcePaths(row) {
  const routes=row.actions.map(action=>{
    const [method,suffix,label]=API_ACTIONS[action];
    return {method,path:'/api/v1/records/'+row.id+suffix,label:action==='read'?'分页查询':label,permission:apiPermission(action)};
  });
  routes.splice(1,0,{method:'GET',path:'/api/v1/records/'+row.id+'/{id}',label:'单条查询',permission:'read'});
  return routes;
}
function initCatalogue(root) {
  const search=root.querySelector('input'),method=root.querySelector('[data-api-method]'),scope=root.querySelector('[data-api-scope]'),list=root.querySelector('[data-api-endpoints]');
  const groups=API_DOMAINS.map(group=>({...group,resources:group.resources.map(row=>({...row,routes:resourcePaths(row)}))}));
  groups.push({label:'业务动作',resources:API_COMMANDS.map(row=>({...row,routes:[{method:'POST',path:'/api/v1/commands/'+row.id,label:row.label,permission:'write'}]}))});
  groups.push({label:'接入与专用接口',resources:API_OPERATIONS.map(([method,path,label])=>({id:path,label,routes:[{method,path,label:'接入方式见接口说明'}]}))});
  function render() {
    const q=search.value.trim().toLowerCase();
    let count=0;
    list.innerHTML=groups.map(group=>{
      const rows=group.resources.flatMap(row=>{
        const routes=row.routes.filter(r=>(!method.value||r.method===method.value)&&(!scope.value||scope.value===r.permission)&&
          [group.label,row.label,row.id,r.path,r.method,r.label,(levels[r.permission]||'')].some(v=>v.toLowerCase().includes(q)));
        if(!routes.length)return [];
        count++;
        return ['<details class="api-resource"><summary><span>'+esc(row.label)+'</span><code>'+esc(row.id)+'</code></summary>'+
          routes.map(r=>'<div class="api-route"><b class="api-verb" data-verb="'+r.method+'">'+r.method+'</b><code>'+esc(r.path)+'</code><small>'+esc(r.label)+(r.permission?' · '+levels[r.permission]:'')+'</small><button type="button" class="link-button" data-route-path="'+esc(r.path)+'">复制路径</button></div>').join('')+
          (row.fields?.length&&routes.some(r=>r.method==='POST')?'<details class="api-fields"><summary>表单字段</summary><dl>'+row.fields.map(f=>'<div><dt>'+esc(f.key)+'</dt><dd>'+esc(f.label||'')+(f.options?' · '+esc(f.options.join(' / ')):'')+'</dd></div>').join('')+'</dl></details>':'')+
          (API_EXAMPLES[row.id]&&routes.some(r=>r.method==='POST')?'<pre>'+esc(JSON.stringify(API_EXAMPLES[row.id],null,2))+'</pre>':'')+'</details>'];
      });
      return rows.length?'<details class="api-domain"'+(q||method.value||scope.value?' open':'')+'><summary><strong>'+esc(group.label)+'</strong><span>'+rows.length+' 项</span></summary>'+rows.join('')+'</details>':'';
    }).join('');
    root.querySelector('[role=status]').textContent=count?'匹配 '+count+' 项':'没有匹配项，可更换关键词或请求方式。';
  }
  search.addEventListener('input',render);scope.addEventListener('change',render);method.addEventListener('change',render);render();
}

export function createApiSettings({getUser,connected,copy,confirmAction}) {
  const root=document.querySelector('.api-console'),find=s=>root.querySelector(s);
  const form=find('#api-grant-form'),secret=find('#mcp-secret'),notice=find('#mcp-status-line');
  let epoch=0,refreshID=0,owner='',active=false,wasConnected=false,busy=false,secretScope='',tab='grants',catalogueReady=false;
  const headers={'content-type':'application/json'};
  async function request(url,options={}) {
    const res=await fetch(url,options),data=await res.json().catch(()=>({}));
    if(!res.ok)throw Error(data.error?.message||data.error||'请求失败（'+res.status+'）');
    return data;
  }
  const demo=find('#api-demo'),toolSearch=find('#api-tool-search');
  const demoCurl=()=>{find('#api-curl').textContent='curl -H "Authorization: Bearer $ERP_TOKEN" '+location.origin+'/api/v1/'+demo.value;};
  demo.onchange=demoCurl;
  toolSearch.oninput=()=>{
    const q=toolSearch.value.toLowerCase().trim(),items=[...find('#mcp-tool-list').querySelectorAll('li')];
    let n=0;
    for(const el of items){el.hidden=!el.textContent.toLowerCase().includes(q);if(!el.hidden)n++;}
    find('[data-tool-stats]').textContent=n?'显示 '+n+' / '+items.length+' 个工具':'暂无匹配的工具';
  };
  function hideSecret(){secret.value='';secretScope='';find('#mcp-secret-box').hidden=true;}
  function chooseTab(name){
    tab=name;
    for(const button of root.querySelectorAll('[data-api-tab]'))button.setAttribute('aria-pressed',String(button.dataset.apiTab===name));
    for(const panel of root.querySelectorAll('[data-api-panel]'))panel.hidden=panel.dataset.apiPanel!==name;
    if(name!=='grants')hideSecret();
    notice.textContent='';
  }
  function controls(){
    const ready=connected()&&Boolean(getUser()),readonly=getUser()?.sharedRole==='read';
    for(const radio of form.querySelectorAll('[name=scope]'))radio.disabled=!ready||busy||(readonly&&radio.value!=='read');
    if(readonly)form.elements.scope.value='read';
    for(const btn of form.querySelectorAll('[data-preset]'))btn.disabled=busy||!ready||readonly&&btn.dataset.preset!=='read';
    find('#mcp-create-token').disabled=!ready||busy;
    find('#mcp-create-capture-token').disabled=!ready||busy||readonly;
    find('#api-role-note').textContent=!ready?'登录并连接服务器后可创建令牌。':readonly?'当前共享成员可创建只读令牌。':'令牌仅访问当前账本，API 和 MCP 共用权限。';
  }
  function listTokens(tokens){
    const entries=tokens.filter(t=>Object.hasOwn(API_GRANTS,t.scope)||t.scope==='mcp-capture');
    const enabled=t=>!t.invalidReason&&!t.pausedAt&&Date.parse(t.expiresAt)>Date.now();
    find('#mcp-status').textContent=entries.filter(enabled).length+' 个有效授权';
    find('#mcp-tokens').innerHTML=entries.length?entries.slice().reverse().map(t=>{
      const label=API_GRANTS[t.scope]?.label||(t.captureMode==='auto'?'自动入账':'逐笔确认');
      const expiry=t.invalidReason?'授权已失效':enabled(t)?t.expiresAt.slice(0,10)+' 到期':'已过期';
      return '<div class="api-app-row"><span class="api-key-mark" aria-hidden="true">⌁</span><div><strong>'+esc(t.name)+'</strong><small>'+esc(label)+' · '+esc(expiry)+'</small></div><button type="button" class="link-button" data-api-revoke="'+esc(t.id)+'">撤销</button></div>';
    }).join(''):'<p class="api-list-empty">暂无应用授权。创建后可在这里查看有效期或撤销访问。</p>';
  }
  async function refresh(){
    const at=epoch,id=++refreshID;
    try{
      const data=await request('/api/integrations/tokens');
      if(at===epoch&&id===refreshID)listTokens(data.tokens);
    }catch(e){if(at===epoch&&id===refreshID){find('#mcp-tokens').textContent=e.message;find('#mcp-status').textContent='授权列表未载入';}}
  }
  async function create(config){
    if(busy||!active)return;
    const at=epoch;busy=true;controls();hideSecret();notice.textContent='正在创建…';
    try{
      const data=await request('/api/integrations/tokens',{method:'POST',headers,body:JSON.stringify(config)});
      if(at!==epoch)return;
      if(tab==='grants'){secret.value=data.token;secretScope=data.scope;find('#mcp-secret-box').hidden=false;notice.textContent='已生成，请复制保存。';secret.focus();}
      await refresh();
    }catch(e){if(at===epoch)notice.textContent=e.message;}
    finally{if(at===epoch){busy=false;controls();}}
  }
  form.addEventListener('submit',event=>{event.preventDefault();create({channel:'api',...Object.fromEntries(new FormData(form))});});
  root.addEventListener('click',async event=>{
    const btn=event.target.closest('button');if(!btn)return;
    const at=epoch;
    try{
      if(btn.dataset.apiTab)return chooseTab(btn.dataset.apiTab);
      if(btn.dataset.preset){
        form.elements.scope.value=btn.dataset.preset;
        form.elements.days.value=btn.dataset.preset==='api-manage'?'30':'90';
        form.elements.name.focus();
        notice.textContent='已按用途预填权限与有效期，检查后再创建。';
        return;
      }
      if(btn.dataset.routePath||['mcp','base'].includes(btn.dataset.apiCopy)){
        await copy(btn.dataset.routePath||(location.origin+(btn.dataset.apiCopy==='base'?'/api/v1':'/mcp')));
        if(at===epoch){btn.textContent='已复制';setTimeout(()=>btn.textContent=btn.dataset.routePath?'复制路径':'复制地址',1800);}
        return;
      }
      if(btn.id==='api-hide-secret'){hideSecret();notice.textContent='';return;}
      if(btn.id==='mcp-refresh')return refresh();
      if(btn.id==='mcp-create-capture-token')return create({channel:'mcp',scope:'mcp-capture',name:'MCP 自然语言记账',days:90,captureMode:find('#mcp-capture-mode').value});
      if(btn.dataset.apiRevoke){
        if(!await confirmAction({title:'撤销应用授权',text:'使用这枚令牌的连接将立即失效。',confirmLabel:'撤销',danger:true})||at!==epoch)return;
        await request('/api/integrations/tokens/'+encodeURIComponent(btn.dataset.apiRevoke),{method:'DELETE'});
        if(at===epoch){hideSecret();notice.textContent='已撤销授权。';await refresh();}return;
      }
      if(btn.id==='api-test-token'){
        const bearer={...headers,authorization:'Bearer '+secret.value},scope=secretScope;
        const calls=[request('/mcp',{method:'POST',headers:bearer,body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/list'})})];
        if(scope!=='mcp-capture')calls.push(request('/api/v1/catalog',{headers:bearer}));
        const [rpc,catalog]=await Promise.all(calls);
        if(rpc.error||!rpc.result?.tools||catalog&&catalog.scope!==scope)throw Error('返回的权限与令牌不一致');
        if(at===epoch&&scope===secretScope)notice.textContent=(catalog?'API 目录可读取，':'')+'MCP 已发现 '+rpc.result.tools.length+' 个工具。';
        return;
      }
      const source=btn.id==='mcp-copy-config'?find('#api-config-example'):btn.dataset.apiCopy==='curl'?find('#api-curl'):btn.dataset.apiCopy==='token'?secret:null;
      if(source){await copy(source===secret?secret.value:source.textContent);if(at===epoch)notice.textContent='已复制。';}
    }catch(e){if(at===epoch){notice.textContent=e.message||'操作失败';if(btn.dataset.apiCopy==='token')secret.select();}}
  });
  function clear(){
    if(!active)return;
    toolSearch.value='';find('#tool-count').textContent='';find('[data-tool-stats]').textContent='';demo.selectedIndex=0;
    epoch++;active=false;owner='';busy=false;hideSecret();form.reset();chooseTab('grants');find('#mcp-tokens').replaceChildren();find('#mcp-tool-list').replaceChildren();find('#mcp-status').textContent='正在读取授权';
  }
  async function render(){
    if(!catalogueReady){initCatalogue(find('#api-catalogue'));catalogueReady=true;}
    if(active && owner===getUser()?.id && wasConnected===connected()){controls();return;}
    clear();owner=getUser()?.id;wasConnected=connected();active=true;controls();
    find('#api-base-url').textContent=location.origin+'/api/v1';
    find('#mcp-endpoint').textContent=location.origin+'/mcp';
    find('#api-config-example').textContent=JSON.stringify({mcpServers:{'personal-erp':{type:'http',url:location.origin+'/mcp',headers:{Authorization:'Bearer YOUR_TOKEN'}}}},null,2);
    demoCurl();
    find('[data-api-address=api]').textContent=find('#api-base-url').textContent;
    find('[data-api-address=mcp]').textContent=find('#mcp-endpoint').textContent;
    find('#api-count').textContent=API_DOMAINS.reduce((n,g)=>n+g.resources.reduce((sum,row)=>sum+resourcePaths(row).length,0),API_COMMANDS.length+API_OPERATIONS.length);
    if(!connected()||!owner){find('#mcp-status').textContent='待连接';return;}
    const at=epoch;
    await Promise.all([refresh(),request('/api/v1/catalog').then(c=>{
      if(at!==epoch)return;
      find('#tool-count').textContent=c.mcpTools.length;
      find('#mcp-tool-list').innerHTML=c.mcpTools.map(t=>'<li><code>'+esc(t.name)+'</code><span>'+esc(t.description)+'</span></li>').join('');toolSearch.oninput();
    }).catch(e=>{if(at===epoch)find('#mcp-tool-list').textContent=e.message;})]);
  }
  return {render,clear};
}

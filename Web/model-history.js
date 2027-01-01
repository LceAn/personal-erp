import {activitySearch,activityEmpty,searchRequest} from './activity-tools.js?v=20270101.12';
const stages={capture:'记账提取',workflow:'复合动作拆解',fallback:'备用模型回退',vision:'截图识别',route:'意图识别',analysis:'账本分析',test:'连接测试'};
const channels={web:'网页助手',settings:'设置',mcp:'MCP',telegram:'Telegram',wecom:'企业微信',feishu:'飞书',dingtalk:'钉钉'};
const providers={ollama:'本地 Ollama',openai:'OpenAI',anthropic:'Anthropic',openrouter:'OpenRouter',deepseek:'DeepSeek',compat:'兼容服务'};
const outcomes={recorded:'已入账',pending_confirmation:'待确认',needs_input:'需补充',answered:'已答复',analyzed:'已分析',completed:'已完成',error:'处理失败',help:'使用帮助',permission_required:'权限不足'};
const reasons={cardUnmatched:'卡片尾号尚未匹配',duplicate:'疑似重复流水',ambiguous:'有多个可能账户',unspecified:'需要选择账户',installmentUnlinked:'尚未匹配分期档案'};
const stamp=new Intl.DateTimeFormat('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const status=row=>row.transport==='error'?'模型调用失败':outcomes[row.outcome]||row.outcome||(row.transport==='ok'?'已收到响应':'等待响应');
const duration=ms=>ms==null?'':ms<1000?ms+' ms':(ms/1000).toFixed(1)+' 秒';

function rowHTML(row){
  const problem=row.transport==='error'||['needs_input','error'].includes(row.outcome);
  return `<details class="history-row" data-call="${esc(row.id)}"><summary>
    <span class="history-desc"><b>${esc(row.summary||stages[row.stage])}</b><small>${esc([stamp.format(row.started),stages[row.stage],row.model,duration(row.duration)].filter(Boolean).join(' · '))}</small></span>
    <span class="history-result${problem?' is-error':''}">${esc(status(row))}</span></summary><div class="history-detail"></div></details>`;
}
function bodyBlock(label,body,cut=false,open=false){
  return `<details class="history-body"${open?' open':''}><summary>${esc(label)}${cut?' · 仅保留前 64 KiB':''}</summary><pre>${esc(body||'未收到响应体')}</pre></details>`;
}
function detailHTML(row){
  let content='';
  try{
    const wire=JSON.parse(row.response);
    content=wire?.message?.content||wire?.choices?.[0]?.message?.content||(Array.isArray(wire?.content)?wire.content.filter(block=>block.type==='text').map(block=>block.text).join(''):'');
    if(typeof content==='string'){try{content=JSON.stringify(JSON.parse(content),null,2);}catch{/* Plain text returned by the provider. */}}
  }catch{/* The raw body remains available for malformed responses. */}
  const facts=[['来源',channels[row.channel]||row.channel],['模型服务',providers[row.provider]||row.provider],
    ['模型',row.model],['请求接口',row.endpoint],['HTTP',row.http??'未收到状态码'],['耗时',duration(row.duration)],['处理结果',status(row)],
    ['模型错误',row.transportError],['处理说明',reasons[row.reason]||row.reason],['消息 ID',row.messageId],['关联记录',row.reference]];
  return `<dl class="history-facts">${facts.filter(([,v])=>v!==''&&v!=null).map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    ${row.original?`<p class="history-original">${esc(row.original)}</p>`:''}
    ${content?bodyBlock('模型回复',content,false,true):''}${bodyBlock('原始请求体',row.request,row.requestCut)}${bodyBlock('原始响应体',row.response,row.responseCut)}`;
}

export function createModelHistory({getUser,isReady,onExpired,confirmAction}){
  const root=document.querySelector('#model-history'),el=name=>root.querySelector('[data-history-'+name+']');
  const list=el('list'),note=el('note'),more=el('more'),form=el('form'),feedback=el('feedback');
  let owner='',generation=0,sequence=0,next=null,loadedPrefs=null,mutating=false;
  const search=activitySearch(el('stage').closest('.history-controls'),'搜索模型名称、来源或摘要',()=>{if(owner)load();});
  async function request(path='',options={}){
    const response=await fetch('/api/integrations/model-history'+path,{cache:'no-store',...options});
    if(response.status===401)onExpired();
    const data=await response.json();
    if(!response.ok)throw Error(data.error||'日志请求失败');
    return data;
  }
  function controls(){
    form.querySelectorAll('select,button').forEach(control=>{control.disabled=!loadedPrefs||mutating;});
  }
  async function load(append=false){
    const call=++sequence,page=append?next:null;more.disabled=true;
    if(!append){next=null;list.replaceChildren();more.hidden=true;}
    note.textContent='正在读取…';
    const query=new URLSearchParams({stage:el('stage').value,status:el('status').value});
    if(page)query.set('before',page);
    try{
      const data=search.value?await request('/search',searchRequest(search.value,Object.fromEntries(query))):await request('?'+query);
      if(call!==sequence||!owner)return;
      if(!loadedPrefs){loadedPrefs=data.settings;form.elements.enabled.value=loadedPrefs.enabled?'on':'off';form.elements.days.value=String(loadedPrefs.days);}
      list.insertAdjacentHTML('beforeend',data.items.map(rowHTML).join(''));
      next=data.next;more.hidden=!next;
      note.textContent=list.children.length?'已显示 '+list.children.length+' 条调用。':'';
      if(!list.children.length)list.innerHTML=activityEmpty('models',{filtered:Boolean(search.value||el('stage').value||el('status').value),paused:!loadedPrefs.enabled});
    }catch(err){if(call===sequence)note.textContent=err.message;}
    finally{if(call===sequence){more.disabled=false;controls();}}
  }
  function render(active){
    const user=active&&isReady()?getUser()?.id||'':'';
    if(owner===user){if(active&&!user)note.textContent='连接服务器并登录后即可查看。';return;}
    owner=user;generation++;sequence++;next=null;loadedPrefs=null;mutating=false;
    list.replaceChildren();note.textContent='';feedback.textContent='';more.hidden=true;
    el('stage').value='';el('status').value='';search.reset();form.reset();controls();
    if(owner)load();
  }
  list.addEventListener('click',event=>{
    if(event.target.closest('[data-history-reset]')){
      search.reset();el('stage').value='';el('status').value='';load();
    }
    if(event.target.closest('[data-log-retention]')){
      form.closest('details').open=true;form.elements.enabled.focus();
    }
  });
  list.addEventListener('toggle',async event=>{
    const row=event.target;
    if(!row.matches('details[data-call]')||!row.open||row.dataset.loaded)return;
    const detail=row.querySelector('.history-detail');detail.textContent='正在读取原文…';row.dataset.loaded='true';
    try{const data=await request('/'+row.dataset.call);if(row.isConnected)detail.innerHTML=detailHTML(data);}
    catch(err){if(row.isConnected){detail.textContent=err.message;delete row.dataset.loaded;}}
  },true);
  el('refresh').onclick=()=>{if(owner){loadedPrefs=null;controls();load();}};
  el('stage').onchange=el('status').onchange=()=>{if(owner)load();};
  more.onclick=()=>{if(next)load(true);};
  async function change(clear){
    if(mutating||!owner||!loadedPrefs)return;
    const check=generation,days=Number(form.elements.days.value),enabled=form.elements.enabled.value==='on';
    mutating=true;controls();
    try{
      if(clear||days<loadedPrefs.days){
        const ok=await confirmAction(clear?{title:'清空模型交互日志',text:'删除本账号已经保存的请求和响应。此操作无法撤销。',confirmLabel:'清空日志'}:
          {title:'缩短日志保留期限',text:'超过 '+days+' 天的交互日志将立即删除。',confirmLabel:'应用期限'});
        if(!ok||check!==generation)return;
      }
      if(clear)await request('',{method:'DELETE'});
      else await request('',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({enabled,days})});
      if(check!==generation)return;
      loadedPrefs=null;feedback.textContent=clear?'已清空本账号的模型交互日志。':'留存设置已保存。';await load();
    }catch(err){if(check===generation)feedback.textContent=err.message;}
    finally{if(check===generation){mutating=false;controls();}}
  }
  form.onsubmit=e=>{e.preventDefault();change(false);};el('clear').onclick=()=>change(true);
  controls();return {render};
}

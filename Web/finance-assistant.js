import { captureReviewBody,captureReviewFields,cardReferenceLabel } from './chat-activity.js?v=20261208.12';
import { WORKSPACE_VIEWS, workspaceHash } from './workspace.js?v=20261208.12';
import { uiIcon } from './icons.js?v=20261208.12';

const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),value=>value.toString(16).padStart(2,'0')).join('');
const money=new Intl.NumberFormat('zh-CN',{style:'currency',currency:'CNY'});
const sourceLabels={logs:'查看流水',assets:'查看资产',budget:'查看预算',notifications:'查看待办',travel:'查看行程'};

function sourceRoute(source){
  if(!source||!Object.hasOwn(WORKSPACE_VIEWS,source.view)||source.view==='admin')return '';
  return workspaceHash(source.view,{month:source.month,tab:source.tab,section:source.section,from:source.from,to:source.to,days:source.days?.join(',')});
}

function sourceHTML(source){
  const route=sourceRoute(source);
  if(!route)return '';
  return `<a class="assistant-source" href="${esc(route)}" aria-label="${esc(source.label)}">${uiIcon('file')}<span class="assistant-source-label">${esc(source.label)}</span><span class="assistant-source-compact" aria-hidden="true">${esc(sourceLabels[source.view]||source.label)}</span>${uiIcon('outgoing')}</a>`;
}

function formatReportDates(value){
  let prefix='';
  return value.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/gu,(_,year,month,day)=>{
    const next=year+'-'+month;
    const label=prefix===next?`${Number(day)} 日`:`${year} 年 ${Number(month)} 月 ${Number(day)} 日`;
    prefix=next;
    return label;
  });
}

function breakdownHTML(group,index){
  const values=group.rows.map(row=>{
    const amount=String(row.value).trim();
    return /^[-−+]?\s*[¥￥]\s*[\d,.]+$/u.test(amount)?Number(amount.replace('−','-').replace(/[^\d.+-]/gu,'')):0;
  });
  const scale=Math.max(0,...values.map(value=>Math.abs(value)));
  const rows=group.rows.map((row,i)=>{
    const width=scale?Math.round(Math.abs(values[i])/scale*100):0;
    const meter=width?`<span class="assistant-breakdown-meter ${values[i]<0?'is-negative':''}" aria-hidden="true"><i style="--meter-width:${width}%"></i></span>`:'';
    return `<div><dt>${esc(row.label)}</dt><dd>${esc(row.value)}</dd>${meter}</div>`;
  }).join('');
  return `<section><h4>${uiIcon(index?'chart':'calendar')}${esc(group.label)}</h4><dl>${rows}</dl></section>`;
}

function resultRowHTML(row){
  const detail=[row.date,row.detail||row.subtitle].filter(Boolean).join(' · ');
  const label=`<span class="assistant-row-copy"><strong>${esc(row.title)}</strong>${detail?`<small>${esc(detail)}</small>`:''}</span><b>${esc(row.value)}</b>`;
  const route=sourceRoute(row.source);
  if(route)return `<a class="assistant-result-row" href="${esc(route)}">${label}${uiIcon('chevron')}</a>`;
  return row.id?`<button type="button" class="assistant-result-row" data-assistant-open="${esc(row.id)}">${label}${uiIcon('chevron')}</button>`:
    `<div class="assistant-result-row">${label}</div>`;
}

function reportProvenanceHTML(provenance){
  if(provenance?.kind==='workspace')return `<div class="assistant-provenance"><span class="assistant-origin">${uiIcon('file')}工作台档案</span></div>`;
  if(provenance?.kind!=='ledger')return '';
  return `<div class="assistant-provenance"><span class="assistant-origin" title="金额汇总来自已登记流水与档案">${uiIcon('file')}账本数据</span>${provenance.routedBy==='ai'?'<span class="assistant-routing" title="模型识别了问题，金额由账本计算">AI 理解问题</span>':''}</div>`;
}

const modelName=model=>{
  const qwen=model?.match(/qwen\s*([\d.]+)/iu)?.[1];
  const size=model?.match(/[-:](\d+(?:\.\d+)?b)\b/iu)?.[1];
  return qwen?['Qwen '+qwen,size?.toUpperCase()].filter(Boolean).join(' '):model?.split('/').at(-1)||'AI 模型';
};

function analysisHTML(result){
  const model=result.provenance.model;
  const items=result.findings.map(finding=>`<li><p>${esc(finding.text)}</p><dl class="assistant-evidence">${finding.evidence.map(({label,value})=>`<div><dt>${esc(formatReportDates(label))}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl></li>`).join('');
  return `<header><h4>${uiIcon('sparkles')}AI 分析</h4><span class="assistant-analysis-model" title="${esc(model.id)}">${model.location==='local'?'本地':'云端'} · ${esc(modelName(model.id))}</span></header>
    ${result.summary?`<p class="assistant-analysis-summary">${esc(result.summary)}</p>`:''}<ul class="assistant-analysis-findings">${items}</ul>
    ${result.checks.length?`<section class="assistant-analysis-checks"><h4>接下来可核对</h4><ul>${result.checks.map(text=>`<li>${esc(text)}</li>`).join('')}</ul></section>`:''}`;
}

function reportHTML(reply){
  const summary=reply.metrics.map(item=>`<div><dt>${esc(item.label)}</dt><dd>${esc(item.value)}</dd></div>`).join('');
  const rows=reply.rows.map(resultRowHTML);
  const breakdowns=(reply.breakdowns||[]).map(breakdownHTML).join('');
  const followUps=(reply.followUps||[]).map(text=>`<button type="button" data-assistant-prompt="${esc(text)}">${esc(text)}${uiIcon('send')}</button>`).join('');
  const dateAt=breakdowns?reply.title.lastIndexOf(' · '):-1;
  const heading=dateAt<0?reply.title:reply.title.slice(0,dateAt);
  const dates=dateAt<0?'':reply.title.slice(dateAt+3);
  const previewRows=rows.slice(0,3).join('');
  const remainder=rows.slice(3);
  const analysisId=reply.analysis?.id;
  const analysisButton=analysisId?`<button type="button" class="assistant-analyze-button" data-assistant-analyze="${esc(analysisId)}" aria-expanded="false" aria-controls="assistant-analysis-${esc(analysisId)}">${uiIcon('sparkles')}<span>AI 分析</span></button>`:'';
  return `<div class="assistant-report">
    <header class="assistant-report-header"><span class="assistant-report-icon">${uiIcon(breakdowns?'chart':'file')}</span><div><h3>${esc(heading)}</h3><div class="assistant-report-meta">${dates?`<p>${esc(formatReportDates(dates))}</p>`:''}${reportProvenanceHTML(reply.provenance)}</div></div>${sourceHTML(reply.source)}</header>
    ${summary?`<dl class="assistant-metrics">${summary}</dl>`:''}
    ${followUps||analysisButton?`<div class="assistant-followups" aria-label="操作">${analysisButton}${followUps}</div>`:''}
    ${analysisId?`<section class="assistant-analysis-panel" id="assistant-analysis-${esc(analysisId)}" aria-label="AI 分析结果" aria-live="polite" hidden></section>`:''}
    ${breakdowns?`<div class="assistant-breakdowns">${breakdowns}</div>`:''}
    ${rows.length?`<section class="assistant-result-list">${reply.detailLabel?`<h4>${esc(reply.detailLabel)}</h4>`:''}<div class="assistant-results">${previewRows}</div>${remainder.length?`<details class="assistant-result-more"><summary>展开其余 ${remainder.length} 条${uiIcon('expand')}</summary><div>${remainder.join('')}</div></details>`:''}</section>`:''}
    ${reply.note?`<p class="assistant-note">${esc(reply.note)}</p>`:''}
  </div>`;
}

function replyHTML(reply,accounts,readOnly){
  if(reply.status==='answered')return reportHTML(reply);
  const draft=reply.preview;
  const source=draft||reply.recognition;
  const sourceName=source?.parser==='ollama'?'本地 AI':source?.parser==='cloud'?'云端 AI':'';
  const sourceLabel=sourceName?sourceName+(source.inference==='unavailable'?' 连接未完成':' 解析')+(source.model?' · '+modelName(source.model):''):'规则解析';
  const captureOrigin=source?.parser?`<span class="assistant-capture-origin" title="${esc(source.model||sourceLabel)}">${esc(sourceLabel)}</span>`:'';
  const installment=draft?.cardInstallmentTerms?`<div><dt>信用卡分期</dt><dd>${esc(draft.cardInstallmentTerms)} 期 · ${reply.status==='recorded'?'已登记':'待登记'}</dd></div>`:'';
  const rule=draft?.classificationRule?`<p class="assistant-note">命中分类规则「${esc(draft.classificationRule)}」。</p>`:'';
  const purchase=draft?.purchase;
  const follow=purchase?.status==='review'?'<p class="assistant-note">已找到多个可能相关的档案，请核对后关联。</p>':
    purchase?.kind==='possession'?'<a class="link-button" href="#assets?tab=possessions">查看已登记的实物 →</a>':
    purchase?.kind==='membership'?`<p class="assistant-note">已登记会员${purchase.validUntil?` · ${purchase.estimated?'预计':'有效'}至 ${esc(purchase.validUntil)}`:''}</p><a class="link-button" href="#digital?tab=subscriptions">查看虚拟资产 →</a>`:'';
  const facts=draft?`<dl class="capture-facts"><div><dt>账户</dt><dd>${esc(draft.cardRef?cardReferenceLabel(draft.cardRef):draft.account||(reply.requiresAccount?'待核对':'—'))}</dd></div>${draft.merchant?`<div><dt>商户</dt><dd>${esc(draft.merchant)}</dd></div>`:''}<div><dt>分类</dt><dd>${esc(draft.category)}</dd></div><div><dt>日期</dt><dd>${esc(draft.date)}</dd></div>${installment}</dl>${rule}${draft.commitment?`<p class="assistant-note">对应周期档案 ${esc(draft.commitment)}</p>`:''}`:'';
  const heading=draft?`<div class="capture-heading"><h3>${esc(draft.title)}</h3><strong class="${draft.kind==='income'?'tone-green':'tone-red'}">${draft.kind==='income'?'+':'−'}${money.format(draft.amount)}</strong></div>`:'';
  if(reply.status==='pending_confirmation'&&draft){
    const {html,hasAccounts}=captureReviewFields(draft,accounts,{requiresAccount:reply.requiresAccount,reason:reply.reason});
    const operation=readOnly?'':`<form class="chat-review-form" data-assistant-review="${esc(reply.confirmationId)}">
      ${html}<button class="primary-button" type="submit"${hasAccounts?'':' disabled'}>确认入账</button><button class="link-button" type="button" data-assistant-cancel>取消</button></form>`;
    const reason=reply.reason==='cardUnmatched'?'商品和金额已识别。账本中还没有匹配该尾号的卡片，请核对实际使用的账户。':reply.reason==='duplicate'?'同日已有同账户、同用途和同金额的记录，请核对是否是另一笔。':
      reply.reason==='installmentExisting'?'账本中已有对应消费。确认后会在原流水登记分期。':
      reply.reason==='installmentUnlinked'?'未找到对应的周期分期。若这是单独的一笔分期支出，可确认入账。花呗或信用卡账单还款请使用对应的还款记录。':
      reply.requiresAccount?'请核对实际扣款或收款账户。':draft.parser==='template'?'由规则整理的草稿，请核对后入账。':'核对后确认入账。';
    return `<div class="assistant-capture"><div class="assistant-capture-meta"><p class="capture-status">待确认</p>${captureOrigin}</div>${heading}${facts}<p class="assistant-note">${reason}</p>
      ${operation}<p data-assistant-review-status class="assistant-note" role="status"></p></div>`;
  }
  if(reply.status==='recorded')return `<div class="assistant-capture"><div class="assistant-capture-meta"><p class="capture-status is-recorded">${reply.duplicate?'已处理过':reply.operation==='auto'?'已自动入账':'已入账'}</p>${captureOrigin}</div>${heading}${facts}<div class="assistant-receipt-actions"><button type="button" class="assistant-source" data-assistant-open="${esc(reply.id)}">${uiIcon('file')}<span>查看流水</span>${uiIcon('outgoing')}</button>${installment?'<a class="link-button" href="#cards-billing?section=installments">查看分期明细 →</a>':''}</div>${follow}</div>`;
  if(reply.status==='cancelled')return '<p>这笔待确认记录已取消。</p>';
  return `${captureOrigin}<p>${esc(reply.text||reply.error||'请补充具体问题。')}</p>`;
}

export function createFinanceAssistantUI({getState,getUser,getContext,isReady,onExpired,onOpen,onRecorded,onActivity}){
  const $=selector=>document.querySelector(selector);
  const root=$('.finance-assistant'),input=$('#assistant-input'),composer=$('#assistant-form'),thread=$('#assistant-thread');
  const scroll=$('#assistant-scroll'),status=$('#assistant-status'),send=$('#assistant-send');
  const tools=$('#assistant-tools');
  const pageHome=root.parentElement,dock=$('#assistant-dock'),launcher=$('#assistant-launcher');
  const close=$('#assistant-close'),expand=$('#assistant-expand'),viewport=window.visualViewport;
  for(const icon of document.querySelectorAll('[data-assistant-icon]'))icon.innerHTML=uiIcon(icon.dataset.assistantIcon);
  $('.assistant-tools-jump').addEventListener('click',()=>{
    tools.focus({preventScroll:true});
    tools.scrollIntoView({block:'start'});
  });
  let actor='',modelOwner='',generation=0,conversationId=uid(),active=false,pending=false,fullPage=false,dockOpen=false;
  const cloudChoices=new WeakMap();
  const showEnd=()=>{scroll.scrollTop=scroll.scrollHeight;};
  function showReply(bubble){
    if(bubble.offsetHeight>scroll.clientHeight&&scroll.clientHeight>0){
      scroll.scrollTop+=bubble.getBoundingClientRect().top-scroll.getBoundingClientRect().top-8;
    }else showEnd();
  }
  async function refreshModel(id){
    const label=$('#assistant-model-label');
    label.textContent='查看当前配置';
    label.closest('button').removeAttribute('title');
    try{
      const response=await fetch('/api/integrations/message-settings');
      if(!response.ok)return;
      const {model,parser}=await response.json();
      if(active&&actor===id){
        label.textContent=model?`${parser==='cloud'?'云端':'本地'} · ${modelName(model)}`:'规则解析';
        if(model)label.closest('button').title=model;
      }
    }catch{/* The model settings button remains available. */}
  }
  function sync(){
    const available=active&&Boolean(actor)&&isReady();
    input.disabled=!available;
    send.disabled=!available||pending||!input.value.trim();
    status.dataset.state=!available?'unavailable':pending?'pending':'ready';
    status.textContent=!available?'连接服务器并登录后即可使用。':pending?'正在处理…':'Enter 发送 · Shift+Enter 换行';
  }
  function fitInput(){
    input.style.height='';
    input.style.height=Math.min(112,input.scrollHeight)+'px';
  }
  function reset(){
    generation++;
    conversationId=uid();
    pending=false;
    input.value='';
    fitInput();
    thread.replaceChildren();
    $('#assistant-empty').hidden=false;
    sync();
  }
  function adjustDock(){
    if(!viewport||!dockOpen)return;
    dock.style.setProperty('--assistant-keyboard', Math.max(0,window.innerHeight-viewport.height-viewport.offsetTop)+'px');
  }
  function render(visible){
    fullPage=visible;
    const id=getUser()?.id||'';
    const changed=actor!==id,showLauncher=Boolean(id)&&!fullPage&&!document.body.classList.contains('auth-active');
    if(changed||!showLauncher)dockOpen=false;
    const target=dockOpen?dock:pageHome;
    if(root.parentElement!==target)target.prepend(root);
    launcher.hidden=!showLauncher;
    launcher.setAttribute('aria-expanded',String(dockOpen));
    launcher.setAttribute('aria-label',dockOpen?'关闭工作台助手':'打开工作台助手');
    dock.hidden=!dockOpen;
    close.hidden=expand.hidden=!dockOpen;
    active=fullPage||dockOpen;
    adjustDock();
    if(changed){actor=id;reset();}
    else sync();
    if(!active||!isReady())modelOwner='';
    else if(id&&modelOwner!==id){modelOwner=id;refreshModel(id);}
  }
  function dismiss({focus=true}={}){
    if(!dockOpen)return;
    dockOpen=false;
    render(fullPage);
    if(focus&&!launcher.hidden)launcher.focus({preventScroll:true});
  }
  launcher.addEventListener('click',()=>{
    if(dockOpen){dismiss();return;}
    if(launcher.hidden)return;
    dockOpen=true;
    render(false);
    close.focus({preventScroll:true});
    showEnd();
  });
  close.addEventListener('click',()=>dismiss());
  dock.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||event.defaultPrevented)return;
    event.preventDefault();event.stopPropagation();dismiss();
  });
  viewport?.addEventListener('resize',adjustDock);
  viewport?.addEventListener('scroll',adjustDock);
  async function api(path,body){
    const response=await fetch('/api/integrations/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
    if(response.status===401)onExpired();
    const data=await response.json();
    if(!response.ok)throw Error(data.error||'请求失败');
    return data;
  }
  function showAnalysis(panel){
    if(!active)return;
    const visible=scroll.getBoundingClientRect();
    const bounds=panel.getBoundingClientRect();
    if(bounds.top>visible.bottom-64||bounds.top<visible.top)scroll.scrollTop+=bounds.top-visible.top-10;
  }
  async function analyze(button,{cloudModel}={}){
    if(!active||!isReady()||button.disabled)return;
    const panel=document.getElementById(button.getAttribute('aria-controls'));
    const caption=button.querySelector('span');
    if(panel.dataset.status==='analyzed'){
      panel.hidden=!panel.hidden;
      button.setAttribute('aria-expanded',String(!panel.hidden));
      caption.textContent=panel.hidden?'查看 AI 分析':'收起 AI 分析';
      if(!panel.hidden)showAnalysis(panel);
      return;
    }
    const pass=generation;
    button.disabled=true;
    button.setAttribute('aria-expanded','true');
    caption.textContent='分析中';
    panel.hidden=false;
    panel.dataset.status='loading';
    panel.setAttribute('aria-busy','true');
    panel.innerHTML='<p class="assistant-thinking"><span aria-hidden="true"><i></i><i></i><i></i></span>正在用当前模型分析这条账本结果…</p>';
    showAnalysis(panel);
    try{
      const result=await api('assistant/analysis',{id:button.dataset.assistantAnalyze,cloudModel});
      if(pass!==generation)return;
      panel.dataset.status=result.status;
      if(result.status==='analyzed'){
        panel.innerHTML=analysisHTML(result);
        caption.textContent='收起 AI 分析';
      }else{
        caption.textContent='AI 分析';
        if(result.status==='cloud_confirmation'){
          cloudChoices.set(panel,result.model);
          panel.innerHTML=`<header><h4>${uiIcon('sparkles')}使用云端模型</h4></header><p>这条结果中的金额、日期和分类摘要将发送给 ${esc(result.model.label)} 的 ${esc(modelName(result.model.id))}。</p><button class="secondary-button" type="button" data-assistant-analysis-cloud>发送汇总并分析</button>`;
        }else{
          panel.innerHTML=`<header><h4>${uiIcon('sparkles')}AI 模型待配置</h4></header><p>${esc(result.text)}</p><button class="secondary-button" type="button" data-settings-tab="integrations" data-settings-section="models">打开模型设置</button>`;
        }
      }
    }catch(error){
      if(pass!==generation)return;
      panel.dataset.status='error';
      caption.textContent='重试 AI 分析';
      panel.innerHTML=`<header><h4>${uiIcon('sparkles')}暂未完成分析</h4></header><p>${esc(error.message)}</p><button class="secondary-button" type="button" data-assistant-analysis-retry>重试分析</button>`;
    }finally{
      if(pass===generation){button.disabled=false;panel.removeAttribute('aria-busy');}
    }
  }
  async function run(request,bubble){
    const pass=generation;
    pending=true;sync();
    bubble.innerHTML='<p class="assistant-thinking"><span aria-hidden="true"><i></i><i></i><i></i></span>正在处理你的消息…</p>';
    showEnd();
    try{
      const reply=await api('assistant',request);
      if(pass===generation){
        bubble.innerHTML=replyHTML(reply,getState().accounts,getUser()?.sharedRole==='read');
        if(reply.status==='recorded')onRecorded?.(reply.id);
        if(['recorded','pending_confirmation'].includes(reply.status))onActivity?.();
        if(reply.status==='needs_input'&&reply.field==='model'){
          const retry=document.createElement('button');retry.type='button';retry.className='link-button';retry.textContent='重试这条消息';
          retry.addEventListener('click',()=>{if(!pending&&isReady())run(request,bubble);});
          bubble.append(retry);
        }
      }
    }catch(error){
      if(pass!==generation)return;
      bubble.innerHTML=`<p>${esc(error.message)}</p><button class="link-button" type="button">重试这条消息</button>`;
      bubble.querySelector('button').addEventListener('click',()=>{if(!pending&&isReady())run(request,bubble);});
    }finally{
      if(pass===generation){pending=false;sync();if(active)showReply(bubble);}
    }
  }
  composer.addEventListener('submit',event=>{
    event.preventDefault();
    const text=input.value.trim();
    if(!text||input.disabled||pending)return;
    input.value='';
    fitInput();
    $('#assistant-empty').hidden=true;
    const user=document.createElement('p');user.className='assistant-user';user.textContent=text;
    const bubble=document.createElement('article');bubble.className='assistant-reply';
    thread.append(user,bubble);
    const context=getContext();
    run({text,messageId:uid(),conversationId,messageAt:new Date().toISOString(),contextView:context.view,contextTab:context.tab},bubble);
    if(window.matchMedia('(pointer: coarse)').matches)input.blur();
    else input.focus({preventScroll:true});
  });
  input.addEventListener('input',()=>{fitInput();sync();});
  input.addEventListener('keydown',event=>{
    if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){
      event.preventDefault();
      composer.requestSubmit();
    }
  });
  root.addEventListener('click',event=>{
    const example=event.target.closest('[data-assistant-prompt]');
    if(example&&!input.disabled&&!pending){input.value=example.dataset.assistantPrompt;composer.requestSubmit();}
  });
  $('#assistant-new').addEventListener('click',()=>{reset();if(!input.disabled)input.focus();});
  async function review(form,action){
    const pass=generation;
    const controls=[...form.querySelectorAll('button:not(:disabled)')];
    controls.forEach(button=>{button.disabled=true;});
    const bubble=form.closest('.assistant-reply');
    const feedback=bubble.querySelector('[data-assistant-review-status]');
    try{
      const result=await api('message-log/'+encodeURIComponent(form.dataset.assistantReview),captureReviewBody(form,action));
      if(pass===generation){
        bubble.innerHTML=replyHTML(result,getState().accounts,false);
        if(result.status==='recorded')onRecorded?.(result.id);
        onActivity?.();
      }
    }catch(error){
      if(pass===generation)feedback.textContent=error.message;
    }finally{controls.forEach(button=>{button.disabled=false;});}
  }
  thread.addEventListener('submit',event=>{
    const form=event.target.closest('[data-assistant-review]');
    if(form){event.preventDefault();review(form,'confirm');}
  });
  thread.addEventListener('click',event=>{
    if(event.target.closest('a[href^="#"]'))dismiss({focus:false});
    const cancel=event.target.closest('[data-assistant-cancel]');
    const open=event.target.closest('[data-assistant-open]');
    const analysisButton=event.target.closest('[data-assistant-analyze]');
    const analysisAction=event.target.closest('[data-assistant-analysis-cloud],[data-assistant-analysis-retry]');
    if(cancel)review(cancel.closest('form'),'cancel');
    else if(open)onOpen(open.dataset.assistantOpen);
    else if(analysisButton)analyze(analysisButton);
    else if(analysisAction){
      const panel=analysisAction.closest('.assistant-analysis-panel');
      const button=analysisAction.closest('.assistant-report').querySelector('[data-assistant-analyze]');
      const cloudModel=analysisAction.hasAttribute('data-assistant-analysis-cloud')?cloudChoices.get(panel):null;
      analyze(button,{cloudModel});
    }
  });
  return {render,reset};
}

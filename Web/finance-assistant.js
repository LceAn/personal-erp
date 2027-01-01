import {toEnglish} from './ui-copy.js?v=20270101.12';
import { captureReviewBody,captureReviewFields,cardReferenceLabel } from './chat-activity.js?v=20270101.12';
import { WORKSPACE_VIEWS, workspaceHash } from './workspace.js?v=20270101.12';
import { uiIcon } from './icons.js?v=20270101.12';
import { mountCube } from './assistant-cube.js?v=20270101.12';
import { createCompanion } from './companion.js?v=20270101.12';
import { calm, rollText } from './motion.js?v=20270101.12';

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

// 同一份汇总里各项占多少，用底色长短表示；带日期的是逐笔记录，不比大小。
export function rowShares(rows){
  const values=rows.map(row=>row.date?0:Number(String(row.value??'').replace(/[−–]/g,'-').replace(/[^\d.-]/g,''))||0);
  if(rows.length<2||values.some(value=>value<=0)||!rows.every(row=>/[¥￥]/.test(String(row.value))))return rows.map(()=>0);
  const top=Math.max(...values);return values.map(value=>Math.max(2,Math.round(value/top*100)));
}

function resultRowHTML(row,share=0){
  const detail=[row.date,row.detail||row.subtitle].filter(Boolean).join(' · ');
  const label=`<span class="assistant-row-copy"><strong>${esc(row.title)}</strong>${detail?`<small>${esc(detail)}</small>`:''}</span><b>${esc(row.value)}</b>`;
  const route=sourceRoute(row.source),bar=share?` style="--share:${share}%"`:'';
  if(route)return `<a class="assistant-result-row"${bar} href="${esc(route)}">${label}${uiIcon('chevron')}</a>`;
  return row.id?`<button type="button" class="assistant-result-row"${bar} data-assistant-open="${esc(row.id)}">${label}${uiIcon('chevron')}</button>`:
    `<div class="assistant-result-row"${bar}>${label}</div>`;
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
  const shares=rowShares(reply.rows),rows=reply.rows.map((row,i)=>resultRowHTML(row,shares[i]));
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
  const follow=draft?.mealCharge||draft?.mealSpend?'<a class="link-button" href="#payment-meal">查看饭卡余额与押金</a>':purchase?.status==='review'?'<p class="assistant-note">已找到多个可能相关的档案，请核对后关联。</p>':
    purchase?.kind==='possession'?'<a class="link-button" href="#assets?tab=possessions">查看已登记的实物</a>':
    purchase?.kind==='membership'?`<p class="assistant-note">已登记会员${purchase.validUntil?` · ${purchase.estimated?'预计':'有效'}至 ${esc(purchase.validUntil)}`:''}</p><a class="link-button" href="#digital?tab=subscriptions">查看虚拟资产</a>`:'';
  const facts=draft?`<dl class="capture-facts"><div><dt>${draft.mealCharge?'充值来源':draft.kind==='income'?'收款账户':'付款账户'}</dt><dd>${esc(draft.cardRef?cardReferenceLabel(draft.cardRef):draft.account||(reply.requiresAccount?'待核对':'—'))}</dd></div>${draft.merchant?`<div><dt>商户</dt><dd>${esc(draft.merchant)}</dd></div>`:''}<div><dt>分类</dt><dd>${esc(draft.category)}</dd></div><div><dt>日期</dt><dd>${esc(draft.date)}</dd></div>${installment}</dl>${rule}${draft.commitment?`<p class="assistant-note">对应周期档案 ${esc(draft.commitment)}</p>`:''}`:'';
  const heading=draft?`<div class="capture-heading"><h3>${esc(draft.title)}</h3><strong class="${draft.mealCharge?'':draft.kind==='income'?'tone-green':'tone-red'}">${draft.mealCharge?'转入 ':draft.kind==='income'?'+':'−'}${money.format(draft.amount)}</strong></div>`:'';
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
  if(reply.status==='recorded')return `<div class="assistant-capture"><div class="assistant-capture-meta"><p class="capture-status is-recorded">${reply.duplicate?'已处理过':reply.operation==='auto'?'已自动入账':'已入账'}</p>${captureOrigin}</div>${heading}${facts}<div class="assistant-receipt-actions"><button type="button" class="assistant-source" data-assistant-open="${esc(reply.id)}">${uiIcon('file')}<span>查看流水</span>${uiIcon('outgoing')}</button>${installment?'<a class="link-button" href="#cards-billing?section=installments">查看分期明细</a>':''}</div>${follow}</div>`;
  if(reply.status==='cancelled')return '<p>这笔待确认记录已取消。</p>';
  return `${captureOrigin}<p>${esc(reply.text||reply.error||'请补充具体问题。')}</p>`;
}

// 输入「/」时的快捷指令：send 直接问，fill 先放进输入框让用户改，go 打开页面。
const COMMANDS=[
  {label:'记支出',hint:'午餐 36 元',icon:'outgoing',fill:'午餐 36 元'},{label:'记收入',hint:'收到工资 18000 元',icon:'incoming',fill:'收到工资 18000 元'},
  {label:'今天做什么',hint:'要办的和要留意的',icon:'target',send:'今天有什么要做的？'},{label:'加待办',hint:'提醒我周五交电费',icon:'bell',fill:'提醒我'},{label:'本月支出',hint:'按分类汇总',icon:'chart',send:'这个月花了多少钱？'},{label:'还款与续费',hint:'接下来要付的',icon:'calendar',send:'未来有哪些还款和续费？'},
  {label:'旅行计划',hint:'地点和日期',icon:'travel',send:'有哪些旅行计划？'},{label:'正在读的书',hint:'阅读进度',icon:'book',send:'我正在读哪些书？'},
  {label:'记账日志',hint:'核对待确认的',icon:'file',go:'#activity?tab=entries'},{label:'AI 模型',hint:'查看和切换',icon:'chip',go:'#settings?tab=integrations&section=models'},
];
export function matchCommands(text){
  if(!text.startsWith('/'))return [];
  const key=text.slice(1).normalize('NFKC').trim().toLowerCase();
  return COMMANDS.filter(item=>!key||[item.label,item.hint,toEnglish(item.label),toEnglish(item.hint)]
    .some(name=>name.toLowerCase().includes(key)));
}
// 开源的 AutoAnimate（MIT）：消息增减时其余内容自动让位。取不到时照常使用，只是少了这段动画。
const smooth=node=>{if(!calm())import('./vendor/auto-animate.js?v=20270101.12').then(module=>module.default(node,{duration:260,easing:'cubic-bezier(.16,1,.3,1)'})).catch(()=>{});};

export function createFinanceAssistantUI({getState,getUser,getContext,isReady,onExpired,onOpen,onRecorded,onActivity,commit,notify}){
  const $=selector=>document.querySelector(selector);
  const root=$('.finance-assistant'),input=$('#assistant-input'),composer=$('#assistant-form'),thread=$('#assistant-thread');
  const scroll=$('#assistant-scroll'),status=$('#assistant-status'),send=$('#assistant-send'),stop=$('#assistant-stop');
  const pageHome=root.parentElement,dock=$('#assistant-dock'),launcher=$('#assistant-launcher');
  const close=$('#assistant-close'),expand=$('#assistant-expand'),viewport=window.visualViewport;
  for(const icon of document.querySelectorAll('[data-assistant-icon]'))icon.innerHTML=uiIcon(icon.dataset.assistantIcon);
  // 窄屏时工作台收成一张从右侧滑出的纸，宽屏一直在对话旁边。
  const desk=$('#companion-desk'),toolsJump=$('.assistant-tools-jump');
  const closeTools=()=>{desk.classList.remove('is-open');toolsJump.setAttribute('aria-expanded','false');};
  toolsJump.setAttribute('aria-expanded','false');
  toolsJump.addEventListener('click',()=>{const open=desk.classList.toggle('is-open');toolsJump.setAttribute('aria-expanded',String(open));if(open)desk.querySelector('[aria-selected=true]')?.focus({preventScroll:true});});
  document.addEventListener('click',event=>{if(desk.classList.contains('is-open')&&event.isTrusted&&event.target.isConnected&&!event.target.closest('#companion-desk,.assistant-tools-jump,[data-desk-open]'))closeTools();});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&desk.classList.contains('is-open'))closeTools();});
  const companion=createCompanion({getState,getUser,isReady,onExpired,commit,notify,onTurns:drawTurns});
  let actor='',modelOwner='',generation=0,conversationId=uid(),active=false,pending=false,fullPage=false,dockOpen=false,controller=null;
  const cloudChoices=new WeakMap();
  const cubeBox=$('#assistant-cube'),cubeHome=$('#assistant-cube-home'),cubeSeat=$('#assistant-cube-seat'),commands=$('#assistant-commands'),latest=$('#assistant-latest');
  let cube=null,cubeTried=false,choice=0;
  const slide=(node,from,ms=620)=>{const to=node.getBoundingClientRect();if(calm()||!from.width||!to.width)return;const dx=from.left+from.width/2-to.left-to.width/2,dy=from.top+from.height/2-to.top-to.height/2;if(Math.abs(dx)+Math.abs(dy)<2)return;node.animate([{transform:`translate(${dx}px,${dy}px) scale(${Math.min(5,from.width/to.width)})`},{transform:'none'}],{duration:ms,easing:'cubic-bezier(.16,1,.3,1)'});};
  // 空白时输入框在正中；开始对话后滑到底部，方块缩进输入框旁边。
  function setBlank(blank){
    if(root.classList.contains('is-blank')===blank)return;
    const box=composer.getBoundingClientRect(),block=cubeBox.getBoundingClientRect(),was=root.classList.length&&box.width;
    root.classList.toggle('is-blank',blank);$('#assistant-empty').hidden=!blank;(blank?cubeHome:cubeSeat).append(cubeBox);
    if(was){const now=composer.getBoundingClientRect(),dy=box.top-now.top;if(!calm()&&Math.abs(dy)>2)composer.animate([{transform:`translateY(${dy}px)`},{transform:'none'}],{duration:560,easing:'cubic-bezier(.16,1,.3,1)'});slide(cubeBox,block);}
    cube?.fit();
  }
  // 服务器上保留的对话，换设备也能接着说。
  function drawTurns(turns){
    if(pending)return;thread.replaceChildren();let day='';
    for(const turn of turns){
      const on=new Date(turn.at).toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric'});
      if(on!==day){day=on;const mark=document.createElement('time');mark.className='assistant-day';mark.textContent=on;thread.append(mark);}
      if(turn.role==='me'){const user=document.createElement('p');user.className='assistant-user';user.textContent=turn.text;attachCopy(user,{inline:true});thread.append(user);continue;}
      const bubble=document.createElement('article');bubble.className='assistant-reply';bubble.innerHTML=turnBody(turn,true);attachCopy(bubble);thread.append(bubble);
    }
    setBlank(!turns.length);if(active)requestAnimationFrame(()=>{scroll.scrollTop=turns.length?scroll.scrollHeight:0;});
  }
  // 重新打开时，过去的待确认记账只显示结果，操作统一去记账日志核对，避免对着旧状态再点一次。
  const turnBody=(turn,past=false)=>turn.via==='ledger'?replyHTML(turn.report,getState().accounts,past||getUser()?.sharedRole==='read')+(past&&turn.report.status==='pending_confirmation'?'<a class="link-button" href="#activity?tab=entries">去记账日志核对</a>':''):companion.render(turn);
  function drawCommands(){
    const rows=matchCommands(input.value);commands.hidden=!rows.length;input.setAttribute('aria-expanded',String(rows.length>0));if(!rows.length)return;
    choice=Math.max(0,Math.min(choice,rows.length-1));commands.innerHTML=rows.map((row,i)=>`<button type="button" role="option" id="assistant-command-${i}" aria-selected="${i===choice}" data-assistant-command="${COMMANDS.indexOf(row)}">${uiIcon(row.icon)}<strong>${row.label}</strong><small>${row.hint}</small></button>`).join('');input.setAttribute('aria-activedescendant','assistant-command-'+choice);
  }
  function runCommand(item){
    commands.hidden=true;choice=0;
    if(item.go){input.value='';fitInput();sync();dismiss({focus:false});location.hash=item.go;return;}
    input.value=item.fill||item.send;fitInput();sync();input.focus({preventScroll:true});
    if(item.fill){const at=item.fill.search(/\d/);input.setSelectionRange(at<0?0:0,item.fill.length);}else composer.requestSubmit();
  }
  // 回答分块落下，数字滚动，占比条从零长出来。
  function reveal(bubble){
    if(calm())return;const report=bubble.querySelector('.assistant-report,.assistant-capture'),parts=report?[...report.children]:[...bubble.children];
    parts.filter(node=>!node.hidden).forEach((node,i)=>node.animate([{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'none'}],{duration:460,delay:i*75,easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'}));
    bubble.querySelectorAll('.assistant-metrics dd,.capture-heading strong').forEach(node=>rollText(node));
    bubble.querySelectorAll('.assistant-breakdown-meter i').forEach((node,i)=>node.animate([{transform:'scaleX(0)'},{transform:'none'}],{duration:700,delay:260+i*45,easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'}));
    bubble.querySelectorAll('.assistant-result-row').forEach((node,i)=>node.animate([{opacity:0,transform:'translateX(-12px)'},{opacity:1,transform:'none'}],{duration:380,delay:300+i*55,easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'}));
  }
  const showEnd=()=>{scroll.scrollTop=scroll.scrollHeight;};
  function showReply(bubble){
    // 问题和回答一起露出来，长回答从问题那一行开始看。
    const asked=bubble.previousElementSibling||bubble;
    if(bubble.getBoundingClientRect().bottom-asked.getBoundingClientRect().top>scroll.clientHeight&&scroll.clientHeight>0){
      scroll.scrollTop+=asked.getBoundingClientRect().top-scroll.getBoundingClientRect().top-22;
    }else showEnd();
  }
  function sync(){
    const available=active&&Boolean(actor)&&isReady();
    input.disabled=!available;
    send.disabled=!available||pending||!input.value.trim();
    stop.hidden=!(available&&pending);
    stop.disabled=!available;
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
    commands.hidden=true;latest.hidden=true;
    setBlank(true);cube?.set('idle');cube?.charge(0);
    sync();
  }
  function fitFrame(){
    const view=$('#view-assistant');
    if(!view||!fullPage)return;
    const layout=view.querySelector('.assistant-layout');
    if(!layout)return;
    // 这个视图锁住了整页滚动；万一带着滚动位置进来，先回到顶部，
    // 否则 getBoundingClientRect().top 会偏小，算出的高度偏大，越滚越离谱。
    if(window.scrollY)window.scrollTo(0,0);
    const top=Math.round(layout.getBoundingClientRect().top);
    const viewBottom=viewport?Math.min(window.innerHeight,Math.round(viewport.height+viewport.offsetTop)):window.innerHeight;
    const nav=document.querySelector('.mobile-nav');
    const navRect=nav&&typeof getComputedStyle==='function'&&getComputedStyle(nav).display!=='none'?nav.getBoundingClientRect():null;
    const bottom=navRect&&navRect.height>0&&navRect.top>top+180?Math.min(viewBottom,Math.round(navRect.top)):viewBottom;
    const height=Math.min(Math.max(280,bottom-top),bottom);
    const next=height+'px';
    if(view.style.getPropertyValue('--assistant-frame-height')!==next)view.style.setProperty('--assistant-frame-height',next);
  }
  let fitQueued=false;
  function scheduleFit(){
    if(fitQueued)return;
    fitQueued=true;
    window.requestAnimationFrame(()=>{fitQueued=false;fitFrame();});
  }
  window.addEventListener('resize',scheduleFit);
  // 顶栏里的按钮组是先渲染后搬移的，高度会晚一步变化；用 ResizeObserver 收敛到最终布局。
  if(window.ResizeObserver){
    const watcher=new ResizeObserver(()=>scheduleFit());
    watcher.observe(root);
    watcher.observe(document.querySelector('#view-assistant'));
    const commands=document.querySelector('.workspace-commands');
    if(commands)watcher.observe(commands);
    const bar=document.querySelector('.workspace-section-bar');
    if(bar)watcher.observe(bar);
    const identity=document.querySelector('.page-identity');
    if(identity)watcher.observe(identity);
  }
  // 顶栏按钮的搬移是 DOM 移动，行高不变，ResizeObserver 收不到信号，只有 childList 能捕捉。
  if(window.MutationObserver){
    const commands=document.querySelector('.workspace-commands');
    if(commands)new MutationObserver(()=>scheduleFit()).observe(commands,{childList:true});
    const slot=document.querySelector('#topbar-tools');
    if(slot)new MutationObserver(()=>scheduleFit()).observe(slot,{childList:true});
  }
  window.addEventListener('load',()=>scheduleFit());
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
    if(active&&!cubeTried&&cubeBox.offsetParent){cubeTried=true;cube=mountCube(cubeBox);root.classList.toggle('no-cube',!cube);smooth(thread);}
    cube?.show(active);
    adjustDock();
    scheduleFit();
    // 首屏时顶栏按钮/二级栏的显隐会在随后几百毫秒内改变上方高度，
    // 单次延迟不够稳，这里在 1.5 秒内反复校准，直到几何稳定。
    for(const delay of [80,180,320,520,800,1200,1600])window.setTimeout(scheduleFit,delay);
    if(changed){actor=id;reset();}
    else sync();
    if(!fullPage)closeTools();
    if(!active||!isReady())modelOwner='';
    else if(id&&modelOwner!==id){modelOwner=id;companion.load();}
    else if(active)companion.draw();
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
  viewport?.addEventListener('resize',()=>{adjustDock();scheduleFit();});
  viewport?.addEventListener('scroll',adjustDock);
  async function api(path,body,signal){
    const response=await fetch('/api/integrations/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body),signal});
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
  // 复制：按钮挂在消息节点上，文本按节点现取，避免复制到按钮自己的字。
  function messageText(node){
    if(!node)return '';
    const clone=node.cloneNode(true);
    clone.querySelectorAll('.assistant-message-actions,.assistant-user-actions,button,form,.assistant-analysis-panel').forEach(el=>el.remove());
    return clone.textContent.replace(/\s+/g,' ').trim();
  }
  function actionButton(node,{inline=false}={}){
    const button=document.createElement('button');
    button.type='button';button.className='assistant-action';button.dataset.assistantCopy='';
    button.textContent='复制';
    if(inline){
      const span=document.createElement('span');
      span.className='assistant-user-actions';
      span.append(button);
      node.append(span);
    }else{
      const row=document.createElement('div');
      row.className='assistant-message-actions';
      row.append(button);
      node.append(row);
    }
    return button;
  }
  function attachCopy(node,{inline=false}={}){
    if(node&&!node.querySelector('[data-assistant-copy]'))actionButton(node,{inline});
  }
  async function copyMessage(button){
    const node=button.closest('.assistant-user,.assistant-reply');
    const text=messageText(node);
    if(!text){status.textContent='这条消息没有可复制的文字。';return;}
    try{
      await navigator.clipboard.writeText(text);
    }catch{
      const area=document.createElement('textarea');
      area.value=text;area.setAttribute('readonly','');area.style.position='fixed';area.style.opacity='0';
      document.body.append(area);area.select();
      try{document.execCommand('copy');}catch{status.textContent='当前浏览器不允许自动复制，请手动选中。';area.remove();return;}
      area.remove();
    }
    const label=button.textContent;
    button.textContent='已复制';
    window.setTimeout(()=>{button.textContent=label;},1400);
  }
  function retryButton(bubble,request){
    const retry=document.createElement('button');
    retry.type='button';retry.className='link-button';retry.textContent='重试这条消息';
    retry.addEventListener('click',()=>{if(!pending&&isReady())run(request,bubble);});
    bubble.append(retry);
    return retry;
  }
  async function run(request,bubble){
    const pass=generation;
    const mine=new AbortController();
    controller=mine;
    pending=true;sync();cube?.set('think');
    bubble.innerHTML='<p class="assistant-thinking"><span aria-hidden="true"><i></i><i></i><i></i></span>正在处理你的消息…</p>';
    showEnd();
    try{
      const {turn}=await api('companion/chat',request,mine.signal),reply=turn.via==='ledger'?turn.report:turn;
      if(pass===generation){
        if(turn.acts?.length||turn.remembered?.length)await companion.refresh();
        bubble.innerHTML=turnBody(turn);
        attachCopy(bubble);reveal(bubble);cube?.set('done');
        if(reply.status==='recorded')onRecorded?.(reply.id);
        if(['recorded','pending_confirmation'].includes(reply.status))onActivity?.();
        if(reply.status==='needs_input'&&reply.field==='model')retryButton(bubble,request);
      }
    }catch(error){
      if(pass!==generation)return;
      cube?.set(error.name==='AbortError'?'idle':'error');
      if(error.name==='AbortError'){
        // 中止只停「等待」：服务端可能已经处理完，别让用户以为一定没记上。
        bubble.innerHTML='<p class="assistant-stopped">已停止等待。若服务端已经处理完，这笔仍会出现在账本里。</p>';
        retryButton(bubble,request);
      }else{
        bubble.innerHTML=`<p>${esc(error.message)}</p>`;
        retryButton(bubble,request);
      }
    }finally{
      if(controller===mine)controller=null;
      if(pass===generation){pending=false;sync();if(active)showReply(bubble);}
    }
  }
  stop.addEventListener('click',()=>{if(controller)controller.abort();});
  composer.addEventListener('submit',event=>{
    event.preventDefault();
    const text=input.value.trim();
    if(!text||input.disabled||pending)return;
    const typed=input.getBoundingClientRect();
    input.value='';
    fitInput();commands.hidden=true;
    setBlank(false);
    const user=document.createElement('p');user.className='assistant-user';user.textContent=text;attachCopy(user,{inline:true});
    const bubble=document.createElement('article');bubble.className='assistant-reply';
    thread.append(user,bubble);
    if(!calm()&&typed.width){const at=user.getBoundingClientRect();user.animate([{transform:`translate(${typed.left-at.left}px,${typed.top-at.top}px)`,opacity:.4},{transform:'none',opacity:1}],{duration:460,easing:'cubic-bezier(.16,1,.3,1)'});}
    const context=getContext();
    run({text,messageId:uid(),conversationId,messageAt:new Date().toISOString(),contextView:context.view,contextTab:context.tab},bubble);
    if(window.matchMedia('(pointer: coarse)').matches)input.blur();
    else input.focus({preventScroll:true});
  });
  input.addEventListener('input',()=>{fitInput();sync();choice=0;drawCommands();cube?.charge(input.value.trim().length);});
  input.addEventListener('keydown',event=>{
    if(!commands.hidden&&!event.isComposing){
      const rows=matchCommands(input.value);
      if(['ArrowDown','ArrowUp'].includes(event.key)){event.preventDefault();choice=(choice+(event.key==='ArrowDown'?1:rows.length-1))%rows.length;drawCommands();return;}
      if(event.key==='Escape'){event.preventDefault();event.stopPropagation();commands.hidden=true;return;}
      if((event.key==='Enter'&&!event.shiftKey||event.key==='Tab')&&rows[choice]){event.preventDefault();runCommand(rows[choice]);return;}
    }
    if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){
      event.preventDefault();
      composer.requestSubmit();
    }
  });
  root.addEventListener('click',event=>{
    const command=event.target.closest('[data-assistant-command]');if(command){runCommand(COMMANDS[Number(command.dataset.assistantCommand)]);return;}
    const fill=event.target.closest('[data-assistant-fill]');if(fill&&!input.disabled){runCommand({fill:fill.dataset.assistantFill});return;}
    const example=event.target.closest('[data-assistant-prompt]');
    if(example&&!input.disabled&&!pending){input.value=example.dataset.assistantPrompt;composer.requestSubmit();}
  });
  scroll.addEventListener('scroll',()=>{latest.hidden=!thread.childElementCount||scroll.scrollHeight-scroll.scrollTop-scroll.clientHeight<160;},{passive:true});
  latest.addEventListener('click',()=>scroll.scrollTo({top:scroll.scrollHeight,behavior:calm()?'auto':'smooth'}));
  async function review(form,action){
    const pass=generation;
    const controls=[...form.querySelectorAll('button:not(:disabled)')];
    controls.forEach(button=>{button.disabled=true;});
    const bubble=form.closest('.assistant-reply');
    const feedback=bubble.querySelector('[data-assistant-review-status]');
    try{
      const result=await api('message-log/'+encodeURIComponent(form.dataset.assistantReview),captureReviewBody(form,action));
      if(pass===generation){
        bubble.innerHTML=replyHTML(result,getState().accounts,false);reveal(bubble);cube?.set('done');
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
    const copy=event.target.closest('[data-assistant-copy]');
    if(copy){copyMessage(copy);return;}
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
  return {render,reset,open:companion.open,refresh:companion.draw};
}

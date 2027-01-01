import {activitySearch,activityEmpty,searchRequest} from './activity-tools.js?v=20270101.12';
import {paymentAccountLabel,isMealCard,mealFundingAccount} from './record-options.js?v=20270101.12';
import { CHAT_CHANNELS, EXPENSE_CATEGORIES, INCOME_CATEGORIES, isQuickAccount, cardFitsReference } from './quick-entry.js?v=20270101.12';

const reasons={
  explicit:'消息明确指定了账户',
  mentioned:'根据消息中的账户名称匹配',
  cardSuffix:'根据银行、卡种与尾号匹配',
  cardUnmatched:'已识别卡尾号，待核对实际账户',
  creditWallet:'按消息明确的信用支付工具匹配',
  walletBalance:'按原话明确的微信或支付宝余额匹配实际扣款账户',
  history:'近期同类历史流水连续使用同一账户',
  paymentRail:'消息只提到支付渠道，实际扣款账户待核对',
  possible:'发现可能的账户，请核对',
  onlyAccount:'账本只有一个可用账户，请核对是否实际使用',
  ambiguous:'账户线索不够明确',
  unmatched:'账户在现有账本中无法唯一匹配',
  unspecified:'消息缺少可核实的账户线索',
  duplicate:'账本已有同日、同额的相近记录',
  installmentExisting:'确认后为原流水补充分期',
  installmentUnlinked:'未匹配到周期分期档案，请核对交易类型',
  manual:'用户指定账户',
  specified:'按消息指定的账户',
  default:'使用原配置绑定账户',
};
const askExplicit=new Set(['paymentRail','possible','onlyAccount','ambiguous','unmatched','unspecified']);
const labels={pending:'待确认',recorded:'已入账',cancelled:'已取消'};
const operation={auto:'自动入账',existing:'复用已有流水','chat-confirm':'在聊天中确认','web-confirm':'在网页确认'};
const time=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',dateStyle:'short',timeStyle:'short'});
const money=new Intl.NumberFormat('zh-CN',{style:'currency',currency:'CNY'});
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

export function cardReferenceLabel(ref){
  return [ref.bank,ref.kind==='creditCard'?'信用卡':ref.kind==='cash'?'储蓄卡':'银行卡','尾号 '+ref.suffix].filter(Boolean).join(' ');
}

export function captureReviewFields(preview,accounts,{requiresAccount=false,reason}={}){
  if(preview.kind==='hobbyPassUse')return {hasAccounts:true,html:''};
  const eligible=accounts.filter(account=>(preview.mealCharge?mealFundingAccount(account):preview.mealSpend?isMealCard(account)&&account.name===preview.account:!isMealCard(account))&&isQuickAccount(account,preview.kind)&&(!preview.commitment||account.kind!=='creditCard')&&account.archived!==true&&account.status!=='archived'&&account.isActive!==false);
  const ref=preview.cardRef;
  const relevant=ref?eligible.filter(a=>cardFitsReference(a,ref)):eligible;
  const exact=ref?relevant.filter(a=>a.lastFour===ref.suffix):[];
  const available=ref?(exact.length?exact:relevant.filter(a=>!a.lastFour)):eligible;
  const matching=available.filter(account=>preview.accountID?account.id===preview.accountID:account.name===preview.account);
  const selected=!requiresAccount&&matching.length===1?matching[0]:null;
  function optionLabel(a){
    if(!ref)return paymentAccountLabel(a);
    const fields=[a.name,a.lastFour?'尾号 '+a.lastFour:'尾号未填',a.openedAt?'开卡 '+a.openedAt.slice(0,10):'',a.statementDay?'账单日 '+a.statementDay+' 日':'',a.dueDay?'还款日 '+a.dueDay+' 日':''].filter(Boolean);
    if(available.filter(row=>row.name===a.name).length>1)fields.push('档案 '+String(a.id).slice(-6));
    return fields.join(' · ');
  }
  const remember=ref?.kind==='creditCard'&&ref.bank&&reason==='cardUnmatched'&&!exact.length&&available.length
    ? `<label class="chat-remember-card"><input type="checkbox" name="rememberCard"> 将尾号 ${esc(ref.suffix)} 保存到所选信用卡，供下次自动匹配</label>`:'';
  const help=ref && !available.length ? `<a class="link-button" href="${ref.kind==='cash'?'#payment-debit':'#cards-manage'}">打开卡片管理核对资料</a>` : '';
  const choices=available.map(account=>`<option value="${esc(account.id)}"${selected?.id===account.id?' selected':''}>${esc(optionLabel(account))}</option>`).join('');
  const categories=preview.commitment||preview.mealCharge||preview.mealSpend?[preview.category]:[...new Set([...(preview.kind==='income'?INCOME_CATEGORIES:EXPENSE_CATEGORIES),preview.category])];
  const categoryChoices=categories.map(label=>`<option${label===preview.category?' selected':''}>${esc(label)}</option>`).join('');
  const account=`<label>实际账户<select name="accountID" required><option value="">选择账户</option>${choices}</select></label>`;
  return {hasAccounts:available.length>0,html:`${selected?'':account}${remember}${help}<details class="capture-edit"><summary>修改草稿</summary><div class="capture-edit-fields">${selected?account:''}<label>名称<input name="title" maxlength="120" value="${esc(preview.title)}" required></label><label>金额<input name="amount" type="number" inputmode="decimal" min="0.01" max="1000000000" step="0.01" value="${esc(preview.amount)}" required></label><label>分类<select name="category">${categoryChoices}</select></label><label>发生日期<input name="date" type="date" min="1900-01-01" value="${esc(preview.date)}" required></label></div></details>`};
}

export function captureReviewBody(form,action){
  if(action!=='confirm'||!form.elements.accountID)return {action};
  const {accountID,title,amount,category,date}=form.elements;
  return {action,accountID:accountID.value,...(form.elements.rememberCard?.checked?{rememberCard:true}:{}),edits:{title:title.value,amount:amount.value,category:category.value,date:date.value}};
}

function activityHTML(row,accounts,readOnly){
  const p=row.preview;
  const chosen=operation[row.operation];
  const passOnly=p.kind==='hobbyPassUse';
  const pass=row.workflow;
  const outcome=pass?pass.receipt?`已核销 ${pass.pass} ${pass.count} 次，余 ${pass.receipt.remaining} 次`:
    `${row.status==='cancelled'?'已取消核销':'待核销'} · ${pass.pass} ${pass.count} 次`:'';

  const detail=[p.date,p.category,p.merchant,passOnly?'':p.account||(p.cardRef?cardReferenceLabel(p.cardRef):'账户待确认'),p.cardInstallmentTerms?`信用卡分期 ${p.cardInstallmentTerms} 期`:'',row.rememberedCardSuffix?'已保存卡尾号 '+row.rememberedCardSuffix:''].filter(Boolean).join(' · ');
  const explanation=row.status==='pending'?reasons[row.reason]:reasons[row.accountEvidence];
  const status=row.removed?'流水已移除':labels[row.status];
  const loggedAt=row.resolvedAt||row.createdAt;
  const history=[time.format(new Date(loggedAt)),row.model||'模板解析',chosen].filter(Boolean).join(' · ');
  const review=row.status==='pending'&&!readOnly?captureReviewFields(p,accounts,{requiresAccount:askExplicit.has(row.accountEvidence)||row.reason==='cardUnmatched',reason:row.reason}):null;
  const actions=review?`<form class="chat-review-form" data-chat-review="${esc(row.id)}">${review.html}<button class="primary-button" type="submit"${review.hasAccounts?'':' disabled'}>${passOnly?'确认核销':'确认入账'}</button><button class="link-button" type="button" data-chat-cancel>取消记录</button></form>`
    : row.recordId&&!row.removed?`<button class="link-button" type="button" data-chat-open-log="${esc(row.recordId)}">查看流水</button>`:'';
  const trace=row.originalText?`<details class="capture-trace"><summary>原始消息${row.initialPreview?'与修订':''}</summary><p>${esc(row.originalText)}</p>${row.initialPreview?`<p>原草稿 ${esc([row.initialPreview.title,money.format(row.initialPreview.amount),row.initialPreview.category,row.initialPreview.date].join(' · '))}</p>`:''}</details>`:'';
  return `<article class="chat-activity-row"><div class="chat-activity-heading"><div><strong>${esc(p.title)}</strong><small>${esc(row.channel==='web'?'网页对话':row.channel==='mcp'?'MCP':CHAT_CHANNELS[row.channel])} · ${esc(status)}</small></div><b>${passOnly?esc(pass?.count||1)+' 次':(p.mealCharge?'转入 ':p.kind==='income'?'+':'−')+money.format(p.amount)}</b></div>
    <p>${esc(detail)}</p>${outcome?`<p>${esc(outcome)}</p>`:''}<p>${esc(explanation||'')} · ${esc(history)}</p>${trace}${actions}</article>`;
}

export function createChatActivityUI({getState,getUser,isReady,notify,onExpired,onOpen,onRecorded}){
  const $=selector=>document.querySelector(selector);
  const container=$('#chat-activity-items'),status=$('#chat-activity-status'),filter=$('#chat-activity-filter'),next=$('#chat-activity-more');
  let shown=false, request=0, offset=0, owner='', loading=false, selected='';
  const search=activitySearch(filter.closest('.assistant-audit-controls'),'搜索原消息、标题、金额或账户',()=>refresh());
  async function api(path,options){
    const response=await fetch('/api/integrations/message-log'+path,options);
    if(response.status===401){onExpired();throw Error('登录已过期');}
    const content=await response.json();
    if(!response.ok)throw Error(content.error||'读取记账日志失败');
    return content;
  }
  async function refresh(append=false){
    const id=getUser()?.id;
    if(!shown||!id||!isReady())return;
    const version=++request;
    if(!append)offset=0;
    loading=true;next.disabled=true;
    status.textContent='正在读取记账日志…';
    try{
      if(selected){
        const {item}=await api('/'+encodeURIComponent(selected));
        if(version!==request||id!==getUser()?.id)return;
        container.innerHTML=activityHTML(item,getState().accounts,getUser()?.sharedRole==='read');
        status.textContent=item.status==='pending'?'核对这笔待确认记录':'这笔记录的处理结果';
        return;
      }
      const {items,pending,more}=search.value?
        await api('/search',searchRequest(search.value,{status:filter.value,offset})):
        await api(`?status=${encodeURIComponent(filter.value)}&offset=${offset}`);
      if(version!==request||id!==getUser()?.id)return;
      const html=items.map(row=>activityHTML(row,getState().accounts,getUser()?.sharedRole==='read')).join('');
      if(append)container.insertAdjacentHTML('beforeend',html);
      else container.innerHTML=html||activityEmpty('entries',{filtered:Boolean(filter.value||search.value)});
      offset+=items.length;
      status.textContent=pending?`${pending} 笔待确认`:'没有待确认记录';
      next.hidden=!more;
    }catch(e){
      if(version===request)status.textContent=e.message;
    }finally{
      if(version===request){loading=false;next.disabled=false;}
    }
  }
  function render(visible,draft=''){
    const current=getUser()?.id||'';
    const active=Boolean(visible&&current&&isReady());
    if(active===shown&&current===owner&&selected===(active?draft:''))return;
    selected=active?draft:'';
    shown=active;owner=current;
    filter.closest('label').hidden=Boolean(selected);
    filter.value='';search.reset(Boolean(selected));
    $('#chat-activity-all').hidden=!selected;request++;loading=false;offset=0;
    next.hidden=true;container.replaceChildren();
    status.textContent=current&&isReady()?'待确认与已入账记录':'连接服务器并登录后即可查看。';
    if(active)refresh();
  }
  async function review(form,action){
    const id=owner;
    const buttons=[...form.querySelectorAll('button:not(:disabled)')];
    buttons.forEach(button=>{button.disabled=true;});
    try{
      const reply=await api('/'+encodeURIComponent(form.dataset.chatReview),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(captureReviewBody(form,action))});
      if(id!==owner)return;
      if(reply.status==='recorded')onRecorded?.(reply.id);
      notify(reply.status==='pending_confirmation'?'草稿已更新，请核对后确认。':action==='confirm'?'已入账':'已取消记录');
      refresh();
    }catch(e){if(id===owner)notify(e.message,'error');}
    finally{buttons.forEach(button=>{button.disabled=false;});}
  }
  $('#chat-activity-refresh').addEventListener('click',()=>refresh());
  filter.addEventListener('change',()=>refresh());
  next.addEventListener('click',()=>{if(!loading)refresh(true);});
  container.addEventListener('submit',event=>{
    const form=event.target.closest('[data-chat-review]');
    if(form){event.preventDefault();review(form,'confirm');}
  });
  container.addEventListener('click',event=>{
    if(event.target.closest('[data-history-reset]')){filter.value='';search.reset();refresh();return;}
    const cancel=event.target.closest('[data-chat-cancel]');
    const open=event.target.closest('[data-chat-open-log]');
    if(cancel)review(cancel.closest('form'),'cancel');
    else if(open)onOpen(open.dataset.chatOpenLog);
  });
  return {render,refresh};
}

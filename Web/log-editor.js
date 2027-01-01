import {termPicker,updateTerms,bindTerms} from './credit-entry.js?v=20270101.12';
import {entryParties,suggestedLogName} from './quick-entry.js?v=20270101.12';
import {logSnapshot} from './ledger-activity.js?v=20270101.12';
import {paymentType,paymentAccountLabel,nativeAmount,isMealCard,recordTagChoices,isRecordTag,expenseCategoryGroups,EXPENSE_CATEGORIES,INCOME_CATEGORIES,ASSET_CATEGORIES} from './record-options.js?v=20270101.12';
import {HOBBY_COST_TYPES,LOG_KINDS,logAmountPolicy,logAccountFields,sameAccountRefunds,updateLogMeta,account,currentBalance,mealCardSummary,roundMoney} from './model.js?v=20270101.12';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function categoryOptions(type,current='',state){
 const rows=type==='fixedAssetPurchase'?ASSET_CATEGORIES:type==='income'?INCOME_CATEGORIES:state&&type==='expense'?Object.values(expenseCategoryGroups(state)).flat():EXPENSE_CATEGORIES;
 return [...new Set([...rows,...(current?[current]:[])])].map(v=>`<option value="${esc(v)}" ${v===current?'selected':''}>${esc(v)}</option>`).join('');
}
const originalRefunds=new WeakMap();
const accountNames={debit:'储蓄卡',virtual:'账户余额',credit:'信用卡',cash:'现金',meal:'饭卡'};
const selectorIDs={accountID:'edit-account',fromAccountID:'edit-from-account',toAccountID:'edit-to-account',creditAccountID:'edit-credit-account'};

function accountField({key,label,id,choices}){
  const groups=new Map();
  for(const row of choices){
    const type=paymentType(row);
    const group=row.archived?'已归档 · 仅保留原记录':accountNames[type]||'原账户';
    if(!groups.has(group))groups.set(group,[]);
    groups.get(group).push(row);
  }
  const options=[...groups].map(([name,rows])=>`<optgroup label="${esc(name)}">${rows.map(a=>
    `<option value="${esc(a.id)}" ${a.id===id?'selected':''}>${esc(paymentAccountLabel(a))}${a.archived?'（已归档）':''}</option>`).join('')}</optgroup>`).join('');
  return `<div class="edit-ledger-field">
    <label for="${selectorIDs[key]}">${label}</label>
    ${choices.length>7?`<button type="button" class="link-button" data-find-payment aria-expanded="false">搜索账户</button>`:''}
    <select id="${selectorIDs[key]}" data-edit-account="${key}" data-initial="${esc(id)}" required>${options}</select>
    ${choices.length>7?`<div class="edit-account-find" hidden>
      <input type="search" autocomplete="off" placeholder="输入名称、银行或尾号" aria-label="搜索${label}">
      <div class="edit-account-results"></div>
    </div>`:''}
  </div>`;
}

function accountFieldsHTML(state,item){
  const fields=logAccountFields(state,item);
  if(!fields.length)return '';
  const refunds=sameAccountRefunds(state,item);
  const original=account(state,fields[0].id);
  const returned=refunds.reduce((sum,row)=>sum+Math.abs(row.entries[0].monetaryDelta),0);
  return `<div class="span-two edit-ledger">
    ${fields.map(accountField).join('')}
    ${item.kind==='transfer'&&!item.mealCardID?'<button class="link-button swap-transfer" type="button" data-swap-transfer>⇄ 对调转入与转出</button>':''}
    ${['expense','fixedAssetPurchase'].includes(item.kind)?termPicker('edit',item.cardInstallmentTerms):''}
    ${item.cardInstallmentTerms?`<label class="edit-linked-change" hidden><input type="checkbox" id="edit-cancel-terms"><span>改为一次付清，移除这笔消费的 ${Number(item.cardInstallmentTerms)} 期分期</span></label>`:''}
    ${refunds.length?`<label class="edit-linked-change" hidden><input type="checkbox" id="edit-move-refunds"><span>同时更正 ${refunds.length} 笔原路退款（${esc(nativeAmount(returned,original.currency))}）<small>不勾选时退款仍留在${esc(paymentAccountLabel(original))}，其他账户的退款不变。</small></span></label>`:''}
    <div id="edit-account-preview" aria-live="polite" hidden></div>
  </div>`;
}

export function paymentPatch(host){
  const patch={};
  for(const field of host.querySelectorAll('[data-edit-account]')){
    if(field.value!==field.dataset.initial)patch[field.dataset.editAccount]=field.value;
  }
  const terms=host.querySelector('#edit-installment-terms');
  const cancel=host.querySelector('#edit-cancel-terms');
  if(cancel?.checked)patch.cancelInstallments=true;
  else if(terms&&!terms.disabled&&terms.value!==terms.dataset.initial)
    patch.cardInstallmentTerms=terms.value?Number(terms.value):null;
  if(patch.accountID&&host.querySelector('#edit-move-refunds')?.checked)
    patch.moveRefunds=originalRefunds.get(host);
  return patch;
}

function paymentPreview(state,item,patch){
  const next=updateLogMeta(state,item.id,patch);
  const edited=next.logs.find(row=>row.id===item.id);
  const ids=new Set([...item.entries,...edited.entries].map(line=>line.accountID).filter(Boolean));
  const lines=[];
  for(const id of ids){
    const row=account(state,id);
    const value=book=>isMealCard(row)?mealCardSummary(book,row).available:roundMoney(currentBalance(book,id));
    const before=value(state),after=value(next);
    if(before===after)continue;
    const name=row.kind==='creditCard'?'待还':isMealCard(row)?'可用':'余额';
    const label=paymentAccountLabel(row);
    const money=n=>row.kind==='creditCard'&&n<0?'溢缴 '+esc(nativeAmount(-n,row.currency)):esc(nativeAmount(n,row.currency));
    const caption=label.endsWith(name)||row.kind==='creditCard'&&(before<0||after<0)?label:label+' · '+name;
    lines.push(`<div class="edit-balance-line"><span>${esc(caption)}</span><span><s>${money(before)}</s> → <b>${money(after)}</b></span></div>`);
  }
  return `<strong>保存后的账户变化</strong>${lines.join('')||'<small>这次更正不改变账户余额。</small>'}`;
}

// Bind once to each fresh editor. Keep the original refund snapshots in the
// closure so concurrent edits cannot silently reassign another person's refund.
export function bindPaymentEditor(host,state,item){
  const preview=host.querySelector('#edit-account-preview');
  if(!preview)return;
  const money=host.querySelector('#edit-amount');
  const main=host.querySelector('#edit-account');
  originalRefunds.set(host,sameAccountRefunds(state,item).map(logSnapshot));
  const display=(id,visible)=>{
    const control=host.querySelector(id);
    if(!control)return;
    control.closest('label').hidden=!visible;
    if(!visible)control.checked=false;
  };
  const terms=host.querySelector('#edit-installment-terms');
  const date=host.querySelector('#edit-occurred-at');
  function render(){
    const changed=main&&main.value!==main.dataset.initial;
    const selected=main&&account(state,main.value);
    display('#edit-move-refunds',changed);
    if(terms){
      updateTerms(host,selected,Number(money?.value),Date.parse(date.value+'+08:00'));
      display('#edit-cancel-terms',selected?.kind!=='creditCard'||!terms.value);
    }
    if(main&&item.kind==='expense'){
      const category=host.querySelector('#edit-category');
      const type=host.querySelector('#edit-kind');
      const meal=isMealCard(selected);
      if(meal&&!category.disabled){
        category.dataset.beforeMeal=category.value;
        if(![...category.options].some(o=>o.value==='餐饮'))category.add(new Option('餐饮','餐饮'));
        category.value='餐饮';
      }
      if(!meal&&category.disabled)category.value=category.dataset.beforeMeal||category.dataset.initial;
      category.disabled=meal;
      if(type.options.length>1){
        if(meal)type.value=item.kind;
        type.disabled=meal;
      }
    }
    const patch=paymentPatch(host);
    if(terms&&!terms.disabled&&!terms.value&&item.cardInstallmentTerms&&!patch.cancelInstallments){
      preview.hidden=false;
      preview.classList.add('invalid');
      preview.textContent='请勾选确认移除原分期，或重新选择期数';
      return;
    }
    if(money&&money.value!==Number(money.dataset.initial).toFixed(2))patch.amount=money.value;
    preview.hidden=!Object.keys(patch).length;
    if(preview.hidden){preview.replaceChildren();return;}
    try{
      preview.innerHTML=paymentPreview(state,item,patch);
      preview.classList.remove('invalid');
    }catch(error){
      preview.textContent=error.message;
      preview.classList.add('invalid');
    }
  }
  const swap=host.querySelector('[data-swap-transfer]');
  swap?.addEventListener('click',()=>{
    const from=host.querySelector('#edit-from-account'),to=host.querySelector('#edit-to-account');
    if(![...from.options].some(o=>o.value===to.value)||![...to.options].some(o=>o.value===from.value)){
      host.querySelector('#edit-error').textContent='原账户已停用，无法对调，请重新选择';return;
    }
    [from.value,to.value]=[to.value,from.value];
    host.querySelector('#edit-error').textContent='';
    render();
  });
  for(const input of host.querySelectorAll('[data-edit-account],.edit-linked-change input')){
    input.addEventListener('change',()=>{
      if(input===main)for(const box of host.querySelectorAll('.edit-linked-change input'))box.checked=false;
      host.querySelector('#edit-error').textContent='';
      render();
    });
  }
  money?.addEventListener('input',render);
  bindTerms(host,render);
  terms?.addEventListener('input',render);
  date?.addEventListener('input',render);
  render();
  for(const button of host.querySelectorAll('[data-find-payment]')){
    const field=button.closest('.edit-ledger-field'),picker=field.querySelector('select');
    const panel=field.querySelector('.edit-account-find'),input=panel.querySelector('input'),results=panel.querySelector('.edit-account-results');
    function search(){
      const q=input.value.normalize('NFKC').trim().toLowerCase();
      results.innerHTML=[...picker.options].filter(option=>{
        const a=account(state,option.value);
        return [option.text,a.bankName,a.institution,a.lastFour,option.parentElement.label].join(' ').normalize('NFKC').toLowerCase().includes(q);
      }).map(o=>`<button type="button" data-picked-id="${esc(o.value)}">${esc(o.text)}<small>${esc(o.parentElement.label)}</small></button>`).join('')||'<small>没有匹配的同币种账户</small>';
    }
    function toggle(show){
      panel.hidden=!show;
      button.setAttribute('aria-expanded',String(show));
      button.textContent=show?'收起':'搜索账户';
      if(show){input.value='';search();input.focus();}else picker.focus();
    }
    button.addEventListener('click',()=>toggle(panel.hidden));
    input.addEventListener('input',search);
    input.addEventListener('keydown',event=>{
      if(event.key==='Escape'){event.preventDefault();event.stopPropagation();toggle(false);}
      if(event.key==='Enter'&&!event.isComposing&&results.querySelectorAll('button').length===1)results.querySelector('button').click();
    });
    results.addEventListener('click',event=>{
      const row=event.target.closest('[data-picked-id]');
      if(!row)return;
      picker.value=row.dataset.pickedId;
      toggle(false);
      picker.dispatchEvent(new Event('change',{bubbles:true}));
    });
  }
}


export function logEditorHTML(state,item){
 const policy=logAmountPolicy(state,item);
 const hasRefund=state.logs.some(log=>log.refundOfID===item.id);
 const types=!item.statementReceipt&&!hasRefund&&!item.mealCardID&&!item.commitmentID&&['expense','fixedAssetPurchase'].includes(item.kind)?[['expense','普通支出'],['fixedAssetPurchase','固资购买']]:[[item.kind,LOG_KINDS.find(k=>k.id===item.kind)?.title||'记录']];
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(item.occurredAt)).map(p=>[p.type,p.value]));
 const date=`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`;
 const selected=(item.tags||[]).filter(isRecordTag);
 const choices=recordTagChoices(state.logs);
 const primary=[...new Set([...selected,...choices.slice(0,8)])];
 const rest=choices.filter(tag=>!primary.includes(tag));
 const tagBox=tag=>`<label><input type="checkbox" data-edit-tag value="${esc(tag)}" ${selected.includes(tag)?'checked':''} /><span>${esc(tag)}</span></label>`;
 const suggested=suggestedLogName(item);
 const dateLocked=!!item.statementReceipt||['balanceAdjustment','benefitRedemption'].includes(item.kind);
 const amountField=item.statementReceipt?`<p class="log-notice span-two">已核对账单来源。要修改金额、账户或日期，请先解除来源。</p>`:policy.reason?`<p class="log-notice span-two">${esc(policy.reason)}</p>`:
   `<label class="edit-money span-two"><span>${item.kind==='purchaseRefund'?'退款金额':item.kind==='commitmentTrigger'?'本期金额':'金额'} · ${esc(policy.currency)}</span>
     <input id="edit-amount" type="text" inputmode="decimal" autocomplete="off" required maxlength="14" data-initial="${policy.amount}" value="${policy.amount.toFixed(2)}" aria-describedby="edit-amount-hint">
     <small id="edit-amount-hint" aria-live="polite">${item.kind==='commitmentTrigger'?'只修改本期，保留后续计划金额。':item.cardInstallmentTerms?'更改期数会重新计算分期计划，消费总额只记一次。':item.kind==='transfer'?'转出和转入账户将同步调整。':item.kind==='creditRepayment'?'付款账户和信用卡负债将同步调整。':hasRefund?'保留已登记的退款，消费金额不能低于已退金额。':'修改后保留原凭证和关联记录。'}</small></label>`;
 return `<div class="log-editor-heading"><h2>编辑记录</h2></div><div class="editor-form form-grid">
 ${amountField}
 ${item.statementReceipt?'':accountFieldsHTML(state,item)}
 <label class="span-two">名称 / 用途<input id="edit-title" value="${esc(item.title)}" maxlength="200" required /></label>
 ${suggested?'<button type="button" class="span-two entry-name-suggestion" data-apply-log-name="'+esc(suggested)+'">使用建议名称「'+esc(suggested)+'」</button>':''}
 <label>记录类型<select id="edit-kind" ${types.length===1?'disabled':''}>${types.map(([v,l])=>`<option value="${v}" ${v===item.kind?'selected':''}>${esc(l)}</option>`).join('')}</select></label>
 <label>分类<select id="edit-category" ${item.kind==='purchaseRefund'||item.mealCardID?'disabled':''}>${categoryOptions(item.kind,item.category||'其他',state)}</select></label>
 <label class="span-two">发生时间（北京时间）<input id="edit-occurred-at" type="datetime-local" step="1" min="1900-01-01T00:00" value="${date}" ${dateLocked?'disabled':''} /><small>${dateLocked?'该记录涉及历史余额或权益库存，需通过更正记录调整日期。':item.kind==='payroll'?'工资测算可修改同月日期，跨月请到薪税页面更正。':'修改日期后，日历和统计会同步更新。'}</small></label>
 <label class="span-two">${item.kind==='income'?'付款方':item.kind==='expense'?'商户':'往来对象'}<input id="edit-counterparty" list="edit-counterparties" value="${esc(item.counterparty||'')}" maxlength="80" placeholder="商户或往来对象，可从历史记录选择" /><datalist id="edit-counterparties">${entryParties(state.logs,item.kind).map(v=>`<option value="${esc(v)}"></option>`).join('')}</datalist></label>
 ${['expense','fixedAssetPurchase','commitmentTrigger'].includes(item.kind)?`<label>所属兴趣<select id="edit-hobby"><option value="">不关联兴趣</option>${(state.hobbies||[]).map(h=>`<option value="${esc(h.id)}" ${h.id===item.hobbyID?'selected':''}>${esc(h.name)}</option>`).join('')}</select></label><label>兴趣用途<select id="edit-hobby-cost-type">${Object.entries(HOBBY_COST_TYPES).map(([id,l])=>`<option value="${id}" ${id===(item.hobbyCostType||'other')?'selected':''}>${l}</option>`).join('')}</select></label>`:''}
 <fieldset class="span-two log-tag-options"><legend>标签（可多选）</legend><div class="log-tag-primary">${primary.map(tagBox).join('')}</div>${rest.length?`<details class="log-tag-more"><summary>更多标签 ${rest.length}</summary><div class="log-tag-secondary">${rest.map(tagBox).join('')}</div></details>`:''}<details class="new-log-tag"><summary>新增自定义标签</summary><div><input id="edit-new-tag" maxlength="24" placeholder="输入新标签名称" aria-label="自定义标签名称" /><button type="button" class="secondary-button" data-add-edit-tag>添加</button></div></details></fieldset>
 <label class="span-two">备注<textarea id="edit-memo" rows="3" maxlength="2000">${esc(item.memo||'')}</textarea></label>
 ${types.length>1?'<p class="editor-hint span-two">改为普通支出后，关联实物移出资产统计，资料保留。</p>':''}
 <div class="detail-actions span-two"><p class="form-error" id="edit-error" role="alert"></p><button class="secondary-button" id="cancel-log-edit">取消</button><button class="primary-button" id="save-log-edit" data-log-id="${esc(item.id)}">保存修改</button></div></div>`;
}

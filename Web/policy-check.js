import {canFollow,policyIndex,policySnapshot,policyTerm} from './policy-terms.js?v=20270101.12';
import {financeDay,addFinanceDays} from './recurrence.js?v=20270101.12';
import {localText as say} from './locale.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const terms={
  end:['本次不续保','Not renewing'],reopen:['重新核对','Reopen'],
  link:['关联后续保单','Link next policy'],unlink:['解除关联','Unlink policies']
};
const result={
  end:['已记录本次不续保','Marked as not renewing'],reopen:['已重新开启到期提醒','Expiry reminder reopened'],
  link:['已关联后续保单','Next policy linked'],unlink:['已解除续保关联','Policies unlinked']
};
const summary=r=>[r.title,r.insurer,r.effectiveAt,r.policyNumber&&'•••• '+r.policyNumber.slice(-4)].filter(Boolean).join(' · ');

export function createPolicyCheck({stateOf,scope,canEdit,commit,refresh,notify,edit,create,confirmAction,requestID,online,reload}){
  const dialog=document.querySelector('#policy-check');
  let owner='',id='',expiry='',busy=false,revision;
  function clear(){
    if(dialog.open)dialog.close();
    dialog.replaceChildren();
    id=expiry=owner='';revision=null;
  }
  function open(sourceID,day,message=''){
    const row=policyIndex(stateOf()).byID.get(sourceID);
    if(!row?.expiresAt||day&&row.expiresAt!==day){
      clear();return notify(say('保障期限已变化，请重新核对','Coverage dates changed. Check the policy again.'),'error');
    }
    owner=scope();id=sourceID;expiry=row.expiresAt;
    render(message);
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
  }
  function render(message=''){
    const state=stateOf(),index=policyIndex(state);
    const row=index.byID.get(id);
    if(!row||owner!==scope()||row.expiresAt!==expiry)return clear();
    const {next,prior,linked,open,ended,changed}=policyTerm(state,row);
    const writable=canEdit(),history=row.termHistory||[],today=financeDay();
    const options=writable&&open&&!next?(state.insurancePolicies||[]).filter(r=>canFollow(row,r))
      .sort((a,b)=>a.effectiveAt.localeCompare(b.effectiveAt)):[];
    const snapshot={row,expectedPolicy:policySnapshot(row),next,expectedNext:policySnapshot(next),
      options:new Map(options.map(p=>[p.id,policySnapshot(p)]))};
    revision=snapshot;
    const badge=linked?say('已关联续保','Renewal linked'):ended?say(...terms.end):changed?say('后续保单有变化','Check next policy'):
      !open?say('已暂停','Paused'):expiry<today?say('保障已到期','Coverage ended'):expiry===today?say('今日到期','Ends today'):say('待核对','To review');
    const action=(key,primary=false)=>`<button type="button" data-term="${key}" class="${primary?'primary-button':'secondary-button'}">${say(...terms[key])}</button>`;
    const gap=next&&linked&&next.effectiveAt>addFinanceDays(expiry,1);
    const nextText=changed?say('后续保单已停缴或期限变动，请重新核对。','The next policy has lapsed or its dates have changed. Review it again.'):
      gap?say('两份保单之间存在日期间隔。请核实这段时间的保障。','Check coverage during the gap between these policies.'):
      say('已连接两份档案，实付和保障期间分别核对。','Each policy keeps its own payments and coverage dates.');
    dialog.innerHTML=`<div class="dialog-heading"><h2 id="policy-check-title" tabindex="-1">${say('续保安排','Renewal options')}</h2>
      <button type="button" class="close-button" data-term-close aria-label="${say('关闭','Close')}">×</button></div>
      <div class="rc-profile">
        <div class="rc-split"><h3 translate="no">${esc(row.title)}</h3><span class="rc-badge">${badge}</span></div>
        <small translate="no">${esc([row.insurer,row.insured,row.policyNumber&&'•••• '+row.policyNumber.slice(-4)].filter(Boolean).join(' · '))}</small>
        <div class="rc-split"><small>${say('保障期间','Coverage')}</small><b>${esc(row.effectiveAt||'—')} → ${esc(expiry)}</b></div>
        ${prior?`<button type="button" class="link-button" data-term-prior>${say('查看上期保单','Previous policy')}</button>`:''}
        ${writable?`<button type="button" class="link-button" data-term-edit>${say('编辑保单','Edit policy')}</button>`:''}
      </div>
      <p class="rc-status" role="status" tabindex="-1" ${message?'':'hidden'}>${esc(message)}</p>
      <button type="button" class="link-button" data-term-reload hidden>${say('刷新后核对','Refresh and review')}</button>
      <section class="rc-occurrence">
        ${next?`<h3>${say('后续保单','Next policy')}</h3>
          <b translate="no">${esc(summary(next))}</b>
          <p class="${changed||gap?'tone-red':''}">${nextText}</p>
          <div class="rc-buttons">
            ${writable?`<button type="button" class="secondary-button" data-term-edit="next">${say('编辑后续保单','Edit next policy')}</button>${action('unlink')}`:''}
            ${next.expiresAt?`<button type="button" class="link-button" data-term-next>${say('查看后续安排','View next term')} ${uiIcon('chevron')}</button>`:''}
          </div>`:ended?`<p>${say('已关闭本次到期提醒，原保障期限和应缴保费保留。','This expiry reminder is closed. Coverage dates and premiums are unchanged.')}</p>
            ${writable?`<div class="rc-buttons">${action('reopen',true)}</div>`:''}`:open?`<p>${say('已续保可选择现有档案或登记新合同。只记录安排，不发起投保或扣费。','If renewed, select a saved policy or record the new contract. No application or payment is sent.')}</p>
            ${options.length?`<label>${say('同一被保人与险种','Same insured and insurance type')}
              <select data-term-choice><option value="">${say('选择后续保单','Choose a policy')}</option>
              ${options.map(r=>`<option value="${esc(r.id)}" translate="no">${esc(summary(r))}</option>`).join('')}</select></label>
              <div class="rc-buttons">${action('link',true)}</div>`:''}
            ${writable?`<div class="rc-buttons"><button class="${options.length?'secondary-button':'primary-button'}" type="button" data-term-create>${say('登记新保单','Record new policy')}</button>${action('end')}</div>`:''}`:''}
      </section>
      ${history.length?`<details class="rc-history"><summary>${say('安排记录','Decision history')}</summary>
        ${history.map(e=>`<div><strong>${say(...result[e.action]||['已处理','Processed'])}</strong>
          <time>${esc(financeDay(e.at))}</time><small>${say('保障到期','Coverage end')} ${esc(e.day)}</small>
          ${index.byID.has(e.nextID)?`<small translate="no">${esc(index.byID.get(e.nextID).title)}</small>`:''}</div>`).join('')}</details>`:''}
      ${writable?'':`<p>${say('当前为只读账本','Read-only ledger')}</p>`}`;
    const link=dialog.querySelector('[data-term=link]');
    if(link)link.disabled=true;
    if(message)dialog.querySelector('[role=status]').focus();
  }
  dialog.addEventListener('change',e=>{
    if(e.target.matches('[data-term-choice]'))dialog.querySelector('[data-term=link]').disabled=!e.target.value;
  });
  dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
  dialog.addEventListener('close',()=>{if(!dialog.open)clear();});
  dialog.addEventListener('click',async e=>{
    const button=e.target.closest('button'),before=owner,current=revision;
    if(!button||busy||!current||before!==scope())return;
    if(button.matches('[data-term-close]'))return dialog.close();
    if(button.matches('[data-term-reload]')){
      const original=id;
      try{await reload();if(scope()===before&&dialog.open)open(original);}
      catch(error){notify(error.message,'error');}
      return;
    }
    const {row,next,expectedPolicy}=current;
    if(button.matches('[data-term-prior]'))return open(row.renewalOfID,row.priorExpiry);
    if(button.matches('[data-term-next]'))return open(next.id,next.expiresAt);
    if(!canEdit())return;
    if(button.matches('[data-term-create]')){dialog.close();return create(row,expectedPolicy);}
    if(button.matches('[data-term-edit]')){dialog.close();return edit(button.dataset.termEdit==='next'?next:row,row);}
    const action=button.dataset.term;
    if(!Object.hasOwn(terms,action))return;
    const input={recordType:'policyDecision',policyID:id,expectedPolicy,day:expiry,action,id:requestID()};
    const choice=dialog.querySelector('[data-term-choice]')?.value;
    if(action==='link'){
      if(!current.options.has(choice))return;
      Object.assign(input,{nextID:choice,expectedNext:current.options.get(choice)});
    }
    if(action==='unlink')Object.assign(input,{nextID:next.id,expectedNext:current.expectedNext});
    const successor=action==='link'&&policyIndex(stateOf()).byID.get(choice);
    const check=action==='end'?say('只关闭这次保障到期提醒。不会向保险公司退保，仍可重新核对。','This only closes the reminder. It does not cancel the policy. You can reopen it.'):
      action==='unlink'?say('两份合同和所有实付都会保留，原保单恢复到期核对。','Both policies and all receipts stay intact. The original term reopens.'):
      successor?summary(successor)+(successor.effectiveAt>addFinanceDays(expiry,1)?' · '+say('保障日期之间有间隔，请先核实。','Check the gap between coverage dates.'):''):'';
    if(check&&!await confirmAction({title:say(...terms[action]),text:check,confirmLabel:say('确认','Confirm')}))return;
    if(before!==scope()||busy||!canEdit()||revision!==current||!dialog.contains(button)||!dialog.open)return;
    busy=true;dialog.setAttribute('aria-busy','true');
    try{
      await commit(input);
      if(before!==scope())return;
      refresh();
      if(dialog.open&&revision===current)render(online()?say(...result[action]):say('已保存在本机，等待同步。','Saved locally. Sync pending.'));
    }catch(error){
      if(!dialog.open||revision!==current||scope()!==before)return;
      dialog.querySelector('[data-term-reload]').hidden=false;
      const status=dialog.querySelector('[role=status]');
      status.hidden=false;status.textContent=error.message;status.focus();
    }finally{busy=false;dialog.removeAttribute('aria-busy');}
  });
  return {open,clear,refresh:()=>{if(dialog.open&&!busy)render();}};
}

import {scheduleBanner,scheduleActionText} from './schedule-check.js?v=20270101.12';
import {scheduleIndex,duplicatePlan} from './schedule-index.js?v=20270101.12';
import {financeDay,recurrenceLabel,recurrenceRecord,periodOccurrence} from './recurrence.js?v=20270101.12';
import {canReconcile,planSnapshot,receiptReview,matchMode,receiptRefund} from './recurring-match.js?v=20270101.12';
import {nativeAmount,paymentAccountLabel} from './record-options.js?v=20270101.12';
import {logSnapshot} from './ledger-activity.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';
import {localText as say} from './locale.js?v=20270101.12';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const reasons={
  several:'有多笔候选，请选择实际对应的流水',plans:'有多个计划符合，请核对归属',name:'账户、日期和金额一致，名称不同',
  amount:'名称一致，金额不同',date:'名称与金额一致，付款日不同',refund:'原单发生过退款，请核对净额',exact:'名称、账户、日期和金额一致'
};
const actions={attached:'已关联账单来源',detach:'已解除账单来源',statement:'导入时关联',reverted:'已撤销本批关联',automatic:'自动关联',confirm:'已确认关联',ignore:'已排除',restore:'取消排除',unlink:'解除关联',removed:'原单已删除',changed:'原单已修改',restored:'已恢复关联',resume:'恢复本期登记'};
const labels={automatic:'自动关联',confirm:'人工确认',statement:'导入时关联'};

export function matchButton(row,day,label,style='link-button'){
  if(!canReconcile(row))return '';
  return `<button type="button" class="${style}" data-receipt-check="${esc(row.id)}" data-receipt-day="${esc(day)}">${label}</button>`;
}

export function createReceiptCheck({stateOf,scope,canEdit,commit,refresh,notify,showLog,confirmAction,requestID,online,reload}){
  const dialog=document.querySelector('#receipt-check');
  const payloads=new WeakMap();
  let planID='',day='',owner='',busy=false;
  function open(id,value){
    const state=stateOf(),row=state.commitments.find(r=>r.id===id);
    if(!canReconcile(row))return notify('计划已变化，请重新核对','error');
    planID=id;day=value||financeDay();owner=scope();
    render();
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
  }
  function render(message=''){
    const state=stateOf(),row=state.commitments.find(r=>r.id===planID);
    if(!row||scope()!==owner){dialog.close();return;}
    const writable=canEdit()&&!duplicatePlan(state,row,day);
    const payer=state.accounts.find(a=>a.id===row.cashAccountID);
    const amount=value=>esc(nativeAmount(value,payer?.currency));
    const mode=matchMode(row),auto=mode==='exact';
    const actual=recurrenceRecord(state,row,day);
    const review=receiptReview(state,row,day);
    const due=review?.day||actual?.periodMatch?.day||periodOccurrence(row,day).due||day;
    const history=(row.receiptHistory||[]);
    const byID=new Map(state.logs.map(log=>[log.id,log]));
    const receipt=log=>`<button type="button" class="rc-ledger" data-rc-log="${esc(log.id)}"><strong translate="no">${esc(log.title)}</strong>${uiIcon('chevron')}</button>`;
    const badge=actual?(actual.statementReceipt?'已核对来源':labels[actual.periodMatch?.mode]||'已入账'):review?'待核对':'匹配规则';
    const candidate=({log,amount:value,reason,refund})=>`<section class="rc-candidate">
      <div class="rc-split">${receipt(log)}<strong>${amount(value)}</strong></div>
      <small>${receiptDate(log)} · <span>${reasons[reason]}</span></small>
      ${refund?`<small>已退 ${amount(refund)} · 净额 ${amount(value-refund)}</small>`:''}
      ${writable?`<div class="rc-buttons">
        <button type="button" class="secondary-button" data-rc="ignore" data-rc-id="${esc(log.id)}">排除这笔</button>
        ${refund<value?`<button type="button" class="primary-button" data-rc="confirm" data-rc-id="${esc(log.id)}">关联已有流水</button>`:''}</div>`:''}
      </section>`;
    const result=()=>{
      if(!actual)return review?review.candidates.map(candidate).join(''):'';
      const paid=Math.abs(actual.entries[0]?.monetaryDelta||0);
      const refund=receiptRefund(state,actual);
      const evidence=actual.statementReceipt;
      const source=evidence?`<div class="rc-evidence"><small>${say('账单来源','Statement source')} · ${esc(({table:say('通用表格','Spreadsheet'),wechat:say('微信支付','WeChat Pay'),alipay:say('支付宝','Alipay')})[actual.importKey?.split(':')[0]]||'—')}</small>
        <strong translate="no">${esc(evidence.counterparty||'—')}</strong>
        <small translate="no">${esc([financeDay(evidence.occurredAt),evidence.method].filter(Boolean).join(' · '))}</small>
        ${evidence.memo?`<small translate="no">${esc(evidence.memo)}</small>`:''}</div>`:'';
      return `<section class="rc-candidate"><div class="rc-split">${receipt(actual)}<strong>${amount(paid)}</strong></div>
        <small>${receiptDate(actual)} · <span>${actual.periodMatch?.mode?labels[actual.periodMatch.mode]:actual.statementBatch?'导入时关联':'周期入账'}</span></small>
        ${refund?`<small>已退 ${amount(refund)} · 净额 ${amount(paid-refund)}</small>`:''}
        ${source}
        ${writable&&(evidence||actual.kind!=='commitmentTrigger')?`<div class="rc-buttons"><button type="button" class="secondary-button" data-rc="${evidence?'detach':'unlink'}" data-rc-id="${esc(actual.id)}">${evidence?'解除账单来源':'解除关联'}</button></div>`:''}</section>`;
    };
    const receiptDate=log=>esc(financeDay(log.occurredAt));
    dialog.innerHTML=`<div class="dialog-heading"><h2 id="receipt-check-title" tabindex="-1">核对周期收支</h2>
      <button class="close-button" type="button" aria-label="关闭" data-rc-close>×</button></div>
      <div class="rc-profile"><div class="rc-split"><h3 translate="no">${esc(row.name)}</h3><strong>${amount(row.amount)}</strong></div>
        <div class="rc-split"><small>${esc(recurrenceLabel(row))} · <span translate="no">${payer?esc(paymentAccountLabel(payer)):'—'}</span></small>
        <span class="rc-badge">${badge}</span></div></div>
      ${scheduleBanner(scheduleIndex(state).byPlan.get(row.id))}
      <p role="status" class="rc-status" tabindex="-1" ${message?'':'hidden'}>${esc(message)}</p>
      <button type="button" hidden class="link-button" data-rc-reload>刷新后核对</button>
      ${actual||review?`<div class="rc-occurrence"><div class="rc-split"><h3>${esc(due)}</h3>${review&&row.autoTrigger?'<small>本期自动入账已暂停</small>':''}</div>
        ${result()}
        ${review&&!review.candidates.length?`<p>请先确认是否仍需登记本期。</p>${writable?'<button type="button" class="secondary-button" data-rc="resume">恢复本期登记</button>':''}`:''}</div>`:''}
      <div class="rc-rule"><div class="rc-split"><h3>新流水自动关联</h3>
      ${writable?`<button type="button" role="switch" aria-label="新流水自动关联" aria-checked="${auto}" data-rc="mode"><i></i></button>`:`<small>${auto?'已开启':'已暂停'}</small>`}</div>
        <p>${auto?'新流水与计划的名称、账户、方向、到期日和金额都一致且只有一个匹配时，自动关联。':'仅提示可能匹配的流水，由你确认。'}</p>
        <small>仅关联已有流水，不会扣款或新增交易。</small></div>
      ${history.length?`<details class="rc-history"><summary>核对记录</summary>${history.map(e=>{
        const log=byID.get(e.logID);
        const restore=e.action==='ignore'&&log?.ignoredOccurrences?.includes(JSON.stringify([row.id,e.period]))&&writable;
        return `<div><strong>${e.batchID?e.action==='unlink'?say('批量撤销','Batch undone'):say('批量关联','Matched in batch'):e.action==='mode'?e.mode==='exact'?'已开启自动关联':'已暂停自动关联':scheduleActionText(e.action)||actions[e.action]||'已更新'}</strong>
          <time>${esc(financeDay(e.at))}</time>
          ${e.day?`<small><span>计划日</span> ${esc(e.day)}</small>`:''}
          ${log?receipt(log):''}
          ${restore?`<button type="button" data-rc="restore" data-rc-id="${esc(log.id)}" data-rc-day="${esc(e.day)}" class="link-button">取消排除</button>`:''}</div>`;
      }).join('')}</details>`:''}
      ${!writable?'<p>当前为只读账本</p>':''}`;
    for(const b of dialog.querySelectorAll('[data-rc]')){
      const action=b.dataset.rc,log=byID.get(b.dataset.rcId);
      const input={recordType:'recurringMatch',action,commitmentID:row.id,expectedPlan:planSnapshot(row),id:requestID()};
      if(action==='mode')input.mode=auto?'review':'exact';
      else input.day=b.dataset.rcDay||due;
      if(log)Object.assign(input,{logID:log.id,expectedLog:logSnapshot(log),expectedRefund:receiptRefund(state,log)});
      if(action==='detach')input.expectedSource=log.importKey;
      payloads.set(b,input);
    }
    if(message)dialog.querySelector('[role=status]').focus();
  }
  dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
  dialog.addEventListener('close',()=>{if(!dialog.open){dialog.replaceChildren();planID=owner=day='';}});
  dialog.addEventListener('click',async e=>{
    if(busy)return;
    if(e.target.closest('[data-rc-close]'))return dialog.close();
    if(e.target.closest('[data-rc-reload]')){
      const id=planID,value=day,before=owner;
      dialog.close();
      try{await reload();if(before===scope())open(id,value);}
      catch(error){notify(error.message,'error');}
      return;
    }
    const linked=e.target.closest('[data-rc-log]');
    if(linked){dialog.close();return showLog(linked.dataset.rcLog);}
    const button=e.target.closest('[data-rc]'),input=payloads.get(button);
    if(!input||!canEdit()||!owner||owner!==scope())return;
    const {action,mode}=input;
    const changes={
      detach:['解除账单来源？','保留原流水和周期登记。再次导入同一账单时需重新核对。','解除账单来源'],
      unlink:['解除关联？','保留原流水，本期转为待核对，自动入账暂停。','解除关联'],
      resume:['恢复本期登记？','若已开启定时自动入账，接下来可能新增一笔计划流水。','恢复本期登记'],
      confirm:['关联已有流水？','这笔流水将核销本期，不会再次记账。','确认关联'],
      mode:mode==='exact'?['开启自动关联？','仅处理之后新增的唯一精确匹配。金额或名称有差异时仍需你核对。','开启自动关联']:null
    };
    const selected=changes[action],requestOwner=owner;
    if(selected&&!await confirmAction({title:selected[0],text:selected[1],confirmLabel:selected[2]}))return;
    if(!dialog.open||requestOwner!==scope()||!canEdit()||!dialog.contains(button))return;
    busy=true;dialog.setAttribute('aria-busy','true');
    try{
      await commit(input);
      if(requestOwner!==scope())return;
      refresh();
      const label=action==='mode'?(mode==='exact'?'已开启自动关联':'已暂停自动关联'):actions[action];
      if(dialog.open)render(online()?label:say('已保存在本机，等待同步。','Saved on this device. Sync pending.'));
    }catch(err){
      if(requestOwner===scope()&&dialog.open){
        const feedback=dialog.querySelector('[role=status]');
        dialog.querySelector('[data-rc-reload]').hidden=!online();
        feedback.hidden=false;feedback.textContent=err.message||'操作失败，请重试';feedback.focus();
      }
    }finally{
      dialog.removeAttribute('aria-busy');busy=false;
    }
  });
  return {open,refresh:()=>{if(dialog.open&&!busy)render();},clear:()=>{dialog.close();dialog.replaceChildren();planID=owner=day='';}};
}

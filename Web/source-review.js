import {isPaymentSource,sourceRequest} from './payment-sources.js?v=20270101.12';
import {financeDay} from './recurrence.js?v=20270101.12';
import {nativeAmount,paymentAccountLabel} from './record-options.js?v=20270101.12';
import {localText as say} from './locale.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sources={table:['通用表格','Spreadsheet'],wechat:['微信支付','WeChat Pay'],alipay:['支付宝','Alipay']};
const labels={attached:['已补充账单来源','Statement attached'],detach:['已解除来源','Source detached'],reverted:['已撤销导入','Import reversed']};
const sourceName=key=>say(...(Object.hasOwn(sources,key)?sources[key]:['账单','Statement']));
export const sourceReason=reason=>reason==='ticket'?say('车次或航班、方向一致','Same service and direction'):
  reason==='name'?say('商户或名称相同','Matching merchant or title'):
  reason==='amount'?say('仅金额相同，请核对用途','Same amount. Check the purpose.'):say('已核对','Reviewed');
export function sourceBatchButton(batch){
  return batch?.matched&&!batch.undoneAt?`<button class="link-button" type="button" data-source-batch="${esc(batch.id)}" aria-haspopup="dialog">
    ${say('查看已关联原单','View matched entries')} ${uiIcon('chevron')}</button>`:'';
}
const time=value=>esc(financeDay(value));
const current=log=>isPaymentSource(log)&&log.importKey;
function sourceHTML(log,writable,online){
  const evidence=log.statementReceipt,events=log.paymentSourceHistory||[];
  if(!current(log)&&!events.length)return '';
  const live=current(log);
  const event=e=>`<li><time>${time(e.at)}</time><span>${say(...(Object.hasOwn(labels,e.action)?labels[e.action]:labels.attached))} · ${sourceName(e.source)}</span></li>`;
  return `<section class="sr-evidence" aria-label="${say('来源核对','Statement match')}">
    ${live?`<div class="sr-head"><strong>${sourceName(log.importKey.split(':')[0])} · ${say('已关联原单','Matched')}</strong>
      <time>${time(evidence.occurredAt)}</time></div>
      <p translate="no">${esc(evidence.counterparty||evidence.memo||'—')}</p>
      ${evidence.memo&&evidence.counterparty&&evidence.memo!==evidence.counterparty?`<p translate="no">${esc(evidence.memo)}</p>`:''}
      <small>${evidence.basis==='amount'?say('已手动核对同日同额的交易','Manually checked on the same day for the same amount'):
        sourceReason(evidence.basis)} · ${say('沿用原流水，余额不变','Original transaction kept. Balance unchanged.')}</small>`:''}
    <div class="sr-links"><details><summary>${say('来源记录','Source history')} · ${events.length}</summary>
      <ol>${events.map(event).join('')}</ol></details>
      ${live&&writable?`<button type="button" class="link-button" data-source-detach ${online?'':'disabled'}>${say('解除来源','Detach source')}</button>`:''}
    </div>
    ${live&&writable&&!online?`<small>${say('请先恢复连接并同步本机记录','Reconnect and sync local changes first.')}</small>`:''}
    <div role="status" tabindex="-1" data-source-status hidden></div>
  </section>`;
}

export function createSourceReview({stateOf,scope,canEdit,online,requestID,commit,confirmAction,notify,refresh,reload,showLog}){
  const dialog=document.querySelector('#source-review'),detail=document.querySelector('#detail-dialog');
  let displayed=null,owner='',batchID='',pending=null,busy=false,rendered=null,limit=20;
  function clear(){
    owner=batchID='';pending=displayed=rendered=null;
    if(dialog.open)dialog.close();
    dialog.replaceChildren();
  }
  function detailHTML(log){
    displayed={log,owner:scope()};pending=null;
    return sourceHTML(log,canEdit(),online());
  }
  function render(){
    if(owner!==scope())return clear();
    const state=stateOf(),batch=state.statementBatches?.find(b=>b.id===batchID);
    if(!batch||batch.undoneAt)return clear();
    const accounts=new Map(state.accounts.map(a=>[a.id,a]));
    rendered=state;
    const logs=state.logs.filter(l=>l.statementReceipt?.batchID===batchID);
    const row=log=>{
      const line=log.entries[0],acct=accounts.get(line.accountID),source=log.statementReceipt;
      const name=source.counterparty||source.memo;
      return `<button type="button" class="sr-entry" data-log-id="${esc(log.id)}">
        <span><strong translate="no">${esc(log.title)}</strong>
          <small>${time(log.occurredAt)} · <span translate="no">${esc(acct?paymentAccountLabel(acct):'—')}</span></small>
          ${name&&name!==log.title?`<small translate="no">${esc(name)}</small>`:''}
          <small>${sourceReason(source.basis)}</small></span>
        <span><b>${esc(nativeAmount(Math.abs(line.monetaryDelta),acct?.currency))}</b>${uiIcon('chevron')}</span></button>`;
    };
    dialog.innerHTML=`<div class="dialog-heading"><h2 id="source-review-heading" tabindex="-1">${say('本批关联原单','Matched transactions')}</h2>
      <button type="button" class="close-button" data-sr-close aria-label="${say('关闭','Close')}">×</button></div>
      <section class="rc-profile"><strong>${say('仍有关联 ','Still linked ')}${logs.length} / ${Number(batch.matched)||0}</strong>
        <small>${esc(batch.first)} — ${esc(batch.last)} · ${say('仅补充来源，未重复入账。','Only the source was added. No double posting.')}</small></section>
      <div class="sr-results">${logs.slice(0,limit).map(row).join('')||`<p>${say('本批已无关联原单。','No matches remain in this import.')}</p>`}</div>
      ${logs.length>limit?`<button type="button" class="secondary-button" data-sr-more>${say('查看更多','Show more')} · ${logs.length-limit}</button>`:''}`;
  }
  document.addEventListener('click',event=>{
    const b=event.target.closest('[data-source-batch]');
    if(!b)return;
    owner=scope();batchID=b.dataset.sourceBatch;limit=20;
    render();
    if(batchID&&!dialog.open){dialog.showModal();dialog.scrollTop=0;dialog.querySelector('h2').focus();}
  });
  dialog.addEventListener('click',event=>{
    if(event.target.closest('[data-sr-close]'))dialog.close();
    if(event.target.closest('[data-sr-more]')){
      const previous=limit;limit+=20;render();dialog.querySelectorAll('[data-log-id]')[previous]?.focus();
    }
  });
  dialog.addEventListener('close',()=>{if(!dialog.open){batchID=owner='';rendered=null;dialog.replaceChildren();}});
  detail.addEventListener('close',()=>{if(!detail.open)displayed=pending=null;});
  const visible=current=>detail.open&&displayed===current&&current.owner===scope()&&detail.querySelector('.sr-evidence');
  async function send(input,view){
    if(!canEdit()||!online()||!visible(view)||busy)return;
    busy=true;
    const area=detail.querySelector('.sr-evidence');
    area.setAttribute('aria-busy','true');
    try{
      await commit(input);
      if(view.owner!==scope())return;
      pending=null;refresh();
      if(visible(view))showLog(input.logID);
      notify(say('已解除账单来源，保留原流水','Source detached. Transaction kept.'));
    }catch(error){
      if(!visible(view))return;
      pending=error.retryable?input:null;
      area.querySelector('[data-source-detach]').disabled=true;
      const status=area.querySelector('[data-source-status]');
      status.hidden=false;
      status.innerHTML=`<p>${esc(error.message)}</p><button type="button" class="link-button" data-sr-reload>${say('刷新核对','Reload')}</button>
        ${pending?`<button type="button" class="secondary-button" data-sr-retry>${say('重试原请求','Retry request')}</button>`:''}`;
      status.focus();
    }finally{busy=false;area.removeAttribute('aria-busy');}
  }
  detail.addEventListener('click',async event=>{
    const view=displayed;
    if(!view||!visible(view)||busy)return;
    if(event.target.closest('[data-sr-retry]')&&pending)return send(pending,view);
    if(event.target.closest('[data-sr-reload]')){
      detail.close();
      try{
        await reload();
        if(view.owner===scope()&&stateOf().logs.some(l=>l.id===view.log.id))showLog(view.log.id);
      }catch(error){notify(error.message,'error');}
      return;
    }
    if(!event.target.closest('[data-source-detach]')||!canEdit()||!online())return;
    const input=sourceRequest(view.log,requestID());
    if(await confirmAction({title:say('解除这份账单来源？','Detach this statement source?'),
      text:say('保留原流水、退款和行程。解绑后可改金额或账户，重新导入同一订单时需再次核对。',
        'Keep the transaction, refunds and trip. You can edit the amount or account. Reimporting this order requires review again.'),
      confirmLabel:say('解除来源','Detach source')}))await send(input,view);
  });
  function update(){
    if(displayed&&scope()!==displayed.owner)displayed=pending=null;
    if(dialog.open&&(owner!==scope()||rendered!==stateOf()))render();
  }
  return {clear,detailHTML,update};
}

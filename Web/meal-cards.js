import {isMealCard,mealFundingAccount,paymentAccountLabel} from './record-options.js?v=20270101.12';
import {mealCardSummary,formatMoney,paymentAccountRemoval} from './model.js?v=20270101.12';
import {financeDay} from './recurrence.js?v=20270101.12';
import {starterHTML} from './record-scenes.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=value=>formatMoney(Math.abs(value));
const actions={add:'新增饭卡',edit:'编辑饭卡',charge:'充值',refund:'退余额',deposit:'交押金',release:'退押金',resolve:'核对押金',spend:'记用餐'};
function button(action,id,primary=false){
  return '<button type="button" class="'+(primary?'primary':'secondary')+'-button" data-meal-action="'+action+'" data-meal-id="'+esc(id)+'">'+actions[action]+'</button>';
}

export function mealCardsHTML(state,{writable}){
  const cards=state.accounts.filter(isMealCard);
  const active=cards.filter(a=>!a.archived);
  const archived=cards.filter(a=>a.archived);
  const rows=active.map(card=>{
    const s=mealCardSummary(state,card),id=esc(card.id);
    const history=s.history.slice(0,8).map(({row,day,delta,held})=>{
      const other=state.accounts.find(a=>a.id===row.entries.find(e=>e.accountID!==card.id)?.accountID);
      const label=other?paymentAccountLabel(other):row.kind==='expense'?'餐饮':'消费退款';
      return '<button type="button" data-log-id="'+esc(row.id)+'"><time>'+day.slice(5)+'</time><span>'+esc(row.title)+'<small>'+esc(label)+(row.mealPending?' · 押金待核对':held?' · 押金 '+money(held):'')+'</small></span><b>'+(delta<0?'−':'+')+money(delta)+'</b></button>';
    }).join('');
    return `<article class="card meal-card">
      <div class="meal-intro"><div class="meal-face"><div>${uiIcon('meal')}<strong>${esc(card.name)}</strong></div>
        <small>${s.pending?'暂可用餐费':'可用餐费'}</small><strong>${money(s.available)}</strong>
        <footer>可退押金 ${money(s.deposit+s.pending)}${s.pending?' · 待核对':''}</footer></div>
        <div class="meal-figures"><div>本月转入<b>${money(s.charged)}</b></div><div>本月用餐 · ${s.count} 次<b>${money(s.spent)}</b></div></div>
        ${writable?`<div class="meal-actions">${button('spend',id,true)}${button('charge',id)}</div>`:''}
      </div>
      <div class="meal-records">${s.pending?`<div class="meal-warning">充值款里是否包含 ${money(s.pending)} 押金？核对前先预留这部分。${writable?button('resolve',id):''}</div>`:''}
      <header><strong>最近流水</strong><button class="link-button" data-account-ledger="${id}">全部流水</button></header>
      <div class="meal-list">${history||'<p class="data-caption">充值后再记用餐，只有实际用餐计入餐饮支出。</p>'}</div>
      ${writable?`<div class="meal-actions">${button('edit',id)}${button('refund',id)}${!s.pending?button('deposit',id):''}${s.deposit?button('release',id):''}
        <button type="button" class="link-button" data-payment-remove="${id}">${paymentAccountRemoval(state,card)==='delete'?'删除':'归档'}</button></div>`:''}</div></article>`;
  }).join('');
  const starter=()=>starterHTML({tone:'meal',title:'单独管理餐费和押金',
    note:'充值只在账户之间转移资金。可退押金单独保留，每次刷卡用餐才计入餐饮消费。',
    heading:'从哪一步开始',
    options:[
      {icon:'card',label:'新办一张饭卡',hint:'建档后再登记首笔充值',attrs:'data-meal-action="add" data-meal-start="new"'},
      {icon:'wallet',label:'已有余额的饭卡',hint:'从当前可用餐费开始',attrs:'data-meal-action="add" data-meal-start="existing"'}
    ]});
  return (rows||starter())+
    archived.map(a=>'<article class="card meal-actions">已归档 · '+esc(a.name)+(writable?'<button class="link-button" data-payment-restore="'+esc(a.id)+'">恢复使用</button>':'')+'</article>').join('');
}

export function mealCardUI({getState,writable,commitLog,commitRecord,renderAfterMutation,toast,openLogDialog}){
  const dialog=document.querySelector('#meal-dialog'),form=dialog.querySelector('form');
  function open(action,id,start){
    if(!writable()||!Object.hasOwn(actions,action))return;
    const state=getState(),card=state.accounts.find(a=>a.id===id&&isMealCard(a));
    if(action!=='add'&&(!card||card.archived))return;
    if(action==='spend')return openLogDialog('expense',{accountID:id,title:'食堂用餐'});
    const info=card&&mealCardSummary(state,card);
    const pending=info?.history.find(item=>item.row.mealPending);
    const profile=['add','edit'].includes(action),resolve=action==='resolve',outgoing=['refund','release'].includes(action);
    const source=state.accounts.filter(mealFundingAccount).map(a=>'<option value="'+esc(a.id)+'">'+esc(paymentAccountLabel(a))+'</option>').join('');
    const hint=profile?(start==='new'?'保存后点击充值，可同时登记可退押金。':'期初只填开始记账前的可用餐费，不含可退押金。'):
      resolve?'这笔付款共 '+money(pending.delta)+'。选择已含押金不会再次扣款，另付则会新增一笔押金转账。':
      outgoing?'原路退回只减少饭卡资产，不计收入。':'充值和可退押金都不计消费。信用支付仍会增加待还金额。';
    form.innerHTML=`<header><h2 id="meal-title">${actions[action]}</h2><button type="button" class="secondary-button" data-meal-close>取消</button></header>
      ${profile?`<label>饭卡名称<input name="name" maxlength="64" required value="${esc(card?.name)}" placeholder="例如 单位食堂"></label>
        <label>期初可用餐费<input name="opening" type="number" min="0" step="0.01" value="${card?.openingBalance||0}" ${info?.history.length?'readonly':''} required></label>`:
        `<strong>${esc(card.name)} · 当前可用 ${money(info.available)}</strong>
        ${resolve?`<label>押金 ${money(pending.row.mealPending)}<select name="mode"><option value="included">已包含在该笔付款内</option><option value="separate">另有一笔付款</option></select></label>`:
          `<label>${action==='charge'?'实付总额':actions[action]+'金额'}<input name="amount" type="number" step="0.01" min="0.01" required inputmode="decimal" ${outgoing?'max="'+(action==='release'?info.deposit:info.available)+'"':''} placeholder="0.00"></label>
          ${action==='charge'?'<label>其中含押金<input name="held" type="number" step="0.01" min="0" placeholder="0.00"></label>':''}`}
        <label>${outgoing?'退回到账户':'付款账户'}<select name="source" required><option value="">请选择账户</option>${source}</select></label>
        <label>发生日期<input name="day" type="date" required value="${pending&&resolve?pending.day:financeDay()}" max="${financeDay()}"></label>`}
      <p class="data-caption">${hint}</p><output role="status"></output><button type="submit" class="primary-button">确认${profile?'保存':resolve?'核对':actions[action]}</button>`;
    form.querySelector('[data-meal-close]').onclick=()=>dialog.close();
    const f=form.elements,feedback=form.querySelector('output');
    form.oninput=()=>{
      feedback.textContent='';
      if(resolve)for(const field of [f.source,f.day])field.closest('label').hidden=field.disabled=f.mode.value==='included';
      if(action==='charge'&&Number(f.amount.value)>0)feedback.textContent='可用餐费增加 '+money(Math.max(0,f.amount.value-f.held.value));
    };
    form.oninput();
    form.onsubmit=async e=>{
      e.preventDefault();
      const submit=form.querySelector('[type=submit]');
      if(submit.disabled)return;
      submit.disabled=true;
      try{
        const occurredAt=f.day?.value+'T09:00:00+08:00';
        if(profile)await commitRecord({recordType:'mealCard',id:card?.id,name:f.namedItem('name').value,openingBalance:f.opening.value});
        else if(resolve)await commitRecord({recordType:'mealAllocation',logID:pending.row.id,mode:f.mode.value,fromAccountID:f.source.value,occurredAt});
        else await commitLog({kind:'transfer',fromAccountID:outgoing?id:f.source.value,toAccountID:outgoing?f.source.value:id,
          amount:f.amount.value,mealDeposit:['deposit','release'].includes(action)?f.amount.value:f.held?.value||0,occurredAt});
        dialog.close();renderAfterMutation();toast('饭卡记录已保存');
      }catch(error){feedback.textContent=error.message||'保存失败';}finally{submit.disabled=false;}
    };
    if(start==='new')f.opening.closest('label').hidden=true;
    if(start==='existing')f.opening.value='';
    dialog.showModal();
  }
  document.addEventListener('click',event=>{
    const target=event.target.closest('[data-meal-action]');
    if(target)open(target.dataset.mealAction,target.dataset.mealId,target.dataset.mealStart);
  });
  return {open};
}

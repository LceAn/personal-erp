import {cardInstallmentAmounts,estimatedInstallmentSchedule,roundMoney} from './model.js?v=20270101.12';
import {financeDay} from './recurrence.js?v=20270101.12';
import {nativeAmount} from './record-options.js?v=20270101.12';

export function termPicker(mode,terms) {
  const id=mode+'-installment-terms';
  const count=Number(terms)||'';
  return `<div class="credit-choice" data-term-picker hidden>
    <div class="credit-options" role="group" aria-label="信用卡付款方式">
      ${[0,3,6,12,24].map(n=>`<button type="button" data-terms="${n||''}">${n?n+' 期':'一次付清'}</button>`).join('')}
      <button type="button" data-other-terms aria-label="设置其他期数">其他</button>
      <input type="number" name="cardInstallmentTerms" id="${id}" aria-label="自定义信用卡分期期数" data-initial="${count}" value="${count}" min="2" max="60" step="1" inputmode="numeric" disabled placeholder="其他" />
    </div>
    <small data-term-estimate aria-live="polite"></small>
  </div>`;
}
export function bindTerms(host,refresh) {
  host.querySelector('[data-term-picker]')?.addEventListener('click',event=>{
    const picker=host.querySelector('[data-term-picker]');
    const input=picker.querySelector('input');
    if(event.target.closest('[data-other-terms]')){
      picker.dataset.custom='1';
      refresh();
      input.focus();input.select();
      return;
    }
    const button=event.target.closest('[data-terms]');
    if(!button)return;
    delete picker.dataset.custom;
    input.value=button.dataset.terms;
    refresh();
  });
}
export function updateTerms(host,card,amount,time) {
  const picker=host.querySelector('[data-term-picker]');
  if(!picker)return;
  const input=picker.querySelector('input');
  picker.hidden=input.disabled=card?.kind!=='creditCard';
  if(picker.hidden)return;
  const custom=picker.dataset.custom==='1'||!['','3','6','12','24'].includes(input.value);
  input.hidden=!custom;
  picker.querySelector('[data-other-terms]').hidden=custom;
  for(const b of picker.querySelectorAll('[data-terms]'))b.setAttribute('aria-pressed',String(b.dataset.terms===input.value));
  const count=Number(input.value),hint=picker.querySelector('small');
  hint.textContent='';
  if(!count)return;
  const parts=cardInstallmentAmounts(amount,count);
  if(!parts.length){
    hint.textContent=!Number.isInteger(count)||count<2||count>60?'期数应为 2 至 60 的整数':amount>0?'每期本金至少一分，请调整总额或期数':'请填写订单总额';
    return;
  }
  const date=Number.isFinite(time)&&estimatedInstallmentSchedule(card,time,parts)[0]?.due;
  const money=n=>nativeAmount(n,card.currency);
  hint.textContent='预计首期本金 '+money(parts[0])+(date?' · '+financeDay(date):' · 账期未设置')+
    (parts[0]!==parts.at(-1)?' · 末期 '+money(parts.at(-1)):'');
}

// Suggest the outstanding bill, never the entire credit balance by default.
// This controls the ledger only. A suggestion never posts a payment.
export function repaymentOptions(card) {
  if(!card)return [];
  const due=roundMoney(Math.min(card.statement.dueAmount,card.balance));
  const options=[['本期应还',due],['最低还款',Math.min(due,card.statement.minimumPayment)],['全部待还',card.balance]];
  return options.filter(([,v],i)=>v>0&&options.findIndex(([,n])=>n===v)===i);
}

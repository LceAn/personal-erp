import {creditLine, roundMoney} from './model.js?v=20270101.12';
import {financeDay} from './recurrence.js?v=20270101.12';
import {nativeAmount, paymentAccountLabel} from './record-options.js?v=20270101.12';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const money = (amount, currency) => esc(nativeAmount(amount, currency));
const label = card => esc(paymentAccountLabel(card));

function difference(before, after, currency) {
  if (!before) return '首次登记';
  const delta = roundMoney(after - before);
  if (!delta) return '额度未变';
  return (delta > 0 ? '提额 +' : '降额 −') + money(Math.abs(delta), currency);
}

export function creditHistoryHTML(state, cardID = '', writable = false) {
  const line = cardID && creditLine(state, cardID);
  const cards = (line?.owner ? [line.owner] : state.accounts).filter(card => card.kind === 'creditCard');
  const records = cards.flatMap(card => (card.creditLimitHistory || []).map(entry => ({card, entry})))
    .sort((a, b) => b.entry.day.localeCompare(a.entry.day) || b.entry.createdAt.localeCompare(a.entry.createdAt));
  // Imported cards can have a date with neither amount. Keep these separate
  // from verified changes until the user supplies both amounts.
  const pending = new Map();
  for (const card of cards) {
    const group = line || creditLine(state, card.id);
    const owner = card;
    const dates = [card.lastLimitIncreaseAt, ...(card.creditLimitHistory || []).map(row => row.previousIncreaseAt)];
    for (const date of dates) {
      const day = String(date || '').slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day > financeDay() || !Number.isFinite(Date.parse(day))) continue;
      if ((card.creditLimitHistory || []).some(row => row.day === day && row.before && row.after > row.before)) continue;
      pending.set(owner.id + ':' + day, {owner, day, editable:group.editable});
    }
  }
  const missing = [...pending.values()].sort((a,b) => b.day.localeCompare(a.day)).map(({owner,day,editable}) =>
    `<li class="limit-missing"><div><strong>${label(owner)}</strong>${writable && editable ?
      `<button type="button" class="secondary-button" data-fill-limit="${esc(owner.id)}" data-day="${day}">补录金额</button>` : ''}</div>
      <small>${day} · 旧档案提额 · 金额待补</small></li>`).join('');
  const rows = records.map(({card, entry}) => {
    const {before, after, currency, day, source, note, historyOnly} = entry;
    return `<li>
      <div><strong>${label(card)}</strong><b class="${before > after ? 'is-lower' : ''}">${difference(before, after, currency)}</b></div>
      <p>${before ? money(before, currency) : '未登记'} → ${money(after, currency)}</p>
      <small><time>${esc(day)}</time> · ${historyOnly ? '补录历史' : source === 'edit' ? '编辑卡片' : '登记额度'}${note ? ' · ' + esc(note) : ''}</small>
    </li>`;
  }).join('');
  return `<h3>变更明细 <small>${records.length} 条${pending.size ? ' · '+pending.size+' 条待补' : ''}</small></h3>${rows || missing ? '<ol>' + rows + missing + '</ol>' : '<p class="limit-empty">暂无变更记录。首次调额后，这里会列出变更前后的额度。</p>'}`;
}

export function cardJournalHTML(state,card,writable) {
  const line = creditLine(state,card.id);
  if (!line) return '';
  const history = line.history;
  const last = String(line.owner?.lastLimitIncreaseAt || '').slice(0,10);
  const pending = last && !history.some(entry => entry.day === last && entry.after > entry.before && entry.before);
  const recent = history.reduce((best,row)=>!best || row.day>best.day?row:best,null);
  const summary = pending ? last+' · 金额待补' : recent ? recent.day+' · '+history.length+' 条' : '暂无';
  return `<details class="card-journal"><summary>调额记录 <span>${esc(summary)}</span></summary>
    <div class="limit-journal">${creditHistoryHTML(state, card.id, writable)}
    ${writable ? '<button class="link-button" data-credit-limit="'+esc(card.id)+'">＋ 登记调额</button>' : ''}</div></details>`;
}

export function createCreditLimitDialog({getState, canWrite, commitRecord, onChange}) {
  const dialog = document.getElementById('credit-limit-dialog');
  const select = dialog.querySelector('select');
  const panel = dialog.querySelector('.limit-body');
  let pending = false;
  let revision = 0;

  function render(message = '') {
    const state = getState();
    const line = select.value && creditLine(state, select.value);
    const {cards, owner, editable, limit} = line || {};
    const today = financeDay();
    const currency = owner?.currency || '人民币';
    const last = String(owner?.lastLimitIncreaseAt || '').slice(0, 10);
    const shared = cards?.length > 1;
    const summary = !line ? '' : !editable ? '<p>请先在卡片管理中核对卡片关系。</p>' :
      `<div class="limit-current"><div><span>${shared ? '当前共享额度' : '当前额度'}</span><strong>${limit ? money(limit, currency) : '待登记'}</strong></div>
        ${last ? '<small>上次提额 ' + esc(last) + '</small>' : ''}
        ${shared ? '<p>同银行 ' + cards.length + ' 张卡共用额度。本次记录归入 ' + label(owner) + '。</p>' : ''}
      </div>`;
    const formHTML = editable && canWrite() ? `<form class="limit-form" autocomplete="off">
      <div class="limit-tabs"><button type="button" aria-pressed="true" data-mode="current">登记调额</button>
        <button type="button" aria-pressed="false" data-mode="history">补录历史</button></div>
      <div class="limit-fields">
        <label hidden>原额度<input required disabled name="before" type="number" min="0.01" step="0.01" inputmode="decimal"></label>
        <label>新额度（${esc(currency)}）<input required name="creditLimit" type="number" min="0.01" step="0.01" inputmode="decimal" placeholder="调整后的总额度"></label>
        <label>变更日期<input required name="day" type="date" value="${today}" min="1900-01-01" max="${today}"></label>
        <label>备注（选填）<input name="note" maxlength="120" placeholder="如银行主动提额"></label>
      </div>
      <div class="limit-save"><span role="status"></span><button type="submit" class="primary-button">保存变更</button></div>
      <p role="alert" hidden></p>
    </form>` : '';
    panel.innerHTML = summary + formHTML + '<div class="limit-journal">' + creditHistoryHTML(state, select.value, canWrite()) + '</div>';
    const form = panel.querySelector('form');
    if (!form) return;
    const accountID = select.value;
    const {before, creditLimit, day, note} = form.elements;
    const preview = form.querySelector('[role=status]');
    const error = form.querySelector('[role=alert]');
    const submit = form.querySelector('[type=submit]');
    let historyOnly = false;
    function update() {
      const old = historyOnly ? Number(before.value) : limit;
      const next = Number(creditLimit.value);
      preview.innerHTML = (historyOnly ? '只补记录，当前额度不变' : '同步更新额度，不计入收支') +
        (next > 0 && (!historyOnly || old > 0) ? '<br><b>' + difference(old, next, currency) + '</b>' : '');
      error.hidden = true;
    }
    update();
    if (message) preview.textContent = message;
    form.addEventListener('input', update);
    form.querySelectorAll('[data-mode]').forEach(button => button.addEventListener('click', () => {
      historyOnly = button.dataset.mode === 'history';
      form.querySelectorAll('[data-mode]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      before.disabled = before.parentElement.hidden = !historyOnly;
      submit.textContent = historyOnly ? '保存历史' : '保存变更';
      update();
      (historyOnly ? before : creditLimit).focus();
    }));
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (pending || !canWrite()) return;
      const token = revision;
      const input = {recordType:'creditLimitChange', accountID, ownerID:owner.id, poolKey:line.key, currency:owner.currency,
        expectedLimit:limit, day:day.value, creditLimit:creditLimit.value, note:note.value, historyOnly, before:before.value};
      pending = true;
      select.disabled = form.inert = true;
      try {
        await commitRecord(input);
        onChange();
        if (token === revision && dialog.open) {
          render(historyOnly ? '已补录，当前额度不变' : '已更新额度并保存记录');
          panel.querySelector('.limit-journal li')?.scrollIntoView({block:'nearest'});
        }
      } catch (e) {
        error.textContent = e.message || '登记失败，请重试';
        error.hidden = false;
      } finally {
        pending = false;
        select.disabled = form.inert = false;
      }
    });
  }

  dialog.querySelector('[data-limit-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    revision++;
    panel.replaceChildren();
    select.replaceChildren();
  });
  select.addEventListener('change', () => render());
  panel.addEventListener('click', event => {
    const button = event.target.closest('[data-fill-limit]');
    if (!button || pending || !canWrite()) return;
    select.value = button.dataset.fillLimit;
    render();
    panel.querySelector('[data-mode=history]').click();
    panel.querySelector('[name=day]').value = button.dataset.day;
    dialog.scrollTop = 0;
  });
  function open(id = '', date = '') {
    revision++;
    const cards = getState().accounts.filter(card => card.kind === 'creditCard');
    select.innerHTML = '<option value="">全部信用账户 · 选择一张卡登记</option>' +
      cards.map(card => `<option value="${esc(card.id)}">${label(card)}${card.parentCardID ? '（附属卡）' : ''}</option>`).join('');
    select.value = id;
    render();
    dialog.showModal();
    dialog.scrollTop = 0;
    if (id && date && panel.querySelector('form')) {
      panel.querySelector('[data-mode=history]').click();
      panel.querySelector('[name=day]').value = date;
    } else if (id) panel.querySelector('[name=creditLimit]')?.focus({preventScroll:true});
    else select.focus();
  }
  return {open, close: () => dialog.close()};
}

import { financeDay } from './recurrence.js?v=20270101.12';
import { uiIcon } from './icons.js?v=20270101.12';

// Browsers without a native month field expose it as a plain text input.
// The calendar and ledger draw their own title over that input, so text entry
// alone would leave the user editing an invisible field.
const valid = value => /^(?:19\d{2}|[2-9]\d{3})-(?:0[1-9]|1[0-2])$/.test(value);
const monthKey = (year, number) => `${year}-${String(number).padStart(2,'0')}`;

export function monthRange(input, today = financeDay().slice(0,7)) {
  const min = valid(input.min) ? input.min : '1900-01';
  const max = valid(input.max) ? input.max : '9999-12';
  const current = valid(input.value) ? input.value : '';
  const seed = current || today;
  const start = seed < min ? min : seed > max ? max : seed;
  return { min, max, current, today, year: Number(start.slice(0,4)) };
}

export function installMonthPicker(doc) {
  const native = doc.createElement('input');
  native.type = 'month';
  if (native.type === 'month') return;
  const field = target => target?.matches?.('input[type="month"]:not(:disabled):not([readonly])');
  const dialog = createPicker();

  function createPicker() {
    const el = doc.createElement('dialog');
    el.className = 'month-chooser';
    el.id = 'month-chooser';
    el.setAttribute('aria-labelledby','month-chooser-title');
    el.innerHTML = `<header>
      <h2 id="month-chooser-title">选择月份</h2>
      <button type="button" class="close-button" aria-label="取消选择" data-month-close></button>
    </header>
    <div class="mc-year">
      <button type="button" aria-label="上一年" data-move-year="-1">${uiIcon('chevron')}</button>
      <label><input aria-label="年份" type="number" inputmode="numeric" step="1" required>年</label>
      <button type="button" aria-label="下一年" data-move-year="1">${uiIcon('chevron')}</button>
    </div>
    <div class="mc-months" role="group" aria-label="月份"></div>
    <footer><button type="button" data-month-reset>清空</button><button type="button" data-month-now>本月</button></footer>`;
    doc.body.append(el);
    return el;
  }

  function open(input) {
    if (dialog.open) return;
    const {min, max, current, today, year} = monthRange(input);
    const number = dialog.querySelector('input');
    const grid = dialog.querySelector('.mc-months');
    const reset = dialog.querySelector('[data-month-reset]');
    const now = dialog.querySelector('[data-month-now]');
    number.min = min.slice(0,4);
    number.max = max.slice(0,4);
    number.value = year;
    now.disabled = today < min || today > max;
    now.textContent = `本月 · ${today.slice(0,4)} 年 ${Number(today.slice(5))} 月`;
    reset.hidden = input.required || !(input.id === 'log-month-filter' || input.form);
    reset.textContent = input.id === 'log-month-filter' ? '全部月份' : '清空';
    const render = () => {
      const y = Number(number.value);
      const inRange = Number.isInteger(y) && y >= Number(number.min) && y <= Number(number.max);
      dialog.querySelector('[data-move-year="-1"]').disabled = !inRange || y <= Number(number.min);
      dialog.querySelector('[data-move-year="1"]').disabled = !inRange || y >= Number(number.max);
      grid.innerHTML = Array.from({length:12},(_,i)=>{
        const date = monthKey(y,i+1);
        return `<button type="button" data-pick-month="${date}" aria-pressed="${date===current}"
          ${date===today?'aria-current="date"':''} ${!inRange||date<min||date>max?'disabled':''}>${i+1} 月</button>`;
      }).join('');
    };
    function apply(value) {
      if (value ? !valid(value) || value < min || value > max : reset.hidden) return;
      dialog.close();
      if (!input.isConnected || !field(input) || input.value === value) return;
      input.value = value;
      input.dispatchEvent(new doc.defaultView.Event('input',{bubbles:true}));
      input.dispatchEvent(new doc.defaultView.Event('change',{bubbles:true}));
    }
    number.oninput = render;
    number.onfocus = () => number.select();
    dialog.onclick = event => {
      const btn = event.target.closest('button');
      if (!btn || btn.disabled) return;
      if (btn.hasAttribute('data-month-close')) dialog.close();
      else if (btn === now) apply(today);
      else if (btn === reset) apply('');
      else if (btn.dataset.pickMonth) apply(btn.dataset.pickMonth);
      else if (btn.dataset.moveYear) {
        number.value = Number(number.value) + Number(btn.dataset.moveYear);
        render();
      }
    };
    const focusMonth = () => grid.querySelector('[aria-pressed=true]:enabled')
      || grid.querySelector('[aria-current=date]:enabled')
      || grid.querySelector('button:enabled');
    dialog.onkeydown = event => {
      if (event.target === number && event.key === 'Enter') {
        event.preventDefault();
        if (number.value && number.reportValidity()) focusMonth()?.focus();
        return;
      }
      const move = {ArrowLeft:-1,ArrowRight:1,ArrowUp:-4,ArrowDown:4}[event.key];
      if (typeof move !== 'number' || !event.target.dataset.pickMonth) return;
      event.preventDefault();
      const currentIndex = Number(event.target.dataset.pickMonth.slice(5))-1;
      grid.children[currentIndex + move]?.focus();
    };
    dialog.onclose = () => {
      dialog.onclick = dialog.onkeydown = dialog.onclose = null;
      number.oninput = number.onfocus = null;
      input.setAttribute('aria-expanded','false');
    };
    render();
    input.setAttribute('aria-expanded','true');
    dialog.showModal();
    focusMonth()?.focus();
  }
  function prepare(target) {
    if (!field(target)) return;
    target.setAttribute('inputmode','none');
    target.setAttribute('role','combobox');
    target.setAttribute('aria-controls','month-chooser');
    target.setAttribute('aria-haspopup','dialog');
    target.setAttribute('aria-expanded','false');
  }
  doc.querySelectorAll('input[type="month"]').forEach(prepare);
  doc.addEventListener('focusin',event=>prepare(event.target));
  doc.addEventListener('beforeinput',event=>{if(field(event.target))event.preventDefault();});
  doc.addEventListener('click',event=>{
    if (!field(event.target)) return;
    event.preventDefault();
    prepare(event.target);
    open(event.target);
  });
  doc.addEventListener('keydown',event=>{
    if (!field(event.target) || event.isComposing || !['Enter',' ','ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    open(event.target);
  });
}

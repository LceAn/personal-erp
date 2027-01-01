import {changedLogs,ledgerSignal} from './ledger-activity.js?v=20270101.12';
import {financeDay} from './recurrence.js?v=20270101.12';
import {formatMoney,logDisplayAmount} from './model.js?v=20270101.12';

const labels = {added:'新增',edited:'修改',removed:'移除'};
const batchSize = 30;
export function createLedgerUpdates({refresh,notify}) {
  const notice = document.querySelector('#ledger-update-notice');
  const dialog = document.querySelector('#ledger-changes');
  const list = dialog.querySelector('.change-list');
  const more = dialog.querySelector('[data-changes-more]');
  let dismissed = '', pending = '', changes = [], limit = 0;
  const clearNotice = () => {
    notice.hidden = true;
    pending = '';
    dismissed = '';
  };
  function clear() {
    clearNotice();
    changes = [];
    if (dialog.open) dialog.close();
    list.replaceChildren();
  }
  function check(activity,logs) {
    const local = ledgerSignal(logs);
    if (activity.count === local.count && activity.stamp === local.stamp) return clearNotice();
    pending = activity.count+'-'+activity.stamp;
    const delta = activity.count - local.count;
    notice.querySelector('strong').textContent = delta ? '流水净'+(delta>0?'增':'减')+' '+Math.abs(delta)+' 笔' : '流水有更新';
    notice.hidden = dismissed === pending;
  }
  notice.querySelector('button[data-ledger-review]').addEventListener('click',()=>refresh({review:true}));
  notice.querySelector('button[data-ledger-dismiss]').addEventListener('click',()=>{
    dismissed = pending;
    notice.hidden = true;
  });
  function appendBatch() {
    const fragment = document.createDocumentFragment();
    for (const {id,type,title,day,amount} of changes.slice(limit,limit+batchSize)) {
      const row = document.createElement(type==='removed'?'div':'button');
      row.className = 'change-row';
      if (type!=='removed') { row.type = 'button'; row.dataset.logId = id; }
      const label = document.createElement('span');
      label.className = 'change-kind '+type;
      label.textContent = labels[type];
      const info = document.createElement('span');
      const name = document.createElement('strong');
      name.textContent = title;
      const date = document.createElement('small');
      date.textContent = day;
      info.append(name,date);
      const value = document.createElement('b');
      value.textContent = amount;
      row.append(label,info,value);
      fragment.append(row);
    }
    list.append(fragment);
    limit += batchSize;
    more.hidden = limit >= changes.length;
  }
  more.addEventListener('click',appendBatch);
  function open() {
    if (!changes.length || dialog.open) return;
    list.replaceChildren();
    limit = 0;
    appendBatch();
    dialog.showModal();
    dialog.scrollTop=0;
  }
  function refreshed(before,after,review) {
    clearNotice();
    const diff = changedLogs(before.logs,after.logs);
    if (!diff.length) return notify('账本已刷新，流水没有变化');
    const counts = {added:0,edited:0,removed:0};
    changes = diff.map(({type,row})=>{
      counts[type]++;
      const amount = logDisplayAmount(type==='removed'?before:after,row);
      return {type,id:row.id,title:row.title,day:financeDay(row.occurredAt),amount:amount==null?'':formatMoney(amount)};
    });
    const summary = Object.keys(labels).filter(k=>counts[k]).map(k=>labels[k]+' '+counts[k]+' 笔').join(' · ');
    dialog.querySelector('#changes-summary').textContent = summary;
    if (review) return open();
    notify(summary,'success',{label:'查看变化',duration:10000,onClick:open});
  }
  return {clear,clearNotice,check,refreshed,open,available:()=>changes.length>0};
}

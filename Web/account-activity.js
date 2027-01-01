import {LOG_KINDS,currentBalance,ledgerCurrency,rateFor,formatMoney} from './model.js?v=20270101.12';
import {financeDay} from './recurrence.js?v=20270101.12';
import {nativeAmount,paymentAccountLabel} from './record-options.js?v=20270101.12';
import {monthOffset} from './record-scenes.js?v=20270101.12';
import {workspaceHash} from './workspace.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';
import {recordCSV} from './record-tools.js?v=20270101.12';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const kinds=new Map(LOG_KINDS.map(k=>[k.id,k.title]));
const norm=text=>String(text??'').normalize('NFKC').trim().toLowerCase();
const rounded=n=>Math.round(n*100)/100;
const PAGE_SIZE=25;

// 每笔交易按账户合并分录。转账、退款、还款与余额校准影响余额，但不当作消费分类统计。
export function accountActivity(accountIDs,logs){
  const byAccount=new Map(accountIDs.map(id=>[id,[]]));
  for(const log of logs){
    const net=new Map();
    for(const entry of log.entries||[]){
      const id=entry.accountID;
      if(!byAccount.has(id))continue;
      net.set(id,(net.get(id)||0)+Number(entry.monetaryDelta||0));
    }
    if(!net.size)continue;
    const at=Date.parse(log.occurredAt);
    if(!Number.isFinite(at))continue;
    const day=financeDay(log.occurredAt);
    for(const [id,delta] of net)byAccount.get(id).push({log,at,day,delta:rounded(delta)});
  }
  for(const rows of byAccount.values())rows.sort((a,b)=>b.at-a.at);
  return byAccount;
}

export function summarizeActivity(rows){
  let up=0,down=0;
  for(const {delta} of rows){
    if(delta>0)up+=delta;
    else down-=delta;
  }
  return {up:rounded(up),down:rounded(down),net:rounded(up-down),count:rows.length};
}

export function knownPaymentRate(state,account){
  const currency=ledgerCurrency(account);
  if(currency==='人民币')return 1;
  const rate=Number(state.exchangeRates?.[account.currency]??state.exchangeRates?.[currency]);
  return Number.isFinite(rate)&&rate>0?rateFor(state,account.currency):null;
}

// 余额由账本给出。月度流水按真实月份统计，两者不混作同一时点。
export function accountDashboard(state,active,month,reference=financeDay()){
  const history=accountActivity(active.map(row=>row.account.id),state.logs);
  const months=new Set([reference.slice(0,7)]);
  for(const rows of history.values())for(const row of rows)months.add(row.day.slice(0,7));
  if(!months.has(month))month=reference.slice(0,7);
  const series=Array.from({length:6},(_,i)=>({key:monthOffset(month+'-01',i-5),up:0,down:0}));
  const buckets=new Map(series.map(bucket=>[bucket.key,bucket]));
  let balance=0,unrated=0,used=0;
  const metrics=new Map();
  for(const {account,balance:amount} of active){
    const rate=knownPaymentRate(state,account);
    const rows=history.get(account.id);
    const current=rows.filter(row=>row.day.startsWith(month));
    const totals=summarizeActivity(current);
    if(current.length)used++;
    metrics.set(account.id,{...totals,last:current[0],recent:rows.slice(0,5),rate});
    if(rate==null){unrated++;continue;}
    balance+=amount*rate;
    for(const row of rows){
      const bucket=buckets.get(row.day.slice(0,7));
      if(bucket)bucket[row.delta>0?'up':'down']+=Math.abs(row.delta)*rate;
    }
  }
  for(const bucket of series){bucket.up=rounded(bucket.up);bucket.down=rounded(bucket.down);}
  return {metrics,month,months:[...months].sort().reverse(),balance:active.length>unrated?rounded(balance):null,
    series,unrated,used,...series.at(-1)};
}
export function accountStrip(data,activeCount,missing){
  const {balance,unrated,up,down,series,used,month,months}=data;
  const max=Math.max(1,...series.flatMap(d=>[d.up,d.down]));
  const hasTrend=series.some(d=>d.up||d.down);
  const prior=months.find(key=>key<series[0].key);
  const fmt=n=>balance===null?'汇率待补':formatMoney(n);
  const options=months.map(key=>`<option value="${key}" ${month===key?'selected':''}>${key.replace('-',' 年 ')} 月</option>`).join('');
  return `<section class="pa-strip" aria-label="在用账户与月度流水">
    <div class="pa-main">
      <small>在用余额 · 折合人民币</small><strong>${fmt(balance)}</strong>
      <p>${activeCount} 个在用账户${missing?' · '+missing+' 个尾号待补':''}${unrated?' · '+unrated+' 个缺汇率，未折算':''}</p>
    </div>
    <div class="pa-month">
      <div class="pa-period"><select aria-label="查看流水月份" data-pay-month>${options}</select><small>${used} 个账户有变动</small></div>
      <div class="pa-stats"><div><small>流入</small><b>${fmt(up)}</b></div><div><small>流出</small><b>${fmt(down)}</b></div></div>
      <p>按账户统计，含转账、还款与校准</p>
    </div>
    ${hasTrend?`<div class="pa-chart" aria-label="近六个月流入流出">
      ${series.map(d=>`<button type="button" class="pa-pair" data-pay-select-month="${d.key}" ${months.includes(d.key)&&d.key!==month?'':'disabled'} title="${d.key} 流入 ${fmt(d.up)} · 流出 ${fmt(d.down)}" aria-label="${d.key} 流入 ${fmt(d.up)} · 流出 ${fmt(d.down)}"><div>
        ${[d.up,d.down].map(n=>`<i style="height:${n===0?0:Math.max(4,Math.round(n/max*100))}%"></i>`).join('')}
        </div><small>${Number(d.key.slice(5))} 月</small></button>`).join('')}
    </div>`:`<div class="pa-chart-note">${uiIcon('chart')} <small>${balance==null?'补充汇率后可查看月度变化':'近六个月暂无变动'}</small>
      ${prior?`<button type="button" class="link-button" data-pay-select-month="${prior}">查看 ${prior} 流水</button>`:''}</div>`}
  </section>`;
}

export function selectMovements(rows,{month='',query='',direction=''}={}){
  const terms=norm(query).split(/\s+/u).filter(Boolean);
  return rows.filter(({day,delta,log})=>{
    if(month&&!day.startsWith(month))return false;
    if(direction==='up'&&delta<=0||direction==='down'&&delta>=0)return false;
    if(!terms.length)return true;
    const text=norm([day,log.title,log.memo,log.category,log.counterparty,kinds.get(log.kind),Math.abs(delta)].join(' '));
    return terms.every(term=>text.includes(term));
  });
}

export function movementCSV(account,rows){
  const debt=['creditCard','liability'].includes(account.kind);
  return recordCSV({columns:['日期','账户','类别','事项','币种',debt?'待还变化':'余额变化'],
    rows,cell:({day,log,delta})=>[day,paymentAccountLabel(account),kinds.get(log.kind)||'其他',log.title,ledgerCurrency(account),delta]});
}

const signed=(amount,account,debt)=>{
  const label=debt?(amount>0?'新增待还 ':amount<0?'抵扣待还 ':''):amount>0?'+':'';
  return label+esc(nativeAmount(debt?Math.abs(amount):amount,account.currency));
};

export function ledgerPanel(state,account,rows,initialMonth=''){
  const debt=['creditCard','liability'].includes(account.kind);
  const credit=account.kind==='creditCard';
  const balance=currentBalance(state,account.id);
  const shortcut=credit?`<a class="link-button" href="${esc(workspaceHash('cards-billing',{card:account.id}))}">账单与分期</a>`:'';
  const months=[...new Set(rows.map(row=>row.day.slice(0,7)))];
  if(!/^\d{4}-\d{2}$/u.test(initialMonth))initialMonth='';
  if(initialMonth&&!months.includes(initialMonth))months.unshift(initialMonth);
  const options=months.map(key=>`<option value="${key}" ${key===initialMonth?'selected':''}>${key}</option>`).join('');
  return `<header class="al-head">
    <div><span class="detail-kind">${debt?(balance<0?'溢缴款':'当前待还'):'账本余额'}</span><h2>${esc(paymentAccountLabel(account))}</h2></div>
    <strong class="${debt&&balance>0?'tone-red':''}">${esc(nativeAmount(debt?Math.abs(balance):balance,account.currency))}</strong>
  </header>
  <div class="account-ledger-scope">${shortcut}<a class="link-button" href="${esc(workspaceHash('logs',{account:account.id}))}">账本中查看全部 ${rows.length} 笔</a></div>
  ${rows.length?`<div class="al-tools">
    <input aria-label="搜索账户流水" type="search" data-al-query placeholder="搜索事项、金额、备注" autocomplete="off" maxlength="120">
    <select data-al-month aria-label="流水月份"><option value="">全部月份</option>${options}</select>
    <select data-al-direction aria-label="变动方向"><option value="">所有变动</option><option value="up">${debt?'新增待还':'流入'}</option><option value="down">${debt?'抵扣待还':'流出'}</option></select>
    <button type="button" class="secondary-button" data-al-export>导出 CSV</button>
  </div>`:''}
  <div data-al-rows></div>`;
}
export function movementPage(account,entries,pageIndex){
  const debt=['creditCard','liability'].includes(account.kind);
  const pages=Math.max(1,Math.ceil(entries.length/PAGE_SIZE));
  const page=Math.max(0,Math.min(pageIndex,pages-1));
  const totals=summarizeActivity(entries);
  const amount=n=>esc(nativeAmount(n,account.currency));
  return `<div class="al-range" role="status">
      <span>${entries.length} 笔</span>
      <span>${debt?'新增待还':'流入'} <b>${amount(totals.up)}</b></span>
      <span>${debt?'抵扣待还':'流出'} <b>${amount(totals.down)}</b></span>
    </div>
    <div class="entry-list">${entries.slice(page*PAGE_SIZE,(page+1)*PAGE_SIZE).map(({day,delta,log})=>{
      const change=debt?-delta:delta;
      return `<button type="button" class="entry-row account-ledger-entry" data-log-id="${esc(log.id)}">
        <span><b>${esc(log.title||'未命名事项')}</b><small>${day} · ${esc(kinds.get(log.kind)||'其他')}${log.cardInstallmentTerms?' · '+Number(log.cardInstallmentTerms)+' 期':''}</small></span>
        <strong class="${change<0?'tone-red':change?'tone-green':''}">${signed(delta,account,debt)}</strong></button>`;
    }).join('')||'<p class="muted panel-empty">没有匹配的流水</p>'}</div>
    ${pages>1?`<nav class="al-pages" aria-label="流水分页">
      <button type="button" data-al-page="${page-1}" class="secondary-button" ${page===0?'disabled':''}>上一页</button>
      <span>${page+1} / ${pages}</span>
      <button type="button" data-al-page="${page+1}" class="secondary-button" ${page===pages-1?'disabled':''}>下一页</button></nav>`:''}`;
}

export function showAccountMovements(root,state,account,initialMonth,download){
  const rows=accountActivity([account.id],state.logs).get(account.id);
  root.innerHTML=ledgerPanel(state,account,rows,initialMonth);
  const panel=root.querySelector('[data-al-rows]');
  const query=root.querySelector('[data-al-query]');
  const exp=root.querySelector('[data-al-export]');
  if(!rows.length){panel.innerHTML='<p class="muted panel-empty">该账户还没有流水。</p>';return;}
  let selected=rows;
  const render=()=>{
    selected=selectMovements(rows,{query:query.value,month:root.querySelector('[data-al-month]').value,
      direction:root.querySelector('[data-al-direction]').value});
    exp.disabled=!selected.length;
    panel.innerHTML=movementPage(account,selected,0);
  };
  query.addEventListener('input',render);
  for(const select of root.querySelectorAll('select'))select.addEventListener('change',render);
  exp.addEventListener('click',()=>{if(selected.length)download(movementCSV(account,selected));});
  panel.addEventListener('click',event=>{
    const button=event.target.closest('[data-al-page]');
    if(!button)return;
    panel.innerHTML=movementPage(account,selected,Number(button.dataset.alPage));
    const first=panel.querySelector('[data-log-id]');
    first?.focus({preventScroll:true});
    panel.scrollIntoView({block:'start'});
  });
  render();
}

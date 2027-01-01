import {duplicatePlan,scheduleIndex} from './schedule-index.js?v=20270101.12';
import {managedPeriod} from './schedule-links.js?v=20270101.12';
import {scheduleBanner,scheduleStatus} from './schedule-check.js?v=20270101.12';
import {renewalButton} from './renewal-check.js?v=20270101.12';
import {localText as say} from './locale.js?v=20270101.12';
import {receiptReview,matchMode,receiptRefund} from './recurring-match.js?v=20270101.12';
import {matchButton} from './receipt-check.js?v=20270101.12';
import {financeDay,recurrenceDates,recurrenceLabel,recurrencePeriod} from './recurrence.js?v=20270101.12';
import {formatCompact,incomeMonthSummary,roundMoney} from './model.js?v=20270101.12';
import {nativeAmount,paymentAccountLabel} from './record-options.js?v=20270101.12';
import {knownPaymentRate} from './account-activity.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';
import {starterHTML} from './record-scenes.js?v=20270101.12';
import {recordCSV} from './record-tools.js?v=20270101.12';
import {workspaceHash} from './workspace.js?v=20270101.12';

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const label=row=>row.kind==='income'?'固定收入':row.kind==='debtService'?'分期还款':'固定支出';
const key=value=>String(value??'').trim().normalize('NFKC').toLowerCase();
const scheduleState={recorded:'已入账',due:'待核对',next:'未到期',skipped:'已暂缓'};
const validMonth=value=>/^(19|20|21)\d{2}-(0[1-9]|1[0-2])$/.test(value);

export function movePlanMonth(value,delta){
  const [y,m]=value.split('-').map(Number);
  const next=new Date(Date.UTC(y,m-1+delta,1)).toISOString().slice(0,7);
  return validMonth(next)?next:'';
}

// 以约定日所属的自然周或自然月核对流水。跨月提前支付仍属于原计划，
// 实际资金变化在账本中始终归属真实发生日。
export function recurringReport(state,options={},today=financeDay()){
  const month=validMonth(options.month)?options.month:today.slice(0,7);
  const [year,m]=month.split('-').map(Number);
  const from=month+'-01',through=new Date(Date.UTC(year,m,0)).toISOString().slice(0,10);
  const accounts=new Map(state.accounts.map(a=>[a.id,a]));
  const plans=new Map(state.commitments.map(row=>[row.id,row]));
  const index=new Map();
  for(const log of state.logs){
    const row=plans.get(log.commitmentID);
    if(!row||!(log.kind==='commitmentTrigger'||row.kind==='income'&&log.kind==='income'||row.kind==='fixedCost'&&log.kind==='expense'))continue;
    const period=log.recurrencePeriod||recurrencePeriod(row,log.occurredAt);
    if(!index.has(row.id))index.set(row.id,new Map());
    index.get(row.id).set(period,log);
  }
  const schedules=scheduleIndex(state);
  const cards=state.commitments.map(original=>{
    const pairs=schedules.byPlan.get(original.id),managed=managedPeriod(state,original,month);
    const row=managed?.plan||original;
    const cash=accounts.get(row.cashAccountID),rate=cash?knownPaymentRate(state,cash):null;
    const done=row.totalTerms>0&&Number(row.paidTerms||0)>=row.totalTerms;
    const active=!done&&row.isActive!==false;
    const income=row.kind==='income';
    const uses=index.get(row.id);
    let remaining=active?(row.totalTerms>0?row.totalTerms-Number(row.paidTerms||0):Infinity):0;
    const events=[];
    for(const day of recurrenceDates({...row,isActive:true,skippedPeriods:[]},from,through)){
      const period=recurrencePeriod(row,day),actual=uses?.get(period)||managed?.period.paid?.log;
      const skip=active&&row.skippedPeriods?.includes(period);
      if(!actual&&!skip&&remaining<=0)continue;
      const status=actual?'recorded':skip?'skipped':day<=today?'due':'next';
      if(!actual&&!skip)remaining--;
      const line=actual?.entries?.find(e=>income?e.monetaryDelta>0:e.monetaryDelta<0);
      const payer=line&&accounts.get(line.accountID);
      const amount=line?Math.abs(line.monetaryDelta):null;
      const overlap=pairs&&!managed&&duplicatePlan(state,row,day);
      const review=!actual&&!skip&&active?(managed?managed.period.candidates.length?managed.period:null:receiptReview(state,row,day)):null;
      const refund=actual?receiptRefund(state,actual):0;
      events.push({day,period,status,actual,amount,payer,review,refund,overlap,bill:managed?.bill});
    }
    const due=events.filter(e=>e.status==='due').length;
    const day=events.find(e=>e.status==='due'||e.status==='next')?.day||'';
    const status=row.billingDelegate&&!managed&&pairs?.length?scheduleStatus(pairs[0]):done?'已完成':!active?'已暂停':due?'待核对 '+due+' 期':day?'下次 '+day.slice(5):
      events.some(e=>e.status==='skipped')?'已暂缓':events.length?'已入账':'本月无计划';
    const search=[original.name,row.name,row.platform,row.category,label(row),cash&&paymentAccountLabel(cash),cash?.lastFour,
      state.hobbies?.find(h=>h.id===row.hobbyID)?.name].map(key).join(' ');
    return {row,cash,rate,events,due,day,status,active,income,search,pairs,managed};
  }).sort((a,b)=>Number(!a.due)-Number(!b.due)||Number(!a.active)-Number(!b.active)||
    (a.day||'9999').localeCompare(b.day||'9999')||a.row.name.localeCompare(b.row.name,'zh-CN'));
  const filter=['all','due','income','expense','inactive'].includes(options.filter)?options.filter:'all';
  const query=options.query||'';
  const rows=cards.filter(c=>c.search.includes(key(query))&&(
    filter==='all'||(filter==='due'?c.due>0:filter==='inactive'?!c.active:c.income===(filter==='income'))));
  const count={recorded:0,due:0,next:0,skipped:0},total={income:0,expense:0,unknown:0};
  for(const card of cards)for(const event of card.events){
    count[event.status]++;
    if(event.status==='skipped')continue;
    if(card.rate===null){total.unknown++;continue;}
    total[card.income?'income':'expense']+=card.row.amount*card.rate;
  }
  total.income=roundMoney(total.income);total.expense=roundMoney(total.expense);
  return {cards,rows,filter,month,today,query,count,total};
}

export function recurringCSV({rows}){
  return recordCSV({
    columns:['名称','类型','频率','计划日期','计划账户','币种','计划金额','状态','入账日期','实际账户','实际金额'],
    rows:rows.flatMap(({row,cash,events})=>events.map(event=>({row,cash,...event}))),
    cell:({row,cash,day,status,actual,amount,payer})=>[row.name,label(row),row.billingDelegate?say('按缴费档案','Billing schedule'):recurrenceLabel(row),day,
      cash?paymentAccountLabel(cash):'',cash?.currency||'人民币',row.amount,scheduleState[status],
      actual?financeDay(actual.occurredAt):'',payer?paymentAccountLabel(payer):'',amount??'']
  });
}

function monthHeader(report){
  const {today,month,query,rows}=report;
  const move=(n,title)=>`<button data-plan-month="${movePlanMonth(month,n)}" aria-label="${title}" ${movePlanMonth(month,n)?'':'disabled'}>${uiIcon('chevron')}</button>`;
  return `<div class="rp-toolbar"><div class="rp-month">
    ${move(-1,'上个月')}<input type="month" min="1900-01" max="2199-12" value="${month}" aria-label="计划月份" data-plan-date>${move(1,'下个月')}
    <button class="link-button" data-plan-month="${today.slice(0,7)}" ${today.startsWith(month)?'disabled':''}>本月</button></div>
    <input type="search" aria-label="搜索周期计划" data-plan-query value="${esc(query)}" placeholder="搜索计划、分类或账户">
    <button class="secondary-button" data-plan-export ${rows.some(r=>r.events.length)?'':'disabled'}>导出明细</button></div>`;
}

function payroll(state,month){
  const salary=incomeMonthSummary(state,month);
  const net=salary.salary.netCash.value,gross=salary.salary.grossSalary.value;
  return `<article class="rp-salary">
    <div>${uiIcon('wallet')}<h3>${Number(month.slice(5))} 月工资</h3></div>
    <dl>
      <div><dt>税前应发</dt><dd>${gross==null?'待录入':formatCompact(gross)}</dd></div>
      <div><dt>${salary.estimatedNet?'预计实发':'工资实发'}</dt><dd>${net==null?'待录入':formatCompact(net)}</dd></div>
      <div><dt>账本已记</dt><dd>${salary.salaryLogs.length?formatCompact(salary.salaryCash):'暂无记录'}</dd></div>
    </dl>
    <button class="link-button" data-income-month="${month}">核对薪税 ${uiIcon('chevron')}</button>
  </article>`;
}


function periodLine(card,event,today,writable){
  const {row,income}=card;
  const {day,status,actual,amount,payer,period}=event;
  const id=esc(row.id),skipped=status==='skipped';
  const early=day>today&&period===recurrencePeriod(row,today)&&(!row.startDate||financeDay(row.startDate)<=today);
  const entryDate=early?today:day;
  let actions='';
  if(actual){
    const paid=amount===null?'':nativeAmount(amount,payer?.currency||card.cash?.currency);
    actions=`<button class="link-button" data-log-id="${esc(actual.id)}">${financeDay(actual.occurredAt).slice(5)} · ${esc(paid)} ${uiIcon('chevron')}</button>`;
  }else if(event.bill){
    actions=renewalButton(event.bill.id,day,say('核对缴费','Review payment'),'secondary-button');
  }else if(event.overlap){
    actions='';
  }else if(event.review){
    actions=matchButton(row,day,'核对已有流水','secondary-button');
  }else if(writable&&card.active){
    if(!skipped&&(status==='due'||early))
      actions=`<button class="primary-button" data-recurring-record="${id}" data-record-day="${entryDate}">${early?'提前记':income?'记收入':'记支出'}</button>`;
    actions+=`<button class="secondary-button" data-defer-commitment="${id}" data-period-day="${day}" data-resume="${skipped}">${skipped?'恢复':'暂缓'}</button>`;
  }
  const statusLabel=event.overlap&&!actual?say('需核对安排','Check overlap'):event.refund?'已退款':event.review?'待匹配':(actual?.periodMatch||actual?.renewalReceipt)?.mode==='automatic'?'自动关联':
    actual?.periodMatch||actual?.renewalReceipt||actual?.statementBatch?'已关联':status==='due'&&day===today?'今天到期':scheduleState[status];
  return `<div class="rp-event" data-status="${status}" ${event.review?'data-needs-review':''}>
    <a href="${workspaceHash('calendar',{month:day.slice(0,7),day})}" title="查看 ${day} 日历"><time>${day.slice(5)}</time>${uiIcon('chevron')}</a>
    <span>${statusLabel}</span>
    <div>${actions}</div></div>`;
}

function planCard(card,today,writable){
  const {row,income,cash,events,status}=card;
  const paid=Number(row.paidTerms||0),terms=Number(row.totalTerms||0);
  const meter=terms>0?`<div class="rp-meter"><progress max="${terms}" value="${paid}" aria-label="已完成期数"></progress>${paid} / ${terms} 期</div>`:'';
  const account=cash?`<button class="link-button" data-account-ledger="${esc(cash.id)}">${esc(paymentAccountLabel(cash))}</button>`:'未关联账户';
  return `<article class="rp-card">
    <header><i>${uiIcon(income?'incoming':'outgoing')}</i>
      <div><h3>${esc(row.name)}</h3><p>${card.managed?say('按缴费档案','Billing schedule'):recurrenceLabel(row)} · ${account}</p></div>
      <div><strong class="${income?'tone-green':''}">${esc(nativeAmount(row.amount,cash?.currency))}</strong><small>${label(row)}${row.autoTrigger?' · 自动':''}</small></div>
    </header>
    ${meter}
    ${scheduleBanner(card.pairs)}
    ${events.map(event=>periodLine(card,event,today,writable)).join('')}
    <footer><span>${status}</span>${row.billingDelegate||card.pairs?.some(p=>p.status==='pending')?'':matchButton(row,events.find(e=>e.review)?.day||events.find(e=>e.actual)?.day||events[0]?.day||today,matchMode(row)==='exact'?'自动关联中':'匹配规则')}<a class="link-button" href="${workspaceHash('logs',{plan:row.id})}">历史流水</a>
      ${writable&&!row.billingDelegate?`<button class="link-button" data-edit-record="${esc(row.id)}" data-record-type="commitment">编辑档案</button>`:''}
    </footer>
  </article>`;
}

export function recurringDesk(state,options,writable){
  const report=recurringReport(state,options);
  const {cards,rows,filter,month,today,query,count,total}=report;
  const active=cards.filter(c=>c.active).length;
  const tabs=[['all','全部'],['due','待核对 '+count.due],['income','固定收入'],['expense','支出与分期']];
  if(active<cards.length||filter==='inactive')tabs.push(['inactive','暂停与完成']);
  const metrics=`<div class="rp-kpis">${[
    ['计划收入',formatCompact(total.income),'不含独立工资档案'],
    ['计划支出',formatCompact(total.expense),'含分期月供，排除暂缓'],
    ['已入账',count.recorded+' 期',count.skipped+' 期暂缓'],
    ['待核对',count.due+' 期',count.next+' 期未到期']
  ].map(([title,value,caption])=>`<article><span>${title}</span><strong>${value}</strong><small>${caption}</small></article>`).join('')}</div>`;
  const salary=['all','income'].includes(filter)&&!key(query)?payroll(state,month):'';
  if(!cards.length){
    const start=writable?starterHTML({tone:'recurring',title:'安排每周或每月的固定收支',note:'按约定日期核对，某一期金额变动时可单独调整。',options:[
      {icon:'incoming',label:'固定收入',hint:'租金、补贴或固定兼职',attrs:'data-new-recurring="income"'},
      {icon:'outgoing',label:'固定支出',hint:'租房、水电或生活费',attrs:'data-new-recurring="fixedCost"'},
      {icon:'repeat',label:'分期还款',hint:'区分偿还本金与利息',attrs:'data-new-recurring="debtService"'}
    ]}):'<div class="rp-empty">暂无周期计划</div>';
    return {metrics:'',content:start+payroll(state,month)};
  }
  const info=total.unknown?`<p class="rp-warning">${total.unknown} 期缺少账户或汇率，暂未折合到收入与支出合计。<a href="#assets">查看账户</a></p>`:'';
  const controls=`<div class="recurring-tabs rp-tabs" role="group" aria-label="筛选周期收支">${tabs.map(([v,l])=>`<button data-recurring-filter="${v}" aria-pressed="${filter===v}" class="${filter===v?'active':''}">${l}</button>`).join('')}</div>`;
  const empty=`<div class="rp-empty"><h3>${key(query)?'没有匹配的计划':filter==='due'?'没有到期待核对的计划':'当前分类暂无计划'}</h3>
    ${writable&&!key(query)&&['income','expense'].includes(filter)?'<button class="primary-button" data-new-recurring="auto">新增计划</button>':''}
    <button class="secondary-button" data-plan-clear>查看全部</button></div>`;
  const body=rows.length?`<div class="rp-grid">${rows.map(c=>planCard(c,today,writable)).join('')}</div>`:empty;
  return {metrics:monthHeader(report)+metrics+info,content:controls+salary+body};
}

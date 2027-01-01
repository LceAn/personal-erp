import {formatMoney as money} from './model.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';
import {workspaceHash} from './workspace.js?v=20270101.12';
import {localText as say} from './locale.js?v=20270101.12';

const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const link=(view,args)=>safe(workspaceHash(view,args));
const net=v=>v<0?say('净退款','Net refund')+' '+money(-v):money(v);

export function reviewTripsHTML(d){
  const activity=d.travel;
  if(!activity?.rows.length)return '';
  const {rows,summary}=activity;
  const row=r=>{
    const count=(n,cn,en)=>say(n+' 笔'+cn,n+' '+en+(n===1?'':'s'));
    const {period:s,cumulative}=r;
    const reasons=[
      r.prepaid?count(r.prepaid,'行前付款','advance payment'):'',
      r.lateRefunds?count(r.lateRefunds,'返程后退款','post-trip refund'):'',
      r.completed?say('本期完成','Completed this period'):''
    ].filter(Boolean).join(' · ');
    const figures=[
      s.logCount&&s.paid?say('实付','Paid')+' '+money(s.paid):'',
      s.refunded?say('退款','Refunded')+' '+money(s.refunded):'',
      s.logCount?s.logCount+say(' 笔',s.logCount===1?' entry':' entries'):''
    ].filter(Boolean).join(' · ');
    const dates=[r.startDate,r.endDate!==r.startDate&&r.endDate].filter(Boolean).join(' – ');
    const check=r.open.length?`<button type="button" class="link-button rv-trip-check" data-trip-receipt="${safe(r.id)}"
      data-tr-ticket="${safe(r.open.length===1?r.open[0]:'')}" aria-haspopup="dialog">${say('核对票据','Review tickets')} · ${r.open.length}</button>`:'';
    const periodLink=link('logs',{trip:r.id,from:d.start,to:d.cutoff});
    const totalLink=link('logs',{trip:r.id,from:r.first,to:d.cutoff});
    const period=s.logCount?`<a data-rv-postings href="${periodLink}"><b>${net(s.expense)}</b>${uiIcon('chevron')}</a>
        <small>${figures}</small>`:`<small>${say('本期无关联流水','No linked entries this period')}</small>`;
    const budget=r.over?say('超预算','Over budget')+' '+money(r.over):
      r.budget?say('预算','Budget')+' '+money(r.budget):'';
    const all=cumulative.logCount?`<a data-rv-through href="${totalLink}">${say('累计','To date')} ${net(cumulative.expense)} ${uiIcon('chevron')}</a>
        <small class="${r.over?'is-over':''}">${budget}</small>`:'';
    return `<li data-review-trip="${safe(r.id)}">
      <div class="rv-trip-place"><a data-rv-route href="${link('travel',{trip:r.id})}">${uiIcon('travel')}<span translate="no">${safe(r.title)}</span></a>
        ${dates?`<small>${safe(dates)}</small>`:''}${reasons?`<small>${reasons}</small>`:''}</div>
      <div class="rv-trip-period">${period}</div>
      <div class="rv-trip-sum">${all}${check}</div>
    </li>`;
  };
  const total=summary.logCount?say('本期净支出','Net spend')+' '+money(summary.expense):
    activity.pending?say('待核对','Pending review'):say('本期无关联流水','No linked entries this period');
  return `<section class="rv-trips" aria-labelledby="rv-trips-title">
    <div class="rv-heading"><h3 id="rv-trips-title">${say('旅行收支','Trip spending')}</h3>
      <strong>${summary.expense<0?net(summary.expense):total}</strong></div>
    <p>${say('按付款和退款日统计，累计截至','Based on payment and refund dates through')} ${d.cutoff}${activity.pending?say('。待核对票据不额外计费。','. Pending tickets add no charges.'):''}</p>
    <ol>${rows.slice(0,4).map(row).join('')}</ol>
    ${rows.length>4?`<details><summary>${say('其余行程','More trips')} · ${rows.length-4}</summary><ol>${rows.slice(4).map(row).join('')}</ol></details>`:''}
  </section>`;
}

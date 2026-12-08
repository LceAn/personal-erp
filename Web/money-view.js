// The dashboard and the account directory consume the same dated asset snapshot.
import {formatMoney,rateFor,roundMoney} from './model.js?v=20261208.12';
import {workspaceHash} from './workspace.js?v=20261208.12';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function cashPosition(state,report){
  const reserve=report.fixedMonthly>0?roundMoney(report.fixedMonthly*3):null;
  const remaining=reserve==null?null:roundMoney(report.liquidAssets-reserve-report.creditDebt);
  // Each shared facility has one limit. An overdrawn card cannot consume
  // another bank's limit, and overpayments are already in restricted assets.
  const pools=new Map();
  for(const {item,cny} of report.accounts){
    if(item.kind!=='creditCard')continue;
    const key=item.sharedLimitGroup||'card-'+item.id;
    const pool=pools.get(key)||{limit:0,used:0};
    pool.limit=Math.max(pool.limit,Number(item.creditLimit||0)*rateFor(state,item.currency));
    pool.used+=Math.max(0,cny);
    pools.set(key,pool);
  }
  const known=[...pools.values()].filter(p=>p.limit>0);
  return {reserve,remaining,
    available:known.length?roundMoney(known.reduce((n,p)=>n+Math.max(0,p.limit-p.used),0)):null,
    limit:roundMoney(known.reduce((n,p)=>n+p.limit,0)),incomplete:known.length<pools.size};
}

export function moneyViewHTML(state,report){
  const {reserve,remaining,available,limit,incomplete}=cashPosition(state,report);
  const negative=report.accounts.filter(r=>!r.isDebt&&r.cny<0).length;
  const prepaid=report.accounts.filter(r=>r.isDebt&&r.cny<0).length;
  const stale=report.possessions.filter(r=>r.hasValuation&&(Date.now()-Date.parse(r.date))/864e5>180).length;
  const planned=state.possessions.filter(p=>p.purchaseStatus==='planned').length;
  const links=[
    [negative,'负余额','accounts','negative'],[prepaid,'溢缴','accounts','prepaid'],
    [report.unvaluedCount,'按原价计入','possessions','owned'],[stale,'估值超过半年','possessions','owned'],[planned,'计划购入','possessions','planned'],
  ].filter(([n])=>n).map(([n,label,tab,kind])=>`<button data-asset-jump="${tab}" data-asset-kind="${kind}">${label} <b>${n}</b> ›</button>`).join('');
  const loans=(state.loans||[]).map(loan=>{
    const row=report.accounts.find(r=>r.item.id===loan.accountID&&r.item.kind==='liability');
    if(!row)return '';
    const pct=loan.principal>0?Math.min(100,Math.max(0,(1-row.balance/loan.principal)*100)):null;
    return `<a href="${esc(workspaceHash('loans',{loan:loan.id}))}"><span>${esc(loan.title||row.item.name)}${pct===null?'':' · 已还 '+pct.toFixed(1)+'%'}${loan.monthlyPayment?' · 月供 '+formatMoney(loan.monthlyPayment*rateFor(state,row.item.currency)):''}</span><b>${formatMoney(Math.max(0,row.cny))} ↗</b></a>`;
  }).join('');
  const term=report.coverageMonths;
  return `<div class="funds-summary">
    <div class="funds-lead"><span>${remaining<0?'现金缺口':'预留后现金余量'}</span><strong class="${remaining<0?'tone-red':'tone-green'}">${remaining==null?'待测算':formatMoney(Math.abs(remaining))}</strong>
      <small>${term==null?'先登记固定支出，再测算余量':'现金可覆盖 '+term.toFixed(1)+' 个月固定支出'}</small></div>
    <div class="funds-terms">
      <button data-asset-jump="accounts" data-asset-kind="cash"><span>现金余额</span><b>${formatMoney(report.liquidAssets)}</b></button>
      <i>−</i><button data-asset-jump="commitments"><span>3 个月应急金</span><b>${reserve==null?'设置周期收支':formatMoney(reserve)}</b></button>
      <i>−</i><button data-asset-jump="accounts" data-asset-kind="creditCard"><span>信用卡待还</span><b>${formatMoney(report.creditDebt)}</b></button>
    </div>
  </div>
  <div class="funds-links">${links}<button class="funds-more" type="button" data-funds-toggle aria-controls="funds-detail" aria-expanded="false">负债与额度 <span>⌄</span></button></div>
  <div id="funds-detail" hidden>
    <div><a href="#loans"><span>贷款及其他负债</span><b>${formatMoney(report.longDebt)} ↗</b></a>${loans}
      <small>负债按账户余额统计，关联的贷款只展示还款进度。</small></div>
    <div><a href="#cards-manage"><span>${incomplete?'已知信用额度':'信用卡总额度'}</span><b>${limit?formatMoney(limit):'待设置'} ↗</b></a>
      <a href="#cards-billing"><span>信用卡待还</span><b>${formatMoney(report.creditDebt)} ↗</b></a>
      <a href="#cards"><span>${incomplete?'已知可用额度':'可用额度'}</span><b>${available==null?'—':formatMoney(available)} ↗</b></a>
      <small>共享额度只算一次。可用额度不计入现金。</small></div>
    <p>现金余量按已登记的周期支出估算，未扣除临时开销。负余额计入账本，溢缴款计入受限资产。</p>
  </div>`;
}

import {loanPlan,repricingDays,lprThrough,lprSource} from './loan-plan.js?v=20261220.6';
import {formatMoney as money} from './model.js?v=20261220.6';
import {financeDay,recurrenceLabel} from './recurrence.js?v=20261220.6';
import {LOAN_TYPES} from './life-model.js?v=20261220.6';

const pct=bp=>(bp/100).toFixed(2)+'%';
const stat=(title,value,hint)=>`<div><small>${title}</small><strong>${value}</strong><small>${hint}</small></div>`;
const total=(rows,key)=>rows.reduce((sum,r)=>sum+r[key],0);
const delta=x=>Math.abs(x)<0.005?'一致':(x>0?'多 ':'少 ')+money(Math.abs(x));

function yearRows(plan){
  const years=new Map();
  for(const row of plan.paid){
    const year=row.date.slice(0,4);
    if(!years.has(year))years.set(year,[]);
    years.get(year).push(row);
  }
  return [...years].reverse().map(([year,rows])=>{
    const p=total(rows,'principal'),i=total(rows,'interest'),weight=100*p/(i+p)||0;
    return `<details class="lp-year">
      <summary><span>${year} 年 <small>${rows.length} 期</small></span><i style="--ratio:${weight}%" aria-hidden="true"></i><b>${money(p)}</b><b>${money(i)}</b><b>${money(p+i)}</b></summary>
      <div class="lp-table"><table><thead><tr><th>还款日</th><th>年利率</th><th>还本金</th><th>付利息</th><th>当期月供</th><th>剩余本金</th></tr></thead>
      <tbody>${rows.map(r=>`<tr><th>${r.date}${r.adjustment!=null?' *':''}</th><td data-caption="年利率">${pct(r.rate)}</td><td data-caption="还本金">${money(r.principal)}</td><td data-caption="付利息">${money(r.interest)}</td><td data-caption="当期月供">${money(r.payment)}</td><td data-caption="剩余本金">${money(r.balance)}</td></tr>`).join('')}</tbody></table></div>
      ${rows.some(r=>r.adjustment!=null)?'<small>* 期末采用银行剩余本金，校准差额单列，不计入当期月供。</small>':''}
    </details>`;
  }).join('');
}

function rateHistory(plan){
  // Recalculate regular payments after the bank checkpoint as well as rate changes.
  const phases=plan.phases.map(r=>({...r}));
  const anchor=plan.paid.find(r=>r.adjustment!=null);
  const after=anchor&&(plan.paid[anchor.no]||plan.next);
  if(after&&after.regular!==anchor.regular&&after.rate===anchor.rate){
    phases.push({date:after.date,reason:'余额校准后',rate:after.rate,base:null,row:after,calibrated:true});
    phases.sort((a,b)=>a.date.localeCompare(b.date));
  }
  const max=Math.max(...phases.map(r=>r.rate));
  return `<section class="lp-rates"><h4>利率与月供 <small>常规月供估算</small></h4>
    ${phases.map(r=>`<div class="lp-phase"><span>${r.date}<small>${r.reason}</small></span>
      <div><b>${pct(r.rate)}</b><small>${r.calibrated?'利率不变':r.base==null?'固定利率':pct(r.base)+(r.spread>=0?' +':' ')+r.spread+' BP'}</small>
      <i style="--ratio:${r.rate/max*100}%"></i></div>
      <b>${r.row?money(r.row.regular):'过渡期'}</b></div>`).join('')}
    <small>${plan.floating?'加点每 100 BP 相当于 1 个百分点。调息当期按天分段，实际测算见月表。':'按固定年利率等额本息测算。'}</small></section>`;
}

function evidence(loan,plan,schedule,balance,esc){
  const other=loan.resetDay==='anniversary'?'january':'anniversary';
  const alt=plan.floating&&plan.fitting?loanPlan({...loan,resetDay:other},plan.asOf):null;
  const check=plan.checkpointDiff!=null;
  const previous=plan.paid.at(-2);
  const recorded=balance!=null&&previous&&previous.adjustment!=null?previous.balance-balance:null;
  return `<details class="lp-fold lp-proof"><summary>测算依据与账面差异 <small>${plan.fitting?'初始利率反推 · ':''}${plan.floating?repricingDays[loan.resetDay]||repricingDays.january:'固定利率'}</small></summary>
    <p>按等额本息、无提前还款、每期正常还款估算。首期 ${plan.first}，满月按年利率 ÷ 12，非整月首期按实际天数 ÷ 360，调息跨月按天数加权。${plan.fitting?'根据银行余额按 1 BP 精度反推初始年利率，实际加点仍需合同确认。':''}</p>
    ${check?`<p>${esc(loan.checkpointDate)} 银行剩余本金 ${money(loan.checkpointBalance)}，校准前估算余额与其相比${delta(plan.checkpointDiff)}。后续按银行余额重算。${recorded==null?'':`本期账面本金减少 ${money(recorded)}，比测算${delta(recorded-plan.last.principal)}。`}</p>`:''}
    ${schedule?.paidTerms!=null?`<p>周期收支登记 ${Number(schedule.paidTerms)} 期，按首期日期推算已到期 ${plan.paid.length} 期。${Number(schedule.paidTerms)!==plan.paid.length?'请核实首期扣款日。':''}测算不会生成或改写还款流水。</p>`:''}
    ${alt?`<p>若改为${repricingDays[other]}，按相同余额反推初始利率 ${pct(alt.initial)}，累计利息约 ${money(alt.interest)}，与当前方案相比${delta(alt.interest-plan.interest)}。</p>`:''}
    ${plan.floating?`<p><a href="${lprSource}" target="_blank" rel="noopener noreferrer">5 年期以上 LPR 历史报价</a> 核对至 ${lprThrough}，后续暂按末次报价。只在重定价日更新基准。${loan.pricing==='firstHome'?`假定适用全国首套下限，按农行<a href="https://www.abchina.com/cn/PersonalServices/SvcBulletin/202309/t20230907_2330963.htm" target="_blank" rel="noopener noreferrer">2023 年首套调整</a>及<a href="https://www.abchina.com/cn/PersonalServices/SvcBulletin/202410/t20241011_2433421.htm" target="_blank" rel="noopener noreferrer">2024 年存量调整</a>分别将加点上限调至 0 和 −30 BP。`:''}</p>`:''}
    </details>`;
}

export function loanCardHTML(loan,account,balance,schedule,focus,esc){
  const native=account&&['人民币','CNY',undefined,''].includes(account.currency);
  const settled=account&&balance<=0;
  const paid=account?Math.max(0,loan.principal-balance):null;
  const percent=paid==null?0:Math.min(100,paid/loan.principal*100);
  const plan=native&&!settled&&schedule?.frequency!=='weekly'?loanPlan(loan,financeDay()):null;
  const recent=plan?.last||plan?.next;
  const sim=plan?.next;
  const reference=schedule?.amount||loan.monthlyPayment;
  const months=plan?.paid.length||0;
  return `<article class="card lp-card loan-record${focus?' is-focused':''}">
    <header><div><small>${esc(LOAN_TYPES[loan.loanType]||'贷款')}${loan.location?' · '+esc(loan.location):''} · ${esc(loan.startDate||'放款日待填')} 放款 · ${Number(loan.termMonths)} 期</small>
      <h3>${esc(loan.title)} <span>${!account?'关联待核对':settled?'已结清':plan?.floating?'LPR 浮动':'还款中'}</span></h3></div>
      <button class="secondary-button" data-life-edit="loan" data-life-id="${esc(loan.id)}">编辑贷款档案</button></header>
    <div class="lp-core">
      ${stat('剩余本金 · 账面',account?money(balance):'待核对','放款 '+money(loan.principal))}
      ${stat('已还本金 · 账面',paid==null?'—':money(paid),'已归还 '+percent.toFixed(2)+'%')}
      ${stat('累计利息 · 估算',plan?money(plan.interest):'—',plan?'截至 '+(plan.last?.date||plan.asOf):settled?'结清日期待核对':'需核对计息信息')}
      ${stat('累计还款 · 估算',plan?money(plan.total):'—',plan?months+' 期 · 含本金 '+money(plan.paidPrincipal):'等待有效分期数据')}
    </div>
    <div class="lp-progress" role="progressbar" aria-label="已还本金比例" aria-valuenow="${percent.toFixed(2)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${percent}%"></i></div>
    ${recent?`<div class="lp-strip">
      <div><small>${recent.date} · 第 ${recent.no} 期测算</small><strong>${money(recent.payment)}</strong><span>${pct(recent.rate)}</span></div>
      <div><small>本金</small><b>${money(recent.principal)}</b></div><div><small>利息</small><b>${money(recent.interest)}</b></div>
      <div><small>${reference?'登记月供':'下期测算'}</small><b>${reference?money(reference):sim?money(sim.payment):'—'}</b></div>
      ${schedule?`<button class="link-button" data-related-target="commitments" data-related-record="${esc(schedule.id)}">每月 ${Number(schedule.dueDay)||1} 日 · 周期还款 →</button>`:''}</div>

      ${plan.last&&paid!=null&&Math.abs(paid-plan.paidPrincipal)>=0.005?`<p class="lp-variance">账面已还本金比测算${delta(paid-plan.paidPrincipal)} · <button type="button" class="link-button" data-loan-compare>查看核对依据 ↓</button></p>`:''}
      <div class="lp-detail">
        <section><h4>历年还款 <small>估算 · 展开查看每期</small></h4>
        <div class="lp-key"><span>年份</span><span>本息构成</span><span>本金</span><span>利息</span><span>合计</span></div>
        ${yearRows(plan)||'<small>尚未到首期还款日</small>'}
        ${plan.checkpointDiff!=null?`<small class="lp-caption">${esc(loan.checkpointDate)} 按银行余额校准本金 ${money(plan.checkpointDiff)} · 年表按期汇总，累计还款含校准差额。</small>`:''}
        </section>${rateHistory(plan)}
      </div>
      ${evidence(loan,plan,schedule,balance,esc)}`:
      `<p class="lp-hint">${!account?'请核对关联负债账户。':settled?'已结清，提前结清时点和实际利息请以银行为准。':!native||schedule?.frequency==='weekly'?'逐期测算目前适用于人民币按月还款的贷款。':'编辑档案，填写放款日及利率或银行余额以查看逐期测算。'}${schedule?` <button class="link-button" data-related-target="commitments" data-related-record="${esc(schedule.id)}">${esc(recurrenceLabel(schedule))} · 编辑周期还款 →</button>`:''}</p>`}
    ${sim?`<details class="lp-fold loan-sim" data-loan-id="${esc(loan.id)}" data-rate="${sim.rate/100}" data-payment="${sim.regular}"><summary>提前还款模拟 <small>按账面余额和下期利率，假设此后利率不变</small></summary><label class="loan-sim-input">每月多还 ¥<input type="number" min="0" step="100" value="1000" data-loan-extra /></label><div class="loan-sim-result" data-loan-sim-result>调整金额查看对比</div></details>`:''}
    ${loan.notes?`<details class="lp-fold"><summary>合同备注</summary><p>${esc(loan.notes)}</p></details>`:''}
    ${account?`<footer>${esc(account.name)}<button type="button" class="link-button" data-account-ledger="${esc(account.id)}">查看账户流水 →</button></footer>`:''}
  </article>`;
}

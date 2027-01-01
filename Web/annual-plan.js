import {annualBudgetSummary,formatMoney,formatCompact,roundMoney} from './model.js?v=20270101.12';
import {recordCSV} from './record-tools.js?v=20270101.12';
import {workspaceHash} from './workspace.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const total=(rows,key)=>roundMoney(rows.reduce((n,r)=>n+(Number(r[key])||0),0));
const percent=fraction=>Math.round(fraction*1000)/10+'%';

export function annualPlanCSV(data){
  return recordCSV({columns:['月份','状态','流水笔数','收入','支出（已扣退款）','结余','月度支出预算','储蓄目标','剩余支出预算'],
    rows:data.months,cell:r=>[r.month,!r.happened?'未开始':r.isCurrent?'本月':r.logCount?'已结束':'无流水',
      r.happened?r.logCount:'',r.logCount?r.income:'',r.logCount?r.expense:'',r.logCount?r.net:'',r.budgetTotal,r.savingsGoal,
      r.budgetTotal!==null&&r.logCount?roundMoney(r.budgetTotal-r.expense):'']});
}

function gauge(value,limit){
  const used=limit>0?value/limit:0;
  return `<div class="annual-meter" aria-hidden="true"><i style="width:${Math.max(0,Math.min(used*100,100))}%"></i></div>`;
}

function totalsPanel(d){
  const {ytd,savingsGoal,expenseBudget,months,monthsElapsed,remainingMonths,requiredMonthly}=d;
  const audit=(value,flow)=>monthsElapsed?`<a class="ap-ledger" data-annual-flow="${flow}" href="${esc(workspaceHash('logs',{from:d.year+'-01-01',to:d.cutoff,flow}))}">${value}${uiIcon('chevron')}</a>`:value;
  const counted=months.filter(r=>r.logCount).length,planned=months.filter(r=>r.budgetTotal!=null);
  const showProjection=monthsElapsed<12&&monthsElapsed>=2&&monthsElapsed===counted;
  const savingsGap=roundMoney(savingsGoal-ytd.net),left=roundMoney(expenseBudget-ytd.expense);
  const description=showProjection?`按月均结余推算全年 ${formatMoney(d.projection)}`:
    !monthsElapsed?'年度尚未开始':counted<monthsElapsed?`${monthsElapsed-counted} 个月没有流水`:monthsElapsed===12?'全年实际结余':'已含本月已记流水';
  const metric=(name,value,note,body,icon,tone='')=>`<article class="ap-metric ${tone}"><header>${uiIcon(icon)} ${name}</header>
    <div><strong>${value}</strong><span>${note}</span></div>${body}</article>`;
  return `<div class="ap-metrics">
    ${metric('已记账结余',audit(counted?formatCompact(ytd.net):'—','net'),description,
      `<div class="ap-figures"><span>收入 <b>${audit(counted?formatCompact(ytd.income):'—','income')}</b></span><span>支出 <b>${audit(counted?formatCompact(ytd.expense):'—','expense')}</b></span></div>`,'wallet','ap-total')}
    ${metric('年度储蓄目标',savingsGoal?formatCompact(savingsGoal):'未设目标',
      savingsGoal?(!counted?'等有流水后核算进度':savingsGap<=0?`已达标 · 多结余 ${formatMoney(-savingsGap)}`:`差 ${formatMoney(savingsGap)} · 达成 ${percent(ytd.net/savingsGoal)}`):
        planned.length?`${planned.length} 个月计划储蓄 ${formatMoney(total(planned,'savingsGoal'))}`:'按本年收入减去支出衡量',
      savingsGoal?gauge(ytd.net,savingsGoal)+`<small>${savingsGap>0&&remainingMonths?`${!monthsElapsed?'全年':'余下 '+remainingMonths+' 个月'}月均需结余 ${formatMoney(requiredMonthly)}`:!remainingMonths?(months.some(r=>r.isCurrent)?'最后一个月，按实时结余核对':'本年已结束'):'已覆盖储蓄目标'}</small>`:'',
      'target','ap-goal')}
    ${metric('年度支出上限',expenseBudget?formatCompact(expenseBudget):'未设上限',
      expenseBudget?`${left<0?'已超支':'还可支出'} ${formatMoney(Math.abs(left))} · 已用 ${percent(ytd.expense/expenseBudget)}`:'可单独设置年度开销上限',
      (expenseBudget?gauge(ytd.expense,expenseBudget):'')+`<small>${planned.length?`${planned.length} 个月已分配 ${formatMoney(total(planned,'budgetTotal'))}`:'还未分配月度预算'}</small>`,'outgoing',expenseBudget&&left<0?'ap-over':'ap-limit')}
  </div>`;
}

export function annualPlanHTML(d,writable=true){
  const {year,months}=d,scale=Math.max(1,...months.flatMap(m=>[m.expense,m.budgetTotal]));
  const planTotal=total(months,'budgetTotal'),planCount=months.filter(row=>row.budgetTotal!=null).length;
  const gap=roundMoney(d.expenseBudget-planTotal);
  const row=(m,i)=>{
    const budget=m.budgetTotal,over=budget!==null&&m.expense>budget,remaining=roundMoney(budget-m.expense);
    const bar=`<i class="ap-bar"><i style="width:${Math.max(0,m.expense)/scale*100}%"></i>${budget===null?'':`<b style="left:${budget/scale*100}%"></b>`}</i>`;
    const monthURL=workspaceHash('budget',{month:m.month}),logsURL=workspaceHash('logs',m.isCurrent?{from:m.month+'-01',to:d.cutoff}:{month:m.month});
    return `<article class="ap-month ${m.isCurrent?'ap-current':''} ${over?'ap-over':''}">
      <div><strong>${i+1} 月</strong>${m.isCurrent?'<small>本月</small>':''}</div>
      ${m.happened?`<a href="${esc(logsURL)}" aria-label="${i+1} 月账本，${m.logCount} 笔" class="ap-flow">`:'<div class="ap-flow">'}
        <span>${m.logCount?formatMoney(m.income):'—'}</span>
        <span>${m.logCount?formatMoney(m.expense):'—'}</span>
        <b>${m.logCount?formatMoney(m.net):'—'}</b>
        <small>${!m.happened?'未开始':m.logCount?m.logCount+' 笔':'无流水'}</small>
      ${m.happened?'</a>':'</div>'}
      <a class="ap-plan" href="${monthURL}" aria-label="${i+1} 月预算">
        ${bar}<div><span>${budget===null?(writable?'设月预算':'未分配'):formatMoney(budget)}</span>
        ${budget!==null&&m.logCount?`<small>${over?'超支':'剩余'} ${formatMoney(Math.abs(remaining))}</small>`:''}</div>${uiIcon('chevron')}
      </a></article>`;
  };
  return `<div class="ap-head"><h2>${year} 年收支计划</h2><div>
    <a class="link-button" href="${workspaceHash('review',{period:'year',year})}">年度回顾 ${uiIcon('chevron')}</a>
    <button class="secondary-button" data-annual-export>导出 CSV</button></div></div>
    ${totalsPanel(d)}
    ${d.budget?.notes?`<p class="ap-note">${esc(d.budget.notes)}</p>`:''}
    ${d.expenseBudget&&gap<0?`<p class="ap-warning">已分配的月度预算比年度上限高 ${formatMoney(-gap)}，可以逐月调整支出计划。</p>`:''}
    <section class="ap-table"><header class="ap-head"><h3>月度执行 · 已规划 ${planCount} / 12</h3><span><i></i> 实际支出 <b></b> 月度预算</span></header>
    <div class="ap-labels"><span>月份</span><div><span>收入</span><span>支出</span><span>结余</span><span>流水</span></div><span>支出预算</span></div>
    ${months.map(row).join('')}</section>`;
}

export function setupAnnualEditor({dialog,getState,owner,writable,save,confirmAction,done,notify}){
  const form=dialog.querySelector('form'),f=form.elements,feedback=dialog.querySelector('[role=alert]');
  let current,scope,saving=false;
  const saveButton=form.querySelector('[type=submit]'),remove=form.querySelector('[data-ap-remove]'),copy=form.querySelector('[data-ap-copy]');
  function preview(){
    feedback.textContent='';
    const goal=Number(f.savingsGoal.value),limit=Number(f.expenseBudget.value);
    const parts=[];
    if(goal>0)parts.push('月均储蓄 '+formatMoney(goal/12));
    if(limit>0)parts.push('月均支出上限 '+formatMoney(limit/12));
    form.querySelector('output').textContent=parts.join(' · ')||'至少填写一项。月度预算保持独立。';
  }
  async function commit(deleting){
    const record=current.budget;
    if(saving||scope!==owner()||!writable())return;
    const input={recordType:deleting?'annualBudgetDelete':'annualBudget',year:current.year,id:record?.id};
    if(!deleting){
      Object.assign(input,Object.fromEntries(new FormData(form)));
      if(!(+input.savingsGoal>0||+input.expenseBudget>0)){
        feedback.textContent='请填写储蓄目标或支出上限，金额需要大于零。';
        f.savingsGoal.focus();return;
      }
    }
    saving=true;remove.disabled=saveButton.disabled=true;
    try{
      if(deleting&&!await confirmAction({title:'移除年度目标？',text:current.year+' 年的储蓄目标、支出上限和备注会移除。月度预算和实际流水都保留。',confirmLabel:'移除目标',danger:true}))return;
      if(!dialog.open||scope!==owner()||!writable())return;
      const latest=getState().annualBudgets?.find(r=>String(r.year)===String(current.year));
      if(record?.id!==latest?.id||record?.updatedAt!==latest?.updatedAt)throw Error('年度计划已变化，请重新打开后核对。');
      await save(input);
      if(scope===owner()){dialog.close();done();notify(deleting?'年度目标已移除':'年度目标已保存');}
    }catch(error){feedback.textContent=error.message||'未保存，请稍后重试。';}
    finally{saving=false;remove.disabled=saveButton.disabled=false;}
  }
  form.addEventListener('submit',event=>{event.preventDefault();commit(false);});
  form.addEventListener('input',preview);
  copy.addEventListener('click',()=>{
    f.savingsGoal.value=total(current.months,'savingsGoal')||'';
    f.expenseBudget.value=total(current.months,'budgetTotal')||'';
    preview();
  });
  remove.addEventListener('click',()=>commit(true));
  form.querySelectorAll('[data-ap-close]').forEach(b=>b.addEventListener('click',()=>{if(!saving)dialog.close();}));
  dialog.addEventListener('cancel',e=>{if(saving)e.preventDefault();});
  return year=>{
    if(!writable()||saving||dialog.open)return;
    scope=owner();current=annualBudgetSummary(getState(),year);
    form.querySelector('h2').textContent=year+' 年预算目标';
    const plans=current.months.filter(r=>r.budgetTotal!==null);
    copy.hidden=!plans.some(r=>r.savingsGoal||r.budgetTotal);
    copy.textContent='带入已设的 '+plans.length+' 个月合计';
    remove.hidden=!current.budget;
    f.savingsGoal.value=current.savingsGoal||'';
    f.expenseBudget.value=current.expenseBudget||'';
    f.notes.value=current.budget?.notes||'';
    preview();dialog.showModal();
  };
}

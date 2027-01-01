import {localText as say} from './locale.js?v=20270101.12';
import {reviewTripsHTML} from './review-trips.js?v=20270101.12';
import {formatMoney,roundMoney} from './model.js?v=20270101.12';
import {workspaceHash} from './workspace.js?v=20270101.12';
import {uiIcon} from './icons.js?v=20270101.12';
import {featuredReviewPeriods,reviewMatches} from './review-period.js?v=20270101.12';
import {reviewData,reviewCollections} from './review-data.js?v=20270101.12';
import {reviewLandscape} from './review-art.js?v=20270101.12';

export {reviewData};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>v==null?'未录入':formatMoney(v);
const link=(view,context)=>esc(workspaceHash(view,context));
const monthLink=month=>link('review',{period:'month',month});
const periodName=p=>p.period==='year'?'这一年':p.period==='month'?'这个月':'这一周';
const monthName=key=>Number(key.slice(5,7))+' 月';
const shortDay=key=>monthName(key)+' '+Number(key.slice(8))+' 日';

export function reviewInvitations(periods){
  return periods.map(p=>{
    const yearly=p.period==='year';
    const date=yearly?p.year:((p.year!==Number(p.today.slice(0,4))?p.year+' 年 ':'')+monthName(p.month));
    const title=yearly?date+' 年度回顾':'月度回顾 · '+date;
    const caption=yearly?'回看这一年的收支和生活':p.end===p.today?'看看这个月的钱花在了哪里':'回看上个月的收支与日常';
    return `<a class="rv-invite rv-${p.period}" data-review-invite="${p.key}" href="${link('review',p)}">
      <span class="rv-book" aria-hidden="true"><i></i></span>
      <span><strong>${title}</strong><small>${caption}</small></span>${uiIcon('chevron')}</a>`;
  }).join('');
}

// One small, dismissible row for the daily workspaces. Closing the year in
// December must not hide the month that becomes available several days later.
export function refreshReviewInvitations(host,{view,enabled,scope,today}){
  const win=host.ownerDocument.defaultView;
  const eligible=enabled&&['calendar','dashboard','notifications','assistant'].includes(view);
  const periods=eligible?featuredReviewPeriods(today):[];
  const storageKey=scope+':review-invites';
  let hidden={};
  if(periods.length){
    try{
      const saved=JSON.parse(win.localStorage.getItem(storageKey));
      if(saved)hidden={year:saved.year,month:saved.month};
    }catch{}
  }
  const visible=periods.filter(p=>hidden[p.period]!==p.key);
  host.hidden=!visible.length;
  if(host.hidden){
    if(host.childElementCount)host.replaceChildren();
    return;
  }
  const parent=host.ownerDocument.getElementById(view==='assistant'?'assistant-scroll':'view-'+view);
  if(parent!==host.parentNode)parent.prepend(host);
  const signature=scope+'|'+visible.map(p=>p.key+'@'+p.today).join(',');
  if(host.childElementCount&&host.dataset.scope===signature)return;
  host.dataset.scope=signature;
  host.innerHTML=reviewInvitations(visible)+`<button type="button" aria-label="收起本期回顾推荐" title="收起推荐，仍可在「回顾」中查看" data-hide-reviews>×</button>`;
  host.querySelector('[data-hide-reviews]').onclick=()=>{
    for(const p of visible)hidden[p.period]=p.key;
    try{win.localStorage.setItem(storageKey,JSON.stringify(hidden));}catch{}
    host.hidden=true;
    host.ownerDocument.getElementById('page-title').focus({preventScroll:true});
  };
}

function cover(d,readOnly){
  const yearly=d.period==='year',weekly=d.period==='week';
  const title=yearly?d.year+' 年度回顾':weekly?'周回顾':d.year+' 年 '+monthName(d.month);
  const status=d.future?'尚未开始':d.ongoing?'统计至今天':'已结束';
  const kicker=(d.period==='month'?'月度回顾　':'')+d.start.replaceAll('-','.')+' — '+d.end.replaceAll('-','.');
  const stats=[];
  if(d.activeDays)stats.push('记账 '+d.activeDays+' 天',d.summary.logCount+' 笔流水');
  if(d.moments.length)stats.push(d.moments.length+' 个生活片段');
  if(d.milestones.length)stats.push(d.milestones.reduce((n,item)=>n+item.count,0)+' 条生活记录');
  const intro=stats.length?stats.join(' · '):d.future?'到了这段时间，新记录会自动出现在这里。':'这段时间还没有流水或生活记录。';
  const draftLink=readOnly?'查看文字':d.review.updatedAt?'查看手记':d.future?'先写计划':'写几句话';
  return `<header class="rv-cover rv-${d.period}">
    ${weekly?'':reviewLandscape(yearly)}
    <div class="rv-cover-text">
      <div class="rv-dates">${kicker}<span>${status}</span></div>
      <h2>${title}</h2><p>${intro}</p>
      <div class="rv-actions">
        <button type="button" data-review-write>${uiIcon(readOnly?'book':'edit')}${draftLink}</button>
        <button type="button" data-export-review ${!weekly&&stats.length?'aria-haspopup="dialog" title="保存纪念卡或导出完整回顾"':'title="导出 Markdown 文件"'}>${uiIcon('file')}导出回顾</button>
      </div>
    </div>
  </header>`;
}

const metrics=[
  ['income','已记账收入','按实际入账统计'],
  ['expense','净支出','已扣除退款，不含转账与还款'],
  ['net','收支结余','收入减去净支出'],
  ['cashChange','现金净变化','不含余额校准'],
];
function moneyOverview(d){
  const s=d.summary,prior=d.comparison;
  const amounts=metrics.map(([key])=>formatMoney(s[key]));
  const longest=Math.max(...amounts.map(text=>text.length));
  const totals=metrics.map(([key,label,note],index)=>{
    if(prior){
      const change=roundMoney(s[key]-prior.summary[key]);
      note=change?'比'+prior.compareLabel+(change>0?'多 ':'少 ')+formatMoney(Math.abs(change)):'与'+prior.compareLabel+'持平';
    }
    const url=link('logs',{flow:key,from:d.start,to:d.cutoff});
    return `<article><small>${label} ${uiIcon('chevron')}</small>
      <strong><a href="${url}" aria-label="${label} ${amounts[index]}，查看流水">${amounts[index]}</a></strong>
      <span>${note}</span></article>`;
  }).join('');
  // Reserve a little over half an em per tabular character. Use one shared
  // size so debit and credit totals stay aligned even on small screens.
  return `<div class="review-kpis${longest>15?' rv-wide':''}" style="--rv-digits:${(longest*.62).toFixed(2)}" aria-label="本期收支">${totals}</div>`;
}

function chartStory(d,peak){
  const facts=[];
  if(d.activeMonths>1){
    const surplus=d.buckets.filter(r=>r.net>0).length;
    facts.push(surplus===d.activeMonths
      ?(surplus===12?'全年每个月都有结余':`有记录的 ${surplus} 个月都有结余`)
      :`有记录的 ${d.activeMonths} 个月里，${surplus} 个月有结余`);
  }else if(d.longestRun>1)facts.push(`最长连续记账 ${d.longestRun} 天`);
  if(peak?.expense>0&&d.buckets.filter(r=>r.expense>0).length>1){
    const tied=d.buckets.some(r=>r!==peak&&r.expense===peak.expense);
    facts.push((d.period==='year'?monthName(peak.key):shortDay(peak.key))+'净支出'+(tied?'并列':'')+'最高');
  }
  return facts.length?`<p class="rv-story">${facts.join('，')}。</p>`:'';
}

function chart(d){
  const yearly=d.period==='year',monthly=d.period==='month',s=d.summary;
  const heading=yearly?'逐月收支':monthly?'逐日收支':'本周每日收支';
  const rows=d.buckets.filter(r=>r.key<=d.cutoff);
  const peak=rows.reduce((best,r)=>!best||r.expense>best.expense?r:best,null);
  const selected=peak?.expense>0?peak:rows.filter(r=>r.logCount).at(-1);
  if(!selected)return '';
  const high=Math.max(0,...rows.flatMap(r=>[r.income,r.expense]));
  const low=Math.min(0,...rows.map(r=>r.expense));
  const range=high-low||1;
  // One payday can dwarf every other bar in a daily chart. Keep the same
  // selected date and readout while rescaling the bars to expenses alone.
  const expenseRange=Math.max(0,...rows.map(r=>r.expense))-low;
  const zoom=expenseRange?range/expenseRange:1;
  const focus=s.income>0&&expenseRange>0
    ?'<button type="button" data-review-expenses aria-pressed="false" title="隐藏收入柱，按净支出重新缩放图表">只看支出</button>':'';
  const bar=value=>`<i style="--amount:${Math.abs(value)/range*100}%;--offset:${(Math.min(value,0)-low)/range*100}%" class="${value<0?'negative':value>0?'positive':''}"></i>`;
  const columns=d.buckets.map((r,i)=>{
    const day=i+1,last=d.buckets.length;
    const tick=!monthly||day===1||day===last||(day%5===0&&day<=last-3);
    const caption=tick?r.label:'';
    const label=(yearly?monthName(r.key):shortDay(r.key))+(r.key>d.cutoff?'，尚未开始':'，收入 '+formatMoney(r.income)+'，净支出 '+formatMoney(r.expense));
    return `<button type="button" data-review-point="${i}" aria-label="${label}" aria-pressed="${r===selected}" tabindex="${r===selected?0:-1}" ${r.key>d.cutoff?'disabled':''}>
      <span>${bar(r.income)}${bar(r.expense)}</span><small>${caption}</small></button>`;
  }).join('');
  const destination=r=>yearly?monthLink(r.key):link('logs',{from:r.key,to:r.key});
  const points=rows.map(r=>`
    <div class="rv-reading" ${r===selected?'':'hidden'}>
      <strong>${yearly?monthName(r.key):shortDay(r.key)}</strong>
      <span>收入 ${formatMoney(r.income)}</span><span>净支出 ${formatMoney(r.expense)}</span>
      <a href="${destination(r)}">${yearly?'查看月度回顾':'查看当天流水'} ${uiIcon('chevron')}</a>
    </div>`).join('');
  const lines=rows.map(r=>{
    const from=yearly?r.key+'-01':r.key;
    const end=yearly?new Date(Date.UTC(Number(r.key.slice(0,4)),Number(r.key.slice(5)),0)).toISOString().slice(0,10):r.key;
    const to=end<d.cutoff?end:d.cutoff;
    const column=(key,title)=>`<span><a href="${link('logs',{flow:key,from,to})}" class="${r[key]<0?'is-credit':''}" aria-label="查看 ${r.key} ${title}原始流水">${formatMoney(r[key])}</a></span>`;
    return `<div class="rv-amount-line"><a href="${destination(r)}">${r.key}</a>${column('income','收入')}${column('expense','支出')}</div>`;
  }).join('');
  return `<section class="rv-chart">
    <div class="rv-heading"><h3>${heading}</h3><div class="rv-legend"><span>收入</span><span>净支出</span>${focus}</div></div>
    ${chartStory(d,peak)}
    <div class="rv-columns" role="group" aria-label="${heading}，用左右方向键查看金额" style="--count:${d.buckets.length};--zero:${-low/range*100}%;--expense-zoom:${zoom}">${columns}</div>
    <div class="rv-readings">${points}</div>
    <div class="rv-chart-links"><details><summary>查看${yearly?'逐月':'每日'}金额</summary>
      <div class="rv-amount-line"><span>日期</span><span>收入</span><span>净支出</span></div>${lines}</details>
      <a href="${link('logs',{from:d.start,to:d.cutoff})}">核对本期流水 (${s.logCount})</a></div>
  </section>`;
}

export function bindReviewChart(root){
  const plot=root.querySelector('.rv-columns');
  if(!plot)return;
  const points=[...plot.querySelectorAll('button:not(:disabled)')];
  const readings=root.querySelectorAll('.rv-reading');
  const focus=root.querySelector('[data-review-expenses]');
  if(focus)focus.onclick=()=>{
    const active=plot.classList.toggle('rv-expenses-only');
    focus.setAttribute('aria-pressed',String(active));
    focus.title=active?'恢复收支对比':'隐藏收入柱，按净支出重新缩放图表';
    focus.parentNode.firstElementChild.hidden=active;
  };
  const choose=button=>{
    if(!button||button.disabled)return;
    const previous=plot.querySelector('[aria-pressed=true]');
    if(previous===button)return;
    previous.setAttribute('aria-pressed','false');
    previous.tabIndex=-1;
    readings[previous.dataset.reviewPoint].hidden=true;
    button.setAttribute('aria-pressed','true');
    button.tabIndex=0;
    readings[button.dataset.reviewPoint].hidden=false;
  };
  plot.onclick=event=>choose(event.target.closest('button'));
  // Narrow daily columns can be scrubbed without blocking vertical scrolling.
  plot.onpointermove=event=>{
    if(!event.buttons)return;
    const point=plot.ownerDocument.elementFromPoint(event.clientX,event.clientY)?.closest('[data-review-point]');
    if(point&&plot.contains(point))choose(point);
  };
  plot.onkeydown=event=>{
    const index=points.indexOf(event.target);
    const next={ArrowRight:index+1,ArrowLeft:index-1,Home:0,End:points.length-1}[event.key];
    if(next===undefined)return;
    event.preventDefault();
    if(points[next]){choose(points[next]);points[next].focus({preventScroll:true});}
  };
}

function categories(d){
  const s=d.summary,rows=s.categories.filter(r=>r.value!==0);
  const max=rows.reduce((limit,r)=>Math.max(limit,Math.abs(r.value)),1);
  const list=rows.slice(0,5).map(r=>`<li><span>${esc(r.label)}</span><strong>${formatMoney(r.value)}</strong>
    <div><i style="width:${Math.abs(r.value)/max*100}%" class="${r.value<0?'negative':''}"></i></div></li>`).join('');
  const details=['净支出已扣除退款，转账与还款不计入消费。'];
  if(s.refunded)details.push('本期退款 '+formatMoney(s.refunded)+'。');
  if(s.adjustment)details.push('余额校准 '+formatMoney(s.adjustment)+'，不计入现金净变化。');
  return `<section class="rv-categories">
    <div class="rv-heading"><h3>支出去向</h3>${rows.length>5?'<small>前 5 项</small>':''}</div>
    ${list?`<ol>${list}</ol>`:'<p>这段时间没有净支出。</p>'}
    <p>${details.join('')}</p>
  </section>`;
}

function budgetLines({budget,summary}){
  if(!budget||!summary.logCount)return [];
  const lines=[];
  if(budget.limit){
    const left=roundMoney(budget.limit-summary.expense);
    lines.push(['支出预算',money(budget.limit),left<0?'超出 '+money(-left):'剩余 '+money(left)]);
  }
  if(budget.goal){
    const gap=roundMoney(budget.goal-summary.net);
    lines.push(['储蓄目标',money(budget.goal),gap>0?'还差 '+money(gap):gap<0?'超出目标 '+money(-gap):'已达成']);
  }
  return lines;
}

function budgetReview(d){
  const lines=budgetLines(d);
  if(!lines.length)return '';
  const annual=d.period==='year';
  const href=annual?link('budget-annual',{year:d.year}):link('budget',{month:d.month});
  return `<div class="rv-budget">${lines.map(([name,value,delta])=>
    `<div>${name} <strong>${value}</strong> <span>${delta}</span></div>`).join('')}
    <a href="${href}">查看${annual?'年度':'月度'}预算 ${uiIcon('chevron')}</a></div>`;
}

function emptyReview(d){
  const day=d.latestEarlierDay;
  const context={period:d.period,year:day.slice(0,4),month:day.slice(0,7),week:day};
  const latest=day?`<a href="${link('review',context)}">查看上一个有流水的${{year:'年份',month:'月份',week:'星期'}[d.period]}</a>`:'';
  return `<div class="rv-no-logs">本期暂无流水
    <a href="${link('calendar',{month:d.start.slice(0,7),day:d.start})}">打开日历</a>${latest}</div>`;
}

function payrollDetails(d){
  const p=d.payroll;
  if(!p)return `<section class="review-week-notice"><h3>按实际发生日期统计</h3>
    <p>工资单、个税和五险一金按月记录，不把整月金额均摊到这一周。</p>
    ${[...new Set([d.start.slice(0,7),d.end.slice(0,7)])].map(m=>`<button class="secondary-button" data-review-month="${m}">${say('核对 '+m+' 薪税','Review payroll · '+m)}</button>`).join('')}</section>`;
  const items=[[p.estimatedNetMonths?'工资实发（含测算）':'工资实发',p.netSalary],['个人五险一金',p.personalBenefits],
    ['单位五险一金',p.employerBenefits],['已扣 / 已缴个税',p.actualTax]];
  const hasData=items.some(([,n])=>n!=null);
  return `<details class="rv-payroll" ${hasData?'open':''}><summary>薪税与保障<small>${hasData?'按所属月份汇总':'本期未录入金额'}</small></summary>
    <div>${items.map(([label,value])=>`<div>${label}<strong>${money(value)}</strong></div>`).join('')}</div>
    <p>未录入的项目不按零计算，缴费不额外增加账本收入。${p.estimatedNetMonths?'含工资测算，请核对真实工资单。':''}${p.hasUnknownBenefits?'缴费有缺项，合计只含已填项目。':''}</p>
    <button type="button" class="link-button" data-review-income>查看${d.period==='year'?'年度收入':'月度薪税'}</button></details>`;
}

function memories(d){
  const groups=reviewCollections.filter(g=>d[g.key].length);
  const counts=groups.map(g=>`<span>${uiIcon(g.icon)}${d[g.key].length} ${g.unit}</span>`).join('');
  const events=d.moments.map(m=>{
    const group=groups.find(g=>g.key===m.group);
    return `<li><time datetime="${m.day}">${shortDay(m.day)}</time>${uiIcon(group.icon)}
      <button type="button" data-related-target="${group.target}" data-related-record="${esc(m.id)}">${esc(m.title)}</button>
      <small>${group.label}</small></li>`;
  });
  const notes=d.monthlyNotes.map(note=>`<a href="${monthLink(note.month)}"><span>${monthName(note.month)}手记 ${uiIcon('chevron')}</span>
    <q>${esc(note.text)}</q></a>`).join('');
  const timeline=events.length?`<div class="rv-moments">
    <div class="rv-heading"><h3>生活足迹</h3></div>
    <div class="rv-counts">${counts}</div><ol>${events.slice(0,6).join('')}</ol>
    ${events.length>6?`<details><summary>其余 ${events.length-6} 个片段</summary><ol>${events.slice(6).join('')}</ol></details>`:''}</div>`:'';
  const album=notes?`<div class="rv-album"><div class="rv-heading"><h3>每月写下的收获</h3></div><div>${notes}</div></div>`:'';
  return timeline||album?`<section class="rv-memories">${timeline}${album}</section>`:'';
}

function previousNotes(state,d){
  const notes=(state.annualReviews||[]).filter(r=>!reviewMatches(r,d)&&(r.wins||r.lessons||r.nextYear)).map(row=>{
    const period=row.period||'year',date=String(row.startDate||row.periodKey?.split(':')[1]||row.year);
    const id=period==='month'?date.slice(0,7):period==='year'?date.slice(0,4):date;
    const url=link('review',{period,[period]:id});
    return {date,option:`<option value="${url}">${esc(id)} · ${period==='month'?'月':period==='week'?'周':'年'}回顾</option>`};
  }).sort((a,b)=>b.date.localeCompare(a.date));
  return notes.length?`<select data-review-notes aria-label="打开已保存的其他回顾"><option value="">往期手记 · ${notes.length}</option>${notes.map(n=>n.option).join('')}</select>`:'';
}

function lifeDetails(d){
  if(!d.milestones.length)return '';
  const links=d.milestones.map(r=>`<a href="#${r.target}"><span>${uiIcon(r.icon)} ${r.label} · ${r.count} 笔</span><strong>${r.value} ${uiIcon('chevron')}</strong></a>`).join('');
  return `<section class="rv-living"><div class="rv-heading"><h3>生活记录</h3><small>独立汇总，不重复加入收支</small></div><div>${links}</div></section>`;
}

function writing(d,readOnly,state){
  const next={week:'下周',month:'下个月',year:'明年'}[d.period];
  const last=d.period==='year'?'去年':'上个月';
  const prompts=[['wins',periodName(d)+'的收获','哪件小事最想记下来？'],['lessons','经验与反思','再来一次，你想换个什么做法？'],
    ['nextYear',next+'的计划','写下一件想做的事。']];
  return `<section class="review-writing rv-writing" aria-labelledby="rv-writing-heading">
    <div class="rv-heading"><h3 id="rv-writing-heading" tabindex="-1">写给${periodName(d)}的自己</h3>
    ${previousNotes(state,d)||`<small>${readOnly?'只读账本':'按周期独立保存'}</small>`}</div>
    ${d.previousPlan?`<aside class="rv-plan"><strong>${last}给自己留下的计划</strong><p>${esc(d.previousPlan)}</p></aside>`:''}
    <form id="period-review-form" method="post"><div class="form-grid">
      ${prompts.map(([key,title,hint])=>`<label class="${key==='nextYear'?'span-two':''}">${title}
        <textarea name="${key}" rows="3" maxlength="6000" placeholder="${readOnly?'未填写':hint}" ${readOnly?'readonly':''}>${esc(d.review[key])}</textarea></label>`).join('')}
    </div><div class="review-save-row"><span id="review-save-status" role="status">${d.review.updatedAt?'本期文字已保存':'本期还没有保存文字'}</span>
      ${readOnly?'':`<button type="submit" class="primary-button">保存${d.label}</button>`}</div></form>
  </section>`;
}

export function reviewHTML(state,input={},reference=new Date(),{readOnly=false}={}){
  const d=reviewData(state,input,reference);
  const compare=d.comparison;
  const context=compare?`<p class="rv-compare">对比${compare.compareLabel} · ${compare.start} 至 ${compare.cutoff}</p>`:'';
  return `<div class="rv-report" data-review-key="${d.key}">
    ${cover(d,readOnly)}
    ${d.future?'':d.summary.logCount?`${moneyOverview(d)}${context}<div class="rv-finances">${chart(d)}${categories(d)}</div>${budgetReview(d)}`:emptyReview(d)}
    ${!d.future?payrollDetails(d)+reviewTripsHTML(d)+memories(d)+lifeDetails(d):''}
    ${writing(d,readOnly,state)}
  </div>`;
}

const inline=value=>String(value??'').replace(/[\r\n]+/g,' ').replace(/[\\*_[\]<>|]/g,'\\$&');
export function reviewMarkdown(state,input={},reference=new Date()){
  return reviewMarkdownText(reviewData(state,input,reference));
}

export function reviewMarkdownText(d){
  const s=d.summary,p=d.payroll;
  const lines=['# '+(d.period==='year'?d.year:d.title)+' '+d.label,'','周期：'+d.start+' 至 '+d.end,
    d.future?'未来周期，尚无实际记录':'统计截至 '+d.cutoff,''];
  if(s.logCount){
    lines.push(`记账 ${d.activeDays} 天，共 ${s.logCount} 笔流水，最长连续 ${d.longestRun} 天。`,'',
      '已记账收入：'+money(s.income),'已记账支出（扣除退款）：'+money(s.expense),'收支结余：'+money(s.net),
      '现金净变化（不含校准）：'+money(s.cashChange),'');
    if(d.comparison){
      const c=d.comparison;
      lines.push(`${c.compareLabel}（${c.start} 至 ${c.cutoff}）收入 ${money(c.summary.income)}，净支出 ${money(c.summary.expense)}，结余 ${money(c.summary.net)}。`,'');
    }
    if(s.refunded)lines.push('已从支出中扣除退款 '+money(s.refunded)+'。','');
    if(s.adjustment)lines.push('余额校准 '+money(s.adjustment)+'，不计入现金净变化。','');
    const targets=budgetLines(d);
    if(targets.length)lines.push('## 预算与目标','',...targets.map(fields=>'- '+fields.join(' · ')),'');
    if(s.categories.length)lines.push('## 支出去向','',...s.categories.map(r=>'- '+inline(r.label)+'：'+money(r.value)),'');
    lines.push('## 分期收支','','| 日期 | 收入 | 净支出 |','| --- | --- | --- |',
      ...d.buckets.filter(r=>r.key<=d.cutoff).map(r=>`| ${r.key} | ${money(r.income)} | ${money(r.expense)} |`),'');
  }else if(!d.future)lines.push('本期暂无流水，收入、净支出、收支结余和现金净变化暂无记录。','');
  if(p&&!d.future)lines.push('## 薪税与保障','',
    `工资实发${p.estimatedNetMonths?'（含测算）':''}：${money(p.netSalary)}`,'个人五险一金：'+money(p.personalBenefits),
    '单位五险一金：'+money(p.employerBenefits),'已扣 / 已缴个税：'+money(p.actualTax),'');
  if(!p)lines.push('周回顾不均摊月度工资单和税费。','');
  const trips=d.travel?.rows.filter(row=>row.cumulative.logCount);
  if(trips?.length){
    lines.push('## 旅行收支','','按交易日计入账本，累计截至 '+d.cutoff+'。','');
    for(const row of trips){
      const r=row.period;
      const paid=r.logCount?'实付 '+money(r.paid)+' · 退款 '+money(r.refunded)+' · 本期净支出 '+money(r.expense):'本期无关联流水';
      lines.push('- '+inline(row.title)+' · '+paid+' · 累计 '+money(row.cumulative.expense));
    }
    lines.push('');
  }
  if(d.milestones?.length)lines.push('## 生活记录','',...d.milestones.map(r=>'- '+r.label+'（'+r.count+' 笔） '+r.value),'');
  for(const group of reviewCollections){
    const events=d.moments.filter(item=>item.group===group.key);
    if(events.length)lines.push('## '+group.label,'',...events.map(row=>'- '+row.day+' · '+inline(row.title)),'');
  }
  if(d.monthlyNotes.length)lines.push('## 每月写下的收获','',...d.monthlyNotes.map(n=>'- '+n.month+' · '+inline(n.text)),'');
  if(d.previousPlan)lines.push('## '+(d.period==='year'?'去年':'上个月')+'给自己留下的计划','',d.previousPlan,'');
  lines.push('## 本期收获','',d.review.wins||'','','## 经验与反思','',d.review.lessons||'','','## 下期计划','',d.review.nextYear||'','');
  return lines.join('\n');
}

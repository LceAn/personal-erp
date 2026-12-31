import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {applyLog,applyRecord,seededState,incomeMonthSummary,incomeYearSummary,summarizeLogs} from '../Web/model.js';
import {reviewPeriod,featuredReviewPeriods,suggestedReviewPeriod} from '../Web/review-period.js';
import {reviewData,reviewHTML,reviewMarkdown,reviewInvitations,bindReviewChart,refreshReviewInvitations} from '../Web/review.js';
import {reviewCard} from '../Web/review-card.js';
import {workspaceRoute} from '../Web/workspace.js';

const keys=day=>featuredReviewPeriods(day).map(p=>p.key);
const base=()=>({...seededState(),logs:[],annualBudgets:[],monthlyBudgets:[],annualReviews:[],
  books:[],movies:[],trips:[],games:[],visions:[],payrollStatements:[],socialSecurity:[]});
const income=(s,day,amount)=>applyLog(s,{kind:'income',accountID:'cmb_debit',amount,occurredAt:day});
const year={period:'year',year:2026},dec={period:'month',month:'2026-12'};
const fragment=html=>JSDOM.fragment(html);

test('annual and monthly invitations use Beijing midnight and coexist on December 31',()=>{
  assert.deepEqual(keys('2026-12-26T15:59:59.999Z'),[]);
  assert.deepEqual(keys('2026-12-26T16:00:00Z'),['year:2026']);
  assert.deepEqual(keys('2026-12-30T15:59:59Z'),['year:2026']);
  assert.deepEqual(keys('2026-12-30T16:00:00Z'),['year:2026','month:2026-12']);
  assert.deepEqual(keys('2026-12-31T16:00:00Z'),['month:2026-12']);
  assert.deepEqual(keys('2027-01-03T15:59:59.999Z'),['month:2026-12']);
  assert.deepEqual(keys('2027-01-03T16:00:00Z'),[]);
  assert.equal(suggestedReviewPeriod('month','2027-01-01').month,'2026-12');
  assert.equal(reviewPeriod({period:'month'},'2027-01-01').month,'2027-01');
  assert.equal(suggestedReviewPeriod('week','2027-01-01').week,'2026-12-28');
  assert.equal(reviewPeriod(year,'2026-12-31').ongoing,true);
  assert.equal(reviewPeriod(year,'2027-01-01').ongoing,false);
});

test('short, long and leap months appear on their natural final day and the next three days only',()=>{
  for(const [month,last] of [['2023-02',28],['2024-02',29],['2026-04',30],['2026-07',31],['2100-02',28]]){
    assert.deepEqual(keys(month+'-'+(last-1)),[]);
    assert.deepEqual(keys(month+'-'+last),['month:'+month]);
    const next=new Date(month+'-'+last+'T12:00Z');
    for(let i=1;i<=4;i++){
      next.setUTCDate(next.getUTCDate()+1);
      assert.deepEqual(keys(next),i===4?[]:['month:'+month]);
    }
  }
  assert.deepEqual(keys('1900-01-01'),[]);
  assert.throws(()=>featuredReviewPeriods('2026-02-29'));
  const links=fragment(reviewInvitations(featuredReviewPeriods('2026-12-31'))).querySelectorAll('a');
  assert.deepEqual([...links].map(a=>workspaceRoute(a.getAttribute('href')).context),
    [{period:'year',year:'2026'},dec]);
});

test('suggestions follow the workspace, hide only dismissed issues and never cross ledger scopes',()=>{
  const dom=new JSDOM('<h1 id="page-title" tabindex="-1"></h1><section id="view-dashboard"></section><section id="view-calendar"><nav></nav></section><div id="assistant-scroll"></div>',{url:'http://localhost/'});
  const host=dom.window.document.querySelector('nav');
  const show=(today,view='calendar',scope='one',enabled=true)=>{
    refreshReviewInvitations(host,{today,view,scope,enabled});
    return host.hidden?[]:[...host.querySelectorAll('a')].map(a=>a.dataset.reviewInvite);
  };
  assert.deepEqual(show('2026-12-27'),['year:2026']);
  host.querySelector('button').click();
  assert.deepEqual(show('2026-12-30','dashboard'),[]);
  assert.deepEqual(show('2026-12-31','assistant'),['month:2026-12']);
  assert.equal(host.parentNode.id,'assistant-scroll');
  assert.deepEqual(show('2026-12-31','dashboard','two'),['year:2026','month:2026-12']);
  assert.equal(host.parentNode.id,'view-dashboard');
  host.querySelector('button').click();
  assert.deepEqual(show('2027-01-02','calendar','two'),[]);
  assert.deepEqual(show('2027-01-02','calendar'),['month:2026-12']);
  assert.deepEqual(show('2027-01-02','calendar','one',false),[]);
  assert.deepEqual(show('2027-01-02','review'),[]);
  assert.deepEqual(show('2027-01-31','calendar','two'),['month:2027-01']);
  assert.deepEqual(show('2027-02-04'),[]);
  assert.equal(host.childElementCount,0);
  dom.window.close();
});

test('only actual days contribute, even before the last day, with prior-period comparison and day streaks',()=>{
  let s=base();
  for(const [day,n] of [['2025-12-29',50],['2025-12-31',600],['2026-11-29',70],['2026-11-30',800],
    ['2026-12-27',10],['2026-12-27T15:59:59Z',20],['2026-12-27T16:00:00Z',25],['2026-12-29',30],['2026-12-31',999]])s=income(s,day,n);
  const before=structuredClone(s);
  const y=reviewData(s,year,'2026-12-29');
  assert.equal(y.summary.income,955);
  assert.equal(y.comparison.summary.income,50);
  assert.equal(y.comparison.cutoff,'2025-12-29');
  assert.equal(y.activeMonths,2);
  assert.equal(y.longestRun,3);
  const m=reviewData(s,dec,'2026-12-29');
  assert.equal(m.activeDays,3);
  assert.equal(m.summary.logCount,4);
  assert.equal(m.buckets[27].income,25);
  assert.equal(m.summary.income,85);
  assert.equal(m.comparison.summary.income,70);
  assert.equal(reviewData(s,dec,'2027-01-01').comparison.summary.income,870);
  assert.equal(reviewData(s,dec,'2027-01-01').summary.income,1084);
  assert.equal(reviewData(s,dec,'2026-11-30').comparison,null);
  assert.deepEqual(s,before);
});

test('February comparisons clamp to real dates, comparing full periods at month close',()=>{
  let s=income(income(income(base(),'2023-02-28',11),'2023-03-01',200),'2024-02-29',29);
  assert.equal(reviewData(s,{period:'year'},'2024-02-29').comparison.cutoff,'2023-02-28');
  s=income(s,'2024-03-30',1);
  assert.equal(reviewData(s,{period:'month'},'2024-03-30').comparison.cutoff,'2024-02-29');
  s=income(s,'2024-01-31',123);
  assert.equal(reviewData(s,{period:'month'},'2024-02-29').comparison.summary.income,123);
  assert.equal(reviewData(base(),year,'2026-12-31').comparison,null);
});

test('refunded expenses can be negative, transfers stay out of spending and budgets use the selected period',()=>{
  let s=applyLog(base(),{kind:'expense',id:'b',amount:300,transactionCategory:'户外',accountID:'cmb_debit',occurredAt:'2026-11-30'});
  s=applyLog(s,{kind:'purchaseRefund',refundOfID:'b',amount:130,occurredAt:'2026-12-08'});
  s=applyLog(s,{kind:'transfer',amount:70,fromAccountID:'cmb_debit',toAccountID:'alipay',occurredAt:'2026-12-09'});
  s.monthlyBudgets=[{month:'2026-12',totalBudget:200,savingsGoal:150}];
  s.annualBudgets=[{year:2026,expenseBudget:900,savingsGoal:0}];
  const m=reviewData(s,dec,'2026-12-31');
  assert.equal(m.summary.expense,-130);
  assert.deepEqual(m.budget,{limit:200,goal:150});
  assert.deepEqual(reviewData(s,year,'2026-12-31').budget,{limit:900,goal:null});
  assert.deepEqual(m.summary,summarizeLogs(s,m.logs));
  const html=reviewHTML(s,dec,'2026-12-31');
  assert.doesNotMatch(html,/--amount:-|NaN|Infinity/);
  assert.match(html,/negative/);
  assert.match(html,/还差 .*20\.00/);
  assert.match(html,/#budget\?month=2026-12/);
  const md=reviewMarkdown(s,dec,'2026-12-31');
  assert.match(md,/预算与目标/);
  assert.match(md,/扣除退款 .*130\.00/);
});

test('life records, monthly writing and prior plans are scoped to the period and escaped',()=>{
  let s=base();
  const unsafe='<img src=x onerror="test()">',asOf='2026-12-29';
  s.movies=[{id:'m',status:'archived',archivedFrom:'watched',title:unsafe,watchedAt:'2026-12-27T16:00:00Z'},
    {status:'watched',title:'未注明日期'},{status:'watched',title:'未来',watchedAt:'2026-12-31'}];
  s.trips=[{id:'trip',title:'山间',status:'completed',endDate:'2026-12-15'}];
  for(const [month,wins] of [['2025-12','另一年'],['2026-06',unsafe],['2026-11','十一月'],['2027-01','明年']]){
    s=applyRecord(s,{recordType:'review',period:'month',month,wins,nextYear:'去山里走走'});
  }
  s=applyRecord(s,{recordType:'annualReview',year:2025,wins:'旧年记忆',nextYear:'看海'});
  const y=reviewData(s,year,asOf);
  assert.deepEqual(y.moments.map(m=>m.day),['2026-12-15','2026-12-28']);
  assert.deepEqual(y.monthlyNotes.map(n=>n.month),['2026-06','2026-11']);
  assert.equal(y.previousPlan,'看海');
  assert.equal(reviewData(s,dec,asOf).previousPlan,'去山里走走');
  const html=reviewHTML(s,year,asOf,{readOnly:true});
  const doc=fragment(html);
  assert.equal(doc.querySelectorAll('img,script,button[type=submit]').length,0);
  assert.equal(doc.querySelectorAll('textarea[readonly]').length,3);
  assert.equal(doc.querySelectorAll('.rv-album a').length,2);
  assert.equal(doc.querySelector('[data-related-target=movies]').textContent,unsafe);
  const md=reviewMarkdown(s,year,asOf);
  assert.match(md,/看过的影视/);
  assert.match(md,/2026-12-28 · /);
  assert.match(md,/去年给自己留下的计划\n\n看海/);
  assert.match(md,/十一月/);
  assert.doesNotMatch(md,/另一年|未注明日期|未来|明年/);
});

test('annual payroll grouping agrees with twelve standalone month reports at Beijing month boundaries',()=>{
  let s=base();
  for(const [i,day] of ['2025-12-31T16:00:00Z','2026-01-31T15:59:59Z','2026-01-31T16:00:00Z','2026-12-31T16:00:00Z'].entries()){
    s=applyLog(s,{kind:'income',accountID:'cmb_debit',amount:500+i,incomeCategory:'工资',occurredAt:day});
  }
  const result=incomeYearSummary(s,2026);
  assert.equal(result.salaryCash,1503);
  assert.deepEqual(result.months,result.months.map(row=>incomeMonthSummary(s,row.month)));
});

test('keepsakes only include counts and calendar labels, even for a live report or a life-only month',()=>{
  const asOf='2026-12-28';
  let s=income(base(),'2026-12-13',876543.21);
  s=applyRecord(s,{recordType:'review',...dec,wins:'私人手记',lessons:'私密反思',nextYear:'私人计划'});
  s.books=[{title:'私人书名',status:'completed',finishedAt:'2026-12-15'}];
  s.logs[0].title='私人流水';
  const card=()=>reviewCard(reviewData(s,dec,asOf));
  const {svg,alt}=card();
  assert.doesNotMatch(svg+alt,/私人|私密|876,?543|¥|undefined|NaN|var\(--|<image|<script/);
  assert.match(svg,/2026\.12\.28/);
  assert.match(alt,/月度回顾，记账天数 1，流水笔数 1，生活片段 1/);
  const xml=new JSDOM(svg,{contentType:'image/svg+xml'});
  assert.equal(xml.window.document.querySelectorAll('rect').length,31);
  xml.window.close();
  s.logs=[];
  assert.match(card().alt,/生活片段 1，有记录的天数 1/);
  assert.equal(reviewCard(reviewData(s,{period:'week'},asOf)),null);
  s.books=[];
  assert.equal(card(),null);
  assert.match(reviewMarkdown(s,dec,asOf),/私人手记/);
});

test('year columns lead to the exact month, daily columns link to ledger dates, including keyboard controls',()=>{
  let s=income(base(),'2026-01-01',10);
  s=income(s,'2026-12-27',20);
  const dom=new JSDOM(reviewHTML(s,year,'2026-12-28'));
  const root=dom.window.document;
  bindReviewChart(root);
  const selected=()=>root.querySelector('.rv-reading:not([hidden]) a').getAttribute('href');
  assert.equal(selected(),'#review?period=month&month=2026-12');
  root.querySelector('[data-review-point="0"]').click();
  assert.equal(selected(),'#review?period=month&month=2026-01');
  root.querySelector('[data-review-point="0"]').dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));
  assert.equal(selected(),'#review?period=month&month=2026-02');
  assert.equal(root.querySelectorAll('[data-review-point][tabindex="0"]').length,1);
  const m=fragment(reviewHTML(s,dec,'2026-12-28'));
  assert.equal(m.querySelectorAll('[data-review-point]:disabled').length,3);
  const ticks=dom=>Array.from(dom.querySelectorAll('[data-review-point] small'),n=>n.textContent).filter(Boolean);
  assert.deepEqual(ticks(m),['1','5','10','15','20','25','31']);
  const feb=fragment(reviewHTML(income(base(),'2024-02-29',10),{period:'month',month:'2024-02'},'2024-02-29'));
  assert.deepEqual(ticks(feb),['1','5','10','15','20','25','29']);
  assert.equal(m.querySelector('.rv-reading:not([hidden]) a').getAttribute('href'),'#logs?from=2026-12-27&to=2026-12-27');
  assert.doesNotMatch(reviewMarkdown(s,dec,'2026-12-28'),/\| 2026-12-29 \|/);
  dom.window.close();
});

test('expense focus rescales around the refund baseline without changing the selected date',()=>{
  let s=income(base(),'2026-12-05',20000);
  s=applyLog(s,{id:'buy',kind:'expense',accountID:'cmb_debit',amount:100,occurredAt:'2026-12-06'});
  s=applyLog(s,{kind:'purchaseRefund',refundOfID:'buy',amount:50,occurredAt:'2026-12-10'});
  const dom=new JSDOM(reviewHTML(s,dec,'2026-12-31'));
  const root=dom.window.document;
  bindReviewChart(root);
  const toggle=root.querySelector('[data-review-expenses]');
  const plot=root.querySelector('.rv-columns');
  const scale=Number(plot.style.getPropertyValue('--expense-zoom'));
  assert.equal(scale,20050/150);
  root.querySelector('[data-review-point="9"]').click();
  const selected=root.querySelector('.rv-reading:not([hidden])');
  toggle.click();
  assert.equal(toggle.getAttribute('aria-pressed'),'true');
  assert.ok(plot.classList.contains('rv-expenses-only'));
  assert.equal(root.querySelector('.rv-reading:not([hidden])'),selected);
  toggle.click();
  assert.equal(toggle.getAttribute('aria-pressed'),'false');
  assert.ok(!plot.classList.contains('rv-expenses-only'));
  assert.equal(root.querySelector('.rv-reading:not([hidden])'),selected);
  dom.window.close();
});

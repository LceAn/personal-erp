import test from 'node:test';
import assert from 'node:assert/strict';
import {seededState,applyRecord,applyLog,currentBalance,socialContributionTotals} from '../Web/model.js';
import {reviewPeriod,shiftReviewPeriod} from '../Web/review-period.js';
import {reviewData,reviewHTML,reviewMarkdown} from '../Web/review.js';
import {securityReport,securityHTML} from '../Web/security.js';
import {workspaceRoute,workspaceHash} from '../Web/workspace.js';
const now=new Date('2026-11-04T12:00:00+08:00');
const base=()=>({...seededState(),logs:[],socialSecurity:[],payrollStatements:[],books:[],trips:[],visions:[],games:[],annualReviews:[]});
const security=(s,patch={})=>applyRecord(s,{recordType:'socialSecurity',id:'s1',month:'2026-11',employer:'单位甲',city:'杭州',...patch});
test('review periods use natural weeks across years and real leap-month boundaries',()=>{
 assert.equal(reviewPeriod({period:'week',week:'2021-01-01'},now).start,'2020-12-28');assert.equal(reviewPeriod({period:'week',week:'2021-01-01'},now).end,'2021-01-03');
 assert.equal(reviewPeriod({period:'month',month:'2024-02'},now).end,'2024-02-29');assert.equal(reviewPeriod({period:'month',month:'2025-02'},now).end,'2025-02-28');
 assert.equal(shiftReviewPeriod({period:'month',month:'2026-01'},-1,now).month,'2025-12');assert.equal(shiftReviewPeriod({period:'week',week:'2026-11-04'},-1,now).week,'2026-10-26');
 for(const input of [{period:'month',month:'2026-13'},{period:'week',week:'2026-02-30'},{period:'year',year:1899},{period:'bad'}])assert.throws(()=>reviewPeriod(input,now));
});
test('weekly and monthly money respect Beijing dates and exclude later future records',()=>{
 let s=base();for(const [id,date,amount] of [['old','2026-11-01',100],['week','2026-11-02',50],['beijing','2026-11-03T16:01:00Z',25],['future','2026-11-05',999]])s=applyLog(s,{id,kind:'income',amount,accountID:'cmb_debit',occurredAt:date});
 const week=reviewData(s,{period:'week',week:'2026-11-04'},now);assert.equal(week.summary.income,75);assert.equal(week.buckets.length,7);assert.equal(week.payroll,null);assert.equal(week.buckets.find(r=>r.key==='2026-11-04').income,25);
 const month=reviewData(s,{period:'month',month:'2026-11'},now);assert.equal(month.summary.income,175);assert.equal(month.buckets.length,30);assert.equal(reviewData(s,{period:'month',month:'2026-12'},now).summary.income,0);
});
test('completed books, trips, games and goals are assigned to their actual completion period',()=>{
 const s=base();s.books=[{title:'书',status:'archived',archivedFrom:'completed',finishedAt:'2026-11-02'}];s.trips=[{title:'旅程',status:'completed',endDate:'2026-11-01'}];s.visions=[{title:'愿景',status:'completed',completedAt:'2026-11-03'}];s.games=[{title:'游戏',status:'completed',finishedAt:'2026-11-04'}];
 const d=reviewData(s,{period:'week',week:'2026-11-04'},now);assert.equal(d.books.length,1);assert.equal(d.trips.length,0);assert.equal(d.visions.length,1);assert.equal(d.games.length,1);
});
test('legacy annual notes are reused and weekly/monthly/yearly notes save separately without financial changes',()=>{
 let s=applyRecord(base(),{recordType:'annualReview',year:2026,wins:'旧年度内容'});const balance=currentBalance(s,'cmb_debit');
 assert.equal(reviewData(s,{period:'year',year:2026},now).review.wins,'旧年度内容');
 for(const input of [{period:'month',month:'2026-11',wins:'月度'},{period:'week',week:'2026-11-04',wins:'本周'},{period:'year',year:2026,wins:'年度更新'}])s=applyRecord(s,{recordType:'review',...input});
 assert.equal(s.annualReviews.length,3);assert.equal(reviewData(s,{period:'year',year:2026},now).review.wins,'年度更新');assert.equal(reviewData(s,{period:'month',month:'2026-11'},now).review.wins,'月度');assert.equal(reviewData(s,{period:'week',week:'2026-11-02'},now).review.wins,'本周');
 s=applyRecord(s,{recordType:'annualReview',year:2026,wins:'旧客户端年度更新'});assert.equal(reviewData(s,{period:'month',month:'2026-11'},now).review.wins,'月度');assert.equal(s.logs.length,0);assert.equal(currentBalance(s,'cmb_debit'),balance);
});
test('review saves are idempotent within a natural period and immutable on failure',()=>{
 let s=base();for(const week of ['2026-11-02','2026-11-08'])s=applyRecord(s,{recordType:'review',period:'week',week,wins:'同一周'});assert.equal(s.annualReviews.length,1);const before=JSON.stringify(s);assert.throws(()=>applyRecord(s,{recordType:'review',period:'month',month:'2026-13'}));assert.equal(JSON.stringify(s),before);
});
test('review routes support new weekly/monthly/yearly state and old annual links',()=>{
 assert.deepEqual(workspaceRoute('#year-review?year=2025'),{view:'review',context:{period:'year',year:'2025'}});
 for(const context of [{period:'year',year:'2026'},{period:'month',month:'2026-02'},{period:'week',week:'2026-11-02'}])assert.deepEqual(workspaceRoute(workspaceHash('review',context)),{view:'review',context});
 assert.deepEqual(workspaceRoute('#review?period=week&week=2026-02-30'),{view:'review',context:{period:'week'}});assert.equal(workspaceRoute('#review').context.period,'month');
});
test('weekly review explains monthly tax boundaries and period export carries selected range and notes',()=>{
 const s=applyRecord(base(),{recordType:'review',period:'week',week:'2026-11-04',wins:'保存本周'});const html=reviewHTML(s,{period:'week',week:'2026-11-04'},now);assert.match(html,/不把整月金额均摊/);const md=reviewMarkdown(s,{period:'week',week:'2026-11-04'},now);assert.match(md,/2026-11-02 至 2026-11-08/);assert.match(md,/保存本周/);assert.match(md,/现金净变化/);
});
test('unknown security contributions remain distinct from explicit zero, including old missingFields metadata',()=>{
 const s=security(base(),{pensionEmployee:100,injuryEmployee:0});const t=socialContributionTotals(s.socialSecurity);assert.equal(t.personal.value,100);assert.equal(t.personal.complete,false);assert.equal(t.company.value,null);assert.equal(t.contributions.find(r=>r.id==='injury').personal.value,0);
 assert.equal(t.contributions.find(r=>r.id==='maternity').personal.value,null);assert.equal(s.socialSecurity[0].providentFundEmployee,null);
 const legacy=[{pensionEmployee:0,missingFields:['pensionEmployee']}];assert.equal(socialContributionTotals(legacy).personal.value,null);
});
test('security report keeps a missing chosen month empty instead of borrowing an older one',()=>{
 const s=security(base(),{month:'2026-08',pensionEmployee:100});const report=securityReport(s,'2026-11',now);assert.equal(report.month,'2026-11');assert.equal(report.selected.length,0);assert.equal(report.totals.personal.value,null);assert.equal(report.annual.personal.value,100);assert.match(securityHTML(s,'2026-11',now).content,/不借用其他月份/);
});
test('security history and trend group multiple employers by month; yearly totals exclude future and other years',()=>{
 let s=security(base(),{pensionEmployee:100});s=security(s,{id:'s2',employer:'单位乙',pensionEmployee:200,status:'paid'});s=security(s,{id:'s3',month:'2026-10',pensionEmployee:50});s=security(s,{id:'s4',month:'2026-12',pensionEmployee:999});s=security(s,{id:'s5',month:'2025-11',pensionEmployee:888});
 const d=securityReport(s,'2026-11',now);assert.equal(d.selected.length,2);assert.equal(d.yearMonths,2);assert.equal(d.annual.personal.value,350);assert.equal(d.trend.filter(r=>r.month==='2026-11').length,1);assert.equal(d.trend.find(r=>r.month==='2026-11').personal.value,300);assert.equal(d.paidRecords,1);
});
test('security validation rejects impossible month, duplicate record, nonfinite amount and invalid ratio',()=>{
 for(const patch of [{month:'2026-13'},{pensionEmployee:-1},{medicalEmployee:'bad'},{employeeBase:Infinity},{providentFundRate:10},{providentFundRate:-.1}])assert.throws(()=>security(base(),patch));
 const s=security(base());assert.throws(()=>security(s,{id:'another'}),/避免重复/);assert.doesNotThrow(()=>security(s,{pensionEmployee:50}));assert.doesNotThrow(()=>security(s,{id:'other-employer',employer:'单位乙'}));
});
test('recording six insurance/fund fields changes neither ledger nor account balance and keeps a zero rate',()=>{
 const s=base(),balance=currentBalance(s,'cmb_debit'),n=security(s,{pensionEmployee:100,medicalEmployee:20,unemploymentEmployee:1,injuryEmployee:0,maternityEmployee:0,providentFundEmployee:100,pensionEmployer:200,medicalEmployer:40,unemploymentEmployer:2,injuryEmployer:3,maternityEmployer:4,providentFundEmployer:100,providentFundRate:0});
 const t=socialContributionTotals(n.socialSecurity);assert.equal(t.personal.value,221);assert.equal(t.company.value,349);assert.equal(t.fund.value,200);assert.equal(t.all.complete,true);assert.equal(currentBalance(n,'cmb_debit'),balance);assert.deepEqual(n.logs,s.logs);assert.equal(n.socialSecurity[0].providentFundRate,0);assert.match(securityHTML(n,'2026-11',now).content,/0%/);
});
test('monthly and annual review retain actual payslip figures; weekly view never copies whole-month taxes',()=>{
 let s=applyRecord(base(),{recordType:'payrollStatement',month:'2026-11',employer:'单位',grossSalary:15000,netCash:12000,personalSocial:1000,providentFund:1400,incomeTax:600,otherDeductions:0,taxStatus:'withheld'});
 assert.equal(reviewData(s,{period:'month',month:'2026-11'},now).payroll.actualTax,600);assert.equal(reviewData(s,{period:'year',year:2026},now).payroll.netSalary,12000);assert.equal(reviewData(s,{period:'week',week:'2026-11-04'},now).payroll,null);
});
test('security and review renderers escape employer, record title and notes',()=>{
 const s=security(base(),{employer:'<img onerror=alert(1)>',note:'<script>bad</script>'});assert.match(securityHTML(s,'2026-11',now).content,/&lt;img/);assert.ok(!securityHTML(s,'2026-11',now).content.includes('<script>'));
 s.books=[{title:'<script>bad</script>',status:'completed',finishedAt:'2026-11-02'}];assert.ok(!reviewHTML(s,{period:'month',month:'2026-11'},now).includes('<script>'));
});
test('analysis security totals include injury and maternity and count distinct recorded months',async()=>{
 const {taxSummary}=await import('../Web/model.js');let s=security(base(),{injuryEmployer:5,maternityEmployer:7});s=security(s,{id:'second',employer:'单位乙',injuryEmployer:3});const summary=taxSummary(s,2026,now);assert.equal(summary.employerTotal,15);assert.equal(summary.personalTotal,null);assert.equal(summary.monthsRecorded,1);assert.equal(summary.recordCount,2);assert.equal(summary.hasMissing,true);
});
test('three security periods use all employee and employer contributions with one historical cutoff',()=>{
 const contribution={pensionEmployee:100,pensionEmployer:200,medicalEmployee:20,medicalEmployer:40,unemploymentEmployee:1,unemploymentEmployer:2,injuryEmployee:0,injuryEmployer:3,maternityEmployee:0,maternityEmployer:4,providentFundEmployee:100,providentFundEmployer:100};
 let s=security(base(),{...contribution,month:'2025-12'});
 s=security(s,{...contribution,id:'jan',month:'2026-01'});
 s=security(s,{...contribution,id:'oct',month:'2026-10'});
 s=security(s,{...contribution,id:'nov',month:'2026-11'});
 s=security(s,{...contribution,id:'dec',month:'2026-12'});
 const d=securityReport(s,'2026-10',now);
 assert.equal(d.totals.all.value,570);assert.equal(d.annual.all.value,1140);assert.equal(d.lifetime.all.value,1710);
 assert.equal(d.cutoff,'2026-10');assert.equal(d.yearMonths,2);assert.deepEqual(d.lifetimeMonths,['2025-12','2026-01','2026-10']);
 const current=securityReport(s,'2026-11',now);assert.equal(current.annual.all.value,1710);assert.equal(current.lifetime.all.value,2280);
 const future=securityReport(s,'2026-12',now);assert.equal(future.totals.all.value,570);assert.equal(future.cutoff,'2026-11');assert.equal(future.lifetime.all.value,2280);assert.equal(future.annual.all.value,1710);
});
test('security cumulative amounts preserve explicit zero and partial values without treating missing history as zero',()=>{
 const fields={pensionEmployee:0,pensionEmployer:0,medicalEmployee:0,medicalEmployer:0,unemploymentEmployee:0,unemploymentEmployer:0,injuryEmployee:0,injuryEmployer:0,maternityEmployee:0,maternityEmployer:0,providentFundEmployee:0,providentFundEmployer:0};
 const empty=securityReport(base(),'2026-11',now);assert.equal(empty.lifetime.all.value,null);assert.equal(empty.annual.all.value,null);
 const zero=securityReport(security(base(),fields),'2026-11',now);assert.equal(zero.totals.all.value,0);assert.equal(zero.lifetime.all.value,0);assert.equal(zero.lifetime.all.complete,true);
 let s=security(base(),{providentFundEmployee:10.01});s=security(s,{id:'second',month:'2026-10',providentFundEmployer:20.02});
 const partial=securityReport(s,'2026-11',now);assert.equal(partial.lifetime.all.value,30.03);assert.equal(partial.lifetime.all.complete,false);assert.equal(partial.yearMonths,2);
});
test('security lifetime is contribution history and never account opening balance or duplicate payroll credit',()=>{
 let s=security(base(),{month:'2025-10',providentFundEmployee:100,providentFundEmployer:100});
 s.logs=[{id:'actual-credit',kind:'income',amount:200,accountID:'provident',occurredAt:'2025-10-31'}];
 s.accounts.push({id:'provident',name:'公积金',kind:'restrictedAsset',openingBalance:90000});
 const before=structuredClone(s);assert.equal(securityReport(s,'2026-11',now).lifetime.all.value,200);assert.deepEqual(s,before);
});
test('security settings use independent insurance/fund bases and independent employee/employer rates',async()=>{
 const {securityPlanDraft}=await import('../Web/security-plan.js');
 const plan={recordType:'socialSecurityPlan',id:'plan',effectiveMonth:'2026-11',employeeBase:10000,employerBase:12000,providentFundEmployeeBase:15000,providentFundEmployerBase:14000,rates:{pensionEmployee:.08,pensionEmployer:.16,medicalEmployee:.02,medicalEmployer:.06,unemploymentEmployee:.005,unemploymentEmployer:.005,injuryEmployee:0,injuryEmployer:.003,maternityEmployee:0,maternityEmployer:0,providentFundEmployee:.1,providentFundEmployer:.12}};
 const s=applyRecord(base(),plan),draft=securityPlanDraft(s,'2026-11');
 assert.equal(draft.pensionEmployee,800);assert.equal(draft.pensionEmployer,1920);assert.equal(draft.medicalEmployer,720);assert.equal(draft.providentFundEmployee,1500);assert.equal(draft.providentFundEmployer,1680);assert.equal(draft.providentFundRate,null);
 assert.equal(socialContributionTotals([draft]).all.value,6966);assert.equal(draft.calculation.rates.providentFundEmployer,.12);assert.equal(s.logs.length,0);assert.equal(s.socialSecurity.length,0);
 const report=securityReport(s,'2026-11',now);assert.equal(report.estimated,true);assert.equal(report.displayTotals.all.value,6966);assert.equal(report.annual.all.value,null);assert.equal(report.lifetime.all.value,null);
});
test('settings follow effective months without leaking future changes or rewriting recorded snapshots',async()=>{
 const {securityPlanDraft,securityPlanForMonth}=await import('../Web/security-plan.js');
 let s=applyRecord(base(),{recordType:'socialSecurityPlan',id:'first',effectiveMonth:'2026-10',employeeBase:10000,rates:{pensionEmployee:.08}});
 assert.equal(securityPlanForMonth(s,'2026-09'),null);assert.equal(securityPlanDraft(s,'2026-10').pensionEmployee,800);
 s=applyRecord(s,{...securityPlanDraft(s,'2026-11'),id:'record'});
 s=applyRecord(s,{recordType:'socialSecurityPlan',id:'second',effectiveMonth:'2026-11',employeeBase:20000,rates:{pensionEmployee:.09}});
 assert.equal(securityPlanDraft(s,'2026-10').pensionEmployee,800);assert.equal(securityPlanDraft(s,'2026-12').pensionEmployee,1800);assert.equal(s.socialSecurity[0].pensionEmployee,800);assert.equal(s.socialSecurity[0].calculation.rates.pensionEmployee,.08);
 const d=securityReport(s,'2026-11',now);assert.equal(d.estimated,false);assert.equal(d.displayTotals.all.value,800);assert.equal(d.annual.all.value,800);
 s=applyRecord(s,{recordType:'socialSecurity',...s.socialSecurity[0],calculation:undefined,note:'核对后备注'});assert.equal(s.socialSecurity[0].calculation.employeeBase,10000);assert.equal(s.socialSecurity[0].calculation.sourcePlanID,'first');
});
test('settings leave unknown values unknown, allow explicit zero and round each calculated contribution',async()=>{
 const {securityPlanDraft}=await import('../Web/security-plan.js');
 let s=applyRecord(base(),{recordType:'socialSecurityPlan',id:'partial',effectiveMonth:'2026-11',employeeBase:1000.01,rates:{pensionEmployee:.03333,medicalEmployee:.03333,injuryEmployee:0}});
 const draft=securityPlanDraft(s,'2026-11');assert.equal(draft.pensionEmployee,33.33);assert.equal(draft.medicalEmployee,33.33);assert.equal(draft.injuryEmployee,0);assert.equal(draft.pensionEmployer,null);assert.equal(draft.providentFundEmployee,null);assert.equal(socialContributionTotals([draft]).all.value,66.66);assert.equal(socialContributionTotals([draft]).all.complete,false);
 s=applyRecord(base(),{recordType:'socialSecurityPlan',id:'zero',effectiveMonth:'2026-11',rates:{injuryEmployee:0}});assert.equal(securityPlanDraft(s,'2026-11').injuryEmployee,0);
});
test('settings validation rejects malformed data and duplicate effective months without mutations',()=>{
 const plan={recordType:'socialSecurityPlan',id:'first',effectiveMonth:'2026-11',employeeBase:10000,rates:{pensionEmployee:.08}};
 for(const patch of [{effectiveMonth:'2026-13'},{employeeBase:-1},{providentFundEmployerBase:Infinity},{employeeBase:true},{rates:{medicalEmployee:8}},{rates:{medicalEmployer:-.1}},{rates:{pensionEmployee:'abc'}},{rates:[]},{employeeBase:'',rates:{}}])assert.throws(()=>applyRecord(base(),{...plan,...patch}));
 const s=applyRecord(base(),plan),before=structuredClone(s);assert.throws(()=>applyRecord(s,{...plan,id:'another'}),/已有缴费设置/);assert.deepEqual(s,before);
 assert.doesNotThrow(()=>applyRecord(s,{...plan,rates:{pensionEmployee:.09}}));
});
test('older ledgers gain empty settings without invented rates and keep per-user plans independent',async()=>{
 const {upgradeState}=await import('../Web/model.js');const {blankLedger}=await import('../Web/session.js');
 const legacy=base();delete legacy.socialSecurityPlans;const upgraded=upgradeState(legacy);assert.deepEqual(upgraded.socialSecurityPlans,[]);assert.deepEqual(upgradeState(upgraded),upgraded);
 const a=applyRecord(blankLedger(),{recordType:'socialSecurityPlan',effectiveMonth:'2026-11',employeeBase:1000});const b=blankLedger();assert.equal(a.socialSecurityPlans.length,1);assert.equal(b.socialSecurityPlans.length,0);
});

test('回顾复用归档前状态，不把无日期、未来或仅计划的项目列为已完成',()=>{
 const s={...base(),
  movies:[{id:'now',title:'<画面>',status:'archived',archivedFrom:'watched',watchedAt:'2026-11-02'},
    {id:'not-yet',status:'watched',watchedAt:'2026-11-06'},{id:'no-date',status:'watched'},{id:'not-done',status:'planned',watchedAt:'2026-11-02'}],
  games:[{id:'arc',status:'archived',archivedFrom:'completed',finishedAt:'2026-11-01'}],
  hobbyPassUses:[{count:2,day:'2026-11-01'}],healthRecords:[{costSelf:12.75,date:'2026-11-04',title:'私人项目',notes:'不导出隐私'}],
  vehicleCosts:[{date:'2026-10-19',amount:40}],petCosts:[{date:'2026-11-06',amount:10}],donations:[{date:'2026-11-02',amount:19.5}]};
 const p={period:'month',month:'2026-11'},d=reviewData(s,p,now);
 assert.deepEqual(d.movies.map(m=>m.id),['now']);assert.equal(d.games[0].id,'arc');
 assert.deepEqual(d.milestones.map(m=>m.target),['hobbies','health','donations']);
 assert.equal(d.summary.expense,0);assert.equal(d.milestones[0].value,'2 次');
 assert.match(reviewHTML(s,p,now),/&lt;画面&gt;/);
 const exported=reviewMarkdown(s,p,now);assert.match(exported,/12\.75/);assert.doesNotMatch(exported,/私人项目|不导出隐私/);
});
test('回顾的退款和跨月明细可查账，尚未开始的回顾不展示虚假的零金额',()=>{
 let state=applyLog(base(),{id:'paid',accountID:'cmb_debit',kind:'expense',amount:40,title:'测试',occurredAt:'2026-10-31T15:59:59Z'});
 state=applyLog(state,{id:'returned',refundOfID:'paid',kind:'purchaseRefund',amount:12,title:'退款',occurredAt:'2026-10-31T16:00:00Z'});
 const month={period:'month',month:'2026-11'},html=reviewHTML(state,month,now);
 assert.equal(reviewData(state,month,now).buckets[0].expense,-12);
 assert.match(html,/class="is-credit"/);
 assert.match(html.replaceAll("&amp;","&"),/#logs\?flow=expense&from=2026-11-01&to=2026-11-04/);
 assert.match(html.replaceAll("&amp;","&"),/#logs\?flow=expense&from=2026-11-01&to=2026-11-01/);
 const future=reviewHTML(state,{period:'year',year:2027},now);
 assert.doesNotMatch(future,/period-kpi|未录入|工资实发/);
 assert.match(future,/先写计划/);
});


import {securityCSV} from '../Web/security.js';
import {pensionSnapshot,pensionCardHTML} from '../Web/life.js';
test('缴费导出限于所选年份的统计期间，保留已填零值和未录缺口',()=>{
 const s=security(security(base(),{month:'2026-11',employer:'十一月单位',pensionEmployee:0}),{id:'oct',month:'2026-10',employer:'=样例',pensionEmployee:20});
 const csv=securityCSV(securityReport(s,'2026-10',now));
 assert.doesNotMatch(csv,/十一月/);assert.match(csv,/'=样例/);assert.match(csv,/"20",""/);
 assert.match(securityCSV(securityReport(s,'2026-11',now)),/"0",""/);
});
test('个人养老金以最近有效市值对照同时段缴存，单条记录可以直接更新',()=>{
 const rows=[{id:'one',year:2024,contribution:5000,accountValue:5120},{id:'two',year:2025,contribution:4000,accountValue:9540.25},
  {id:'three',year:2026,contribution:1000,accountValue:0},{id:'future',year:2027,contribution:2000,accountValue:12000}];
 const t=pensionSnapshot({pensions:rows},2026);
 assert.equal(t.total,10000);assert.equal(t.latest.id,'two');assert.equal(t.basis,9000);assert.equal(t.difference,540.25);
 const html=pensionCardHTML({pensions:[rows[0]]},2024);
 assert.match(html,/data-life-edit="pensionRecord" data-life-id="one"/);assert.doesNotMatch(html,/data-life-add/);
});

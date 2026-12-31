import test from 'node:test';
import assert from 'node:assert/strict';
import {seededState,upgradeState,applyRecord,applyLog,currentBalance,ValidationError} from '../Web/model.js';
import {documentsHTML,yearReviewData,tripSpending,booksHTML,visionsHTML,yearReviewHTML,yearReviewMarkdown,lifeFormHTML,healthHTML} from '../Web/life.js';
import {medicationStockDays,medicationSnapshot} from '../Web/life-model.js';
import {attentionEvents} from '../Web/attention-model.js';
import {calendarMonth} from '../Web/calendar.js';
import {vehiclesHTML} from '../Web/vehicles.js';
import {vehiclePlate} from '../Web/vehicle-plates.js';
const now=new Date('2026-11-04T12:00:00+08:00');
const base=()=>({...seededState(),logs:[],books:[],trips:[],visions:[],annualReviews:[],payrollStatements:[],socialSecurity:[]});
test('old state gains empty life collections without changing finance or inventing records',()=>{
 const s=base();for(const k of ['books','trips','visions','annualReviews'])delete s[k];const n=upgradeState(s);for(const k of ['books','trips','visions','annualReviews'])assert.deepEqual(n[k],[]);assert.deepEqual(n.logs,s.logs);assert.deepEqual(n.accounts,s.accounts);assert.deepEqual(upgradeState(n),n);
});
test('book updates persist progress and completion without any financial entry',()=>{
 let s=base(),before=currentBalance(s,'cmb_debit');s=applyRecord(s,{recordType:'book',id:'b',title:'读书',status:'reading',totalPages:300,currentPage:120});
 assert.equal(s.books[0].currentPage,120);s=applyRecord(s,{recordType:'book',id:'b',title:'读书',status:'completed',totalPages:300,currentPage:120,finishedAt:'2026-11-03'});
 assert.equal(s.books.length,1);assert.equal(s.books[0].currentPage,300);assert.equal(s.logs.length,0);assert.equal(currentBalance(s,'cmb_debit'),before);
});
test('invalid reading progress, dates and completion date are rejected',()=>{
 for(const patch of [{totalPages:10,currentPage:20},{status:'completed'},{finishedAt:'2026-02-30'},{startedAt:'2026-11-04',finishedAt:'2026-11-03'},{rating:6}])assert.throws(()=>applyRecord(base(),{recordType:'book',title:'书',status:'reading',...patch}),ValidationError);
});
test('trip validates itinerary dates and budget, preserves original state',()=>{
 const s=base();const n=applyRecord(s,{recordType:'trip',id:'t',title:'杭州周末',destination:'杭州',status:'planned',budget:2000,startDate:'2026-11-10',endDate:'2026-11-12',itinerary:'第一天：西湖\n第二天：博物馆'});
 assert.equal(s.trips.length,0);assert.match(n.trips[0].itinerary,/\n/);assert.throws(()=>applyRecord(n,{recordType:'trip',title:'x',status:'completed'}),/出发日期/);assert.throws(()=>applyRecord(n,{recordType:'trip',title:'x',status:'planned',budget:-1}),/预算/);
 const completed=applyRecord(n,{recordType:'trip',id:'t',title:'杭州周末',status:'completed',startDate:'2026-11-10'});
 assert.equal(completed.trips[0].status,'completed');assert.equal(completed.trips[0].endDate,'');
});
test('trip-linked expense uses existing ledger and rejects unknown trip or non-expense kinds',()=>{
 let s=applyRecord(base(),{recordType:'trip',id:'t',title:'旅行',status:'planned'});s=applyLog(s,{kind:'expense',id:'l',amount:100,accountID:'cmb_debit',tripID:'t',occurredAt:'2026-11-03'});
 assert.equal(tripSpending(s,'t').expense,100);assert.equal(s.logs.length,1);assert.throws(()=>applyLog(s,{kind:'income',amount:1,accountID:'cmb_debit',tripID:'t'}),/旅行/);assert.throws(()=>applyLog(s,{kind:'expense',amount:1,accountID:'cmb_debit',tripID:'unknown'}),/旅行/);
});
test('link and unlink existing travel expense never duplicate entries or change balance',()=>{
 let s=applyRecord(base(),{recordType:'trip',id:'t',title:'旅行',status:'planned'});s=applyLog(s,{kind:'expense',id:'l',amount:100,accountID:'cmb_debit',occurredAt:'2026-11-03'});const before=currentBalance(s,'cmb_debit');
 s=applyRecord(s,{recordType:'tripLogLink',tripID:'t',logID:'l'});assert.equal(tripSpending(s,'t').expense,100);s=applyRecord(s,{recordType:'tripLogLink',tripID:'',logID:'l'});assert.equal(tripSpending(s,'t').expense,0);assert.equal(s.logs.length,1);assert.equal(currentBalance(s,'cmb_debit'),before);
});
test('travel net spending follows refunds when the original switches trips',()=>{
 let s=base();
 for(const id of ['t1','t2'])s=applyRecord(s,{recordType:'trip',id,title:id,status:'planned'});
 s=applyLog(s,{kind:'expense',id:'fare',title:'车票',amount:100,accountID:'cmb_debit',occurredAt:'2026-11-03',tripID:'t1'});
 s=applyLog(s,{kind:'purchaseRefund',id:'refund',refundOfID:'fare',amount:40,occurredAt:'2026-11-04'});
 assert.equal(tripSpending(s,'t1').expense,60);
 s=applyRecord(s,{recordType:'tripLogLink',tripID:'',logID:'fare'});
 s=applyRecord(s,{recordType:'tripLogLink',tripID:'t2',logID:'fare'});
 assert.equal(tripSpending(s,'t1').logCount,0);
 assert.equal(tripSpending(s,'t2').logCount,2);
 assert.equal(tripSpending(s,'t2').refunded,40);
});
test('archive and restore are explicit and safe to replay after network retries',()=>{
 let s=applyRecord(base(),{recordType:'book',id:'b',title:'书',status:'completed',finishedAt:'2026-11-01'});
 for(let i=0;i<2;i++)s=applyRecord(s,{recordType:'lifeArchive',collection:'books',id:'b',archived:true});assert.equal(s.books[0].status,'archived');assert.equal(s.books[0].archivedFrom,'completed');assert.equal(yearReviewData(s,2026,now).books.length,1);
 for(let i=0;i<2;i++)s=applyRecord(s,{recordType:'lifeArchive',collection:'books',id:'b',archived:false});assert.equal(s.books[0].status,'completed');
});
test('vision saves target without affecting cash, requires date for achieved goals',()=>{
 const s=base(),n=applyRecord(s,{recordType:'vision',title:'学习摄影',kind:'experience',status:'active',targetAmount:3000,targetDate:'2027-02-01'});assert.equal(n.visions.length,1);assert.equal(n.logs.length,0);assert.throws(()=>applyRecord(n,{recordType:'vision',title:'完成',status:'completed'}),/实现日期/);
});
test('annual retrospective excludes future flows and attributes completed life records by their real dates',()=>{
 let s=base();for(const [id,day,amount] of [['past','2026-11-03',100],['future','2026-12-01',999],['boundary','2025-12-31T16:01:00Z',50]])s=applyLog(s,{id,kind:'income',amount,accountID:'cmb_debit',occurredAt:day});
 s=applyRecord(s,{recordType:'book',title:'书',status:'completed',finishedAt:'2026-11-01'});s=applyRecord(s,{recordType:'trip',title:'旅行',status:'completed',startDate:'2026-01-01',endDate:'2026-01-02'});s=applyRecord(s,{recordType:'vision',title:'目标',kind:'goal',status:'completed',completedAt:'2025-12-31'});
 const r=yearReviewData(s,2026,now);assert.equal(r.summary.income,150);assert.equal(r.books.length,1);assert.equal(r.trips.length,1);assert.equal(r.visions.length,0);assert.equal(r.payroll.netSalary,null);
});
test('yearly notes update one record per year, including replayed saves',()=>{
 let s=base();for(const wins of ['第一次','第二次'])s=applyRecord(s,{recordType:'annualReview',year:2026,wins,lessons:'记住',nextYear:'继续'});assert.equal(s.annualReviews.length,1);assert.equal(s.annualReviews[0].wins,'第二次');assert.equal(s.logs.length,0);
});
test('views escape titles and notes and reuse shopping and subscription records',()=>{
 let s=applyRecord(base(),{recordType:'book',title:'<img onerror=alert(1)>',status:'reading',notes:'<script>danger</script>'});assert.ok(!booksHTML(s).includes('<script>'));assert.match(booksHTML(s),/&lt;img/);const n=JSON.stringify(s);visionsHTML(s);assert.equal(JSON.stringify(s),n);
});
test('bookshelf loads reading and selected covers eagerly while deferring collapsed spines',()=>{
 let s=applyRecord(base(),{recordType:'book',id:'b-read',title:'三体',status:'reading',totalPages:302,currentPage:80});
 s=applyRecord(s,{recordType:'book',id:'b-done',title:'人类简史',status:'completed',finishedAt:'2026-11-01'});
 const html=booksHTML(s,'all','',{posterSource:'douban'});
 assert.match(html,/class="bk-stand"[\s\S]*src="\/api\/poster\?type=book&amp;title=%E4%B8%89%E4%BD%93" fetchpriority="high"/);
 assert.match(html,/data-book="b-done"[\s\S]*data-cover-src="\/api\/poster\?type=book&amp;title=%E4%BA%BA%E7%B1%BB%E7%AE%80%E5%8F%B2"/);
 const selected=booksHTML(s,'all','',{posterSource:'douban',selected:'b-done'});
 assert.match(selected,/data-book-detail="b-done"[\s\S]*src="\/api\/poster\?type=book&amp;title=%E4%BA%BA%E7%B1%BB%E7%AE%80%E5%8F%B2" fetchpriority="high"/);
});
test('trip dates appear in calendar without becoming income, exclude cancelled journeys',()=>{
 const s=base();s.trips=[{id:'t',title:'旅行',status:'planned',startDate:'2026-11-10',endDate:'2026-11-11'},{id:'c',title:'取消',status:'cancelled',startDate:'2026-11-10'}];const r=calendarMonth(s,'2026-11',now);assert.equal(r.days.get('2026-11-10').filter(e=>e.target==='travel').length,1);assert.equal(r.summary.income,0);
});

test('retrospective marks salary estimates and exports payroll and monthly amounts',()=>{
 let s=base();s=applyLog(s,{kind:'income',incomeCategory:'工资',amount:1000,accountID:'cmb_debit',occurredAt:'2026-11-01',payrollInputs:{grossSalary:15000}});
 // Historical salary calculations carry an estimate snapshot until a real payslip is entered.
 s.logs[0].payrollSnapshot={grossSalary:15000,netCash:12000,personalSocial:1000,providentFund:1400,incomeTax:600,otherDeductions:0,taxStatus:'estimated'};
 assert.equal(yearReviewData(s,2026,now).payroll.estimatedNetMonths,1);
 assert.match(yearReviewHTML(s,2026,now),/工资实发（含测算）/);
 const md=yearReviewMarkdown(s,2026);assert.match(md,/工资实发（含测算）/);assert.match(md,/逐月收支/);assert.match(md,/个人五险一金：未录入/);
});

// ── 人生保障四板块：模型校验与日历提醒 ──────────────────────
test('policy records validate coverage window and renewal duty without touching balances',()=>{
 let s=base(),before=JSON.stringify(s.accounts);
 s=applyRecord(s,{recordType:'policy',id:'p1',title:'重疾险',insType:'critical',status:'active',cycle:'yearly',premium:4800,coverage:500000,nextDueDate:'2026-11-20'});
 assert.equal(s.insurancePolicies.length,1);assert.equal(s.insurancePolicies[0].coverage,500000);
 assert.equal(JSON.stringify(s.accounts),before);
 assert.throws(()=>applyRecord(s,{recordType:'policy',id:'p2',title:'无缴费日',insType:'medical',status:'active',cycle:'monthly',premium:300}),/下次缴费日/);
 assert.throws(()=>applyRecord(s,{recordType:'policy',id:'p3',title:'无金额',insType:'other',status:'active',cycle:'single'}),/至少填写一项/);
 assert.throws(()=>applyRecord(s,{recordType:'policy',id:'p4',title:'日期颠倒',insType:'life',status:'active',cycle:'single',premium:100,effectiveAt:'2026-01-01',expiresAt:'2025-12-31'}),/早于生效日期/);
});
test('holdings track quantity and reject zero quantity or unknown account',()=>{
 let s=base();
 s=applyRecord(s,{recordType:'holding',id:'h1',title:'沪深300指数基金',holdType:'fund',quantity:1200,costPrice:1.2,currentPrice:1.35});
 assert.equal(s.investments[0].quantity,1200);
 assert.throws(()=>applyRecord(s,{recordType:'holding',id:'h2',title:'空持仓',holdType:'stock',quantity:0}),/大于 0/);
 assert.throws(()=>applyRecord(s,{recordType:'holding',id:'h3',title:'坏账户',holdType:'stock',quantity:1,accountID:'nope'}),/有效账户/);
});
test('documents require expiry date after issue date for reminders',()=>{
 let s=base();
 s=applyRecord(s,{recordType:'document',id:'d1',title:'护照',docType:'passport',number:'E12345678',expiresAt:'2027-05-01',remindBefore:60});
 assert.equal(s.documents[0].remindBefore,60);
 assert.throws(()=>applyRecord(s,{recordType:'document',id:'d2',title:'无到期',docType:'idcard'}),/到期日必填/);
 assert.throws(()=>applyRecord(s,{recordType:'document',id:'d3',title:'倒挂',docType:'license',issuedAt:'2026-01-01',expiresAt:'2025-01-01'}),/早于签发日期/);
});
test('health records need a date and at least one amount, kept out of ledger flows',()=>{
 let s=base();
 s=applyRecord(s,{recordType:'healthRecord',id:'m1',title:'洗牙',healthType:'dental',date:'2026-11-02',costSelf:380});
 assert.equal(s.healthRecords.length,1);assert.equal(s.logs.length,0);
 assert.throws(()=>applyRecord(s,{recordType:'healthRecord',id:'m2',title:'无日期',healthType:'visit',costSelf:100}),/填写日期/);
 assert.throws(()=>applyRecord(s,{recordType:'healthRecord',id:'m3',title:'零金额',healthType:'medicine',date:'2026-11-01'}),/至少填写一项/);
});
test('calendar shows policy renewal and document expiry as read-only plans',()=>{
 let s=base();
 s.insurancePolicies=[{id:'p1',title:'重疾险',status:'active',cycle:'yearly',premium:4800,nextDueDate:'2026-11-20'}];
 s.insurancePolicies.push({id:'p2',title:'旧医疗险',status:'lapsed',cycle:'yearly',premium:900,nextDueDate:'2026-11-08'});
 s.documents=[{id:'d1',title:'护照',expiresAt:'2026-11-25',remindBefore:30}];
 const month=calendarMonth(s,'2026-11',now);
 const planTitles=month.plans.map(e=>e.title);
 assert.ok(planTitles.includes('重疾险'));assert.ok(!planTitles.includes('旧医疗险'));
 assert.ok(planTitles.includes('护照'));
 const policy=month.plans.find(e=>e.title==='重疾险');assert.equal(policy.amount,4800);assert.equal(policy.direction,'out');
 const doc=month.plans.find(e=>e.title==='护照');assert.equal(doc.amount,null);
});

// ── 第二批板块：贷款 / 车辆 / 宠物 / 公益 / 养老金 ───────────
test('loans bind liability accounts only and never double count balances',()=>{
 let s=base();
 const liability={id:'mortgage',name:'房贷',kind:'liability',openingBalance:580000};
 s.accounts.push(liability);
 s=applyRecord(s,{recordType:'loan',id:'l1',title:'住房贷款',loanType:'mortgage',accountID:'mortgage',principal:680000,rate:3.85,termMonths:360,monthlyPayment:3200,startDate:'2023-06-01'});
 assert.equal(s.loans.length,1);
 assert.throws(()=>applyRecord(s,{recordType:'loan',id:'l2',title:'错账户',loanType:'consumer',accountID:'cmb_debit',principal:10000,termMonths:12}),/负债类账户/);
 assert.throws(()=>applyRecord(s,{recordType:'loan',id:'l3',title:'重复挂账',loanType:'mortgage',accountID:'mortgage',principal:10000,termMonths:12}),/已关联其他贷款/);
 assert.throws(()=>applyRecord(s,{recordType:'loan',id:'l4',title:'零本金',loanType:'other',accountID:'mortgage',principal:0,termMonths:12}),/大于 0/);
});
test('vehicle and pet cost records require an existing profile and a positive amount',()=>{
 let s=base();
 s=applyRecord(s,{recordType:'vehicle',id:'v1',title:'Model Y',energy:'electric',plate:'沪A·D88888',purchasePrice:263900,mileageKm:21000});
 s=applyRecord(s,{recordType:'vehicleCost',id:'c1',title:'家充桩电费',vehicleID:'v1',date:'2026-11-01',costType:'fuel',amount:180});
 assert.equal(s.vehicleCosts[0].amount,180);
 assert.throws(()=>applyRecord(s,{recordType:'vehicleCost',id:'c2',title:'无车',vehicleID:'ghost',date:'2026-11-01',costType:'fuel',amount:10}),/请选择车辆/);
 s=applyRecord(s,{recordType:'pet',id:'p1',title:'糯米',species:'猫',breed:'英短'});
 s=applyRecord(s,{recordType:'petCost',id:'pc1',title:'猫粮',petID:'p1',date:'2026-11-02',costType:'food',amount:260});
 assert.throws(()=>applyRecord(s,{recordType:'petCost',id:'pc2',title:'零元',petID:'p1',date:'2026-11-02',costType:'food',amount:0}),/大于 0/);
});
test('vehicle banners resolve saved plate styles, including legacy profiles without a preference',()=>{
 const electricBike={id:'b',title:'通勤电动自行车',energy:'electric',plate:'ｂ１０２０３４'};
 const blueCar={id:'c',title:'家用轿车',energy:'fuel',plate:'沪a · 10203'};
 const greenCar={id:'g',title:'家用纯电汽车',energy:'electric',plate:'沪ＡＰ１０２０３'};
 assert.match(vehiclesHTML({vehicles:[electricBike]},'b'),/data-plate-style="shanghai-ebike".*上海电动自行车/u);
 assert.equal(vehiclePlate(electricBike).number,'B102034');
 assert.deepEqual(vehiclePlate(blueCar).parts,['沪A','10203']);
 assert.match(vehiclesHTML({vehicles:[blueCar]},'c'),/data-plate-style="car-blue"/u);
 assert.match(vehiclesHTML({vehicles:[greenCar]},'g'),/data-plate-style="car-green"/u);
 assert.equal(vehiclePlate({...electricBike,title:'名称待补'}).style,'plain');
 assert.equal(vehiclePlate({...blueCar,plateStyle:'plain'}).style,'plain');
 assert.equal(vehiclePlate({...electricBike,plate:''}),null);
 assert.doesNotMatch(vehiclesHTML({vehicles:[{...electricBike,plate:''}]},'b'),/data-plate-style=/u);
 assert.match(vehiclesHTML({vehicles:[{...electricBike,plate:'<old> & "1"'}]},'b'),/&lt;old&gt; &amp; &quot;1&quot;/u);
});
test('vehicle records preserve a manual plate style on edits from older clients',()=>{
 const record={recordType:'vehicle',id:'b',title:'通勤电动自行车',energy:'electric',plate:'B102034'};
 const initial=applyRecord(base(),{...record,plateStyle:'plain'});
 const edited=applyRecord(initial,{...record,title:'新名称'});
 assert.equal(edited.vehicles[0].plateStyle,'plain');
 assert.equal(edited.vehicles[0].plate,record.plate);
 assert.match(lifeFormHTML('vehicle',edited.vehicles[0]),/value="plain" selected/u);
 assert.match(lifeFormHTML('vehicle',record),/value="auto" selected/u);
 assert.throws(()=>applyRecord(edited,{...record,plateStyle:'constructor'}),/请选择有效的号牌样式/u);
});
test('donations require date amount and a valid cause; receipt flag persists',()=>{
 let s=base();
 s=applyRecord(s,{recordType:'donation',id:'d1',title:'乡村儿童午餐',cause:'education',date:'2026-10-20',organization:'中国扶贫基金会',amount:600,receipt:'true'});
 assert.equal(s.donations[0].receipt,true);
 assert.throws(()=>applyRecord(s,{recordType:'donation',id:'d2',title:'无日期',cause:'disaster',amount:100}),/填写日期/);
 assert.throws(()=>applyRecord(s,{recordType:'donation',id:'d3',title:'坏领域',cause:'nonsense',date:'2026-10-20',amount:100}),/公益领域/);
});
test('pension records deduplicate per year and keep optional value',()=>{
 let s=base();
 s=applyRecord(s,{recordType:'pensionRecord',id:'pp1',year:2026,contribution:12000,accountValue:12500});
 assert.equal(s.pensions[0].contribution,12000);
 assert.throws(()=>applyRecord(s,{recordType:'pensionRecord',id:'pp2',year:2026,contribution:5000}),/该年份已有/);
 assert.throws(()=>applyRecord(s,{recordType:'pensionRecord',id:'pp3',year:2027}),/至少填写一项/);
 s=applyRecord(s,{recordType:'pensionRecord',id:'pp1',year:2026,contribution:12000,accountValue:13100});
 assert.equal(s.pensions.length,1);assert.equal(s.pensions[0].accountValue,13100);
});
test('donation receipt accepts native checkbox serialization',()=>{
 const s=base();
 const next=applyRecord(s,{recordType:'donation',id:'d9',title:'票据勾选',cause:'animal',date:'2026-11-01',amount:88,receipt:'on'});
 assert.equal(next.donations[0].receipt,true);
});

// ── 深度分析：提前还款模拟与保障矩阵 ────────────────────────
test('prepayment simulation matches amortization math and flags impossible plans',async()=>{
 const {prepaymentSimulation}=await import('../Web/life-model.js');
 // 100 万、3.6% 年利率（月 0.3%）、月供 5000：可正常测算
 const base=prepaymentSimulation({remaining:1000000,annualRate:3.6,monthlyPayment:5000},0);
 assert.equal(base.baseMonths,base.fastMonths);
 assert.equal(base.savedInterest,0);
 // 多还 2000：期数与利息都应下降
 const fast=prepaymentSimulation({remaining:1000000,annualRate:3.6,monthlyPayment:5000},2000);
 assert.ok(fast.fastMonths<base.baseMonths);
 assert.ok(fast.fastInterest<base.baseInterest);
 assert.ok(fast.savedMonths>0&&fast.savedInterest>0);
 // 月供低于首月利息（100 万 × 0.3% = 3000）→ 永远还不清
 const impossible=prepaymentSimulation({remaining:1000000,annualRate:3.6,monthlyPayment:2500},0);
 assert.equal(impossible,null);
 // 零利率：直接按余额除月供
 const zero=prepaymentSimulation({remaining:12000,annualRate:0,monthlyPayment:1000},500);
 assert.equal(zero.fastMonths,8);
 // 已还清 / 无月供：不模拟
 assert.equal(prepaymentSimulation({remaining:0,annualRate:3,monthlyPayment:3000},100),null);
 assert.equal(prepaymentSimulation({remaining:1000,annualRate:3,monthlyPayment:0},100),null);
});
test('insurance coverage matrix groups by insured and reports core gaps',async()=>{
 const {insuranceCoverageMatrix}=await import('../Web/life-model.js');
 const s=base();
 s.insurancePolicies=[
  {id:'a',title:'定期寿险',insType:'life',status:'active',coverage:1000000,premium:1200,cycle:'yearly',insured:'本人'},
  {id:'b',title:'百万医疗',insType:'medical',status:'active',coverage:2000000,premium:300,cycle:'yearly',insured:'本人'},
  {id:'c',title:'车险',insType:'vehicle',status:'active',coverage:0,premium:3500,cycle:'yearly',insured:'本人'},
  {id:'d',title:'少儿重疾',insType:'critical',status:'active',coverage:500000,premium:800,cycle:'monthly',insured:'小孩'},
  {id:'e',title:'停缴老保单',insType:'life',status:'lapsed',coverage:100000,premium:100,cycle:'yearly',insured:'小孩'},
 ];
 const matrix=insuranceCoverageMatrix(s);
 assert.equal(matrix.length,2);
 const me=matrix.find(r=>r.name==='本人');
 assert.equal(me.policies,3);            // 停缴不计
 assert.equal(me.totalCoverage,3000000); // 车险 0 不影响合计
 assert.equal(me.annualPremium,1200+300+3500);
 assert.deepEqual(me.gaps,['重疾','意外']);
 const kid=matrix.find(r=>r.name==='小孩');
 assert.equal(kid.policies,1);
 assert.equal(kid.annualPremium,800*12);  // 月缴年化
 assert.deepEqual(kid.gaps,['寿险','医疗','意外']);
});

// ── 药物管理 ─────────────────────────────────────────────────
test('medication saves stock and expiry without touching the ledger',()=>{
 const s=base(),before=currentBalance(s,'cmb_debit');
 const n=applyRecord(s,{recordType:'medication',id:'m1',title:'二甲双胍',medType:'prescription',dosageForm:'tablet',status:'active',spec:'0.5g × 48 片',dosage:'1 片',frequency:'daily2',stock:40,stockUnit:'tablet',dailyUse:2,expiresAt:'2027-06-30',prescribedAt:'2026-11-01',prescriber:'市一医院 内分泌科',forWhom:'本人',notes:'随餐服用'});
 assert.equal(n.medications.length,1);
 assert.equal(n.medications[0].stock,40);
 assert.equal(n.medications[0].dailyUse,2);
 assert.equal(n.medications[0].expiresAt,'2027-06-30');
 assert.equal(s.medications??null,null);                     // 原 state 完全没被碰过
 assert.equal(n.logs.length,0);                              // 不产生流水
 assert.equal(currentBalance(n,'cmb_debit'),before);
});
test('medication rejects missing title, missing expiry, bad enums and inverted dates',()=>{
 const ok={recordType:'medication',title:'药',status:'active',expiresAt:'2027-01-01'};
 for(const patch of [{title:''},{expiresAt:''},{medType:'unknown'},{dosageForm:'unknown'},{frequency:'unknown'},{stockUnit:'unknown'},{status:'archived'},{prescribedAt:'2027-02-01'},{stock:0,dailyUse:2}])
  assert.throws(()=>applyRecord(base(),{...ok,...patch}),ValidationError,JSON.stringify(patch));
});
test('medication stock days follow daily use and stay unknown for as-needed drugs',()=>{
 assert.equal(medicationStockDays({stock:40,dailyUse:2}),20);
 assert.equal(medicationStockDays({stock:0.5,dailyUse:0.5}),1);
 assert.equal(medicationStockDays({stock:10,dailyUse:0}),null);   // 按需服用没有日均
 assert.equal(medicationStockDays({}),null);
});
test('medication snapshot separates low stock, expiring soon and expired',()=>{
 const state={medications:[
  {id:'a',title:'低库存',status:'active',stock:6,dailyUse:2,expiresAt:'2027-06-30'},   // 3 天
  {id:'b',title:'临期',status:'active',stock:60,dailyUse:1,expiresAt:'2026-11-20'},    // 6 天后
  {id:'c',title:'过期',status:'active',stock:10,dailyUse:1,expiresAt:'2026-10-01'},
  {id:'d',title:'停用',status:'finished',stock:0,dailyUse:1,expiresAt:'2026-10-02'},   // 停用不进低库存/临期
  {id:'e',title:'按需',status:'active',stock:5,dailyUse:0,expiresAt:'2027-12-31'},
 ]};
 const snap=medicationSnapshot(state,new Date('2026-11-14T12:00:00+08:00'));
 assert.equal(snap.total,5);
 assert.equal(snap.active,4);
 assert.deepEqual(snap.lowStockRows.map(r=>r.id),['a']);      // e 库存 5 但日耗 0 → 天数未知，不算告急
 assert.deepEqual(snap.expiringSoonRows.map(r=>r.id),['b']);
 assert.deepEqual(snap.expiredRows.map(r=>r.id),['c']);
 assert.equal(snap.expired,1);
 // 用药人去重
 const withPeople=medicationSnapshot({medications:[{status:'active',forWhom:'本人',expiresAt:'2027-01-01'},{status:'active',forWhom:'本人',expiresAt:'2027-01-01'},{status:'active',forWhom:'母亲',expiresAt:'2027-01-01'},{status:'active',expiresAt:'2027-01-01'}]},new Date('2026-11-14T12:00:00+08:00'));
 assert.deepEqual(withPeople.people,['本人','母亲']);
});
test('old state gains an empty medications collection',()=>{
 const s=base();delete s.medications;const n=upgradeState(s);
 assert.deepEqual(n.medications,[]);
 assert.deepEqual(upgradeState(n),n);
});
test('medication expiry reaches the attention board but never the ledger',()=>{
 const s={...base(),medications:[{id:'m1',title:'降压药',status:'active',stock:30,dailyUse:1,expiresAt:'2026-11-20',remindBefore:30}]};
 const events=attentionEvents(s,{from:'2026-11-14',to:'2026-11-30',reference:new Date('2026-11-14T12:00:00+08:00')});
 const row=events.find(e=>e.eventType==='medication');
 assert.ok(row,'药物有效期应进入待办');
 assert.equal(row.day,'2026-11-20');
 assert.equal(row.direction,'none');
 assert.equal(row.target,'medications');
 assert.equal(s.logs.length,0);
 const finished=attentionEvents({...s,medications:[{...s.medications[0],status:'finished'}]},{from:'2026-11-14',to:'2026-11-30',reference:new Date('2026-11-14T12:00:00+08:00')});
 assert.equal(finished.some(e=>e.eventType==='medication'),false,'已停用的药不再提醒');
});

// ── 网络拓扑：设备档案与布局 ─────────────────────────────────
test('network devices validate ip/mac/parent and reject cycles',async()=>{
 const {NETWORK_KINDS,networkGraph}=await import('../Web/life-model.js');
 let s=base();
 s=applyRecord(s,{recordType:'networkDevice',id:'modem',title:'光猫',kind:'internet',status:'online',ip:'192.168.1.1',mac:'AA:BB:CC:DD:EE:01',location:'家'});
 s=applyRecord(s,{recordType:'networkDevice',id:'router',title:'主路由',kind:'router',parentID:'modem',linkType:'ethernet',ip:'192.168.1.1',location:'家'});
 s=applyRecord(s,{recordType:'networkDevice',id:'ap',title:'客厅 AP',kind:'ap',parentID:'router',linkType:'wifi',location:'家'});
 assert.equal(s.networkDevices.length,3);
 assert.throws(()=>applyRecord(s,{recordType:'networkDevice',id:'bad-ip',title:'坏IP',kind:'pc',ip:'999.1.1.1'}),/IP/);
 assert.throws(()=>applyRecord(s,{recordType:'networkDevice',id:'bad-mac',title:'坏MAC',kind:'pc',mac:'zz:bb'}),/MAC/);
 assert.throws(()=>applyRecord(s,{recordType:'networkDevice',id:'ghost',title:'幽灵上级',kind:'pc',parentID:'nope'}),/上级设备不存在/);
 // 环：把光猫挂到 AP 下面 → 光猫→路由→AP→光猫
 assert.throws(()=>applyRecord(s,{recordType:'networkDevice',id:'modem',title:'光猫',kind:'internet',parentID:'ap'}),/成环/);
});
test('network graph layers forest with parents centered over children',async()=>{
 const {networkGraph}=await import('../Web/life-model.js');
 const s=base();
 s.networkDevices=[
  {id:'m',title:'光猫',kind:'internet',status:'online'},
  {id:'r',title:'路由',kind:'router',status:'online',parentID:'m',linkType:'ethernet'},
  {id:'n1',title:'NAS',kind:'nas',status:'online',parentID:'r',linkType:'ethernet'},
  {id:'n2',title:'手机',kind:'phone',status:'offline',parentID:'r',linkType:'wifi'},
  {id:'island',title:'公司出口',kind:'router',status:'online',location:'公司'},
 ];
 const g=networkGraph(s);
 assert.equal(g.nodes.length,5);
 assert.equal(g.edges.length,3);
 assert.equal(g.stats.total,5);assert.equal(g.stats.online,4);assert.equal(g.stats.offline,1);
 // 布局语义：根居中，子树按深度向外扩张（不再是「父居中于子」的横排树）。
 // 这一版把 14 个孩子的家庭网络从 2500px 长条压成一屏，代价是父子同侧。
 const m=g.nodes.find(n=>n.device.id==='m'),r=g.nodes.find(n=>n.device.id==='r'),n1=g.nodes.find(n=>n.device.id==='n1'),n2=g.nodes.find(n=>n.device.id==='n2');
 assert.equal(g.nodes.filter(n=>n.side==='root').length,2,'两个孤立出口各成一个根（森林）');
 assert.ok(Math.abs(r.x-m.x)>0,'子节点不与根同列');
 assert.ok(Math.abs(n1.x-r.x)>0,'孙节点继续向外一列');
 // 层级：光猫 0，路由 1，叶子 2
 assert.equal(g.nodes.find(n=>n.device.id==='m').depth,0);
 assert.equal(r.depth,1);assert.equal(n1.depth,2);
 // 双出口孤岛
 assert.ok(g.stats.roots>=2);
 // 退役设备不进图
 s.networkDevices.push({id:'old',title:'旧交换机',kind:'switch',status:'retired',parentID:'m'});
 assert.equal(networkGraph(s).nodes.length,5);
});
test('profile roles map to recommended presets',async()=>{
 const {PROFILE_ROLES,recommendedPreset,NAVIGATION_PRESETS,NAVIGATION_ITEM_IDS,presetHidden}=await import('../Web/navigation.js');
 assert.equal(recommendedPreset('tech'),'tech');
 assert.equal(recommendedPreset('office'),'money');
 assert.equal(recommendedPreset('other'),null);
 // tech 预设必须保留网络拓扑；隐藏清单都是合法 id
 const tech=NAVIGATION_PRESETS.find(p=>p.id==='tech');
 assert.ok(tech.keep.includes('network'));
 for(const id of presetHidden(tech))assert.ok(NAVIGATION_ITEM_IDS.includes(id));
});
test('vehicle selection updates overview totals, fee records and category distribution together',()=>{
 const state={vehicles:[{id:'electric',title:'通勤电动自行车',energy:'electric'},{id:'cycle',title:'砾石公路车',energy:'human',mileageKm:400}],vehicleCosts:[
  {id:'recent',vehicleID:'electric',date:'2026-12-01',title:'通勤充电',amount:80,costType:'fuel'},
  {id:'older',vehicleID:'electric',date:'2025-04-03',title:'异年保养',amount:150,costType:'maintenance'},
  {id:'cycle-fee',vehicleID:'cycle',date:'2026-11-19',title:'单车保养',amount:200,costType:'maintenance'},
 ]};
 const electric=vehiclesHTML(state,'electric','month','2026-12-01');
 assert.match(electric,/data-garage-vehicle="electric" aria-pressed="true"/);
 assert.match(electric,/累计用车[\s\S]*?¥230\.00/);
 assert.match(electric,/data-life-id="recent"/);
 assert.doesNotMatch(electric,/data-life-id="older"|data-life-id="cycle-fee"/);
 const cycle=vehiclesHTML(state,'cycle','year','2026-12-01');
 assert.match(cycle,/每公里费用（估算）[\s\S]*?¥0\.50/);
 assert.match(cycle,/data-life-id="cycle-fee"/);
 assert.doesNotMatch(cycle,/data-life-id="recent"/);
});

test('paid subscription and equipment reuse the source expense and handle expiry, refund, and renewed coverage',()=>{
 const state=base();
 const payer=state.accounts.find(account=>account.kind==='cash');
 const pay=(s,id,title,amount,occurredAt)=>applyLog(s,{id,kind:'expense',accountID:payer.id,title,amount,occurredAt,transactionCategory:'数码'});
 let s=pay(state,'member-first','腾讯视频 VIP 会员',19,'2026-01-31T13:00:00+08:00');
 const first=s.memberships.find(item=>item.name==='腾讯视频');
 assert.equal(first.renewalDate,'2026-02-28');
 assert.equal(first.nextBillingDate,undefined);
 assert.equal(first.purchaseCoverage.term.estimated,true);
 const asset=pay(s,'speaker-new','便携音箱',450,'2026-02-02T10:00:00+08:00');
 assert.equal(asset.possessions.find(item=>item.sourceLogID==='speaker-new').purchasePrice,450);
 s=pay(asset,'member-renew','续费腾讯视频 3 个月 VIP',54,'2026-02-27T10:00:00+08:00');
 assert.equal(s.memberships.filter(item=>item.name==='腾讯视频').length,1);
 const renewed=s.memberships.find(item=>item.id===first.id);
 assert.equal(renewed.purchaseCoverage.start,'2026-02-28');
 assert.equal(renewed.renewalDate,'2026-05-28');
 assert.equal(renewed.purchaseCoverage.term.estimated,false);
 const returned=applyLog(s,{id:'returned-speaker',kind:'purchaseRefund',refundOfID:'speaker-new',amount:450,occurredAt:'2026-02-28T10:00:00+08:00'});
 assert.equal(returned.possessions.find(item=>item.sourceLogID==='speaker-new').purchaseVoided,'refund');
 assert.equal(returned.logs.filter(item=>item.kind==='expense'&&['member-first','speaker-new','member-renew'].includes(item.id)).length,3);
});

test('health compares the same dates and tolerates incomplete historical costs',()=>{
 const state={...base(),healthRecords:[
  {id:'current',title:'当年',date:'2026-11-01',costSelf:'80'},
  {id:'incomplete',title:'待补',date:'2026-11-02'},
  {id:'prior',title:'同期',date:'2025-11-01',costSelf:100},
  {id:'after',title:'同期之后',date:'2025-11-30',costSelf:200},
 ]};
 const html=healthHTML(state,'all',now);
 assert.match(html,/较同期少 ¥20.00/);
 assert.doesNotMatch(html,/NaN|undefined|¥300.00/);
});

test('hobby cards retain legacy passes, use explicit validity and keep card price separate from spending', async () => {
 const {suggestedHobbyCardEnd,hobbyAccessCards,hobbyCardStatus}=await import('../Web/hobby-profile.js');
 assert.equal(suggestedHobbyCardEnd('2024-01-31','monthly'),'2024-02-29');
 assert.equal(suggestedHobbyCardEnd('2025-06-01','yearly'),'2026-05-31');
 const add=(s,input)=>applyRecord(s,{recordType:'hobbyCard',hobbyID:'swim',...input});
 let s=applyRecord({...base(),hobbies:[]},{recordType:'hobby',id:'swim',name:'游泳',passes:[{id:'old',name:'旧次卡',total:10,used:2}]});
 const plan={id:'year',kind:'yearly',name:'泳馆年卡',startsAt:'2026-10-01',price:800};
 s=add(s,plan);
 assert.equal(s.logs.length,0);
 assert.equal(s.hobbies[0].passes[0].used,2);
 assert.equal(s.hobbies[0].accessCards[0].expiresAt,'2027-09-30');
 assert.equal(hobbyCardStatus(hobbyAccessCards(s.hobbies[0])[1],'2026-09-30').label,'待生效');
 assert.equal(hobbyCardStatus(hobbyAccessCards(s.hobbies[0])[1],'2027-09-30').label,'今天到期');
 assert.equal(hobbyCardStatus(hobbyAccessCards(s.hobbies[0])[1],'2027-10-01').label,'已到期');
 assert.equal(add(s,plan).hobbies[0].accessCards.length,1);
 assert.throws(()=>add(s,{...plan,id:'bad',expiresAt:'2026-09-30'}),/到期日不能早于/);
 assert.throws(()=>add(s,{id:'old',edit:true,kind:'count',name:'旧次卡',total:10,used:3,expectedUsed:1}),/重新打开/);
 const reminder=attentionEvents(s,{from:'2027-09-29',to:'2027-09-30',reference:new Date('2027-09-29T09:00:00+08:00')}).find(row=>row.eventType==='hobbyCard');
 assert.equal(reminder?.sourceID,'swim');
 assert.equal(reminder?.amount,null);
});

test('activity edits preserve historical counts and each activity keeps its original template', () => {
 let s=applyRecord({...base(),hobbies:[]},{recordType:'hobby',id:'swim',name:'游泳',completedSessions:3});
 const activity={recordType:'hobbyActivity',id:'practice',hobbyID:'swim',date:'2026-11-03',fields:{distance:250,style:'蝶泳',route:'无关字段'}};
 s=applyRecord(s,activity);
 assert.equal(s.hobbies[0].completedSessions,4);
 assert.deepEqual(s.hobbies[0].activities[0].fields,{distance:250,style:'蝶泳'});
 assert.equal(applyRecord(s,activity).hobbies[0].completedSessions,4);
 s=applyRecord(s,{recordType:'hobby',id:'swim',name:'游泳',profileType:'cycle',completedSessions:4});
 s=applyRecord(s,{...activity,edit:true,fields:{distance:300,style:'蛙泳'}});
 assert.equal(s.hobbies[0].activities[0].profile,'swim');
 assert.equal(s.hobbies[0].activities[0].fields.distance,300);
 assert.equal(s.hobbies[0].completedSessions,4);
 s=applyRecord(s,{...activity,remove:true});
 assert.equal(s.hobbies[0].completedSessions,3);
 assert.equal(s.hobbies[0].activities.length,0);
});

test('time progress follows Beijing midnight, leap years and weekend makeup shifts', async () => {
 const {progressSnapshot,progressHTML}=await import('../Web/progress.js');
 const midnight=progressSnapshot(new Date('2023-12-31T16:00:00Z'));
 assert.equal(midnight.day,'2024-01-01');
 assert.equal(midnight.annual.pct,0);
 assert.equal(midnight.annual.total,366);
 assert.equal(midnight.weekly.pct,0);
 const workSaturday=progressSnapshot(new Date('2026-10-10T10:00:00+08:00'));
 assert.equal(workSaturday.weekend.day,'2026-10-11');
 assert.equal(workSaturday.weekend.inDays,1);
 const sunday=progressSnapshot(new Date('2026-10-11T10:00:00+08:00'));
 assert.equal(sunday.weekend.inDays,0);
 const holiday=progressSnapshot(new Date('2027-01-02T10:00:00+08:00')).holiday;
 assert.deepEqual(holiday,{start:'2027-01-01',end:'2027-01-03',name:'元旦',inDays:0});
 const html=progressHTML({...base(),loans:[{id:'x',title:'未关联贷款',principal:100,termMonths:80,startDate:'2020-01-02'}]},now);
 assert.match(html,/待核对账户/);
 assert.doesNotMatch(html,/已还 \d+ \/ 80/);
});

import {loanPlan} from '../Web/loan-plan.js';
import {hobbySummary} from '../Web/model.js';
import {hobbyAttribution} from '../Web/hobby-links.js';
const sampleLoan={principal:600000,startDate:'2020-09-23',firstDue:'2020-11-01',termMonths:360,pricing:'firstHome',rate:5.65,resetDay:'january'};
test('LPR resets, spread changes and stub periods are independent of the payment field',()=>{
 const p=loanPlan({...sampleLoan,monthlyPayment:1},'2026-11-02');
 assert.deepEqual(p,loanPlan({...sampleLoan,monthlyPayment:56000},'2026-11-02'));
 assert.deepEqual(p.phases.map(r=>r.rate),[565,530,430,420,390,330,320]);
 assert.equal(p.paid[0].interest,3672.5);
 assert.equal(p.paid.find(r=>r.date==='2023-01-01').rate,565);
 assert.equal(p.paid.find(r=>r.date==='2023-02-01').rate,530);
 const split=p.paid.find(r=>r.date==='2023-10-01');
 const opening=p.paid[split.no-2].balance;
 assert.equal(split.interest,Math.round(opening*(530*24+430*6)/30/1200)/100);
 assert.equal(p.last.date,'2026-11-01');
 assert.equal(p.next.date,'2026-12-01');
 assert.equal(loanPlan(sampleLoan,'2020-10-29').paid.length,0);
 assert.equal(loanPlan({...sampleLoan,resetDay:'anniversary'},'2022-12-01').rate,530);
 assert.equal(loanPlan({...sampleLoan,pricing:'lpr'},'2024-11-01').rate,520);
});
test('loan calibration fits bank balance and carries it forward without fabricating postings',()=>{
 const bank=loanPlan(sampleLoan,'2026-07-31').last.balance;
 const loan={...sampleLoan,rate:0,checkpointDate:'2026-07-31',checkpointBalance:bank+2};
 const result=loanPlan(loan,'2026-08-01');
 assert.equal(result.initial,565);assert.equal(result.checkpointDiff,-2);
 assert.equal(result.paid.at(-2).balance,bank+2);
 assert.equal(result.last.interest,Math.round((bank+2)*320/1200)/100);
 assert.equal(loanPlan({...loan,checkpointBalance:1},'2026-08-01'),null);
 const s=base();s.accounts.push({id:'home',kind:'liability',openingBalance:bank});
 const input={...loan,recordType:'loan',title:'示例',loanType:'mortgage',accountID:'home'};
 assert.deepEqual(applyRecord(s,input).logs,s.logs);
 assert.throws(()=>applyRecord(s,{...input,firstDue:'2020-08-01'}),/首期/);
 assert.throws(()=>applyRecord(s,{...input,checkpointBalance:0}),/银行剩余/);
});
test('fixed loans amortize to zero, keeping month ends and no false rate fallback',()=>{
 const loan={principal:12000,rate:4.2,termMonths:12,startDate:'2023-12-31'};
 const p=loanPlan(loan,'2025-01-01');
 assert.equal(p.paid[1].date,'2024-02-29');assert.equal(p.paid[2].date,'2024-03-31');
 assert.equal(p.last.balance,0);assert.equal(p.next,undefined);
 assert.equal(loanPlan({...loan,rate:0,monthlyPayment:2000}),null);
});
test('hobby attribution is conservative and net of linked refunds',()=>{
 let s=base();s.hobbies=[{id:'m',name:'音乐'},{id:'c',name:'露营'},{id:'h',name:'徒步'}];s.possessions=[];
 assert.equal(hobbyAttribution(s.hobbies,'冲锋衣清洗剂'),undefined);
 assert.equal(hobbyAttribution(s.hobbies,'徒步登山帐篷').hobbyID,'c');
 assert.equal(hobbyAttribution(s.hobbies,'登山杖三脚架'),undefined);
 assert.equal(hobbyAttribution([...s.hobbies,{name:'听歌'}],'蓝牙音箱'),undefined);
 const expense={kind:'expense',title:'蓝牙音箱',amount:100,accountID:'cmb_debit',occurredAt:'2026-08-01'};
 s=applyLog(s,{...expense,id:'music'});
 s=applyLog(s,{...expense,id:'chosen',hobbyID:'c'});
 assert.equal(hobbySummary(s,'m','2026-09-01').totalCost,100);
 assert.equal(hobbySummary(s,'c','2026-09-01').totalCost,100);
 s=applyLog(s,{kind:'purchaseRefund',refundOfID:'music',amount:40,occurredAt:'2026-08-03'});
 assert.equal(hobbySummary(s,'m','2026-09-01').totalCost,60);
 assert.equal(hobbySummary(s,'m','2026-08-02').totalCost,100);
});
test('unknown cost can be supplemented or resolved with an existing platform payment once',()=>{
 let s=base();s.hobbies=[{id:'r',name:'无线电'}];s.possessions=[{id:'p',platform:'商城',hobbyID:'r',name:'对讲机',purchaseStatus:'purchased',purchasePrice:0,purchaseDate:'2026-07-20'}];
 s=applyLog(s,{kind:'expense',id:'bill',amount:77,title:'先用后付',counterparty:'商城',accountID:'cmb_debit',occurredAt:'2026-08-01'});
 assert.equal(hobbySummary(s,'r').missingPrices.length,1);
 const input={recordType:'hobbyEquipmentCost',possessionID:'p',hobbyID:'r'};
 const temp=applyRecord(s,{...input,amount:80});
 assert.equal(hobbySummary(temp,'r').totalCost,80);assert.deepEqual(temp.logs,s.logs);
 const assigned=applyRecord(temp,{...input,sourceLogID:'bill'});
 assert.equal(hobbySummary(assigned,'r').totalCost,77);assert.equal(assigned.possessions[0].purchasePrice,77);
 assert.equal(assigned.logs.length,s.logs.length);assert.deepEqual(assigned.logs[0].entries,s.logs[0].entries);
 assert.throws(()=>applyRecord(assigned,{...input,amount:45}),/仅可补录/);
});

test('Credentials keep partial dates, protect numbers in cards and suppress reminders after archiving',()=>{
 let s=seededState();
 const doc={recordType:'document',id:'cert',title:'资格测试',result:'一级',issuer:'中心',docType:'qualification',eventYear:'2023',number:'SAMPLE-1234',evidence:'timeline'};
 s=applyRecord(s,doc);
 assert.equal(s.documents[0].expiresAt,'');
 const html=documentsHTML(s,'qualification','中心');
 assert.match(html,/•••• 1234/);assert.doesNotMatch(html,/SAMPLE|已过期|NaN/);
 assert.doesNotMatch(documentsHTML(s,'due'),/资格测试/);
 assert.throws(()=>applyRecord(s,{...doc,eventYear:'20'}),/四位年份/);
 assert.throws(()=>applyRecord(s,{...doc,evidence:'bad'}),/凭证来源/);
 const reminders=()=>attentionEvents(s,{from:'2026-11-14',to:'2026-11-30',reference:new Date('2026-11-14T12:00:00+08:00')}).filter(r=>r.eventType==='document');
 assert.equal(reminders().length,0);
 s=applyRecord(s,{...doc,expiresAt:'2026-11-23'});
 assert.equal(reminders().length,1);
 const archive={recordType:'lifeArchive',id:doc.id,collection:'documents'};
 s=applyRecord(s,{...archive,archived:true});
 assert.equal(reminders().length,0);
 assert.doesNotMatch(documentsHTML(s),/资格测试/);
 assert.match(documentsHTML(s,'archived'),/资格测试/);
 s=applyRecord(s,{...archive,archived:false});
 assert.equal(reminders().length,1);
});

test('Archive search only indexes descriptive metadata, and custom view filters resolve to real tabs',async()=>{
 const {searchProfiles}=await import('../Web/workspace-search.js');
 const {readViewSettings}=await import('../Web/view-settings.js');
 const {moviesHTML}=await import('../Web/life.js');
 const s=applyRecord(seededState(),{recordType:'document',id:'example',title:'测试竞赛',result:'二等奖',issuer:'学会',docType:'competition',eventYear:'2023',number:'PRIVATE-ID',notes:'private note'});
 const row=searchProfiles(s).find(r=>r.target==='documents');
 assert.match(row.detail,/2023.*二等奖.*学会/);
 assert.doesNotMatch(JSON.stringify(row),/private/i);
 const prefs=readViewSettings({viewSettings:{visions:{defaultFilter:'subscriptions'},documents:{defaultFilter:'expired'}}});
 assert.equal(prefs.visions.defaultFilter,'subscription');
 assert.equal(prefs.documents.defaultFilter,'due');
 for(const kind of ['variety','animation']){
   const next=applyRecord(s,{recordType:'movie',title:'待看样片',status:'wishlist',kind,format:'undecided'});
   const html=moviesHTML(next,'wishlist','','2025',{kind,posterSource:'off'});
   assert.match(html,/待看样片/);assert.match(html,/标记看过/);assert.doesNotMatch(html,/data-life-year=/);
 }
});

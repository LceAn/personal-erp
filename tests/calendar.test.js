import test from 'node:test';
import assert from 'node:assert/strict';
import { chinaHoliday,hasChinaHolidaySchedule,chinaHolidayYears } from '../Web/china-holidays.js';
import { seededState,applyLog } from '../Web/model.js';
import { calendarDate,calendarCells,calendarDayLedger,calendarMonth,calendarSelection,shiftCalendarDay,shiftCalendarMonth } from '../Web/calendar.js';
import { attentionEvents } from '../Web/attention-model.js';
import { recurrenceRecorded } from '../Web/recurrence.js';
import { workspaceRoute,workspaceHash } from '../Web/workspace.js';
const reference=new Date('2026-11-04T10:00:00+08:00');
const base=()=>({...seededState(),accounts:seededState().accounts.filter(a=>a.kind!=='creditCard'),logs:[],memberships:[],commitments:[],socialSecurity:[],benefits:[]});
const plans=(s,m='2026-11')=>calendarMonth(s,m,reference).plans.filter(e=>e.source!=='cardStatement');
test('monthly grid can display adjacent dates with income and expenses without changing monthly totals',()=>{
 let ledger=base();
 for(const [id,kind,amount,occurredAt] of [
  ['previous','expense',39.25,'2026-11-30T23:58:00+08:00'],
  ['current','income',128.4,'2026-11-30T16:03:00Z'],
  ['next','expense',85,'2027-01-01T09:00:00+08:00'],
  ['outside','expense',55,'2026-11-29T09:00:00+08:00'],
 ])ledger=applyLog(ledger,{id,kind,amount,occurredAt,accountID:'cmb_debit'});
 const month='2026-12';
 const adjacentDays=calendarCells(month).filter(cell=>!cell.inMonth).map(cell=>cell.day);
 const report=calendarMonth(ledger,month,reference,{adjacentDays});
 assert.equal(report.summary.income,128.4);
 assert.equal(report.summary.expense,0);
 assert.equal(report.logs.length,1);
 assert.equal(calendarDayLedger(ledger,report.days.get('2026-11-30').map(event=>event.log)).summary.expense,39.25);
 assert.equal(calendarDayLedger(ledger,report.days.get('2027-01-01').map(event=>event.log)).summary.expense,85);
 assert.equal(report.days.has('2026-11-29'),false);
 assert.equal(calendarMonth(ledger,month,reference).days.has('2026-11-30'),false);
});
test('calendar displays transfer and repayment once without classifying them as spending',()=>{
 const accounts=[{id:'bank',kind:'cash'},{id:'wallet',kind:'cash'},{id:'credit',kind:'creditCard'}];
 const entries=(...items)=>items.map(([accountID,monetaryDelta])=>({accountID,monetaryDelta}));
 const logs=[
  {kind:'transfer',entries:entries(['bank',-900],['wallet',900])},
  {kind:'creditRepayment',entries:entries(['bank',-360],['credit',-360])},
  {kind:'expense',entries:entries(['credit',425])},
 ];
 const ledger=calendarDayLedger({...base(),accounts},logs);
 assert.deepEqual(ledger.movementTotals,{transfer:900,repayment:360});
 assert.equal(ledger.summary.expense,425);
 assert.equal(ledger.summary.income,0);
});
test('linked imports satisfy a recurring payment without requiring a new ledger entry',()=>{
 const rent={id:'rent',kind:'fixedCost'};
 const imported={commitmentID:'rent',occurredAt:'2026-11-21T15:09:00+08:00'};
 assert.equal(recurrenceRecorded({logs:[{...imported,kind:'expense'}]},rent,'2026-11-03'),true);
 assert.equal(recurrenceRecorded({logs:[{...imported,kind:'transfer'}]},rent,'2026-11-03'),false);
 assert.equal(recurrenceRecorded({logs:[{...imported,kind:'expense'}]},rent,'2026-12-03'),false);
});
test('root opens calendar, direct overview links remain valid, date routes round-trip',()=>{
 assert.equal(workspaceRoute('').view,'calendar');assert.equal(workspaceRoute('#dashboard').view,'dashboard');
 assert.equal(workspaceHash('calendar',{month:'2026-11',day:'2026-11-15'}),'#calendar?month=2026-11&day=2026-11-15');
 assert.deepEqual(workspaceRoute('#calendar?month=2026-13&day=2026-02-30').context,{});
});
test('calendar days use Shanghai boundaries and ignore invalid dates',()=>{
 assert.equal(calendarDate('2026-11-03T16:00:00Z'),'2026-11-04');assert.equal(calendarDate('2026-11-03T15:59:59Z'),'2026-11-03');
 assert.equal(calendarDate('2026-02-30'),'');assert.equal(calendarDate(''),'');
});
test('month cells start Monday, include leap day and contain unique real dates',()=>{
 const cells=calendarCells('2024-02');assert.equal(cells[0].day,'2024-01-29');assert.equal(cells.length%7,0);
 assert.equal(cells.filter(c=>c.inMonth).length,29);assert.equal(new Set(cells.map(c=>c.day)).size,cells.length);
 assert.equal(calendarCells('2021-02').length,28);
 assert.equal(calendarCells('1900-01').filter(c=>c.inMonth).length,31);
});
test('selection and navigation clamp invalid days and cross year boundaries',()=>{
 assert.deepEqual(calendarSelection('2026-11','2026-10-20',reference),{month:'2026-11',day:'2026-11-04'});
 assert.equal(calendarSelection('2026-12','',reference).day,'2026-12-01');
 assert.equal(shiftCalendarDay('2024-02-28',1),'2024-02-29');assert.equal(shiftCalendarMonth('2026-12',1),'2027-01');
 assert.equal(shiftCalendarMonth('1900-01',-1),'1900-01');
});
test('actual totals respect Shanghai dates and do not classify transfers as expenses',()=>{
 let s=base();s=applyLog(s,{kind:'income',amount:500,accountID:'cmb_debit',occurredAt:'2026-10-31T16:01:00Z'});
 s=applyLog(s,{kind:'expense',amount:20,accountID:'cmb_debit',occurredAt:'2026-11-04'});
 s=applyLog(s,{kind:'transfer',amount:30,fromAccountID:'cmb_debit',toAccountID:'alipay',occurredAt:'2026-11-04'});
 const r=calendarMonth(s,'2026-11',reference);assert.equal(r.summary.income,500);assert.equal(r.summary.expense,20);assert.equal(r.summary.transfers,1);assert.equal(r.days.get('2026-11-01').length,1);
});
test('plans never alter ledger or contribute to recorded income and expense',()=>{
 const s=base();s.commitments=[{id:'salary',name:'计划工资',isActive:true,kind:'income',amount:15000,dueDay:10,cashAccountID:'cmb_debit'}];
 const before=JSON.stringify(s),r=calendarMonth(s,'2026-11',reference);assert.equal(r.plans.length,1);assert.equal(r.summary.income,0);assert.equal(JSON.stringify(s),before);
});
test('completed, inactive, deferred and future-start obligations are not false current reminders',()=>{
 const s=base();s.commitments=[
 {id:'done',totalTerms:6,paidTerms:6,isActive:true,dueDay:5}, {id:'off',isActive:false,dueDay:5},
 {id:'future',isActive:true,dueDay:5,startDate:'2026-12-10'}, {id:'later',isActive:true,dueDay:5,deferredUntil:'2026-12'}];
 assert.equal(plans(s).length,0);assert.deepEqual(plans(s,'2026-12').map(e=>e.id),['commitment:later:2026-12-05']);
 assert.equal(plans(s,'2027-01').length,2);
});
test('recorded recurring payment suppresses duplicate plan for that month',()=>{
 let s=base();s.commitments=[{id:'rent',name:'房租',isActive:true,kind:'fixedCost',amount:1000,dueDay:3,cashAccountID:'cmb_debit'}];
 s=applyLog(s,{kind:'commitmentTrigger',commitmentID:'rent',occurredAt:'2026-11-03'});
 assert.equal(plans(s).filter(e=>e.source==='commitment').length,0);
 assert.equal(plans(s,'2026-12').filter(e=>e.source==='commitment').length,1);
});
test('finite installment projections stop at remaining term count and clamp month end',()=>{
 const s=base();s.commitments=[{id:'loan',isActive:true,totalTerms:6,paidTerms:4,dueDay:31}];
 assert.equal(plans(s)[0].day,'2026-11-30');assert.equal(plans(s,'2026-12').length,1);assert.equal(plans(s,'2027-01').length,0);
 assert.equal(plans(s,'2026-10').filter(e=>e.source==='commitment').length,0);
});
test('credit calendar uses issued statement remaining due, not full current balance',()=>{
 let s=base();s.accounts=[{id:'cash',kind:'cash',openingBalance:5000},{id:'card',kind:'creditCard',name:'测试卡',openingBalance:1000,statementDay:1,dueDay:23,creditLimit:10000}];
 s=applyLog(s,{kind:'expense',accountID:'card',amount:300,occurredAt:'2026-11-02'});
 s=applyLog(s,{kind:'creditRepayment',fromAccountID:'cash',creditAccountID:'card',amount:200,occurredAt:'2026-11-03'});
 const events=plans(s).filter(e=>e.source==='card');assert.equal(events.length,1);assert.equal(events[0].amount,800);
 assert.equal(plans(s,'2026-12').filter(e=>e.source==='card').length,0);
});
test('subscription recurrence retains anchor day, distinguishes reminders from auto charges',()=>{
 const s=base();s.memberships=[{id:'auto',name:'月订阅',status:'active',autoRenew:true,billingCycle:'monthly',price:30,nextBillingDate:'2026-10-31'},
 {id:'manual',status:'active',autoRenew:false,price:100,nextBillingDate:'2026-11-20'}, {id:'ended',status:'cancelled',nextBillingDate:'2026-11-20'}];
 const e=plans(s).filter(e=>e.source==='membership');assert.equal(e.length,2);assert.equal(e.find(e=>e.id.startsWith('membership:auto')).day,'2026-11-30');assert.equal(e.find(e=>e.id.startsWith('membership:manual')).amount,null);
 assert.equal(plans(s,'2027-01').find(e=>e.source==='membership').day,'2027-01-31');
});
test('yearly renewal occurs in the correct month and not each following month',()=>{
 const s=base();s.memberships=[{id:'year',status:'active',autoRenew:true,billingCycle:'yearly',nextBillingDate:'2026-02-28',price:80}];
 assert.equal(plans(s,'2027-01').filter(e=>e.source==='membership').length,0);assert.equal(plans(s,'2027-02').filter(e=>e.source==='membership').length,1);
});
test('social contributions require a real paid date and never double count cash income',()=>{
 const s=base();s.socialSecurity=[{id:'unknown',month:'2026-11'},{id:'dated',month:'2026-11',paidAt:'2026-11-03T16:00:00Z'}];
 const r=calendarMonth(s,'2026-11',reference);assert.equal([...r.days.values()].flat().filter(e=>e.target==='security').length,1);assert.equal(r.days.get('2026-11-04')[0].type,'info');assert.equal(r.summary.income,0);
});
test('foreign account flows convert to CNY while membership archive prices retain their CNY basis',()=>{
 let s=base();s.accounts.push({id:'usd',name:'美元账户',kind:'cash',currency:'美元',openingBalance:1000});s.exchangeRates={人民币:1,美元:7};
 s=applyLog(s,{kind:'expense',amount:10,accountID:'usd',occurredAt:'2026-11-04'});
 s.memberships=[{id:'member',status:'active',autoRenew:true,price:29,paymentAccountID:'usd',nextBillingDate:'2026-11-06',billingCycle:'monthly'}];
 const r=calendarMonth(s,'2026-11',reference);assert.equal(r.summary.expense,70);assert.equal(r.plans.find(e=>e.source==='membership').amount,29);
});
test('calendarCells honours week start preference without changing the day set',()=>{
 // 2026-11-01 是周日：周一起始时落在第 7 列，周日起始时落在第 1 列；格子集合不变。
 const monday=calendarCells('2026-11',1), sunday=calendarCells('2026-11',0);
 assert.equal(monday[0].day,'2026-10-26');
 assert.equal(sunday[0].day,'2026-11-01');
 assert.deepEqual(monday.filter(c=>c.inMonth).map(c=>c.day), sunday.filter(c=>c.inMonth).map(c=>c.day));
 assert.equal(monday.length % 7, 0); assert.equal(sunday.length % 7, 0);
});

// ── 生活事实与补充计划：全部板块融入日历 ────────────────────
test('life facts project into calendar as read-only info events',()=>{
 const s=base();
 s.movies=[{id:'m1',title:'沙丘 3',status:'watched',watchedAt:'2026-11-08',rating:4.5}];
 s.books=[{id:'b1',title:'置身事内',status:'completed',startedAt:'2026-11-02',finishedAt:'2026-11-12',rating:5}];
 s.healthRecords=[{id:'h1',title:'洗牙',healthType:'dental',date:'2026-11-05'}];
 s.donations=[{id:'d1',title:'儿童午餐',cause:'education',date:'2026-11-03',receipt:true}];
 s.games=[{id:'g1',title:'黑神话',status:'completed',finishedAt:'2026-11-10',hours:41,rating:9}];
 const flat=[...(calendarMonth(s,'2026-11',reference).days.values())].flat();
 const by=id=>flat.find(e=>e.id===id);
 assert.equal(by('movie:m1')?.day,'2026-11-08');
 assert.equal(by('movie:m1')?.type,'info');
 assert.equal(by('book-finish:b1')?.day,'2026-11-12');
 assert.equal(by('book-start:b1')?.day,'2026-11-02','开始与完读是两条生活事实，各自成日');
 assert.equal(by('health:h1')?.label,'牙科');
 assert.equal(by('donation:d1')?.note.includes('票据'),true);
 assert.equal(by('game-finish:g1')?.label,'通关');
 // 生活事实不改变收支与计划口径
 const r=calendarMonth(s,'2026-11',reference);
 assert.equal(r.summary.expense,0);assert.ok(r.plans.every(e=>!['movie','book','healthVisit','petBirthday','donation','gameFinish'].includes(e.source)));
});
test('pet birthdays recur annually and 2/29 clamps to month end',()=>{
 const s=base();
 s.pets=[{id:'p1',title:'糯米',species:'猫',birthday:'2023-04-20'},{id:'p2',title:'闰闰',species:'狗',birthday:'2024-02-29'}];
 const apr=calendarMonth(s,'2026-04',reference);
 const birthday=[...apr.days.values()].flat().find(e=>e.id==='pet-birthday:p1:2026-04');
 assert.equal(birthday?.day,'2026-04-20');
 assert.ok(birthday?.note.includes('3 岁'));
 const feb=calendarMonth(s,'2025-02',reference); // 平年
 const leapPet=[...feb.days.values()].flat().find(e=>e.id==='pet-birthday:p2:2025-02');
 assert.equal(leapPet?.day,'2025-02-28');
 assert.equal(calendarMonth(s,'2026-07',reference).plans.filter(e=>e.source==='petBirthday').length,0);
});
test('loan monthly payments project only while outstanding and not double tracked',()=>{
 let s=base();
 s.accounts.push({id:'mortgage',name:'房贷',kind:'liability',openingBalance:580000});
 s.loans=[{id:'l1',title:'住房贷款',accountID:'mortgage',principal:680000,monthlyPayment:3200,startDate:'2023-06-15'}];
 const r=calendarMonth(s,'2026-11',reference);
 const pay=r.plans.filter(e=>e.source==='loan');
 assert.equal(pay.length,1);assert.equal(pay[0].day,'2026-11-15');assert.equal(pay[0].amount,3200);
 // 同名周期档案存在 → 视为已建档，不双计
 s.commitments=[{id:'c1',name:'住房贷款',isActive:true,kind:'expense',amount:3200,dueDay:15}];
 assert.equal(calendarMonth(s,'2026-11',reference).plans.filter(e=>e.source==='loan').length,0);
 // 历史月份不显示月供计划
 assert.equal(calendarMonth(s,'2025-11',reference).plans.filter(e=>e.source==='loan').length,0);
});
test('active vision target dates appear as plans with overdue flag',()=>{
 const s=base();
 s.visions=[{id:'v1',title:'换车',status:'active',targetDate:'2026-11-20',targetAmount:150000},{id:'v2',title:'已实现',status:'completed',targetDate:'2026-11-25'},{id:'v3',title:'过期目标',status:'active',targetDate:'2026-10-01'}];
 const r=calendarMonth(s,'2026-11',reference);
 const plans=r.plans.filter(e=>e.source==='vision');
 assert.equal(plans.length,1); // 完成的不显示；过期目标只在它自己的月份出现
 assert.equal(plans.find(e=>e.title==='换车')?.amount,150000);
 assert.ok(!plans.find(e=>e.title==='换车')?.overdue);
 const october=calendarMonth(s,'2026-10',reference);
 const overdueVision=october.plans.find(e=>e.id==='vision:v3');
 assert.ok(overdueVision?.overdue,'在目标所在月查看时标记过期');
});

// ── 生活全景磁贴（总览首页） ─────────────────────────────────
test('life panorama tiles project each life board with urgency ordering',async()=>{
 const {lifePanoramaTiles}=await import('../Web/calendar.js');
 const s=base();
 // 全空 → 无磁贴（总览隐藏该卡）
 assert.equal(lifePanoramaTiles(s,reference).length,0);
 s.books=[{id:'b1',title:'置身事内',status:'reading',currentPage:180,totalPages:400,updatedAt:'2026-11-10T00:00:00Z'}];
 s.pets=[{id:'p1',title:'糯米',species:'猫',birthday:'2023-11-18'}];       // 3 天后生日 → urgent
 s.insurancePolicies=[{id:'i1',title:'重疾',status:'active',cycle:'yearly',premium:1200,coverage:500000,insured:'本人',nextDueDate:'2026-11-25'}]; // 缺 重疾/意外? insType missing → gaps
 s.insurancePolicies[0].insType='medical';
 s.donations=[{id:'d1',title:'午餐',cause:'education',date:'2026-03-01',amount:600}];
 const tiles=lifePanoramaTiles(s,reference);
 const ids=tiles.map(t=>t.id);
 assert.ok(ids[0].startsWith('pet-'),'临近生日排最前');
 assert.equal(tiles[0].primary,'14 天后生日');
 assert.ok(ids.includes('book')&&ids.includes('insurance')&&ids.includes('donation'));
 const book=tiles.find(t=>t.id==='book');
 assert.equal(book.primary,'1 本在读');
 assert.ok(book.note.includes('45%'));
 const ins=tiles.find(t=>t.id==='insurance');
 assert.ok(ins.note.includes('缺口'),'保障缺口被提示');
 // 磁贴都带合法视图跳转
 for(const t of tiles)assert.ok(['books','movies','travel','pets','visions','health','insurance','donations','games'].includes(t.view));
});
test('panorama caps at eight tiles and hides empty boards',async()=>{
 const {lifePanoramaTiles}=await import('../Web/calendar.js');
 const s=base();
 s.books=Array.from({length:3},(_,i)=>({id:'b'+i,title:'书'+i,status:'reading',updatedAt:'2026-11-0'+(i+1)+'T00:00:00Z'}));
 s.movies=[{id:'m1',title:'沙丘',status:'watched',watchedAt:'2026-05-01'}];
 s.trips=[{id:'t1',title:'云南',status:'planned',startDate:'2026-12-20'}];
 s.visions=[{id:'v1',title:'换车',status:'active',targetDate:'2026-12-01'}];
 s.healthRecords=[{id:'h1',title:'体检',healthType:'checkup',date:'2026-04-01',costSelf:800}];
 s.pets=[{id:'p1',title:'糯米',species:'猫',birthday:'2023-05-01'}];
 s.donations=[{id:'d1',title:'午餐',cause:'education',date:'2026-06-01',amount:300}];
 s.games=[{id:'g1',title:'黑神话',status:'completed',finishedAt:'2026-07-01'}];
 const tiles=lifePanoramaTiles(s,reference);
 assert.equal(tiles.length,8,'九个候选板块恰好截断到 8');
 const petsTile=tiles.find(t=>t.id==='pets');
 assert.ok(petsTile&&petsTile.primary==='1 位成员','生日不在窗口时降级为成员概览块');
});

test('day labels keep Gregorian dates, show lunar month starts and distinguish leap months', async()=>{
  const {calendarDateLabel:label} = await import('../Web/calendar-labels.js');
  assert.equal(label('2026-12-21','chinese').primary,'二十一');
  assert.deepEqual(label('2026-02-17','digits',true),{primary:'17',secondary:'正月',spoken:'农历正月初一'});
  assert.deepEqual(label('2025-07-25','lunar'),{primary:'闰六月',secondary:'25日',spoken:'农历闰六月初一'});
  assert.equal(label('2026-12-02','lunar').primary,'廿四');
});

test('calendar and reminders preserve the same exact warranty archive without duplicating the agenda',()=>{
 const state={...base(),possessions:[
   {id:'camera:01',name:'相机',purchaseDate:'2026-01-01',warrantyUntil:'2026-11-18'},
   {id:'refunded',name:'已退款',purchaseVoided:'refund',warrantyUntil:'2026-11-18'},
   {id:'future',name:'尚未取得',purchaseDate:'2026-11-19',warrantyUntil:'2026-11-18'},
 ]};
 const calendar=calendarMonth(state,'2026-11',reference).days.get('2026-11-18').filter(row=>row.target==='possessions');
 const reminders=attentionEvents(state,{from:'2026-11-01',to:'2026-11-30',reference}).filter(row=>row.eventType==='warranty');
 assert.deepEqual(calendar.map(row=>row.sourceID),['camera:01']);
 assert.deepEqual(reminders.map(row=>row.sourceID),['camera:01']);
 assert.equal(reminders[0].amount,null);
 assert.equal(calendar[0].type,'info');
});

test('paid-off or overpaid loan accounts create no calendar repayment',()=>{
 const state={...base(),accounts:[{id:'debt',kind:'liability',openingBalance:-30}],loans:[
   {id:'overpaid',title:'结清',accountID:'debt',monthlyPayment:400,startDate:'2026-05-07'},
 ]};
 assert.equal(plans(state).find(row=>row.source==='loan'),undefined);
});

test('billing deep links preserve exactly one card or installment context',()=>{
 assert.equal(workspaceHash('cards-billing',{card:'card:1'}),'#cards-billing?card=card%3A1');
 assert.deepEqual(workspaceRoute('#cards-billing?section=installments&installment=log-2&card=card-1').context,{section:'installments',installment:'log-2'});
 assert.deepEqual(workspaceRoute('#cards-billing?card=bad%0Avalue').context,{});
});


test('official holiday blocks span month and year boundaries and include only published make-up workdays',()=>{
 const dates=[
  ['2022-02-01','春节','holiday'],['2022-10-09','国庆节','workday'],
  ['2022-12-31','元旦','holiday'],['2023-01-02','元旦','holiday'],
  ['2024-06-08','端午节','holiday'],['2025-10-08','国庆节、中秋节','holiday'],
  ['2026-01-04','元旦','workday'],['2026-09-20','国庆节','workday'],['2026-09-25','中秋节','holiday'],
  ['2027-01-31','春节','workday'],['2027-02-05','春节','holiday'],['2027-02-13','春节','holiday'],
  ['2027-02-14','春节','workday'],['2027-09-15','中秋节','holiday'],
 ];
 for(const [day,name,kind] of dates){
   const entry=chinaHoliday(day);
   assert.equal(entry?.name,name,day);
   assert.equal(entry.kind,kind,day);
   assert.equal(entry.mark,kind==='holiday'?'休':'班',day);
   assert.match(entry.source,/^https:/);
 }
 for(const day of ['2024-02-09','2026-12-05','2027-06-10','2027-09-16','2028-01-01'])assert.equal(chinaHoliday(day),undefined,day);
 assert.equal(chinaHolidayYears,'2022–2027');
 assert.equal(hasChinaHolidaySchedule('2027'),true);
 assert.equal(hasChinaHolidaySchedule('2028'),false);
});

test('跨天行程落在每一天的头、中间和尾，取消的不画',async()=>{
 const {calendarTrips}=await import('../Web/calendar.js');
 const state={trips:[{id:'a',title:'自驾',startDate:'2026-09-29',endDate:'2026-10-01'},{id:'b',title:'取消了',startDate:'2026-09-20',endDate:'2026-09-22',status:'cancelled'},{id:'c',title:'当天',startDate:'2026-10-05'}]};
 const spans=calendarTrips(state,['2026-09-21','2026-09-28','2026-09-29','2026-09-30','2026-10-01','2026-10-02','2026-10-05']);
 assert.deepEqual([...spans.keys()],['2026-09-29','2026-09-30','2026-10-01','2026-10-05']);
 assert.deepEqual([spans.get('2026-09-29').first,spans.get('2026-09-30').first,spans.get('2026-09-30').last,spans.get('2026-10-01').last],[true,false,false,true]);
 assert.deepEqual([spans.get('2026-10-05').first,spans.get('2026-10-05').last],[true,true]);
});
test('花销深浅按当月最高一天折算，没有花销就是零',async()=>{
 const {calendarHeat}=await import('../Web/calendar.js');
 assert.deepEqual(calendarHeat({a:0,b:25,c:100,d:-5}),{a:0,b:.5,c:1,d:0});
 assert.deepEqual(calendarHeat({a:0}),{a:0});assert.deepEqual(calendarHeat({}),{});
});

test('时间地形：一年每天各占一格，互不重叠',async()=>{
 const {dayCell,plateOf,yearDays,monthDays,rise}=await import('../Web/terrain-model.js');
 for(const [year,count] of [[2026,365],[2028,366]])for(const weekStart of [0,1])for(const columns of [3,4]){
  const days=yearDays(year);assert.equal(days.length,count);
  const spots=new Set(days.map(day=>{const p=plateOf(Number(day.slice(5,7))-1,columns),c=dayCell(day,weekStart);assert.ok(c.col<7&&c.row<6);return (p.x+c.col).toFixed(2)+','+(p.z+c.row).toFixed(2);}));
  assert.equal(spots.size,count);
 }
 assert.equal(monthDays('2028-02'),29);assert.deepEqual(dayCell('2026-09-01',1),{col:1,row:0});
 assert.equal(rise(0,100),0);assert.equal(rise(50,0),0);assert.equal(rise(100,100),1);assert.ok(rise(200,5000)>rise(100,5000));
});
test('双环：有的减欠的等于净资产，两环同一把尺',async()=>{
 const {sectionRows,foldRows,ringLayout}=await import('../Web/section-model.js');
 const account=(id,kind,cny)=>({item:{id,kind,name:id},cny,isDebt:['liability','creditCard'].includes(kind)});
 const report={accounts:[account('活期','cash',5000),account('透支','cash',-300),account('公积金','restrictedAsset',20000),account('房贷','liability',90000),account('卡','creditCard',1200),account('溢缴','creditCard',-80),account('空','cash',0)],possessions:[{item:{id:'x',name:'电脑'},value:9000},{item:{id:'y',name:'没估值'},value:0}]};
 const {above,below}=sectionRows(report),sum=rows=>rows.reduce((all,row)=>all+row.value,0);
 assert.equal(sum(above)-sum(below),5000-300+20000-90000-1200+80+9000);
 assert.deepEqual(below.map(row=>row.group).sort(),['card','loan','overdrawn']);
 const many=Array.from({length:12},(_,i)=>({id:'n'+i,label:'n'+i,value:i+1,group:'thing'})),folded=foldRows(many,7);
 assert.equal(folded.length,7);assert.equal(sum(folded),sum(many));
 const plan=ringLayout({above,below}),all=[...plan.above,...plan.below],per=all[0].whole/all[0].value;
 for(const row of all){assert.ok(Math.abs(row.whole-row.value*per)<1e-6);assert.ok(row.sweep>0&&row.sweep<=Math.max(.5,row.whole));}
 assert.ok(Math.abs(plan.below.reduce((n,row)=>n+row.whole,0)-352)<1e-6);assert.ok(plan.above.reduce((n,row)=>n+row.whole,0)<352);
 for(const side of [plan.above,plan.below]){assert.ok(Math.abs(side.reduce((n,row)=>n+row.share,0)-1)<1e-9);side.reduce((a,b)=>{assert.ok(Math.abs(a.start+a.whole-b.start)<1e-6);return b;});}
 assert.deepEqual(ringLayout({above:[],below:[]}),{above:[],below:[],up:0,down:0});
});

test('流水的河：每笔账一只箱子，同一天不重叠、不出河道',async()=>{
 const {packDay,cargoSide,cargoTop}=await import('../Web/scene-models.js');
 const rows=Array.from({length:14},(_,i)=>({id:String(i),value:(i%3?-1:1)*(i+1)*300})),top=cargoTop(rows.map(row=>row.value)),packed=packDay(rows,top);
 assert.equal(packed.length,14);for(const row of packed)assert.ok(Math.abs(row.z)+row.side/2<=2.1+1e-9);
 for(const a of packed)for(const b of packed)if(a!==b)assert.ok(Math.abs(a.z-b.z)>=(a.side+b.side)/2-1e-9||a.up+a.side<=b.up+1e-9||b.up+b.side<=a.up+1e-9);
 assert.equal(cargoSide(0,10),0);assert.ok(cargoSide(-500,1000)<cargoSide(900,1000));assert.equal(cargoSide(1000,1000),cargoSide(99999,1000));assert.equal(cargoTop([]),1);
});
test('抽屉墙：欠款凹进、余额凸出，互不占格',async()=>{
 const {drawerWall,DRAWER}=await import('../Web/scene-models.js');
 const rows=[['存','cash',5000],['透支','cash',-10],['房贷','liability',90000,1],['卡','creditCard',800,1],['溢缴','creditCard',-50,1],['零','cash',0]].map(([id,kind,cny,isDebt])=>({id,kind,cny,isDebt:Boolean(isDebt)}));
 for(const columns of [1,2,4,5]){
  const wall=drawerWall(rows,columns),by=Object.fromEntries(wall.drawers.map(row=>[row.id,row]));
  assert.equal(new Set([...wall.drawers,...wall.blanks].map(row=>row.x+','+row.y)).size,wall.rows*columns);
  assert.ok(by.存.out>0&&by.溢缴.out>0&&by.零.out===0&&by.房贷.out<by.卡.out&&by.透支.out<0&&by.房贷.out>-DRAWER.back);
  assert.ok(Math.min(by.房贷.y,by.卡.y,by.透支.y)>Math.max(by.存.y,by.溢缴.y));
 }
});
test('玻璃缸：缸宽等于分到的钱，水位等于花掉的比例；拖隔板合计不变',async()=>{
 const {budgetTanks,TANK_H,moveDivider,daysGone}=await import('../Web/scene-models.js');
 const items=[{id:'savings',label:'储蓄',amount:3000,spent:1500},{id:'essential',label:'必需',amount:2000,spent:2500,over:true},{id:'lifestyle',label:'娱乐',amount:0,spent:80,over:true}];
 const plan=budgetTanks({items,income:8000,spending:{居住:2000,餐饮:500,没见过:80},map:{居住:'essential',餐饮:'essential'}},{width:8});
 assert.deepEqual(plan.tanks.map(tank=>+tank.w.toFixed(6)),[3,2,0]);assert.ok(Math.abs(plan.spare-3)<1e-9);
 assert.ok(Math.abs(plan.tanks[0].level-TANK_H*.5)<1e-9&&Math.abs(plan.tanks[1].level-TANK_H*1.25)<1e-9);assert.equal(plan.tanks[1].layers[0].label,'居住');assert.equal(plan.tanks[2].layers.length,0);
 for(const delta of [-9999,-130,0,77,9999]){const [a,b]=moveDivider(1234.56,800,delta);assert.ok(a>=0&&b>=0&&Math.abs(a+b-2034.56)<.006);}
 assert.equal(daysGone('2026-11','2026-12-05'),null);assert.equal(daysGone('2026-12','2026-12-31'),1);
});

test('陈列台：贵的台子更高，互不重叠；购买计划不挤掉已有物品',async()=>{
 const {showroomLayout}=await import('../Web/scene-models.js');
 const items=Array.from({length:26},(_,i)=>({id:String(i),value:i*100,planned:i>20}));
 const rows=showroomLayout(items,{columns:7,limit:18});assert.equal(rows.length,18);assert.ok(rows.every(row=>!row.planned));
 assert.equal(new Set(rows.map(row=>row.x.toFixed(2)+','+row.z.toFixed(2))).size,18);
 for(let i=1;i<rows.length;i++)assert.ok(rows[i-1].h>=rows[i].h);
 for(const a of rows)for(const b of rows)if(a!==b)assert.ok(Math.abs(a.x-b.x)>=1.36||Math.abs(a.z-b.z)>=1.36);
 assert.deepEqual(showroomLayout([]),[]);assert.equal(showroomLayout([{id:'a',value:0}])[0].h,.62);
});
test('物品图标：按名字认东西，尊重自选图标，图片都在',async()=>{
 const {objectFor,accountObject,taskObject,objectOfKind}=await import('../Web/objects.js'),{existsSync}=await import('node:fs');
 const is=(name,key,extra={})=>{assert.equal(objectFor({name,...extra}),key,name);};
 is('人体工学椅','@chair');is('MacBook Pro','@laptop');is('登山靴','@boot');is('索尼相机','@camera');is('索尼运动相机','@videocam');is('不认识的东西','@box');is('椅子','@phone',{displayIcon:'phone'});is('手机壳','@power');
 assert.equal(accountObject('creditCard'),'card');assert.equal(accountObject('liability','住房贷款'),'house');
 const source=(await import('node:fs')).readFileSync(new URL('../Web/objects.js',import.meta.url),'utf8'),named=[...source.slice(source.indexOf('const NAMES'),source.indexOf('const KINDS')).matchAll(/^\s*\[|\['([a-zA-Z0-9]+)',\//g)].map(m=>m[1]).filter(Boolean).map(key=>'@'+key);assert.ok(named.length>80);
 const {deviceObject,rarityOf}=await import('../Web/objects.js');assert.equal(rarityOf({purchasePrice:8600}),'epic');assert.equal(rarityOf({}),'common');
 const keys=[...named,...['internet','router','switch','ap','firewall','nas','server','pc','phone','camera','tv','printer','iot','other'].map(kind=>deviceObject(kind)),deviceObject('pc','书房主机'),'camera','box','card','house','bank','coin','lock','receipt','moneybag','pill',taskObject('没有这个'),taskObject('travel'),...['device','memory','router','speaker','accessory','home','book','target'].map(objectOfKind)];
 for(const key of keys)assert.ok(existsSync(new URL(key.startsWith('@')?`../Web/props/${key.slice(1)}.webp`:`../Web/objects/${key}.webp`,import.meta.url)),key);
});

test('助手：斜杠指令按字筛选；占比条只比同类金额',async()=>{
 const {matchCommands,rowShares}=await import('../Web/finance-assistant.js');
 assert.equal(matchCommands('午餐 36').length,0);assert.equal(matchCommands('/').length,10);assert.deepEqual(matchCommands('/旅行').map(row=>row.label),['旅行计划']);assert.equal(matchCommands('/没有这个').length,0);
 assert.deepEqual(rowShares([{value:'¥1,200.00'},{value:'¥300.00'},{value:'¥1.00'}]),[100,25,2]);
 assert.deepEqual(rowShares([{value:'¥25.00',date:'2026-12-28'},{value:'¥68.00',date:'2027-01-08'}]),[0,0]);
 assert.deepEqual(rowShares([{value:'3 本'},{value:'5 本'}]),[0,0]);assert.deepEqual(rowShares([{value:'¥9.00'}]),[0]);
});

test('calendar ink stays legible throughout both spending ramps and on special dates', async () => {
  const {tileInks}=await import('../Web/scene-tones.js');
  const {blend,hex}=await import('../Web/relief.js');
  function luminance(rgb) {
    const [r,g,b]=rgb.map(v=>v<=0.04045 ? v/12.92 : ((v+0.055)/1.055)**2.4);
    return 0.2126*r+0.7152*g+0.0722*b;
  }
  for(const ramp of [
    ['#46464b','#77777e','#b4b4bb','#ffffff'],
    ['#e3e3e7','#b2b2b9','#6c6c74','#1f1f23']
  ]) {
    const colors=ramp.map(hex);
    const samples=Array.from({length:101},(_,i)=>blend(colors,i/100));
    samples.push(...['#24262c','#ff7a2e','#6c6c74','#9a9aa2','#f0641c'].map(hex));
    for(const bg of samples)for(const enhanced of [false,true]){
      for(const ink of Object.values(tileInks(bg,enhanced))){
        const a=luminance(bg)+.05, b=luminance(hex(ink))+.05;
        assert.ok(Math.max(a/b,b/a)>=4.5,ink+' on '+bg);
      }
    }
  }
});

test('月份窗口按年月限制可选区间，空值不替换账本已存的选择', async()=>{
  const {monthRange}=await import('../Web/month-picker.js');
  const input={value:'',min:'2025-06',max:'2027-03'};
  assert.equal(monthRange(input,'2024-12').year,2025);
  assert.equal(monthRange(input,'2028-02').year,2027);
  assert.equal(monthRange({...input,value:'2026-11'},'2025-06').year,2026);
  assert.equal(monthRange({...input,value:'2026-13'},'2025-06').current,'');
  assert.equal(input.value,'');
});

test('月份选择保留原生控件，在不支持的浏览器下支持动态字段、跨年和取消', async()=>{
  const {JSDOM}=await import('jsdom');
  const {installMonthPicker}=await import('../Web/month-picker.js');
  const {window}=new JSDOM('<input id="log-month-filter" type="month" value="2026-10">');
  const doc=window.document,find=selector=>doc.querySelector(selector);
  const input=find('#log-month-filter');
  try{
    installMonthPicker(doc);
    assert.equal(find('#month-chooser'),null);
    // 模拟不识别 month 类型的桌面浏览器。原有 HTML 属性仍然是 month。
    const proto=window.HTMLInputElement.prototype;
    const prop=Object.getOwnPropertyDescriptor(proto,'type');
    Object.defineProperty(proto,'type',{...prop,get(){
      return this.getAttribute('type')==='month'?'text':prop.get.call(this);
    }});
    window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
    window.HTMLDialogElement.prototype.close=function(){
      this.open=false;
      this.dispatchEvent(new window.Event('close'));
    };
    installMonthPicker(doc);
    let changes=0;
    input.onchange=()=>changes++;
    input.click();
    const dialog=find('#month-chooser');
    assert(dialog.open);
    assert.equal(find('[data-pick-month="2026-10"]').getAttribute('aria-pressed'),'true');
    find('[data-move-year="1"]').click();
    find('[data-month-close]').click();
    assert.equal(input.value,'2026-10');
    assert.equal(changes,0);
    input.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Enter',bubbles:true}));
    find('[data-move-year="-1"]').click();
    find('[data-pick-month="2025-05"]').click();
    assert.equal(input.value,'2025-05');
    assert.equal(changes,1);
    input.click();
    find('[data-month-reset]').click();
    assert.equal(input.value,'');
    assert.equal(changes,2);

    const dynamic=doc.createElement('input');
    dynamic.type='month';
    dynamic.min='2025-05';
    dynamic.max='2025-07';
    dynamic.required=true;
    doc.body.append(dynamic);
    dynamic.click();
    assert(find('[data-month-reset]').hidden);
    assert(find('[data-pick-month="2025-04"]').disabled);
    assert(find('[data-pick-month="2025-08"]').disabled);
    assert.equal(dialog.querySelectorAll('[data-pick-month]:enabled').length,3);
    find('[data-pick-month="2025-06"]').click();
    assert.equal(dynamic.value,'2025-06');
    assert.equal(dynamic.getAttribute('aria-expanded'),'false');
    assert.equal(changes,2);
  }finally{window.close();}
});

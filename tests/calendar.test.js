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

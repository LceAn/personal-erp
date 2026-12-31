import test from 'node:test';
import assert from 'node:assert/strict';
import { ACHIEVEMENTS, ACHIEVEMENT_CATEGORIES, TIERS, achievementReport, levelOf } from '../Web/achievements.js';
import { seededState } from '../Web/model.js';

const CASH = 'cmb_debit';
const now = new Date('2026-12-08T10:00:00+08:00');
const at = (day) => `${day}T10:00:00+08:00`;

function entry(id, amount) {
  return { id: `e-${id}`, accountID: CASH, monetaryDelta: amount, note: '测试' };
}
function logOn(id, day, amount = -10, extra = {}) {
  return { id, occurredAt: at(day), kind: 'expense', title: '测试支出', memo: '备注', category: '餐饮', entries: [entry(id, amount)], ...extra };
}
function stateWith(patch = {}) {
  return { ...seededState(), logs: [], monthlyBudgets: [], investments: [], ...patch };
}

test('achievement catalogue is internally consistent', () => {
  const ids = new Set();
  const categories = new Set(ACHIEVEMENT_CATEGORIES.map((row) => row.id));
  for (const item of ACHIEVEMENTS) {
    assert.ok(!ids.has(item.id), `成就 id 重复：${item.id}`);
    ids.add(item.id);
    assert.ok(categories.has(item.category), `未知分类：${item.id} -> ${item.category}`);
    assert.ok(TIERS[item.tier], `未知难度：${item.id} -> ${item.tier}`);
    assert.ok(Number(item.target) > 0, `达标线必须为正：${item.id}`);
    assert.equal(typeof item.value, 'function', `缺少指标函数：${item.id}`);
  }
  assert.ok(ACHIEVEMENTS.length >= 30, '成就数量应足够覆盖各域');
});

test('连续记账按自然日计算，中断即归零', () => {
  const logs = ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07', '2026-11-20']
    .map((day, index) => logOn(`l${index}`, day));
  const report = achievementReport(stateWith({ logs }), now);
  assert.equal(report.context.longestStreak, 7);
  assert.equal(report.context.longestEnd, '2026-11-07');
  assert.equal(report.items.find((item) => item.id === 'habit.streak7').unlocked, true);
  assert.equal(report.items.find((item) => item.id === 'habit.streak30').unlocked, false);
});

test('预算型成就只在“有预算且没超支”的月份累计', () => {
  const logs = [
    logOn('a', '2026-10-05', -800),
    logOn('b', '2026-10-20', -300),
    logOn('c', '2026-09-10', -2000),
  ];
  const monthlyBudgets = [
    { id: 'budget-2026-10', month: '2026-10', totalBudget: 1500 },
    { id: 'budget-2026-09', month: '2026-09', totalBudget: 1000 },
  ];
  const report = achievementReport(stateWith({ logs, monthlyBudgets }), now);
  assert.equal(report.context.budgetMonths, 2);
  assert.equal(report.context.budgetKept, 1, '10 月 1,100 未超 1,500 计入，9 月 2,000 超 1,000 不计入');
});

test('储蓄率如实保留负值，进度不会因为负数变成正分', () => {
  const logs = [
    { id: 'in', occurredAt: at('2026-11-01'), kind: 'income', title: '工资', memo: '', category: '工资', entries: [{ id: 'ei', accountID: CASH, monetaryDelta: 10000, note: '' }] },
    logOn('out', '2026-11-10', -13000),
  ];
  const report = achievementReport(stateWith({ logs }), now);
  const saving = report.items.find((item) => item.id === 'cashflow.saving');
  assert.ok(report.context.latestSavingRate < 0, '储蓄率应为负数');
  assert.equal(saving.percent, 0);
  assert.equal(saving.unlocked, false);
});

test('负债率类成就在没有资产时不判达标，避免空账本拿满分', () => {
  const empty = { ...seededState(), accounts: [], possessions: [], logs: [], investments: [], monthlyBudgets: [] };
  const report = achievementReport(empty, now);
  const debt = report.items.find((item) => item.id === 'asset.debt50');
  assert.equal(debt.applicable, false);
  assert.equal(debt.unlocked, false);
  assert.equal(debt.percent, 0);
});

test('等级门槛单调递增，且 0 分从第一级起步', () => {
  assert.equal(levelOf(0).index, 1);
  assert.equal(levelOf(0).label, '起步');
  const points = [0, 120, 260, 460, 700];
  const indexes = points.map((value) => levelOf(value).index);
  assert.deepEqual(indexes, [1, 2, 3, 4, 5]);
  assert.equal(levelOf(795).next, null, '最高分时没有下一级');
});

test('报告的分类汇总与总分自洽', () => {
  const report = achievementReport(stateWith({ logs: [logOn('x', '2026-11-02')] }), now);
  const sum = report.categories.flatMap((category) => category.items);
  assert.equal(sum.length, report.total);
  assert.equal(sum.filter((item) => item.unlocked).length, report.unlockedCount);
  assert.equal(sum.filter((item) => item.unlocked).reduce((total, item) => total + item.points, 0), report.points);
  assert.ok(report.points <= report.maxPoints);
});

test('consecutive-record medals keep the first milestone date when the streak continues',()=>{
  const logs=Array.from({length:30},(_,i)=>logOn('streak'+i,'2026-11-'+String(i+1).padStart(2,'0')));
  const report=achievementReport(stateWith({logs}),now);
  assert.equal(report.items.find(item=>item.id==='habit.streak7').achievedAt,'2026-11-07');
  assert.equal(report.items.find(item=>item.id==='habit.streak30').achievedAt,'2026-11-30');
});

test('a locked medal with a near-complete metric displays below 100 percent',()=>{
  const logs=Array.from({length:999},(_,i)=>logOn('entry'+i,'2026-11-07'));
  const item=achievementReport(stateWith({logs}),now).items.find(row=>row.id==='habit.thousand');
  assert.equal(item.unlocked,false);
  assert.equal(item.percent,99);
});
import { applyRecord } from '../Web/model.js';
import { MEDAL_DIES, medalLibrary } from '../Web/medal-art.js';
import { achievementsHTML, achievementDetailHTML, achievementGalleryHTML } from '../Web/achievement-view.js';

test('每项勋章都有独立图案和对应的入口，过滤不改变报告和账本',()=>{
  const state=stateWith({logs:[logOn('a','2026-11-01')]}), before=JSON.stringify(state);
  const report=achievementReport(state,now), svg=medalLibrary(report.items);
  assert.equal(new Set(report.items.map(item=>MEDAL_DIES[item.id])).size,report.total);
  for(const item of report.items){
    assert.ok(MEDAL_DIES[item.id]);
    assert.ok(svg.includes('id="aw-'+item.id.replace('.','-')+'"'));
    assert.match(achievementDetailHTML(state,item.id,now,report),/href="#[^"]+" data-ac-destination/);
  }
  assert.doesNotMatch(svg,/undefined|NaN/);
  assert.equal(achievementGalleryHTML(report,{category:'life',query:'通关',tier:'bronze'}).count,1);
  assert.equal(achievementGalleryHTML(report,{query:'通关',status:'earned'}).count,0);
  assert.doesNotMatch(achievementsHTML(state,now,{report,query:'"><img src=x>',showNear:false}),/<img src=x>|class="ac-goals"/);
  assert.match(achievementsHTML(state,now,{report,pin:'habit.first'}),/class="ac-pin"/);
  assert.equal(JSON.stringify(state),before);
});

test('真实录入的持仓可解锁，未定价不计覆盖率，持仓快照不重复计净值',()=>{
  let s=stateWith({accounts:[],possessions:[]});
  s=applyRecord(s,{recordType:'holding',title:'已定价',quantity:36,costPrice:4,currentPrice:5});
  let r=achievementReport(s,now);
  assert.equal(r.context.holdingCount,1);
  assert.equal(r.context.priceCoverage,100);
  assert.ok(r.items.find(i=>i.id==='invest.first').unlocked);
  assert.equal(r.items.find(i=>i.id==='asset.debt50').unlocked,false);
  s=applyRecord(s,{recordType:'holding',title:'仅登记成本',quantity:36,costPrice:4});
  r=achievementReport(s,now);
  assert.equal(r.context.priceCoverage,50);
  assert.equal(r.items.find(i=>i.id==='invest.priced').unlocked,false);
  assert.equal(r.context.netWorth,0);
});

test('未结束的预算月、无流水月份、未来流水、重复月份均不会被提前算作达标',()=>{
  const logs=[logOn('a','2026-10-01'),logOn('b','2026-12-07'),logOn('c','2026-12-09'),logOn('d','2027-01-01')];
  const monthlyBudgets=['2026-10','2026-10','2026-11','2026-12','2027-01'].map(month=>({month,totalBudget:100}));
  const report=achievementReport(stateWith({logs,monthlyBudgets}),now);
  assert.equal(report.context.budgetMonths,4);
  assert.equal(report.context.budgetKept,1);
  assert.equal(report.context.logCount,2);
  assert.equal(report.items.find(i=>i.id==='cashflow.buffer3').applicable,false);
  assert.equal(report.items.find(i=>i.id==='habit.memo').applicable,false);
});

test('按账本时区跨月，扣除退款，并排除收入空白月',()=>{
  const logs=[logOn('a','2026-11-30',100,{kind:'income'}),logOn('b','2026-11-30',-88),
    logOn('c','2026-11-30',10,{kind:'purchaseRefund'}),logOn('d','2026-11-30',-55,{occurredAt:'2026-11-30T16:00:00Z'})];
  const r=achievementReport(stateWith({logs}),new Date('2026-11-30T16:03:00Z'));
  assert.equal(r.context.months[0].key,'2026-11');
  assert.equal(r.context.latestSavingRate,22);
  assert.equal(r.context.savingStreak,1);
  assert.equal(r.context.currentStreak,2);
});

test('生活目标按完成状态计数，归档完成记录依旧有效，估计数与草稿不计',()=>{
  const state=stateWith({
    movies:[{status:'wishlist'},{status:'archived',archivedFrom:'watched',watchedAt:'2026-10-12'}],
    books:[{status:'planned'},{status:'completed',finishedAt:'2026-11-11'},{status:'completed',finishedAt:'2027-02-01'}],
    trips:[{status:'booked'},{status:'planned'},{status:'cancelled'},{status:'completed',startDate:'2026-10-19'}],
    visions:[{status:'completed',completedAt:'2026-12-01'}],
    games:[{status:'backlog'},{status:'completed',finishedAt:'2026-01-18'}],
    insurancePolicies:[{status:'active',expiresAt:'2026-11-30'},{status:'active',effectiveAt:'2027-01-01'}],
    payrollStatements:[{month:'2026-11',netCash:10,netStatus:'recorded'},{month:'2026-12',netCash:10,netStatus:'estimated'}],
    socialSecurity:[{month:'2026-10',status:'draft'},{month:'2026-11',status:'paid'}],
    healthRecords:['2026-01-01','2026-01-01','2026-11-01','2026-12-04'].map(date=>({date})),
    annualReviews:[{wins:''},{wins:'读了一本书'}],
    networkDevices:[{id:'a'},{id:'b',parentID:'a'},{id:'c',parentID:'a',status:'retired'},{id:'d',parentID:'gone'}],
  });
  const {context:c,items}=achievementReport(state,now);
  assert.deepEqual([c.mediaCount,c.tripCount,c.fulfilled,c.completedGames,c.insuranceCount,c.payrollMonths,c.socialMonths,c.reviewCount,c.connectedCount],[2,1,1,1,0,1,1,1,1]);
  assert.equal(items.find(i=>i.id==='family.health').achievedAt,'2026-12-04');
  assert.equal(items.find(i=>i.id==='life.books').achievedAt,'2026-11-11');
});

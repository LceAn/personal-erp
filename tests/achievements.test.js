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

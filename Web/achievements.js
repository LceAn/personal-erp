// 成就系统：所有指标都从既有档案推导——不新增录入、不写回账本、不引入新字段。
// 设计原则：
//   1) 只奖"持续做对的事"，不奖"数字大小"（规模类只用台阶，避免攀比）；
//   2) 每项都能一句话解释清楚"为什么值得"；
//   3) 失败不惩罚，没达成的就是目标，进度条只做提示。
import { financeDay } from './recurrence.js?v=20261209.8';
import { monthlyStats, roundMoney, totals } from './model.js?v=20261209.8';

const DAY = 86400000;
const num = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);
const list = (value) => (Array.isArray(value) ? value : []);
const clamp01 = (value) => Math.max(0, Math.min(1, value));
const monthKeyOf = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

export const TIERS = {
  bronze: { id: 'bronze', label: '铜', points: 10 },
  silver: { id: 'silver', label: '银', points: 25 },
  gold: { id: 'gold', label: '金', points: 60 },
};

export const LEVELS = [
  { min: 0, label: '起步', note: '账本刚翻开，先把第一笔记下来' },
  { min: 100, label: '记账人', note: '记账正在变成习惯' },
  { min: 250, label: '理财者', note: '开始看得懂收支结构' },
  { min: 450, label: '规划师', note: '收支有节奏，风险有缓冲' },
  { min: 650, label: '掌舵人', note: '长期主义：账、钱、生活都在自己手里' },
];

export const ACHIEVEMENT_CATEGORIES = [
  { id: 'habit', label: '记账习惯', icon: 'repeat', blurb: '愿不愿意记、记得全不全' },
  { id: 'cashflow', label: '现金流', icon: 'wallet', blurb: '每月结余、预算与缓冲' },
  { id: 'asset', label: '资产与负债', icon: 'shield', blurb: '净资产台阶、负债率与结构' },
  { id: 'invest', label: '投资理财', icon: 'trend', blurb: '持仓规模与估值习惯' },
  { id: 'life', label: '生活档案', icon: 'compass', blurb: '兴趣、实物、看过与走过' },
  { id: 'family', label: '家庭与保障', icon: 'home', blurb: '保险、社保与工资单' },
  { id: 'data', label: '数据完整', icon: 'archive', blurb: '账户、账期与分类覆盖' },
];

/**
 * 指标目录。写法约定：
 *   value(ctx)      → 当前指标值（数字）
 *   target          → 达标线
 *   inverse: true   → 值越小越好（如负债率），达标条件为 value ≤ target
 *   requires(ctx)   → 数据不足时不判达标，避免"没有房贷"被算成"零负债高手"
 *   at(ctx)         → 可推导的达成日期（能推就推，推不出留空）
 */
export const ACHIEVEMENTS = [
  // ── 记账习惯 ──────────────────────────────────────────────
  { id: 'habit.first', category: 'habit', tier: 'bronze', name: '开张', note: '记下第一笔，账本从零到一。', label: '记账笔数', unit: '笔', target: 1, value: (c) => c.logCount, at: (c) => c.firstLogDay },
  { id: 'habit.streak7', category: 'habit', tier: 'bronze', name: '一周不断', note: '连续 7 天都有记录，习惯开始成形。', label: '最长连续记账', unit: '天', target: 7, value: (c) => c.longestStreak, at: (c) => c.streakMilestones[7] },
  { id: 'habit.streak30', category: 'habit', tier: 'silver', name: '月更不辍', note: '连续 30 天记账，账本成了日常。', label: '最长连续记账', unit: '天', target: 30, value: (c) => c.longestStreak, at: (c) => c.streakMilestones[30] },
  { id: 'habit.thousand', category: 'habit', tier: 'silver', name: '千笔账房', note: '一千笔真实流水，够看清一整年的生活。', label: '记账笔数', unit: '笔', target: 1000, value: (c) => c.logCount, at: (c) => c.nthLogDay(1000) },
  { id: 'habit.memo', category: 'habit', tier: 'silver', name: '笔笔有据', note: '近 300 笔里八成有备注，回看不用猜。', label: '备注覆盖率', unit: '%', target: 80, value: (c) => c.memoCoverage },

  // ── 现金流 ────────────────────────────────────────────────
  { id: 'cashflow.saving', category: 'cashflow', tier: 'bronze', name: '存得下', note: '最近一个有收入的完整月，结余占到两成。', label: '储蓄率', unit: '%', target: 20, value: (c) => c.latestSavingRate, guide: '先补齐当月收入，结余占比会自动算出来' },
  { id: 'cashflow.saving3', category: 'cashflow', tier: 'silver', name: '三月有余', note: '连续 3 个月储蓄率都过两成，不是偶尔省一次。', label: '连续达标月', unit: '个月', target: 3, value: (c) => c.savingStreak, guide: '连续三个月把结余留到两成以上，比某个月省一大笔更算数' },
  { id: 'cashflow.budget', category: 'cashflow', tier: 'bronze', name: '预算在手', note: '给 6 个月定过预算，花钱前先有数。', label: '已设预算月份', unit: '个月', target: 6, value: (c) => c.budgetMonths, guide: '去「月度预算」给下个月定一个支出上限' },
  { id: 'cashflow.noOver', category: 'cashflow', tier: 'silver', name: '不失手', note: '3 个有预算的完整月，实际支出都没超。', label: '未超支的预算月', unit: '个月', target: 3, value: (c) => c.budgetKept, guide: '预算定好后，让实际支出落在额度内' },
  { id: 'cashflow.buffer3', category: 'cashflow', tier: 'gold', name: '三月缓冲', note: '可动用现金能覆盖 3 个月平均支出，遇事不慌。', label: '应急金可覆盖', unit: '个月', target: 3, value: (c) => c.bufferMonths, guide: '可动用现金 ÷ 近 3 个月平均支出 ≥ 3' },

  // ── 资产与负债 ─────────────────────────────────────────────
  { id: 'asset.positive', category: 'asset', tier: 'bronze', name: '由负转正', note: '净资产跨过 0，欠的比有的少了。', label: '净资产', unit: '', target: 1, targetLabel: '≥ ¥1', value: (c) => c.netWorth, format: 'money', guide: '核对负债账户余额，或把房产等固定资产登记进「实物资产」' },
  { id: 'asset.net100k', category: 'asset', tier: 'silver', name: '十万台阶', note: '净资产站上 10 万，第一个真正的台阶。', label: '净资产', unit: '', target: 100000, value: (c) => c.netWorth, format: 'money', guide: '先还高息负债，再靠稳定结余慢慢往上走' },
  { id: 'asset.net500k', category: 'asset', tier: 'gold', name: '五十万', note: '净资产过了 50 万，复利开始有感觉。', label: '净资产', unit: '', target: 500000, value: (c) => c.netWorth, format: 'money', guide: '长期积累 + 复利，不必为了数字冒险' },
  { id: 'asset.debt50', category: 'asset', tier: 'silver', name: '轻装上阵', note: '总负债不超过总资产的一半。', label: '负债率', unit: '%', target: 50, inverse: true, requires: (c) => c.assetTotal > 0, value: (c) => c.debtRatio, guide: '总负债 ÷ 总资产 ≤ 50%，优先降高息负债' },
  { id: 'asset.spread', category: 'asset', tier: 'silver', name: '分散持有', note: '现金、受限资产、实物或投资里，至少 3 类各占 5% 以上。', label: '占比够的资产类别', unit: '类', target: 3, value: (c) => c.spreadCount, guide: '让现金、受限资产、实物、投资里至少 3 类各占 5% 以上' },

  // ── 投资理财 ──────────────────────────────────────────────
  { id: 'invest.first', category: 'invest', tier: 'bronze', name: '第一笔', note: '有了第一笔持仓，开始让钱也上班。', label: '持仓标的', unit: '个', target: 1, value: (c) => c.holdingCount, guide: '在「投资理财」登记第一笔持仓' },
  { id: 'invest.ten', category: 'invest', tier: 'silver', name: '组合成型', note: '10 个以上持仓，不再是单点押注。', label: '持仓标的', unit: '个', target: 10, value: (c) => c.holdingCount, guide: '持仓到 10 个标的，分散单点风险' },
  { id: 'invest.priced', category: 'invest', tier: 'gold', name: '定期体检', note: '八成持仓有价格，浮盈浮亏才算得准。', label: '有价格的持仓', unit: '%', target: 80, requires: (c) => c.holdingCount > 0, value: (c) => c.priceCoverage, guide: '给持仓补上价格，才能算准浮盈浮亏' },

  // ── 生活档案 ──────────────────────────────────────────────
  { id: 'life.hobby1', category: 'life', tier: 'bronze', name: '有所热爱', note: '给一件喜欢的事建了档。', label: '兴趣项目', unit: '个', target: 1, value: (c) => c.hobbyCount },
  { id: 'life.hobby3', category: 'life', tier: 'bronze', name: '三样热爱', note: '三件愿意持续投入的事。', label: '兴趣项目', unit: '个', target: 3, value: (c) => c.hobbyCount },
  { id: 'life.pass', category: 'life', tier: 'silver', name: '划卡', note: '次卡累计核销 5 次，买过就真的去用。', label: '次卡核销', unit: '次', target: 5, value: (c) => c.passUsed, guide: '在「兴趣爱好」的次卡上点「用掉一次」就会累加' },
  { id: 'life.skill', category: 'life', tier: 'silver', name: '点亮', note: '点亮 5 项技能：会什么，自己说了算。', label: '已点亮技能', unit: '项', target: 5, value: (c) => c.litSkills, guide: '在兴趣卡片上点一下泳姿或技能，点亮即计数' },
  { id: 'life.gear', category: 'life', tier: 'bronze', name: '装备在身', note: '角色档案里 3 个装备位有内容。', label: '已设置装备位', unit: '个', target: 3, value: (c) => c.gearFilled, guide: '去「角色档案」填上帽子、手表、背包等装备位' },
  { id: 'life.possessions', category: 'life', tier: 'silver', name: '物有所归', note: '50 件东西登记在册，找得到、算得清。', label: '实物登记', unit: '件', target: 50, value: (c) => c.possessionCount },
  { id: 'life.media', category: 'life', tier: 'silver', name: '看过读过', note: '影视与书籍合计 50 部/本。', label: '影视 + 书籍', unit: '部', target: 50, value: (c) => c.mediaCount },
  { id: 'life.trip', category: 'life', tier: 'bronze', name: '走过', note: '3 段旅程留了档，去过哪、花了多少都有据。', label: '旅行记录', unit: '段', target: 3, value: (c) => c.tripCount },

  // ── 家庭与保障 ─────────────────────────────────────────────
  { id: 'family.insurance', category: 'family', tier: 'bronze', name: '有保无患', note: '至少一张保单在册，风险有兜底。', label: '保单', unit: '张', target: 1, value: (c) => c.insuranceCount, guide: '在「保险中心」登记一张保单' },
  { id: 'family.social', category: 'family', tier: 'silver', name: '社保在册', note: '12 个月的社保缴费记录，年限看得见。', label: '社保缴费月数', unit: '个月', target: 12, value: (c) => c.socialMonths },
  { id: 'family.payroll', category: 'family', tier: 'silver', name: '工资单成册', note: '12 个月工资单，实发与扣缴对得上。', label: '工资单月数', unit: '个月', target: 12, value: (c) => c.payrollMonths },
  { id: 'family.vehicle', category: 'family', tier: 'bronze', name: '车辆在档', note: '有车就有账：保险、保养、油费都能归位。', label: '车辆档案', unit: '辆', target: 1, value: (c) => c.vehicleCount },

  // ── 数据完整 ──────────────────────────────────────────────
  { id: 'data.accounts', category: 'data', tier: 'bronze', name: '账户齐全', note: '现金、信用、负债、受限四类账户都建了。', label: '已覆盖账户类型', unit: '类', target: 4, value: (c) => c.accountCoverage },
  { id: 'data.year', category: 'data', tier: 'silver', name: '一年账', note: '12 个自然月都有流水，年度对比才成立。', label: '有流水的月份', unit: '个月', target: 12, value: (c) => c.logMonthCount },
  { id: 'data.categories', category: 'data', tier: 'silver', name: '分类丰富', note: '用过 10 个支出分类，分析才看得懂钱去哪了。', label: '支出分类', unit: '类', target: 10, value: (c) => c.expenseCategoryCount, guide: '把「其他」分类的流水改成更具体的分类' },
  { id: 'data.valuation', category: 'data', tier: 'gold', name: '估值更新', note: '10 件实物做过重新估值，账面价值不是老数字。', label: '有估值记录的实物', unit: '件', target: 10, value: (c) => c.valuedPossessions, guide: '在实物资产里给常用物品重新估值' },
];

function monthStats(state, key) {
  if (!/^\d{4}-\d{2}$/.test(String(key))) return { income: 0, expense: 0 };
  const [year, month] = String(key).split('-').map(Number);
  try {
    const stats = monthlyStats(state, new Date(year, month - 1, 1));
    return { income: roundMoney(num(stats.income)), expense: roundMoney(num(stats.expense)) };
  } catch {
    return { income: 0, expense: 0 };
  }
}

function buildContext(state, now) {
  const logs = list(state.logs);
  const days = new Set();
  for (const item of logs) {
    const day = financeDay(item.occurredAt);
    if (day) days.add(day);
  }
  const dayList = [...days].sort();

  // 最长连续记账：相邻两天日期差正好 1 天
  let longestStreak = 0;
  let longestEnd = '';
  let run = 0;
  const streakMilestones={};
  let previous = '';
  for (const day of dayList) {
    run = previous && Date.parse(day) - Date.parse(previous) === DAY ? run + 1 : 1;
    if((run===7||run===30)&&!streakMilestones[run])streakMilestones[run]=day;
    if (run > longestStreak) { longestStreak = run; longestEnd = day; }
    previous = day;
  }

  // 当前连续：从今天（今天没记就从昨天）往回数
  let currentStreak = 0;
  if (dayList.length) {
    const today = financeDay(now);
    let cursor = days.has(today) ? today : financeDay(new Date(Date.parse(`${today}T12:00:00Z`) - DAY));
    while (days.has(cursor)) {
      currentStreak += 1;
      cursor = financeDay(new Date(Date.parse(`${cursor}T12:00:00Z`) - DAY));
    }
  }

  // 近 18 个完整月（不算当月，避免半个月被当成低储蓄）
  const months = [];
  const base = new Date(now.getFullYear(), now.getMonth(), 1);
  for (let index = 1; index <= 18; index += 1) {
    const date = new Date(base.getFullYear(), base.getMonth() - index, 1);
    const key = monthKeyOf(date);
    const stats = monthStats(state, key);
    months.push({ key, income: stats.income, expense: stats.expense, rate: stats.income > 0 ? (stats.income - stats.expense) / stats.income : null });
  }
  const latestWithIncome = months.find((row) => row.rate !== null);
  let savingStreak = 0;
  for (const row of months) {
    if (row.rate === null || row.rate < 0.2) break;
    savingStreak += 1;
  }

  // 预算：设过多少个月、其中多少个月没超支
  const budgets = list(state.monthlyBudgets).filter((budget) => /^\d{4}-\d{2}$/.test(String(budget.month || '')));
  let budgetKept = 0;
  for (const budget of budgets) {
    const total = num(budget.totalBudget);
    if (total <= 0) continue;
    if (monthStats(state, budget.month).expense <= total) budgetKept += 1;
  }

  let summary = { liquidAssets: 0, restrictedAssets: 0, fixedAssets: 0, totalLiabilities: 0, trueNetWorth: 0, totalDebtRatio: 0 };
  try { summary = { ...summary, ...totals(state) }; } catch { /* 数据不全时按 0 处理，不阻断整页 */ }

  const investments = list(state.investments);
  const investmentValueOf = (item) => {
    const market = item?.marketValue != null ? num(item.marketValue) : item?.value != null ? num(item.value) : num(item?.price) * num(item?.shares);
    return market > 0 ? market : 0;
  };
  const investValue = investments.reduce((sum, item) => sum + investmentValueOf(item), 0);
  const holdings = investments.filter((item) => num(item?.shares) > 0 || item?.marketValue != null || item?.price != null);
  const pricedHoldings = holdings.filter((item) => num(item?.price) > 0).length;

  const assetParts = [summary.liquidAssets, summary.restrictedAssets, summary.fixedAssets, investValue].map((value) => Math.max(0, num(value)));
  const assetTotal = assetParts.reduce((sum, value) => sum + value, 0);
  const spreadCount = assetTotal > 0 ? assetParts.filter((value) => value / assetTotal >= 0.05).length : 0;

  const expenseMonths = months.map((row) => row.expense).filter((value) => value > 0).slice(0, 3);
  const averageExpense = expenseMonths.length ? expenseMonths.reduce((sum, value) => sum + value, 0) / expenseMonths.length : 0;
  const bufferMonths = averageExpense > 0 ? Math.max(0, num(summary.liquidAssets)) / averageExpense : 0;

  // 备注覆盖率：只回看近 300 笔，避免早期空备注拖累永远无法翻身
  const recentLogs = [...logs].sort((a, b) => String(b.occurredAt || '').localeCompare(String(a.occurredAt || ''))).slice(0, 300);
  const memoCoverage = recentLogs.length ? (recentLogs.filter((item) => String(item.memo || '').trim()).length / recentLogs.length) * 100 : 0;

  const expenseCategories = new Set();
  for (const item of logs) {
    const label = String(item.category || '').trim();
    if (item.kind === 'expense' && label && label !== '其他') expenseCategories.add(label);
  }
  const logMonths = new Set(dayList.map((day) => day.slice(0, 7)));

  const accountKinds = new Set(list(state.accounts).map((item) => item?.kind).filter(Boolean));
  const accountCoverage = ['cash', 'creditCard', 'liability', 'restrictedAsset'].filter((kind) => accountKinds.has(kind)).length;

  const hobbies = list(state.hobbies);
  const passUsed = hobbies.reduce((sum, hobby) => sum + list(hobby.passes).reduce((inner, pass) => inner + num(pass.used), 0), 0);
  const litSkills = hobbies.reduce((sum, hobby) => sum + list(hobby.skills).filter((skill) => num(skill.level) > 0).length, 0);
  const equipment = state.character && state.character.equipment ? Object.values(state.character.equipment) : [];
  const gearFilled = equipment.filter((item) => item && String(item.name || '').trim()).length;

  const possessions = list(state.possessions);
  const chronological = logs
    .filter((item) => financeDay(item.occurredAt))
    .sort((a, b) => String(a.occurredAt).localeCompare(String(b.occurredAt)));

  return {
    now,
    logCount: logs.length,
    firstLogDay: chronological.length ? financeDay(chronological[0].occurredAt) : '',
    nthLogDay: (n) => (chronological.length >= n ? financeDay(chronological[n - 1].occurredAt) : ''),
    longestStreak,
    longestEnd,
    streakMilestones,
    currentStreak,
    months,
    latestSavingRate: latestWithIncome ? latestWithIncome.rate * 100 : 0,
    savingStreak,
    budgetMonths: budgets.length,
    budgetKept,
    bufferMonths,
    memoCoverage,
    expenseCategoryCount: expenseCategories.size,
    logMonthCount: logMonths.size,
    accountCoverage,
    netWorth: num(summary.trueNetWorth),
    assetTotal,
    debtRatio: num(summary.totalDebtRatio) * 100,
    spreadCount,
    holdingCount: holdings.length,
    priceCoverage: holdings.length ? (pricedHoldings / holdings.length) * 100 : 0,
    hobbyCount: hobbies.length,
    passUsed,
    litSkills,
    gearFilled,
    possessionCount: possessions.length,
    mediaCount: list(state.movies).length + list(state.books).length,
    tripCount: list(state.trips).length,
    insuranceCount: list(state.insurancePolicies).length,
    socialMonths: new Set(list(state.socialSecurity).map((row) => row.month).filter(Boolean)).size,
    payrollMonths: new Set(list(state.payrollStatements).map((row) => row.month).filter(Boolean)).size,
    vehicleCount: list(state.vehicles).length,
    valuedPossessions: possessions.filter((item) => list(item.valuations).length > 0).length,
  };
}

function progressOf(definition, value) {
  if (!Number.isFinite(value)) return 0;
  if (definition.inverse) return value <= definition.target ? 1 : clamp01(definition.target / Math.max(value, 0.0001));
  return clamp01(definition.target > 0 ? value / definition.target : 0);
}

export function levelOf(points) {
  let index = 0;
  LEVELS.forEach((level, position) => { if (points >= level.min) index = position; });
  const current = LEVELS[index];
  const next = LEVELS[index + 1] || null;
  const span = next ? next.min - current.min : 0;
  return {
    label: current.label,
    note: current.note,
    index: index + 1,
    min: current.min,
    next,
    toNext: next ? Math.max(0, next.min - points) : 0,
    progress: next && span > 0 ? clamp01((points - current.min) / span) : 1,
  };
}

export function achievementReport(state, now = new Date()) {
  const context = buildContext(state, now);
  const items = ACHIEVEMENTS.map((definition) => {
    let value = 0;
    try { value = num(definition.value(context)); } catch { value = 0; }
    const applicable = definition.requires ? definition.requires(context) !== false : true;
    const progress = applicable ? progressOf(definition, value) : 0;
    const unlocked = applicable && (definition.inverse ? value <= definition.target : value >= definition.target);
    return {
      ...definition,
      value,
      applicable,
      progress,
      percent: unlocked?100:Math.min(99,Math.round(progress * 100)),
      unlocked,
      points: TIERS[definition.tier].points,
      achievedAt: (unlocked && definition.at ? definition.at(context) : '') || '',
    };
  });

  const maxPoints = items.reduce((sum, item) => sum + item.points, 0);
  const points = items.filter((item) => item.unlocked).reduce((sum, item) => sum + item.points, 0);
  const unlockedCount = items.filter((item) => item.unlocked).length;

  const categories = ACHIEVEMENT_CATEGORIES.map((category) => {
    const rows = items.filter((item) => item.category === category.id);
    return {
      ...category,
      items: rows,
      total: rows.length,
      unlocked: rows.filter((item) => item.unlocked).length,
      points: rows.filter((item) => item.unlocked).reduce((sum, item) => sum + item.points, 0),
    };
  });

  const near = items
    .filter((item) => !item.unlocked && item.progress > 0)
    .sort((a, b) => b.progress - a.progress || a.target - b.target)
    .slice(0, 4);
  const recent = items
    .filter((item) => item.unlocked && item.achievedAt)
    .sort((a, b) => String(b.achievedAt).localeCompare(String(a.achievedAt)))
    .slice(0, 3);

  return {
    items,
    categories,
    points,
    maxPoints,
    unlockedCount,
    total: items.length,
    completion: Math.round((unlockedCount / Math.max(1, items.length)) * 100),
    level: levelOf(points),
    near,
    recent,
    context,
  };
}

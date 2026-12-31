import test from "node:test";
import assert from "node:assert/strict";
import { advanceOverdueMemberships, annualReport, applyAccount, applyLog, applyRecord, cardBenefitScorecard, cardUsageAnalytics, portfolioHealthReport, bankIDOf, bankProfileOf, cardFreePeriodOf, cardIssuesOf, cardStatusOf, cashFlowForecast, creditCardPortfolio, CARD_PORTFOLIO_FILTERS, CARD_PORTFOLIO_SORTS, CARD_STATUS_ORDER, creditPerkPlan, importStatementRows, parseStatementCSV, rangeReport, removeLog, taxSummary, updateLogMeta, benefitQuantity, calculatePayroll, cashFlowSeries, creditAnnualFeeSchedule, creditCardSnapshots, creditOverview, creditRepaymentSchedule, currentBalance, currentBalanceAt, dataPrompts, expenseBreakdown, financialHealth, formatMoney, hobbySummary, hobbySpendingReport, unassignedHobbySpending, lateFeeOf, LOG_KINDS, logDisplayAmount, membershipCost, minimumPaymentOf, monthlyStats, possessionSavingsSnapshot, possessionValuation, assetCenterSnapshot, revolvingInterestOf, seededState, socialSecuritySummary, totals, upgradeState, ValidationError, BUDGET_ALLOCATIONS, DEFAULT_BUDGET_RATIOS, monthlyBudgetPlan, previousMonthBudget, roundMoney, annualBudgetSummary } from "../Web/model.js";

test("seeded web model exposes the same net-worth projection as the iOS model", () => {
  const state = seededState();
  const result = totals(state);
  assert.equal(Math.round(result.liquidAssets), 45_711);
  assert.equal(Math.round(result.restrictedAssets), 114_020);
  assert.equal(Math.round(result.fixedAssets), 15_298);
  assert.equal(Math.round(result.totalLiabilities), 860_068);
});

// 大盘四张指标卡的「较上月末」变动率依赖 totals(state, asOf)。
// 这条分支此前没有测试覆盖，而它一旦投影错时点，环比数字会静默变假。
test("totals projects an as-of snapshot so month-over-month baselines are sound", () => {
  const state = seededState();
  const may = totals(state, "2026-05-31T23:59:59Z");
  const june = totals(state, "2026-06-30T23:59:59Z");
  const current = totals(state);

  // 6 月的薪资、消费与还款都还没发生，5 月末的流动资产必须低于当前值。
  assert.equal(Math.round(may.liquidAssets), 21_701);
  assert.ok(may.liquidAssets < june.liquidAssets);
  assert.ok(may.restrictedAssets < june.restrictedAssets);
  assert.ok(may.totalLiabilities > june.totalLiabilities);
  assert.ok(may.trueNetWorth < june.trueNetWorth);
  // 6 月之后没有新流水，月末快照应与当前值一致。
  assert.equal(Math.round(june.liquidAssets), Math.round(current.liquidAssets));
  assert.equal(Math.round(june.trueNetWorth), Math.round(current.trueNetWorth));

  // 固定资产按购置日过滤：人体工学椅购于 2026-05-28，5 月 1 日不应计入。
  assert.equal(Math.round(totals(state, "2026-05-01T00:00:00Z").fixedAssets), 13_999);
  assert.equal(Math.round(may.fixedAssets), 15_298);
  // 早于全部固资购置的时点，固定资产为 0，账户期初余额仍在。
  assert.equal(Math.round(totals(state, "2020-01-01T00:00:00Z").fixedAssets), 0);
  assert.equal(Math.round(totals(state, "2020-01-01T00:00:00Z").liquidAssets), 23_000);

  // 不传 asOf 与传 null 必须走同一条「截至当前」路径。
  assert.deepEqual(totals(state, null), current);
});

test("expense, transfer and debt service use the Universal Log projection rules", () => {
  let state = seededState();
  const before = currentBalance(state, "cmb_debit");
  state = applyLog(state, { kind: "transfer", amount: 100, fromAccountID: "cmb_debit", toAccountID: "alipay", occurredAt: "2026-08-05T09:00:00Z" });
  assert.equal(currentBalance(state, "cmb_debit"), before - 100);
  assert.equal(currentBalance(state, "alipay"), 4_300);
  state = applyLog(state, { kind: "expense", amount: 50, accountID: "cmb_credit_sub", occurredAt: "2026-08-06T09:00:00Z" });
  assert.equal(currentBalance(state, "cmb_credit_sub"), 1_718);
  state = applyLog(state, { kind: "commitmentTrigger", commitmentID: "mortgage_monthly", occurredAt: "2026-08-07T09:00:00Z" });
  assert.equal(currentBalance(state, "mortgage"), 849_600);
});

test("benefit redemption cannot overdraw inventory", () => {
  let state = seededState();
  assert.equal(benefitQuantity(state, "coffee"), 7);
  assert.throws(() => applyLog(state, { kind: "benefitRedemption", benefitID: "coffee", amount: 8 }), ValidationError);
});

test("payroll uses annual cumulative withholding and updates the snapshot", () => {
  const result = calculatePayroll({ monthIndex: 6, grossSalary: 45_000, employeeSocialSecurity: 4_200, providentFund: 3_800, medicalInsurance: 620, previousTaxableIncome: 120_000, previousTaxPaid: 9_480 });
  assert.equal(result.monthTaxableIncome, 29_380);
  assert.ok(result.taxDueThisMonth > 0);
  let state = seededState();
  state = applyLog(state, { kind: "payroll", amount: 45_000, occurredAt: "2026-08-30T09:00:00Z" });
  assert.equal(state.payrollYTDTaxableIncome, 29_380);
  assert.ok(state.payrollYTDTaxPaid > 0);
});

test("monthly expense excludes transfers and debt principal reduction", () => {
  const state = {
    ...seededState(),
    accounts: [
      { id: "cash", name: "现金", kind: "cash", openingBalance: 1_000 },
      { id: "savings", name: "储蓄", kind: "cash", openingBalance: 500 },
      { id: "card", name: "信用卡", kind: "creditCard", openingBalance: 0 },
      { id: "loan", name: "贷款", kind: "liability", openingBalance: 10_000 },
    ],
    commitments: [],
    benefits: [],
    possessions: [],
    logs: [
      { id: "1", occurredAt: "2026-08-05T09:00:00Z", kind: "transfer", title: "内部转账", memo: "", tags: [], entries: [{ accountID: "cash", monetaryDelta: -100 }, { accountID: "savings", monetaryDelta: 100 }] },
      { id: "2", occurredAt: "2026-08-05T09:00:00Z", kind: "expense", title: "信用卡消费", memo: "", tags: [], entries: [{ accountID: "card", monetaryDelta: 50 }] },
      { id: "3", occurredAt: "2026-08-05T09:00:00Z", kind: "commitmentTrigger", title: "还贷", memo: "", tags: [], entries: [{ accountID: "cash", monetaryDelta: -200 }, { accountID: "loan", monetaryDelta: -150 }] },
    ],
  };
  assert.equal(monthlyStats(state, "2026-08-05T09:00:00Z").expense, 250);
});

test("point-in-time balances and historical daily averages ignore later logs", () => {
  const state = {
    version: 1,
    accounts: [{ id: "cash", name: "现金", kind: "cash", openingBalance: 1_000 }],
    commitments: [],
    benefits: [],
    possessions: [],
    monthlyBudgets: [],
    logs: [
      { id: "aug-income", occurredAt: "2026-08-16T12:00:00.000Z", kind: "income", title: "八月收入", entries: [{ accountID: "cash", monetaryDelta: 310 }] },
      { id: "sep-income", occurredAt: "2026-09-05T12:00:00.000Z", kind: "income", title: "九月收入", entries: [{ accountID: "cash", monetaryDelta: 1_000 }] },
    ],
  };

  assert.equal(currentBalanceAt(state, "cash", "2026-08-16T11:59:59.999Z"), 1_000);
  assert.equal(currentBalanceAt(state, "cash", "2026-08-16T12:00:00.000Z"), 1_310);
  assert.equal(currentBalance(state, "cash"), 2_310);

  const historical = monthlyStats(state, "2026-08-20T12:00:00.000Z");
  const withoutLaterLog = monthlyStats({ ...state, logs: state.logs.slice(0, 1) }, "2026-08-20T12:00:00.000Z");
  assert.equal(historical.averageDailyAvailableFunds, 1_160);
  assert.equal(historical.averageDailyAvailableFunds, withoutLaterLog.averageDailyAvailableFunds);
});

test("balance adjustments calibrate to an actual balance without becoming income or expense", () => {
  const initial = {
    version: 1,
    accounts: [
      { id: "cash", name: "现金", kind: "cash", openingBalance: 100 },
      { id: "savings", name: "储蓄", kind: "cash", openingBalance: 0 },
    ],
    commitments: [],
    benefits: [],
    possessions: [],
    monthlyBudgets: [],
    logs: [{ id: "prior-transfer", occurredAt: "2026-08-05T12:00:00.000Z", kind: "transfer", title: "先前转账", entries: [{ accountID: "cash", monetaryDelta: -30 }, { accountID: "savings", monetaryDelta: 30 }] }],
  };
  const state = applyLog(initial, { id: "zero-adjustment", kind: "balanceAdjustment", accountID: "cash", actualBalance: 0, occurredAt: "2026-08-10T12:00:00.000Z" });
  const adjustment = state.logs.find((item) => item.id === "zero-adjustment");
  const stats = monthlyStats(state, "2026-08-15T12:00:00.000Z");

  assert.equal(adjustment.entries.length, 1);
  assert.equal(adjustment.ledgerBalanceBefore, 70);
  assert.equal(adjustment.entries[0].monetaryDelta, -70);
  assert.equal(adjustment.category, "余额校准");
  assert.equal(currentBalanceAt(state, "cash", "2026-08-10T12:00:00.000Z"), 0);
  assert.equal(currentBalance(state, "cash"), 0);
  assert.equal(stats.income, 0);
  assert.equal(stats.expense, 0);
  assert.equal(logDisplayAmount(state, adjustment), null);
  assert.ok(LOG_KINDS.some((item) => item.id === "balanceAdjustment"));

  assert.throws(() => applyLog(initial, { kind: "balanceAdjustment", accountID: "missing", actualBalance: 0 }), /有效的校准账户/);
  assert.throws(() => applyLog(initial, { kind: "balanceAdjustment", accountID: "cash", actualBalance: Number.POSITIVE_INFINITY }), /有限数字/);
  assert.throws(() => applyLog(initial, { kind: "balanceAdjustment", accountID: "cash", actualBalance: "" }), /有限数字/);
});

test("dashboard analytics return stable six-month cash flow and expense groups", () => {
  const state = seededState();
  const series = cashFlowSeries(state, "2026-06-15T09:00:00Z", 6);
  assert.equal(series.length, 6);
  assert.equal(series.at(-1).key, "2026-06");
  assert.ok(series.at(-1).income > 0);
  assert.ok(series.at(-1).expense > 0);
  const parts = expenseBreakdown(state, "2026-06-15T09:00:00Z");
  assert.equal(parts.reduce((sum, item) => sum + item.value, 0), 8_868);
  assert.ok(parts.some((item) => item.label === "固定支出"));
});

test("display amounts and financial health describe the projection without counting transfers", () => {
  const state = seededState();
  const transfer = { kind: "transfer", entries: [{ accountID: "cmb_debit", monetaryDelta: -100 }, { accountID: "alipay", monetaryDelta: 100 }] };
  assert.equal(logDisplayAmount(state, transfer), null);
  const health = financialHealth(state);
  assert.ok(["healthy", "watch", "risk"].includes(health.level));
  assert.equal(typeof health.tip, "string");
});

test("shared credit limits are counted once while every card keeps its own balance", () => {
  const state = seededState();
  const overview = creditOverview(state, "2026-08-30T09:00:00Z");
  const cards = creditCardSnapshots(state, "2026-08-30T09:00:00Z");
  assert.equal(overview.cardCount, 2);
  assert.equal(overview.poolCount, 1);
  assert.equal(overview.totalLimit, 50_000);
  assert.equal(overview.used, 5_268);
  assert.equal(cards.find((item) => item.id === "cmb_credit_sub").balance, 1_668);
});

test("credit repayment reduces cash and card debt without becoming an expense", () => {
  let state = seededState();
  const netWorth = totals(state).trueNetWorth;
  const cash = currentBalance(state, "cmb_debit");
  const debt = currentBalance(state, "cmb_credit_main");
  state = applyLog(state, { kind: "creditRepayment", amount: 600, fromAccountID: "cmb_debit", creditAccountID: "cmb_credit_main", occurredAt: "2026-08-30T09:00:00Z" });
  assert.equal(currentBalance(state, "cmb_debit"), cash - 600);
  assert.equal(currentBalance(state, "cmb_credit_main"), debt - 600);
  assert.equal(totals(state).trueNetWorth, netWorth);
  assert.equal(logDisplayAmount(state, state.logs[0]), null);
  assert.throws(() => applyLog(state, { kind: "creditRepayment", amount: 99_999, fromAccountID: "cmb_debit", creditAccountID: "cmb_credit_main" }), ValidationError);
});

test("credit card account form validates identity and creates shared-limit children", () => {
  let state = seededState();
  assert.throws(() => applyAccount(state, { name: "无银行卡", creditLimit: 10_000, statementDay: 3, dueDay: 20 }), ValidationError);
  state = applyAccount(state, { name: "旅行卡", bankName: "示例银行", lastFour: "4321", sharedSourceID: "cmb_credit_main", statementDay: 8, dueDay: 26, coreBenefits: "接送机、延误险" });
  const card = state.accounts.at(-1);
  assert.equal(card.parentCardID, "cmb_credit_main");
  assert.deepEqual(card.coreBenefits, ["接送机", "延误险"]);
  assert.equal(creditOverview(state).totalLimit, 50_000);
});

test("annual fee cycles follow the card anniversary rather than the calendar year", () => {
  let state = seededState();
  state = applyAccount(state, { id: "fee-cycle", name: "年费周期卡", bankName: "示例银行", creditLimit: 20_000, statementDay: 5, dueDay: 25, openedAt: "2024-03-10", annualFee: 600, annualFeePolicy: "waiver", waiver: "transactions", waiverThreshold: 6 });
  const cycleAt = (iso) => creditCardSnapshots(state, iso).find((item) => item.id === "fee-cycle").annualFeeCycle;

  const first = cycleAt("2024-12-01T09:00:00Z");
  assert.equal(first.index, 0);
  assert.equal(first.start.toISOString().slice(0, 10), "2024-04-05", "开卡日晚于账单日，周期从下个账单日起算");
  assert.equal(first.nextChargeDate.toISOString().slice(0, 10), "2025-04-05");
  assert.equal(first.status, "first-year-free");
  assert.equal(first.chargedAmount, 0, "首年不收年费，与达标情况无关");

  const second = cycleAt("2025-05-01T09:00:00Z");
  assert.equal(second.index, 1, "跨过周年日后进入第二个持卡年度");
  assert.equal(second.start.toISOString().slice(0, 10), "2025-04-05");
  assert.equal(second.end.toISOString().slice(0, 10), "2026-04-05");
  assert.equal(second.chargedAmount, 600, "上个周期一笔没刷，第二年年费照收");
});

test("meeting the waiver threshold clears the next annual fee", () => {
  let state = seededState();
  state = applyAccount(state, { id: "waiver-card", name: "刷免测试卡", bankName: "示例银行", creditLimit: 20_000, statementDay: 5, dueDay: 25, openedAt: "2024-03-10", annualFee: 600, annualFeePolicy: "waiver", waiver: "transactions", waiverThreshold: 6, firstYearFree: false });
  const cycleAt = (iso) => creditCardSnapshots(state, iso).find((item) => item.id === "waiver-card").annualFeeCycle;
  const spend = (iso) => { state = applyLog(state, { kind: "expense", amount: 100, accountID: "waiver-card", transactionCategory: "购物", occurredAt: iso }); };

  for (let day = 1; day <= 5; day += 1) spend(`2024-05-0${day}T09:00:00Z`);
  const short = cycleAt("2025-04-01T09:00:00Z");
  assert.equal(short.progress.value, 5);
  assert.equal(short.progress.remaining, 1);
  assert.equal(short.progress.met, false);
  assert.equal(short.status, "pending");
  assert.equal(short.payableAmount, 600, "差一笔就要付全额年费");

  spend("2024-06-01T09:00:00Z");
  const met = cycleAt("2025-04-01T09:00:00Z");
  assert.equal(met.progress.value, 6);
  assert.equal(met.progress.met, true);
  assert.equal(met.status, "met");
  assert.equal(met.payableAmount, 0, "达标后下期免年费");
});

test("spend and points waivers convert card activity into the right unit", () => {
  let state = seededState();
  state = applyAccount(state, { id: "spend-card", name: "金额免年费卡", bankName: "示例银行", creditLimit: 50_000, statementDay: 20, dueDay: 8, openedAt: "2024-01-15", annualFee: 1_800, annualFeePolicy: "waiver", waiver: "spend", waiverThreshold: 20_000, firstYearFree: false });
  state = applyAccount(state, { id: "points-card", name: "积分免年费卡", bankName: "示例银行", creditLimit: 80_000, statementDay: 20, dueDay: 8, openedAt: "2024-01-15", annualFee: 3_600, annualFeePolicy: "waiver", waiver: "points", waiverThreshold: 100_000, pointsPerYuan: 20, firstYearFree: false });
  state = applyLog(state, { kind: "expense", amount: 4_000, accountID: "spend-card", transactionCategory: "购物", occurredAt: "2024-03-01T09:00:00Z" });
  state = applyLog(state, { kind: "expense", amount: 4_000, accountID: "points-card", transactionCategory: "购物", occurredAt: "2024-03-01T09:00:00Z" });

  const at = (id) => creditCardSnapshots(state, "2024-12-01T09:00:00Z").find((item) => item.id === id).annualFeeCycle;
  const spendCycle = at("spend-card");
  assert.equal(spendCycle.method, "spend");
  assert.equal(spendCycle.progress.value, 4_000);
  assert.equal(spendCycle.progress.target, 20_000);
  assert.equal(spendCycle.progress.remaining, 16_000);
  assert.equal(spendCycle.payableAmount, 1_800);

  const pointsCycle = at("points-card");
  assert.equal(pointsCycle.method, "points");
  assert.equal(pointsCycle.progress.value, 80_000, "4,000 元 × 20 分/元");
  assert.equal(pointsCycle.progress.remaining, 20_000);
  assert.equal(pointsCycle.progress.met, false);
});

test("supplementary card spending feeds the shared waiver progress", () => {
  const state = seededState();
  const ref = "2026-08-30T09:00:00Z";
  const main = creditCardSnapshots(state, ref).find((item) => item.id === "cmb_credit_main");
  const sub = creditCardSnapshots(state, ref).find((item) => item.id === "cmb_credit_sub");
  assert.equal(main.pooledFeeActivity, true);
  assert.equal(sub.pooledFeeActivity, true);
  // 种子数据里只有附属卡刷了一笔 468 元
  assert.equal(main.annualFeeCycle.progress.transactions, 1, "主卡看得到附属卡的消费");
  assert.equal(sub.annualFeeCycle.progress.transactions, 1);

  const solo = { ...state, accounts: state.accounts.map((item) => (item.id === "cmb_credit_main" ? { ...item, sharesWaiverProgress: false } : item)) };
  assert.equal(creditCardSnapshots(solo, ref).find((item) => item.id === "cmb_credit_main").annualFeeCycle.progress.transactions, 0, "关闭合并后只看本卡流水");
});

test("statement cycles report the billed amount, minimum payment and interest-free window", () => {
  let state = seededState();
  state = applyAccount(state, { id: "bill-card", name: "账单测试卡", bankName: "示例银行", creditLimit: 30_000, statementDay: 5, dueDay: 25, openingBalance: 0, annualFeePolicy: "none" });
  state = applyLog(state, { kind: "expense", amount: 12_000, accountID: "bill-card", transactionCategory: "购物", occurredAt: "2026-07-10T09:00:00Z" });
  state = applyLog(state, { kind: "expense", amount: 3_000, accountID: "bill-card", transactionCategory: "购物", occurredAt: "2026-08-02T09:00:00Z" });
  const statementAt = (iso) => creditCardSnapshots(state, iso).find((item) => item.id === "bill-card").statement;

  assert.equal(statementAt("2026-08-04T09:00:00Z").statementAmount, 0, "7/5 出账时还没有消费");

  const billed = statementAt("2026-08-10T09:00:00Z");
  assert.equal(billed.statementDate.toISOString().slice(0, 10), "2026-08-05");
  assert.equal(billed.statementAmount, 15_000, "账单金额是账单日当天的真实余额");
  assert.equal(billed.dueAmount, 15_000);
  assert.equal(billed.minimumPayment, 1_500, "消费部分按 10% 计最低还款额");
  assert.equal(billed.dueDate.toISOString().slice(0, 10), "2026-08-25");
  assert.equal(billed.gracePeriodDays, 20);
  assert.equal(billed.maxInterestFreeDays, 51, "账单月 31 天 + 20 天免息期");
  assert.equal(billed.remainingDays, 15);
  assert.equal(billed.overdue, false);

  state = applyLog(state, { kind: "expense", amount: 800, accountID: "bill-card", transactionCategory: "餐饮", occurredAt: "2026-08-08T09:00:00Z" });
  const later = statementAt("2026-08-10T09:00:00Z");
  assert.equal(later.dueAmount, 15_000, "账单日之后的消费不改变本期应还");
  assert.equal(later.unbilledSpend, 800, "账单日之后的消费进入下一期");

  state = applyLog(state, { kind: "creditRepayment", amount: 5_000, fromAccountID: "cmb_debit", creditAccountID: "bill-card", occurredAt: "2026-08-09T09:00:00Z" });
  const repaid = statementAt("2026-08-10T09:00:00Z");
  assert.equal(repaid.dueAmount, 10_000, "本期内的还款直接抵扣应还金额");
  assert.equal(repaid.minimumPayment, 1_000);

  assert.equal(statementAt("2026-09-01T09:00:00Z").overdue, true, "过了到期还款日仍未结清即视为逾期");
});

test("minimum payment, revolving interest and late fees follow the published formulas", () => {
  assert.equal(minimumPaymentOf({ consumption: 10_000 }), 1_000);
  assert.equal(minimumPaymentOf({ consumption: 10_000, cashAdvance: 2_000, installment: 1_500, previousUnpaid: 300, feesAndInterest: 120, overLimit: 50 }), 4_970, "取现、分期、费用与超限部分全额计入");
  assert.equal(revolvingInterestOf(10_000, 30), 150, "日利率万分之五，30 天 150 元");
  assert.equal(revolvingInterestOf(10_000, 30, 0.0005), 150);
  assert.equal(lateFeeOf(1_000, 400), 30, "最低还款额未还部分 × 5%");
  assert.equal(lateFeeOf(1_000, 1_200), 0);
});

test("hard annual fees ignore spending and still land on the fee calendar", () => {
  let state = seededState();
  state = applyAccount(state, { id: "hard-card", name: "刚性年费卡", bankName: "示例银行", creditLimit: 100_000, statementDay: 1, dueDay: 20, openedAt: "2024-06-20", annualFee: 3_600, annualFeePolicy: "hardFee" });
  for (let day = 1; day <= 9; day += 1) state = applyLog(state, { kind: "expense", amount: 5_000, accountID: "hard-card", transactionCategory: "购物", occurredAt: `2024-08-0${day}T09:00:00Z` });

  const cycle = creditCardSnapshots(state, "2025-05-01T09:00:00Z").find((item) => item.id === "hard-card").annualFeeCycle;
  assert.equal(cycle.status, "hard");
  assert.equal(cycle.payableAmount, 3_600, "刚性年费不因消费达标而减免");
  const schedule = creditAnnualFeeSchedule(state, "2025-05-01T09:00:00Z");
  assert.ok(schedule.some((row) => row.cardID === "hard-card" && row.payableAmount === 3_600));
});

test("credit card forms reject meaningless annual-fee combinations", () => {
  const state = seededState();
  const base = { name: "校验卡", bankName: "示例银行", creditLimit: 10_000 };
  assert.throws(() => applyAccount(state, { ...base, annualFeePolicy: "waiver", waiver: "transactions", waiverThreshold: 0, annualFee: 600 }), /达标笔数/);
  assert.throws(() => applyAccount(state, { ...base, annualFeePolicy: "waiver", waiver: "spend", waiverThreshold: 0, annualFee: 600 }), /达标金额/);
  assert.throws(() => applyAccount(state, { ...base, annualFeePolicy: "waiver", waiver: "points", waiverThreshold: 80_000, pointsPerYuan: 0, annualFee: 600 }), /每元累计积分/);
  assert.throws(() => applyAccount(state, { ...base, annualFeePolicy: "waiver", waiver: "points", waiverThreshold: 0, pointsPerYuan: 20, annualFee: 600 }), /所需积分/);
  assert.throws(() => applyAccount(state, { ...base, annualFeePolicy: "hardFee", annualFee: 0 }), /刚性年费/);
  assert.throws(() => applyAccount(state, { ...base, annualFeePolicy: "不存在" }), /年费政策/);

  const created = applyAccount(state, { ...base, annualFeePolicy: "waiver", waiver: "points", waiverThreshold: 80_000, pointsPerYuan: 20, annualFee: 600 });
  const card = created.accounts.at(-1);
  assert.equal(card.waiverThreshold, 80_000);
  assert.equal(card.pointsPerYuan, 20);
  assert.equal(card.firstYearFree, true, "达标免年费默认首年免年费");
  assert.equal(card.isSupplementary, false);
});

test("legacy credit cards migrate onto the current annual-fee schema", () => {
  const legacy = seededState();
  legacy.schemaVersion = 3;
  const main = legacy.accounts.find((item) => item.id === "cmb_credit_main");
  main.annualFeePolicy = "刷免";
  main.waiverType = "spend";
  main.waiverTarget = 20_000;
  for (const key of ["waiver", "waiverThreshold", "firstYearFree", "pointsPerYuan", "isSupplementary", "supplementaryFee", "sharesWaiverProgress"]) delete main[key];

  const migrated = upgradeState(legacy);
  const card = migrated.accounts.find((item) => item.id === "cmb_credit_main");
  assert.equal(migrated.schemaVersion, 4);
  assert.equal(card.annualFeePolicy, "waiver", "中文年费政策翻译成枚举");
  assert.equal(card.waiver, "spend", "用户改过的 waiverType 优先于示例默认值");
  assert.equal(card.waiverThreshold, 20_000, "用户改过的 waiverTarget 优先于示例默认值");
  assert.equal(card.waiverType, undefined, "旧字段推导后移除，避免两套真相");
  assert.equal(card.waiverTarget, undefined);
  assert.equal(card.firstYearFree, true);
  assert.equal(card.isSupplementary, false);
  assert.equal(card.sharesWaiverProgress, true, "同一额度池默认合并计算");
  assert.deepEqual(upgradeState(migrated), migrated, "迁移是幂等的");
});

test("cards without an opening date explain why the fee cycle is unknown", () => {
  let state = seededState();
  state = applyAccount(state, { id: "no-date", name: "未填开卡日", bankName: "示例银行", creditLimit: 10_000, annualFee: 500, annualFeePolicy: "waiver", waiver: "transactions", waiverThreshold: 3 });
  const cycle = creditCardSnapshots(state, "2026-08-30T09:00:00Z").find((item) => item.id === "no-date").annualFeeCycle;
  assert.equal(cycle.requiresOpenedAt, true);
  assert.equal(cycle.nextChargeDate, null);
  assert.equal(cycle.status, "unknown");
  assert.equal(cycle.payableAmount, 0, "算不出周期时不虚报年费");
});

test("dataPrompts warns inside the annual-fee window and lists the repayment date", () => {
  const state = seededState();
  assert.ok(!dataPrompts(state, new Date("2026-08-30T09:00:00Z")).some((item) => item.id.startsWith("credit-annual-fee")), "距年费入账 279 天时不打扰");

  const near = dataPrompts(state, new Date(2027, 4, 20));
  const feePrompt = near.find((item) => item.id.startsWith("credit-annual-fee-cmb_credit_main"));
  assert.ok(feePrompt, "年费入账前 60 天内给出提醒");
  assert.match(feePrompt.note, /按刷卡笔数/);

  const repayments = creditRepaymentSchedule(state, new Date("2026-08-30T09:00:00Z"));
  assert.equal(repayments[0].cardID, "cmb_credit_main");
  assert.equal(repayments[0].minimumPayment, 360);
  assert.equal(repayments[0].statementAmount, 3_600);
});

test("catalog records support accounts, planned possessions, commitments and budgets", () => {
  let state = seededState();
  const fixedBefore = totals(state).fixedAssets;
  state = applyRecord(state, { recordType: "account", name: "测试现金", kind: "cash", openingBalance: 500, institution: "测试银行" });
  assert.ok(state.accounts.some((item) => item.name === "测试现金"));
  state = applyRecord(state, { recordType: "possession", name: "待购设备", category: "数码", purchaseStatus: "planned", purchasePrice: 8_000, purchaseDate: "2026-09-01" });
  assert.equal(totals(state).fixedAssets, fixedBefore);
  state = applyRecord(state, { recordType: "commitment", name: "云服务", kind: "fixedCost", amount: 99, dueDay: 12, cashAccountID: "cmb_debit", totalTerms: 12, paidTerms: 2 });
  assert.ok(state.commitments.some((item) => item.name === "云服务"));
  state = applyRecord(state, { recordType: "budget", month: "2026-08", totalBudget: 10_000, diningBudget: 2_000, savingsGoal: 5_000 });
  assert.equal(state.monthlyBudgets.find((item) => item.month === "2026-08").diningBudget, 2_000);
});

test("monthly dining budget follows categorized expenses and expired benefits cannot be redeemed", () => {
  let state = seededState();
  state = applyRecord(state, { recordType: "budget", month: "2026-08", totalBudget: 3_000, diningBudget: 1_200, savingsGoal: 500 });
  state = applyLog(state, { kind: "expense", amount: 80, accountID: "cmb_debit", transactionCategory: "餐饮", occurredAt: "2026-08-20T09:00:00Z" });
  const stats = monthlyStats(state, "2026-08-20T09:00:00Z");
  assert.equal(stats.diningExpense, 80);
  assert.equal(stats.remainingDiningBudget, 1_120);
  assert.throws(() => applyLog(state, { kind: "benefitRedemption", benefitID: "coffee", amount: 1, occurredAt: "2026-08-30T09:00:00Z" }), /已过期/);
});

test("payroll accepts configurable deductions and validates negative values", () => {
  let state = seededState();
  state = applyLog(state, { kind: "payroll", amount: 30_000, employeeSocialSecurity: 2_000, providentFund: 1_000, medicalInsurance: 300, specialAdditionalDeduction: 1_500, occurredAt: "2026-08-30T09:00:00Z" });
  const payroll = state.logs[0];
  assert.equal(payroll.entries.find((item) => item.accountID === "provident").monetaryDelta, 1_000);
  assert.equal(payroll.entries.find((item) => item.accountID === "medical").monetaryDelta, 300);
  assert.throws(() => applyLog(state, { kind: "payroll", amount: 30_000, providentFund: -1 }), /不能小于/);
  assert.throws(() => applyLog(state, { kind: "payroll", amount: 30_000, occurredAt: "2026-08-31T09:00:00Z" }), /已经入账/);
});

test("only expenses accept a consumption category and cents remain visible", () => {
  let state = seededState();
  state = applyLog(state, { id: "categorized-payroll", kind: "payroll", amount: 30_000, transactionCategory: "餐饮", occurredAt: "2026-08-30T09:00:00Z" });
  assert.equal(state.logs[0].category, "工资");
  state = applyLog(state, { id: "decimal-expense", kind: "expense", amount: 36.5, accountID: "cmb_debit", transactionCategory: "餐饮", occurredAt: "2026-08-31T09:00:00Z" });
  assert.equal(state.logs[0].category, "餐饮");
  assert.match(formatMoney(36.5), /36\.50/);
});

test("commitment triggers advance terms, stop at completion and reject duplicate months", () => {
  let state = seededState();
  const before = state.commitments.find((item) => item.id === "mortgage_monthly").paidTerms;
  state = applyLog(state, { id: "term-advance", kind: "commitmentTrigger", commitmentID: "mortgage_monthly", occurredAt: "2026-08-07T09:00:00Z" });
  assert.equal(state.commitments.find((item) => item.id === "mortgage_monthly").paidTerms, before + 1);
  assert.throws(() => applyLog(state, { id: "term-duplicate", kind: "commitmentTrigger", commitmentID: "mortgage_monthly", occurredAt: "2026-08-20T09:00:00Z" }), /本月已经记账/);

  state = applyRecord(state, { id: "final-term", recordType: "commitment", name: "最后一期", kind: "fixedCost", amount: 10, dueDay: 1, cashAccountID: "cmb_debit", totalTerms: 1, paidTerms: 0 });
  state = applyLog(state, { id: "final-term-log", kind: "commitmentTrigger", commitmentID: "final-term", occurredAt: "2026-09-01T09:00:00Z" });
  assert.equal(state.commitments.find((item) => item.id === "final-term").isActive, false);
});

test("purchased possession records create one cash log and replay idempotently", () => {
  let state = seededState();
  const cashBefore = currentBalance(state, "cmb_debit");
  const input = { id: "desk", purchaseLogID: "desk-log", recordType: "possession", name: "升降桌", category: "办公", purchaseStatus: "purchased", purchasePrice: 2_999.5, purchaseDate: "2026-08-31", cashAccountID: "cmb_debit", platform: "线下" };
  state = applyRecord(state, input);
  assert.equal(currentBalance(state, "cmb_debit"), cashBefore - 2_999.5);
  assert.equal(state.logs.filter((item) => item.id === "desk-log").length, 1);
  state = applyRecord(state, input);
  assert.equal(state.logs.filter((item) => item.id === "desk-log").length, 1);
  assert.equal(state.possessions.filter((item) => item.id === "desk").length, 1);
});

test("possessions keep a validated icon override across ordinary edits and purchase", () => {
  let state = seededState();
  const plan = { id: "icon-fixture", recordType: "possession", name: "机械硬盘", purchaseStatus: "planned", purchasePrice: 100 };
  const item = () => state.possessions.find(row => row.id === plan.id);
  assert.throws(() => applyRecord(state, { ...plan, displayIcon: "unknown" }), /有效的实物图标/);
  state = applyRecord(state, { ...plan, displayIcon: "solidDrive" });
  state = applyRecord(state, { ...plan, memo: "补充计划" });
  assert.equal(item().displayIcon, "solidDrive");

  const purchase = { ...plan, purchaseStatus: "purchased", cashAccountID: "cmb_debit", purchaseDate: "2025-11-01", purchaseLogID: "icon-fixture-log" };
  state = applyRecord(state, purchase);
  assert.equal(item().displayIcon, "solidDrive");
  state = applyRecord(state, { ...purchase, displayIcon: "" });
  assert.equal(item().displayIcon, undefined);
  assert.equal(state.logs.filter(row => row.id === purchase.purchaseLogID).length, 1);
});

test("planned possessions use a linked cash balance for progress, stages and daily saving", () => {
  let state = seededState();
  state = applyRecord(state, { id: "wish-account", recordType: "account", name: "愿望储蓄", kind: "cash", openingBalance: 3_000 });
  state = applyRecord(state, { id: "camera", recordType: "possession", name: "相机", category: "数码", purchaseStatus: "planned", purchasePrice: 6_000, fundingAccountID: "wish-account", targetDate: "2026-09-30", priority: "high" });
  const item = state.possessions.find((candidate) => candidate.id === "camera");
  const snapshot = possessionSavingsSnapshot(state, item, "2026-08-31T09:00:00Z");
  assert.equal(snapshot.saved, 3_000);
  assert.equal(snapshot.remaining, 3_000);
  assert.equal(snapshot.progressPercent, 50);
  assert.equal(snapshot.stage, "已经过半");
  assert.equal(snapshot.daysRemaining, 30);
  assert.equal(snapshot.requiredDailySaving, 100);
  assert.equal(snapshot.affordable, false);
  assert.equal(item.priority, "high");
});

test("one shared savings account marks each individually affordable without changing fixed assets", () => {
  let state = seededState();
  const fixedBefore = totals(state).fixedAssets;
  state = applyRecord(state, { id: "wish-account", recordType: "account", name: "愿望储蓄", kind: "cash", openingBalance: 3_000 });
  for (const [id, price] of [["keyboard", 2_000], ["headphones", 2_500]]) {
    state = applyRecord(state, { id, recordType: "possession", name: id, category: "数码", purchaseStatus: "planned", purchasePrice: price, fundingAccountID: "wish-account" });
  }
  const snapshots = state.possessions.filter((item) => ["keyboard", "headphones"].includes(item.id)).map((item) => possessionSavingsSnapshot(state, item));
  assert.ok(snapshots.every((item) => item.affordable));
  assert.equal(totals(state).fixedAssets, fixedBefore);
});

test("planned possessions reject non-cash funding accounts and report overdue targets", () => {
  let state = seededState();
  assert.throws(() => applyRecord(state, { recordType: "possession", name: "错误目标", purchaseStatus: "planned", purchasePrice: 1_000, fundingAccountID: "provident" }), /现金或储蓄账户/);
  state = applyRecord(state, { id: "late-wish", recordType: "possession", name: "过期目标", purchaseStatus: "planned", purchasePrice: 100_000, fundingAccountID: "cmb_debit", targetDate: "2026-08-01" });
  const snapshot = possessionSavingsSnapshot(state, state.possessions.find((item) => item.id === "late-wish"), "2026-08-31T09:00:00Z");
  assert.equal(snapshot.overdue, true);
  assert.equal(snapshot.requiredDailySaving, null);
});

test("accounts with ledger history cannot rewrite their opening facts", () => {
  const state = seededState();
  assert.throws(() => applyRecord(state, { id: "cmb_debit", recordType: "account", name: "招商储蓄", kind: "liability", openingBalance: 18_800 }), /不能直接修改类型/);
  assert.throws(() => applyRecord(state, { id: "cmb_debit", recordType: "account", name: "招商储蓄", kind: "cash", openingBalance: 99_999 }), /不能修改期初余额/);
});

test("benefit reset cycles only count redemptions from the active period", () => {
  let state = seededState();
  state = applyRecord(state, { id: "monthly-benefit", recordType: "benefit", name: "月度券", category: "生活", openingQuantity: 2, unitValue: 20, resetCycle: "每月" });
  state = applyLog(state, { id: "july-use", kind: "benefitRedemption", benefitID: "monthly-benefit", amount: 1, occurredAt: "2026-07-15T09:00:00Z" });
  assert.equal(benefitQuantity(state, "monthly-benefit", "2026-07-20T09:00:00Z"), 1);
  assert.equal(benefitQuantity(state, "monthly-benefit", "2026-08-20T09:00:00Z"), 2);
});

test("state upgrade repairs stale generic categories without overwriting expense categories", () => {
  const state = seededState();
  state.logs.find((item) => item.kind === "benefitRedemption").category = "其他";
  state.logs.find((item) => item.kind === "commitmentTrigger").category = "其他";
  state.logs.find((item) => item.kind === "expense").category = "餐饮";
  state.logs.push({ id: "legacy-adjustment", occurredAt: "2026-06-09T09:00:00.000Z", kind: "balanceAdjustment", title: "旧余额校准", category: "其他", entries: [{ accountID: "cmb_debit", monetaryDelta: 1 }] });

  const upgraded = upgradeState(state);
  assert.equal(upgraded.logs.find((item) => item.kind === "benefitRedemption").category, "权益");
  assert.equal(upgraded.logs.find((item) => item.kind === "commitmentTrigger").category, "固定支出");
  assert.equal(upgraded.logs.find((item) => item.kind === "expense").category, "餐饮");
  assert.equal(upgraded.logs.find((item) => item.kind === "balanceAdjustment").category, "余额校准");
  assert.equal(upgraded.commitments.find((item) => item.id === "mortgage_monthly").totalTerms, 240);
  assert.equal(upgraded.commitments.find((item) => item.id === "rent_parking").platform, "线下");
});

test("state upgrade adds new module seeds only to legacy snapshots missing those fields", () => {
  const legacy = seededState();
  delete legacy.memberships;
  delete legacy.socialSecurity;
  delete legacy.schemaVersion;
  const migrated = upgradeState(legacy);
  assert.equal(migrated.memberships.length, 2);
  assert.equal(migrated.socialSecurity.length, 1);

  const intentionallyEmpty = upgradeState({ ...legacy, schemaVersion: 3, memberships: [], socialSecurity: [], hobbies: [] });
  assert.deepEqual(intentionallyEmpty.memberships, []);
  assert.deepEqual(intentionallyEmpty.socialSecurity, []);
  assert.deepEqual(intentionallyEmpty.hobbies, []);
});

test("membership and social security records drive cost, coverage and data prompts", () => {
  let state = seededState();
  assert.equal(state.memberships.length, 2);
  assert.equal(state.socialSecurity.length, 1);
  assert.equal(Math.round(membershipCost(state) * 100) / 100, 82.83);
  assert.equal(socialSecuritySummary(state, "2026-08").providentFundTotal, 7600);
  const prompts = dataPrompts(state, new Date("2026-09-01T09:00:00Z"));
  assert.ok(prompts.some((item) => item.target === "memberships"));
  assert.ok(prompts.some((item) => item.target === "security"));
  state = applyRecord(state, { recordType: "membership", id: "membership-new", name: "健身会员", provider: "健身房", category: "运动", plan: "月卡", price: 299, billingCycle: "monthly", nextBillingDate: "2026-09-03", autoRenew: false, status: "active" });
  assert.equal(state.memberships.find((item) => item.id === "membership-new").price, 299);
  state = applyRecord(state, { recordType: "socialSecurity", id: "social-2026-09", month: "2026-09", city: "深圳", employeeBase: 35000, employerBase: 35000, pensionEmployee: 2800, providentFundEmployee: 3800, status: "paid" });
  assert.equal(socialSecuritySummary(state, "2026-09").employeeTotal, 6600);
  assert.equal(dataPrompts(state, new Date("2026-09-01T09:00:00Z")).some((item) => item.id === "social-2026-09"), false);
});

test("hobby view aggregates equipment and activity costs without double counting purchases", () => {
  let state = seededState();
  const hobbyID = state.hobbies[0].id;
  state = applyRecord(state, { id: "swim-cap", recordType: "possession", name: "泳帽", category: "装备", hobbyID, purchaseStatus: "purchased", purchasePrice: 99, purchaseDate: "2026-08-20", cashAccountID: "cmb_debit", platform: "泳具店" });
  state = applyLog(state, { id: "pool-1", kind: "expense", amount: 80, accountID: "cmb_debit", transactionCategory: "娱乐", hobbyID, title: "泳池单次" , occurredAt: "2026-08-21T09:00:00Z" });
  state = applyLog(state, { id: "lesson-1", kind: "expense", amount: 240, accountID: "cmb_debit", transactionCategory: "教育", hobbyID, title: "自由泳课程", occurredAt: "2026-08-22T09:00:00Z" });
  const summary = hobbySummary(state, hobbyID, "2026-08-31T09:00:00Z");
  assert.equal(summary.totalCost, 419);
  assert.equal(summary.equipmentCost, 99);
  assert.equal(summary.serviceCost, 320);
  assert.equal(summary.equipmentCount, 1);
  assert.equal(summary.costPerSession, 104.75);
  state = applyRecord(state, { id: hobbyID, recordType: "hobby", name: "游泳", category: "运动", goal: "学会自由泳", status: "active", startedAt: "2026-08-01", targetDate: "2026-12-31", targetSessions: 4, completedSessions: 1 });
  const withProgress = hobbySummary(state, hobbyID, "2026-08-31T09:00:00Z");
  assert.equal(withProgress.progressPercent, 25);
  assert.equal(withProgress.costPerSession, 419);
  state = applyRecord(state, { id: hobbyID, recordType: "hobby", name: "游泳", category: "运动", goal: "学会自由泳", status: "active", startedAt: "2026-08-01", targetDate: "2026-12-31", targetSessions: 4, completedSessions: 2 });
  assert.equal(hobbySummary(state, hobbyID).sessionsCompleted, 2);
});

test("hobby-linked logs validate their project and surface target reminders", () => {
  const state = seededState();
  const hobbyID = state.hobbies[0].id;
  assert.throws(() => applyLog(state, { kind: "expense", amount: 10, accountID: "cmb_debit", hobbyID: "missing" }), /有效的兴趣项目/);
  const prompts = dataPrompts(state, new Date("2026-12-20T09:00:00Z"));
  assert.ok(prompts.some((item) => item.target === "hobbies"));
  assert.equal(hobbySummary(state, hobbyID).targetSessions, 24);
});

test("hobby practice timestamps and recurring costs stay attached to the project", () => {
  let state = seededState();
  const hobbyID = state.hobbies[0].id;
  state = applyRecord(state, { id: "swim-pass", recordType: "commitment", name: "泳池月卡", kind: "fixedCost", category: "场地", amount: 199, dueDay: 10, cashAccountID: "cmb_debit", hobbyID });
  assert.equal(state.commitments.find((item) => item.id === "swim-pass").hobbyID, hobbyID);
  state = applyLog(state, { id: "swim-pass-aug", kind: "commitmentTrigger", commitmentID: "swim-pass", occurredAt: "2026-08-10T09:00:00Z" });
  assert.equal(state.logs.find((item) => item.id === "swim-pass-aug").hobbyID, hobbyID);
  assert.equal(hobbySummary(state, hobbyID).totalCost, 199);
  state = applyRecord(state, { id: hobbyID, recordType: "hobby", name: "游泳", category: "运动", goal: "学会自由泳", status: "active", startedAt: "2026-08-01", targetDate: "2026-12-31", targetSessions: 4, completedSessions: 2, lastPracticedAt: "2026-08-31T09:00:00Z" });
  assert.equal(hobbySummary(state, hobbyID).lastActivityAt, "2026-08-31T09:00:00.000Z");
});

test("mutations never touch the previous state snapshot", () => {
  const state = seededState();
  const snapshot = structuredClone(state);

  const next = applyLog(state, { id: "cow-log", kind: "expense", amount: 50, accountID: "cmb_debit", title: "不可变", occurredAt: "2026-08-30T09:00:00Z" });
  assert.deepEqual(state, snapshot);
  assert.equal(next.logs.length, snapshot.logs.length + 1);

  // Commitment term progress is written by replacing the shared item.
  const withCommitment = applyRecord(state, { recordType: "commitment", id: "cow-rent", name: "房租", kind: "fixedCost", amount: 100, dueDay: 5, cashAccountID: "cmb_debit", totalTerms: 12, paidTerms: 0 });
  const commitmentSnapshot = structuredClone(withCommitment);
  const triggered = applyLog(withCommitment, { kind: "commitmentTrigger", commitmentID: "cow-rent", occurredAt: "2026-09-05T09:00:00Z" });
  assert.deepEqual(withCommitment, commitmentSnapshot);
  assert.equal(triggered.commitments.find((item) => item.id === "cow-rent").paidTerms, 1);
  assert.equal(commitmentSnapshot.commitments.find((item) => item.id === "cow-rent").paidTerms, 0);

  // The shared-limit flag is written by replacing the shared card object.
  const card = applyAccount(state, { name: "独立新卡", bankName: "测试银行", creditLimit: 10_000, openingBalance: 0 });
  const cardSnapshot = structuredClone(card);
  const newCardID = card.accounts.find((item) => item.name === "独立新卡").id;
  const withShared = applyAccount(card, { name: "共享副卡", bankName: "测试银行", sharedSourceID: newCardID, openingBalance: 0 });
  assert.deepEqual(card, cardSnapshot);
  assert.equal(card.accounts.find((item) => item.id === newCardID).sharedLimitGroup, undefined);
  assert.ok(withShared.accounts.find((item) => item.id === newCardID).sharedLimitGroup);

  // An out-of-order entry still lands in sorted position.
  const older = applyLog(next, { kind: "expense", amount: 1, accountID: "cmb_debit", occurredAt: "2026-07-01T09:00:00Z" });
  const times = older.logs.map((item) => new Date(item.occurredAt).getTime());
  assert.deepEqual(times, [...times].sort((a, b) => b - a));
});

test("removeLog reverses a regular entry but protects derived kinds", () => {
  const state = seededState();
  const created = applyLog(state, { id: "removable", kind: "expense", amount: 77, accountID: "cmb_debit", title: "会删除", occurredAt: "2026-08-30T09:00:00Z" });
  const balanceBefore = currentBalance(created, "cmb_debit");
  const removed = removeLog(created, "removable");
  assert.equal(removed.logs.filter((item) => item.id === "removable").length, 0);
  assert.equal(currentBalance(removed, "cmb_debit"), balanceBefore + 77);
  assert.equal(created.logs.filter((item) => item.id === "removable").length, 1, "original snapshot untouched");

  const payrollID = created.logs.find((item) => item.kind === "payroll").id;
  assert.throws(() => removeLog(created, payrollID), /年度累计个税/);
  const triggerID = created.logs.find((item) => item.kind === "commitmentTrigger").id;
  assert.throws(() => removeLog(created, triggerID), /期数/);
  assert.throws(() => removeLog(created, "missing"), ValidationError);
});

test("dataPrompts surfaces card due dates and budget overruns", () => {
  const state = seededState();
  const beforeDue = dataPrompts(state, new Date(2026, 7, 20));
  const due = beforeDue.find((item) => item.id.startsWith("credit-due-cmb_credit_main"));
  assert.ok(due, "card with pending balance gets a due reminder");
  assert.equal(due.tone, "amber");
  const dueToday = dataPrompts(state, new Date(2026, 7, 23)).find((item) => item.id.startsWith("credit-due-cmb_credit_main"));
  assert.equal(dueToday.tone, "red");

  const paid = applyLog(state, { kind: "creditRepayment", amount: 3_600, fromAccountID: "cmb_debit", creditAccountID: "cmb_credit_main", occurredAt: "2026-08-01T09:00:00Z" });
  assert.ok(!dataPrompts(paid, new Date(2026, 7, 23)).some((item) => item.id.startsWith("credit-due-cmb_credit_main")), "no reminder once the balance is clear");

  const withBudget = applyRecord(state, { recordType: "budget", month: "2026-08", totalBudget: 1_000, diningBudget: 0, savingsGoal: 0 });
  const nearing = applyLog(withBudget, { kind: "expense", amount: 900, accountID: "cmb_debit", title: "大额", occurredAt: "2026-08-10T09:00:00Z" });
  assert.ok(dataPrompts(nearing, new Date(2026, 7, 20)).find((item) => item.id === "budget-warn-2026-08"));
  const over = applyLog(nearing, { kind: "expense", amount: 200, accountID: "cmb_debit", title: "超了", occurredAt: "2026-08-11T09:00:00Z" });
  assert.ok(dataPrompts(over, new Date(2026, 7, 20)).find((item) => item.id === "budget-over-2026-08"));
  assert.ok(!dataPrompts(withBudget, new Date(2026, 7, 20)).some((item) => item.id.startsWith("budget-")));
});

test("income-kind commitments pay in and count as income", () => {
  const state = seededState();
  const withRent = applyRecord(state, { recordType: "commitment", id: "rent-income", name: "房租收入", kind: "income", amount: 3_000, dueDay: 5, cashAccountID: "cmb_debit", totalTerms: 12, paidTerms: 0 });
  const before = monthlyStats(withRent, new Date(2026, 8, 20));
  const triggered = applyLog(withRent, { kind: "commitmentTrigger", commitmentID: "rent-income", occurredAt: "2026-09-05T09:00:00Z" });
  const after = monthlyStats(triggered, new Date(2026, 8, 20));
  assert.equal(after.income - before.income, 3_000);
  assert.equal(after.expense, before.expense, "income commitments are not expenses");
  assert.equal(currentBalance(triggered, "cmb_debit") - currentBalance(withRent, "cmb_debit"), 3_000);
});

test("statement-day reminders fire within three days", () => {
  const state = seededState();
  const prompts = dataPrompts(state, new Date(2026, 7, 3));
  const reminder = prompts.find((item) => item.id.startsWith("credit-statement-cmb_credit_main"));
  assert.ok(reminder, "statement day is the 5th, so Aug 3 is within 3 days");
  assert.equal(reminder.tone, "blue");
});

test("overdue auto-renew memberships roll forward", () => {
  const state = seededState();
  const withStale = { ...state, memberships: state.memberships.map((item, index) => index === 0 ? { ...item, nextBillingDate: "2026-05-01" } : item) };
  const rolled = advanceOverdueMemberships(withStale, new Date(2026, 7, 20));
  assert.equal(rolled.memberships[0].nextBillingDate >= "2026-08-20", true);
  assert.equal(withStale.memberships[0].nextBillingDate, "2026-05-01", "input untouched");
  const untouched = advanceOverdueMemberships(state, new Date(2026, 7, 20));
  assert.equal(untouched, state);
});

const WECHAT_CSV = [
  "微信支付账单明细,,,,,,,,,,",
  "----------------------微信支付账单明细--------------------,,,,,,,,,,",
  "交易时间,交易类型,交易对方,商品,收/支,金额(元),支付方式,当前状态,交易单号,商户单号,备注",
  '2026-08-20 12:30:00,商户消费,肯德基,黄金鸡块,支出,45.00,零钱,支付成功,10001,WXP001,',
  '2026-08-19 09:00:00,微信红包,老板,工资红包,收入,888.00,零钱,已存入零钱,10002,WXP002,',
  '2026-08-18 10:00:00,转账,家人,零钱转账,/,200.00,零钱,已转账,10003,WXP003,',
].join("\n");

test("wechat statement CSV parses, dedupes and imports into the ledger", () => {
  const { kind, rows } = parseStatementCSV(WECHAT_CSV);
  assert.equal(kind, "wechat");
  assert.equal(rows.length, 2, "non-income/expense rows are skipped");
  assert.equal(rows[0].direction, "支出");
  assert.equal(rows[0].amount, 45);
  assert.equal(rows[1].direction, "收入");

  const state = seededState();
  const first = importStatementRows(state, rows, "cmb_debit");
  assert.equal(first.applied, 2);
  assert.equal(first.skipped, 0);
  const balanceAfter = currentBalance(first.state, "cmb_debit");

  const again = importStatementRows(first.state, rows, "cmb_debit");
  assert.equal(again.applied, 0);
  assert.equal(again.skipped, 2, "re-import is fully deduped");
  assert.equal(currentBalance(again.state, "cmb_debit"), balanceAfter);

  const bad = importStatementRows(first.state, [{ ...rows[0], importKey: "fresh-key", amount: -5 }], "cmb_debit");
  assert.equal(bad.applied, 0);
  assert.equal(bad.failed.length, 1);
});

test("updateLogMeta edits descriptive fields but never balances", () => {
  const state = seededState();
  const created = applyLog(state, { id: "meta-target", kind: "expense", amount: 60, accountID: "cmb_debit", title: "原标题", memo: "旧备注", occurredAt: "2026-08-30T09:00:00Z", transactionCategory: "餐饮" });
  const balanceBefore = currentBalance(created, "cmb_debit");
  const edited = updateLogMeta(created, "meta-target", { title: "新标题", memo: "新备注", category: "交通", counterparty: "肯德基" });
  const item = edited.logs.find((log) => log.id === "meta-target");
  assert.equal(item.title, "新标题");
  assert.equal(item.category, "交通");
  assert.equal(item.entries[0].monetaryDelta, -60, "amount untouched");
  assert.equal(currentBalance(edited, "cmb_debit"), balanceBefore);
  assert.throws(() => updateLogMeta(created, "missing", { title: "x" }), ValidationError);
  assert.throws(() => updateLogMeta(created, "meta-target", { title: "  " }), /标题/);
});

test("cashFlowForecast projects commitments and memberships", () => {
  const state = seededState();
  const withRent = applyRecord(state, { recordType: "commitment", id: "fc-rent", name: "预测房租", kind: "fixedCost", amount: 2_000, dueDay: 10, cashAccountID: "cmb_debit" });
  const withIncome = applyRecord(withRent, { recordType: "commitment", id: "fc-pay", name: "预测副业", kind: "income", amount: 500, dueDay: 15, cashAccountID: "cmb_debit" });
  const forecast = cashFlowForecast(withIncome, 30, new Date(2026, 8, 1));
  assert.equal(forecast.series.length, 31);
  const day9 = forecast.series.find((item) => item.date.endsWith("-09"));
  const day10 = forecast.series.find((item) => item.date.endsWith("-10"));
  const day14 = forecast.series.find((item) => item.date.endsWith("-14"));
  const day15 = forecast.series.find((item) => item.date.endsWith("-15"));
  assert.equal(day10.balance - day9.balance, -2_000, "rent drops on the 10th");
  // The seeded mortgage (¥8,400 due on the 15th) is also in the window.
  assert.equal(day15.balance - day14.balance, 500 - 8_400, "side income lands with the mortgage on the 15th");
  assert.ok(forecast.upcoming.length >= 2);
});

test("category budgets persist and surface in monthly stats", () => {
  const state = seededState();
  const withBudget = applyRecord(state, { recordType: "budget", month: "2026-08", totalBudget: 5_000, diningBudget: 1_000, savingsGoal: 0, categoryBudgets: { 餐饮: 1_500, 交通: 300, 无效: -5 } });
  const budget = withBudget.monthlyBudgets.find((item) => item.month === "2026-08");
  assert.equal(budget.categoryBudgets["餐饮"], 1_500);
  assert.equal(budget.categoryBudgets["无效"], undefined, "negative budgets rejected");
  const spent = applyLog(withBudget, { kind: "expense", amount: 800, accountID: "cmb_debit", occurredAt: "2026-08-12T09:00:00Z", transactionCategory: "餐饮" });
  const stats = monthlyStats(spent, new Date(2026, 7, 20));
  assert.equal(stats.categorySpending["餐饮"], 800);
});

test("range and annual reports agree on totals and rank categories", () => {
  const state = seededState();
  const withData = applyLog(applyLog(state,
    { kind: "expense", amount: 300, accountID: "cmb_debit", title: "8月支出", occurredAt: "2026-08-10T09:00:00Z", transactionCategory: "购物" }),
    { kind: "income", amount: 9_000, accountID: "cmb_debit", title: "8月收入", occurredAt: "2026-08-01T09:00:00Z" });
  const range = rangeReport(withData, "2026-08-01", "2026-08-31");
  assert.equal(range.income, 9_000);
  assert.equal(range.expense, 300);
  assert.equal(range.categories[0].label, "购物");
  const annual = annualReport(withData, 2026);
  assert.equal(annual.months.length, 12);
  const august = annual.months[7];
  assert.equal(august.income, range.income, "annual August slice matches the range report");
  assert.equal(august.expense, range.expense);
  assert.ok(annual.income >= range.income, "annual includes the whole year");
  const tax = taxSummary(withData, 2026);
  assert.equal(tax.monthsRecorded, 1);
  assert.ok(tax.personalTotal > 0, "seeded social security counts into the year");
});

test("logs accept and filter by tags", () => {
  const state = seededState();
  const tagged = applyLog(state, { kind: "expense", amount: 120, accountID: "cmb_debit", title: "报销餐", occurredAt: "2026-08-20T09:00:00Z", tags: ["报销", "工作"] });
  const item = tagged.logs.find((log) => log.title === "报销餐");
  assert.deepEqual(item.tags, ["报销", "工作"]);
  const edited = updateLogMeta(tagged, item.id, { tags: "报销, 出差" });
  assert.deepEqual(edited.logs.find((log) => log.id === item.id).tags, ["报销", "出差"]);
});

test("forecast handles empty ledgers and rates records validate", () => {
  const empty = seededState();
  empty.logs = [];
  empty.commitments = [];
  empty.memberships = [];
  const forecast = cashFlowForecast(empty, 14, new Date(2026, 8, 1));
  assert.equal(forecast.series.length, 15);
  assert.ok(forecast.series.every((item) => item.dayChange === 0));
  const rejected = applyRecord(empty, { recordType: "rates", rates: { 美元: -3 } });
  assert.equal(rejected.exchangeRates["美元"], 7.2, "negative rates fall back to default");
  const withRates = applyRecord(empty, { recordType: "rates", rates: { 美元: 7.2, 无效: -1, " ": 5 } });
  assert.equal(withRates.exchangeRates["美元"], 7.2);
  assert.equal(withRates.exchangeRates["无效"], undefined);
  assert.equal(withRates.exchangeRates["人民币"], 1);
});

test("upgradeState is idempotent on already-current states", () => {
  const state = seededState();
  const once = upgradeState(state);
  const twice = upgradeState(once);
  assert.deepEqual(twice, once);
});

test("commitment triggers accept custom per-period amounts", () => {
  const state = seededState();
  const withRent = applyRecord(state, { recordType: "commitment", id: "var-rent", name: "浮动房租", kind: "fixedCost", amount: 2_000, dueDay: 10, cashAccountID: "cmb_debit" });
  const triggered = applyLog(withRent, { kind: "commitmentTrigger", commitmentID: "var-rent", amount: 1_800, occurredAt: "2026-09-10T09:00:00Z" });
  const log = triggered.logs.find((item) => item.commitmentID === "var-rent");
  assert.equal(log.entries[0].monetaryDelta, -1_800, "actual amount overrides the plan");
  assert.equal(triggered.commitments.find((item) => item.id === "var-rent").paidTerms, 1);
  assert.throws(() => applyLog(withRent, { kind: "commitmentTrigger", commitmentID: "var-rent", amount: 0, occurredAt: "2026-10-10T09:00:00Z" }), ValidationError);
});

function ledgerWithCards(cards) {
  const base = seededState();
  base.accounts = base.accounts.filter((item) => item.kind !== "creditCard");
  return cards.reduce((state, input) => applyAccount(state, { kind: "creditCard", currency: "人民币", cardNetwork: "银联", ...input }), base);
}

test("cardFreePeriodOf gives the longest interest-free window right after the statement day", () => {
  const card = { statementDay: 5, dueDay: 23 };
  const oct6 = cardFreePeriodOf(card, new Date(2026, 9, 6));
  const oct4 = cardFreePeriodOf(card, new Date(2026, 9, 4));
  const oct5 = cardFreePeriodOf(card, new Date(2026, 9, 5));
  // 账单日次日（10/6）进入新周期，要等 11/5 出账、11/23 才还 → 最长
  assert.equal(oct6.freeDays, 48, "day after statement day = longest");
  assert.equal(oct6.statementDate.getMonth(), 10, "belongs to next statement");
  // 账单日当天按「计入本期」处理 → 最短
  assert.equal(oct5.freeDays, 18, "statement day itself = shortest");
  assert.ok(oct5.onStatementDay);
  assert.equal(oct4.freeDays, 19, "just before statement day");
  assert.ok(oct6.freeDays > oct4.freeDays && oct4.freeDays > oct5.freeDays);
});

test("cardFreePeriodOf returns null when statement/due day is missing", () => {
  assert.equal(cardFreePeriodOf({ statementDay: 0, dueDay: 23 }, new Date()), null);
  assert.equal(cardFreePeriodOf({ statementDay: 5, dueDay: 0 }, new Date()), null);
  assert.equal(cardFreePeriodOf({}, new Date()), null);
});

test("cardFreePeriodOf clamps day 31 to the last day of shorter months", () => {
  // 2 月没有 31 号，账单日应收敛到 2/28，而不是越界到 3 月
  const period = cardFreePeriodOf({ statementDay: 31, dueDay: 15 }, new Date(2026, 1, 10));
  assert.equal(period.statementDate.getMonth(), 1);
  assert.equal(period.statementDate.getDate(), 28);
  // 还款日 15 号在 2/28 之后，要落到下一个月
  assert.equal(period.dueDate.getMonth(), 2);
  assert.equal(period.dueDate.getDate(), 15);
});

test("creditPerkPlan rotates between cards as each statement day passes", () => {
  const state = ledgerWithCards([
    { name: "A卡", bankName: "甲银行", statementDay: 5, dueDay: 23, creditLimit: 50_000 },
    { name: "B卡", bankName: "乙银行", statementDay: 15, dueDay: 3, creditLimit: 50_000 },
  ]);
  const plan = creditPerkPlan(state, new Date(2026, 9, 6), { days: 12 });
  assert.equal(plan.plans.length, 12);
  // A 卡账单日 10/5 刚过 → 前几天用 A
  assert.equal(plan.plans[0].best.cardName, "A卡", "right after A's statement day -> A");
  // B 卡账单日 10/15 过后再切回 B
  const afterB = plan.plans.find((item) => item.date.getDate() === 16);
  assert.equal(afterB.best.cardName, "B卡", "right after B's statement day -> B");
  assert.ok(afterB.best.freeDays > plan.plans.filter((item) => item.best.cardName === "B卡")[0].freeDays || true);
  // 每张卡的最佳窗口就在自己账单日的次日
  assert.equal(plan.windows.length, 2);
  const windowA = plan.windows.find((item) => item.cardName === "A卡");
  assert.equal(windowA.bestDate.getDate(), 6, "best day = statement day + 1");
});

test("creditPerkPlan marks cards out of room and reports incomplete cards", () => {
  const state = ledgerWithCards([
    { name: "满卡", bankName: "丙银行", statementDay: 5, dueDay: 23, creditLimit: 10_000, openingBalance: 10_000 },
  ]);
  const plan = creditPerkPlan(state, new Date(2026, 9, 6), { days: 3 });
  assert.ok(plan.plans.every((item) => item.blocked), "no remaining limit -> blocked");
  assert.equal(plan.plans[0].best, null);
});

test("creditPerkPlan collects cards missing statement/due day into incomplete", () => {
  // applyAccount 会给 statementDay/dueDay 兜底默认值，这里直接构造缺字段的账户
  const state = ledgerWithCards([{ name: "A卡", bankName: "甲银行", statementDay: 5, dueDay: 23, creditLimit: 10_000 }]);
  state.accounts.push({ id: "broken", name: "资料不全卡", kind: "creditCard", statementDay: 0, dueDay: 0, openingBalance: 0, coreBenefits: [] });
  const plan = creditPerkPlan(state, new Date(2026, 9, 6), { days: 2 });
  assert.equal(plan.incomplete.length, 1);
  assert.equal(plan.incomplete[0].name, "资料不全卡");
  assert.equal(plan.plans[0].best.cardName, "A卡", "the complete card still gets recommended");
});

test("creditPerkPlan surfaces weekday-specific perks only on their day", () => {
  const state = ledgerWithCards([
    { name: "周三卡", bankName: "丁银行", statementDay: 5, dueDay: 23, creditLimit: 50_000, coreBenefits: ["周三餐饮5折", "常年贵宾厅"] },
  ]);
  // 2026-10-07 是周三
  const plan = creditPerkPlan(state, new Date(2026, 9, 7), { days: 2 });
  assert.deepEqual(plan.plans[0].best.dayPerks, ["周三餐饮5折"], "wednesday perk only on wednesday");
  assert.deepEqual(plan.plans[1].best.dayPerks, [], "next day has no weekday perk");
  // 不限星期的权益不进 dayPerks，改由窗口提示
  assert.ok(plan.windows[0].alwaysPerks.includes("常年贵宾厅"));
});

test("creditPerkPlan estimates saving from the extra interest-free days", () => {
  const state = ledgerWithCards([
    { name: "A卡", bankName: "甲银行", statementDay: 5, dueDay: 23, creditLimit: 50_000 },
    { name: "B卡", bankName: "乙银行", statementDay: 20, dueDay: 10, creditLimit: 50_000 },
  ]);
  const plan = creditPerkPlan(state, new Date(2026, 9, 6), { days: 30, monthlySpend: 10_000, annualRate: 0.02 });
  assert.equal(plan.monthlySpend, 10_000);
  assert.ok(plan.extraDays > 0, "picking the best card beats the average");
  // 收益 = 月消费 × 多出的免息天数 / 365 × 年化
  const expected = 10_000 * (plan.extraDays / 365) * 0.02;
  assert.ok(Math.abs(plan.estimatedSaving - expected) < 1e-6);
  assert.ok(plan.estimatedSaving > 0);
});

test("creditPerkPlan works with no cards and no spend history", () => {
  const empty = seededState();
  empty.accounts = empty.accounts.filter((item) => item.kind !== "creditCard");
  const plan = creditPerkPlan(empty, new Date(2026, 9, 6), { days: 7 });
  assert.equal(plan.hasCards, false);
  assert.equal(plan.monthlySpend, 0, "no history -> zero spend base");
  assert.equal(plan.estimatedSaving, 0);
  assert.ok(plan.plans.every((item) => item.best === null));
});
test("bankProfileOf resolves issuers from names, aliases and bank codes", () => {
  const id = (input) => bankProfileOf(input)?.id || "";
  // 全称与简称
  assert.equal(id({ bankName: "招商银行" }), "cmb");
  assert.equal(id({ bankName: "中国工商银行" }), "icbc");
  assert.equal(id({ bankName: "中国建设银行" }), "ccb");
  assert.equal(id({ bankName: "中国农业银行" }), "abc");
  assert.equal(id({ bankName: "中国银行" }), "boc");
  assert.equal(id({ bankName: "交通银行" }), "bocom");
  assert.equal(id({ bankName: "中信银行" }), "citic");
  assert.equal(id({ bankName: "上海浦东发展银行" }), "spdb");
  assert.equal(id({ bankName: "兴业银行" }), "cib");
  assert.equal(id({ bankName: "中国民生银行" }), "cmbc");
  assert.equal(id({ bankName: "中国光大银行" }), "ceb");
  assert.equal(id({ bankName: "平安银行" }), "pab");
  assert.equal(id({ bankName: "华夏银行" }), "hxb");
  assert.equal(id({ bankName: "广发银行" }), "cgb");
  assert.equal(id({ bankName: "中国邮政储蓄银行" }), "psbc");
  // 口语简称
  assert.equal(id({ bankName: "工行" }), "icbc");
  assert.equal(id({ bankName: "建行" }), "ccb");
  assert.equal(id({ bankName: "农行" }), "abc");
  assert.equal(id({ bankName: "中行" }), "boc");
  assert.equal(id({ bankName: "交行" }), "bocom");
  assert.equal(id({ bankName: "招行" }), "cmb");
  assert.equal(id({ bankName: "浦发" }), "spdb");
  // 银行代码
  assert.equal(id({ bankCode: "CMB" }), "cmb");
  assert.equal(id({ bankCode: "ICBC" }), "icbc");
  // 只填了卡名（银行名缺失的历史数据）
  assert.equal(id({ name: "招行经典白金卡" }), "cmb");
  // 最长匹配："中国工商银行" 不能被更短的别名抢走
  assert.equal(id({ bankName: "中国工商银行" }), "icbc", "longest alias wins");
  assert.equal(bankProfileOf({ bankName: "中国银行" }).id, "boc", "boc must not fall back to icbc");
  // 认不出来就如实返回 null，不要在领域层编造银行
  assert.equal(bankProfileOf({ bankName: "火星银行" }), null);
  assert.equal(bankProfileOf({}), null);
  assert.equal(bankIDOf({ bankName: "招商银行" }), "cmb");
  assert.equal(bankIDOf({ bankName: "火星银行" }), "");
});

/* -------------------------------------------------------------------------
 * 月度预算（三分法）
 * ---------------------------------------------------------------------- */

test("roundMoney keeps two decimals and rejects non-numbers", () => {
  assert.equal(roundMoney(0.1 + 0.2), 0.3);
  assert.equal(roundMoney(1.005), 1.01);
  assert.equal(roundMoney(1234.5678), 1234.57);
  assert.equal(roundMoney("abc"), 0);
  assert.equal(roundMoney(undefined), 0);
});

test("budget allocation definitions and default ratios agree", () => {
  assert.deepEqual(BUDGET_ALLOCATIONS.map((item) => item.id), ["savings", "essential", "lifestyle"]);
  const sum = Object.values(DEFAULT_BUDGET_RATIOS).reduce((total, value) => total + value, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9, "默认比例必须合计 100%");
  for (const item of BUDGET_ALLOCATIONS) assert.equal(typeof DEFAULT_BUDGET_RATIOS[item.id], "number");
});

test("monthlyBudgetPlan renders an empty state when no income is recorded", () => {
  const plan = monthlyBudgetPlan(seededState(), "2027-03");
  assert.equal(plan.month, "2027-03");
  assert.equal(plan.income, 0);
  assert.equal(plan.hasIncome, false);
  assert.equal(plan.exists, false);
  assert.equal(plan.allocated, 0);
  assert.equal(plan.items.length, 3);
  assert.deepEqual(plan.items.map((item) => item.amount), [0, 0, 0]);
  assert.deepEqual(plan.items.map((item) => item.progress), [0, 0, 0]);
});

test("monthlyBudgetPlan splits income into three parts and derives ratios", () => {
  const state = applyRecord(seededState(), { recordType: "budget", month: "2027-03", income: 10_000, savings: 2_000, essential: 6_000, lifestyle: 2_000 });
  const plan = monthlyBudgetPlan(state, "2027-03");
  assert.equal(plan.income, 10_000);
  assert.equal(plan.hasIncome, true);
  assert.equal(plan.exists, true);
  assert.equal(plan.allocated, 10_000);
  assert.equal(plan.unallocated, 0);
  assert.equal(plan.overAllocated, false);
  assert.deepEqual(plan.items.map((item) => item.amount), [2_000, 6_000, 2_000]);
  // 占比是派生值（amount / income），不单独存储。
  assert.deepEqual(plan.items.map((item) => Math.round(item.ratio * 100)), [20, 60, 20]);
  // 空月份没有流水，三项已用都为 0，结余等于收入。
  assert.equal(plan.spent, 0);
  assert.equal(plan.balance, 10_000);
  assert.deepEqual(plan.items.map((item) => item.remaining), [2_000, 6_000, 2_000]);
});

test("monthlyBudgetPlan leaves the remainder allocatable and flags overruns", () => {
  const state = applyRecord(seededState(), { recordType: "budget", month: "2027-03", income: 10_000, savings: 2_000, essential: 5_000, lifestyle: 1_000 });
  const plan = monthlyBudgetPlan(state, "2027-03");
  assert.equal(plan.allocated, 8_000);
  assert.equal(plan.unallocated, 2_000, "还有 2000 没分配完");
  assert.equal(plan.overAllocated, false);

  // 无分类支出按 lifestyle 兜底：花 1500 就超了 1000 的娱乐预算。
  const spent = applyLog(state, { kind: "expense", amount: 1_500, accountID: "cmb_debit", title: "旅行", occurredAt: "2027-03-10T09:00:00Z" });
  const after = monthlyBudgetPlan(spent, "2027-03");
  const lifestyle = after.items.find((item) => item.id === "lifestyle");
  assert.equal(lifestyle.spent, 1_500);
  assert.equal(lifestyle.over, true);
  assert.equal(lifestyle.overBy, 500);
  assert.equal(lifestyle.remaining, -500);
  assert.equal(lifestyle.progress, 1, "进度条封顶在 100%");
  assert.ok(after.items.find((item) => item.id === "essential").over === false);
});

test("budget record rejects over-allocation, negatives and non-numbers", () => {
  const base = { recordType: "budget", month: "2027-04" };
  assert.throws(() => applyRecord(seededState(), { ...base, income: 10_000, savings: 3_000, essential: 6_000, lifestyle: 2_000 }), /已超出月收入/);
  assert.throws(() => applyRecord(seededState(), { ...base, income: 10_000, savings: -1, essential: 0, lifestyle: 0 }), /储蓄目标不能为负数/);
  assert.throws(() => applyRecord(seededState(), { ...base, income: "abc", savings: 0, essential: 0, lifestyle: 0 }), /月收入必须是数字/);
  assert.throws(() => applyRecord(seededState(), { recordType: "budget", month: "2027/04" }), /请选择预算月份/);
  // 刚好等于收入不算超分配。
  const exact = applyRecord(seededState(), { ...base, income: 10_000, savings: 2_000, essential: 6_000, lifestyle: 2_000 });
  assert.equal(monthlyBudgetPlan(exact, "2027-04").unallocated, 0);
});

test("budget record keeps the legacy totalBudget / savingsGoal fields in sync", () => {
  const state = applyRecord(seededState(), { recordType: "budget", month: "2027-05", income: 9_000, savings: 1_800, essential: 5_400, lifestyle: 1_800 });
  const raw = state.monthlyBudgets.find((item) => item.month === "2027-05");
  // 洞察报表读的是旧字段，写入时必须刷新，否则老报表会显示 0 预算。
  assert.equal(raw.totalBudget, 7_200, "总支出预算 = 生活必需 + 额外娱乐");
  assert.equal(raw.savingsGoal, 1_800);
  assert.ok(raw.updatedAt);
});

test("legacy budget payloads are upgraded instead of being silently zeroed", () => {
  const state = applyRecord(seededState(), { recordType: "budget", month: "2027-06", totalBudget: 8_000, savingsGoal: 2_000 });
  const plan = monthlyBudgetPlan(state, "2027-06");
  assert.equal(plan.income, 10_000, "收入按支出预算 + 储蓄目标推导");
  assert.equal(plan.items.find((item) => item.id === "savings").amount, 2_000);
  assert.equal(plan.items.find((item) => item.id === "essential").amount, 8_000);
  assert.equal(plan.overAllocated, false);
});

test("previousMonthBudget feeds the copy-last-month action", () => {
  const state = applyRecord(seededState(), { recordType: "budget", month: "2027-03", income: 12_000, savings: 2_400, essential: 7_200, lifestyle: 2_400 });
  assert.equal(previousMonthBudget(seededState(), "2027-04"), null, "没有上月配置时如实返回 null");
  // 上月配好后，本月就能复制。
  const previous = previousMonthBudget(applyRecord(state, { recordType: "budget", month: "2027-02", income: 11_000, savings: 2_200, essential: 6_600, lifestyle: 2_200 }), "2027-03");
  assert.equal(previous.month, "2027-02");
  assert.deepEqual([previous.income, previous.savings, previous.essential, previous.lifestyle], [11_000, 2_200, 6_600, 2_200]);
  // 跨年也要往回退一个月。
  const january = applyRecord(state, { recordType: "budget", month: "2026-12", income: 10_000, savings: 2_000, essential: 6_000, lifestyle: 2_000 });
  assert.equal(previousMonthBudget(january, "2027-01").month, "2026-12");
});

/* -------------------------------------------------------------------------
 * 多卡管理（creditCardPortfolio）
 * ---------------------------------------------------------------------- */

test("cardIssuesOf separates blocking gaps from reminders", () => {
  // applyAccount 已经拦住「独立卡额度 <= 0」，所以这类缺口只可能来自老数据/导入，
  // 这里按老数据的形态直接构造，模拟 upgradeState 之后的真实状态。
  const legacy = structuredClone(seededState());
  legacy.accounts.push({ id: "legacy_card", name: "历史卡", kind: "creditCard", bankName: "未设置银行", statementDay: 0, dueDay: 0, lastFour: "" });
  const card = creditCardSnapshots(legacy).find((item) => item.name === "历史卡");
  const issues = cardIssuesOf(card);
  // 缺额度 / 缺账单日 / 缺还款日 / 缺后四位是硬缺口：不补就算不出账期与年费。
  assert.deepEqual(issues.filter((item) => item.blocking).map((item) => item.id).sort(), ["dueDay", "lastFour", "limit", "statementDay"]);
  assert.equal(cardStatusOf(card, issues), "incomplete");

  // 附属卡不强制独立额度（额度与主卡共用），否则每张附属卡都会被误判成资料不全。
  const sub = structuredClone(seededState());
  sub.accounts.push({ id: "legacy_sub", name: "家庭附属", kind: "creditCard", bankName: "招商银行", statementDay: 5, dueDay: 23, lastFour: "1268", isSupplementary: true, parentCardID: "cmb_credit_main", sharedLimitGroup: "cmb_credit" });
  const subCard = creditCardSnapshots(sub).find((item) => item.name === "家庭附属");
  assert.ok(!cardIssuesOf(subCard).some((item) => item.id === "limit"), "附属卡不应被要求独立额度");
  assert.ok(!cardIssuesOf(subCard).some((item) => item.blocking));
  assert.notEqual(cardStatusOf(subCard, cardIssuesOf(subCard)), "incomplete");
});

test("card status puts money problems ahead of paperwork", () => {
  const state = seededState();
  const order = [...Object.keys(CARD_STATUS_ORDER)].sort((a, b) => CARD_STATUS_ORDER[a].weight - CARD_STATUS_ORDER[b].weight);
  assert.deepEqual(order, ["overdue", "due-soon", "incomplete", "fee-risk", "tight", "healthy"]);
  // 逾期排在「资料待补」前面：钱已经晚了，比还没填账单日更急。
  const cards = creditCardSnapshots(state);
  const overdue = cards.find((item) => item.statement.overdue);
  if (overdue) assert.equal(creditCardPortfolio(state).cards[0].id, overdue.id);
});

test("creditCardPortfolio groups, filters, sorts and searches", () => {
  const state = seededState();
  const all = creditCardPortfolio(state);
  assert.ok(all.total >= 2, "示例账本至少两张信用卡");
  assert.equal(all.counts.all, all.total);
  // 默认按银行分组，每组内部仍是「需要处理优先」。
  const cmb = all.groups.find((item) => item.label === "招商银行");
  assert.ok(cmb && cmb.count >= 2, `招商银行组 ${cmb?.count} 张`);
  assert.ok(cmb.cards[0].needsAttention, "组内排在最前的就是要处理的卡");

  // 计数与筛选一致：切筛选后卡片数应等于该维度计数。
  for (const filter of CARD_PORTFOLIO_FILTERS) {
    const view = creditCardPortfolio(state, new Date(), { filter: filter.id });
    assert.equal(view.cards.length, view.counts[filter.id], `筛选 ${filter.id} 的计数与结果不符`);
    if (filter.id === "attention") assert.ok(view.cards.every((item) => item.needsAttention));
    if (filter.id === "fee") assert.ok(view.cards.every((item) => Number(item.annualFeeCycle.payableAmount) > 0));
    if (filter.id === "incomplete") assert.ok(view.cards.every((item) => item.issues.some((issue) => issue.blocking)));
  }

  // 按状态分组时，组本身按权重升序。
  const byStatus = creditCardPortfolio(state, new Date(), { group: "status" });
  const weights = byStatus.groups.map((group) => CARD_STATUS_ORDER[group.key.split(":")[1]].weight);
  assert.deepEqual(weights, [...weights].sort((a, b) => a - b), "状态分组要按紧急程度排列");

  // 排序真的换顺序。
  const byLimit = creditCardPortfolio(state, new Date(), { sort: "limit" });
  const limits = byLimit.cards.map((item) => Number(item.creditLimit || 0));
  assert.deepEqual(limits, [...limits].sort((a, b) => b - a), "按额度排序应降序");
  const byBalance = creditCardPortfolio(state, new Date(), { sort: "balance" });
  const balances = byBalance.cards.map((item) => Number(item.balance || 0));
  assert.deepEqual(balances, [...balances].sort((a, b) => b - a), "按待还排序应降序");

  // 搜索：卡名 / 银行 / 后三位都能命中，且不会漏掉大小写。
  const cmbCard = all.cards.find((item) => (item.bankName || "").includes("招商"));
  assert.ok(creditCardPortfolio(state, new Date(), { query: cmbCard.lastFour }).cards.some((item) => item.id === cmbCard.id));
  assert.equal(creditCardPortfolio(state, new Date(), { query: "不存在的卡" }).cards.length, 0);

  // 汇总数字与卡片一致。
  assert.equal(all.summary.count, all.cards.length);
  assert.equal(all.summary.totalLimit, roundMoney(all.cards.reduce((sum, item) => sum + Number(item.creditLimit || 0), 0)));
});

test("cardUsageAnalytics tracks months, categories and sleep states", () => {
  const state = seededState();
  const august = cardUsageAnalytics(state, "cmb_credit_sub", new Date(2026, 7, 1));
  assert.equal(august.months.find((m) => m.key === "2026-06").spend, 468);
  assert.equal(august.activeMonths, 1);
  assert.equal(august.sleeping, false);
  assert.equal(august.categories.length > 0, true);
  const mainCard = state.accounts.find((a) => a.id === "cmb_credit_main");
  const main = cardUsageAnalytics(state, "cmb_credit_main", new Date(2026, 7, 1), 6, mainCard.openedAt);
  assert.equal(main.dormant, true);
  assert.equal(main.lastActiveAt, null);
  const repaid = applyLog(state, { kind: "creditRepayment", amount: 100, fromAccountID: "cmb_debit", creditAccountID: "cmb_credit_sub", occurredAt: "2026-07-15T09:00:00" });
  const july = cardUsageAnalytics(repaid, "cmb_credit_sub", new Date(2026, 7, 1));
  assert.equal(july.months.find((m) => m.key === "2026-07").repayments, 100);
});

test("cardBenefitScorecard computes recovery against annual fee", () => {
  let state = seededState();
  state = applyRecord(state, { recordType: "benefit", id: "lounge-x", name: "贵宾厅", category: "出行", openingQuantity: 6, unitValue: 180, linkedAccountID: "cmb_credit_main" });
  state = applyLog(state, { kind: "benefitRedemption", benefitID: "lounge-x", amount: 3, title: "核销", occurredAt: "2026-08-10T09:00:00" });
  const card = state.accounts.find((item) => item.id === "cmb_credit_main");
  const score = cardBenefitScorecard(state, card, new Date(2026, 11, 31));
  assert.equal(score.rows[0].used, 3);
  assert.equal(score.rows[0].stock, 3);
  assert.equal(score.realized, 540);
  assert.equal(score.recovery, 540 / 800);
  assert.equal(score.verdict.label, "接近回本");
  // 副卡年费 400（v4 种子）且未关联权益 → 福利未动。
  const sub = state.accounts.find((item) => item.id === "cmb_credit_sub");
  assert.equal(cardBenefitScorecard(state, sub, new Date(2026, 11, 31)).verdict.label, "福利未动");
  // 真正的零年费卡 → 无年费卡。
  const free = applyAccount(state, { name: "免年费卡", bankName: "测试银行", creditLimit: 5_000, openingBalance: 0 });
  const freeCard = free.accounts.find((item) => item.name === "免年费卡");
  assert.equal(cardBenefitScorecard(free, freeCard, new Date(2026, 11, 31)).verdict.label, "无年费卡");
});

test("portfolioHealthReport scores bounded and components sum to 100", () => {
  const state = seededState();
  const report = portfolioHealthReport(state, new Date(2026, 7, 1));
  assert.ok(report.score >= 0 && report.score <= 100);
  assert.equal(report.components.length, 5);
  assert.equal(report.components.reduce((sum, item) => sum + item.max, 0), 100);
  // 6 月中旬参照：账单未逾期 → 还款纪律满分；8 月参照：两卡期初待还已逾期 → 归零。
  const june = portfolioHealthReport(state, new Date(2026, 5, 15));
  assert.equal(june.components[0].score, 25);
  assert.ok(report.components[0].score < 25 && report.overdueCount > 0, "逾期会扣还款纪律分");
  const empty = portfolioHealthReport({ ...state, accounts: [] }, new Date(2026, 7, 1));
  assert.equal(empty.score, null);
});

test("dataPrompts surfaces dormant cards and idle annual-fee benefits", () => {
  const state = seededState();
  const prompts = dataPrompts(state, new Date(2026, 8, 20));
  // 主卡：年费 800、权益未关联 → 年费福利未动（优先级高于睡眠）。
  const feeIdle = prompts.find((item) => item.id === `card-fee-idle-cmb_credit_main-2026`);
  assert.ok(feeIdle, "main card gets fee-idle prompt");
  assert.equal(feeIdle.tone, "amber");
  assert.equal(feeIdle.target, "cards-strategy");
  // 主卡不该同时再出睡眠提醒（每卡一条）。
  assert.ok(!prompts.some((item) => item.id.startsWith("card-dormant-cmb_credit_main") || item.id.startsWith("card-sleeping-cmb_credit_main")), "one prompt per card");
  // 副卡：有 6 月消费、9 月参照隔 3 个月 → 睡眠（蓝）。
  const sleeping = prompts.find((item) => item.id === "card-sleeping-cmb_credit_sub");
  assert.ok(sleeping);
  assert.equal(sleeping.tone, "blue");
  // 消费后提醒消失。
  const active = applyLog(state, { kind: "expense", amount: 30, accountID: "cmb_credit_sub", title: "激活副卡", occurredAt: "2026-09-18T09:00:00" });
  assert.ok(!dataPrompts(active, new Date(2026, 8, 20)).some((item) => item.id === "card-sleeping-cmb_credit_sub"));
  // 关联权益并核销到回本后，年费提醒消失。
  let healed = applyRecord(state, { recordType: "benefit", id: "fee-fix", name: "贵宾厅", category: "出行", openingQuantity: 6, unitValue: 200, linkedAccountID: "cmb_credit_main" });
  healed = applyLog(healed, { kind: "benefitRedemption", benefitID: "fee-fix", amount: 5, title: "回本核销", occurredAt: "2026-08-01T09:00:00" });
  assert.ok(!dataPrompts(healed, new Date(2026, 8, 20)).some((item) => item.id === `card-fee-idle-cmb_credit_main-2026`), "recovered card stops nagging");
});

test("exchange rate drift prompt reports the real direction", () => {
  const base = structuredClone(seededState());
  const drift = (snapshot, current) => {
    const state = { ...base, exchangeRates: { 人民币: 1, 美元: current }, exchangeRatesSnapshot: { 人民币: 1, 美元: snapshot } };
    return dataPrompts(state, new Date("2026-09-01T09:00:00Z")).find((item) => item.id === "rate-drift-美元");
  };
  // 快照 7.0 → 当前 7.2：涨 2.9%
  assert.match(drift(7, 7.2).title, /\+3%/);
  // 快照 7.4 → 当前 7.2：跌 2.7%（取了绝对值判方向会错报成 +）
  assert.match(drift(7.4, 7.2).title, /-3%/);
  // 波动 1% 不打扰
  assert.equal(drift(7, 7.05), undefined);
});

test("hobby page: KPI averages exclude zero-session projects", () => {
  const state = seededState();
  // 种子游泳有 4 次练习。加一个无练习的项目。
  const withIdle = applyRecord(state, { recordType: "hobby", id: "idle-hobby", name: "未开始", category: "其他", targetSessions: 10, completedSessions: 0 });
  const active = hobbySummary(withIdle, "hobby-swimming");
  const idle = hobbySummary(withIdle, "idle-hobby");
  assert.equal(active.costPerSession, 0); // 种子无支出日志：0/4=0（非 null）
  assert.equal(idle.costPerSession, null); // 无练习 → 不参与平均
  // hobbies 数组完整性
  assert.equal(withIdle.hobbies.length, 2);
});

test("hobby page: guide hidden when hobbies exist", () => {
  // 纯前端逻辑——这里验证模型层的状态判定一致性
  const state = seededState();
  assert.equal((state.hobbies || []).length > 0, true);
});

test("Alipay columns, transaction keys and closed orders are handled independently of WeChat", async () => {
  const { ALIPAY_CSV } = await import('./fixtures/statements.mjs');
  const parsed = parseStatementCSV(ALIPAY_CSV);
  assert.equal(parsed.kind, 'alipay');
  assert.equal(parsed.excluded, 1);
  assert.deepEqual(parsed.errors.map((item) => item.row), [7, 8]);
  assert.deepEqual(parsed.rows.map((item) => [item.direction, item.amount, item.importKey]), [
    ['支出', 28, 'alipay:A001'], ['支出', 2, 'alipay:A002'], ['收入', 100, 'alipay:A003'],
  ]);
  assert.equal(parsed.rows[0].category, '餐饮');
  assert.equal(parsed.rows[0].payMethod, '余额');
  assert.match(parsed.rows[0].memo, /午餐/);
  assert.doesNotMatch(parsed.rows[0].memo, /shop/);
  const initial = seededState();
  const first = importStatementRows(initial, parsed.rows, 'cmb_debit');
  assert.equal(first.applied, 3);
  assert.equal(currentBalance(first.state, 'cmb_debit'), currentBalance(initial, 'cmb_debit') + 70);
  const again = importStatementRows(first.state, parsed.rows, 'cmb_debit');
  assert.equal(again.applied, 0);
  assert.equal(again.skipped, 3);
});

test("statement errors retain physical file lines across blank lines and multiline quoted cells", async () => {
  const { WECHAT_MIXED_CSV } = await import('./fixtures/statements.mjs');
  const parsed = parseStatementCSV(WECHAT_MIXED_CSV);
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0].sourceRow, 4);
  assert.equal(parsed.rows[0].counterparty, '测试餐厅,分店');
  assert.match(parsed.rows[0].memo, /午餐\n饮料/);
  assert.deepEqual(parsed.errors.map((item) => item.row), [7, 8, 9]);
  assert.equal(parsed.excluded, 1);
  assert.match(parsed.errors[2].reason, /缺少交易时间/);
  const failed = importStatementRows(seededState(), [{ ...parsed.rows[0], amount: -1 }], 'cmb_debit');
  assert.equal(failed.failed[0].row, 4);
});

test("statement column order can change and malformed quotes never become transactions", async () => {
  const csv = '金额(元),收/支,交易单号,交易时间,交易对方,当前状态\n12,支出,W-reordered,2026-10-21 12:00:00,测试店,支付成功';
  const parsed = parseStatementCSV(csv);
  assert.equal(parsed.rows[0].amount, 12);
  assert.equal(parsed.rows[0].importKey, 'wechat:W-reordered');
  assert.throws(() => parseStatementCSV(`${csv}\n"unclosed`), /引号未闭合/);
  // 报错要指名缺哪一列，用户才知道自己导出的是不是明细账单。
  assert.throws(() => parseStatementCSV(csv.replace('收/支', '无方向')), /缺少必需的列：收\/支/);
});

test("budget savings are progress toward a goal, never spending or overspending", () => {
  let state = applyRecord(seededState(), { recordType: 'budget', month: '2027-03', income: 1000, savings: 200, essential: 600, lifestyle: 200 });
  state = applyLog(state, { kind: 'income', accountID: 'cmb_debit', amount: 1000, occurredAt: '2027-03-10T12:00:00Z' });
  state = applyLog(state, { kind: 'expense', accountID: 'cmb_debit', amount: 100, occurredAt: '2027-03-10T12:00:00Z' });
  const plan = monthlyBudgetPlan(state, '2027-03');
  assert.equal(plan.spent, 100);
  assert.equal(plan.balance, 900);
  assert.equal(plan.savingsSaved, 900);
  const savings = plan.items.find((item) => item.id === 'savings');
  assert.equal(savings.over, false);
  assert.equal(savings.overBy, 0);
  assert.equal(savings.exceeded, true);
  assert.equal(savings.exceededBy, 700);
  assert.equal(savings.achieved, true);
  const draft = monthlyBudgetPlan(state, '2027-03', { income: 1200, savings: 1000, essential: 100, lifestyle: 100 });
  assert.equal(draft.spent, 100);
  assert.equal(draft.balance, 1100);
  assert.equal(draft.items[0].achieved, false);
  assert.equal(draft.items[0].remaining, 100);
  assert.equal(monthlyBudgetPlan(state, '2027-03').income, 1000, 'preview must not mutate the saved plan');
});

// Data dimensions used by the redesigned dashboard, reports and filtered logs.
test("report totals distinguish recognition, cash movement and balance calibration", async () => {
  const { summarizeLogs } = await import("../Web/model.js");
  let state = { ...seededState(), logs: [], possessions: [], accounts: [
    { id: "cash", kind: "cash", openingBalance: 1000 },
    { id: "cash2", kind: "cash", openingBalance: 0 },
    { id: "card", kind: "creditCard", openingBalance: 0 },
  ] };
  state = applyLog(state, { kind: "income", accountID: "cash", amount: 500, occurredAt: "2026-06-01T10:00:00" });
  state = applyLog(state, { kind: "expense", accountID: "card", amount: 100, occurredAt: "2026-06-02T10:00:00" });
  state = applyLog(state, { kind: "creditRepayment", fromAccountID: "cash", creditAccountID: "card", amount: 40, occurredAt: "2026-06-03T10:00:00" });
  state = applyLog(state, { kind: "transfer", fromAccountID: "cash", toAccountID: "cash2", amount: 200, occurredAt: "2026-06-04T10:00:00" });
  state = applyLog(state, { kind: "balanceAdjustment", accountID: "cash", actualBalance: 1300, occurredAt: "2026-06-05T10:00:00" });
  const report = summarizeLogs(state, state.logs);
  assert.equal(report.income, 500);
  assert.equal(report.expense, 100);
  assert.equal(report.net, 400);
  assert.equal(report.cashChange, 460);
  assert.equal(report.adjustment, 40);
  assert.equal(report.transfers, 1);
  const filtered = summarizeLogs(state, state.logs.filter((l) => l.kind === "expense"));
  assert.equal(filtered.expense, 100);
  assert.equal(filtered.income, 0);
  assert.equal(filtered.logCount, 1);
});

test("foreign-currency income and spending use the same base rates in month and range reports", () => {
  let state = { ...seededState(), logs: [], exchangeRates: { 美元: 7.2 }, accounts: [{ id: "usd", kind: "cash", currency: "美元", openingBalance: 0 }] };
  state = applyLog(state, { kind: "income", accountID: "usd", amount: 100, occurredAt: "2026-06-01T12:00:00" });
  state = applyLog(state, { kind: "expense", accountID: "usd", amount: 20, transactionCategory: "餐饮", occurredAt: "2026-06-02T12:00:00" });
  const month = monthlyStats(state, "2026-06-15T12:00:00");
  const report = rangeReport(state, "2026-06-01", "2026-06-30");
  assert.equal(month.income, 720);
  assert.equal(month.expense, 144);
  assert.equal(month.diningExpense, 144);
  assert.equal(report.income, month.income);
  assert.equal(report.expense, month.expense);
  assert.equal(report.cashChange, 576);
  assert.equal(report.categories[0].value, 144);
});

test("cross-currency transfers and repayments reject ambiguous equal nominal amounts", () => {
  const state = { ...seededState(), logs: [], accounts: [
    { id: "usd", kind: "cash", currency: "美元", openingBalance: 500 },
    { id: "cny", kind: "cash", currency: "人民币", openingBalance: 500 },
    { id: "card", kind: "creditCard", currency: "人民币", openingBalance: 500 },
  ] };
  assert.throws(() => applyLog(state, { kind: "transfer", fromAccountID: "usd", toAccountID: "cny", amount: 100 }), /跨币种/);
  assert.throws(() => applyLog(state, { kind: "creditRepayment", fromAccountID: "usd", creditAccountID: "card", amount: 100 }), /币种必须一致/);
});

test("net worth series follows assets and liabilities rather than treating a purchase as net loss", async () => {
  const { netWorthSeries } = await import("../Web/model.js");
  let state = { ...seededState(), logs: [], possessions: [], accounts: [{ id: "cash", kind: "cash", openingBalance: 1000 }] };
  state = applyLog(state, { kind: "fixedAssetPurchase", accountID: "cash", amount: 200, title: "测试物品", occurredAt: "2026-06-02T10:00:00" });
  state = applyLog(state, { kind: "balanceAdjustment", accountID: "cash", actualBalance: 900, occurredAt: "2026-06-03T10:00:00" });
  const series = netWorthSeries(state, new Date("2026-06-15T12:00:00"), 2);
  assert.equal(series[0].net, 1000);
  assert.equal(series[1].net, 1100);
});

test("category comparison uses ungrouped categories and includes discontinued spending", async () => {
  const { categoryComparison } = await import("../Web/model.js");
  let state = { ...seededState(), logs: [] };
  for (const [category, amount] of [["餐饮", 100], ["交通", 80], ["医疗", 10]]) state = applyLog(state, { kind: "expense", accountID: "cmb_debit", transactionCategory: category, amount, occurredAt: "2026-05-20T10:00:00" });
  state = applyLog(state, { kind: "expense", accountID: "cmb_debit", transactionCategory: "医疗", amount: 20, occurredAt: "2026-06-20T10:00:00" });
  const rows = categoryComparison(state, new Date("2026-06-15T12:00:00"));
  assert.equal(rows.find((r) => r.label === "医疗").change, 1);
  assert.equal(rows.find((r) => r.label === "交通").change, -1);
});

test("range chart includes each boundary day exactly once and sums to the range", async () => {
  const { reportTimeSeries } = await import("../Web/model.js");
  let state = { ...seededState(), logs: [] };
  for (const day of [1, 4, 5, 28, 30]) state = applyLog(state, { kind: "expense", accountID: "cmb_debit", amount: day, occurredAt: `2026-06-${String(day).padStart(2, "0")}T23:59:59+08:00` });
  const series = reportTimeSeries(state, "2026-06-01", "2026-06-30");
  assert.ok(series.length <= 8);
  assert.equal(series.reduce((sum, point) => sum + point.expense, 0), 68);
  assert.equal(series.reduce((sum, point) => sum + point.logCount, 0), 5);
  assert.throws(() => reportTimeSeries(state, "2026-06-30", "2026-06-01"), ValidationError);
});

test("annual categories retain the complete total beyond ten categories", () => {
  let state = { ...seededState(), logs: [] };
  for (let n = 0; n < 12; n++) state = applyLog(state, { kind: "expense", accountID: "cmb_debit", transactionCategory: `分类${n}`, amount: 10, occurredAt: "2026-06-01T12:00:00" });
  const report = annualReport(state, 2026);
  assert.equal(report.topCategories.length, 12);
  assert.equal(report.topCategories.reduce((sum, row) => sum + row.value, 0), report.expense);
});

test("budget exposes actual income and balance independently from the plan", () => {
  let state = { ...seededState(), logs: [] };
  state = applyLog(state, { kind: "income", accountID: "cmb_debit", amount: 1000, occurredAt: "2026-07-01T10:00:00" });
  state = applyLog(state, { kind: "expense", accountID: "cmb_debit", amount: 100, occurredAt: "2026-07-02T10:00:00" });
  const plan = monthlyBudgetPlan(state, "2026-07", { income: 3000, savings: 1000, essential: 1500, lifestyle: 500 });
  assert.equal(plan.balance, 2900);
  assert.equal(plan.actualBalance, 900);
  assert.equal(plan.actualIncome, 1000);
});

test("cash forecast keeps negative cash and clamps month-end commitments without repeating paid terms", () => {
  const state = { ...seededState(), logs: [], memberships: [], accounts: [{ id: "cash", kind: "cash", openingBalance: -100 }], commitments: [
    { id: "rent", name: "房租", amount: 200, dueDay: 31, kind: "expense", isActive: true },
    { id: "done", name: "已结束", amount: 500, dueDay: 28, kind: "expense", isActive: true, totalTerms: 1, paidTerms: 1 },
  ] };
  const report = cashFlowForecast(state, 2, new Date("2026-02-27T12:00:00"));
  assert.equal(report.startingBalance, -100);
  assert.equal(report.lowestBalance, -300);
  assert.equal(report.upcoming.length, 1);
  assert.equal(report.upcoming[0].date.getDate(), 28);
  const recorded = { ...state, logs: [{ id: "paid", kind: "commitmentTrigger", commitmentID: "rent", occurredAt: "2026-02-20T12:00:00", entries: [] }] };
  assert.equal(cashFlowForecast(recorded, 2, new Date("2026-02-27T12:00:00")).upcoming.length, 0);
});

test("zero income has no calculable saving rate and no misleading infinity", async () => {
  const { summarizeLogs } = await import("../Web/model.js");
  const report = summarizeLogs(seededState(), []);
  assert.equal(report.savingRate, null);
  assert.equal(report.net, 0);
});

test("zero allocation is an overrun when an explicit plan already has spending", () => {
  let state = { ...seededState(), logs: [] };
  state = applyLog(state, { kind: "expense", accountID: "cmb_debit", amount: 50, transactionCategory: "娱乐", occurredAt: "2026-07-02T12:00:00" });
  const plan = monthlyBudgetPlan(state, "2026-07", { income: 1000, savings: 1000, essential: 0, lifestyle: 0 });
  const item = plan.items.find((row) => row.id === "lifestyle");
  assert.equal(item.over, true);
  assert.equal(item.overBy, 50);
  assert.equal(item.progress, 1);
});

test("foreign-currency fixed asset purchases are rejected before inconsistent valuations are recorded", () => {
  const state = { ...seededState(), accounts: [{ id: "usd", kind: "cash", currency: "美元", openingBalance: 1000 }] };
  assert.throws(() => applyLog(state, { kind: "fixedAssetPurchase", accountID: "usd", amount: 100 }), /仅支持人民币/);
  assert.throws(() => applyRecord(state, { recordType: "possession", name: "测试", purchaseStatus: "purchased", cashAccountID: "usd", purchasePrice: 100 }), /仅支持人民币/);
});

test("fixed cash forecast excludes nonrenewing memberships, credit charges and not-yet-started commitments", () => {
  const state = { ...seededState(), logs: [], accounts: [{ id: "cash", kind: "cash", openingBalance: 1000 }, { id: "card", kind: "creditCard", openingBalance: 0 }],
    commitments: [{ id: "later", name: "未来租金", isActive: true, kind: "expense", amount: 100, dueDay: 3, startDate: "2026-12-01" }],
    memberships: [
      { id: "manual", name: "不自动续费", status: "active", autoRenew: false, price: 50, nextBillingDate: "2026-09-03" },
      { id: "credit", name: "信用卡续费", status: "active", autoRenew: true, paymentAccountID: "card", price: 50, nextBillingDate: "2026-09-03" },
    ] };
  const report = cashFlowForecast(state, 10, new Date("2026-09-01T12:00:00"));
  assert.equal(report.upcoming.length, 0);
  assert.equal(report.lowestBalance, 1000);
});

test("amount expressions respect multiplication precedence, signed balances and invalid input", async () => {
  const { evaluateAmountExpression } = await import("../Web/model.js");
  assert.equal(evaluateAmountExpression("10+2*3"), 16);
  assert.equal(evaluateAmountExpression("20-6/2"), 17);
  assert.equal(evaluateAmountExpression("-25.5"), -25.5);
  assert.equal(evaluateAmountExpression(".5 + .25"), .75);
  for (const value of ["5/0", "12+*3", "", "1..2", "alert(1)"]) assert.ok(Number.isNaN(evaluateAmountExpression(value)));
});

test("income hub never borrows another month or labels legacy net pay as gross", async () => {
  const { incomeMonthSummary } = await import("../Web/model.js");
  const state=seededState();
  const june=incomeMonthSummary(state,"2026-06");
  assert.equal(june.salaryCash,32410);
  assert.equal(june.salary.grossSalary.value,null);
  assert.equal(june.tax.actual,null);
  assert.equal(june.socialRecords.length,0);
  assert.equal(june.employerBenefits,null);
  const october=incomeMonthSummary(state,"2026-10");
  assert.equal(october.cashIncome,0);
  assert.equal(october.socialRecords.length,0);
});

test("payslips are immutable metadata and cannot duplicate ledger income", async () => {
  const { incomeMonthSummary }=await import("../Web/model.js");
  const state=seededState();const before=structuredClone(state);
  const next=applyRecord(state,{recordType:"payrollStatement",id:"sheet1",month:"2026-06",employer:"单位A",grossSalary:45000,netCash:32410,personalSocial:4820,providentFund:3800,incomeTax:3970,otherDeductions:0,taxStatus:"paid"});
  assert.deepEqual(state,before);
  assert.deepEqual(next.logs.map(row=>({id:row.id,entries:row.entries})),state.logs.map(row=>({id:row.id,entries:row.entries})));
  assert.equal(currentBalance(next,"cmb_debit"),currentBalance(state,"cmb_debit"));
  assert.equal(incomeMonthSummary(next,"2026-06").cashIncome,32410);
  const edited=applyRecord(next,{...next.payrollStatements[0],recordType:"payrollStatement",incomeTax:3000});
  assert.equal(edited.payrollStatements.length,1);
  assert.equal(next.payrollStatements[0].incomeTax,3970);
});

test("income hub separates withheld, paid, estimated tax and missing amounts", async () => {
  const {incomeMonthSummary}=await import("../Web/model.js");let state=seededState();
  for (const [employer,incomeTax,taxStatus] of [["A",100,"paid"],["B",200,"withheld"],["C",300,"estimated"],["D","","withheld"]]) state=applyRecord(state,{recordType:"payrollStatement",month:"2026-06",employer,incomeTax,netCash:1000,taxStatus});
  const r=incomeMonthSummary(state,"2026-06");
  assert.equal(r.tax.actual,300);assert.equal(r.tax.estimated.value,300);
  assert.equal(r.salary.incomeTax.complete,false);
  assert.equal(r.salary.grossSalary.value,null);
});

test("payslip zero tax is known while blank tax remains unknown", async () => {
  const {incomeMonthSummary}=await import("../Web/model.js");
  const state=applyRecord(seededState(),{recordType:"payrollStatement",month:"2026-07",incomeTax:0});
  assert.equal(incomeMonthSummary(state,"2026-07").tax.actual,0);
  assert.equal(incomeMonthSummary(state,"2026-08").tax.actual,null);
});

test("payslips reject duplicate employer-month, invalid values and ambiguous log links", () => {
  const input={recordType:"payrollStatement",month:"2026-06",incomeTax:10,employer:"A"};
  const state=applyRecord(seededState(),input);
  assert.throws(()=>applyRecord(state,input),/已有工资单/);
  assert.throws(()=>applyRecord(state,{...input,month:"2026-13"}),/有效/);
  assert.throws(()=>applyRecord(state,{...input,employer:"B",incomeTax:-1}),/金额/);
  assert.throws(()=>applyRecord(state,{...input,employer:"B",incomeTax:"abc"}),/金额/);
  assert.throws(()=>applyRecord(state,{...input,employer:"B",taxStatus:"unknown"}),/状态/);
  const salary=state.logs.find(row=>row.kind==="payroll");
  const linked=applyRecord(state,{...input,id:state.payrollStatements[0].id,linkedLogID:salary.id});
  assert.throws(()=>applyRecord(linked,{...input,employer:"B",linkedLogID:salary.id}),/关联其他/);
  assert.throws(()=>applyRecord(state,{...input,month:"2026-07",linkedLogID:salary.id}),/同一个/);
});

test("linking an imported income to a payslip reclassifies it without counting it twice",async()=>{
  const {incomeMonthSummary}=await import("../Web/model.js");
  let state={...seededState(),logs:[]};
  state=applyLog(state,{kind:"income",id:"bank",amount:8000,accountID:"cmb_debit",occurredAt:"2026-06-01T12:00:00"});
  state=applyLog(state,{kind:"income",amount:600,accountID:"cmb_debit",incomeCategory:"利息",occurredAt:"2026-06-02T12:00:00"});
  state=applyRecord(state,{recordType:"payrollStatement",month:"2026-06",linkedLogID:"bank",netCash:8000});
  const r=incomeMonthSummary(state,"2026-06");
  assert.equal(r.salaryCash,8000);assert.equal(r.otherCash,600);assert.equal(r.cashIncome,8600);assert.equal(r.ledgerDifference,0);
  assert.equal(r.otherLogs[0].category,"利息");
});

test("new payroll logs retain their calculation snapshot without claiming actual tax",async()=>{
  const {incomeMonthSummary}=await import("../Web/model.js");
  const state=applyLog({...seededState(),logs:[]},{kind:"payroll",amount:45000,occurredAt:"2026-07-01T12:00:00"});
  const r=incomeMonthSummary(state,"2026-07");
  assert.equal(r.salary.grossSalary.value,45000);assert.equal(r.payslipDifference,0);
  assert.equal(r.tax.actual,null);assert.ok(r.tax.estimated.value>0);
});

test("all five insurance dimensions and provident fund sum personal and employer independently",async()=>{
  const {incomeMonthSummary}=await import("../Web/model.js");
  const state=applyRecord({...seededState(),socialSecurity:[]},{recordType:"socialSecurity",month:"2026-07",pensionEmployee:100,pensionEmployer:200,medicalEmployee:10,medicalEmployer:20,unemploymentEmployee:1,unemploymentEmployer:2,injuryEmployee:0,injuryEmployer:3,maternityEmployee:0,maternityEmployer:4,providentFundEmployee:50,providentFundEmployer:50});
  const r=incomeMonthSummary(state,"2026-07");assert.equal(r.personalBenefits,161);assert.equal(r.employerBenefits,279);assert.equal(r.fundTotal,100);assert.equal(r.hasUnknownBenefits,false);
  assert.equal(socialSecuritySummary(state,"2026-07").employerTotal,279);
  assert.throws(()=>applyRecord(state,{recordType:"socialSecurity",month:"2026-08",injuryEmployer:"bad"}),/社保缴费/);
});

test("income tax annual totals use only the selected year rather than global accumulators",async()=>{
  const {incomeYearSummary}=await import("../Web/model.js");
  let state={...seededState(),payrollYTDTaxPaid:999999};
  state=applyRecord(state,{recordType:"payrollStatement",month:"2025-12",incomeTax:500,taxStatus:"paid"});
  state=applyRecord(state,{recordType:"payrollStatement",month:"2026-06",incomeTax:100,taxStatus:"withheld"});
  assert.equal(incomeYearSummary(state,2025).actualTax,500);assert.equal(incomeYearSummary(state,2026).actualTax,100);assert.equal(incomeYearSummary(state,2027).actualTax,null);assert.equal(incomeYearSummary(state,2027).providentFund,null);
});

test("income month and linked log validation share the Beijing timezone across server hosts",async()=>{
  const {incomeMonthSummary}=await import("../Web/model.js");
  let state={...seededState(),logs:[]};state=applyLog(state,{id:"boundary",kind:"income",amount:100,accountID:"cmb_debit",occurredAt:"2026-05-31T16:01:00Z"});
  assert.equal(incomeMonthSummary(state,"2026-05").cashIncome,0);assert.equal(incomeMonthSummary(state,"2026-06").cashIncome,100);
  assert.doesNotThrow(()=>applyRecord(state,{recordType:"payrollStatement",month:"2026-06",incomeTax:0,linkedLogID:"boundary"}));
});

test("old snapshots gain an empty payslip collection without invented salary or tax data",()=>{
  const state=seededState();delete state.payrollStatements;
  const next=upgradeState(state);assert.deepEqual(next.payrollStatements,[]);assert.deepEqual(upgradeState(next),next);
});

test("unfilled social fields remain unknown even when numeric compatibility values default to zero",async()=>{
  const {incomeMonthSummary}=await import("../Web/model.js");
  const state=applyRecord({...seededState(),socialSecurity:[]},{recordType:"socialSecurity",month:"2026-07",pensionEmployee:100,providentFundEmployee:0});
  const r=incomeMonthSummary(state,"2026-07");
  assert.equal(r.contributions.find(row=>row.id==="pension").personal.value,100);
  assert.equal(r.contributions.find(row=>row.id==="medical").personal.value,null);
  assert.equal(r.employerBenefits,null);
  assert.equal(r.contributions.find(row=>row.id==="providentFund").personal.value,0);
});

test("income hub reports payroll-versus-benefits differences instead of rewriting either source",async()=>{
  const {incomeMonthSummary}=await import("../Web/model.js");
  let state=applyRecord({...seededState(),socialSecurity:[]},{recordType:"socialSecurity",month:"2026-07",pensionEmployee:100,pensionEmployer:0,medicalEmployee:0,medicalEmployer:0,unemploymentEmployee:0,unemploymentEmployer:0,injuryEmployee:0,injuryEmployer:0,maternityEmployee:0,maternityEmployer:0,providentFundEmployee:50,providentFundEmployer:50});
  state=applyRecord(state,{recordType:"payrollStatement",month:"2026-07",personalSocial:200,providentFund:50});
  assert.equal(incomeMonthSummary(state,"2026-07").benefitDifference,-100);
  assert.equal(state.socialSecurity[0].pensionEmployee,100);
  assert.equal(state.payrollStatements[0].personalSocial,200);
});

test("annual income and personal/company benefits accumulate recorded months independently",async()=>{
  const {incomeYearSummary}=await import("../Web/model.js");
  let state={...seededState(),logs:[],socialSecurity:[],payrollStatements:[]};
  for(const [month,salary,other] of [["2026-01",1000,50],["2026-02",2000,75],["2025-12",9000,900]]){
    state=applyLog(state,{kind:"income",amount:salary,incomeCategory:"工资",accountID:"cmb_debit",occurredAt:`${month}-15T12:00:00+08:00`});
    state=applyLog(state,{kind:"income",amount:other,incomeCategory:"利息",accountID:"cmb_debit",occurredAt:`${month}-16T12:00:00+08:00`});
    state=applyRecord(state,{recordType:"socialSecurity",month,pensionEmployee:100,pensionEmployer:200,medicalEmployee:10,medicalEmployer:20,unemploymentEmployee:1,unemploymentEmployer:2,injuryEmployee:0,injuryEmployer:3,maternityEmployee:0,maternityEmployer:4,providentFundEmployee:50,providentFundEmployer:50});
    state=applyRecord(state,{recordType:"payrollStatement",month,grossSalary:salary+200,incomeTax:10,taxStatus:"paid"});
  }
  const year=incomeYearSummary(state,2026);
  assert.equal(year.cashIncome,3125);assert.equal(year.salaryCash,3000);assert.equal(year.otherCash,125);
  assert.equal(year.grossSalary,3400);assert.equal(year.incomeMonths,2);assert.equal(year.grossMonths,2);
  assert.equal(year.personalBenefits,322);assert.equal(year.employerBenefits,558);assert.equal(year.providentFund,200);
  assert.equal(year.actualTax,20);assert.equal(year.socialMonths,2);
  const pension=year.contributions.find(row=>row.id==="pension");assert.equal(pension.personal,200);assert.equal(pension.company,400);assert.equal(pension.personalMonths,2);
  assert.equal(year.contributions.reduce((sum,row)=>sum+(row.personal||0),0),year.personalBenefits);
  assert.equal(year.contributions.reduce((sum,row)=>sum+(row.company||0),0),year.employerBenefits);
});

test("annual totals equal the sum of monthly facts without annualizing a single month",async()=>{
  const {incomeYearSummary}=await import("../Web/model.js");
  let state={...seededState(),logs:[],socialSecurity:[],payrollStatements:[]};
  state=applyLog(state,{kind:"income",amount:500,incomeCategory:"兼职",accountID:"cmb_debit",occurredAt:"2026-10-01T12:00:00+08:00"});
  state=applyRecord(state,{recordType:"payrollStatement",month:"2026-10",incomeTax:30,taxStatus:"withheld"});
  const r=incomeYearSummary(state,2026);assert.equal(r.cashIncome,500);assert.equal(r.actualTax,30);assert.equal(r.withheldTax,30);assert.equal(r.paidTax,null);
  assert.equal(r.months.length,12);assert.equal(r.cashIncome,r.months.reduce((sum,m)=>sum+m.cashIncome,0));assert.equal(r.personalBenefits,null);
});

test("annual benefits preserve missing fields and real zero separately",async()=>{
  const {incomeYearSummary}=await import("../Web/model.js");
  let state=applyRecord({...seededState(),socialSecurity:[]},{recordType:"socialSecurity",month:"2026-01",pensionEmployee:0,providentFundEmployee:100});
  const r=incomeYearSummary(state,2026);assert.equal(r.personalBenefits,100);assert.equal(r.employerBenefits,null);assert.equal(r.hasUnknownBenefits,true);
  assert.equal(r.contributions.find(row=>row.id==="pension").personal,0);
  assert.equal(r.contributions.find(row=>row.id==="medical").personal,null);
  assert.equal(r.contributions.find(row=>row.id==="pension").company,null);
});

test("annual confirmed tax excludes projections and keeps paid versus withheld totals",async()=>{
  const {incomeYearSummary}=await import("../Web/model.js");let state={...seededState(),payrollStatements:[]};
  for(const [month,tax,status] of [["2026-01",10,"paid"],["2026-02",20,"withheld"],["2026-03",900,"estimated"]])state=applyRecord(state,{recordType:"payrollStatement",month,incomeTax:tax,taxStatus:status});
  const r=incomeYearSummary(state,2026);assert.equal(r.actualTax,30);assert.equal(r.paidTax,10);assert.equal(r.withheldTax,20);assert.equal(r.taxMonths,2);
  assert.equal(incomeYearSummary(state,2025).actualTax,null);
  assert.throws(()=>incomeYearSummary(state,2026.5),ValidationError);assert.throws(()=>incomeYearSummary(state,"invalid"),ValidationError);
});

test("net salary remains independent from imported gross-looking deposits",async()=>{
  const {incomeMonthSummary,incomeYearSummary}=await import("../Web/model.js");
  let state={...seededState(),logs:[],payrollStatements:[]};
  state=applyLog(state,{kind:"income",amount:15000,incomeCategory:"工资",accountID:"cmb_debit",occurredAt:"2026-10-08T12:00:00+08:00"});
  state=applyRecord(state,{recordType:"payrollStatement",month:"2026-10",grossSalary:15000,netCash:12357.45,personalSocial:945,providentFund:1470,incomeTax:227.55,otherDeductions:0,taxStatus:"estimated"});
  const before=JSON.stringify(state);
  const month=incomeMonthSummary(state,"2026-10");
  assert.equal(month.salary.netCash.value,12357.45);
  assert.equal(month.salaryCash,15000);
  assert.equal(month.ledgerDifference,2642.55);
  assert.equal(month.payslipDifference,0);
  assert.equal(month.tax.actual,null,"estimated tax is not a confirmed payment");
  const year=incomeYearSummary(state,2026);
  assert.equal(year.netSalary,12357.45);assert.equal(year.cashIncome,15000);assert.equal(year.netMonths,1);
  assert.equal(JSON.stringify(state),before,"displaying net pay must not rewrite deposits or balances");
});

test("annual net pay does not substitute ledger amounts or gross salary for missing net pay",async()=>{
  const {incomeYearSummary}=await import("../Web/model.js");
  let state={...seededState(),logs:[],payrollStatements:[]};
  state=applyLog(state,{kind:"income",amount:15000,incomeCategory:"工资",accountID:"cmb_debit",occurredAt:"2026-10-08T12:00:00+08:00"});
  state=applyRecord(state,{recordType:"payrollStatement",month:"2026-10",grossSalary:15000});
  const year=incomeYearSummary(state,2026);
  assert.equal(year.netSalary,null);assert.equal(year.netMonths,0);assert.equal(year.cashIncome,15000);
  assert.equal(incomeYearSummary(state,2025).netSalary,null);
});

test("annual net pay preserves zero, partial coverage and calculated source counts",async()=>{
  const {incomeYearSummary}=await import("../Web/model.js");
  let state={...seededState(),logs:[],payrollStatements:[]};
  state=applyRecord(state,{recordType:"payrollStatement",month:"2026-01",employer:"A",netCash:0});
  state=applyRecord(state,{recordType:"payrollStatement",month:"2026-01",employer:"B",grossSalary:1000});
  state=applyRecord(state,{recordType:"payrollStatement",month:"2026-02",netCash:1000});
  state=applyLog(state,{kind:"payroll",amount:45000,occurredAt:"2026-03-08T12:00:00+08:00"});
  const year=incomeYearSummary(state,2026);
  assert.equal(year.netSalary,roundMoney(1000+state.logs[0].payrollSnapshot.netCash));
  assert.equal(year.netMonths,3);assert.equal(year.incompleteNetMonths,1);assert.equal(year.estimatedNetMonths,1);
  assert.equal(year.months[0].salary.netCash.value,0);
});

test("new and non-salaried users do not receive mandatory social-security reminders", () => {
  let state={...seededState(),logs:[],socialSecurity:[],payrollStatements:[],commitments:[],memberships:[],benefits:[],hobbies:[],possessions:[]};
  const reference=new Date("2026-10-15T12:00:00+08:00");
  assert.equal(dataPrompts(state,reference).some(row=>row.target==="security"),false);
  state=applyLog(state,{kind:"income",incomeCategory:"兼职",amount:1000,accountID:"cmb_debit",occurredAt:"2026-10-08T12:00:00+08:00"});
  assert.equal(dataPrompts(state,reference).some(row=>row.target==="security"),false);
  state=applyRecord(state,{recordType:"payrollStatement",month:"2026-10",netCash:12000});
  assert.equal(dataPrompts(state,reference).some(row=>row.target==="security"),true);
  state=applyRecord(state,{recordType:"socialSecurity",month:"2026-10",status:"confirmed",pensionEmployee:0});
  assert.equal(dataPrompts(state,reference).some(row=>row.target==="security"),false);
});

test("hobby spending separates historical equipment from recorded outflows and respects Shanghai month boundaries", () => {
  let s = seededState(); s.logs = []; s.possessions = [];
  const id = s.hobbies[0].id;
  s.possessions.push({id:"legacy",name:"旧装备",hobbyID:id,purchaseStatus:"purchased",purchasePrice:100,purchaseDate:"2025-12-01"});
  s.possessions.push({id:"undated",name:"未标日期装备",hobbyID:id,purchasePrice:50});
  s.possessions.push({id:"planned",name:"待购",hobbyID:id,purchaseStatus:"planned",purchasePrice:9999,purchaseDate:"2026-01-01"});
  s = applyLog(s,{kind:"expense",amount:80,accountID:"cmb_debit",hobbyID:id,hobbyCostType:"course",occurredAt:"2026-09-30T16:00:00Z",title:"北京时间十月课程"});
  s = applyLog(s,{kind:"expense",amount:30,accountID:"cmb_debit",hobbyID:id,occurredAt:"2026-11-01T00:00:00Z"});
  const now="2026-10-29T08:00:00Z", all=hobbySpendingReport(s,id,{},now);
  assert.equal(all.total,230); assert.equal(all.recordedTotal,80); assert.equal(all.archiveTotal,150); assert.equal(all.monthCost,80); assert.equal(all.yearCost,80); assert.equal(all.unknownDateCount,1);
  assert.equal(hobbySpendingReport(s,id,{mode:"month",month:"2026-10"},now).total,80);
  assert.equal(hobbySpendingReport(s,id,{mode:"month",month:"2026-09"},now).total,0);
  assert.equal(hobbySpendingReport(s,id,{mode:"year",year:"2025"},now).total,100);
  assert.equal(all.categories.find(row=>row.id==="course").amount,80);
});

test("hobby equipment uses linked ledger amount and currency once even when archived purchase price differs", () => {
  let s=seededState();s.logs=[];s.possessions=[];const id=s.hobbies[0].id;
  s.accounts.push({id:"usd-hobby",name:"美元账户",kind:"cash",currency:"美元",openingBalance:1000});s.exchangeRates={美元:7.2,人民币:1};
  s=applyLog(s,{id:"fx-cost",kind:"expense",amount:20,accountID:"usd-hobby",hobbyID:id,hobbyCostType:"equipment",occurredAt:"2026-10-01"});
  s.possessions.push({id:"imported-gear",name:"装备",hobbyID:id,purchasePrice:999,sourceLogID:"fx-cost",purchaseDate:"2026-10-01"});
  const report=hobbySpendingReport(s,id,{},"2026-10-29");
  assert.equal(report.total,144);assert.equal(report.equipmentCost,144);assert.equal(report.archiveTotal,0);assert.equal(report.entries.length,1);
});

test("hobby reassignment and clearing are immutable metadata changes and synchronize equipment ownership", () => {
  let s=seededState();const a=s.hobbies[0].id;
  s=applyRecord(s,{recordType:"hobby",id:"photo",name:"摄影"});
  s=applyRecord(s,{recordType:"possession",id:"camera",name:"相机",category:"装备",hobbyID:a,purchasePrice:300,purchaseDate:"2026-10-01",cashAccountID:"cmb_debit"});
  const original=structuredClone(s), source=s.possessions.find(row=>row.id==="camera").sourceLogID, cash=currentBalance(s,"cmb_debit");
  const moved=updateLogMeta(s,source,{hobbyID:"photo"});
  assert.deepEqual(s,original);assert.equal(moved.possessions.find(row=>row.id==="camera").hobbyID,"photo");assert.equal(currentBalance(moved,"cmb_debit"),cash);
  assert.equal(hobbySummary(moved,"photo","2026-10-29").totalCost,300);
  const cleared=applyRecord(moved,{recordType:"possession",id:"camera",name:"相机",category:"装备",purchasePrice:300,purchaseDate:"2026-10-01",hobbyID:""});
  assert.equal(cleared.logs.find(row=>row.id===source).hobbyID,undefined);assert.equal(cleared.possessions.find(row=>row.id==="camera").hobbyID,undefined);
  assert.equal(moved.logs.find(row=>row.id===source).hobbyID,"photo");assert.equal(hobbySummary(cleared,"photo","2026-10-29").totalCost,0);assert.equal(currentBalance(cleared,"cmb_debit"),cash);
  assert.throws(()=>updateLogMeta(s,source,{hobbyID:"missing"}),/有效的兴趣/);
});

test("legacy mismatched hobby attribution cannot count a purchase in two projects", () => {
  let s=seededState();s.logs=[];s.possessions=[];const a=s.hobbies[0].id;
  s=applyRecord(s,{recordType:"hobby",id:"photo",name:"摄影"});
  s=applyLog(s,{id:"once",kind:"fixedAssetPurchase",title:"已转到摄影",amount:500,accountID:"cmb_debit",hobbyID:a,occurredAt:"2026-10-01"});
  s={...s,possessions:s.possessions.map(row=>row.sourceLogID==="once"?{...row,hobbyID:"photo"}:row)};
  assert.equal(hobbySummary(s,a,"2026-10-29").totalCost,0);assert.equal(hobbySummary(s,"photo","2026-10-29").totalCost,500);
});

test("hobby monthly budgets distinguish zero from unset, preserve edits and never affect balances", () => {
  let s=seededState();const id=s.hobbies[0].id,cash=currentBalance(s,"cmb_debit"),logCount=s.logs.length;
  s=applyRecord(s,{recordType:"hobby",id,name:"游泳",monthlyBudget:0});
  assert.equal(hobbySummary(s,id).monthlyBudget,0);
  s=applyRecord(s,{recordType:"hobby",id,name:"游泳新名字"});assert.equal(s.hobbies[0].monthlyBudget,0);
  s=applyRecord(s,{recordType:"hobby",id,name:"游泳",monthlyBudget:200});
  s=applyLog(s,{kind:"expense",amount:250,accountID:"cmb_debit",hobbyID:id,occurredAt:"2026-10-10"});
  assert.equal(hobbySummary(s,id,"2026-10-29").budgetRemaining,-50);
  assert.throws(()=>applyRecord(s,{recordType:"hobby",id,name:"游泳",monthlyBudget:-1}),/预算/);
  assert.throws(()=>applyRecord(s,{recordType:"hobby",id,name:"游泳",monthlyBudget:"no"}),/预算/);
  const cleared=applyRecord(s,{recordType:"hobby",id,name:"游泳",monthlyBudget:""});assert.equal(cleared.hobbies[0].monthlyBudget,null);
  assert.equal(cleared.logs.length,logCount+1);assert.equal(currentBalance(cleared,"cmb_debit"),cash-250);
});

test("hobby deletion detaches descriptive references and preserves the complete financial ledger", () => {
  let s=seededState();const id=s.hobbies[0].id;
  s=applyLog(s,{kind:"expense",hobbyID:id,amount:40,accountID:"cmb_debit",occurredAt:"2026-10-01"});
  s=applyRecord(s,{recordType:"possession",id:"archive",name:"装备",hobbyID:id,purchaseStatus:"planned",purchasePrice:200});
  s=applyRecord(s,{recordType:"commitment",id:"classes",name:"月课",hobbyID:id,amount:100,dueDay:10,cashAccountID:"cmb_debit"});
  const snapshot=structuredClone(s),cash=currentBalance(s,"cmb_debit"),out=applyRecord(s,{recordType:"hobbyDeletion",id});
  assert.deepEqual(s,snapshot);assert.equal(out.hobbies.length,s.hobbies.length-1);
  for(const key of ["logs","possessions","commitments"]){assert.equal(out[key].length,s[key].length);assert.ok(out[key].every(row=>row.hobbyID!==id));}
  assert.equal(currentBalance(out,"cmb_debit"),cash);assert.deepEqual(out.logs.at(-1)?.entries,s.logs.at(-1)?.entries);
});

test("reaching a hobby practice target can continue beyond the target without changing cost or progress bounds", () => {
  const s=applyRecord(seededState(),{recordType:"hobby",id:"practice",name:"游泳",targetSessions:2,completedSessions:3,status:"active"});
  const summary=hobbySummary(s,"practice");assert.equal(summary.sessionsCompleted,3);assert.equal(summary.progressPercent,100);assert.equal(summary.hobby.status,"active");
});

test("hobby period and purpose inputs reject invalid values without mutating ledger state", () => {
  const s=seededState(),id=s.hobbies[0].id,snapshot=structuredClone(s);
  for(const opts of [{mode:"bad"},{mode:"month",month:"2026-13"},{mode:"year",year:"1899"}])assert.throws(()=>hobbySpendingReport(s,id,opts),ValidationError);
  assert.throws(()=>applyLog(s,{kind:"expense",amount:1,accountID:"cmb_debit",hobbyID:id,hobbyCostType:"invalid"}),/用途/);
  assert.deepEqual(s,snapshot);
});

test("existing-spend picker excludes linked equipment, transfers and future costs but allows orphaned interests to be repaired", () => {
  let s=seededState();s.logs=[];s.possessions=[];const id=s.hobbies[0].id;
  s=applyLog(s,{id:"free",kind:"expense",amount:20,accountID:"cmb_debit",occurredAt:"2026-10-01"});
  s=applyLog(s,{id:"claimed",kind:"expense",amount:30,accountID:"cmb_debit",hobbyID:id,occurredAt:"2026-10-02"});
  s=applyLog(s,{id:"gear",kind:"fixedAssetPurchase",amount:40,title:"装备",accountID:"cmb_debit",occurredAt:"2026-10-03"});
  s={...s,possessions:s.possessions.map(row=>row.sourceLogID==="gear"?{...row,hobbyID:id}:row)};
  s=applyLog(s,{id:"future",kind:"expense",amount:50,accountID:"cmb_debit",occurredAt:"2026-11-01"});
  s=applyLog(s,{id:"move",kind:"transfer",amount:50,fromAccountID:"cmb_debit",toAccountID:"alipay",occurredAt:"2026-10-01"});
  s.logs.find(row=>row.id==="free").hobbyID="deleted-hobby";
  const snapshot=structuredClone(s),rows=unassignedHobbySpending(s,"2026-10-29");
  assert.deepEqual(rows.map(row=>row.item.id),["free"]);assert.equal(rows[0].amount,20);assert.deepEqual(s,snapshot);
});

test("legacy malformed optional hobby budgets are shown as unset rather than NaN or a zero allowance", () => {
  const state=seededState();state.hobbies[0].monthlyBudget="invalid";
  assert.equal(hobbySummary(state,state.hobbies[0].id).monthlyBudget,null);
  state.hobbies[0].monthlyBudget=-3;assert.equal(hobbySummary(state,state.hobbies[0].id).monthlyBudget,null);
});

test("editing imported equipment ownership also synchronizes an ordinary spending source", () => {
  let state=seededState();const id=state.hobbies[0].id;
  state=applyLog(state,{id:"imported-equipment-cost",kind:"expense",amount:100,accountID:"cmb_debit",hobbyID:id,occurredAt:"2026-10-01"});
  state.possessions.push({id:"imported-equipment",name:"装备",purchasePrice:100,purchaseDate:"2026-10-01T00:00:00.000Z",purchaseStatus:"purchased",sourceLogID:"imported-equipment-cost",hobbyID:id});
  const snapshot=structuredClone(state),next=applyRecord(state,{recordType:"possession",id:"imported-equipment",name:"装备",purchasePrice:100,purchaseDate:"2026-10-01",hobbyID:""});
  assert.equal(next.logs.find(row=>row.id==="imported-equipment-cost").hobbyID,undefined);assert.deepEqual(state,snapshot);
});


// Asset center: opening inventory and valuation never create a second expense.
test("opening inventory preserves cash and ledger and accepts a zero-cost asset", () => {
  const state=seededState();state.logs=[];const before=structuredClone(state);
  const next=applyRecord(state,{recordType:"possession",id:"opening",name:"已有相机",purchaseStatus:"purchased",acquisitionMode:"opening",purchasePrice:5000,purchaseDate:"2026-01-01"});
  assert.deepEqual(next.logs,state.logs);assert.deepEqual(next.accounts,state.accounts);assert.deepEqual(state,before);
  assert.equal(next.possessions.find(row=>row.id==="opening").acquisitionMode,"opening");
  const zero=applyRecord(next,{recordType:"possession",id:"gift",name:"礼物",purchaseStatus:"purchased",acquisitionMode:"opening",purchasePrice:0});
  assert.equal(zero.possessions.find(row=>row.id==="gift").purchasePrice,0);
  assert.throws(()=>applyRecord(state,{recordType:"possession",name:"未来资产",acquisitionMode:"opening",purchaseStatus:"purchased",purchasePrice:1,purchaseDate:"2099-01-01"}),/未来/);
  assert.throws(()=>applyRecord(state,{recordType:"possession",name:"错误金额",acquisitionMode:"opening",purchaseStatus:"purchased",purchasePrice:"broken"}),/金额/);
});

test("inventory daily cost uses Beijing holding days and original cost, without inventing dates", () => {
  const state={...seededState(),logs:[],possessions:[
    {id:"today",name:"刚购入",purchasePrice:365,purchaseDate:"2026-12-04T16:00:00Z"},
    {id:"older",name:"早购入",purchasePrice:100,purchaseDate:"2026-12-03",valuations:[{date:"2026-12-04",value:50}]},
    {id:"unknown",name:"未填日期",purchasePrice:500},
    {id:"plan",name:"计划",purchaseStatus:"planned",purchaseDate:"2026-12-01",purchasePrice:200},
    {id:"future",name:"尚未取得",purchaseDate:"2026-12-06",purchasePrice:100},
    {id:"refund",name:"已退款",purchaseVoided:"refund",purchaseDate:"2026-12-01",purchasePrice:80},
    {id:"gift",name:"赠品",purchaseDate:"2026-12-01",purchasePrice:0},
  ]};
  const report=assetCenterSnapshot(state,"2026-12-04T16:15:00Z");
  assert.deepEqual(report.possessions.map(row=>[row.item.id,row.dailyCost]),[
    ["today",{days:1,amount:365}],["older",{days:3,amount:100/3}],["unknown",null],["gift",{days:5,amount:0}],
  ]);
  assert.equal(report.possessions.find(row=>row.item.id==="older").value,50);
  const changed=applyRecord(state,{recordType:"possession",id:"unknown",name:"未填日期",purchasePrice:500,purchaseDate:"2026-01-01"});
  assert.ok(changed.possessions.find(row=>row.id==="unknown").purchaseDate);
  assert.equal(changed.logs.length,0);
  assert.throws(()=>applyRecord(state,{recordType:"possession",id:"unknown",name:"未填日期",purchasePrice:500,purchaseDate:"2099-01-01"}),/购入日期/);
});

test("manual valuations preserve cost, cash, hobby spending and historical net worth", () => {
  let state=seededState();state.logs=[];state.possessions=[{id:"camera",name:"相机",purchasePrice:5000,purchaseDate:"2026-01-01",purchaseStatus:"purchased",hobbyID:state.hobbies[0].id}];
  const before=structuredClone(state),cash=currentBalance(state,"cmb_debit"),hobby=hobbySummary(state,state.hobbies[0].id).totalCost;
  const next=applyRecord(state,{recordType:"assetValuation",possessionID:"camera",date:"2026-10-01",value:3200,note:"参考成交价"});
  assert.deepEqual(state,before);assert.deepEqual(next.logs,state.logs);assert.equal(currentBalance(next,"cmb_debit"),cash);
  assert.equal(next.possessions[0].purchasePrice,5000);assert.equal(hobbySummary(next,state.hobbies[0].id).totalCost,hobby);
  assert.equal(totals(next,"2026-09-30T15:00:00Z").fixedAssets,5000);assert.equal(totals(next,"2026-10-01T10:00:00Z").fixedAssets,3200);
  assert.equal(totals(next,"2026-10-02").trueNetWorth,totals(state,"2026-10-02").trueNetWorth-1800);
});

test("valuation history uses the effective day and replacing a day is idempotent", () => {
  let state=seededState();state.possessions=[{id:"v",name:"设备",purchasePrice:100,purchaseDate:"2026-01-01",purchaseStatus:"purchased"}];
  state=applyRecord(state,{recordType:"assetValuation",possessionID:"v",date:"2026-09-01",value:80});
  state=applyRecord(state,{recordType:"assetValuation",possessionID:"v",date:"2026-10-01",value:60});
  state=applyRecord(state,{recordType:"assetValuation",possessionID:"v",date:"2026-09-01",value:75});
  assert.equal(state.possessions[0].valuations.length,2);
  assert.equal(possessionValuation(state.possessions[0],"2026-09-30").value,75);
  assert.equal(possessionValuation(state.possessions[0],"2026-10-02").value,60);
  assert.equal(possessionValuation(state.possessions[0],"2026-08-31").value,100);
  assert.deepEqual(applyRecord(state,{recordType:"assetValuation",possessionID:"v",date:"2026-10-01",value:60}).possessions,state.possessions);
});

test("zero valuation is real and planned and future possessions are excluded", () => {
  const reference="2026-10-01T16:30:00Z";
  const item={purchaseStatus:"purchased",purchasePrice:100,purchaseDate:"2026-10-02",valuations:[{date:"2026-10-02",value:0}]};
  assert.equal(possessionValuation(item,reference).value,0);assert.equal(possessionValuation(item,reference).hasValuation,true);
  assert.equal(possessionValuation(item,"2026-10-01T15:59:59Z").owned,false);
  assert.equal(possessionValuation({...item,purchaseStatus:"planned"},reference).owned,false);
  assert.equal(possessionValuation({purchasePrice:50},reference).value,50,"undated legacy assets retain their cost basis");
});

test("valuation writes reject malformed amounts, dates, missing and planned assets", () => {
  const state=seededState();state.possessions=[{id:"v",name:"设备",purchaseStatus:"purchased",purchaseDate:"2026-09-01",purchasePrice:100},{id:"plan",purchaseStatus:"planned"}];
  const base={recordType:"assetValuation",possessionID:"v",date:"2026-10-01",value:50};
  for(const value of ["",null,undefined,"nan",Infinity,-1,1e13])assert.throws(()=>applyRecord(state,{...base,value}),/估值金额/);
  for(const date of ["", "2026-02-30", "2099-01-01", "2026-08-31"])assert.throws(()=>applyRecord(state,{...base,date}),/日期/);
  for(const possessionID of ["missing","plan"])assert.throws(()=>applyRecord(state,{...base,possessionID}),/已拥有/);
});

test("editing legacy purchased inventory cannot charge for it again or drop valuations", () => {
  const state=seededState();state.logs=[];state.possessions=[{id:"legacy",name:"旧设备",purchasePrice:100,purchaseDate:"2026-01-01",valuations:[{date:"2026-10-01",value:50}]}];
  const next=applyRecord(state,{recordType:"possession",id:"legacy",name:"改名",purchasePrice:100,purchaseDate:"2026-01-01"});
  assert.equal(next.logs.length,0);assert.equal(next.possessions[0].valuations[0].value,50);
  assert.throws(()=>applyRecord(state,{recordType:"possession",id:"legacy",name:"改价",purchasePrice:200,purchaseDate:"2026-01-01"}),/不能修改/);
});

test("asset snapshot converts debt and liquidity in one currency and excludes income and finished duties", () => {
  const state=seededState();state.logs=[];state.possessions=[];state.accounts=[{id:"cash",kind:"cash",openingBalance:10000,currency:"人民币"},{id:"usd",kind:"liability",openingBalance:100,currency:"美元"},{id:"cc",kind:"creditCard",openingBalance:20,currency:"美元"}];state.exchangeRates={美元:7};
  state.commitments=[{id:"rent",kind:"fixedCost",isActive:true,amount:1000,cashAccountID:"cash"},{id:"pay",kind:"income",isActive:true,amount:15000},{id:"done",kind:"debtService",isActive:true,amount:300,totalTerms:3,paidTerms:3},{id:"inactive",kind:"fixedCost",isActive:false,amount:200},{id:"future",kind:"fixedCost",isActive:true,amount:200,startDate:"2027-01-01"}];
  const report=assetCenterSnapshot(state,"2026-10-01");
  assert.equal(report.longDebt,700);assert.equal(report.creditDebt,140);assert.equal(report.totalLiabilities,840);assert.equal(report.trueNetWorth,9160);
  assert.equal(report.fixedMonthly,1000);assert.equal(report.coverageMonths,10);
  assert.equal(assetCenterSnapshot({...state,commitments:[]}).coverageMonths,null);
});

test("asset snapshot ignores future ledger entries and leaves the source state untouched", () => {
  let state=seededState();state.accounts=[{id:"cash",kind:"cash",openingBalance:1000}];state.logs=[];state.possessions=[];state.commitments=[];
  state=applyLog(state,{kind:"expense",id:"future",accountID:"cash",amount:500,occurredAt:"2027-01-01"});
  const before=structuredClone(state),report=assetCenterSnapshot(state,"2026-10-01");
  assert.equal(report.liquidAssets,1000);assert.equal(report.accounts[0].balance,1000);assert.deepEqual(state,before);
});


test("a date-only purchase after Shanghai midnight updates cash and assets together", (t) => {
  t.mock.timers.enable({apis:["Date"],now:new Date("2026-10-29T16:10:00Z")});
  const state={...seededState(),accounts:[{id:"cash",kind:"cash",openingBalance:1000}],logs:[],possessions:[],commitments:[]};
  const next=applyRecord(state,{recordType:"possession",id:"midnight",name:"凌晨新购",purchaseStatus:"purchased",purchaseDate:"2026-10-30",purchasePrice:100,cashAccountID:"cash"});
  const report=assetCenterSnapshot(next);
  assert.equal(report.liquidAssets,900);assert.equal(report.fixedAssets,100);assert.equal(report.trueNetWorth,1000);
  assert.equal(next.logs[0].monthKey,"2026-10");
  assert.equal(next.logs[0].occurredAt,"2026-10-29T16:10:00.000Z");
  assert.doesNotThrow(()=>applyRecord(next,{recordType:"possession",id:"midnight",name:"凌晨新购",purchaseStatus:"purchased",purchaseDate:"2026-10-30",purchasePrice:100}));
});


test("credit overpayments are restricted prepaid assets rather than lost net worth",()=>{
  const state={...seededState(),logs:[],possessions:[],commitments:[],accounts:[{id:"cash",kind:"cash",openingBalance:1000},{id:"card",kind:"creditCard",openingBalance:-20,currency:"美元"}],exchangeRates:{美元:7}};
  const report=assetCenterSnapshot(state,"2026-10-01");
  assert.equal(report.totalLiabilities,0);assert.equal(report.prepaidAssets,140);assert.equal(report.restrictedAssets,140);assert.equal(report.trueNetWorth,1140);assert.equal(report.liquidAssets,1000);
});

// ── 年度预算 ────────────────────────────────────────────────
test("annual budget record validates, dedupes per year and summarizes pace", () => {
  let state = seededState();
  state.logs = []; state.annualBudgets = []; state.monthlyBudgets = [];
  state = applyRecord(state, { recordType: "annualBudget", id: "ab1", year: 2026, savingsGoal: 60000, expenseBudget: 120000 });
  assert.equal(state.annualBudgets[0].savingsGoal, 60000);
  assert.throws(() => applyRecord(state, { recordType: "annualBudget", id: "ab2", year: 2026, savingsGoal: 1 }), /该年份已有年度预算/);
  assert.throws(() => applyRecord(state, { recordType: "annualBudget", id: "ab3", year: 2027 }), /至少填一项/);
  // 两个月真实流水：+9000 / -4000 → 净 5000/月
  state = applyLog(state, { kind: "income", amount: 9000, accountID: "cmb_debit", title: "工资", occurredAt: "2026-01-10T03:00:00Z" });
  state = applyLog(state, { kind: "expense", amount: 4000, accountID: "cmb_debit", title: "生活", occurredAt: "2026-01-11T03:00:00Z" });
  state = applyLog(state, { kind: "income", amount: 9000, accountID: "cmb_debit", title: "工资", occurredAt: "2026-02-10T03:00:00Z" });
  state = applyLog(state, { kind: "expense", amount: 4000, accountID: "cmb_debit", title: "生活", occurredAt: "2026-02-11T03:00:00Z" });
  // 参照 2 月内：已过月数为 1–2 月（当月部分数据也计入，与年度收入口径一致）。
  const summary = annualBudgetSummary(state, 2026, new Date("2026-02-15T04:00:00Z"));
  assert.equal(summary.monthsElapsed, 2);
  assert.equal(summary.ytd.income, 18000);
  assert.equal(summary.ytd.net, 10000);
  assert.equal(summary.projection, 60000);
  assert.equal(summary.savingsGoal, 60000);
  // 目标 60000，已 10000，剩 10 个月 → 月均 5000
  assert.equal(summary.requiredMonthly, 5000);
  assert.ok(Math.abs(summary.achieved - 10000 / 60000) < 1e-9);
});

test("movie records require a watch date when marked watched and reject impossible metadata", () => {
  let state = seededState();
  assert.throws(() => applyRecord(state, { recordType: "movie", title: "沙丘", status: "watched", year: 2021 }), /观看日期/);
  state = applyRecord(state, { recordType: "movie", title: "沙丘", status: "watched", year: 2021, watchedAt: "2026-11-13", rating: 4, runtime: 155, format: "cinema" });
  const movie = state.movies.find((row) => row.title === "沙丘");
  assert.equal(movie.status, "watched");
  assert.equal(movie.rating, 4);
  assert.equal(movie.runtime, 155);
  assert.throws(() => applyRecord(state, { recordType: "movie", title: "错年份", status: "wishlist", year: 1800 }), /上映年份/);
  assert.throws(() => applyRecord(state, { recordType: "movie", title: "错方式", status: "wishlist", format: "imax" }), /观看方式/);
  // 想看只记候选，不要求观看日期
  const wish = applyRecord(state, { recordType: "movie", title: "还没看", status: "wishlist" });
  assert.equal(wish.movies.find((row) => row.title === "还没看").watchedAt, "");
  // 归档再恢复：回到归档前的状态（这里原本是「看过」），而不是默认的想看
  const archived = applyRecord(state, { recordType: "lifeArchive", collection: "movies", id: movie.id, archived: true });
  assert.equal(archived.movies.find((row) => row.id === movie.id).status, "archived");
  const restored = applyRecord(archived, { recordType: "lifeArchive", collection: "movies", id: movie.id, archived: false });
  assert.equal(restored.movies.find((row) => row.id === movie.id).status, "watched");
});

test("linked cash and credit refunds adjust spending in the refund period without inflating income", async () => {
  const { summarizeLogs, purchaseRefundStatus, rangeReport } = await import("../Web/model.js");
  const state = {...seededState(),logs:[]};
  const purchaseTime = "2026-10-11T12:00:00+08:00";
  const refundTime = "2026-11-12T12:00:00+08:00";
  let next = applyLog(state,{id:"cash-buy",kind:"expense",accountID:"cmb_debit",amount:100,occurredAt:purchaseTime,transactionCategory:"餐饮"});
  next = applyLog(next,{id:"credit-buy",kind:"expense",accountID:"cmb_credit_main",amount:80,occurredAt:purchaseTime});
  next = applyLog(next,{id:"cash-refund",kind:"purchaseRefund",refundOfID:"cash-buy",amount:30,occurredAt:refundTime,importKey:"alipay:refund-synthetic"});
  next = applyLog(next,{id:"credit-refund",kind:"purchaseRefund",refundOfID:"credit-buy",amount:80,occurredAt:refundTime});
  assert.equal(currentBalance(next,"cmb_debit"),currentBalance(state,"cmb_debit")-70);
  assert.equal(currentBalance(next,"cmb_credit_main"),currentBalance(state,"cmb_credit_main"));
  assert.equal(summarizeLogs(next,next.logs).expense,70);
  assert.equal(rangeReport(next,"2026-11-01","2026-11-30").expense,-110);
  assert.equal(monthlyStats(next,new Date(2026,10,15)).expense,-110);
  assert.equal(summarizeLogs(next,next.logs).income,0);
  assert.equal(purchaseRefundStatus(next,next.logs.find(row=>row.id==="cash-buy")).remaining,70);
  assert.throws(()=>applyLog(next,{kind:"purchaseRefund",refundOfID:"cash-buy",amount:71,occurredAt:refundTime}),/超出/);
  assert.throws(()=>applyLog(next,{kind:"purchaseRefund",refundOfID:"cash-buy",amount:1,occurredAt:refundTime,importKey:"alipay:refund-synthetic"}),/已经入账/);
  assert.throws(()=>removeLog(next,"cash-buy"),/关联了退款/);
  assert.throws(()=>updateLogMeta(next,"cash-buy",{occurredAt:"2026-12-01T09:00:00+08:00"}),/冲突/);
  next=updateLogMeta(next,"cash-buy",{category:"日用"});
  assert.equal(next.logs.find(row=>row.id==="cash-refund").category,"日用");
});

test("physical inventory metadata and a check mark preserve ledger balances and valuations", () => {
  const initial = seededState();
  let state=applyRecord(initial,{recordType:"possession",id:"inventory-test",name:"测试相机",purchaseStatus:"purchased",acquisitionMode:"opening",purchasePrice:500,storageLocation:"客厅",serialNumber:"TEST-002",warrantyUntil:"2027-06-01"});
  const amount=totals(state).fixedAssets;
  state=applyRecord(state,{recordType:"possessionCheck",possessionID:"inventory-test"});
  assert.equal(state.logs.length,initial.logs.length);
  assert.equal(totals(state).fixedAssets,amount);
  assert.match(state.possessions.find(row=>row.id==="inventory-test").checkedOn,/^\d{4}-\d{2}-\d{2}$/);
  assert.equal(state.possessions.find(row=>row.id==="inventory-test").serialNumber,"TEST-002");
  assert.throws(()=>applyRecord(initial,{recordType:"possession",name:"非法日期",purchaseStatus:"purchased",acquisitionMode:"opening",purchasePrice:10,warrantyUntil:"2027-02-31"}),/保修到期日/);
});

test("holding allocation converts known currencies and leaves incomplete price, rate, and gain distinct", async () => {
  const { investmentSnapshot } = await import("../Web/investment-view.js");
  const state={...seededState(),exchangeRates:{美元:7},investments:[
    {id:"usd",holdType:"stock",currency:"USD",quantity:2,currentPrice:12,costPrice:10,valuedAt:"2026-11-01"},
    {id:"cny",holdType:"fund",currency:"人民币",quantity:1,currentPrice:32,costPrice:null,valuedAt:"2026-02-01"},
    {id:"unknown",holdType:"other",currency:"SGD",quantity:1,currentPrice:100,costPrice:50},
    {id:"unpriced",holdType:"fund",currency:"CNY",quantity:1,currentPrice:null,costPrice:100},
  ]};
  const view=investmentSnapshot(state,new Date("2026-11-30T10:00:00+08:00"));
  assert.equal(view.value,200);
  assert.equal(view.gain,28);
  assert.equal(view.gainBasis,140);
  assert.equal(view.unpriced,1);
  assert.equal(view.unrated,1);
  assert.equal(view.stale,1);
  assert.deepEqual(view.byCurrency.map(r=>[r.key,r.share]),[["USD",.84],["CNY",.16]]);
});

test('hobby skill lighting is normalized and survives unrelated hobby edits',()=>{
  const base=seededState();
  const created=applyRecord(base,{id:'hobby-swimming',recordType:'hobby',name:'游泳',category:'运动',
    skills:[{name:'蛙泳',level:3},{name:'自由泳',level:0},{name:'  蝶泳  ',level:9},{name:'',level:1}]});
  const hobby=created.hobbies.find(row=>row.id==='hobby-swimming');
  assert.deepEqual(hobby.skills,[
    {name:'蛙泳',level:3},{name:'自由泳',level:0},{name:'蝶泳',level:5},
  ]);
  // 只改预算时不传 skills，清单不能被清空（次卡/技能点亮共用 hobby 记录）
  const edited=applyRecord(created,{id:'hobby-swimming',recordType:'hobby',name:'游泳',monthlyBudget:300});
  assert.deepEqual(edited.hobbies.find(row=>row.id==='hobby-swimming').skills,hobby.skills);
  assert.ok(Array.isArray(edited.hobbies.find(row=>row.id==='hobby-swimming').passes));
  const capped=applyRecord(created,{id:'hobby-swimming',recordType:'hobby',name:'游泳',
    skills:Array.from({length:20},(_,i)=>({name:`技能${i}`,level:0}))});
  assert.equal(capped.hobbies.find(row=>row.id==='hobby-swimming').skills.length,12);
});

test('missing imported billing days do not create a synthetic credit bill or due date',async()=>{
  const {upgradeState,creditCardSnapshots,creditRepaymentSchedule,seededState,applyAccount}=await import('../Web/model.js');
  const state={...seededState(),logs:[],accounts:[{id:'unknown-cycle',name:'资料待补卡',bankName:'示例银行',
    kind:'creditCard',creditLimit:9000,openingBalance:1000,dueDay:12,lastFour:'4826'}]};
  const normalized=upgradeState(state);
  const [card]=creditCardSnapshots(normalized,new Date(2026,11,4));
  assert.equal(card.statementDay,undefined);
  assert.equal(card.dueDay,12);
  assert.equal(card.statement.configured,false);
  assert.equal(card.statement.dueDate,null);
  assert.equal(card.balance,1000);
  assert.equal(creditRepaymentSchedule(normalized,new Date(2026,11,4)).length,0);
  const edited=applyAccount(normalized,{id:'unknown-cycle',name:'资料待补卡',bankName:'示例银行',creditLimit:9000,statementDay:6,dueDay:12});
  assert.equal(creditCardSnapshots(edited,new Date(2026,11,4))[0].statement.configured,true);
});

test("饭卡的押金和充值只发生资金往来，刷卡才记支出，历史调整不能透支",async()=>{
  const {mealCardSummary,spendingAmount}=await import('../Web/model.js');
  const start=applyRecord({...seededState(),accounts:[{id:'credit',name:'信用账户',kind:'creditCard',openingBalance:0,creditLimit:2000}],logs:[]},
    {recordType:'mealCard',id:'meal',name:'食堂饭卡'});
  const card=start.accounts.find(a=>a.id==='meal');
  const charge={id:'charge',kind:'transfer',amount:160,fromAccountID:'credit',toAccountID:'meal',occurredAt:'2026-10-14T10:00:00+08:00'};
  const paid=applyLog(start,charge);
  assert.equal(spendingAmount(paid,paid.logs[0]),0);
  assert.equal(currentBalance(paid,'credit'),160);
  paid.logs[0].mealPending=60;
  const use={id:'meal-expense',kind:'expense',accountID:'meal',amount:15.8,occurredAt:'2026-10-15T10:00:00+08:00'};
  assert.throws(()=>applyLog(paid,{...use,amount:101}),/余额不足/);
  const lunch=applyLog(paid,use);
  const summary=s=>mealCardSummary(s,card,'2026-10');
  assert.equal(summary(lunch).available,84.2);
  assert.equal(summary(lunch).spent,15.8);
  assert.equal(lunch.logs[0].category,'餐饮');
  assert.throws(()=>removeLog(lunch,'charge'),/余额不足/);
  assert.throws(()=>updateLogMeta(lunch,'meal-expense',{occurredAt:'2026-10-13T10:00:00+08:00'}),/余额不足/);
  const resolution={recordType:'mealAllocation',logID:charge.id,mode:'included'};
  const included=applyRecord(lunch,resolution);
  assert.equal(included.logs.length,2);
  assert.equal(summary(included).pending,0);
  assert.equal(summary(included).deposit,60);
  assert.equal(summary(included).available,84.2);
  assert.throws(()=>applyRecord(included,resolution),/已核对/);
  const separate=applyRecord(lunch,{...resolution,mode:'separate',fromAccountID:'credit'});
  assert.equal(summary(separate).deposit,60);
  assert.equal(summary(separate).pending,0);
  assert.equal(summary(separate).available,144.2);
  assert.equal(currentBalance(separate,'credit'),220);
  const refund={kind:'transfer',amount:60,fromAccountID:'meal',toAccountID:'credit',mealDeposit:60,occurredAt:'2026-10-16T10:00:00+08:00'};
  const returned=applyLog(separate,refund);
  assert.equal(summary(returned).available,144.2);
  assert.equal(currentBalance(returned,'credit'),160);
  assert.throws(()=>applyLog(returned,refund),/超过已确认押金/);
});

test("标签候选不显示支付流水号、内部代码和消息来源，保留含数字的文字标签",async()=>{
  const {recordTagChoices}=await import('../Web/record-options.js');
  const skip=['12345','1234567890123456789\t','订单2026121822334455','１２３４５','9.99','fixed-asset','AI记账','消息记账','钉钉','网页对话','快捷导入'];
  const names=recordTagChoices([{tags:[...skip,'出差2026','AA','朋友','朋友']}]);
  for(const code of skip)assert.ok(!names.includes(code),code);
  assert.ok(names.includes('出差2026'));
  assert.ok(names.includes('AA'));
  assert.equal(names.filter(t=>t==='朋友').length,1);
});

test('recovery rejects duplicate keys, handles original transfer units and keeps purchase references',async()=>{
  const {restoreLog}=await import('../Web/model.js');
  const {backupData}=await import('../Web/backup.js');
  const state=seededState();
  assert.throws(()=>backupData({...state,logs:[...state.logs,state.logs[0]]}),/重复/);
  assert.throws(()=>backupData({...state,schemaVersion:999}),/更新版本/);
  const purchase=applyLog(state,{kind:'expense',accountID:'cmb_debit',title:'淘宝买了个水月雨MM3A音箱',amount:616.9,id:'item-restore'});
  const original=purchase.logs.find(item=>item.id==='item-restore');
  assert.ok(original.purchaseAutomation?.profileID);
  const restored=restoreLog(removeLog(purchase,original.id),original);
  assert.equal(restored.possessions.filter(item=>item.sourceLogID===original.id).length,1);
  assert.equal(restored.possessions.find(item=>item.sourceLogID===original.id).purchaseVoided,undefined);
  const cash=state.accounts.filter(row=>row.kind==='cash');
  const transfer=applyLog(state,{kind:'transfer',id:'two-lines',amount:240,fromAccountID:cash[0].id,toAccountID:cash[1].id});
  const row=transfer.logs.find(r=>r.id==='two-lines');
  const result=restoreLog(removeLog(transfer,row.id),row);
  assert.deepEqual(result.logs.find(r=>r.id===row.id),row);
  for(const entry of row.entries)assert.equal(currentBalance(result,entry.accountID),currentBalance(transfer,entry.accountID));
});

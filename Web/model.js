import {attachEntryVisit,tripPaymentEvidence} from './trip-assignment.js?v=20270101.12';
import {detachPayment,isPaymentSource} from './payment-sources.js?v=20270101.12';
import {applyTripReceipt,priorTripEdit,rememberTripEdit,verifyExpectedTickets,automaticTickets,matchTripReceipts,recheckTripLog,afterTripChange,tripSnapshot} from './trip-receipts.js?v=20270101.12';
import {dropTripExpenses,restoreTripExpense,repairTripPointers} from './trip-ledger.js?v=20270101.12';
import {duplicatePlan,scheduleIndex} from './schedule-index.js?v=20270101.12';
import {applyScheduleLink,reportingPlans} from './schedule-links.js?v=20270101.12';
import {applyReceiptBatch} from './receipt-queue.js?v=20270101.12';
import {decidePolicyTerm,savePolicyTerm} from './policy-terms.js?v=20270101.12';
import {billingSources,billingKey,isArchiveBill,policyKey,billEstimate} from './billing-sources.js?v=20270101.12';
import {refreshPhoneAgreements,anyAutomaticBills,memberSnapshot,canTrackRenewal,renewalBook,renewalWindow,resolvedRenewal,renewalNote,reviewRenewal,recordRenewal,matchNewRenewals,recheckRenewal,refreshRenewalDates} from './renewal-match.js?v=20270101.12';
import {manualDuplicate,postedReceipts,postedSnapshot,attachStatementEvidence} from './statement-reconcile.js?v=20270101.12';
import {matchNewReceipts,reviewReceipt,receiptReview,recheckReceipt,restoreReceipt} from './recurring-match.js?v=20270101.12';
import {statementColumn,tableColumns,tableDirection,tableCategory} from './statement-template.js?v=20270101.12';
import {english} from './locale.js?v=20270101.12';
import { logSnapshot } from './ledger-activity.js?v=20270101.12';
import {validFace} from './card-art.js?v=20270101.12';
import {validatedTerms} from './member-terms.js?v=20270101.12';
import { pairedDigitalSubscriptions, membershipMonthlyCost } from './digital-model.js?v=20270101.12';
import {normalizeBenefitRule,travelBenefitFit} from './attention-rules.js?v=20270101.12';
import {SOCIAL_CONTRIBUTIONS,SECURITY_BASES,normalizeSecurityPlan} from './security-plan.js?v=20270101.12';
export {SOCIAL_CONTRIBUTIONS} from './security-plan.js?v=20270101.12';
import {hobbyAttribution} from './hobby-links.js?v=20270101.12';
import {gameSignal,linkGamePayment} from './game-payments.js?v=20270101.12';
import { normalizeGameState, applyGameRecord } from './game-model.js?v=20270101.12';
import { financeDay, addFinanceDays, membershipOccurrence, recurrenceFrequency, recurrencePeriod, periodOccurrence, recurrenceDates, recurrenceRecorded, pendingOccurrences, recurringMonthAmount } from './recurrence.js?v=20270101.12';
import { isMealCard, mealFundingAccount, isRecordTag, isWalletBalanceAccount, bankCardSuffix, paymentType, isBankCard } from './record-options.js?v=20270101.12';
import { normalizeLifeState, applyLifeRecord, LIFE_COLLECTIONS } from './life-model.js?v=20270101.12';
import { matchingClassificationRule } from './assistant-rules.js?v=20270101.12';
import { linkExpensePurchase, reconcilePurchaseAutomation } from './purchase-automation.js?v=20270101.12';
import { HOBBY_PROFILES, updateHobbyProfile } from './hobby-profile.js?v=20270101.12';
import { usePass } from './hobby-pass.js?v=20270101.12';
import { inventoryIconLabel } from './inventory-icons.js?v=20270101.12';
/**
 * The browser domain model mirrors PersonalERPCore's Universal Log rules.
 * It deliberately has no DOM or storage dependency so it can be tested in
 * Node and replaced by an API repository when a server is introduced.
 */

export const LOG_KINDS = [
  { id: "expense", title: "支出", icon: "🛒", tone: "red" },
  { id: "purchaseRefund", title: "消费退款", icon: "↩", tone: "green" },
  { id: "income", title: "收入", icon: "↘", tone: "green" },
  { id: "transfer", title: "转账", icon: "↔", tone: "blue" },
  { id: "balanceAdjustment", title: "余额校准", icon: "◎", tone: "blue" },
  { id: "creditRepayment", title: "信用卡还款", icon: "✓", tone: "purple" },
  { id: "benefitRedemption", title: "权益核销", icon: "🎟", tone: "yellow" },
  { id: "fixedAssetPurchase", title: "固资购买", icon: "📦", tone: "blue" },
  { id: "commitmentTrigger", title: "承诺触发", icon: "◷", tone: "red" },
  { id: "payroll", title: "薪资入账", icon: "▣", tone: "green" },
];

const DAY = 86_400_000;

/**
 * Persisted-shape revision. Bump it whenever `upgradeState` has to rewrite
 * stored records; states at or above this value skip the migration maps.
 */
export const SCHEMA_VERSION = 4;

const uuid = () => globalThis.crypto?.randomUUID?.() || `log-${Date.now()}-${Math.random().toString(16).slice(2)}`;

export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "ValidationError";
  }
}

export function isValidState(value) {
  return value?.version === 1
    && ["accounts", "logs", "commitments", "benefits", "possessions"].every((key) => Array.isArray(value[key]))
    && value.logs.every((item) => item && typeof item.kind === "string" && Array.isArray(item.entries));
}

function log(kind, title, occurredAt, entries, memo = "", tags = []) {
  return {
    id: uuid(),
    occurredAt: new Date(occurredAt).toISOString(),
    kind,
    title,
    memo,
    tags,
    entries,
  };
}

function entry(accountID, monetaryDelta, note) {
  return { id: uuid(), accountID, monetaryDelta, note };
}

function benefitEntry(benefitID, quantityDelta, note) {
  return { id: uuid(), benefitID, quantityDelta, note };
}

export function seededState() {
  const state = {
    version: 1,
    schemaVersion: SCHEMA_VERSION,
    accounts: [
      { id: "cmb_debit", name: "招商储蓄", kind: "cash", openingBalance: 18_800, accent: "blue" },
      { id: "alipay", name: "支付宝余额", kind: "cash", openingBalance: 4_200, accent: "green" },
      { id: "provident", name: "公积金", kind: "restrictedAsset", openingBalance: 96_800, accent: "blue" },
      { id: "medical", name: "医保个人账户", kind: "restrictedAsset", openingBalance: 12_800, accent: "green" },
      { id: "mortgage", name: "住房贷款", kind: "liability", openingBalance: 860_000, accent: "red" },
      { id: "cmb_credit_main", name: "招行经典白金卡", kind: "creditCard", bankName: "招商银行", bankCode: "CMB", lastFour: "8899", cardNetwork: "银联", country: "中国", currency: "人民币", cardTier: "白金卡", openingBalance: 3_600, creditLimit: 50_000, sharedLimitGroup: "cmb_credit", statementDay: 5, dueDay: 23, openedAt: "2023-05-18", expiresAt: "2029-05-31", annualFee: 800, annualFeePolicy: "waiver", firstYearFree: true, waiver: "transactions", waiverThreshold: 6, pointsPerYuan: 20, isSupplementary: false, supplementaryFee: 400, sharesWaiverProgress: true, coreBenefits: ["贵宾厅", "延误险"], secondaryBenefits: "积分兑换里程", foreignTransactionFee: 1.5, cashAdvanceFee: 1, isPrimary: true, accent: "yellow" },
      { id: "cmb_credit_sub", name: "招行家庭附属卡", kind: "creditCard", bankName: "招商银行", bankCode: "CMB", lastFour: "1268", cardNetwork: "银联", country: "中国", currency: "人民币", cardTier: "金卡", openingBalance: 1_200, sharedLimitGroup: "cmb_credit", statementDay: 5, dueDay: 23, openedAt: "2024-01-12", expiresAt: "2029-01-31", annualFee: 400, annualFeePolicy: "waiver", firstYearFree: true, waiver: "transactions", waiverThreshold: 6, pointsPerYuan: 20, isSupplementary: true, supplementaryFee: 0, sharesWaiverProgress: true, coreBenefits: ["家庭共享额度"], secondaryBenefits: "", foreignTransactionFee: 1.5, cashAdvanceFee: 1, isPrimary: false, parentCardID: "cmb_credit_main", accent: "yellow" },
    ],
    commitments: [
      { id: "mortgage_monthly", name: "房贷月供", kind: "debtService", category: "住房", dueDay: 15, amount: 8_400, principalPart: 5_200, totalPrincipal: 860_000, totalTerms: 240, paidTerms: 38, startDate: "2023-07-15", repaymentMode: "等额本息", totalFee: 0, monthlyPayment: 8_400, platform: "银行代扣", cashAccountID: "cmb_debit", liabilityAccountID: "mortgage", isActive: true },
      { id: "rent_parking", name: "车位租金", kind: "fixedCost", category: "租金", dueDay: 3, amount: 650, principalPart: 0, totalTerms: 12, paidTerms: 5, startDate: "2026-04-03", repaymentMode: "固定月付", monthlyPayment: 650, platform: "线下", cashAccountID: "cmb_debit", isActive: true },
    ],
    benefits: [
      { id: "lounge", name: "贵宾厅权益", category: "出行", openingQuantity: 6, unitValue: 180, expiresAt: "2026-12-31T09:00:00.000Z", accent: "blue" },
      { id: "coffee", name: "咖啡券", category: "生活", openingQuantity: 8, unitValue: 32, expiresAt: "2026-08-01T09:00:00.000Z", accent: "green" },
      { id: "hotel", name: "酒店升房券", category: "旅行", openingQuantity: 2, unitValue: 260, expiresAt: "2026-09-30T09:00:00.000Z", accent: "yellow" },
    ],
    possessions: [
      { id: uuid(), name: "MacBook Pro", category: "生产力", purchaseStatus: "purchased", purchaseDate: "2025-07-01T09:00:00.000Z", purchasePrice: 13_999, platform: "官方渠道" },
    ],
    memberships: [
      { id: "membership-video", name: "视频会员", provider: "腾讯视频", category: "影音", plan: "VIP 年卡", price: 178, billingCycle: "yearly", nextBillingDate: "2027-03-18", renewalDate: "2027-03-18", autoRenew: true, status: "active", paymentAccountID: "cmb_debit", benefits: ["超前点播", "4K 观看"], startedAt: "2025-03-18", lastUsedAt: "2026-08-20", notes: "家庭共享" },
      { id: "membership-cloud", name: "云存储会员", provider: "iCloud+", category: "工具", plan: "2TB 月订阅", price: 68, billingCycle: "monthly", nextBillingDate: "2026-09-08", renewalDate: "2026-09-08", autoRenew: true, status: "active", paymentAccountID: "cmb_debit", benefits: ["2TB 云空间", "专用邮箱"], startedAt: "2025-09-08", lastUsedAt: "2026-08-29", notes: "设备备份" },
    ],
    socialSecurityPlans: [],
    socialSecurity: [
      { id: "social-2026-08", month: "2026-08", city: "深圳", employer: "本单位", employeeBase: 35_000, employerBase: 35_000, pensionEmployee: 2_800, pensionEmployer: 5_600, medicalEmployee: 700, medicalEmployer: 2_450, unemploymentEmployee: 35, unemploymentEmployer: 105, providentFundEmployee: 3_800, providentFundEmployer: 3_800, providentFundRate: 0.1, status: "confirmed", paidAt: "2026-08-08", note: "工资单已核对" },
    ],
    hobbies: [
      { id: "hobby-swimming", name: "游泳", category: "运动", goal: "学会自由泳并稳定完成 1,000 米", status: "active", startedAt: "2026-06-01", targetDate: "2026-12-31", targetSessions: 24, completedSessions: 4, lastPracticedAt: "2026-08-30T09:00:00.000Z", notes: "装备、泳池次卡和训练记录统一归集" },
    ],
    notificationSettings: { pushEnabled: false, digestHour: 9, lastReadAt: null },
    monthlyBudgets: [
      { id: "budget-2026-06", month: "2026-06", totalBudget: 12_000, diningBudget: 2_500, savingsGoal: 15_000 },
    ],
    logs: [],
    payrollStatements: [],
    books: [], movies: [], trips: [], visions: [], annualReviews: [], games: [], gameCosts: [],
    payrollYTDTaxableIncome: 0,
    payrollYTDTaxPaid: 0,
  };

  state.logs.push(log("payroll", "6月薪资拆分", "2026-06-08T09:00:00+08:00", [
    entry("cmb_debit", 32_410, "税后现金"),
    entry("provident", 3_800, "个人公积金"),
    entry("medical", 620, "医保个人账户"),
  ], "税前 45,000，现金流与强制储蓄同步入账", ["salary", "mandatory-saving"]));
  state.logs.push(log("benefitRedemption", "星巴克咖啡券核销", "2026-06-07T09:00:00+08:00", [
    benefitEntry("coffee", -1, "核销 1 张"),
  ], "非现金福利库存减少", ["benefit"]));
  state.logs.push(log("expense", "副卡家庭采购", "2026-06-06T09:00:00+08:00", [
    entry("cmb_credit_sub", 468, "副卡负债增加"),
  ], "共享额度消费", ["credit-card", "family"]));
  state.logs.push(log("commitmentTrigger", "房贷月供", "2026-06-05T09:00:00+08:00", [
    entry("cmb_debit", -8_400, "现金流出"),
    entry("mortgage", -5_200, "偿还本金，负债减少"),
  ], "负债类承诺：本金减少，利息作为成本", ["debtService"]));
  state.logs.push(log("fixedAssetPurchase", "人体工学椅", "2026-05-28T09:00:00+08:00", [
    entry("cmb_debit", -1_299, "现金支出"),
  ], "购买后进入物品清单并参与日均持有成本计算", ["fixed-asset"]));
  state.possessions.push({ id: uuid(), name: "人体工学椅", category: "办公", purchaseStatus: "purchased", purchaseDate: "2026-05-28T09:00:00.000Z", purchasePrice: 1_299, platform: "电商" });
  return state;
}

export function account(state, id) {
  return index(state).accountsByID.get(id);
}

const MAX_DATE_MS = 8_640_000_000_000_000;

/**
 * Cheap per-state index: id → account and id → account kind. Built in
 * O(accounts) so validation paths and per-row lookups never pay for the
 * full timeline construction below.
 */
function buildIndex(state) {
  const accountsByID = new Map();
  const accountKind = new Map();
  for (const item of state.accounts) {
    if (!accountsByID.has(item.id)) accountsByID.set(item.id, item);
    accountKind.set(item.id, item.kind);
  }
  const incomeCommitmentIDs = new Set((state.commitments || []).filter(row=>row.kind==="income").map(row=>row.id));
  return { accountsByID, accountKind, incomeCommitmentIDs };
}

const indexCache = new WeakMap();

function index(state) {
  const cached = indexCache.get(state);
  if (cached && cached.logsLength === state.logs.length && cached.accounts === state.accounts &&
      cached.commitments === state.commitments && cached.commitmentCount === state.commitments?.length) return cached.data;
  const data = buildIndex(state);
  indexCache.set(state, { logsLength: state.logs.length, accounts:state.accounts, commitments:state.commitments,
    commitmentCount:state.commitments?.length, data });
  return data;
}

/**
 * Single-pass ledger projection. Rebuilding walks every log once; downstream
 * queries (balances, benefit stock, yearly card activity) become O(log n)
 * lookups instead of rescanning all logs. State objects are treated as
 * immutable snapshots, so the cache is keyed on object identity and only
 * needs a cheap logs-length check to survive mid-mutation builds.
 */
function buildLedger(state) {
  const timelines = new Map();
  const cardIDs = new Set();
  for (const item of state.accounts) {
    timelines.set(item.id, { opening: Number(item.openingBalance || 0), points: [] });
    if (item.kind === "creditCard") cardIDs.add(item.id);
  }
  const benefitDeltas = new Map();
  for (const item of state.benefits) benefitDeltas.set(item.id, []);
  // Card movement is kept as a signed per-card timeline instead of calendar-year
  // buckets: annual-fee cycles and statement cycles both start on the card's own
  // statement day, so neither aligns with Jan 1 - Dec 31. Consumers treat a
  // positive delta as spending and a negative delta as a repayment.
  const cardActivity = new Map();
  for (const id of cardIDs) cardActivity.set(id, []);
  const ordered = [];
  for (const item of state.logs) {
    const time = Date.parse(item.occurredAt);
    if (!Number.isNaN(time)) ordered.push({ time, entries: item.entries, installmentTerms: item.cardInstallmentTerms, sourceID:item.id, refundOfID:item.refundOfID });
  }
  ordered.sort((a, b) => a.time - b.time);
  for (const { time, entries, installmentTerms, sourceID, refundOfID } of ordered) {
    for (const line of entries) {
      const timeline = line.accountID ? timelines.get(line.accountID) : null;
      if (timeline) {
        const delta = Number(line.monetaryDelta || 0);
        const previous = timeline.points.length ? timeline.points[timeline.points.length - 1].balance : timeline.opening;
        // Summing decimal entries in binary can drift after years of payments.
        // Use integer cents when both operands are monetary amounts, without
        // rounding legacy holdings that intentionally use finer units.
        const a=Math.round(previous*100),b=Math.round(delta*100);
        const balance=a/100===previous&&b/100===delta&&Number.isSafeInteger(a+b)
          ? (a+b)/100 : previous+delta;
        timeline.points.push({ time, balance });
        if (cardIDs.has(line.accountID)) cardActivity.get(line.accountID).push({ time, amount: delta,
          ...(installmentTerms&&entries.length===1&&delta>0?{installmentTerms,sourceID}:{}), ...(refundOfID?{refundOfID}:{}) });
      }
      const deltas = line.benefitID ? benefitDeltas.get(line.benefitID) : null;
      if (deltas) deltas.push({ time, delta: Number(line.quantityDelta || 0) });
    }
  }
  return { timelines, benefitDeltas, cardActivity };
}

const ledgerCache = new WeakMap();

function ledger(state) {
  const cached = ledgerCache.get(state);
  if (cached && cached.logsLength === state.logs.length) return cached.data;
  const data = buildLedger(state);
  ledgerCache.set(state, { logsLength: state.logs.length, data });
  return data;
}

function balanceAt(timeline, time) {
  if (!timeline) return 0;
  const { opening, points } = timeline;
  let low = 0;
  let high = points.length - 1;
  let result = opening;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (points[middle].time <= time) {
      result = points[middle].balance;
      low = middle + 1;
    } else high = middle - 1;
  }
  return result;
}

function currentBalanceByMs(state, accountID, timeMs) {
  return balanceAt(ledger(state).timelines.get(accountID), timeMs);
}

export function currentBalanceAt(state, accountID, referenceDate) {
  const item = account(state, accountID);
  if (!item) return 0;
  const reference = new Date(referenceDate);
  if (Number.isNaN(reference.getTime())) throw new ValidationError("日期格式无效");
  return currentBalanceByMs(state, accountID, reference.getTime());
}

export function currentBalance(state, accountID) {
  return currentBalanceByMs(state, accountID, MAX_DATE_MS);
}

function numberInRange(value, minimum, maximum, label) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < minimum || number > maximum) throw new ValidationError(`${label}需在 ${minimum}–${maximum} 之间`);
  return number;
}

function optionalNumber(value, fallback = 0) {
  if (value === "" || value === undefined || value === null) return fallback;
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

/** 校验枚举输入；空值回落到默认值，非法取值直接拒绝。 */
function creditEnum(value, allowed, fallback, label) {
  const raw = String(value ?? "").trim();
  if (!raw) return fallback;
  const translated = FEE_POLICY_ALIASES[raw] || WAIVER_ALIASES[raw] || raw;
  if (!allowed.includes(translated)) throw new ValidationError(`${label}取值无效`);
  return translated;
}

/**
 * 早期版本内置的示例卡片在这里补全。字段刻意保持「旧形态」
 * （annualFeePolicy 中文值 + waiverType/waiverTarget），这样 `...item` 覆盖
 * 之后语义一致，用户自己改过的值不会被默认值盖掉。
 * 新字段（firstYearFree / pointsPerYuan / supplementaryFee）旧数据里不存在，
 * 因此可以安全地写在这里。
 */
const SEEDED_CREDIT_MIGRATIONS = {
  cmb_credit_main: { legacyName: "招行信用卡主卡", name: "招行经典白金卡", bankName: "招商银行", bankCode: "CMB", lastFour: "8899", cardNetwork: "银联", country: "中国", currency: "人民币", cardTier: "白金卡", statementDay: 5, dueDay: 23, openedAt: "2023-05-18", expiresAt: "2029-05-31", annualFee: 800, annualFeePolicy: "刷免", waiverType: "transactions", waiverTarget: 6, firstYearFree: true, pointsPerYuan: 20, supplementaryFee: 400, coreBenefits: ["贵宾厅", "延误险"], secondaryBenefits: "积分兑换里程", foreignTransactionFee: 1.5, cashAdvanceFee: 1, isPrimary: true },
  cmb_credit_sub: { legacyName: "招行信用卡副卡", name: "招行家庭附属卡", bankName: "招商银行", bankCode: "CMB", lastFour: "1268", cardNetwork: "银联", country: "中国", currency: "人民币", cardTier: "金卡", statementDay: 5, dueDay: 23, openedAt: "2024-01-12", expiresAt: "2029-01-31", annualFee: 400, annualFeePolicy: "刷免", waiverType: "transactions", waiverTarget: 6, firstYearFree: true, pointsPerYuan: 20, supplementaryFee: 0, coreBenefits: ["家庭共享额度"], foreignTransactionFee: 1.5, cashAdvanceFee: 1, isPrimary: false, parentCardID: "cmb_credit_main" },
};

/**
 * 把任意历史形态的信用卡记录补齐到当前 schema。
 * 旧字段（annualFeePolicy 中文值、waiverType、waiverTarget）会被翻译成
 * 新枚举，但不会覆盖已经写好的新字段。
 */
function migrateCreditCardFields(card) {
  const policy = feePolicyOf(card);
  const supplementary = isSupplementaryCard(card);
  const upgraded = {
    ...card,
    annualFeePolicy: policy,
    // 「刷免」旧数据默认首年免年费，这是国内发卡行的通行做法。
    firstYearFree: card.firstYearFree === undefined ? policy === "waiver" : Boolean(card.firstYearFree),
    waiver: waiverMethodOf(card),
    waiverThreshold: waiverThresholdOf(card),
    pointsPerYuan: Math.max(0, optionalNumber(card.pointsPerYuan, 0)),
    isSupplementary: supplementary,
    supplementaryFee: Math.max(0, optionalNumber(card.supplementaryFee, 0)),
    sharesWaiverProgress: sharesWaiverProgressOf(card),
    legacyName: undefined,
  };
  // 旧字段只用于推导，推导完成后删除，避免同一份数据出现两套真相。
  delete upgraded.waiverType;
  delete upgraded.waiverTarget;
  delete upgraded.legacyName;
  return upgraded;
}

const SEEDED_COMMITMENT_MIGRATIONS = {
  mortgage_monthly: { category: "住房", totalPrincipal: 860_000, totalTerms: 240, paidTerms: 38, startDate: "2023-07-15", repaymentMode: "等额本息", totalFee: 0, monthlyPayment: 8_400, platform: "银行代扣" },
  rent_parking: { category: "租金", totalTerms: 12, paidTerms: 5, startDate: "2026-04-03", repaymentMode: "固定月付", monthlyPayment: 650, platform: "线下" },
};

function inferredLogCategory(kind) {
  return kind === "payroll" ? "工资" : kind === "income" ? "收入" : kind === "fixedAssetPurchase" ? "固定资产" : kind === "commitmentTrigger" ? "固定支出" : kind === "creditRepayment" ? "还款" : kind === "transfer" ? "转账" : kind === "balanceAdjustment" ? "余额校准" : kind === "benefitRedemption" ? "权益" : "其他";
}

/**
 * Repairs stale log fields (generic categories, missing counterparty or
 * monthKey). Runs an allocation-free detection pass first so clean ledgers
 * — the common case on every mutation — skip the per-log rebuild entirely.
 */
function repairLegacyLogs(next) {
  let needsRepair = false;
  for (const item of next.logs) {
    const fallback = inferredLogCategory(item.kind);
    const resolved = item.category && (item.category !== "其他" || item.kind === "expense") ? item.category : fallback;
    if (item.category !== resolved || item.counterparty === undefined || item.monthKey === undefined) {
      needsRepair = true;
      break;
    }
  }
  if (!needsRepair) return;
  next.logs = next.logs.map((item) => {
    const fallback = inferredLogCategory(item.kind);
    const category = item.category && (item.category !== "其他" || item.kind === "expense") ? item.category : fallback;
    return { counterparty: item.title || "", monthKey: String(item.occurredAt || "").slice(0, 7), ...item, category };
  });
}

export const DEFAULT_EXCHANGE_RATES = { 人民币: 1, 美元: 7.2, 港币: 0.92, 欧元: 7.9, 日元: 0.048, 英镑: 9.1 };

export function rateFor(state, currency) {
  const key = String(currency || "人民币").trim() || "人民币";
  const rates = state?.exchangeRates || {};
  if (key === "人民币") return 1;
  const rate = Number(rates[key] ?? rates[ledgerCurrency({currency:key})]);
  // Unknown currencies convert 1:1 until the user maintains a rate.
  return Number.isFinite(rate) && rate > 0 ? rate : 1;
}

/**
 * 两条迁移路径共用的收尾保证：无论从哪个版本升上来，结果形状必须一致，
 * 否则「升一次」和「升两次」会得到不同的对象。
 */
function applySchemaGuarantees(next) {
  normalizeLifeState(next);
  repairTripPointers(next);
  normalizeGameState(next);
  if (!Array.isArray(next.socialSecurityPlans)) next.socialSecurityPlans = [];
  next.schemaVersion = SCHEMA_VERSION;
  if (!Array.isArray(next.payrollStatements)) next.payrollStatements = [];
  if (!Array.isArray(next.annualBudgets)) next.annualBudgets = [];
  next.notificationSettings = { pushEnabled: false, digestHour: 9, lastReadAt: null, ...(next.notificationSettings || {}) };
  next.exchangeRates = { ...DEFAULT_EXCHANGE_RATES, ...(next.exchangeRates || {}) };
  next.payrollYTDTaxableIncome = Number(next.payrollYTDTaxableIncome || 0);
  next.payrollYTDTaxPaid = Number(next.payrollYTDTaxPaid || 0);
  // 三分法预算字段（income / savings / essential / lifestyle）是后加的。
  // 老账本只有 totalBudget / savingsGoal，这里**按缺失补默认值**而不是覆盖，
  // 因此重复执行结果不变（upgradeState 的幂等性依赖这一点）。
  // 收入缺失时按旧口径推导（支出预算 + 储蓄目标），避免「有三项预算却显示 0 收入」的
  // 自相矛盾状态；真正什么都没录的月份 income 仍是 0，走空态引导。
  if (!Array.isArray(next.monthlyBudgets)) next.monthlyBudgets = [];
  next.monthlyBudgets = next.monthlyBudgets.map((item) => ({
    income: Number(item.income ?? roundMoney(Number(item.totalBudget || 0) + Number(item.savingsGoal || 0))),
    savings: Number(item.savingsGoal || 0),
    essential: Number(item.totalBudget || 0),
    lifestyle: 0,
    ...item,
  }));
  logCleanStates.add(next);
  return next;
}

export function upgradeState(value) {
  if (!isValidState(value)) return value;
  const schemaVersion = Number(value.schemaVersion || 1);
  if (schemaVersion >= SCHEMA_VERSION) {
    // Already on the current schema: keep the cheap guarantees and the log
    // repair, but skip the remaining per-item migration maps.
    const next = structuredClone(value);
    for (const key of ["monthlyBudgets", "memberships", "socialSecurity", "hobbies"]) {
      if (!Array.isArray(next[key])) next[key] = [];
    }
    applySchemaGuarantees(next);
    repairLegacyLogs(next);
  logCleanStates.add(next);
    return next;
  }
  const needsModuleMigration = schemaVersion < 2;
  const needsHobbyMigration = schemaVersion < 3;
  const next = structuredClone(value);
  const hadMemberships = Object.prototype.hasOwnProperty.call(value, "memberships");
  const hadSocialSecurity = Object.prototype.hasOwnProperty.call(value, "socialSecurity");
  const hadHobbies = Object.prototype.hasOwnProperty.call(value, "hobbies");
  const defaults = (needsModuleMigration || needsHobbyMigration || !hadMemberships || !hadSocialSecurity || !hadHobbies) ? seededState() : null;
  if (!Array.isArray(next.monthlyBudgets)) next.monthlyBudgets = [];
  if (!Array.isArray(next.memberships)) next.memberships = hadMemberships && !needsModuleMigration ? [] : structuredClone(defaults.memberships);
  if (!next.character || typeof next.character !== 'object') next.character = { equipment: {}, skills: [] };
  if (!Array.isArray(next.socialSecurity)) next.socialSecurity = hadSocialSecurity && !needsModuleMigration ? [] : structuredClone(defaults.socialSecurity);
  if (needsModuleMigration && hadMemberships && next.memberships.length === 0) next.memberships = structuredClone(defaults.memberships);
  if (needsModuleMigration && hadSocialSecurity && next.socialSecurity.length === 0) next.socialSecurity = structuredClone(defaults.socialSecurity);
  if (!Array.isArray(next.hobbies)) next.hobbies = hadHobbies && !needsHobbyMigration ? [] : structuredClone(defaults.hobbies);
  if (needsHobbyMigration && hadHobbies && next.hobbies.length === 0) next.hobbies = structuredClone(defaults.hobbies);
  applySchemaGuarantees(next);
  next.memberships = next.memberships.map((item) => ({ billingCycle: "monthly", autoRenew: false, status: "active", benefits: [], ...item }));
  next.socialSecurity = next.socialSecurity.map((item) => ({ status: "draft", ...item }));
  next.hobbies = next.hobbies.map((item) => ({ category: "其他", goal: "", status: "active", targetSessions: 0, completedSessions: 0, lastPracticedAt: undefined, notes: "", ...item }));
  next.possessions = next.possessions.map((item) => {
    const upgraded = { purchaseStatus: "purchased", platform: "", memo: "", priority: "medium", ...item };
    if (upgraded.purchaseStatus === "planned" && !upgraded.targetDate && upgraded.purchaseDate) upgraded.targetDate = upgraded.purchaseDate;
    return upgraded;
  });
  next.benefits = next.benefits.map((item) => ({ resetCycle: "不重置", ...item }));
  next.commitments = next.commitments.map((item) => ({ ...(SEEDED_COMMITMENT_MIGRATIONS[item.id] || {}), ...item }));
  repairLegacyLogs(next);
  next.accounts = next.accounts.map((item) => {
    if (item.kind !== "creditCard") return item;
    const inferredBank = String(item.name || "信用账户").replace(/信用卡.*|经典.*|家庭.*|主卡.*|副卡.*/g, "").trim() || "未设置银行";
    const migration = SEEDED_CREDIT_MIGRATIONS[item.id] || {};
    const upgraded = {
      bankName: inferredBank,
      bankCode: "",
      lastFour: "",
      cardNetwork: "银联",
      country: "中国",
      currency: "人民币",
      cardTier: "普卡",
      annualFee: 0,
      annualFeePolicy: "none",
      // firstYearFree / waiver / sharesWaiverProgress 故意留空：留给
      // migrateCreditCardFields 从旧字段推导，否则会被默认值盖掉。
      pointsPerYuan: 0,
      supplementaryFee: 0,
      coreBenefits: [],
      secondaryBenefits: "",
      foreignTransactionFee: 0,
      cashAdvanceFee: 0,
      isPrimary: !item.parentCardID,
      ...migration,
      ...item,
    };
    if (migration.legacyName && item.name === migration.legacyName) upgraded.name = migration.name;
    // 旧的中文年费政策与 waiverType/waiverTarget 在这里翻译成新枚举。
    return migrateCreditCardFields(upgraded);
  });
  return next;
}

// The issuer determines the credit facility. Physical pairing and fee sharing
// are independent, and neither is inferred from the issuer or network.
export function creditPoolKey(state, card) {
  const parent = card.parentCardID && state.accounts.find(row => row.id === card.parentCardID && row.kind === 'creditCard');
  const issuer = parent || card;
  const bankName = String(issuer.bankName || issuer.institution || '').normalize('NFKC').trim();
  const code = String(issuer.bankCode || '').trim();
  if (isBankCard(issuer) && (code || (bankName && !/^(未设置银行|信用账户|未知银行|其他|无)$/.test(bankName)))) {
    const bank = bankProfileOf({bankName}) || bankProfileOf({bankCode:code});
    return 'issuer:' + (bank?.id || (bankName || code).toLowerCase().replace(/\s+/g,''));
  }
  return issuer.sharedLimitGroup || 'card-' + issuer.id;
}

function bankLimitCNY(state, cards) {
  return roundMoney(Math.max(0, ...cards.map(item => Number(item.creditLimit || 0) * rateFor(state,item.currency))));
}

export function creditLine(state, cardID) {
  const card = state.accounts.find(item => item.id === cardID && item.kind === 'creditCard');
  if (!card) return null;
  const key = creditPoolKey(state,card);
  const cards = state.accounts.filter(item => item.kind === 'creditCard' && creditPoolKey(state,item) === key);
  const owner = card.parentCardID ? cards.find(item => item.id === card.parentCardID) : card;
  const limit = roundMoney(bankLimitCNY(state,cards) / rateFor(state,owner?.currency));
  return {key,cards,owner,limit,editable:Boolean(owner),history:owner?.creditLimitHistory || []};
}

function writeLine(next, line, card, historyOnly) {
  // Store one authoritative limit in the currency of the last adjustment.
  // Peers read it from the pool. Their own journals and statements stay intact.
  for (const peer of line.cards) {
    const index = next.accounts.findIndex(item => item.id === peer.id);
    if (peer.id === card.id) next.accounts[index] = card;
    else if (!historyOnly && peer.creditLimit) next.accounts[index] = {...peer, creditLimit:undefined};
  }
}

function pairCreditCards(next, card, requested) {
  const other = requested && next.accounts.find(row => row.id === requested && row.kind === 'creditCard');
  if (requested && (!other || other.id === card.id || !isBankCard(card) || !isBankCard(other) ||
      creditPoolKey(next,card) !== creditPoolKey(next,other) || card.parentCardID || other.parentCardID))
    throw new ValidationError('套卡需选择同一家银行的另一张独立卡');
  if (other?.pairedCardID && other.pairedCardID !== card.id) throw new ValidationError('对方已有套卡，请先解除原配对');
  next.accounts = next.accounts.map(row => {
    if (row.id === card.id) return {...row,pairedCardID:requested || undefined};
    if (row.id === requested) return {...row,pairedCardID:card.id};
    return row.pairedCardID === card.id ? {...row,pairedCardID:undefined} : row;
  });
}

function limitAmount(value) {
  const text = String(value ?? '').trim();
  if (!/^\d{1,12}(?:\.\d{1,2})?$/.test(text) || Number(text) <= 0)
    throw new ValidationError('请填写大于 0 的额度，最多保留两位小数');
  return Number(text);
}

function withLimitChange(card, input, source) {
  const previous = Number(card.creditLimit || 0);
  const historyOnly = input.historyOnly === true;
  const before = historyOnly ? limitAmount(input.before) : previous || null;
  const after = limitAmount(input.creditLimit);
  if (before === after) throw new ValidationError('调整前后额度相同，无需登记');
  const day = String(input.day || financeDay());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day < '1900-01-01' || day > financeDay() ||
      !Number.isFinite(Date.parse(day)) || new Date(day).toISOString().slice(0, 10) !== day)
    throw new ValidationError('请选择有效的变更日期，不能晚于今天');
  const note = String(input.note || '').trim();
  if (note.length > 120 || /(?:\d[ -]?){13,}/.test(note.normalize('NFKC')))
    throw new ValidationError('备注限 120 字，请勿填写完整卡号');
  const history = card.creditLimitHistory || [];
  const lastIncrease = String(card.lastLimitIncreaseAt || '').slice(0, 10);
  if (!historyOnly && (history.some(item => item.day > day) || (lastIncrease <= financeDay() && lastIncrease > day)))
    throw new ValidationError('已有更晚的调额记录，请用「补录历史」登记早期变化');
  if (historyOnly && history.some(item => item.day === day && item.before === before && item.after === after))
    throw new ValidationError('相同的历史变更已登记');
  const entry = {
    id: input.id || uuid(), day, createdAt: new Date().toISOString(),
    before, after, currency: card.currency || '人民币', source, historyOnly, note,
    previousIncreaseAt: lastIncrease || undefined
  };
  const increased = before !== null && after > before;
  return {...card, creditLimit: historyOnly ? card.creditLimit : after,
    creditLimitHistory: [entry, ...history],
    lastLimitIncreaseAt: increased && day > lastIncrease ? day : card.lastLimitIncreaseAt};
}

function changeCreditLimit(next, input) {
  const line = creditLine(next, input.accountID);
  if (!line) throw new ValidationError('信用卡不存在，请刷新后重试');
  if (!line.editable) throw new ValidationError('请先在卡片管理中核对卡片关系');
  const {owner, limit, history} = line;
  if (input.id && history.some(item => item.id === input.id)) return next;
  if (input.poolKey && input.poolKey !== line.key) throw new ValidationError('发卡银行已变化，请重新打开');
  if (!input.historyOnly && line.cards.some(row => row.creditLimitHistory?.some(entry => entry.day > (input.day || financeDay()))))
    throw new ValidationError('同一银行已有更晚的调额记录，请补录历史');
  if (input.ownerID !== owner.id || Number(input.expectedLimit) !== limit ||
      (input.currency && input.currency !== owner.currency))
    throw new ValidationError('额度或卡片已变化，请刷新后核对再登记');
  const updated = withLimitChange({...owner,creditLimit:limit},input,'journal');
  if (input.historyOnly) updated.creditLimit = owner.creditLimit;
  writeLine(next,line,updated,input.historyOnly);
  return next;
}

export function applyAccount(state, input) {
  const next = workingCopy(state);
  const existing = input.id ? next.accounts.find(item => item.id === input.id) : null;
  if (existing && existing.kind !== "creditCard") throw new ValidationError("目前只支持维护信用卡账户");
  const name = String(input.name || "").trim();
  const bankName = String(input.bankName || "").trim();
  if (!name) throw new ValidationError("请填写卡片名称");
  if (!bankName) throw new ValidationError("请填写所属银行");
  const lastFour = String(input.lastFour ?? bankCardSuffix(existing)).normalize("NFKC").trim();
  if (lastFour && !/^\d{4}$/.test(lastFour)) throw new ValidationError("卡号后四位必须是 4 位数字");
  const openingBalance = optionalNumber(input.openingBalance, existing?.openingBalance || 0);
  if (openingBalance < 0) throw new ValidationError("待还金额不能小于 0");
  const hasLedgerEntries = existing && next.logs.some((logItem) => logItem.entries.some((item) => item.accountID === existing.id));
  if (hasLedgerEntries && Number(existing.openingBalance || 0) !== openingBalance) throw new ValidationError("已有流水的信用卡不能修改期初待还，请通过消费或还款日志更正");
  const statementValue=input.statementDay??existing?.statementDay;
  const dueValue=input.dueDay??existing?.dueDay;
  const statementDay=statementValue==null||statementValue===''?null:numberInRange(statementValue,1,31,"账单日");
  const dueDay=dueValue==null||dueValue===''?null:numberInRange(dueValue,1,31,"还款日");

  // 年费：政策、首年免年费、达标方式与门槛一起校验，避免出现
  // 「刷免但没有任何门槛」这类无意义的组合。
  const annualFee = Math.max(0, optionalNumber(input.annualFee, existing?.annualFee || 0));
  const annualFeePolicy = creditEnum(input.annualFeePolicy ?? existing?.annualFeePolicy, CREDIT_FEE_POLICIES, "none", "年费政策");
  // 不传首年免年费时：已有卡片沿用旧值，新卡片按「达标免年费默认首年免」
  // 的行业惯例取默认值。
  const firstYearFree = input.firstYearFree === undefined
    ? (existing ? Boolean(existing.firstYearFree) : annualFeePolicy === "waiver")
    : Boolean(input.firstYearFree);
  const waiver = waiverMethodOf({ waiver: input.waiver ?? existing?.waiver, waiverType: input.waiverType ?? existing?.waiverType });
  const waiverThreshold = Math.max(0, optionalNumber(input.waiverThreshold ?? input.waiverTarget, existing?.waiverThreshold ?? existing?.waiverTarget, 0));
  const pointsPerYuan = Math.max(0, optionalNumber(input.pointsPerYuan, existing?.pointsPerYuan || 0));
  const supplementaryFee = Math.max(0, optionalNumber(input.supplementaryFee, existing?.supplementaryFee || 0));
  if (annualFeePolicy === "hardFee" && annualFee <= 0) throw new ValidationError("刚性年费必须填写年费金额");
  if (annualFeePolicy === "waiver") {
    if (annualFee <= 0) throw new ValidationError("达标免年费的年费金额必须大于 0");
    if (waiver === "points") {
      if (waiverThreshold <= 0) throw new ValidationError("按积分兑换年费时，请填写所需积分");
      if (pointsPerYuan <= 0) throw new ValidationError("按积分兑换年费时，请填写每元累计积分");
    } else if (waiverThreshold <= 0) {
      throw new ValidationError(waiver === "spend" ? "按消费金额免年费时，请填写达标金额" : "按刷卡笔数免年费时，请填写达标笔数");
    }
  }

  const sharedSource = input.sharedSourceID ? next.accounts.find(item => item.id === input.sharedSourceID) : null;
  if (input.sharedSourceID && !sharedSource) throw new ValidationError("共享额度来源卡不存在");
  if (sharedSource && (sharedSource.kind !== "creditCard" || sharedSource.id === existing?.id || sharedSource.parentCardID)) throw new ValidationError("共享额度来源卡无效");
  const bankCode = String(input.bankCode ?? existing?.bankCode ?? '').trim().toUpperCase();
  const currency = String(input.currency || existing?.currency || '人民币');
  const issuer = creditPoolKey(next,{id:existing?.id || input.id,kind:'creditCard',bankName,bankCode,name});
  const peers = next.accounts.filter(row => row.kind === 'creditCard' && row.id !== existing?.id && creditPoolKey(next,row) === issuer);
  const previousLine = existing ? creditLine(next,existing.id) : null;
  const sameBank = previousLine?.key === issuer;
  const bankLimit = roundMoney(bankLimitCNY(next,peers) / rateFor(next,currency));
  const prior = sameBank ? previousLine.limit : bankLimit;
  const creditLimit = optionalNumber(input.creditLimit,prior);
  if (input.expectedPool && previousLine?.key !== input.expectedPool) throw new ValidationError('银行已变化，请刷新后重新编辑');
  if (input.expectedLimit !== undefined && !sameBank && bankLimit && creditLimit !== bankLimit && !sharedSource)
    throw new ValidationError('同银行已有额度，请沿用当前额度，调额请单独登记');
  if (!sharedSource && input.creditLimit != null && input.creditLimit !== '' && Number(input.creditLimit) !== 0) limitAmount(input.creditLimit);
  if (existing && input.expectedLimit !== undefined && Number(input.expectedLimit) !== previousLine.limit &&
      !(input.changeID && existing.creditLimitHistory?.[0]?.id === input.changeID && creditLimit === existing.creditLimit))
    throw new ValidationError('额度已变化，请刷新后重新编辑');
  if (!sharedSource && (creditLimit < 0 || (creditLimit === 0 && (!existing || prior > 0)))) throw new ValidationError("银行额度必须大于 0");
  let sharedLimitGroup = "";
  if (sharedSource) {
    sharedLimitGroup = sharedSource.sharedLimitGroup || `shared-${sharedSource.id}`;
    // The source card object is shared with the previous state snapshot, so
    // the flag is written by replacing the item instead of mutating it.
    const sharedIndex = next.accounts.indexOf(sharedSource);
    if (sharedIndex >= 0) next.accounts[sharedIndex] = { ...sharedSource, sharedLimitGroup };
  } else if (existing?.sharedLimitGroup && !existing.parentCardID && input.keepSharedGroup !== false) sharedLimitGroup = existing.sharedLimitGroup;
  let card = {
    ...(existing || {}),
    id: existing?.id || input.id || uuid(),
    kind: "creditCard",
    name,
    bankName,
    bankCode,
    lastFour,
    cardNetwork: String(input.cardNetwork || existing?.cardNetwork || "银联"),
    country: String(input.country || "中国"),
    currency,
    cardTier: String(input.cardTier || "普卡"),
    openingBalance,
    creditLimit: sharedSource || (bankLimit && creditLimit === bankLimit && !existing?.creditLimit) ? undefined : creditLimit,
    sharedLimitGroup: sharedLimitGroup || undefined,
    parentCardID: sharedSource?.id || undefined,
    isPrimary: !sharedSource,
    statementDay,
    dueDay,
    openedAt: input.openedAt || undefined,
    expiresAt: input.expiresAt || undefined,
    annualFee,
    annualFeePolicy,
    firstYearFree,
    waiver,
    waiverThreshold,
    pointsPerYuan,
    // 有共享额度来源的卡片一律视为附属卡，年费按附属卡口径统计。
    isSupplementary: Boolean(sharedSource),
    supplementaryFee,
    sharesWaiverProgress: input.sharesWaiverProgress === undefined
      ? Boolean(sharedSource) || Boolean(existing?.sharesWaiverProgress)
      : Boolean(input.sharesWaiverProgress),
    openingReward: String(input.openingReward || "").trim(),
    coreBenefits: Array.isArray(input.coreBenefits) ? input.coreBenefits.filter(Boolean) : String(input.coreBenefits || "").split(/[、，,]/).map((item) => item.trim()).filter(Boolean),
    secondaryBenefits: String(input.secondaryBenefits || "").trim(),
    foreignTransactionFee: Math.max(0, optionalNumber(input.foreignTransactionFee, existing?.foreignTransactionFee || 0)),
    cashAdvanceFee: Math.max(0, optionalNumber(input.cashAdvanceFee, existing?.cashAdvanceFee || 0)),
    lastLimitIncreaseAt: (input.lastLimitIncreaseAt ?? existing?.lastLimitIncreaseAt) || undefined,
    accent: String(input.accent || existing?.accent || "blue"),
  };
  const changed = existing && sameBank && !sharedSource && !isSupplementaryCard(existing) && creditLimit !== prior;
  if (changed) {
    if (existing.currency && existing.currency !== card.currency) throw new ValidationError('请分别修改币种和额度');
    const increasedOn = creditLimit > prior && input.lastLimitIncreaseAt !== String(existing.lastLimitIncreaseAt || '').slice(0,10)
      ? input.lastLimitIncreaseAt : undefined;
    card = withLimitChange({...card,creditLimit:prior,lastLimitIncreaseAt:existing.lastLimitIncreaseAt},
      {id:input.changeID,creditLimit,day:increasedOn},'edit');
    writeLine(next,previousLine,card,false);
  } else if (existing) next.accounts[next.accounts.findIndex(item => item.id === existing.id)] = card;
  else next.accounts.push(card);
  if (existing && (!sameBank || sharedSource) && existing.creditLimit && previousLine.cards.length > 1 && !existing.parentCardID) {
    const remaining = previousLine.cards.find(item => item.id !== card.id && !item.parentCardID);
    if (remaining) next.accounts[next.accounts.findIndex(row=>row.id===remaining.id)] = {...remaining,
      creditLimit:roundMoney(previousLine.limit * rateFor(next,existing.currency) / rateFor(next,remaining.currency))};
  }
  if (input.pairedCardID !== undefined || (existing?.pairedCardID && (!sameBank || sharedSource)))
    pairCreditCards(next,card,input.pairedCardID || '');
  return next;
}

/**
 * Copy-on-write working copy for mutations. States already on the current
 * schema only get shallow collection copies instead of a deep clone; every
 * mutation site must replace nested items wholesale instead of mutating a
 * shared item in place. Legacy states still go through the full migration.
 */
// 已验证「日志字段齐全」的状态注册表：加载/导入边界（upgradeState）验证一次，
// 之后每次写操作跳过全量扫描——否则批量导入是 O(n²)。
const logCleanStates = new WeakSet();

// 降序日志表的二分插入：替代 unshift+全排序。乱序批量导入时旧比较器
// 每次比较要 new Date() 两次，O(n log n) 次对象分配是主要写放大来源。
function insertLogSorted(logs, item) {
  const ts = Date.parse(item.occurredAt);
  let lo = 0;
  let hi = logs.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    // B-14: 同日新记录插到最前（最新优先），不是最旧之后。
    if (Date.parse(logs[mid].occurredAt) > ts) lo = mid + 1;
    else hi = mid;
  }
  logs.splice(lo, 0, item);
}

function workingCopy(state) {
  if (Number(state.schemaVersion || 0) < 3) {
    const upgraded = upgradeState(state);
    logCleanStates.add(upgraded);
    return upgraded;
  }
  const next = {
    ...state,
    logs: [...state.logs],
    accounts: [...state.accounts],
    commitments: [...state.commitments],
    benefits: [...state.benefits],
    possessions: [...state.possessions],
    hobbies: [...(state.hobbies || [])],
    memberships: [...(state.memberships || [])],
    socialSecurity: [...(state.socialSecurity || [])],
    socialSecurityPlans: [...(state.socialSecurityPlans || [])],
    monthlyBudgets: [...(state.monthlyBudgets || [])],
    payrollStatements: [...(state.payrollStatements || [])],
    annualBudgets: [...(state.annualBudgets || [])],
    games: [...(state.games || [])], gameCosts: [...(state.gameCosts || [])],
    ...Object.fromEntries(LIFE_COLLECTIONS.map(key=>[key,[...(state[key] || [])]])),
  };
  // 状态来源只有三种：upgradeState（已清洗）、上次 mutation（新日志由 applyLog
  // 全字段构造，天然清洁）、外部 JSON（首次写时扫描一次并注册）。
  if (!logCleanStates.has(state)) repairLegacyLogs(next);
  logCleanStates.add(next);
  return next;
}

function requiredText(value, label) {
  const text = String(value || "").trim();
  if (!text) throw new ValidationError(`请填写${label}`);
  return text;
}

function optionalISODate(value, label) {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new ValidationError(`${label}格式无效`);
  return date.toISOString();
}

function possessionPriority(value) {
  return ["high", "medium", "low"].includes(value) ? value : "medium";
}

function financeDayNumber(value) {
  const time=Date.parse(financeDay(value)+'T00:00:00Z');
  return Number.isFinite(time)?time:null;
}

export function possessionSavingsSnapshot(state, item, referenceDate = new Date()) {
  const fundingAccount = item?.fundingAccountID ? account(state, item.fundingAccountID) : null;
  const validFundingAccount = fundingAccount?.kind === "cash" ? fundingAccount : null;
  const saved = validFundingAccount ? Math.max(0, currentBalance(state, validFundingAccount.id)) : 0;
  const target = Math.max(0, Number(item?.purchasePrice || 0));
  const remaining = Math.max(0, target - saved);
  const progress = target > 0 ? saved / target : 0;
  let stage = "待关联账户";
  if (validFundingAccount) {
    if (progress >= 1) stage = "可以买了";
    else if (progress >= 0.75) stage = "接近目标";
    else if (progress >= 0.5) stage = "已经过半";
    else if (progress >= 0.25) stage = "持续积累";
    else stage = "刚刚起步";
  }
  const targetDate = item?.targetDate || (item?.purchaseStatus === "planned" ? item?.purchaseDate : undefined);
  const referenceDay = financeDayNumber(referenceDate);
  const targetDay = targetDate ? financeDayNumber(targetDate) : null;
  const rawDays = referenceDay !== null && targetDay !== null ? Math.round((targetDay - referenceDay) / DAY) : null;
  const daysRemaining = rawDays === null ? null : Math.max(0, rawDays);
  const overdue = rawDays !== null && rawDays < 0 && remaining > 0;
  const requiredDailySaving = remaining === 0 ? 0 : rawDays !== null && rawDays > 0 ? remaining / rawDays : null;
  return {
    saved,
    target,
    remaining,
    progress,
    progressPercent: Math.round(progress * 100),
    stage,
    affordable: Boolean(validFundingAccount) && target > 0 && saved >= target,
    daysRemaining,
    overdue,
    requiredDailySaving,
    targetDate,
    fundingAccount: validFundingAccount,
  };
}

export function paymentAccountRemoval(state,account){
  if(Math.abs(currentBalance(state,account.id))>0.000001)return 'archive';
  const references=(value)=>value===account.id||Boolean(value&&typeof value==='object'&&Object.values(value).some(references));
  const {accounts,...records}=state;
  return Object.values(records).some(references)||accounts.some(row=>row!==account&&references(row))?'archive':'delete';
}

function normalizeHobbySkills(skills) {
  return skills.filter((row) => row && String(row.name || "").trim()).slice(0, 12)
    .map((row) => ({ name: String(row.name).trim().slice(0, 12), level: Math.min(5, Math.max(0, Number(row.level) || 0)) }));
}

export function applyRecord(state, input) {
  const recordType = String(input.recordType || "");
  // Apply small changes to the current ledger, including when replaying offline operations.
  if (recordType === "tagChange") return renameTag(state, input.from, input.to).state;
  if(['tripTicket','tripTicketDelete','tripLogLink'].includes(recordType)&&priorTripEdit(state,input,invalidRenewal))return state;
  if(recordType==='paymentSource')return detachPayment(state,input,invalidRenewal);
  if(recordType==='tripReceipt')return applyTripReceipt(state,input,invalidRenewal);
  if(recordType==='scheduleLink')return applyScheduleLink(state,input,invalidRenewal);
  if(recordType==='receiptBatch')return applyReceiptBatch(state,input,invalidRenewal);
  if(recordType==='policyDecision')return decidePolicyTerm(state,input,invalidRenewal);
  if(recordType==='renewalMatch')return reviewRenewal(state,input,invalidRenewal);
  if(recordType==='recurringMatch')return reviewReceipt(state,input,message=>{throw new ValidationError(message);});
  if (recordType === "commitmentAutomation") {
    const item = state.commitments.find(c=>c.id===input.commitmentID);
    if(!item || typeof input.enabled!=="boolean")throw new ValidationError("请选择有效的周期计划");
    if(input.enabled&&(item.billingDelegate||scheduleIndex(state).byPlan.get(item.id)?.some(p=>p.status==='pending')))
      throw new ValidationError('请先核对可能重复的月度安排');
    if(input.enabled && (item.isActive===false || (item.totalTerms>0 && item.paidTerms>=item.totalTerms) ||
        !state.accounts.some(a=>a.id===item.cashAccountID && !a.archived && a.kind==='cash')))
      throw new ValidationError("请先检查计划状态和收付账户");
    return {...state,commitments:state.commitments.map(c=>c===item?{...c,autoTrigger:input.enabled}:c)};
  }
  if (recordType === "commitmentDeferral") {
    return deferCommitment(state, input.commitmentID, {day:input.day, resume:input.resume === true});
  }
  const next = workingCopy(state);
  if (recordType === 'paymentCardFace') {
    const card=next.accounts.find(item=>item.id===input.accountID);
    if (!card || !isBankCard(card)) throw new ValidationError('请选择银行卡');
    if (!validFace(input.face,card)) throw new ValidationError('无效的卡面图片');
    next.accounts[next.accounts.indexOf(card)]={...card,cardFace:input.face || undefined};
    return next;
  }
  if (recordType === 'creditLimitChange') return changeCreditLimit(next, input);
  const id = input.id || uuid();
  const replaceOrPush = (collection, value) => {
    const index = collection.findIndex((item) => item.id === value.id);
    if (index >= 0) collection[index] = { ...collection[index], ...value };
    else collection.push(value);
  };
  const groupKey=String(input.purchaseGroupKey||'').trim().slice(0,180);
  if(groupKey && ['membership','digitalAsset'].includes(recordType)){
    const profiles=(recordType==='membership'?next.memberships:next.digitalAssets)||[];
    if(profiles.some(profile=>profile.id!==id && profile.purchaseGroupKey===groupKey))throw new ValidationError('这组流水已有档案，请重新打开已有档案');
  }
  // Preserve a confirmed one-to-one archive association when either side is edited.
  // Copy the row because workingCopy intentionally shares untouched objects with state.
  if (input.id && ['membership','digitalAsset'].includes(recordType)) {
    const pairs = pairedDigitalSubscriptions(next.memberships, next.digitalAssets);
    for (const [member,asset] of pairs) {
      if ((recordType === 'membership' ? member.id : asset.id) !== id) continue;
      if (!asset.membershipID) replaceOrPush(next.digitalAssets, {...asset,membershipID:member.id});
      break;
    }
  }
  if (recordType === 'character') {
    if(input.equipmentChange){
      const {slot,item,expected}=input.equipmentChange;
      if(!['hat','watch','top','pants','shoes','bag'].includes(slot))throw new ValidationError('请选择有效装备位');
      const current=next.character||{equipment:{},skills:[]};
      const equipment={...current.equipment};
      const previous=equipment[slot]||null;
      let desired=null;
      if(item!==null){
        const id=typeof item?.possessionID==='string'?item.possessionID:'';
        const asset=id?next.possessions.find(row=>row.id===id):null;
        if(id&&(!asset||!possessionValuation(asset).owned))throw new ValidationError('请选择背包中已拥有的实物');
        const name=String(item?.name||asset?.name||'').trim().slice(0,40);
        if(!name)throw new ValidationError('请填写装备名称');
        const note=String(item?.note??(id&&previous?.possessionID===id?previous.note:'')??'').trim().slice(0,60);
        desired={name,note,...(id?{possessionID:id}:{})};
      }
      const same=(a,b)=>Boolean(a)===Boolean(b)&&a?.name===b?.name&&(a?.note||'')===(b?.note||'')&&a?.possessionID===b?.possessionID;
      if(expected!==undefined&&!same(previous,expected)){
        if(same(previous,desired))return next;
        throw new ValidationError('装备位已在其他设备更新，请同步后重试');
      }
      if(desired){
        if(desired.possessionID)for(const key of Object.keys(equipment)){
          if(key!==slot&&equipment[key]?.possessionID===desired.possessionID)delete equipment[key];
        }
        equipment[slot]=desired;
      }else delete equipment[slot];
      next.character={...current,equipment};
      return next;
    }
    // 角色档案是单对象，不带列表语义：整块替换，但字段要收敛，避免脏数据撑爆存档。
    const payload = input.character || {};
    const equipment = {};
    for (const [slot, value] of Object.entries(payload.equipment || {})) {
      const name = String(value?.name || '').trim().slice(0, 40);
      if (!name) continue;
      equipment[slot] = {
        name,
        note: String(value?.note || '').trim().slice(0, 60),
        // 关联实物登记：只存 id，名称仍冗余保存，物品被删也不会让装备位变空。
        ...(value?.possessionID ? { possessionID: String(value.possessionID).slice(0, 64) } : {}),
      };
    }
    const skills = (Array.isArray(payload.skills) ? payload.skills : [])
      .filter((row) => row && String(row.name || '').trim())
      .slice(0, 30)
      .map((row) => {
        const children = (Array.isArray(row.children) ? row.children : [])
          .filter((c) => c && String(c.name || '').trim())
          .slice(0, 12)
          .map((c) => ({ name: String(c.name).trim().slice(0, 12), level: Math.min(5, Math.max(0, Number(c.level) || 0)) }));
        return {
          name: String(row.name).trim().slice(0, 20),
          level: Math.min(5, Math.max(1, Number(row.level) || 1)),
          ...(children.length ? { children } : {}),
        };
      });
    next.character = { equipment, skills };
    return next;
  }
  if(recordType==='syncPurchaseProfile'){
    const source=next.logs.find(item=>item.id===input.logID&&item.kind==='expense');
    if(!source)throw new ValidationError('请选择一笔已有消费');
    return linkExpensePurchase(next,source.id);
  }else if(recordType==='purchaseLink'){
    const position=next.logs.findIndex(log=>log.id===input.logID);
    const log=next.logs[position];
    if(!log || !['expense','commitmentTrigger','fixedAssetPurchase'].includes(log.kind) || !(spendingAmount(next,log)>0))throw new ValidationError('请选择已有的消费流水');
    if(log.renewalReceipt)throw new ValidationError('请先核对订阅扣费并解除关联，再调整归类');
    const choice=String(input.choice);
    if(!['auto','ignore','membership','digital','movie','game'].includes(choice))throw new ValidationError('请选择有效的展示位置');
    const updated={...log};
    if(choice==='auto')delete updated.purchaseLink;
    else if(choice==='ignore')updated.purchaseLink={kind:'ignore'};
    else updated.purchaseLink={kind:choice,name:requiredText(input.name,'服务或商品名称').slice(0,80),billing:choice==='membership'?'subscription':''};
    next.logs[position]=updated;
  } else if (recordType === 'mealCard') {
    const existing=next.accounts.find(a=>a.id===id);
    if(existing&&!isMealCard(existing))throw new ValidationError('请选择饭卡');
    const name=requiredText(input.name,'饭卡名称').slice(0,64);
    if(next.accounts.some(a=>a.id!==id&&isMealCard(a)&&a.name===name))throw new ValidationError('已有同名饭卡');
    const openingBalance=Number(input.openingBalance??existing?.openingBalance??0);
    if(!Number.isFinite(openingBalance)||openingBalance<0||roundMoney(openingBalance)!==openingBalance||openingBalance>1e9)
      throw new ValidationError('请核对期初可用余额');
    if(existing&&openingBalance!==existing.openingBalance&&next.logs.some(l=>l.entries.some(e=>e.accountID===id)))
      throw new ValidationError('已有流水，请通过充值或退余额调整');
    replaceOrPush(next.accounts,{id,name,kind:'restrictedAsset',paymentType:'meal',paymentRegion:'mainland',currency:'人民币',openingBalance,accent:'green'});
  } else if(recordType==='mealAllocation'){
    const original=next.logs.find(row=>row.id===input.logID);
    if(!original?.mealPending||!original.mealCardID||!['included','separate'].includes(input.mode))throw new ValidationError('这笔押金已核对或记录不存在');
    const {mealPending,...updated}=original;
    if(input.mode==='included')updated.mealDepositDelta=mealPending;
    // Replace the row instead of merging it, so the pending hold is released.
    next.logs[next.logs.indexOf(original)]=updated;
    verifyMealHistory(next,updated);
    if(input.mode==='separate')return applyLog(next,{id,kind:'transfer',fromAccountID:input.fromAccountID,toAccountID:original.mealCardID,
      occurredAt:input.occurredAt||original.occurredAt,amount:mealPending,mealDeposit:mealPending});
  } else if (recordType === "paymentAccountStatus") {
    const target=next.accounts.find(row=>row.id===id);
    if(!target||!['debit','virtual','meal'].includes(paymentType(target)))throw new ValidationError("找不到这个支付账户");
    const action=input.action;
    if(action==='delete'){
      if(paymentAccountRemoval(next,target)!=='delete')throw new ValidationError("该账户仍有余额或关联记录，可以归档");
      next.accounts=next.accounts.filter(row=>row!==target);
    }else if(action==='archive'||action==='restore'){
      replaceOrPush(next.accounts,{...target,archived:action==='archive'});
    }else throw new ValidationError("请选择有效的账户操作");
  } else if (recordType === "account") {
    const existing = next.accounts.find((item) => item.id === id);
    if(isMealCard(existing))throw new ValidationError('请在支付方式的饭卡页编辑');
    const kind = String(input.kind || "cash");
    if (!["cash", "restrictedAsset", "liability"].includes(kind)) throw new ValidationError("账户类型无效");
    const openingBalance = optionalNumber(input.openingBalance);
    if (openingBalance < 0) throw new ValidationError("期初余额不能小于 0");
    if (existing && existing.kind !== kind) throw new ValidationError("已有账户不能直接修改类型，请新建账户后转移余额");
    const hasLedgerEntries = existing && next.logs.some((logItem) => logItem.entries.some((item) => item.accountID === existing.id));
    if (hasLedgerEntries && Number(existing.openingBalance || 0) !== openingBalance) throw new ValidationError("已有流水的账户不能修改期初余额，请通过日志更正");
    const paymentType = kind === "cash"
      ? (["debit", "virtual", "cash"].includes(input.paymentType) ? input.paymentType : existing?.paymentType)
      : existing?.paymentType;
    const lastFour = String(input.lastFour ?? bankCardSuffix(existing)).normalize("NFKC").trim();
    if (lastFour && !/^\d{4}$/.test(lastFour)) throw new ValidationError("卡号后四位必须是 4 位数字");
    const paymentRegion = input.paymentRegion ?? existing?.paymentRegion;
    if (paymentRegion && !["mainland","overseas"].includes(paymentRegion)) throw new ValidationError("请选择有效的账户地区");
    replaceOrPush(next.accounts, { ...existing, paymentRegion:paymentRegion || undefined, id, name: requiredText(input.name, "账户名称"), kind, openingBalance,
      institution: String(input.institution ?? existing?.institution ?? "").trim(), currency: String(input.currency || existing?.currency || "人民币"),
      paymentType, lastFour, accent: String(input.accent || existing?.accent || "blue") });
  } else if (recordType === "benefit") {
    const openingQuantity = Number(input.openingQuantity ?? 0);
    const unitValue = Number(input.unitValue ?? 0);
    if(!Number.isSafeInteger(openingQuantity))throw new ValidationError("权益次数必须为整数");
    if(!Number.isFinite(unitValue))throw new ValidationError("请填写有效的单次参考价值");
    if (openingQuantity < 0 || unitValue < 0) throw new ValidationError("权益数量和价值不能小于 0");
    const expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;
    if (expiresAt && Number.isNaN(expiresAt.getTime())) throw new ValidationError("权益有效期格式无效");
    const existingBenefit=next.benefits.find(b=>b.id===id);
    const travelRule=input.travelRule===undefined?existingBenefit?.travelRule:normalizeBenefitRule(input.travelRule,ValidationError);
    replaceOrPush(next.benefits, { id, ...(travelRule?{travelRule}:{}), name: requiredText(input.name, "权益名称"), category: requiredText(input.category || "生活", "权益分类"), openingQuantity, unitValue, expiresAt: expiresAt?.toISOString(), linkedAccountID: input.linkedAccountID || undefined, resetCycle: String(input.resetCycle || "不重置"), accent: String(input.accent || "blue") });
  } else if (recordType === "possessionCheck") {
    const item = next.possessions.find(row => row.id === input.possessionID);
    if (!item || item.purchaseStatus === "planned") throw new ValidationError("只能盘点已拥有的实物");
    const checkedOn = financeDay();
    replaceOrPush(next.possessions, { ...item, checkedOn });
  } else if (recordType === "possession") {
    const existing = next.possessions.find((item) => item.id === id);
    if (input.displayIcon !== undefined && input.displayIcon !== "" && !inventoryIconLabel(input.displayIcon)) {
      throw new ValidationError("请选择有效的实物图标");
    }
    const displayIcon = input.displayIcon === undefined ? existing?.displayIcon : input.displayIcon || undefined;
    const purchaseStatus = input.purchaseStatus === "planned" ? "planned" : "purchased";
    const purchasePrice = input.purchasePrice === "" || input.purchasePrice === undefined || input.purchasePrice === null ? 0 : Number(input.purchasePrice);
    if (!Number.isFinite(purchasePrice) || purchasePrice < 0 || purchasePrice > 1e12) throw new ValidationError("物品金额须在 0 到 1 万亿元之间");
    const plannedPrice=purchasePrice>0?purchasePrice:null;
    const targetDate = optionalISODate(input.targetDate, "目标购买日");
    const fundingTarget = input.fundingAccountID ? account(next, input.fundingAccountID) : null;
    if (input.fundingAccountID && (!fundingTarget || fundingTarget.kind !== "cash")) throw new ValidationError("攒钱账户必须是现金或储蓄账户");
    // Date-only acquisition input is a Beijing calendar day. Today uses the
    // actual write time so an early-morning purchase never lands in the future.
    const rawPurchaseDate = String(input.purchaseDate || "");
    const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(rawPurchaseDate);
    const purchaseDate = dateOnly ? (rawPurchaseDate === hobbyDay(new Date()) ? new Date() : new Date(`${rawPurchaseDate}T12:00:00+08:00`)) : input.purchaseDate ? new Date(input.purchaseDate) : new Date();
    if (Number.isNaN(purchaseDate.getTime()) || (dateOnly && hobbyDay(purchaseDate) !== rawPurchaseDate)) throw new ValidationError("购买日期格式无效");
    if (purchaseStatus === "purchased" && (!existing || existing.purchaseStatus === "planned") && purchaseDate.getTime() > Date.now()) throw new ValidationError("购入日期不能在未来，请使用计划购买");
    const warrantyValue = input.warrantyUntil === undefined ? existing?.warrantyUntil : input.warrantyUntil;
    const warrantyUntil = warrantyValue ? financeDay(optionalISODate(warrantyValue, "保修到期日")) : undefined;
    if (warrantyValue && warrantyUntil !== warrantyValue) throw new ValidationError("请填写有效的保修到期日");
    const inventory = {
      displayIcon,
      storageLocation: String(input.storageLocation ?? existing?.storageLocation ?? "").trim().slice(0, 80),
      serialNumber: String(input.serialNumber ?? existing?.serialNumber ?? "").trim().slice(0, 80),
      warrantyUntil,
    };
    const savingsFields = {
      ...inventory,
      fundingAccountID: fundingTarget?.id,
      targetDate,
      priority: possessionPriority(input.priority),
      hobbyID: Object.hasOwn(input, "hobbyID") ? (input.hobbyID || undefined) : existing?.hobbyID,
    };
    if(!savingsFields.hobbyID&&purchaseStatus==='purchased'&&(!existing||existing.purchaseStatus==='planned')){
      savingsFields.hobbyID=hobbyAttribution(next.hobbies,input.name)?.hobbyID;
    }
    if (savingsFields.hobbyID && !next.hobbies.some((item) => item.id === savingsFields.hobbyID)) throw new ValidationError("请选择有效的兴趣项目");
    if (existing && existing.purchaseStatus !== "planned") {
      if (purchaseStatus !== "purchased") throw new ValidationError("已购买物品不能退回待购状态，请使用冲正流程处理");
      if (Number(existing.purchasePrice || 0) !== purchasePrice || (existing.purchaseDate && hobbyDay(existing.purchaseDate) !== hobbyDay(purchaseDate))) throw new ValidationError("已入账物品不能修改金额或购买日期，请使用冲正流程处理");
      const fillDate = !existing.purchaseDate && !existing.sourceLogID && !existing.purchaseVoided && input.purchaseDate;
      if (fillDate && (purchaseDate.getTime() > Date.now() || existing.valuations?.some(row => row.date < hobbyDay(purchaseDate)))) {
        throw new ValidationError("补录的购入日期不能晚于今天或已有估值日期");
      }
      replaceOrPush(next.possessions, { ...existing, ...(fillDate ? { purchaseDate: purchaseDate.toISOString() } : {}), id, name: requiredText(input.name, "物品名称"), category: requiredText(input.category || "一般物品", "物品分类"), platform: String(input.platform || "").trim(), memo: String(input.memo || "").trim(), hobbyID: savingsFields.hobbyID, ...inventory });
      const source = next.logs.find((row) => row.id === existing.sourceLogID && spendingAmount(next, row) > 0);
      if (source) next.logs = next.logs.map((row) => row.id === source.id ? { ...row, hobbyID: savingsFields.hobbyID } : row);
    } else if (purchaseStatus === "purchased" && input.acquisitionMode === "opening") {
      const acquired = input.purchaseDate ? purchaseDate.toISOString() : undefined;
      if (acquired && hobbyDay(acquired) > hobbyDay(new Date())) throw new ValidationError("已有资产的购入日期不能在未来");
      replaceOrPush(next.possessions, { id, name: requiredText(input.name, "资产名称"), category: requiredText(input.category || "一般物品", "资产分类"), purchaseStatus, purchaseDate: acquired, purchasePrice, acquisitionMode: "opening", platform: String(input.platform || "").trim(), memo: String(input.memo || "").trim(), ...savingsFields });
    } else if (purchaseStatus === "purchased") {
      const cashTarget = account(next, input.cashAccountID);
      if (!cashTarget || cashTarget.kind !== "cash") throw new ValidationError("标记为已购买时请选择付款账户");
      if (!["人民币", "CNY"].includes(cashTarget.currency || "人民币")) throw new ValidationError("当前物品购置仅支持人民币付款账户");
      if (purchasePrice <= 0) throw new ValidationError("已购买物品金额必须大于 0");
      const purchaseLogID = input.purchaseLogID || uuid();
      if (!next.logs.some((item) => item.id === purchaseLogID)) {
        const purchaseLog = log("fixedAssetPurchase", requiredText(input.name, "物品名称"), purchaseDate, [entry(cashTarget.id, -purchasePrice, "现金支出")], "从物品档案完成购买并自动入账", ["fixed-asset"]);
        purchaseLog.id = purchaseLogID;
        purchaseLog.category = requiredText(input.category || "一般物品", "物品分类");
        purchaseLog.counterparty = String(input.platform || "").trim();
        purchaseLog.monthKey = hobbyDay(purchaseDate).slice(0, 7);
        purchaseLog.hobbyID = savingsFields.hobbyID;
        insertLogSorted(next.logs, purchaseLog);
      }
      replaceOrPush(next.possessions, { id, name: requiredText(input.name, "物品名称"), category: requiredText(input.category || "一般物品", "物品分类"), purchaseStatus, purchaseDate: purchaseDate.toISOString(), purchasePrice, platform: String(input.platform || "").trim(), memo: String(input.memo || "").trim(), ...savingsFields, sourceLogID: purchaseLogID });
    } else {
      replaceOrPush(next.possessions, { id, name: requiredText(input.name, "物品名称"), category: requiredText(input.category || "一般物品", "物品分类"), purchaseStatus, purchaseDate: (targetDate || purchaseDate.toISOString()), purchasePrice:plannedPrice, platform: String(input.platform || "").trim(), memo: String(input.memo || "").trim(), ...savingsFields });
    }
  } else if (recordType === "assetValuation") {
    const item = next.possessions.find((row) => row.id === input.possessionID);
    if (!item || item.purchaseStatus === "planned") throw new ValidationError("请选择已拥有的实物资产");
    const date = String(input.date || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < "1900-01-01" || !Number.isFinite(new Date(date).getTime()) || new Date(date).toISOString().slice(0, 10) !== date) throw new ValidationError("请填写有效的估值日期");
    if (date > hobbyDay(new Date())) throw new ValidationError("估值日期不能在未来");
    const acquired = hobbyDay(item.purchaseDate);
    if (acquired && date < acquired) throw new ValidationError("估值日期不能早于购入日期");
    const value = Number(input.value);
    if (input.value === null || input.value === undefined || String(input.value).trim() === "" || !Number.isFinite(value) || value < 0 || value > 1e12) throw new ValidationError("估值金额须在 0 到 1 万亿元之间");
    const valuations = [...(Array.isArray(item.valuations) ? item.valuations : []).filter((row) => row.date !== date), { date, value: roundMoney(value), note: String(input.note || "").trim().slice(0, 500) }].sort((a, b) => String(a.date).localeCompare(String(b.date)));
    replaceOrPush(next.possessions, { ...item, valuations });
  } else if (recordType === "commitment") {
    const kind = ["debtService", "income"].includes(input.kind) ? input.kind : "fixedCost";
    const existingCommitment=next.commitments.find(row=>row.id===id);
    if(existingCommitment?.billingDelegate)throw new ValidationError('此计划已交由缴费档案管理，请在对应档案中调整');
    if(existingCommitment&&existingCommitment.kind!==kind&&next.logs.some(row=>row.commitmentID===id))throw new ValidationError('已有入账的周期档案不能更改收支类型，请新建档案');
    const amount = assertAmount(input.amount);
    const dueDay = numberInRange(input.dueDay || 1, 1, 31, "扣款日");
    const frequency=input.frequency||'monthly';if(!['monthly','weekly'].includes(frequency))throw new ValidationError('请选择每月或每周');
    const weekday=numberInRange(input.weekday||1,1,7,'星期');
    const startDate=optionalISODate(input.startDate,'开始日期'),endDate=optionalISODate(input.endDate,'结束日期');
    if(startDate&&endDate&&endDate<startDate)throw new ValidationError('结束日期不能早于开始日期');
    const principalPart = kind==="debtService"?Math.max(0, optionalNumber(input.principalPart)):0;
    if (principalPart > amount) throw new ValidationError("本金部分不能超过每次金额");
    const cashTarget = account(next, input.cashAccountID);
    if (!cashTarget || cashTarget.kind !== "cash") throw new ValidationError("请选择有效的现金收付账户");
    const liabilityTarget = input.liabilityAccountID ? account(next, input.liabilityAccountID) : null;
    if (kind === "debtService" && (!liabilityTarget || liabilityTarget.kind !== "liability")) throw new ValidationError("负债还款需关联长期负债账户");
    if (kind === "income" && !input.category) input.category = "周期收入";
    const totalTerms = Math.max(0, Math.floor(optionalNumber(input.totalTerms)));
    const paidTerms = Math.max(0, Math.floor(optionalNumber(input.paidTerms)));
    if (totalTerms > 0 && paidTerms > totalTerms) throw new ValidationError("已还期数不能超过总期数");
    const hobbyID = input.hobbyID ? String(input.hobbyID) : undefined;
    if (hobbyID && !next.hobbies.some((item) => item.id === hobbyID)) throw new ValidationError("请选择有效的兴趣项目");
    replaceOrPush(next.commitments, { id, name: requiredText(input.name, "周期项目名称"), kind, category: String(input.category || (kind === "debtService" ? "分期负债" : "固定支出")), dueDay, frequency, weekday, endDate, amount, monthlyPayment: amount, principalPart, totalPrincipal: Math.max(0, optionalNumber(input.totalPrincipal)), totalTerms, paidTerms, startDate: startDate || undefined, repaymentMode: String(input.repaymentMode || "按月支付"), platform: String(input.platform || "").trim(), cashAccountID: cashTarget.id, liabilityAccountID: liabilityTarget?.id, hobbyID, isActive: input.isActive !== false && input.isActive !== "false", autoTrigger: input.autoTrigger === true });
  } else if (recordType === "hobbyPassUse") {
    try { return usePass(next, {...input, id}).state; }
    catch (error) { throw new ValidationError(error.message); }
  } else if (recordType === "hobbyCard" || recordType === "hobbyActivity") {
    const hobby = updateHobbyProfile(next, input, id, (message) => { throw new ValidationError(message); });
    replaceOrPush(next.hobbies, hobby);
  } else if (recordType === "hobbyStatus") {
    const hobby = next.hobbies.find((item) => item.id === id);
    if (!hobby) throw new ValidationError("未找到兴趣项目");
    if (!["active", "paused", "completed"].includes(input.status)) throw new ValidationError("请选择兴趣状态");
    replaceOrPush(next.hobbies, { ...hobby, status: input.status });
  } else if (recordType === "hobbySkills") {
    const hobby = next.hobbies.find((item) => item.id === id);
    if (!hobby) throw new ValidationError("未找到兴趣项目");
    let skills;
    if (input.skillChange) {
      if (!hobby.skills?.some((row) => row.name === input.skillChange.name)) throw new ValidationError("技能已变化，请刷新后重试");
      skills = hobby.skills.map((row) => row.name === input.skillChange.name ? { ...row, level: input.skillChange.level } : row);
    } else {
      skills = Array.isArray(input.skills) ? input.skills : [];
    }
    replaceOrPush(next.hobbies, { ...hobby, skills: normalizeHobbySkills(skills) });
  } else if (recordType === 'hobbyEquipmentCost') {
    const row=next.possessions.find(p=>p.id===input.possessionID&&p.hobbyID===input.hobbyID);
    const source=row&&next.logs.find(l=>l.id===row.sourceLogID);
    if(!row||!row.hobbyID||row.purchaseStatus==='planned'||row.purchaseVoided||Number(row.purchasePrice)>0||source&&spendingAmount(next,source)>0)throw new ValidationError('仅可补录缺少购入金额的兴趣装备');
    if(input.sourceLogID){
      const match=equipmentCandidates(next,row,financeDay()).find(candidate=>candidate.id===input.sourceLogID);
      if(!match)throw new ValidationError('该笔流水已变更或被其他装备关联，请重新选择');
      const purchase=next.logs.find(l=>l.id===match.id);
      next.logs=next.logs.map(l=>l===purchase?{...l,hobbyID:row.hobbyID,hobbyCostType:'equipment'}:l);
      replaceOrPush(next.possessions,{...row,sourceLogID:purchase.id,purchaseDate:purchase.occurredAt,purchasePrice:match.amount,hobbyArchiveCost:undefined});
      return next;
    }
    const price=Number(input.amount);
    if(input.amount==null||!String(input.amount).trim()||!Number.isFinite(price)||price<0||price>1e9||price!==roundMoney(price))throw new ValidationError('请输入有效的实付金额，最多两位小数');
    replaceOrPush(next.possessions,{...row,hobbyArchiveCost:price});
  } else if (recordType === "hobby") {
    const name = requiredText(input.name, "兴趣名称");
    const category = String(input.category || "其他").trim() || "其他";
    const goal = String(input.goal || "").trim();
    const status = ["active", "paused", "completed"].includes(input.status) ? input.status : "active";
    const startedAt = optionalISODate(input.startedAt, "开始日期");
    const targetDate = optionalISODate(input.targetDate, "目标日期");
    const targetSessions = Math.max(0, Math.floor(optionalNumber(input.targetSessions)));
    const existing = next.hobbies.find((item) => item.id === id);
    const completedSessions = Math.max(existing?.activities?.length || 0, Math.floor(optionalNumber(input.completedSessions ?? existing?.completedSessions)));
    if (completedSessions > 1000000 || targetSessions > 1000000) throw new ValidationError("练习次数不能超过 100 万次");
    const profileType = input.profileType ?? existing?.profileType ?? '';
    if (profileType && !Object.hasOwn(HOBBY_PROFILES, profileType)) throw new ValidationError("请选择有效的活动模板");
    const lastPracticedAt = input.lastPracticedAt ? optionalISODate(input.lastPracticedAt, "最近练习日期") : existing?.lastPracticedAt;
    const rawBudget = input.monthlyBudget === undefined ? existing?.monthlyBudget : input.monthlyBudget;
    const monthlyBudget = rawBudget === undefined || rawBudget === null || String(rawBudget).trim() === "" ? null : Number(rawBudget);
    if (monthlyBudget !== null && (!Number.isFinite(monthlyBudget) || monthlyBudget < 0 || monthlyBudget > 1e9)) throw new ValidationError("兴趣月预算必须为 0 至 10 亿之间的金额");
    // 次卡：一次买断多次使用。total/used 用整数，price 是整卡价格（单次成本由前端算）。
    const passes = (Array.isArray(input.passes) ? input.passes : (existing?.passes || []))
      .filter((row) => row && String(row.name || '').trim())
      .map((row) => {
        const total = Math.max(0, Math.floor(optionalNumber(row.total)));
        const used = Math.min(total, Math.max(0, Math.floor(optionalNumber(row.used))));
        if (total > 100000 || used > 100000) throw new ValidationError('次卡次数不能超过 10 万次');
        const price = Number(row.price);
        return {
          ...row,
          id: String(row.id || uuid()).slice(0, 40),
          name: String(row.name).trim().slice(0, 60),
          total,
          used,
          price: row.price == null || row.price === "" ? null : Number.isFinite(price) && price >= 0 ? roundMoney(price) : 0,
          purchasedAt: optionalISODate(row.purchasedAt, '购卡日期'),
          expiresAt: optionalISODate(row.expiresAt, '到期日期'),
          note: String(row.note || '').trim().slice(0, 500),
        };
      });
    const skills = normalizeHobbySkills(Array.isArray(input.skills) ? input.skills : existing?.skills || []);
    replaceOrPush(next.hobbies, { id, name, category, goal, status, startedAt, targetDate, targetSessions, completedSessions, lastPracticedAt, passes, skills, profileType, monthlyBudget: monthlyBudget === null ? null : roundMoney(monthlyBudget), notes: String(input.notes || "").trim() });
  } else if (recordType === "hobbyDeletion") {
    if (!next.hobbies.some((item) => item.id === id)) throw new ValidationError("未找到兴趣项目");
    next.hobbies = next.hobbies.filter((item) => item.id !== id);
    for (const key of ["logs", "possessions", "commitments"]) {
      next[key] = next[key].map((row) => { if (row.hobbyID !== id) return row; const { hobbyID, ...rest } = row; return rest; });
    }
  } else if (recordType === "annualBudget" || recordType === "annualBudgetDelete") {
    const year = Number(input.year);
    if (!Number.isInteger(year) || year < 1900 || year > 9999) throw new ValidationError("请选择有效年份");
    if (next.annualBudgets.some((row) => row.id !== id && Number(row.year) === year)) throw new ValidationError("该年份已有年度预算，请编辑原记录");
    const existing=next.annualBudgets.find(row=>row.id===id);
    if(existing&&Number(existing.year)!==year)throw new ValidationError("年度预算不能移到其他年份");
    if(recordType==="annualBudgetDelete"){
      if(!existing)throw new ValidationError("没有找到这份年度预算");
      next.annualBudgets=next.annualBudgets.filter(row=>row!==existing);
    }else{
      const amount=(value,label)=>{
        const number=Number(value??0);
        if(!Number.isFinite(number)||number<0||!Number.isSafeInteger(Math.round(number*100)))throw new ValidationError(label+"须为有效的非负金额");
        return roundMoney(number);
      };
      const savingsGoal=amount(input.savingsGoal===undefined?existing?.savingsGoal:input.savingsGoal,"储蓄目标");
      const expenseBudget=amount(input.expenseBudget===undefined?existing?.expenseBudget:input.expenseBudget,"支出上限");
      if (savingsGoal <= 0 && expenseBudget <= 0) throw new ValidationError("储蓄目标与支出上限至少填一项");
      replaceOrPush(next.annualBudgets, {id,year,savingsGoal,expenseBudget,notes:String(input.notes??existing?.notes??"").trim().slice(0,2000),updatedAt:new Date().toISOString()});
    }
  } else if (recordType === "budget") {
    const month = String(input.month || "");
    if (!/^\d{4}-\d{2}$/.test(month)) throw new ValidationError("请选择预算月份");
    // 空值当 0；负数与非法字符直接拦下，不静默吞掉。
    const moneyField = (value, label) => {
      if (value === undefined || value === null || String(value).trim() === "") return 0;
      const numeric = Number(value);
      if (!Number.isFinite(numeric)) throw new ValidationError(`${label}必须是数字`);
      if (numeric < 0) throw new ValidationError(`${label}不能为负数`);
      return roundMoney(numeric);
    };
    const existing = (next.monthlyBudgets || []).find((item) => item.month === month);
    // 兼容旧调用方（档案弹窗 / 服务端旧接口）：只送 totalBudget + savingsGoal。
    // 按「收入 = 支出预算 + 储蓄目标」推导，避免老数据被静默清零。
    const legacy = !["income", "savings", "essential", "lifestyle"].some((key) => input[key] !== undefined && String(input[key]).trim() !== "");
    const income = legacy ? roundMoney(Number(input.totalBudget || 0) + Number(input.savingsGoal || 0)) : moneyField(input.income, "月收入");
    const savings = legacy ? moneyField(input.savingsGoal, "储蓄目标") : moneyField(input.savings, "储蓄目标");
    const essential = legacy ? moneyField(input.totalBudget, "生活必需开销") : moneyField(input.essential, "生活必需开销");
    const lifestyle = legacy ? 0 : moneyField(input.lifestyle, "额外娱乐支出");
    const allocated = roundMoney(savings + essential + lifestyle);
    // 超过收入就不叫预算了。UI 会实时提示，这里守住最后一道。
    if (income > 0 && allocated > income + 0.005) {
      throw new ValidationError(`三项合计 ${allocated} 已超出月收入 ${income}，请调低 ${roundMoney(allocated - income)}`);
    }
    const diningBudget = input.diningBudget === undefined ? Number(existing?.diningBudget || 0) : moneyField(input.diningBudget, "餐饮预算");
    const categoryBudgets = {};
    const rawCategories = input.categoryBudgets && typeof input.categoryBudgets === "object"
      ? input.categoryBudgets
      : existing?.categoryBudgets || {};
    for (const [key, value] of Object.entries(rawCategories)) {
      const numeric = Number(value);
      if (String(key).trim() && Number.isFinite(numeric) && numeric >= 0) categoryBudgets[String(key).trim().slice(0, 24)] = roundMoney(numeric);
    }
    const budget = {
      id: `budget-${month}`,
      month,
      income,
      savings,
      essential,
      lifestyle,
      // 旧字段同步刷新：让既有的洞察报表不改动就能读到新预算，
      // 总支出预算 = 生活必需 + 额外娱乐，储蓄目标 = 储蓄那一项。
      totalBudget: roundMoney(essential + lifestyle),
      diningBudget,
      savingsGoal: savings,
      categoryBudgets,
      updatedAt: new Date().toISOString(),
    };
    replaceOrPush(next.monthlyBudgets, budget);
  } else if(recordType==='tripBenefitPlan') {
    const index=(next.trips||[]).findIndex(t=>t.id===input.tripID),benefit=next.benefits.find(b=>b.id===input.benefitID);
    if(index<0||!benefit)throw new ValidationError('未找到旅行或权益');
    const trip=next.trips[index];if(['cancelled','archived','completed'].includes(trip.status))throw new ValidationError('已结束或取消的旅行不能安排权益');
    const plans=(trip.benefitPlans||[]).filter(p=>p.benefitID!==benefit.id);
    if(input.selected===true){if(!travelBenefitFit(next,trip,benefit,benefitQuantity(next,benefit.id))?.eligible)throw new ValidationError('该权益当前不满足行程条件，请先核对站点、人数、费用、时限与余次');plans.push({benefitID:benefit.id,plannedAt:new Date().toISOString()});}
    next.trips=[...next.trips];next.trips[index]={...trip,benefitPlans:plans};
  } else if (recordType === "goal") {
    const netWorth = Math.max(0, optionalNumber(input.netWorth));
    next.goal = netWorth > 0 ? { netWorth } : undefined;
  } else if (recordType === "importRules") {
    const rules = Array.isArray(input.rules) ? input.rules : [];
    const clean = rules
      .map((rule) => ({ match: String(rule?.match || "").trim().slice(0, 32), category: String(rule?.category || "").trim().slice(0, 24),
        ...(['possession','membership','none'].includes(rule?.link)?{link:rule.link}:{}) }))
      .filter((rule) => rule.match && rule.category)
      .slice(0, 60);
    const previous=JSON.stringify(next.importRules||[]);
    if(typeof input.expectedRules==='string'&&previous!==input.expectedRules&&previous!==JSON.stringify(clean))
      throw new ValidationError('规则已在其他设备更新，请重新载入规则。');
    next.importRules = clean;
  } else if (recordType === "rates") {
    const rates = {};
    for (const [key, value] of Object.entries(input.rates || {})) {
      const numeric = Number(value);
      if (Number.isFinite(numeric) && numeric > 0 && String(key).trim()) rates[String(key).trim().slice(0, 16)] = numeric;
    }
    rates.人民币 = 1;
    next.exchangeRates = { ...DEFAULT_EXCHANGE_RATES, ...rates };
    if (next.exchangeRatesSnapshot) next.exchangeRatesSnapshot = { ...next.exchangeRates };
  } else if (recordType === "membership") {
    const previous=next.memberships.find(item=>item.id===id);
    if(input.expectedMember!==undefined&&input.expectedMember!==memberSnapshot(previous))invalidRenewal('订阅已变化，请刷新后重新核对');
    for(const date of [input.nextBillingDate,input.renewalDate]){
      if(/^\d{4}-\d{2}-\d{2}$/.test(date)&&financeDay(date+'T12:00:00Z')!==date)invalidRenewal('请填写有效的扣费或到期日期');
    }
    const price = optionalNumber(input.price);
    if (price < 0) throw new ValidationError("会员价格不能小于 0");
    const billingCycle = ["monthly", "yearly", "unknown"].includes(input.billingCycle) ? input.billingCycle : "monthly";
    const nextBillingDate = optionalISODate(input.nextBillingDate, "下次续费日");
    const renewalDate = optionalISODate(input.renewalDate, "会员到期日");
    const paymentTarget = input.paymentAccountID ? account(next, input.paymentAccountID) : null;
    if (input.paymentAccountID && (!paymentTarget || paymentTarget.archived&&paymentTarget.id!==previous?.paymentAccountID ||
        !["cash", "creditCard"].includes(paymentTarget.kind)&&!isWalletBalanceAccount(paymentTarget))) throw new ValidationError("请选择可用的储蓄卡、余额或信用卡");
    const status = ["active", "paused", "cancelled"].includes(input.status) ? input.status : "active";
    const benefits = Array.isArray(input.benefits) ? input.benefits.map((item) => String(item).trim()).filter(Boolean) : String(input.benefits || "").split(/[、,，]/).map((item) => item.trim()).filter(Boolean);
    const terms=input.entitlements===undefined?previous?.entitlements:validatedTerms(input.entitlements,ValidationError);
    const acquisition=input.acquisitionPrice===undefined?previous?.acquisitionPrice:input.acquisitionPrice===''||input.acquisitionPrice===null?null:Number(input.acquisitionPrice);
    if(acquisition!=null&&(!Number.isFinite(acquisition)||acquisition<0))throw new ValidationError("请核对会员购入金额");
    const dateOverride=previous?.purchaseCoverage&&(financeDay(renewalDate||'')!==financeDay(previous.renewalDate||'')||
      financeDay(nextBillingDate||'')!==financeDay(previous.nextBillingDate||'')||previous.billingCycle!==billingCycle);
    replaceOrPush(next.memberships, { ...previous, id, ...(groupKey?{purchaseGroupKey:groupKey}:{}),
      ...(dateOverride||terms?.length?{purchaseManagedDates:false,purchaseCoverage:null,purchaseTerm:null}:{}),
      ...(terms?{entitlements:terms}:{}),acquisitionPrice:acquisition,
      memberAccount:String(input.memberAccount??previous?.memberAccount??'').trim().slice(0,120),level:String(input.level??previous?.level??'').trim().slice(0,50),
      renewUnknown:input.renewUnknown===undefined?previous?.renewUnknown:input.renewUnknown===true,
      name: requiredText(input.name, "会员名称"), provider: String(input.provider || "").trim(), category: String(input.category || "其他").trim(), plan: String(input.plan || "").trim(), price, billingCycle, nextBillingDate, renewalDate:terms?.length?optionalISODate(terms.at(-1).end,"会员到期日"):renewalDate, autoRenew: input.autoRenew === true || input.autoRenew === "true", status, paymentAccountID: paymentTarget?.id, benefits, startedAt: input.startedAt || undefined, lastUsedAt: input.lastUsedAt || undefined, notes: String(input.notes || "").trim() });
    const saved=next.memberships.find(item=>item.id===id);
    if(!previous)saved.receiptRevision=1;
    if(previous){
      const changed=financeDay(previous.nextBillingDate||'')!==financeDay(nextBillingDate||'')||previous.billingCycle!==billingCycle;
      if(changed){
        // Editing the schedule is an explicit reset of the reference date.
        // Past evidence stays searchable. It must not resurrect earlier dues.
        saved.billingAnchor=canTrackRenewal(saved)?financeDay(nextBillingDate):undefined;
        saved.skippedRenewals=[];
        saved.renewalHolds=[];
      }
      if(previous.receiptMatching==='exact'&&(changed||saved.paymentAccountID!==previous.paymentAccountID||
        previous.price!==saved.price||previous.name!==saved.name||!canTrackRenewal(saved)||saved.status!=='active'))
        saved.receiptMatching='review';
      if(memberSnapshot(previous)!==memberSnapshot(saved))saved.receiptRevision=Number(previous.receiptRevision||0)+1;
      if(saved.billingAnchor)return refreshRenewalDates(next,new Set([id]));
    }
  } else if (recordType === "payrollStatement") {
    const month = String(input.month || "");
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new ValidationError("请选择有效的薪资扣缴月份");
    const employer = String(input.employer || "").trim().slice(0, 120);
    if (next.payrollStatements.some((row) => row.id !== id && row.month === month && row.employer === employer)) throw new ValidationError("该月份该单位已有工资单，请编辑原记录");
    const values = Object.fromEntries(PAYSLIP_FIELDS.map((key) => {
      const raw = input[key];
      if (raw === undefined || raw === null || String(raw).trim() === "") return [key, null];
      const number = Number(raw);
      if (!Number.isFinite(number) || number < 0 || number > 1e9) throw new ValidationError("工资单金额必须是 0 至 10 亿之间的数字");
      return [key, roundMoney(number)];
    }));
    if (Object.values(values).every((value) => value === null)) throw new ValidationError("请至少填写一项工资或个税金额");
    const linkedLogID = String(input.linkedLogID || "");
    if (linkedLogID) {
      const linked = next.logs.find((row) => row.id === linkedLogID);
      if (!linked || recordMonth(linked.occurredAt) !== month || incomeAmount(next, linked) <= 0) throw new ValidationError("关联收入记录必须属于同一个统计月份");
      if (next.payrollStatements.some((row) => row.id !== id && row.linkedLogID === linkedLogID)) throw new ValidationError("这笔收入已关联其他工资单");
    }
    const taxStatus = input.taxStatus || "withheld";
    if (!["paid", "withheld", "estimated"].includes(taxStatus)) throw new ValidationError("请选择有效的个税确认状态");
    const previous = next.payrollStatements.find(row => row.id === id);
    const netStatus = input.netStatus || previous?.netStatus || "recorded";
    if (!["recorded", "estimated"].includes(netStatus)) throw new ValidationError("请选择有效的实发金额来源");
    replaceOrPush(next.payrollStatements, { id, month, employer, ...values, taxStatus, netStatus, linkedLogID, note: String(input.note || "").trim().slice(0, 1000), updatedAt: new Date().toISOString() });
  } else if (recordType === "socialSecurityPlan") {
    const plan=normalizeSecurityPlan(input,ValidationError);
    if(!SECURITY_BASES.some(key=>plan[key]!==null)&&!Object.values(plan.rates).some(value=>value!==null))throw new ValidationError("请至少填写一项缴纳基数或比例");
    if(next.socialSecurityPlans.some(row=>row.id!==id&&row.effectiveMonth===plan.effectiveMonth))throw new ValidationError("该生效月份已有缴费设置，请编辑原设置");
    replaceOrPush(next.socialSecurityPlans,{id,...plan});
  } else if (recordType === "socialSecurity") {
    const month = String(input.month || "");
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||month<"1900-01") throw new ValidationError("请选择有效社保月份");
    const fields = [...SECURITY_BASES,...SOCIAL_CONTRIBUTIONS.flatMap(r=>[r.employee,r.employer])];
    const missingFields=fields.filter(key=>input[key]===undefined||input[key]===null||String(input[key]).trim()==="");
    const values=Object.fromEntries(fields.map(key=>{const value=missingFields.includes(key)?null:Number(input[key]);if(value!==null&&(!Number.isFinite(value)||value<0||value>1e9))throw new ValidationError("社保缴费金额与基数须为 0 至 10 亿之间的数值，未知项目请留空");return [key,value];}));
    const rawRate=input.providentFundRate,providentFundRate=rawRate===undefined||rawRate===null||String(rawRate).trim()===""?null:Number(rawRate);
    if(providentFundRate!==null&&(!Number.isFinite(providentFundRate)||providentFundRate<0||providentFundRate>1))throw new ValidationError("公积金参考比例须为 0% 至 100%");
    const city=String(input.city||"").trim().slice(0,100),employer=String(input.employer||"").trim().slice(0,200),existing=next.socialSecurity.find(r=>r.id===id);
    const identity=r=>[r.month,r.employer||"",r.city||""].map(v=>String(v).normalize('NFKC').toLowerCase()).join('\u0000');
    const candidate={month,employer,city};
    if((!existing||identity(existing)!==identity(candidate))&&next.socialSecurity.some(r=>r.id!==id&&identity(r)===identity(candidate)))throw new ValidationError("同月、同单位及城市已有档案，请编辑原记录，避免重复累计");
    const status=input.status||"draft";if(!["draft","confirmed","paid"].includes(status))throw new ValidationError("请选择有效的缴费状态");
    const paidAt=input.paidAt?optionalISODate(input.paidAt,"缴费日期"):undefined;
    const calculationSource=input.calculation===undefined?existing?.calculation:input.calculation;
    const calculation=calculationSource?{...normalizeSecurityPlan(calculationSource,ValidationError),sourcePlanID:String(calculationSource.sourcePlanID||"").slice(0,100)}:undefined;
    replaceOrPush(next.socialSecurity,{id,month,city,employer,...values,missingFields,providentFundRate,status,paidAt,...(calculation?{calculation}:{}),note:String(input.note||"").trim().slice(0,2000)});
  } else if (applyGameRecord(next,{...input,id},ValidationError,(s,l,k)=>k==='refund'?incomeAmount(s,l):spendingAmount(s,l))) {
    // Library metadata and cost associations do not mutate the financial ledger.
  } else if (applyLifeRecord(next,{...input,id},ValidationError)) {
    if(['tripTicket','tripTicketDelete','tripLogLink'].includes(recordType)){
      const old=state.trips?.find(t=>t.id===(recordType==='tripLogLink'?input.expectedTrip||input.tripID:id));
      if(input.expectedJourney!==undefined&&input.expectedJourney!==tripSnapshot(old))throw new ValidationError('行程或票据已变化，请刷新后重新核对');
      if(input.expectedLog!==undefined&&input.expectedLog!==logSnapshot(state.logs.find(l=>l.id===input.logID)))
        throw new ValidationError('付款或退款已变化，请刷新后重新核对');
      if(recordType==='tripLogLink'&&input.expectedPayment!==undefined&&input.tripID&&['archived','cancelled'].includes(old?.status))
        throw new ValidationError('请选择可登记开销的旅行');
      if(recordType==='tripLogLink'&&input.expectedPayment!==undefined&&
        input.expectedPayment!==tripPaymentEvidence(state,state.logs.find(l=>l.id===input.logID)))
        throw new ValidationError('付款或退款已变化，请刷新后重新核对');
      return rememberTripEdit(afterTripChange(state,next,input,id),input);
    }
    if(recordType==='policy'){
      const saved=savePolicyTerm(state,next,input,id,invalidRenewal);
      if(saved===state)return saved;
      const policy=saved.insurancePolicies.find(p=>p.id===id);
      return policy.billingAnchor?refreshRenewalDates(saved,new Set([policyKey(id)])):saved;
    }
    if(['phone','phonePlan','phonePlanDelete'].includes(recordType))return refreshPhoneAgreements(state,next);
    // Life records are persisted through the same per-user repository.
  } else throw new ValidationError("资料类型无效");
  return next;
}

export { membershipMonthlyCost };

export function membershipCost(state, statuses = ["active"]) {
  return state.memberships.filter((item) => statuses.includes(item.status)).reduce((sum, item) => sum + membershipMonthlyCost(item), 0);
}

export function socialSecuritySummary(state, month) {
  const rows = state.socialSecurity.filter((item) => !month || item.month === month);
  const sum = (field) => rows.reduce((total, item) => total + Number(item[field] || 0), 0);
  return {
    rows,
    employeeTotal: ["pensionEmployee", "medicalEmployee", "unemploymentEmployee", "injuryEmployee", "maternityEmployee", "providentFundEmployee"].reduce((total, field) => total + sum(field), 0),
    employerTotal: ["pensionEmployer", "medicalEmployer", "unemploymentEmployer", "injuryEmployer", "maternityEmployer", "providentFundEmployer"].reduce((total, field) => total + sum(field), 0),
    providentFundTotal: sum("providentFundEmployee") + sum("providentFundEmployer"),
    employeeBase: sum("employeeBase"),
    employerBase: sum("employerBase"),
  };
}


const INCOME_MONTH_FORMATTER = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit" });
const PAYSLIP_FIELDS = ["grossSalary", "netCash", "personalSocial", "providentFund", "incomeTax", "otherDeductions"];
function knownTotal(rows, field) {
  const known = rows.filter((row) => !row.missingFields?.includes(field) && row[field] !== null && row[field] !== undefined && row[field] !== "" && Number.isFinite(Number(row[field])));
  return { value: known.length ? roundMoney(known.reduce((sum, row) => sum + Number(row[field]), 0)) : null, count: known.length, complete: rows.length > 0 && known.length === rows.length };
}
export function socialContributionTotals(rows){
 const contributions=SOCIAL_CONTRIBUTIONS.map(r=>({...r,personal:knownTotal(rows,r.employee),company:knownTotal(rows,r.employer)}));
 const sum=parts=>({value:parts.some(p=>p.count>0)?roundMoney(parts.reduce((n,p)=>n+(p.value||0),0)):null,complete:parts.length>0&&parts.every(p=>p.complete),count:parts.reduce((n,p)=>n+p.count,0)});
 const fund=contributions.find(r=>r.id==='providentFund');
 return {contributions,personal:sum(contributions.map(r=>r.personal)),company:sum(contributions.map(r=>r.company)),personalSocial:sum(contributions.filter(r=>r.id!=='providentFund').map(r=>r.personal)),companySocial:sum(contributions.filter(r=>r.id!=='providentFund').map(r=>r.company)),fund:sum([fund.personal,fund.company]),all:sum(contributions.flatMap(r=>[r.personal,r.company]))};
}
function recordMonth(date) {
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return "";
  const parts = Object.fromEntries(INCOME_MONTH_FORMATTER.formatToParts(value).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}`;
}

/** Income, payslip and benefit records are separate facts: never create ledger income from a payslip. */
export function incomeMonthSummary(state, month) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(month))) throw new ValidationError("请选择有效的收入月份");
  const logs = monthWindow(state,month).reverse();
  return summarizeIncomeMonth(state, month, logs);
}

function summarizeIncomeMonth(state, month, logs) {
  const statements = (state.payrollStatements || []).filter((row) => row.month === month);
  const linked = new Set(statements.map((row) => row.linkedLogID).filter(Boolean));
  const isSalary = (row) => row.kind === "payroll" || linked.has(row.id) || (["income","commitmentTrigger"].includes(row.kind) && (["工资", "薪资", "奖金"].includes(row.category) || row.tags?.includes("salary")) && incomeAmount(state,row)>0);
  const cashIncome = (row) => incomeAmount(state, row) > 0 ? row.entries.reduce((sum, line) => account(state, line.accountID)?.kind === "cash" && Number(line.monetaryDelta) > 0 ? sum + lineBaseAmount(state, line) : sum, 0) : 0;
  const salaryLogs = logs.filter(isSalary);
  const otherLogs = logs.filter((row) => !isSalary(row) && incomeAmount(state, row) > 0);
  const salaryCash = roundMoney(salaryLogs.reduce((sum, row) => sum + cashIncome(row), 0));
  const otherCash = roundMoney(otherLogs.reduce((sum, row) => sum + cashIncome(row), 0));
  const projections = salaryLogs.filter((row) => row.payrollSnapshot).map((row) => ({ ...row.payrollSnapshot, taxStatus: "estimated", linkedLogID: row.id }));
  const payslips = statements.length ? statements : projections;
  const estimatedNet = payslips.some(row => row.netCash != null && (
    row.netStatus === "estimated" || !statements.length
  ));
  const salary = Object.fromEntries(PAYSLIP_FIELDS.map((field) => [field, knownTotal(payslips, field)]));
  const tax = {
    paid: knownTotal(payslips.filter((row) => row.taxStatus === "paid"), "incomeTax"),
    withheld: knownTotal(payslips.filter((row) => row.taxStatus === "withheld"), "incomeTax"),
    estimated: knownTotal(payslips.filter((row) => row.taxStatus === "estimated"), "incomeTax"),
  };
  tax.actual = tax.paid.count + tax.withheld.count ? roundMoney((tax.paid.value || 0) + (tax.withheld.value || 0)) : null;
  const socialRecords = (state.socialSecurity || []).filter((row) => row.month === month);
  const contributions = SOCIAL_CONTRIBUTIONS.map((definition) => ({ ...definition, personal: knownTotal(socialRecords, definition.employee), company: knownTotal(socialRecords, definition.employer) }));
  const personalBenefits = contributions.some((row) => row.personal.count > 0) ? roundMoney(contributions.reduce((sum, row) => sum + (row.personal.value || 0), 0)) : null;
  const employerBenefits = contributions.some((row) => row.company.count > 0) ? roundMoney(contributions.reduce((sum, row) => sum + (row.company.value || 0), 0)) : null;
  const fund = contributions.find((row) => row.id === "providentFund");
  const fundTotal = fund.personal.count + fund.company.count ? roundMoney((fund.personal.value || 0) + (fund.company.value || 0)) : null;
  const equationReady = PAYSLIP_FIELDS.every((field) => salary[field].complete);
  const expectedNet = equationReady ? roundMoney(salary.grossSalary.value - salary.personalSocial.value - salary.providentFund.value - salary.incomeTax.value - salary.otherDeductions.value) : null;
  return { month, statements, payslips, salaryLogs, otherLogs, salaryCash, otherCash, cashIncome: roundMoney(salaryCash + otherCash), salary, tax, estimatedNet, socialRecords, contributions, personalBenefits, employerBenefits, fundTotal, hasUnknownBenefits: contributions.some((row) => !row.personal.complete || !row.company.complete), benefitDifference: salary.personalSocial.complete && salary.providentFund.complete && contributions.every((row) => row.personal.complete) ? roundMoney(personalBenefits - salary.personalSocial.value - salary.providentFund.value) : null, payslipSource: statements.length ? "statement" : projections.length ? "estimated" : "missing", expectedNet, payslipDifference: equationReady ? roundMoney(salary.netCash.value - expectedNet) : null, ledgerDifference: statements.length && salary.netCash.complete ? roundMoney(salaryCash - salary.netCash.value) : null };
}

/** Annual totals are the sum of recorded months, never a selected month multiplied by twelve. */
// 年度预算：目标储蓄 vs 实际结余（收入 − 支出，转账还款不计），按北京时区归集。
// 口径与年度收入一致：未发生的月份不借数，未来月份只做节奏推算。
export function annualBudgetSummary(state, year, reference = new Date()) {
  const selected=Number(year);
  if(!Number.isInteger(selected)||selected<1900||selected>9999)throw new ValidationError("请选择有效的预算年份");
  const today=financeDay(reference),current=today.slice(0,7);
  const budget=(state.annualBudgets||[]).find(row=>Number(row.year)===selected)||null;
  const monthly=new Map((state.monthlyBudgets||[]).map(row=>[row.month,row]));
  const cutoff=selected<Number(today.slice(0,4))?selected+'-12-31':today;
  const actual=ledgerWindow(state,selected+'-01-01',cutoff);
  const months=Array.from({length:12},(_,index)=>{
    const month=selected+'-'+String(index+1).padStart(2,'0');
    const entries=month>current?[]:month===current?ledgerWindow(state,month+'-01',today):monthWindow(state,month);
    const {income,expense,net,logCount}=summarizeLogs(state,entries);
    const plan=monthly.get(month);
    return {month,happened:month<=current,isCurrent:month===current,income,expense,net,logCount,
      budgetTotal:plan?Number(plan.totalBudget||0):null,savingsGoal:plan?Number(plan.savings??plan.savingsGoal??0):null};
  });
  // Round the full window once, just like review and the linked ledger.
  const {income,expense,net}=summarizeLogs(state,actual);
  const ytd={income,expense,net};
  const monthsElapsed=months.filter(row=>row.happened).length,remainingMonths=12-monthsElapsed;
  const projection=monthsElapsed?roundMoney(ytd.net/monthsElapsed*12):0;
  const savingsGoal=Number(budget?.savingsGoal||0),expenseBudget=Number(budget?.expenseBudget||0);
  const requiredMonthly=remainingMonths&&savingsGoal>0&&savingsGoal>ytd.net?roundMoney((savingsGoal-ytd.net)/remainingMonths):0;
  return {year,cutoff,budget,months,ytd,monthsElapsed,remainingMonths,projection,savingsGoal,expenseBudget,requiredMonthly,achieved:savingsGoal>0?ytd.net/savingsGoal:null};
}

export function incomeYearSummary(state, year) {
  const selectedYear = Number(year);
  if (!Number.isInteger(selectedYear) || selectedYear < 1900 || selectedYear > 9999) throw new ValidationError("请选择有效的统计年份");
  // The annual review needs all twelve months. Convert each timestamp to its
  // Beijing month only once, preserving the ledger order within each bucket.
  const groups = new Map(Array.from({length:12}, (_, index) => [`${selectedYear}-${String(index + 1).padStart(2, "0")}`, []]));
  for (const log of state.logs) groups.get(recordMonth(log.occurredAt))?.push(log);
  const months = Array.from(groups, ([month, logs]) => summarizeIncomeMonth(state, month, logs));
  const sumKnown = (values) => {
    const known = values.filter((value) => value !== null && value !== undefined);
    return known.length ? roundMoney(known.reduce((sum, value) => sum + value, 0)) : null;
  };
  const contributions = SOCIAL_CONTRIBUTIONS.map((definition) => {
    const monthly = months.map((row) => row.contributions.find((item) => item.id === definition.id));
    return { ...definition, personal: sumKnown(monthly.map((row) => row.personal.value)), company: sumKnown(monthly.map((row) => row.company.value)), personalMonths: monthly.filter((row) => row.personal.count > 0).length, companyMonths: monthly.filter((row) => row.company.count > 0).length };
  });
  return {
    year: selectedYear, months, contributions,
    cashIncome: roundMoney(months.reduce((sum, row) => sum + row.cashIncome, 0)),
    salaryCash: roundMoney(months.reduce((sum, row) => sum + row.salaryCash, 0)),
    otherCash: roundMoney(months.reduce((sum, row) => sum + row.otherCash, 0)),
    netSalary: sumKnown(months.map((row) => row.salary.netCash.value)),
    netMonths: months.filter((row) => row.salary.netCash.count > 0).length,
    estimatedNetMonths: months.filter((row) => row.estimatedNet).length,
    incompleteNetMonths: months.filter((row) => row.salary.netCash.count > 0 && !row.salary.netCash.complete).length,
    grossSalary: sumKnown(months.map((row) => row.salary.grossSalary.value)),
    grossMonths: months.filter((row) => row.salary.grossSalary.count > 0).length,
    incomeMonths: months.filter((row) => row.salaryLogs.length + row.otherLogs.length > 0).length,
    actualTax: sumKnown(months.map((row) => row.tax.actual)),
    paidTax: sumKnown(months.map((row) => row.tax.paid.value)),
    withheldTax: sumKnown(months.map((row) => row.tax.withheld.value)),
    taxMonths: months.filter((row) => row.tax.actual !== null).length,
    socialMonths: months.filter((row) => row.socialRecords.length > 0).length,
    personalBenefits: sumKnown(months.map((row) => row.personalBenefits)),
    employerBenefits: sumKnown(months.map((row) => row.employerBenefits)),
    providentFund: sumKnown(months.map((row) => row.fundTotal)),
    hasUnknownBenefits: months.some((row) => row.socialRecords.length > 0 && row.hasUnknownBenefits),
  };
}

export const HOBBY_COST_TYPES = {
  equipment: "装备购置", course: "课程培训", venue: "场地活动", supplies: "耗材配件", travel: "交通出行", recurring: "周期费用", other: "其他开销",
};

const HOBBY_DAY_FORMATTER = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit" });
function hobbyDay(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const parts = Object.fromEntries(HOBBY_DAY_FORMATTER.formatToParts(date).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function hobbyCostType(item) {
  if (item.kind === "fixedAssetPurchase") return "equipment";
  if (Object.hasOwn(HOBBY_COST_TYPES, item.hobbyCostType)) return item.hobbyCostType;
  if (item.kind === "commitmentTrigger") return "recurring";
  if (item.category === "教育") return "course";
  if (item.category === "交通") return "travel";
  return "other";
}

// Equipment records can supplement historical costs. A linked spending log is
// authoritative for amount/currency/date and is counted once across all hobbies.
function hobbyCostEntries(state, hobbyID, referenceDate) {
  const cutoff = hobbyDay(referenceDate);
  if (!cutoff) throw new ValidationError("统计日期无效");
  const purchased = (state.possessions || []).filter((row) => row.purchaseStatus !== "planned" && !row.purchaseVoided);
  const refunds=new Map();
  for(const r of state.logs){
    if(r.kind==='purchaseRefund'&&r.refundOfID&&hobbyDay(r.occurredAt)<=cutoff)refunds.set(r.refundOfID,(refunds.get(r.refundOfID)||0)+refundAmount(state,r));
  }
  const owners = new Map();
  for (const row of purchased) {
    if (row.sourceLogID && (!owners.has(row.sourceLogID) || (!owners.get(row.sourceLogID).hobbyID && row.hobbyID))) owners.set(row.sourceLogID, row);
  }
  const logsByID = new Map(state.logs.map((row) => [row.id, row]));
  const rows = [];
  for (const item of state.logs) {
    const possession = owners.get(item.id);
    const owner = possession?.hobbyID || item.hobbyID;
    if (owner !== hobbyID) continue;
    const date = hobbyDay(item.occurredAt);
    if (!date || date > cutoff) continue;
    // Imported statements may include a matching refund outside the ledger. Never
    // add that amount to the ledger refund again if the source is later reconciled.
    const imported=item.hobbyRefund?.date<=cutoff?Number(item.hobbyRefund.amount)||0:0;
    const refunded=roundMoney(Math.max(imported,refunds.get(item.id)||0));
    const amount = roundMoney(spendingAmount(state, item)-refunded);
    if (amount <= 0) continue;
    rows.push({ refunded, id: `log:${item.id}`, date, occurredAt: item.occurredAt, title: item.title || "未命名开销", amount, costType: possession ? "equipment" : hobbyCostType(item), source: "ledger", logID: item.id, possessionID: possession?.id, category: item.category || "", item });
  }
  for (const item of purchased) {
    if (item.hobbyID !== hobbyID) continue;
    const source = logsByID.get(item.sourceLogID);
    if (source && (spendingAmount(state, source) > 0||owners.get(source.id)!==item)) continue;
    const date = hobbyDay(item.purchaseDate);
    if (date && date > cutoff) continue;
    const amount = roundMoney(Math.max(0, Number(item.purchasePrice || item.hobbyArchiveCost || 0)));
    if (!Number.isFinite(amount) || amount <= 0) continue;
    rows.push({ id: `equipment:${item.id}`, date, occurredAt: item.purchaseDate, title: item.name || "历史装备", amount, costType: "equipment", source: "archive", possessionID: item.id, category: item.category || "", item });
  }
  return rows.sort((a, b) => b.date.localeCompare(a.date) || String(b.occurredAt || "").localeCompare(String(a.occurredAt || "")) || a.id.localeCompare(b.id));
}

export function unassignedHobbySpending(state, referenceDate = new Date()) {
  const cutoff = hobbyDay(referenceDate);
  if (!cutoff) throw new ValidationError("统计日期无效");
  const validHobbies = new Set((state.hobbies || []).map((row) => row.id));
  const claimedSources = new Set((state.possessions || []).filter((row) => row.purchaseStatus !== "planned" && validHobbies.has(row.hobbyID)).map((row) => row.sourceLogID));
  return state.logs.filter((row) => !validHobbies.has(row.hobbyID) && !claimedSources.has(row.id) && hobbyDay(row.occurredAt) && hobbyDay(row.occurredAt) <= cutoff && spendingAmount(state, row) > 0).map((item) => ({ item, date: hobbyDay(item.occurredAt), amount: roundMoney(spendingAmount(state, item)) })).sort((a, b) => b.date.localeCompare(a.date) || String(b.item.occurredAt).localeCompare(String(a.item.occurredAt)));
}

export function hobbySpendingReport(state, hobbyID, options = {}, referenceDate = new Date()) {
  const mode = options.mode || "all";
  if (!["all", "year", "month"].includes(mode)) throw new ValidationError("兴趣统计范围无效");
  const currentDay = hobbyDay(referenceDate);
  if (!currentDay) throw new ValidationError("统计日期无效");
  const month = String(options.month || currentDay.slice(0, 7));
  const year = String(options.year || currentDay.slice(0, 4));
  if (mode === "month" && (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || month < "1900-01")) throw new ValidationError("请选择有效月份");
  if (mode === "year" && (!/^\d{4}$/.test(year) || Number(year) < 1900)) throw new ValidationError("请选择有效年份");
  const allEntries = hobbyCostEntries(state, hobbyID, referenceDate);
  const entries = allEntries.filter((row) => mode === "all" || row.date.startsWith(mode === "month" ? month : year));
  const sum = (rows) => roundMoney(rows.reduce((total, row) => total + row.amount, 0));
  const categories = Object.entries(HOBBY_COST_TYPES).map(([id, label]) => {
    const rows = entries.filter((row) => row.costType === id);
    return { id, label, amount: sum(rows), count: rows.length };
  }).filter((row) => row.count).sort((a, b) => b.amount - a.amount);
  return { mode, month, year, entries, allEntries, categories, total: sum(entries), recordedTotal: sum(entries.filter((row) => row.source === "ledger")), archiveTotal: sum(entries.filter((row) => row.source === "archive")), equipmentCost: sum(entries.filter((row) => row.costType === "equipment")), serviceCost: sum(entries.filter((row) => row.costType !== "equipment")), monthCost: sum(allEntries.filter((row) => row.date.startsWith(currentDay.slice(0, 7)))), yearCost: sum(allEntries.filter((row) => row.date.startsWith(currentDay.slice(0, 4)))), unknownDateCount: allEntries.filter((row) => !row.date).length };
}

function equipmentCandidates(state,row,cutoff){
  const day=hobbyDay(row.purchaseDate),platform=String(row.platform||'').trim();
  if(!day||platform.length<2)return [];
  const claimed=new Set(state.possessions.map(p=>p.sourceLogID));
  const refunded=new Set(state.logs.filter(l=>l.refundOfID).map(l=>l.refundOfID));
  return state.logs.filter(l=>l.kind==='expense'&&!l.hobbyID&&!l.hobbyRefund&&!l.purchaseAutomation&&!claimed.has(l.id)&&!refunded.has(l.id)
    &&[l.counterparty,l.title,l.memo].some(s=>s?.includes(platform)))
    .map(l=>({id:l.id,title:l.title,date:hobbyDay(l.occurredAt),amount:roundMoney(spendingAmount(state,l))}))
    .filter(l=>l.amount>0&&l.date<=cutoff&&Math.abs(Date.parse(l.date)-Date.parse(day))<=31*DAY)
    .sort((a,b)=>b.date.localeCompare(a.date));
}

export function hobbySummary(state, hobbyID, referenceDate = new Date()) {
  const hobby = (state.hobbies || []).find((item) => item.id === hobbyID);
  if (!hobby) return null;
  const report = hobbySpendingReport(state, hobbyID, {}, referenceDate);
  const equipment = state.possessions.filter((item) => item.hobbyID === hobbyID && item.purchaseStatus !== "planned" && !item.purchaseVoided && (!hobbyDay(item.purchaseDate) || hobbyDay(item.purchaseDate) <= hobbyDay(referenceDate)));
  const priceGaps=equipment.filter(p=>!Number(p.purchasePrice)&&!state.logs.some(l=>l.id===p.sourceLogID&&spendingAmount(state,l)>0));
  const candidates=Object.fromEntries(priceGaps.map(row=>[row.id,equipmentCandidates(state,row,hobbyDay(referenceDate))]));
  const missingPrices=priceGaps.filter(p=>p.hobbyArchiveCost==null);
  const relatedLogs = report.allEntries.filter((row) => row.source === "ledger").map((row) => row.item);
  const sessionsCompleted = Math.max(0, Math.floor(Number(hobby.completedSessions || 0)));
  const targetSessions = Math.max(0, Math.floor(Number(hobby.targetSessions || 0)));
  const progress = hobby.status === "completed" ? 1 : targetSessions > 0 ? Math.min(1, sessionsCompleted / targetSessions) : 0;
  const started = hobby.startedAt ? new Date(hobby.startedAt) : null;
  const daysActive = started && !Number.isNaN(started.getTime()) && hobbyDay(started) <= hobbyDay(referenceDate) ? Math.max(1, Math.floor((Date.parse(hobbyDay(referenceDate)) - Date.parse(hobbyDay(started))) / DAY) + 1) : null;
  const rawBudget = hobby.monthlyBudget === null || hobby.monthlyBudget === undefined ? null : Number(hobby.monthlyBudget);
  const monthlyBudget = rawBudget !== null && Number.isFinite(rawBudget) && rawBudget >= 0 && rawBudget <= 1e9 ? rawBudget : null;
  return { ...report, hobby,priceGaps,missingPrices,candidates, totalCost: report.total, equipmentCount: equipment.length, sessionsCompleted, targetSessions, remainingSessions: Math.max(0, targetSessions - sessionsCompleted), progress, progressPercent: Math.round(progress * 100), daysActive, dailyCost: daysActive ? report.total / daysActive : null, costPerSession: sessionsCompleted > 0 ? report.total / sessionsCompleted : null, monthlyBudget, budgetRemaining: monthlyBudget === null ? null : roundMoney(monthlyBudget - report.monthCost), lastActivityAt: [hobby.lastPracticedAt, ...(hobby.activities || []).map((item) => item.date), ...relatedLogs.map((item) => item.occurredAt), ...equipment.map((item) => item.purchaseDate)].filter((value) => hobbyDay(value) && hobbyDay(value) <= hobbyDay(referenceDate)).sort().at(-1) || null, relatedLogs, equipment };
}

function promptDays(value, reference = new Date()) {
  const target = new Date(value);
  if (Number.isNaN(target.getTime())) return null;
  const start = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate());
  const day = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  return Math.round((day - start) / DAY);
}

const dataPromptsCache = new WeakMap();

export function dataPrompts(state, reference = new Date(), options = {}) {
  const windowDays = Math.min(90, Math.max(1, Math.floor(Number(options.daysAhead) || 7)));
  const day = financeDay(reference);
  const cached = dataPromptsCache.get(state);
  if (cached && cached.day === day && cached.windowDays === windowDays) return cached.prompts;
  const prompts = [];
  const data = ledger(state);
  const month = `${reference.getFullYear()}-${String(reference.getMonth() + 1).padStart(2, "0")}`;
  // Credit-card due dates: the single most expensive thing to miss.
  state.accounts.forEach((item) => {
    if (item.kind !== "creditCard") return;
    const dueDay = Number(item.dueDay || 0);
    if (!dueDay) return;
    const due = nextMonthlyDate(dueDay, reference);
    const days = promptDays(due, reference);
    const balance = Math.max(0, currentBalance(state, item.id));
    if (balance <= 0 || days > 5) return;
    const stamp = `${due.getFullYear()}-${due.getMonth() + 1}`;
    const statement = cardStatementOf(item, reference, data.cardActivity.get(item.id) || [], time => balanceAt(data.timelines.get(item.id), time));
    if(!statement.configured||statement.dueAmount<=0)return;
    prompts.push({
      id: `credit-due-${item.id}-${stamp}`,
      tone: days <= 1 ? "red" : "amber",
      title: `${item.name}还款日${days === 0 ? "就是今天" : `${days} 天后`}`,
      note: `本期应还 ${formatMoney(statement.dueAmount)} · 最低还款 ${formatMoney(statement.minimumPayment)}`,
      target: "cards",
    });
  });
  // Statement-day heads-up: know what is about to be billed.
  state.accounts.forEach((item) => {
    if (item.kind !== "creditCard") return;
    const statementDay = Number(item.statementDay || 0);
    if (!statementDay) return;
    const statementDate = nextMonthlyDate(statementDay, reference);
    const days = promptDays(statementDate, reference);
    if (days > windowDays) return;
    // 账单周期内的消费决定了即将出账的金额，直接读卡片流水时间线。
    const cycleStart = monthlyDate(statementDate.getFullYear(), statementDate.getMonth() - 1, statementDay);
    const { movements } = installmentStatementActivity(item, data.cardActivity.get(item.id) || [], statementDate.getTime());
    const { spend } = cardActivityInRange(movements, cycleStart, statementDate);
    prompts.push({
      id: `credit-statement-${item.id}-${statementDate.getFullYear()}-${statementDate.getMonth() + 1}`,
      tone: "blue",
      title: `${item.name} ${days === 0 ? "今天" : `${days} 天后`}出账`,
      note: `本期已刷 ${formatMoney(spend)} · 出账后 20 天左右还款`,
      target: "cards",
    });
  });
  // Annual-fee deadlines: a missed waiver target costs real money.
  creditCardSnapshots(state, reference).forEach((card) => {
    const cycle = card.annualFeeCycle;
    if (!cycle.nextChargeDate || Number(cycle.payableAmount) <= 0 || cycle.waived) return;
    if (cycle.daysToNextCharge > 60) return;
    const gap = cycle.progress.unit === "count"
      ? `还差 ${Math.ceil(cycle.progress.remaining)} 笔`
      : `还差 ${formatMoney(cycle.progress.remaining)}`;
    prompts.push({
      id: `credit-annual-fee-${card.id}-${cycle.nextChargeDate.getFullYear()}`,
      tone: cycle.daysToNextCharge <= 15 ? "red" : "amber",
      title: `${card.name} 年费 ${formatMoney(cycle.amount)} 即将入账`,
      note: cycle.status === "first-year-free" ? `首年免年费 · ${formatDate(cycle.nextChargeDate)} 起开始计周期` : `${WAIVER_METHOD_LABELS[cycle.method]}未达标（${gap}）· ${formatDate(cycle.nextChargeDate)} 入账`,
      target: "cards",
    });
  });
  // 汇率异动提醒：对比上次保存的汇率快照，波动 > 2% 提示复核。
  if (state.exchangeRatesSnapshot) {
    for (const [key, current] of Object.entries(state.exchangeRates || {})) {
      const previous = Number(state.exchangeRatesSnapshot[key]);
      if (Number.isFinite(previous) && previous > 0 && key !== "人民币") {
        // 方向必须由带符号的 drift 决定：change 取了绝对值，拿它判正负会永远显示「+」。
        const drift = (current - previous) / previous;
        const change = Math.abs(drift);
        if (change > 0.02) prompts.push({ id: `rate-drift-${key}`, tone: "amber", title: `${key}汇率变动 ${drift > 0 ? "+" : "-"}${Math.round(change * 100)}%`, note: `快照 ${previous} → 当前 ${current}，外币资产已按新汇率折算`, target: "assets" });
      }
    }
  }
  // 主动用卡提醒：年费未回收优先（带钱），否则睡眠卡（每卡至多一条，避免刷屏）。
  for (const card of state.accounts) {
    if (card.kind !== "creditCard") continue;
    const score = cardBenefitScorecard(state, card, reference);
    if (Number(card.annualFee || 0) > 0 && score.realized <= 0 && !card.parentCardID) {
      prompts.push({
        id: `card-fee-idle-${card.id}-${reference.getFullYear()}`,
        tone: "amber",
        title: `${card.name}年费福利未动`,
        note: `年费 ${formatMoney(card.annualFee)}，本年权益回收为 0——去用卡策略页规划回本，或评估降级销卡`,
        target: "cards-strategy",
      });
      continue;
    }
    const usage = cardUsageAnalytics(state, card.id, reference, 4, card.openedAt);
    if (usage.dormant) {
      prompts.push({ id: `card-dormant-${card.id}`, tone: "amber", title: `${card.name}已沉睡`, note: "超过 6 个月没有消费，长期闲置易被降额——规划一笔消费或评估销卡", target: "cards" });
    } else if (usage.sleeping) {
      prompts.push({ id: `card-sleeping-${card.id}`, tone: "blue", title: `${card.name}${usage.monthsSinceActive} 个月未消费`, note: "睡眠卡风险：银行可能降额封卡，规划使用或主动销卡", target: "cards" });
    }
  }
  // Budget overrun: red once exceeded, amber at 80%.
  const monthBudget = (state.monthlyBudgets || []).find((item) => item.month === month);
  if (monthBudget && Number(monthBudget.totalBudget || 0) > 0) {
    const spent = monthlyStats(state, reference).expense;
    const ratio = spent / Number(monthBudget.totalBudget);
    if (ratio >= 1) prompts.push({ id: `budget-over-${month}`, tone: "red", title: `${month}支出已超预算`, note: `已花 ${formatMoney(spent)} / 预算 ${formatMoney(monthBudget.totalBudget)}`, target: "insights" });
    else if (ratio >= 0.8) prompts.push({ id: `budget-warn-${month}`, tone: "amber", title: `${month}预算接近上限`, note: `已用 ${Math.round(ratio * 100)}% · 剩余 ${formatMoney(Math.max(0, monthBudget.totalBudget - spent))}`, target: "insights" });
  }
  (state.commitments || []).forEach((item) => {
    if (item.isActive !== false && item.totalTerms > 0) {
      const remaining = Math.max(0, Number(item.totalTerms) - Number(item.paidTerms || 0));
      if (remaining > 0 && remaining <= 2) {
        prompts.push({ id: `commitment-ending-${item.id}-${Number(item.paidTerms || 0) + 1}`, tone: "blue", title: `${item.name}还剩 ${remaining} 期`, note: `共 ${item.totalTerms} 期，即将完成`, target: "commitments" });
      }
    }
  });
  const charges=renewalBook(state);
  state.memberships.forEach((item) => {
    const billing=renewalWindow(charges.get(item.id),day);
    const due=billing?.focus||financeDay(item.nextBillingDate||'');
    const days=due?Math.round((Date.parse(due)-Date.parse(day))/DAY):null;
    const count=billing?.period?.candidates.length||0;
    if(item.status==='active'&&days!==null&&days<=windowDays){
      const price=Number(item.price)>0?' · '+formatMoney(item.price):'';
      prompts.push({id:`membership-renew-${item.id}-${due}${count?'-review':''}`,tone:days<0?'red':'amber',
        sourceID:item.id,day:due,...(billing?{renewalDay:due}:{}),
        ...(count?{needsReceiptReview:true,amount:null,candidateCount:count}:{}),
        title:item.name+(count?' · 核对已有流水':days<0?'续费待核对':'即将续费'),
        note:count?renewalNote(billing.period):days<0?`${due} · 尚未核对${price}`:
          `${days===0?'今天':days+' 天后'}${item.autoRenew?'预计扣款':'到期'}${price}`,target:'memberships'});
    }
    if (item.status === "active" && item.autoRenew && !item.paymentAccountID) prompts.push({ id: `membership-account-${item.id}`, tone: "amber", title: `${item.name}缺少扣款账户`, note: "补充扣款账户后才能核对续费资金", target: "memberships" });
    if (item.status === "active" && item.lastUsedAt && promptDays(item.lastUsedAt, reference) < -90) prompts.push({ id: `membership-unused-${item.id}`, tone: "blue", title: `${item.name}超过 90 天未使用`, note: "建议评估是否继续订阅", target: "memberships" });
  });
  const usesPayroll = state.socialSecurity.length > 0 || (state.payrollStatements || []).length > 0 || state.logs.some((row) => row.kind === "payroll" || row.tags?.includes("salary") || (row.kind === "income" && ["工资", "薪资"].includes(row.category)));
  if (usesPayroll && !state.socialSecurity.some((item) => item.month === month && ["confirmed", "paid"].includes(item.status))) prompts.push({ id: `social-${month}`, tone: "amber", title: `${month}社保公积金待确认`, note: "本月个人与单位缴费尚未核对，可按实际记录补充。", target: "security" });
  (state.hobbies || []).forEach((item) => {
    if (item.status !== "active" || !item.targetDate) return;
    const days = promptDays(item.targetDate, reference);
    const summary = hobbySummary(state, item.id, reference);
    if (days !== null && days <= 14 && (summary?.progress || 0) < 1) prompts.push({ id: `hobby-target-${item.id}`, tone: days < 0 ? "red" : "amber", title: days < 0 ? `${item.name}目标日已过` : `${item.name}目标日临近`, note: days < 0 ? `已逾期 ${Math.abs(days)} 天 · 进度 ${summary?.progressPercent || 0}%` : `${days === 0 ? "今天" : `${days} 天后`}复盘 · 已完成 ${summary?.sessionsCompleted || 0} 次练习`, target: "hobbies" });
  });
  state.benefits.forEach((item) => {
    const days = item.expiresAt ? promptDays(item.expiresAt, reference) : null;
    if (benefitQuantity(state, item.id, reference) > 0 && days !== null && days <= windowDays * 4) prompts.push({ id: `benefit-${item.id}`, tone: days < 0 ? "red" : "amber", title: `${item.name}${days < 0 ? "已失效" : "即将到期"}`, note: days < 0 ? "库存已失效，建议清理" : `${days === 0 ? "今天" : `${days} 天后`}到期`, target: "benefits" });
  });
  const sorted = prompts.sort((a, b) => ({ red: 0, amber: 1, blue: 2 }[a.tone] ?? 9) - ({ red: 0, amber: 1, blue: 2 }[b.tone] ?? 9));
  dataPromptsCache.set(state, { day, windowDays, prompts: sorted });
  return sorted;
}

// 权益按账本时区的自然日使用，有效期包含当日。过期后停在最后一个周期，不再自动补回。
export function benefitPeriod(item,referenceDate=new Date()){
  const date=financeDay(referenceDate),expires=item.expiresAt?financeDay(item.expiresAt):'';
  const expired=!!expires&&date>expires, day=expired?expires:date;
  const span=({'每月':1,'每季度':3,'每年':12})[item.resetCycle]||0;
  const year=Number(day.slice(0,4)),month=Number(day.slice(5,7));
  const first=span?Math.floor((month-1)/span)*span:0;
  const start=span?Date.UTC(year,first,1,-8):-Infinity;
  const reset=span?Date.UTC(year,first+span,1,-8):Infinity;
  const end=Math.min(reset-1,expires?Date.parse(expires+'T23:59:59.999+08:00'):Infinity);
  return {start,end,expired,expires,nextReset:Number.isFinite(reset)&&!expired&&end>=reset-1&&(!expires||expires>=financeDay(reset))?financeDay(reset):''};
}

function benefitRemaining(state,item,from,through){
  let delta=0;
  for(const point of ledger(state).benefitDeltas.get(item.id)||[]){
    if(point.time<=through&&point.time>=from)delta+=point.delta;
  }
  return Math.max(0,Number(item.openingQuantity||0)+delta);
}
export function benefitQuantity(state,benefitID,referenceDate=new Date()){
  const item=state.benefits.find(row=>row.id===benefitID);
  if(!item)return 0;
  const period=benefitPeriod(item,referenceDate);
  return benefitRemaining(state,item,period.start,Math.min(new Date(referenceDate).getTime(),period.end));
}

// 补记和恢复历史核销时，同一周期较晚发生的核销也占用库存。
export function redeemableBenefit(state,item,referenceDate=new Date()){
  if(!item)return 0;
  const period=benefitPeriod(item,referenceDate);
  return period.expired?0:benefitRemaining(state,item,period.start,period.end);
}

/** Manual estimates affect asset value only; purchase cost and ledger entries stay intact. */
export function possessionValuation(item, referenceDate = new Date()) {
  const day = hobbyDay(referenceDate);
  const acquired = hobbyDay(item.purchaseDate);
  const acquisitionReached = !acquired || (/^\d{4}-\d{2}-\d{2}$/.test(String(item.purchaseDate)) ? acquired <= day : new Date(item.purchaseDate).getTime() <= new Date(referenceDate).getTime());
  const owned = item.purchaseStatus !== "planned" && !item.purchaseVoided && Boolean(day) && acquisitionReached;
  const original = Number.isFinite(Number(item.purchasePrice)) ? Math.max(0, Number(item.purchasePrice)) : 0;
  const rows = (Array.isArray(item.valuations) ? item.valuations : []).filter((row) => /^\d{4}-\d{2}-\d{2}$/.test(row.date || "") && row.date <= day && (!acquired || row.date >= acquired) && Number.isFinite(Number(row.value)) && row.value !== null && row.value !== "" && Number(row.value) >= 0)
    .sort((a, b) => b.date.localeCompare(a.date));
  const latest = rows[0];
  return { owned, original, value: owned ? (latest ? Number(latest.value) : original) : 0, hasValuation: Boolean(owned && latest), date: latest?.date || null, note: latest?.note || "" };
}

/** Purchase cost per Beijing calendar day, counting the day of acquisition. */
export function possessionDailyCost(valuation, purchaseDate, referenceDate = new Date()) {
  const day = hobbyDay(referenceDate);
  const acquired = hobbyDay(purchaseDate);
  if (!valuation.owned || !acquired || !day || acquired > day) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(purchaseDate)) && acquired !== purchaseDate) return null;
  const days = 1 + (Date.parse(day) - Date.parse(acquired)) / 864e5;
  return { days, amount: valuation.original / days };
}

/** Snapshot in CNY, using the same valuation basis as dashboard and historical net worth. */
export function assetCenterSnapshot(state, referenceDate = new Date()) {
  const summary = totals(state, referenceDate);
  const accounts = state.accounts.map((item) => {
    const balance = currentBalanceAt(state, item.id, referenceDate);
    return { item, balance, cny: balance * rateFor(state, item.currency), isDebt: ["liability", "creditCard"].includes(item.kind) };
  });
  const possessions = state.possessions.map((item) => ({ item, ...possessionValuation(item, referenceDate) })).filter((row) => row.owned);
  for (const row of possessions) row.dailyCost = possessionDailyCost(row, row.item.purchaseDate, referenceDate);
  const obligations = reportingPlans(state,financeDay(referenceDate).slice(0,7)).filter((item) => item.isActive && item.kind !== "income" && (!item.totalTerms || Number(item.paidTerms || 0) < Number(item.totalTerms)) && (!item.startDate || !hobbyDay(item.startDate) || hobbyDay(item.startDate) <= hobbyDay(referenceDate)));
  const fixedMonthly = obligations.reduce((sum, item) => sum + Math.max(0, recurringMonthAmount(item,financeDay(referenceDate).slice(0,7))) * rateFor(state, account(state, item.cashAccountID)?.currency), 0);
  const sumDebt = (kind) => accounts.filter((row) => row.item.kind === kind).reduce((sum, row) => sum + Math.max(0, row.cny), 0);
  const grossAssets = summary.liquidAssets + summary.restrictedAssets + summary.fixedAssets;
  return { ...summary, accounts, possessions, obligations, grossAssets, fixedMonthly, coverageMonths: fixedMonthly > 0 ? Math.max(0, summary.liquidAssets) / fixedMonthly : null, longDebt: sumDebt("liability"), creditDebt: sumDebt("creditCard"), originalFixedAssets: possessions.reduce((sum, row) => sum + row.original, 0), valuedCount: possessions.filter((row) => row.hasValuation).length, unvaluedCount: possessions.filter((row) => !row.hasValuation).length };
}

export function totals(state, asOf = null) {
  const { timelines } = ledger(state);
  const asOfMs = asOf ? new Date(asOf).getTime() : MAX_DATE_MS;
  const balanceOf = (item) => balanceAt(timelines.get(item.id), Number.isFinite(asOfMs) ? asOfMs : MAX_DATE_MS) * rateFor(state, item.currency);
  const liquidAssets = state.accounts.filter((item) => item.kind === "cash")
    .reduce((sum, item) => sum + balanceOf(item), 0);
  const prepaidAssets = state.accounts.filter((item) => ["liability", "creditCard"].includes(item.kind)).reduce((sum, item) => sum + Math.max(0, -balanceOf(item)), 0);
  const restrictedAssets = state.accounts.filter((item) => item.kind === "restrictedAsset")
    .reduce((sum, item) => sum + balanceOf(item), 0) + prepaidAssets;
  const fixedAssets = state.possessions.reduce((sum, item) => sum + possessionValuation(item, asOf || new Date()).value, 0);
  const totalLiabilities = state.accounts
    .filter((item) => item.kind === "liability" || item.kind === "creditCard")
    .reduce((sum, item) => sum + Math.max(0, balanceOf(item)), 0);
  const assets = liquidAssets + restrictedAssets + fixedAssets;
  return {
    liquidAssets,
    restrictedAssets,
    prepaidAssets,
    fixedAssets,
    totalLiabilities,
    trueNetWorth: assets - totalLiabilities,
    totalDebtRatio: assets > 0 ? totalLiabilities / assets : 0,
  };
}

function nextMonthlyDate(day, referenceDate = new Date()) {
  const reference = new Date(referenceDate);
  const build = (year, month) => new Date(year, month, Math.min(day, new Date(year, month + 1, 0).getDate()), 9);
  let result = build(reference.getFullYear(), reference.getMonth());
  if (result < new Date(reference.getFullYear(), reference.getMonth(), reference.getDate(), 0)) result = build(reference.getFullYear(), reference.getMonth() + 1);
  return result;
}

/* ------------------------------------------------------------------------- *
 * 信用卡年费与账期引擎
 *
 * 两条周期都以「账单日」为锚点，而不是自然年：
 *   · 年费周期 = 发卡周年日（对齐到当月账单日），年费在周期结束时入账，
 *     由本周期内的消费决定是否减免 —— 与银行「刷满 N 笔免次年年费」一致。
 *   · 账单周期 = 上一个账单日 → 本期账单日，到期还款日 = 账单日之后第一个还款日。
 * 两个引擎都消费 buildLedger 产出的 cardActivity 时间线（正数消费、负数还款）。
 * ------------------------------------------------------------------------- */

/* -------------------------------------------------------------------------
 * 银行档案：从卡片填写的银行名 / 银行代码 / 卡名推断发卡行。
 * 只描述事实（id、全称、简称、缩写、别名），**不含任何颜色或图标**——
 * 那些属于表现层，由 app.js 的 BANK_CARD_THEMES 负责映射。
 * 这样 Swift 端将来复用同一份识别逻辑时不会被 Web 的视觉约定污染。
 * ------------------------------------------------------------------------- */
export const BANK_REGISTRY = [
  { id: "icbc", name: "中国工商银行", shortName: "工商银行", abbr: "ICBC", aliases: ["工行", "工商", "icbc"] },
  { id: "ccb", name: "中国建设银行", shortName: "建设银行", abbr: "CCB", aliases: ["建行", "建设", "ccb"] },
  { id: "abc", name: "中国农业银行", shortName: "农业银行", abbr: "ABC", aliases: ["农行", "农业", "abc"] },
  { id: "boc", name: "中国银行", shortName: "中国银行", abbr: "BOC", aliases: ["中行", "boc"] },
  { id: "bocom", name: "交通银行", shortName: "交通银行", abbr: "BOCOM", aliases: ["交行", "交通", "bocom", "bcm"] },
  { id: "cmb", name: "招商银行", shortName: "招商银行", abbr: "CMB", aliases: ["招行", "招商", "cmb"] },
  { id: "citic", name: "中信银行", shortName: "中信银行", abbr: "CITIC", aliases: ["中信", "citic", "cnbc"] },
  { id: "spdb", name: "上海浦东发展银行", shortName: "浦发银行", abbr: "SPDB", aliases: ["浦发", "spdb", "pufa"] },
  { id: "cib", name: "兴业银行", shortName: "兴业银行", abbr: "CIB", aliases: ["兴业", "cib"] },
  { id: "cmbc", name: "中国民生银行", shortName: "民生银行", abbr: "CMBC", aliases: ["民生", "cmbc"] },
  { id: "ceb", name: "中国光大银行", shortName: "光大银行", abbr: "CEB", aliases: ["光大", "ceb"] },
  { id: "pab", name: "平安银行", shortName: "平安银行", abbr: "PAB", aliases: ["平安", "pab", "pac"] },
  { id: "hxb", name: "华夏银行", shortName: "华夏银行", abbr: "HXB", aliases: ["华夏", "hxb"] },
  { id: "cgb", name: "广发银行", shortName: "广发银行", abbr: "CGB", aliases: ["广发", "广东发展", "cgb"] },
  { id: "psbc", name: "中国邮政储蓄银行", shortName: "邮储银行", abbr: "PSBC", aliases: ["邮储", "邮政储蓄", "psbc"] },
  { id: "bob", name: "北京银行", shortName: "北京银行", abbr: "BOB", aliases: ["北京银行", "bob"] },
  { id: "bosc", name: "上海银行", shortName: "上海银行", abbr: "BOSC", aliases: ["上海银行", "bosc"] },
  { id: "nbcb", name: "宁波银行", shortName: "宁波银行", abbr: "NBCB", aliases: ["宁波", "nbcb"] },
  { id: "jsbank", name: "江苏银行", shortName: "江苏银行", abbr: "JSBANK", aliases: ["江苏银行", "jsbank"] },
  { id: "hsbc", name: "汇丰银行", shortName: "汇丰银行", abbr: "HSBC", aliases: ["汇丰", "hsbc"] },
  { id: "scb", name: "渣打银行", shortName: "渣打银行", abbr: "SCB", aliases: ["渣打", "scb"] },
  { id: "citi", name: "花旗银行", shortName: "花旗银行", abbr: "CITI", aliases: ["花旗", "citi"] },
];

/**
 * 推断发卡行。按**最长别名**匹配：短别名（"工行"）容易在长名字里误命中，
 * 先命中最长的那条能把 "中国工商银行" 正确地归到 icbc 而不是别的行。
 * 匹配不到返回 null——调用方自行决定回退策略，不要在领域层编造银行。
 */
export function bankProfileOf(card) {
  const haystack = [card?.bankCode, card?.bankName, card?.name]
    .map((value) => String(value ?? "").trim())
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  if (!haystack) return null;
  let matched = null;
  let matchedLength = 0;
  for (const bank of BANK_REGISTRY) {
    for (const alias of [bank.name, bank.shortName, bank.abbr, ...bank.aliases]) {
      const key = String(alias).toLowerCase();
      if (key && haystack.includes(key) && key.length > matchedLength) {
        matched = bank;
        matchedLength = key.length;
      }
    }
  }
  return matched;
}

export function bankIDOf(card) {
  return bankProfileOf(card)?.id || "";
}

export const CREDIT_FEE_POLICIES = ["none", "lifetimeFree", "waiver", "hardFee"];
export const CREDIT_WAIVER_METHODS = ["transactions", "spend", "points"];
/** 循环信用日利率万分之五，按月计收复利。 */
export const CREDIT_DAILY_INTEREST_RATE = 0.0005;
/** 违约金 = 最低还款额未还部分 × 5%。 */
export const CREDIT_LATE_FEE_RATE = 0.05;
/** 信用额度内消费的最低还款比例。 */
export const CREDIT_MINIMUM_PAYMENT_RATE = 0.1;

export const FEE_POLICY_LABELS = { none: "无年费", lifetimeFree: "终身免年费", waiver: "达标免年费", hardFee: "刚性年费" };
export const WAIVER_METHOD_LABELS = { transactions: "按刷卡笔数", spend: "按消费金额", points: "按积分兑换" };

const FEE_POLICY_ALIASES = {
  无年费: "none",
  none: "none",
  终身免年费: "lifetimeFree",
  lifetimeFree: "lifetimeFree",
  刷免: "waiver",
  达标免年费: "waiver",
  waiver: "waiver",
  刚性年费: "hardFee",
  hardFee: "hardFee",
};

const WAIVER_ALIASES = {
  transactions: "transactions",
  按笔数: "transactions",
  spend: "spend",
  按金额: "spend",
  points: "points",
  按积分: "points",
};

/** 归一化年费政策，同时兼容旧的「无年费 / 刷免 / 刚性年费」中文取值。 */
export function feePolicyOf(card) {
  return FEE_POLICY_ALIASES[String(card?.annualFeePolicy ?? "none").trim()] || "none";
}

/** 归一化免年费达标方式，优先读 `waiver`，回退到旧的 `waiverType`。 */
export function waiverMethodOf(card) {
  const direct = WAIVER_ALIASES[String(card?.waiver ?? "").trim()];
  if (direct) return direct;
  return WAIVER_ALIASES[String(card?.waiverType ?? "").trim()] || "transactions";
}

/** 归一化达标门槛，优先读 `waiverThreshold`，回退到旧的 `waiverTarget`。 */
export function waiverThresholdOf(card) {
  return Math.max(0, optionalNumber(card?.waiverThreshold, optionalNumber(card?.waiverTarget, 0)));
}

export function isSupplementaryCard(card) {
  return card?.isSupplementary === true || Boolean(card?.parentCardID);
}

/**
 * 主附卡是否合并计算年费进度。国内多数发卡行按「同一账户」统计，
 * 所以只要卡片参与共享额度池就默认合并；没有额度池时该选项无实际作用。
 */
export function sharesWaiverProgressOf(card) {
  if (card?.sharesWaiverProgress !== undefined && card?.sharesWaiverProgress !== null) return Boolean(card.sharesWaiverProgress);
  return Boolean(card?.sharedLimitGroup) || isSupplementaryCard(card);
}

function daysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate();
}

function startOfDay(value) {
  const date = new Date(value);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** 构造某年某月某日的 09:00，日期超出当月天数时收敛到月末。 */
function monthlyDate(year, month, day, hour = 9) {
  const normalized = new Date(year, month, 1);
  const targetYear = normalized.getFullYear();
  const targetMonth = normalized.getMonth();
  return new Date(targetYear, targetMonth, Math.min(Math.max(1, Number(day) || 1), daysInMonth(targetYear, targetMonth)), hour, 0, 0, 0);
}

function addYears(date, count) {
  const year = date.getFullYear() + count;
  const month = date.getMonth();
  return new Date(year, month, Math.min(date.getDate(), daysInMonth(year, month)), date.getHours());
}

function wholeDaysBetween(from, to) {
  return Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / DAY);
}

/** 汇总一段区间内的刷卡笔数、消费金额与还款金额。 */
export function cardActivityInRange(activity, start, end) {
  const from = start ? start.getTime() : -Infinity;
  const to = end ? end.getTime() : Infinity;
  let spend = 0;
  let transactions = 0;
  let repayments = 0;
  for (const item of activity || []) {
    if (!item || item.time < from || item.time >= to) continue;
    if (Number(item.amount) > 0) {
      spend += Number(item.amount);
      transactions += 1;
    } else {
      repayments += -Number(item.amount);
    }
  }
  return { spend, transactions, repayments };
}

function annualFeeProgress(card, method, threshold, activity) {
  const pointsPerYuan = Math.max(0, optionalNumber(card?.pointsPerYuan, 0));
  const value = method === "spend" ? activity.spend : method === "points" ? activity.spend * pointsPerYuan : activity.transactions;
  const target = Math.max(0, threshold);
  return {
    method,
    value,
    target,
    ratio: target > 0 ? Math.min(1, value / target) : 1,
    remaining: target > 0 ? Math.max(0, target - value) : 0,
    met: target <= 0 || value >= target,
    unit: method === "transactions" ? "count" : "amount",
    spend: activity.spend,
    transactions: activity.transactions,
    repayments: activity.repayments,
  };
}

/**
 * 年费周期起点：开卡日对齐到当月账单日；若开卡日晚于当月账单日，
 * 则从下一个账单日起算（银行按账单周期记账）。
 */
function annualFeeAnchor(card) {
  const opened = card?.openedAt ? new Date(card.openedAt) : null;
  if (!opened || Number.isNaN(opened.getTime())) return null;
  const statementDay = Number(card.statementDay || 5);
  const sameMonth = monthlyDate(opened.getFullYear(), opened.getMonth(), statementDay);
  return sameMonth.getTime() < startOfDay(opened).getTime()
    ? monthlyDate(opened.getFullYear(), opened.getMonth() + 1, statementDay)
    : sameMonth;
}

/**
 * 当前年费周期快照。返回的 `progress` 描述「本周期内的消费」，
 * 它决定 `nextChargeDate`（本周期结束时）是否真的收取年费。
 */
export function annualFeeCycleOf(card, referenceDate = new Date(), activity = []) {
  const reference = new Date(referenceDate);
  const policy = feePolicyOf(card);
  const method = waiverMethodOf(card);
  const threshold = waiverThresholdOf(card);
  const amount = Math.max(0, optionalNumber(card?.annualFee, 0));
  // 中国银行业惯例：可减免的卡片默认首年免年费。
  const firstYearFree = card?.firstYearFree === undefined || card?.firstYearFree === null
    ? policy === "waiver"
    : Boolean(card.firstYearFree);
  const anchor = annualFeeAnchor(card);
  const empty = { spend: 0, transactions: 0, repayments: 0 };
  if (!anchor) {
    return {
      policy, method, threshold, amount, firstYearFree, index: 0,
      start: null, end: null, nextChargeDate: null, daysToNextCharge: null,
      progress: annualFeeProgress(card, method, threshold, empty),
      previousProgress: null, history: [],
      chargedAmount: 0, payableAmount: policy === "hardFee" ? amount : 0,
      waived: policy !== "hardFee" && policy !== "waiver",
      status: "unknown", label: "未设置开卡日期", requiresOpenedAt: true,
    };
  }
  let index = 0;
  while (addYears(anchor, index + 1).getTime() <= reference.getTime()) index += 1;
  const start = addYears(anchor, index);
  const end = addYears(anchor, index + 1);
  const elapsedEnd = reference.getTime() < end.getTime() ? reference : end;
  const progress = annualFeeProgress(card, method, threshold, cardActivityInRange(activity, start, elapsedEnd));

  // 第 k 个周期结束时应收的年费：首年由 firstYearFree 决定，
  // 之后由上一个周期的达标情况决定。
  const feeAmountForIndex = (cycleIndex) => {
    if (policy === "hardFee") return amount;
    if (policy !== "waiver") return 0;
    if (cycleIndex === 0) return firstYearFree ? 0 : amount;
    const window = cardActivityInRange(activity, addYears(anchor, cycleIndex - 1), addYears(anchor, cycleIndex));
    return annualFeeProgress(card, method, threshold, window).met ? 0 : amount;
  };

  const previousProgress = index > 0
    ? annualFeeProgress(card, method, threshold, cardActivityInRange(activity, addYears(anchor, index - 1), start))
    : null;

  let status;
  let label;
  if (policy === "none") { status = "none"; label = "无年费"; }
  else if (policy === "lifetimeFree") { status = "lifetime-free"; label = "终身免年费"; }
  else if (policy === "hardFee") { status = "hard"; label = "刚性年费，不可减免"; }
  else if (index === 0 && firstYearFree) { status = "first-year-free"; label = "首年免年费"; }
  else if (progress.met) { status = "met"; label = "本周期已达标，到期免年费"; }
  else { status = "pending"; label = "本周期未达标，下期将收取年费"; }

  const history = [];
  for (let cycleIndex = Math.max(0, index - 2); cycleIndex <= index; cycleIndex += 1) {
    const from = addYears(anchor, cycleIndex);
    const to = addYears(anchor, cycleIndex + 1);
    const fee = feeAmountForIndex(cycleIndex);
    history.push({ index: cycleIndex, start: from, end: to, amount: amount, chargedAmount: fee, waived: fee === 0, label: `${from.getFullYear()}–${to.getFullYear()}` });
  }

  const waived = status !== "hard" && status !== "pending";
  return {
    policy, method, threshold, amount, firstYearFree, index,
    start, end, nextChargeDate: end, daysToNextCharge: wholeDaysBetween(reference, end),
    progress, previousProgress, history,
    chargedAmount: feeAmountForIndex(index),
    payableAmount: waived ? 0 : amount,
    waived, status, label, requiresOpenedAt: false,
  };
}

/** 按「信用额度内消费 10% + 取现/分期/费用/超限全额」计算最低还款额。 */
export function minimumPaymentOf({ consumption = 0, cashAdvance = 0, installment = 0, previousUnpaid = 0, feesAndInterest = 0, overLimit = 0, consumptionRate = CREDIT_MINIMUM_PAYMENT_RATE } = {}) {
  const positive = (value) => Math.max(0, Number(value) || 0);
  return positive(consumption) * consumptionRate
    + positive(cashAdvance)
    + positive(installment)
    + positive(previousUnpaid)
    + positive(feesAndInterest)
    + positive(overLimit);
}

/** 循环利息：未全额还款时按日利率万分之五计息（按月计收复利）。 */
export function revolvingInterestOf(balance, days, dailyRate = CREDIT_DAILY_INTEREST_RATE) {
  return Math.max(0, Number(balance) || 0) * Math.max(0, Number(days) || 0) * Math.max(0, Number(dailyRate) || 0);
}

/** 违约金：最低还款额未还部分 × 5%。 */
export function lateFeeOf(minimumPayment, paidAmount = 0) {
  const unpaid = Math.max(0, (Number(minimumPayment) || 0) - (Number(paidAmount) || 0));
  return unpaid * CREDIT_LATE_FEE_RATE;
}

export function cardInstallmentAmounts(amount, terms) {
  const cents = Math.round(Number(amount) * 100);
  if (!Number.isInteger(terms) || terms < 2 || terms > 60 || !Number.isSafeInteger(cents) || cents < terms) return [];
  const base = Math.floor(cents / terms);
  const remainder = cents % terms;
  return Array.from({ length: terms }, (_, i) => (base + Number(i >= terms - remainder)) / 100);
}

// Keep card cutoffs aligned with the ledger's 09:00 China-time date entries,
// including on a server running in UTC. Clamp short months independently.
function cardCycleDate(year,month,day) {
  return new Date(Date.UTC(year,month,Math.min(Number(day),new Date(Date.UTC(year,month+1,0)).getUTCDate()),1));
}
function cardDay(value) {
  return new Date(new Date(value).getTime()+8*3600000);
}

export function estimatedInstallmentSchedule(card, time, amounts) {
  const { statementDay, dueDay } = card;
  if (![statementDay, dueDay].every(value => Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= 31)) return [];
  const purchase = cardDay(time);
  const year = purchase.getUTCFullYear();
  const first = purchase.getUTCMonth() + Number(cardCycleDate(year,purchase.getUTCMonth(),statementDay).getTime()<=time);
  return amounts.map((amount,index)=>{
    const month = first + index;
    const statement = cardCycleDate(year,month,statementDay);
    const sameMonthDue = cardCycleDate(year,month,dueDay);
    return {amount,statement,due:sameMonthDue>statement?sameMonthDue:cardCycleDate(year,month+1,dueDay)};
  });
}

export function cardPurchaseInstallment(state, item, reference = new Date()) {
  if (!item?.cardInstallmentTerms || item.entries.length !== 1) return null;
  const [line] = item.entries;
  const card = account(state, line.accountID);
  if (card?.kind !== "creditCard") return null;
  const amounts = cardInstallmentAmounts(line.monetaryDelta, item.cardInstallmentTerms);
  if (!amounts.length) return null;
  const schedule = estimatedInstallmentSchedule(card, Date.parse(item.occurredAt), amounts);
  const refunds = state.logs.filter(row=>row.kind==='purchaseRefund'&&row.refundOfID===item.id&&
    row.entries[0]?.accountID===card.id&&Date.parse(row.occurredAt)<=Number(reference)).sort((a,b)=>Date.parse(a.occurredAt)-Date.parse(b.occurredAt));
  for (const row of refunds) offsetDeferred(schedule,Date.parse(row.occurredAt),-row.entries[0].monetaryDelta);
  return {
    card, amounts, terms: amounts.length, total: Number(line.monetaryDelta), log: item, schedule,
    sameCardRefund:roundMoney(refunds.reduce((sum,row)=>sum-row.entries[0].monetaryDelta,0)),
  };
}

// A refund to the purchase card first reverses the last unbilled terms.
// Only the remainder offsets a billed amount. A refund to a different
// account has no effect on this card's billing schedule.
function offsetDeferred(schedule, time, refund, onOffset) {
  let left = Math.round(refund * 100);
  for (let i = schedule.length - 1; i >= 0 && left > 0; i--) {
    const row = schedule[i];
    if (row.statement.getTime() <= time) break;
    const cents = Math.round(row.amount * 100);
    const used = Math.min(cents, left);
    row.amount = (cents - used) / 100;
    left -= used;
    onOffset?.(row, used / 100);
  }
  return left / 100;
}

function installmentStatementActivity(card, activity, end, asOf=end) {
  let deferred = 0;
  const plans = new Map();
  const movements = [];
  for (const line of activity || []) {
    if (!line?.installmentTerms) continue;
    const amounts = cardInstallmentAmounts(line.amount, line.installmentTerms);
    const schedule = estimatedInstallmentSchedule(card, line.time, amounts);
    if (!schedule.length) continue;
    plans.set(line.sourceID || line, schedule);
    if (line.time < end) {
      for (const row of schedule) if (row.statement.getTime() > end) deferred += row.amount;
    }
  }
  for (const line of activity || []) {
    if (line.installmentTerms && plans.has(line.sourceID || line)) continue;
    const schedule = line.refundOfID && plans.get(line.refundOfID);
    if (!schedule || line.amount >= 0 || line.time > asOf) { movements.push(line); continue; }
    const credit = offsetDeferred(schedule, line.time, -line.amount, (row, used) => {
      if (line.time < end && row.statement.getTime() > end) deferred -= used;
    });
    if (credit) movements.push({...line, amount:-credit});
  }
  for (const schedule of plans.values()) for (const {amount,statement} of schedule) {
    if (amount) movements.push({time:statement.getTime()-1,amount,installment:true});
  }
  return { movements, deferred: roundMoney(deferred) };
}

/**
 * 本期账单快照。`statementDate` 是最近一个已经过去的账单日，
 * `dueDate` 是它的到期还款日，`remainingDays` 为负表示已经逾期。
 *
 * `balanceAtTime` 是可选的真实余额时间线读取器（毫秒 → 余额）。传入时
 * `statementAmount` 就是账单日当天出账的真实金额；不传则用「期初待还 +
 * 本周期净流量」估算，供没有账本上下文的调用方使用。
 */
export function cardStatementOf(card, referenceDate = new Date(), activity = [], balanceAtTime = null) {
  const reference = new Date(referenceDate);
  const statementDay = Number(card?.statementDay);
  const dueDay = Number(card?.dueDay);
  if(![statementDay,dueDay].every(day=>Number.isInteger(day)&&day>=1&&day<=31)){
    return {configured:false,statementDate:null,dueDate:null,dueAmount:0,statementAmount:0,minimumPayment:0,remainingDays:null,overdue:false,settled:false};
  }
  const wall=cardDay(reference);
  const year=wall.getUTCFullYear();
  let month=wall.getUTCMonth();
  if (cardCycleDate(year,month,statementDay)>reference) month--;
  const statementDate=cardCycleDate(year,month,statementDay);
  const cycleStart=cardCycleDate(year,month-1,statementDay);
  const sameMonthDue=cardCycleDate(year,month,dueDay);
  const dueDate=sameMonthDue>statementDate?sameMonthDue:cardCycleDate(year,month+1,dueDay);

  const { movements, deferred } = installmentStatementActivity(card, activity, statementDate.getTime(), reference.getTime());
  const billed = cardActivityInRange(movements, cycleStart, statementDate);
  // 账单日之后发生的消费进入下一期，还款则直接抵扣本期应还。
  const unbilled = cardActivityInRange(movements, statementDate, new Date(reference.getTime()+1));
  const statementAmount = balanceAtTime
    ? Math.max(0, roundMoney(balanceAtTime(statementDate.getTime()-1) - deferred))
    : Math.max(0, optionalNumber(card?.openingBalance, 0) + billed.spend - billed.repayments);
  const dueAmount = Math.max(0, roundMoney(statementAmount - unbilled.repayments));
  const billedPrincipal = movements.reduce((total, line) => line?.installment&&line.time>=cycleStart.getTime()&&line.time<statementDate.getTime()?total+line.amount:total,0);
  const installmentDue = Math.min(dueAmount, Math.max(0, billedPrincipal - unbilled.repayments));
  const gracePeriodDays = Math.round((dueDate-statementDate)/DAY);
  const remainingDays = Math.round((dueDate-Date.UTC(year,wall.getUTCMonth(),wall.getUTCDate(),1))/DAY);

  return {
    configured:true,
    statementDate,
    dueDate,
    cycleStart,
    cycleEnd: statementDate,
    cycleDays: wholeDaysBetween(cycleStart, statementDate),
    statementAmount,
    dueAmount,
    billedSpend: billed.spend,
    billedRepayments: billed.repayments,
    billedTransactions: billed.transactions,
    unbilledSpend: unbilled.spend,
    unbilledRepayments: unbilled.repayments,
    minimumPayment: roundMoney(minimumPaymentOf({ consumption: dueAmount - installmentDue, installment: installmentDue })),
    gracePeriodDays,
    maxInterestFreeDays: gracePeriodDays + daysInMonth(statementDate.getFullYear(), statementDate.getMonth()),
    daysSinceStatement: gracePeriodDays - remainingDays,
    remainingDays,
    overdue: remainingDays < 0 && dueAmount > 0,
    settled: dueAmount <= 0,
  };
}

export function creditSnapshots(state, referenceDate = new Date()) {
  const data = ledger(state);
  const reference = new Date(referenceDate);
  const balanceOf = (accountID) => balanceAt(data.timelines.get(accountID), MAX_DATE_MS);
  const ownActivity = (accountID) => data.cardActivity.get(accountID) || [];
  const cards = state.accounts.filter((item) => item.kind === "creditCard");
  const pools = new Map();
  cards.forEach((card) => {
    const groupID = creditPoolKey(state,card);
    if (!pools.has(groupID)) pools.set(groupID, []);
    pools.get(groupID).push(card);
  });
  return [...pools].map(([groupID, poolCards]) => {
    const limit = bankLimitCNY(state,poolCards);
    const used = roundMoney(poolCards.reduce((sum, item) => sum + Math.max(0, balanceOf(item.id)) * rateFor(state,item.currency), 0));
    // 主附卡共用额度时，附属卡消费同样计入主卡的年费达标进度。
    const mergedActivity = poolCards.flatMap((card) => ownActivity(card.id)).sort((a, b) => a.time - b.time);
    return { groupID, cards: poolCards, used, limit, remaining: Math.max(0, limit - used), usageRatio: limit > 0 ? Math.min(1, used / limit) : 0, mergedActivity };
  }).map(({ mergedActivity, ...pool }) => ({
    ...pool,
    cardSnapshots: pool.cards.map((card) => {
      const balance = Math.max(0, balanceOf(card.id));
      const activity = ownActivity(card.id);
      // 年费达标可合并主附卡；账单始终按卡自身流水出。
      const feeActivity = sharesWaiverProgressOf(card) ? mergedActivity : activity;
      const timeline = data.timelines.get(card.id);
      const annualFeeCycle = annualFeeCycleOf(card, reference, feeActivity);
      const statement = cardStatementOf(card, reference, activity, (timeMs) => balanceAt(timeline, timeMs));
      return {
        ...card,
        balance,
        poolKey: pool.groupID,
        poolSize: pool.cards.length,
        poolLimitCNY: pool.limit,
        poolLimit: roundMoney(pool.limit / rateFor(state,card.currency)),
        poolUsed: roundMoney(pool.used / rateFor(state,card.currency)),
        poolRemaining: roundMoney(pool.remaining / rateFor(state,card.currency)),
        usageRatio: pool.usageRatio,
        pooledFeeActivity: sharesWaiverProgressOf(card),
        annualFeeCycle,
        statement,
        statementDate: statement.statementDate,
        dueDate: statement.dueDate,
        // 扁平别名：年费进度类调用方不必解构 annualFeeCycle。
        annualSpend: annualFeeCycle.progress.spend,
        annualTransactions: annualFeeCycle.progress.transactions,
        waiverProgress: annualFeeCycle.progress.ratio,
      };
    }),
  }));
}

export function creditCardSnapshots(state, referenceDate = new Date()) {
  return creditSnapshots(state, referenceDate).flatMap((pool) => pool.cardSnapshots);
}

export function creditOverview(state, referenceDate = new Date()) {
  const pools = creditSnapshots(state, referenceDate);
  const cards = pools.flatMap((pool) => pool.cardSnapshots);
  const totalLimit = pools.reduce((sum, item) => sum + item.limit, 0);
  const used = pools.reduce((sum, item) => sum + item.used, 0);
  const atRisk = cards.filter((card) => Number(card.annualFeeCycle.payableAmount) > 0);
  return {
    cardCount: cards.length,
    poolCount: pools.length,
    totalLimit,
    used,
    remaining: roundMoney(pools.reduce((sum,pool) => sum + pool.remaining,0)),
    usageRatio: totalLimit > 0 ? Math.min(1, used / totalLimit) : 0,
    annualFeeTotal: roundMoney(cards.reduce((sum, card) => sum + Number(card.annualFeeCycle.amount || 0)*rateFor(state,card.currency), 0)),
    annualFeeAtRisk: roundMoney(atRisk.reduce((sum, card) => sum + Number(card.annualFeeCycle.payableAmount || 0)*rateFor(state,card.currency), 0)),
    annualFeeAtRiskCount: atRisk.length,
    minimumPaymentDue: roundMoney(cards.reduce((sum, card) => sum + card.statement.minimumPayment * rateFor(state,card.currency), 0)),
  };
}

/** 全部卡片的年费入账日程，按日期升序，供年费日历使用。 */
export function creditAnnualFeeSchedule(state, referenceDate = new Date(), limit = 12) {
  return creditCardSnapshots(state, referenceDate)
    .filter((card) => card.annualFeeCycle.nextChargeDate)
    .map((card) => ({
      cardID: card.id,
      cardName: card.name,
      bankName: card.bankName,
      date: card.annualFeeCycle.nextChargeDate,
      daysAhead: card.annualFeeCycle.daysToNextCharge,
      amount: card.annualFeeCycle.amount,
      payableAmount: card.annualFeeCycle.payableAmount,
      status: card.annualFeeCycle.status,
      label: card.annualFeeCycle.label,
      progress: card.annualFeeCycle.progress,
      policy: card.annualFeeCycle.policy,
      method: card.annualFeeCycle.method,
    }))
    .sort((a, b) => a.date - b.date)
    .slice(0, Math.max(1, limit));
}

/** 全部卡片的下一个到期还款日，按日期升序，供还款日历使用。 */
export function creditRepaymentSchedule(state, referenceDate = new Date(), limit = 12) {
  return creditCardSnapshots(state, referenceDate)
    // B-12: 零待还的卡不进还款日程——避免虚假待办。
    .filter((card) => Number(card.statement?.dueAmount || 0) > 0 || card.statement?.overdue)
    .map((card) => ({
      cardID: card.id,
      cardName: card.name,
      bankName: card.bankName,
      lastFour: card.lastFour,
      date: card.statement.dueDate,
      daysAhead: card.statement.remainingDays,
      statementDate: card.statement.statementDate,
      statementAmount: card.statement.statementAmount,
      dueAmount: card.statement.dueAmount,
      currency: card.currency || '人民币',
      minimumPayment: card.statement.minimumPayment,
      balance: card.balance,
      overdue: card.statement.overdue,
    }))
    .sort((a, b) => a.date - b.date)
    .slice(0, Math.max(1, limit));
}

/* -------------------------------------------------------------------------
 * 多卡管理
 *
 * 「总览」回答的是「现在怎么样」，「管理」回答的是「我该对哪张卡动手」。
 * 因此这里不按录入顺序平铺，而是先把每张卡折算成一组待办事项（issues），
 * 再由事项推导出一个唯一状态，最后按状态/银行分组、按需要优先处理的顺序排序。
 *
 * 真值在 creditCardSnapshots 上，这一层只做**归类与排序**，不新增事实。
 * ---------------------------------------------------------------------- */

/** 管理页可切换的排序。id 与 sort 参数一一对应。 */
export const CARD_PORTFOLIO_SORTS = [
  { id: "attention", label: "需要先处理的优先" },
  { id: "due", label: "还款日近的优先" },
  { id: "balance", label: "待还多的优先" },
  { id: "limit", label: "额度高的优先" },
  { id: "usage", label: "使用率高的优先" },
  { id: "bank", label: "按银行" },
];

/** 管理页的筛选维度，每个 id 对应一组「现在就要处理」的卡。 */
export const CARD_PORTFOLIO_FILTERS = [
  { id: "all", label: "全部" },
  { id: "attention", label: "需要处理" },
  { id: "due", label: "待还款" },
  { id: "tight", label: "额度吃紧" },
  { id: "fee", label: "年费风险" },
  { id: "incomplete", label: "资料待补" },
];

/** 卡片状态的显示与排序权重：越小越需要立刻处理。 */
export const CARD_STATUS_ORDER = {
  overdue: { weight: 0, label: "已逾期", tone: "red" },
  "due-soon": { weight: 1, label: "即将到期", tone: "amber" },
  incomplete: { weight: 2, label: "资料待补", tone: "blue" },
  "fee-risk": { weight: 3, label: "年费未达标", tone: "amber" },
  tight: { weight: 4, label: "额度吃紧", tone: "amber" },
  healthy: { weight: 5, label: "正常", tone: "green" },
};

/** 使用率超过这个比例就算「吃紧」——再刷就要碰到额度了。 */
export const CARD_TIGHT_USAGE = 0.8;

/**
 * 一张卡现在有哪些待办事项。
 * `blocking` 为 true 的是「不补就没法算账期/年费」的硬缺口，
 * 其余只是提醒。UI 上两者分开呈现，避免把「该还款」和「没填额度」混为一谈。
 */
export function cardIssuesOf(card) {
  const issues = [];
  const push = (id, label, tone, blocking = false) => issues.push({ id, label, tone, blocking });
  if (card.statement?.overdue) push("overdue", `已逾期 ${Math.abs(Number(card.statement.remainingDays || 0))} 天`, "red");
  else if (Number(card.statement?.dueAmount || 0) > 0 && Number(card.statement?.remainingDays ?? 99) <= 3) {
    push("due-soon", `${card.statement.remainingDays <= 0 ? "今天" : `${card.statement.remainingDays} 天后`}到期`, "amber");
  }
  if (Number(card.annualFeeCycle?.payableAmount || 0) > 0) push("fee", "年费未达标", "amber");
  if (Number(card.usageRatio || 0) >= CARD_TIGHT_USAGE) push("tight", `额度已用 ${Math.round(Number(card.usageRatio) * 100)}%`, "amber");
  if (!Number(card.poolLimit || card.creditLimit || 0) && !card.isSupplementary && !card.parentCardID) push("limit", "未设额度", "blue", true);
  if (!Number(card.statementDay || 0)) push("statementDay", "缺账单日", "blue", true);
  if (!Number(card.dueDay || 0)) push("dueDay", "缺还款日", "blue", true);
  if (!String(card.lastFour || "").trim()) push("lastFour", "缺卡号后四位", "blue", true);
  return issues;
}

/**
 * 由待办事项推导出唯一状态。
 * 顺序即优先级：钱已经逾期 > 三天内到期 > 资料缺失（算不出账期，什么都别谈）
 * > 年费没刷够 > 额度快用完。
 * 谈信用卡额度也要按这个顺序谈，别把「没填账单日」排在「已经逾期」前面。
 */
export function cardStatusOf(card, issues) {
  if (issues.some((item) => item.id === "overdue")) return "overdue";
  if (issues.some((item) => item.id === "due-soon")) return "due-soon";
  if (issues.some((item) => item.blocking)) return "incomplete";
  if (issues.some((item) => item.id === "fee")) return "fee-risk";
  if (issues.some((item) => item.id === "tight")) return "tight";
  return "healthy";
}

/**
 * 多卡管理视图的投影。
 *
 * options:
 *   filter — CARD_PORTFOLIO_FILTERS 的 id，默认 "all"
 *   sort   — CARD_PORTFOLIO_SORTS 的 id，默认 "attention"
 *   group  — "bank" | "status" | "none"，默认 "bank"
 *   query  — 按卡名 / 银行 / 后四位模糊匹配
 */
export function creditCardPortfolio(state, referenceDate = new Date(), options = {}) {
  const filter = CARD_PORTFOLIO_FILTERS.some((item) => item.id === options.filter) ? options.filter : "all";
  const sort = CARD_PORTFOLIO_SORTS.some((item) => item.id === options.sort) ? options.sort : "attention";
  const group = ["bank", "status", "none"].includes(options.group) ? options.group : "bank";
  const needle = String(options.query || "").trim().toLocaleLowerCase("zh-CN");

  const all = creditCardSnapshots(state, referenceDate).map((card) => {
    const issues = cardIssuesOf(card);
    const status = cardStatusOf(card, issues);
    const bank = bankProfileOf(card);
    return {
      ...card,
      issues,
      status,
      statusLabel: CARD_STATUS_ORDER[status].label,
      statusTone: CARD_STATUS_ORDER[status].tone,
      needsAttention: status !== "healthy",
      bankID: bank?.id || "",
      bankLabel: bank?.shortName || card.bankName || "未识别银行",
      usagePercent: Math.round(Number(card.usageRatio || 0) * 100),
    };
  });

  const matches = (card) => {
    if (!needle) return true;
    return [card.name, card.bankLabel, card.lastFour, card.cardTier].some((field) => String(field || "").toLocaleLowerCase("zh-CN").includes(needle));
  };
  const passes = (card) => {
    if (filter === "attention") return card.needsAttention;
    if (filter === "due") return card.balance > 0 || Number(card.statement?.dueAmount || 0) > 0;
    if (filter === "tight") return Number(card.usageRatio || 0) >= CARD_TIGHT_USAGE;
    if (filter === "fee") return Number(card.annualFeeCycle?.payableAmount || 0) > 0;
    if (filter === "incomplete") return card.issues.some((item) => item.blocking);
    return true;
  };
  const cards = all.filter((card) => passes(card) && matches(card));

  const comparators = {
    attention: (a, b) => CARD_STATUS_ORDER[a.status].weight - CARD_STATUS_ORDER[b.status].weight || Number(b.balance) - Number(a.balance),
    due: (a, b) => Number(a.statement?.remainingDays ?? 999) - Number(b.statement?.remainingDays ?? 999),
    balance: (a, b) => Number(b.balance) - Number(a.balance),
    limit: (a, b) => Number(b.poolLimitCNY || 0) - Number(a.poolLimitCNY || 0) || Number(b.creditLimit || 0) - Number(a.creditLimit || 0),
    usage: (a, b) => Number(b.usageRatio || 0) - Number(a.usageRatio || 0),
    bank: (a, b) => String(a.bankLabel).localeCompare(String(b.bankLabel), "zh-CN") || String(a.name).localeCompare(String(b.name), "zh-CN"),
  };
  cards.sort(comparators[sort]);

  // 分组键带前缀：银行名与状态名可能同名（例如某行就叫「正常」），混在一个 Map 里会撞车。
  const groupKeyOf = (card) => (group === "bank" ? `bank:${card.bankLabel}` : group === "status" ? `status:${card.status}` : "all:全部卡片");
  const buckets = new Map();
  cards.forEach((card) => {
    const key = groupKeyOf(card);
    if (!buckets.has(key)) buckets.set(key, { key, label: group === "bank" ? card.bankLabel : group === "status" ? CARD_STATUS_ORDER[card.status].label : "全部卡片", tone: group === "status" ? CARD_STATUS_ORDER[card.status].tone : "", weight: group === "status" ? CARD_STATUS_ORDER[card.status].weight : 0, cards: [] });
    buckets.get(key).cards.push(card);
  });
  const pooledLimit = rows => roundMoney([...new Map(rows.map(row => [row.poolKey,row.poolLimitCNY])).values()].reduce((sum,n) => sum+n,0));
  const groups = [...buckets.values()]
    .sort((a, b) => a.weight - b.weight || b.cards.length - a.cards.length || String(a.label).localeCompare(String(b.label), "zh-CN"))
    .map((bucket) => ({
      ...bucket,
      count: bucket.cards.length,
      // 分组内部沿用当前排序，切分组方式不该改变组内顺序。
      cards: [...bucket.cards].sort(comparators[sort]),
      limit: pooledLimit(bucket.cards),
      balance: roundMoney(bucket.cards.reduce((sum, item) => sum + Number(item.balance || 0), 0)),
    }));

  return {
    filter,
    sort,
    group,
    query: needle,
    cards,
    groups,
    total: all.length,
    summary: {
      count: all.length,
      filtered: cards.length,
      totalLimit: pooledLimit(all),
      totalBalance: roundMoney(all.reduce((sum, item) => sum + Number(item.balance || 0), 0)),
      attentionCount: all.filter((item) => item.needsAttention).length,
      dueCount: all.filter((item) => item.balance > 0 || Number(item.statement?.dueAmount || 0) > 0).length,
      tightCount: all.filter((item) => Number(item.usageRatio || 0) >= CARD_TIGHT_USAGE).length,
      feeCount: all.filter((item) => Number(item.annualFeeCycle?.payableAmount || 0) > 0).length,
      incompleteCount: all.filter((item) => item.issues.some((issue) => issue.blocking)).length,
      supplementaryCount: all.filter((item) => item.isSupplementary).length,
    },
    counts: {
      all: all.length,
      attention: all.filter((item) => item.needsAttention).length,
      due: all.filter((item) => item.balance > 0 || Number(item.statement?.dueAmount || 0) > 0).length,
      tight: all.filter((item) => Number(item.usageRatio || 0) >= CARD_TIGHT_USAGE).length,
      fee: all.filter((item) => Number(item.annualFeeCycle?.payableAmount || 0) > 0).length,
      incomplete: all.filter((item) => item.issues.some((issue) => issue.blocking)).length,
    },
  };
}

/* -------------------------------------------------------------------------
 * 用卡薅羊毛推荐
 *
 * 核心事实：一笔消费的免息期 = 刷卡日 → 这笔钱出账的那个账单日对应的还款日。
 * 账单周期是 [上一个账单日, 本期账单日)，所以**账单日刚过**时刷卡，
 * 这笔钱要等满一个周期才出账、再等 grace 天才还，免息期最长；
 * 越靠近下一个账单日刷卡，免息期越短。
 *
 * 多卡场景下每天挑免息期最长的那张，就自然形成了「轮换用卡」：
 * 谁的账单日刚过就刷谁。
 * ------------------------------------------------------------------------- */

/** 免息期占用资金的年化收益假设（货币基金量级），用来把「多免息 N 天」折算成钱。 */
export const DEFAULT_FREE_PERIOD_RATE = 0.02;

const PERK_WEEKDAY_HINTS = [["周一", 1], ["周二", 2], ["周三", 3], ["周四", 4], ["周五", 5], ["周六", 6], ["周日", 0]];
const PERK_WEEKEND_HINTS = ["周末", "双休"];

/**
 * 权益文案是否限定了星期。
 * 返回 true = 当天可用；false = 当天不可用；null = 文案没限定星期，每天都可用。
 */
function perkDayState(text, date) {
  const raw = String(text || "");
  const day = date.getDay();
  if (PERK_WEEKEND_HINTS.some((word) => raw.includes(word))) return day === 0 || day === 6;
  for (const [word, value] of PERK_WEEKDAY_HINTS) {
    if (raw.includes(word)) return day === value;
  }
  return null;
}

/**
 * 单卡在指定日期刷卡的账期归属：哪天出账、哪天还、免息多少天。
 * 返回 null = 这张卡缺账单日或还款日，算不出免息期（调用方应提示补全资料）。
 *
 * 账单日当天消费按「计入本期」处理——多数银行在账单日当天（或前一晚）
 * 就已经出账，这是最保守的估计；真要薅满免息期，就避开账单日当天。
 */
export function cardFreePeriodOf(card, spendDate) {
  const statementDay = Number(card?.statementDay || 0);
  const dueDay = Number(card?.dueDay || 0);
  if (!statementDay || !dueDay) return null;
  const day = startOfDay(spendDate);
  // 只有账单日**已经过去**才归到下一期；当天相等仍算本期。
  let statementDate = monthlyDate(day.getFullYear(), day.getMonth(), statementDay);
  if (statementDate.getTime() < day.getTime()) {
    statementDate = monthlyDate(day.getFullYear(), day.getMonth() + 1, statementDay);
  }
  let dueDate = monthlyDate(statementDate.getFullYear(), statementDate.getMonth(), dueDay);
  if (dueDate.getTime() <= statementDate.getTime()) {
    dueDate = monthlyDate(statementDate.getFullYear(), statementDate.getMonth() + 1, dueDay);
  }
  return {
    statementDate,
    dueDate,
    freeDays: wholeDaysBetween(day, dueDate),
    onStatementDay: wholeDaysBetween(day, statementDate) === 0,
  };
}

/** 近 90 天信用卡消费 ÷ 3，作为「月消费基数」的默认值。没有流水时返回 0。 */
function estimateMonthlyCardSpend(state, reference) {
  const data = ledger(state);
  const from = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate() - 90).getTime();
  let total = 0;
  for (const card of state.accounts) {
    if (card.kind !== "creditCard") continue;
    for (const item of data.cardActivity.get(card.id) || []) {
      if (item.time >= from && item.amount > 0) total += item.amount;
    }
  }
  return total / 3;
}

/**
 * 生成一份「这个月该怎么刷卡」的方案。
 *
 * @param options.days        覆盖天数（1–92），默认 30
 * @param options.annualRate  免息期资金的年化收益，默认 DEFAULT_FREE_PERIOD_RATE
 * @param options.monthlySpend 月消费基数，缺省时用近 3 个月信用卡消费均值
 */
/* ============ 用卡追踪 / 福利记分 / 组合健康（平台化扩展） ============ */

/**
 * 单卡用卡分析：近 N 个月的消费/笔数/还款、类别构成（近 90 天）、
 * 最近活跃与睡眠判定。数据全部来自 Universal Log，不新增状态。
 */
export function cardUsageAnalytics(state, cardID, referenceDate = new Date(), months = 6, cardOpenedAt = null) {
  const reference = new Date(referenceDate);
  const windowStart = new Date(reference.getFullYear(), reference.getMonth() - (months - 1), 1).getTime();
  const mixStart = reference.getTime() - 90 * 86_400_000;
  const buckets = [];
  for (let index = months - 1; index >= 0; index -= 1) {
    const start = new Date(reference.getFullYear(), reference.getMonth() - index, 1);
    buckets.push({ key: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}`, label: `${start.getMonth() + 1}月`, spend: 0, transactions: 0, repayments: 0 });
  }
  const bucketBy = new Map(buckets.map((item) => [item.key, item]));
  const categoryMix = new Map();
  let lastActiveAt = null;
  let totalSpend = 0;
  let totalTransactions = 0;

  for (const log of state.logs) {
    const time = Date.parse(log.occurredAt);
    if (Number.isNaN(time)) continue;
    let monthSpend = 0;
    for (const line of log.entries) {
      if (line.accountID !== cardID) continue;
      const delta = Number(line.monetaryDelta || 0);
      if (delta > 0) {
        monthSpend += delta;
        totalTransactions += 1;
      } else if (delta < 0 && time >= windowStart) {
        const bucket = bucketBy.get(log.monthKey || String(log.occurredAt).slice(0, 7));
        if (bucket) bucket.repayments += -delta;
      }
    }
    if (monthSpend <= 0) continue;
    lastActiveAt = Math.max(lastActiveAt ?? 0, time);
    if (time >= windowStart) {
      const bucket = bucketBy.get(log.monthKey || String(log.occurredAt).slice(0, 7));
      if (bucket) { bucket.spend += monthSpend; bucket.transactions += 1; }
    }
    if (time >= mixStart && ["expense", "fixedAssetPurchase"].includes(log.kind)) {
      const label = String(log.category || "其他");
      categoryMix.set(label, (categoryMix.get(label) || 0) + monthSpend);
    }
    totalSpend += monthSpend;
  }

  const activeMonths = buckets.filter((item) => item.spend > 0).length;
  const monthsSinceActive = lastActiveAt
    ? Math.max(0, (reference.getFullYear() * 12 + reference.getMonth()) - (new Date(lastActiveAt).getFullYear() * 12 + new Date(lastActiveAt).getMonth()))
    : Infinity;
  // 开卡不足 3 个月的新卡不应被判「睡眠」或「沉睡」（B-03）。
  const openedAtMs = cardOpenedAt ? Date.parse(cardOpenedAt) : NaN;
  const monthsSinceOpened = Number.isFinite(openedAtMs)
    ? Math.max(0, (reference.getFullYear() * 12 + reference.getMonth()) - (new Date(openedAtMs).getFullYear() * 12 + new Date(openedAtMs).getMonth()))
    : Infinity;
  // 没有 openedAt 的卡视为刚创建（isNewCard = true），不判睡眠/沉睡。
  const isNewCard = !cardOpenedAt || monthsSinceOpened < 3;
  const categories = [...categoryMix.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value).slice(0, 5);
  return {
    months: buckets,
    activeMonths,
    sleeping: !isNewCard && monthsSinceActive >= 3,
    dormant: !isNewCard && (!Number.isFinite(monthsSinceActive) ? true : monthsSinceActive >= 6),
    monthsSinceActive: Number.isFinite(monthsSinceActive) ? monthsSinceActive : null,
    lastActiveAt: lastActiveAt ? new Date(lastActiveAt).toISOString() : null,
    avgMonthlySpend: activeMonths ? totalSpend / Math.max(1, months) : 0,
    categories,
  };
}

/**
 * 单卡福利记分卡：这张卡的年费靠福利回本了吗？
 * 权益通过 linkedAccountID 关联到卡，使用量从 benefitRedemption 日志回溯，
 * 回收价值 = 本年已用次数 × 单次价值；回收率对比年费给出留卡建议。
 */
export function cardBenefitScorecard(state, card, referenceDate = new Date()) {
  const reference = new Date(referenceDate);
  const year=financeDay(reference).slice(0,4);
  const cardID = card.id;
  const linked = (state.benefits || []).filter((item) => item.linkedAccountID === cardID);
  const benefitByID = new Map(linked.map((item) => [item.id, item]));
  const usedThisYear = new Map();
  for (const log of state.logs) {
    if (log.kind !== "benefitRedemption") continue;
    const time = Date.parse(log.occurredAt);
    if (Number.isNaN(time)) continue;
    if(time>reference.getTime()||financeDay(time).slice(0,4)!==year)continue;
    for (const line of log.entries) {
      const benefit = line.benefitID && benefitByID.get(line.benefitID);
      if (!benefit) continue;
      const quantity = Math.abs(Number(line.quantityDelta || 0));
      if (quantity > 0) usedThisYear.set(benefit.id, (usedThisYear.get(benefit.id) || 0) + quantity);
    }
  }
  const rows = linked.map((benefit) => {
    const used = usedThisYear.get(benefit.id) || 0;
    const stock = benefitPeriod(benefit,referenceDate).expired?0:benefitQuantity(state,benefit.id,referenceDate);
    const unit = Number(benefit.unitValue || 0);
    return {
      id: benefit.id,
      name: benefit.name,
      category: benefit.category,
      used,
      stock,
      unitValue: unit,
      realizedValue: used * unit,
      stockValue: stock * unit,
      expiresAt: benefit.expiresAt || null,
    };
  });
  const realized = rows.reduce((sum, item) => sum + item.realizedValue, 0);
  const stockValue = rows.reduce((sum, item) => sum + item.stockValue, 0);
  const annualFee = Number(card.annualFee || 0);
  const recovery = annualFee > 0 ? realized / annualFee : null;
  const verdict = annualFee <= 0
    ? { label: "无年费卡", tone: "green", hint: "没有年费压力，福利用多少赚多少。" }
    : recovery >= 1
      ? { label: "已回本", tone: "green", hint: `福利价值已覆盖年费（${Math.round(recovery * 100)}%）。` }
      : recovery >= 0.6
        ? { label: "接近回本", tone: "amber", hint: `已回收 ${Math.round(recovery * 100)}%，规划下剩余额度。` }
        : rows.some((item) => item.used > 0)
          ? { label: "在回本路上", tone: "amber", hint: `已回收 ${Math.round((recovery || 0) * 100)}%，考虑换刷卡主力和使用权益。` }
          : { label: "福利未动", tone: "red", hint: "本年还没用过这张卡的权益，评估是否降级或销卡。" };
  return { rows, realized, stockValue, annualFee, recovery, verdict };
}

/**
 * 信用卡组合健康总评（0-100）：
 * 逾期 25 分 + 使用率 25 分 + 年费回收 20 分 + 活跃度 15 分 + 资料完备 15 分。
 */
export function portfolioHealthReport(state, referenceDate = new Date()) {
  const cards = state.accounts.filter((item) => item.kind === "creditCard");
  if (!cards.length) return { score: null, verdict: { label: "尚无卡片", tone: "muted" }, components: [] };
  const snapshots = creditCardSnapshots(state, referenceDate);
  const scorecards = snapshots.map((card) => cardBenefitScorecard(state, card, referenceDate));
  const analytics = snapshots.map((card) => cardUsageAnalytics(state, card.id, referenceDate, 6));

  const overdue = snapshots.filter((card) => card.statement?.overdue).length;
  const overdueScore = overdue === 0 ? 25 : overdue === 1 ? 10 : 0;

  const primary = [...new Map(snapshots.filter(card => card.poolLimit > 0).map(card => [card.poolKey,card])).values()];
  const avgUsage = primary.length ? primary.reduce((sum, card) => sum + Math.min(1, Number(card.usageRatio || 0)), 0) / primary.length : 0;
  const usageScore = Math.round(25 * (avgUsage <= 0.3 ? 1 : avgUsage >= 0.9 ? 0 : (0.9 - avgUsage) / 0.6));

  const withFee = scorecards.filter((item) => item.annualFee > 0);
  const avgRecovery = withFee.length ? withFee.reduce((sum, item) => sum + Math.min(1, item.recovery || 0), 0) / withFee.length : 1;
  const feeScore = Math.round(20 * avgRecovery);

  const sleeping = analytics.filter((item) => item.sleeping && !item.dormant).length;
  const dormant = analytics.filter((item) => item.dormant).length;
  const activeRatio = snapshots.length ? (snapshots.length - sleeping - dormant) / snapshots.length : 0;
  const activityScore = Math.round(15 * activeRatio) - dormant * 2;

  const complete = snapshots.filter((card) => !cardIssuesOf(card).some((item) => item.blocking)).length;
  const dataScore = Math.round(15 * complete / snapshots.length);

  const score = Math.max(0, Math.min(100, overdueScore + usageScore + feeScore + Math.max(0, activityScore) + dataScore));
  const verdict = overdue > 0
    ? { label: "需要抢救", tone: "red", hint: "有账单已逾期，先处理还款再看其他。" }
    : score >= 85
      ? { label: "非常健康", tone: "green", hint: "用卡结构良好，按节奏薅羊毛即可。" }
      : score >= 65
        ? { label: "基本健康", tone: "green", hint: "小问题不少，逐项处理能到优秀。" }
        : score >= 40
          ? { label: "需要关注", tone: "amber", hint: "使用率/回本/活跃度里有明显短板。" }
          : { label: "结构失衡", tone: "red", hint: "建议重整持卡结构：降级睡眠卡、聚焦回本卡。" };
  return {
    score,
    verdict,
    sleepingCount: sleeping,
    dormantCount: dormant,
    overdueCount: overdue,
    avgUsage,
    avgRecovery: withFee.length ? avgRecovery : null,
    components: [
      { id: "overdue", label: "还款纪律", score: overdueScore, max: 25, note: overdue ? `${overdue} 张逾期` : "全部按时" },
      { id: "usage", label: "额度使用", score: usageScore, max: 25, note: `平均使用率 ${Math.round(avgUsage * 100)}%` },
      { id: "fee", label: "年费回收", score: feeScore, max: 20, note: withFee.length ? `平均回收 ${Math.round(avgRecovery * 100)}%` : "无年费卡" },
      { id: "activity", label: "持卡活跃", score: Math.max(0, activityScore), max: 15, note: sleeping + dormant ? `${sleeping} 张睡眠 · ${dormant} 张沉睡` : "全部在用" },
      { id: "data", label: "资料完备", score: dataScore, max: 15, note: `${complete}/${snapshots.length} 张可算账期` },
    ],
  };
}

export function creditPerkPlan(state, referenceDate = new Date(), options = {}) {
  const days = Math.min(92, Math.max(1, Math.round(Number(options.days) || 30)));
  const annualRate = Number.isFinite(options.annualRate) ? Number(options.annualRate) : DEFAULT_FREE_PERIOD_RATE;
  const reference = startOfDay(referenceDate);
  const cards = creditCardSnapshots(state, reference);

  const usable = [];
  const incomplete = [];
  for (const card of cards) {
    if (Number(card.statementDay) > 0 && Number(card.dueDay) > 0) usable.push(card);
    else incomplete.push({ id: card.id, name: card.name, bankName: card.bankName || "" });
  }

  const monthlySpend = Number(options.monthlySpend) > 0
    ? Number(options.monthlySpend)
    : estimateMonthlyCardSpend(state, reference);

  const plans = [];
  let bestTotal = 0;
  let baselineTotal = 0;

  for (let offset = 0; offset < days; offset += 1) {
    const date = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate() + offset);
    const candidates = [];
    for (const card of usable) {
      const period = cardFreePeriodOf(card, date);
      if (!period) continue;
      const limit = Number(card.poolLimit || card.creditLimit || 0);
      const remaining = Number(card.poolRemaining || 0);
      // 没填额度的卡不因此被排除，只是不显示剩余额度。
      candidates.push({ card, period, room: limit > 0 ? remaining : Infinity });
    }
    const sorted = [...candidates].sort((a, b) => (b.period.freeDays - a.period.freeDays) || (b.room - a.room));
    const ranked = sorted.filter((item) => item.room > 0);
    const average = candidates.length
      ? candidates.reduce((sum, item) => sum + item.period.freeDays, 0) / candidates.length
      : 0;
    const best = ranked[0] || null;
    plans.push({
      date,
      weekIndex: Math.floor(offset / 7),
      best: best ? {
        cardID: best.card.id,
        cardName: best.card.name,
        bankName: best.card.bankName || "",
        bankCode: best.card.bankCode || "",
        lastFour: best.card.lastFour || "",
        freeDays: best.period.freeDays,
        statementDate: best.period.statementDate,
        dueDate: best.period.dueDate,
        room: Number.isFinite(best.room) ? best.room : null,
        dayPerks: (best.card.coreBenefits || []).filter((text) => perkDayState(text, date) === true),
        pointsPerYuan: Number(best.card.pointsPerYuan || 0),
      } : null,
      averageFreeDays: Math.round(average),
      // 有卡但全部没有可用额度 → 先还款再刷
      blocked: !best && candidates.length > 0,
      onStatementDay: Boolean(best?.period.onStatementDay),
    });
    if (best) bestTotal += best.period.freeDays;
    baselineTotal += average;
  }

  // 每卡的最佳刷卡窗口：账单日**次日**免息期最长（新周期第一天）。
  const windows = usable.map((card) => {
    const statementDay = Number(card.statementDay);
    let nextStatement = monthlyDate(reference.getFullYear(), reference.getMonth(), statementDay);
    if (nextStatement.getTime() < reference.getTime()) {
      nextStatement = monthlyDate(reference.getFullYear(), reference.getMonth() + 1, statementDay);
    }
    const bestDate = new Date(nextStatement.getFullYear(), nextStatement.getMonth(), nextStatement.getDate() + 1);
    const period = cardFreePeriodOf(card, bestDate);
    return {
      cardID: card.id,
      cardName: card.name,
      bankName: card.bankName || "",
      bankCode: card.bankCode || "",
      statementDay,
      dueDay: Number(card.dueDay),
      nextStatementDate: nextStatement,
      bestDate,
      maxFreeDays: period ? period.freeDays : 0,
      // 文案没限定星期的权益，放在窗口里提示（不属于某一天）
      alwaysPerks: (card.coreBenefits || []).filter((text) => perkDayState(text, bestDate) === null),
    };
  }).sort((a, b) => b.maxFreeDays - a.maxFreeDays);

  const covered = plans.filter((item) => item.best).length;
  const averageFreeDays = covered ? bestTotal / covered : 0;
  const baselineFreeDays = plans.length ? baselineTotal / plans.length : 0;
  const extraDays = Math.max(0, averageFreeDays - baselineFreeDays);

  return {
    days,
    reference,
    monthlySpend,
    annualRate,
    plans,
    windows,
    incomplete,
    averageFreeDays,
    baselineFreeDays,
    extraDays,
    // 只算免息期占用的资金收益，不猜权益折扣——猜出来的数字没有可信度。
    estimatedSaving: monthlySpend * (extraDays / 365) * annualRate,
    hasCards: cards.length > 0,
  };
}

function lineBaseAmount(state, line) {
  const currency = account(state, line.accountID)?.currency || "CNY";
  return Number(line.monetaryDelta || 0) * rateFor(state, currency);
}

export function spendingAmount(state, item) {
  if (!["expense", "fixedAssetPurchase", "commitmentTrigger"].includes(item.kind)) return 0;
  const { accountKind } = index(state);
  return item.entries.reduce((sum, line) => {
    const itemAccountKind = accountKind.get(line.accountID);
    const delta = lineBaseAmount(state, line);
    if ((itemAccountKind === "cash" || itemAccountKind === "restrictedAsset") && delta < 0) return sum - delta;
    if ((itemAccountKind === "liability" || itemAccountKind === "creditCard") && delta > 0) return sum + delta;
    return sum;
  }, 0);
}

/**
 * 收入口径的唯一事实源：income/payroll 加 income 型承诺触发，
 * 只计流入现金/受限资产的正分录。monthlyStats 与单条展示共用，
 * 改口径只改这里。
 */
export function incomeDeltaOf(item, accountKind, incomeCommitmentIDs, convert = (line) => Number(line.monetaryDelta || 0)) {
  if (item.kind === "commitmentTrigger") {
    if (!incomeCommitmentIDs.has(item.commitmentID)) return 0;
  } else if (!["income", "payroll"].includes(item.kind)) return 0;
  return item.entries.reduce((sum, line) => {
    const delta = convert(line);
    const targetKind = accountKind.get(line.accountID);
    return (targetKind === "cash" || targetKind === "restrictedAsset") && delta > 0 ? sum + delta : sum;
  }, 0);
}

export function incomeAmount(state, item) {
  const {accountKind,incomeCommitmentIDs}=index(state);
  return incomeDeltaOf(item, accountKind, incomeCommitmentIDs, (line) => lineBaseAmount(state, line));
}

// Transfers and card payments have an amount but no income/expense sign.
export function internalMovement(state,item){
  if(!['transfer','creditRepayment'].includes(item.kind))return null;
  const line=item.entries[0];
  const amount=Math.abs(Number(line?.monetaryDelta));
  if(!Number.isFinite(amount))return null;
  const currency=ledgerCurrency(account(state,line.accountID));
  return {amount,currency,base:roundMoney(amount*rateFor(state,currency))};
}

export function logDisplayAmount(state, item) {
  if (item.kind === "purchaseRefund") return refundAmount(state, item);
  const expense = spendingAmount(state, item);
  if (expense > 0) return -expense;
  const income = incomeAmount(state, item);
  if (income > 0) return income;
  return null;
}

export function refundAmount(state, item) {
  return item.kind === "purchaseRefund"
    ? item.entries.reduce((sum, line) => sum + Math.abs(lineBaseAmount(state, line)), 0)
    : 0;
}

export function purchaseRefundStatus(state, original) {
  if (original?.kind !== "expense" || original.entries.length !== 1) return null;
  const line = original.entries[0];
  const source = account(state, line.accountID);
  const paid = source?.kind === "creditCard" ? Number(line.monetaryDelta) : -Number(line.monetaryDelta);
  if (!["cash", "creditCard", "restrictedAsset"].includes(source?.kind) || !(paid > 0)) return null;
  const refunds = state.logs.filter(row => row.kind === "purchaseRefund" && row.refundOfID === original.id);
  const refunded = roundMoney(refunds.reduce((sum, row) => sum + Math.abs(Number(row.entries[0]?.monetaryDelta || 0)), 0));
  return { source, paid, refunds, refunded, remaining: Math.max(0, roundMoney(paid - refunded)) };
}

// Immutable ledger snapshots share one lazily built date index. A new array on
// edit/deletion or a changed length while importing invalidates it. No account
// totals are cached here, so currency/plan edits reuse dates but not amounts.
const dateIndexes=new WeakMap();
export function ledgerWindow(state,from,to){
  const logs=state.logs;
  if(!from&&!to)return logs.slice();
  return ledgerSpan(state,from,to).logs;
}

// Adjacent history supports a direct jump to the previous populated period.
export function ledgerSpan(state,from,to){
  const logs=state.logs;
  const start=from?Date.parse(from+'T00:00:00+08:00'):-Infinity;
  const stop=to?Date.parse(to+'T23:59:59.999+08:00')+1:Infinity;
  if(Number.isNaN(start)||Number.isNaN(stop))return {logs:[]};
  let data=dateIndexes.get(logs);
  if(!data||data.length!==logs.length){
    const rows=[];
    for(const item of logs){
      const time=Date.parse(item.occurredAt);
      if(Number.isFinite(time))rows.push({time,item});
    }
    rows.sort((a,b)=>a.time-b.time);
    data={rows,length:logs.length};dateIndexes.set(logs,data);
  }
  const {rows}=data;
  function lowerBound(time){
    let lo=0,hi=rows.length;
    while(lo<hi){const mid=(lo+hi)>>>1;if(rows[mid].time<time)lo=mid+1;else hi=mid;}
    return lo;
  }
  const result=[],begin=lowerBound(start),end=lowerBound(stop);
  for(let i=begin;i<end;i++)result.push(rows[i].item);
  return {logs:result,previous:rows[Math.min(begin,end)-1]?.item};
}

export function monthWindow(state,key){
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(key)||key<'1900-01')throw new ValidationError('请选择有效报表月份');
  const [y,m]=key.split('-').map(Number);
  return ledgerWindow(state,key+'-01',new Date(Date.UTC(y,m,0)).toISOString().slice(0,10));
}

const monthlyStatsCache = new WeakMap();

export function monthlyStats(state, referenceDate = new Date()) {
  const key=financeDay(referenceDate).slice(0,7),today=financeDay();
  const [year,month]=key.split('-').map(Number);
  if(!year||!(month>=1&&month<=12))throw new ValidationError('请选择有效报表月份');
  const cacheKey=key+'|'+today;
  const cached = monthlyStatsCache.get(state);
  if (cached && cached.key === cacheKey) return cached.value;
  // One pass over the month's logs collects income, spending, dining and
  // benefit value together instead of five separate scans per view render.
  const startMs = Date.UTC(year,month-1,1,-8);
  const endMs = Date.UTC(year,month,1,-8);
  const { accountKind } = index(state);
  const benefitValueByID = new Map(state.benefits.map((item) => [item.id, Number(item.unitValue || 0)]));
  const incomeCommitmentIDs = new Set((state.commitments || []).filter((item) => item.kind === "income").map((item) => item.id));
  let income = 0;
  let expense = 0;
  let refunded = 0;
  let diningExpense = 0;
  let benefitValueRedeemed = 0;
  for (const item of state.logs) {
    const time = Date.parse(item.occurredAt);
    if (Number.isNaN(time) || time < startMs || time >= endMs) continue;
    const kind = item.kind;
    income += incomeDeltaOf(item, accountKind, incomeCommitmentIDs, (line) => lineBaseAmount(state, line));
    if (kind === "purchaseRefund") {
      const amount = refundAmount(state, item);
      expense -= amount;
      refunded += amount;
      if (item.category === "餐饮") diningExpense -= amount;
    }
    if (kind === "expense" || kind === "fixedAssetPurchase" || kind === "commitmentTrigger") {
      let spending = 0;
      for (const line of item.entries) {
        const lineAccountKind = accountKind.get(line.accountID);
        const delta = lineBaseAmount(state, line);
        if ((lineAccountKind === "cash" || lineAccountKind === "restrictedAsset") && delta < 0) spending -= delta;
        else if ((lineAccountKind === "liability" || lineAccountKind === "creditCard") && delta > 0) spending += delta;
      }
      expense += spending;
      if (kind === "expense" && item.category === "餐饮") diningExpense += spending;
    }
    for (const line of item.entries) {
      if (line.benefitID && line.quantityDelta < 0) benefitValueRedeemed += Math.abs(line.quantityDelta) * (benefitValueByID.get(line.benefitID) || 0);
    }
  }
  const daysInMonth = new Date(Date.UTC(year,month,0)).getUTCDate();
  const cashTimelines = state.accounts.filter((item) => item.kind === "cash")
    .map((item) => ({ timeline: ledger(state).timelines.get(item.id), rate: rateFor(state, item.currency) }));
  const isCurrentMonth = today.startsWith(key);
  const measuredDays = isCurrentMonth ? Number(today.slice(8)) : daysInMonth;
  const dailyAvailableFunds = Array.from({ length: measuredDays }, (_, index) => {
    const endOfDay = new Date(startMs+(index+1)*86400000-1);
    return cashTimelines.reduce((sum, item) => sum + balanceAt(item.timeline, endOfDay.getTime()) * item.rate, 0);
  });
  const averageDailyAvailableFunds = dailyAvailableFunds.reduce((sum, value) => sum + value, 0) / measuredDays;
  const plannedDailySpend = Math.max(1, reportingPlans(state,key).filter((item) => item.isActive && item.kind !== "income").reduce((sum, item) => sum + recurringMonthAmount(item,key)*rateFor(state,account(state,item.cashAccountID)?.currency), 0) / daysInMonth + expense / Math.max(1, daysInMonth));
  const budget = (state.monthlyBudgets || []).find((item) => item.month === key) || { totalBudget: 0, diningBudget: 0, savingsGoal: 0 };
  const periodStatus = isCurrentMonth ? "current" : key < today.slice(0,7) ? "past" : "future";
  const remainingDays = isCurrentMonth ? Math.max(1, daysInMonth - Number(today.slice(8)) + 1) : daysInMonth;
  const remainingDiningBudget = Math.max(0, Number(budget.diningBudget || 0) - diningExpense);
  const categorySpending = {};
  for (const [label, value] of categorySpendingForMonth(state, key+'-15')) categorySpending[label] = value;
  const value = { income, expense, refunded: roundMoney(refunded), averageDailyAvailableFunds, budgetIndex: averageDailyAvailableFunds / plannedDailySpend, benefitValueRedeemed, budget, diningExpense, diningBudgetVariance: Number(budget.diningBudget || 0) - diningExpense, remainingDiningBudget, remainingDailyDiningBudget: remainingDiningBudget / remainingDays, averageDailyDiningExpense: diningExpense / daysInMonth, remainingDays, periodStatus, savingsProgress: Number(budget.savingsGoal || 0) > 0 ? Math.max(0, (income - expense) / budget.savingsGoal) : 0, categorySpending };
  monthlyStatsCache.set(state, { key: cacheKey, value });
  return value;
}

export function cashFlowSeries(state, referenceDate = new Date(), months = 6) {
  const end=financeDay(referenceDate).slice(0,7);
  if(!end)return [];
  const [year,month]=end.split('-').map(Number);
  const count=Math.min(24,Math.max(1,Math.floor(Number(months)||6)));
  const groups=new Map();
  for(let i=count-1;i>=0;i--){
    const key=new Date(Date.UTC(year,month-1-i,15)).toISOString().slice(0,7);
    groups.set(key,[]);
  }
  const start=Date.UTC(year,month-count,1,-8),stop=Date.UTC(year,month,1,-8);
  for(const item of state.logs){
    const at=Date.parse(item.occurredAt);
    if(at>=start&&at<stop)groups.get(financeDay(at).slice(0,7))?.push(item);
  }
  return Array.from(groups,([key,items])=>{
    const {income,expense,refunded,net}=summarizeLogs(state,items);
    return {key,label:Number(key.slice(5))+'月',income,expense,refunded,net};
  });
}

export function categorySpendingForMonth(state, referenceDate = new Date()) {
  const key=financeDay(referenceDate).slice(0,7);
  const [year,month]=key.split('-').map(Number);
  const report=rangeReport(state,key+'-01',new Date(Date.UTC(year,month,0)).toISOString().slice(0,10));
  return new Map(report.categories.map((item) => [item.label, item.value]));
}

/* -------------------------------------------------------------------------
 * 月度预算：把月收入拆成「储蓄 / 生活必需 / 额外娱乐」三份
 *
 * 设计取舍：
 * · **金额是真值，占比是派生**。存储只存金额，占比一律由 amount / income 现算。
 *   两个都存迟早会不一致，而没有单一真值就没法校验。
 * · 旧字段（totalBudget / diningBudget / savingsGoal）在写入时同步刷新，
 *   让既有的洞察报表不用改就能读到新预算。
 * ------------------------------------------------------------------------- */

export const BUDGET_ALLOCATIONS = [
  { id: "savings", label: "每月储蓄目标", hint: "存下来、不动用的部分" },
  { id: "essential", label: "生活必需开销", hint: "房租、餐饮、交通、水电等固定支出" },
  { id: "lifestyle", label: "额外娱乐支出", hint: "外食、购物、旅行等弹性支出" },
];

/** 内置建议比例，一键套用后仍可手动微调。 */
export const DEFAULT_BUDGET_RATIOS = { savings: 0.2, essential: 0.6, lifestyle: 0.2 };

// 以分为单位分配，取整尾差留在必需开销，避免建议比例本身超出计划收入。
export function suggestedBudget(income) {
  const cents=Math.round(roundMoney(income)*100);
  const savings=Math.round(cents*DEFAULT_BUDGET_RATIOS.savings);
  const lifestyle=Math.round(cents*DEFAULT_BUDGET_RATIOS.lifestyle);
  return {savings:savings/100,essential:(cents-savings-lifestyle)/100,lifestyle:lifestyle/100};
}

export function budgetCopySource(state,month){
  const key=monthKeyOf(month);
  if(!key)return null;
  return (state.monthlyBudgets||[]).reduce((best,row)=>{
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(row.month)||row.month>=key||!(row.income>0))return best;
    return !best||row.month>best.month?row:best;
  },null);
}

/**
 * 消费分类 → 预算归属。用于把真实流水汇总成每一项的「已用额」。
 * 没映射到的分类按 lifestyle 计（弹性支出兜底），避免漏算。
 */
export const BUDGET_CATEGORY_MAP = {
  生鲜买菜:"essential", 水电燃气:"essential", 通讯网络:"essential", 住房:"essential",
  居住: "essential", 餐饮: "essential", 交通: "essential", 医疗: "essential", 教育: "essential", 日用: "essential", 固定支出: "essential",
  数码: "lifestyle", 娱乐: "lifestyle", 其他: "lifestyle", 固定资产: "lifestyle",
};

export function budgetBucket(item){
  const category=spendingCategory(item);
  return Object.hasOwn(BUDGET_CATEGORY_MAP,category)?BUDGET_CATEGORY_MAP[category]:'lifestyle';
}

/** 金额统一保留两位小数，避免 0.1+0.2 这类浮点尾巴进入账本。 */
/** Arithmetic for the amount field, with normal precedence and no code evaluation. */
export function evaluateAmountExpression(raw) {
  const text = String(raw ?? "").replace(/\s/g, "");
  if (!text || text.length > 120 || /[^0-9.+*/-]/.test(text)) return NaN;
  let position = 0;
  const read = () => {
    const match = text.slice(position).match(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)/);
    if (!match) return NaN;
    position += match[0].length;
    return Number(match[0]);
  };
  let total = 0, term = read();
  while (position < text.length) {
    const operation = text[position++];
    const value = read();
    if (!Number.isFinite(value)) return NaN;
    if (operation === "*") term *= value;
    else if (operation === "/") { if (value === 0) return NaN; term /= value; }
    else if (operation === "+" || operation === "-") { total += term; term = operation === "+" ? value : -value; }
    else return NaN;
  }
  return Number.isFinite(total + term) ? total + term : NaN;
}

export function roundMoney(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 0;
  return Math.round((numeric + Number.EPSILON) * 100) / 100;
}

function monthKeyOf(value) {
  if (/^\d{4}-\d{2}$/.test(String(value || ""))) return String(value);
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function monthStartDate(key) {
  const [year, month] = String(key).split("-").map(Number);
  return new Date(year, month - 1, 15, 9);
}

/**
 * 某个月的预算方案：收入、三项的预算/已用/剩余/进度、结余与超分配判定。
 * 只读，不修改 state。
 */
const budgetActualCache=new WeakMap();
function budgetActuals(state,month){
  const cached=budgetActualCache.get(state);
  if(cached?.month===month&&cached.logs===state.logs&&cached.length===state.logs.length)return cached.value;
  const groups={essential:0,lifestyle:0};
  const stats=ledgerSummary(state,monthWindow(state,month),groups);
  // Preserve the report’s exact ledger totals. Rounding individual categories
  // first overstates or understates purchases in currencies with small units.
  const value={...stats,essential:roundMoney(groups.essential),lifestyle:roundMoney(groups.lifestyle)};
  budgetActualCache.set(state,{month,logs:state.logs,length:state.logs.length,value});
  return value;
}

export function monthlyBudgetPlan(state, month, draft = null) {
  const key = monthKeyOf(month);
  if (!key) throw new ValidationError("请选择预算月份");
  const saved = (state.monthlyBudgets || []).find((item) => item.month === key);
  const raw = draft || saved;
  const stats = budgetActuals(state,key);
  const income = roundMoney(raw?.income || 0);
  const spentOf = id => id==='savings'?Math.max(0,stats.net):stats[id];

  const items = BUDGET_ALLOCATIONS.map((definition) => {
    const amount = roundMoney(raw?.[definition.id] || 0);
    const spent = spentOf(definition.id);
    const isSavings = definition.id === "savings";
    const remaining = roundMoney(amount - spent);
    return {
      ...definition,
      amount,
      spent,
      remaining,
      progress: amount > 0 ? Math.max(0, Math.min(1, spent / amount)) : (!isSavings && income > 0 && spent > 0 ? 1 : 0),
      ratio: income > 0 ? amount / income : 0,
      over: !isSavings && income > 0 && spent > amount + 0.005,
      overBy: !isSavings && income > 0 ? roundMoney(Math.max(0, spent - amount)) : 0,
      achieved: isSavings && amount > 0 && spent >= amount - 0.005,
      exceeded: isSavings && amount > 0 && spent > amount + 0.005,
      exceededBy: isSavings && amount > 0 ? roundMoney(Math.max(0, spent - amount)) : 0,
    };
  });

  const allocated = roundMoney(items.reduce((sum, item) => sum + item.amount, 0));
  const spent = stats.expense;

  return {
    month: key,
    income,
    items,
    allocated,
    spent,
    actualIncome: roundMoney(stats.income),
    actualBalance: stats.net,
    refunded: stats.refunded,
    roundingDifference: roundMoney(spent-stats.essential-stats.lifestyle),
    savingsSaved: items.find((item) => item.id === "savings").spent,
    // 剩余可分配：收入减去三项已分配，负数说明超分配
    unallocated: roundMoney(income - allocated),
    // 结余：收入减去真实已花（储蓄那一项算存下来，不计消耗）
    balance: roundMoney(income - spent),
    overAllocated: income > 0 && allocated > income + 0.005,
    overBy: roundMoney(Math.max(0, allocated - income)),
    hasIncome: income > 0,
    exists: Boolean(saved),
    updatedAt: saved?.updatedAt || "",
  };
}

/** 上个月已配置的预算（金额），用于「复制上月」；没有就返回 null。 */
export function previousMonthBudget(state, month) {
  const key = monthKeyOf(month);
  if (!key) return null;
  const [year, monthNumber] = key.split("-").map(Number);
  const previous = new Date(year, monthNumber - 2, 15, 9);
  const previousKey = `${previous.getFullYear()}-${String(previous.getMonth() + 1).padStart(2, "0")}`;
  const raw = (state.monthlyBudgets || []).find((item) => item.month === previousKey);
  if (!raw || !Number(raw.income || 0)) return null;
  return {
    month: previousKey,
    income: roundMoney(raw.income),
    savings: roundMoney(raw.savings || 0),
    essential: roundMoney(raw.essential || 0),
    lifestyle: roundMoney(raw.lifestyle || 0),
  };
}

export function expenseBreakdown(state, referenceDate = new Date()) {
  const reference = new Date(referenceDate);
  const grouped = categorySpendingForMonth(state, reference);
  const ranked = [...grouped.entries()].filter(([, value]) => value > 0).map(([label, value]) => ({ id: label, label, value })).sort((a, b) => b.value - a.value);
  const top = ranked.slice(0, 2);
  const remainder = ranked.slice(2).reduce((sum, item) => sum + item.value, 0);
  const result = remainder > 0 ? [...top, { id: "other", label: "其他分类", value: remainder }] : top;
  const tones = ["red", "blue", "amber"];
  return (result.length ? result : [{ id: "empty", label: "暂无支出", value: 0 }]).map((item, index) => ({ ...item, tone: tones[index] || "amber" }));
}

export function financialHealth(state,summary=assetCenterSnapshot(state)) {
  const ratio = summary.totalDebtRatio;
  const activeCommitments=summary.obligations;
  const monthlyCommitment=summary.fixedMonthly;
  // B-04: 无固定责任档案时缺数据做覆盖判断；负现金也是明确的承压信号。
  if (summary.liquidAssets < 0) {
    return { level: "risk", label: "透支", score: 25, tip: "可动用资金为负——先核对账户余额或补录真实余额，再评估结构。" };
  }
  if (!activeCommitments.length) {
    return { level: "watch", label: "待评估", score: 50, tip: "尚未设置周期责任（房租/贷款等），建立后才能计算现金覆盖能力。" };
  }
  const liquidMonths = summary.liquidAssets / Math.max(1, monthlyCommitment);
  if (ratio <= 0.35 && liquidMonths >= 6) return { level: "healthy", label: "稳健", score: 86, tip: `流动资金能覆盖 ${liquidMonths.toFixed(1)} 个月固定承诺，结构较稳健。` };
  if (ratio <= 0.7 && liquidMonths >= 3) return { level: "watch", label: "需关注", score: 64, tip: `现金覆盖 ${liquidMonths.toFixed(1)} 个月，优先提高缓冲并控制高成本负债。` };
  return { level: "risk", label: "承压", score: 38, tip: "负债占比较高，建议先降低新增负债并保留必要现金。" };
}

export function annualCumulativeTax(taxableIncome) {
  const value = Math.max(0, Number(taxableIncome) || 0);
  const bracket = value <= 36_000 ? [0.03, 0]
    : value <= 144_000 ? [0.10, 2_520]
      : value <= 300_000 ? [0.20, 16_920]
        : value <= 420_000 ? [0.25, 31_920]
          : value <= 660_000 ? [0.30, 52_920]
            : value <= 960_000 ? [0.35, 85_920]
              : [0.45, 181_920];
  return Math.max(0, value * bracket[0] - bracket[1]);
}

export function calculatePayroll({ monthIndex, grossSalary, employeeSocialSecurity = 4_200, providentFund = 3_800, medicalInsurance = 620, standardDeduction = 5_000, specialAdditionalDeduction = 2_000, previousTaxableIncome = 0, previousTaxPaid = 0 }) {
  const deductions = employeeSocialSecurity + providentFund + medicalInsurance + standardDeduction + specialAdditionalDeduction;
  const monthTaxableIncome = Math.max(0, grossSalary - deductions);
  const cumulativeTaxableIncome = previousTaxableIncome + monthTaxableIncome;
  const taxDueThisMonth = Math.max(0, annualCumulativeTax(cumulativeTaxableIncome) - previousTaxPaid);
  return {
    monthIndex,
    monthTaxableIncome,
    cumulativeTaxableIncome,
    taxDueThisMonth,
    netCash: grossSalary - employeeSocialSecurity - providentFund - medicalInsurance - taxDueThisMonth,
    mandatorySavings: providentFund + medicalInsurance,
    employeeDeductions: deductions,
  };
}

function assertAmount(amount, label = "金额") {
  const value = Number(amount);
  if (!Number.isFinite(value) || value <= 0) throw new ValidationError(`${label}必须是大于 0 的数字`);
  if (value > 1e9) throw new ValidationError(`${label}超出合理范围（上限 10 亿）`);
  return value;
}

// The ledger carries both spendable credit and refundable security in one
// restricted asset. A deposit changes the split, never the expense budget.
export function mealCardSummary(state,card,month=financeDay().slice(0,7)){
  let deposit=0,pending=0,charged=0,spent=0,count=0;
  const history=[];
  for(const row of state.logs){
    const line=row.entries.find(e=>e.accountID===card.id);
    if(!line)continue;
    const delta=Number(line.monetaryDelta);
    const held=Number(row.mealDepositDelta||0);
    deposit+=held;
    pending+=Number(row.mealPending||0);
    const day=financeDay(row.occurredAt);
    const change=delta-held-Number(row.mealPending||0);
    if(day.slice(0,7)===month){
      if(row.kind==='expense'){spent-=delta;count++;}
      if(row.kind==='purchaseRefund')spent-=delta;
      if(row.kind==='transfer'&&delta>0)charged+=delta;
    }
    history.push({row,day,change,delta,held});
  }
  const total=roundMoney(currentBalance(state,card.id));
  return {total,deposit:roundMoney(deposit),pending:roundMoney(pending),available:roundMoney(total-deposit-pending),
    charged:roundMoney(charged),spent:roundMoney(spent),count,history};
}

// Check the entire affected timeline, including later purchases after a
// backdated edit or deletion. Aggregate within a day for date-only entries.
function verifyMealHistory(state,log){
  if(!log)return;
  for(const card of state.accounts.filter(a=>isMealCard(a)&&log.entries.some(e=>e.accountID===a.id))){
    let available=Number(card.openingBalance||0),held=0;
    const history=mealCardSummary(state,card).history.sort((a,b)=>a.day.localeCompare(b.day));
    for(let i=0;i<history.length;i++){
      available+=history[i].change;
      held+=history[i].held;
      if(history[i+1]?.day===history[i].day)continue;
      if(roundMoney(held)<0)throw new ValidationError('退还金额超过已确认押金');
      if(roundMoney(available)<0)throw new ValidationError(history[i].day+' 饭卡余额不足，请先核对充值和押金');
    }
  }
}

function mealTransfer(state,input,occurredAt){
  const amount=assertAmount(input.amount);
  const source=account(state,input.fromAccountID),destination=account(state,input.toAccountID);
  const incoming=isMealCard(destination);
  const card=incoming?destination:source,other=incoming?source:destination;
  if(!isMealCard(card)||card.archived||!mealFundingAccount(other))throw new ValidationError('请选择在用饭卡和人民币付款或退回账户');
  const deposit=Number(input.mealDeposit??0);
  if(!Number.isFinite(deposit)||deposit<0||deposit>amount||roundMoney(deposit)!==deposit||roundMoney(amount)!==amount)
    throw new ValidationError('金额最多两位小数，押金不能超过本次金额');
  const direction=incoming?1:-1;
  const action=deposit===amount?(incoming?'交押金':'退押金'):(incoming?'充值':'退余额');
  const transfer=log('transfer',String(input.title||'').trim()||card.name+' · '+action,occurredAt,[
    entry(other.id,(other.kind==='creditCard'?1:-1)*direction*amount,incoming?'充值付款':'退回原账户'),
    entry(card.id,direction*amount,action)
  ],'饭卡资金往来，不计收支',['transfer','饭卡']);
  transfer.mealCardID=card.id;
  if(deposit)transfer.mealDepositDelta=direction*deposit;
  return transfer;
}

function invalidRenewal(message){throw new ValidationError(message);}
export function applyLog(state, input) {
  const next = workingCopy(state);
  if (input.id && next.logs.some((item) => item.id === input.id)) return next;
  if(input.tripVisit!==undefined&&(input.kind!=='expense'||!input.tripID||input.importKey))invalidRenewal('请选择可登记开销的旅行');
  if(input.renewal&&(input.kind!=='expense'||input.mealCardID||input.importKey||input.cardInstallmentTerms))
    invalidRenewal('请使用单笔实际支出核对订阅');
  const duplicate=manualDuplicate(state,input);
  if(duplicate&&duplicate.snapshot!==input.confirmSeparate)throw new ValidationError(duplicate.payment?'同日已有相符的导入流水，请核对后再记账':'已有同日同名的周期流水，请先核对是否为另一笔交易');
  const occurredAt = input.occurredAt ? new Date(input.occurredAt) : new Date();
  if (Number.isNaN(occurredAt.getTime())) throw new ValidationError("日期格式无效");
  const title = String(input.title || "").trim();
  const autoHobby=!input.hobbyID&&['expense','fixedAssetPurchase'].includes(input.kind)&&!input.mealCardID
    ?hobbyAttribution(next.hobbies,[title,input.memo,input.purchaseText].filter(Boolean).join(' ')):null;
  const hobbyID = input.hobbyID ? String(input.hobbyID) : autoHobby?.hobbyID;
  if (hobbyID && !next.hobbies.some((hobby) => hobby.id === hobbyID)) throw new ValidationError("请选择有效的兴趣项目");
  let item;
  switch (input.kind) {
    case "purchaseRefund": {
      const original = next.logs.find(row => row.id === input.refundOfID);
      const basis = purchaseRefundStatus(next, original);
      if (!basis) throw new ValidationError("请选择有效的单账户消费原单");
      if (occurredAt < new Date(original.occurredAt)) throw new ValidationError("退款时间不能早于原消费");
      const amount = roundMoney(assertAmount(input.amount, "退款金额"));
      if (amount <= 0 || amount > basis.remaining) throw new ValidationError("退款金额超出原单可退金额");
      const target = account(next, input.accountID || basis.source.id);
      if (!ordinaryAccount(target) || target.archived || ledgerCurrency(target)!==ledgerCurrency(basis.source)) throw new ValidationError("请选择与原消费同币种的回款账户");
      const key = String(input.importKey || "").slice(0, 128);
      if (key && next.logs.some(row => row.importKey === key)) throw new ValidationError("该退款凭证已经入账");
      item = log("purchaseRefund", title || `退款 · ${original.title}`, occurredAt,
        [entry(target.id, target.kind === "creditCard" ? -amount : amount, "消费退款")],
        String(input.memo || "").trim().slice(0, 500));
      item.refundOfID = original.id;
      break;
    }
    case "expense": {
      const amount = assertAmount(input.amount);
      const target = account(next, input.accountID);
      if(isMealCard(target)){
        if(target.archived||roundMoney(amount)!==amount)throw new ValidationError('饭卡需在用，金额最多两位小数');
        item=log("expense",title||"食堂用餐",occurredAt,[entry(target.id,-amount,"饭卡消费")],"饭卡余额减少",["饭卡"]);
        item.mealCardID=target.id;
        break;
      }
      if (!purchaseAccount(target)||target.archived) throw new ValidationError("请选择现金、支付余额或信用卡账户");
      item = log("expense", title || "即时支出", occurredAt, [entry(target.id, target.kind === "creditCard" ? amount : -amount, "支出入账")], target.kind === "creditCard" ? "信用卡负债增加" : "现金账户减少", ["manual"]);
      break;
    }
    case "income": {
      const amount = assertAmount(input.amount);
      const target = account(next, input.accountID);
      if (!spendableCash(target)||target.archived) throw new ValidationError("收入必须入账到在用现金账户或支付余额");
      item = log("income", title || "收入入账", occurredAt, [entry(target.id, amount, "收入")], "现金流入", ["manual"]);
      break;
    }
    case "transfer": {
      const amount = assertAmount(input.amount);
      const source = account(next, input.fromAccountID);
      const destination = account(next, input.toAccountID);
      if(isMealCard(source)||isMealCard(destination)){
        item=mealTransfer(next,input,occurredAt);
        break;
      }
      if (!source || !destination || source.id === destination.id || !spendableCash(source) || !spendableCash(destination) || source.archived || destination.archived) throw new ValidationError("转账请选择两个不同的现金账户");
      if (ledgerCurrency(source)!==ledgerCurrency(destination)) throw new ValidationError("暂不支持跨币种转账，请选择相同币种的账户");
      item = log("transfer", title || "账户转账", occurredAt, [entry(source.id, -amount, "转出"), entry(destination.id, amount, "转入")], "资产内部重分类", ["transfer"]);
      break;
    }
    case "balanceAdjustment": {
      const target = account(next, input.accountID);
      if (!target) throw new ValidationError("请选择有效的校准账户");
      if(isMealCard(target))throw new ValidationError('请在支付方式的饭卡页登记充值、消费或退款，避免误改押金');
      if ((typeof input.actualBalance === "string" && !input.actualBalance.trim()) || input.actualBalance === undefined || input.actualBalance === null) throw new ValidationError("实际余额必须是有限数字");
      const actualBalance = Number(input.actualBalance);
      if (!Number.isFinite(actualBalance)) throw new ValidationError("实际余额必须是有限数字");
      const ledgerBalance = currentBalanceAt(next, target.id, occurredAt);
      const adjustment = actualBalance - ledgerBalance;
      item = log("balanceAdjustment", title || `${target.name}余额校准`, occurredAt, [entry(target.id, adjustment, "账面余额与实际余额差额")], `账面余额 ${ledgerBalance}，校准为 ${actualBalance}`, ["balance-adjustment"]);
      item.actualBalance = actualBalance;
      item.ledgerBalanceBefore = ledgerBalance;
      break;
    }
    case "creditRepayment": {
      const amount = assertAmount(input.amount);
      const source = account(next, input.fromAccountID);
      const card = account(next, input.creditAccountID);
      if (!spendableCash(source)||source.archived) throw new ValidationError("请选择用于还款的现金账户");
      if (!card || card.kind !== "creditCard" || card.archived) throw new ValidationError("请选择要还款的信用卡");
      if (ledgerCurrency(source)!==ledgerCurrency(card)) throw new ValidationError("还款账户与信用卡币种必须一致");
      if (amount > Math.max(0, currentBalance(next, card.id))) throw new ValidationError("还款金额不能超过当前待还金额");
      item = log("creditRepayment", title || `${card.name}还款`, occurredAt, [entry(source.id, -amount, "现金还款"), entry(card.id, -amount, "信用卡负债减少")], "资产与负债同时减少，不计入消费", ["credit-card", "repayment"]);
      break;
    }
    case "benefitRedemption": {
      const quantity = assertAmount(input.amount, "核销数量");
      const benefit = next.benefits.find((candidate) => candidate.id === input.benefitID);
      if (!benefit) throw new ValidationError("还没有录入任何权益，请先在生活权益建立档案");
      if (!Number.isInteger(quantity)) throw new ValidationError("核销次数必须为正整数");
      if (benefitPeriod(benefit,occurredAt).expired) throw new ValidationError("该权益已过期，不能核销");
      const available=redeemableBenefit(next,benefit,occurredAt);
      if (available<quantity)throw new ValidationError(`权益库存不足：本周期剩余 ${available} 次`);
      item = log("benefitRedemption", title || `${benefit.name}核销`, occurredAt, [benefitEntry(benefit.id, -quantity, "核销")], "非现金资产库存减少", ["benefit"]);
      break;
    }
    case "fixedAssetPurchase": {
      const amount = assertAmount(input.amount);
      const target = account(next, input.accountID);
      if (!purchaseAccount(target)||target.archived) throw new ValidationError("请选择在用的购入付款账户");
      if (!["人民币", "CNY"].includes(target.currency || "人民币")) throw new ValidationError("当前物品购置仅支持人民币付款账户");
      item = log("fixedAssetPurchase", title || "固定资产购买", occurredAt, [entry(target.id, target.kind==="creditCard"?amount:-amount, target.kind==="creditCard"?"信用卡购入":"现金支出")], "购买后进入物品清单并参与日均持有成本计算", ["fixed-asset"]);
      // B-15: 先确定最终日志 ID，possessions 的 sourceLogID 才能命中。
      if (input.id) item.id = input.id;
      next.possessions.push({ id: uuid(), name: title || "未命名物品", category: String(input.category || "一般物品"), purchaseStatus: "purchased", purchaseDate: occurredAt.toISOString(), purchasePrice: amount, platform: String(input.counterparty || "").trim(), memo: "", sourceLogID: item.id, hobbyID });
      break;
    }
    case "payroll": {
      const grossSalary = assertAmount(input.amount, "税前薪资");
      if (!account(next, "cmb_debit") || !account(next, "provident") || !account(next, "medical")) throw new ValidationError("薪资账户配置不完整");
      const monthIndex = occurredAt.getMonth() + 1;
      const payrollInputs = {
        employeeSocialSecurity: optionalNumber(input.employeeSocialSecurity, 4_200),
        providentFund: optionalNumber(input.providentFund, 3_800),
        medicalInsurance: optionalNumber(input.medicalInsurance, 620),
        standardDeduction: optionalNumber(input.standardDeduction, 5_000),
        specialAdditionalDeduction: optionalNumber(input.specialAdditionalDeduction, 2_000),
      };
      if (Object.values(payrollInputs).some((value) => value < 0)) throw new ValidationError("薪资扣除项不能小于 0");
      if (next.logs.some((candidate) => candidate.kind === "payroll" && String(candidate.occurredAt).slice(0, 7) === occurredAt.toISOString().slice(0, 7))) throw new ValidationError("该月份薪资已经入账");
      const result = calculatePayroll({
        monthIndex,
        grossSalary,
        ...payrollInputs,
        previousTaxableIncome: next.payrollYTDTaxableIncome,
        previousTaxPaid: next.payrollYTDTaxPaid,
      });
      next.payrollYTDTaxableIncome = result.cumulativeTaxableIncome;
      next.payrollYTDTaxPaid += result.taxDueThisMonth;
      item = log("payroll", title || `${monthIndex}月薪资拆分`, occurredAt, [
        entry("cmb_debit", result.netCash, "税后现金"),
        entry("provident", payrollInputs.providentFund, "个人公积金"),
        entry("medical", payrollInputs.medicalInsurance, "医保个人账户"),
      ], `年度累计预扣法：个税 ${Math.round(result.taxDueThisMonth)}，强制储蓄 ${Math.round(result.mandatorySavings)}`, ["salary", "tax"]);
      item.payrollSnapshot = { grossSalary, netCash: roundMoney(result.netCash), personalSocial: roundMoney(payrollInputs.employeeSocialSecurity + payrollInputs.medicalInsurance), providentFund: payrollInputs.providentFund, incomeTax: roundMoney(result.taxDueThisMonth), otherDeductions: 0, taxStatus: "estimated" };
      break;
    }
    case "commitmentTrigger": {
      const commitment = next.commitments.find((candidate) => candidate.id === input.commitmentID && candidate.isActive);
      if (!commitment) throw new ValidationError("请选择有效的周期承诺");
      if (commitment.totalTerms > 0 && Number(commitment.paidTerms || 0) >= commitment.totalTerms) throw new ValidationError("该周期承诺已全部完成");
      const period=recurrencePeriod(commitment,occurredAt);
      if (commitment.skippedPeriods?.includes(period)) throw new ValidationError('本期已暂缓，请先在周期收支中恢复');
      if(recurrenceRecorded(next,commitment,financeDay(occurredAt)))throw new ValidationError(recurrenceFrequency(commitment)==='weekly'?'该周期承诺本周已经记账':'该周期承诺本月已经记账');
      const on=financeDay(occurredAt);if(commitment.startDate&&on<financeDay(commitment.startDate)||commitment.endDate&&on>financeDay(commitment.endDate))throw new ValidationError('入账日期不在周期档案的有效期间');
      if(commitment.billingDelegate||duplicatePlan(next,commitment,periodOccurrence(commitment,on).due||on))
        throw new ValidationError('请先核对可能重复的月度安排');
      if(receiptReview(next,commitment,on))throw new ValidationError('本期有待核对的流水，请先在周期收支中核对');
      const actualAmount = input.amount !== undefined ? assertAmount(input.amount, "本期金额") : commitment.amount;
      const actualPrincipal = input.amount !== undefined ? Math.min(commitment.principalPart || 0, actualAmount) : commitment.principalPart;
      let paymentAccountID=commitment.cashAccountID;
      if(input.paymentAccountID){
        const payer=account(next,input.paymentAccountID);
        const scheduled=account(next,commitment.cashAccountID);
        if(commitment.kind==='income'||!payer||payer.archived||(payer.kind!=='cash'&&!isWalletBalanceAccount(payer))||!scheduled||ledgerCurrency(payer)!==ledgerCurrency(scheduled))throw new ValidationError('请选择同币种的实际付款账户');
        paymentAccountID=payer.id;
      }
      const entries = commitment.kind === "income"
        ? [entry(commitment.cashAccountID, actualAmount, "周期收入入账")]
        : [entry(paymentAccountID, -actualAmount, "现金流出")];
      if (commitment.kind === "debtService" && commitment.liabilityAccountID) entries.push(entry(commitment.liabilityAccountID, -actualPrincipal, "偿还本金，负债减少"));
      item = log("commitmentTrigger", title || commitment.name, occurredAt, entries, commitment.kind === "debtService" ? "负债类承诺：本金减少，利息作为成本" : commitment.kind === "income" ? "周期收入承诺：现金流按期入账" : "固定支出类承诺：仅影响现金流", [commitment.kind]);
      item.commitmentID = commitment.id;
      item.recurrencePeriod = period;
      item.hobbyID = hobbyID || commitment.hobbyID;
      // The commitment object is shared with the previous state snapshot, so
      // term progress is written by replacing the item instead of mutating it.
      const commitmentIndex = next.commitments.indexOf(commitment);
      const updatedCommitment = { ...commitment, paidTerms: Number(commitment.paidTerms || 0) + 1 };
      if (updatedCommitment.totalTerms > 0 && updatedCommitment.paidTerms >= updatedCommitment.totalTerms) updatedCommitment.isActive = false;
      if (commitmentIndex >= 0) next.commitments[commitmentIndex] = updatedCommitment;
      break;
    }
    default:
      throw new ValidationError("暂不支持此类日志");
  }
  if (input.cardInstallmentTerms !== undefined) {
    item = withCardTerms(next,item,input.cardInstallmentTerms);
  }
  if (input.tripID) {
    if(input.kind !== "expense" || !(next.trips || []).some(row=>row.id===input.tripID)) throw new ValidationError("请选择有效的旅行支出归属");
    item.tripID=input.tripID;
  }
  if (hobbyID) item.hobbyID = hobbyID;
  if(autoHobby)item.hobbyCostType=autoHobby.hobbyCostType;
  if (input.hobbyCostType && hobbyID && ["expense", "fixedAssetPurchase", "commitmentTrigger"].includes(item.kind)) {
    if (!Object.hasOwn(HOBBY_COST_TYPES, input.hobbyCostType)) throw new ValidationError("兴趣开销用途无效");
    item.hobbyCostType = input.hobbyCostType;
  }
  if (input.id) item.id = input.id;
  if (['expense','income'].includes(item.kind) && typeof input.memo==='string' && input.memo.trim())item.memo=input.memo.trim().slice(0,2000);
  if (input.importKey) item.importKey = String(input.importKey).slice(0, 128);
  if (Array.isArray(input.tags) && input.tags.length) item.tags = input.tags.map((tag) => String(tag).trim().slice(0, 24)).filter(Boolean).slice(0, 8);
  const defaultCategories = { income: "收入", transfer: "转账", balanceAdjustment: "余额校准", creditRepayment: "还款", benefitRedemption: "权益", fixedAssetPurchase: String(input.category || "数码"), commitmentTrigger: String(next.commitments.find((candidate) => candidate.id === input.commitmentID)?.category || "固定支出"), payroll: "工资" };
  item.category = input.kind === "income" ? String(input.incomeCategory || "收入").trim().slice(0,60) || "收入" : input.kind === "expense" ? String(input.transactionCategory || "其他") : (defaultCategories[input.kind] || "其他");
  if (item.kind === "purchaseRefund") item.category = next.logs.find(row => row.id === item.refundOfID).category || "退款";
  item.counterparty = String(input.counterparty ?? input.title ?? "").trim();
  item.monthKey = occurredAt.toISOString().slice(0, 7);
  if(item.mealCardID)item.category=item.kind==='transfer'?'饭卡往来':'餐饮';
  attachEntryVisit(next,item,input,invalidRenewal);
  insertLogSorted(next.logs, item);
  verifyMealHistory(next,item);
  if(item.mealCardID)return next;
  if(item.kind==='expense'){
    const match=gameSignal(item,next.games);
    if(match?.group==='ready'&&spendingAmount(next,item)>0)linkGamePayment(next,item,match);
  }
  if(item.kind==='expense'&&(!input.importKey||typeof input.purchaseText==='string'||input.linkPurchase===true)){
    const rule=matchingClassificationRule(next.importRules,item.counterparty,item.title,item.memo);
    if(rule?.link==='none'&&!input.renewal)item.noRenewalMatch=true;
    if(rule?.link==='none')item.noTripMatch=true;
    const linked=input.renewal?recordRenewal(state,next,item,input.renewal,invalidRenewal):
      linkExpensePurchase(next,item.id,{description:input.purchaseText,hint:input.purchaseHint,merchant:input.purchaseMerchant,rule:rule?.link});
    if(input.importKey)return linked;
    const periods=linked.commitments.some(row=>row.receiptMatching==='exact')?
      matchNewReceipts(linked,[linked.logs.find(log=>log.id===item.id)]):linked;
    const paid=input.renewal||!anyAutomaticBills(periods)?periods:
      matchNewRenewals(periods,[periods.logs.find(log=>log.id===item.id)]);
    return item.tripID||!automaticTickets(paid)?paid:matchTripReceipts(paid,new Set([item.id]));
  }
  if(item.kind==='income'&&!input.importKey)return matchNewReceipts(next,[item]);
  if(item.kind==='purchaseRefund')return reconcilePurchaseAutomation(recheckRenewal(next,null,item,invalidRenewal),next.logs.find(row=>row.id===item.refundOfID));
  return next;
}

const CNY_FORMATTER = new Intl.NumberFormat("zh-CN", { style: "currency", currency: "CNY", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const INTEGER_FORMATTER = new Intl.NumberFormat("zh-CN");
const EN_COMPACT_FORMATTER = new Intl.NumberFormat("en-US",{maximumFractionDigits:2});
const DECIMAL_FORMATTER = new Intl.NumberFormat("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat("zh-CN", { month: "numeric", day: "numeric", timeZone:"Asia/Shanghai" });

// The editor and the write path must agree on which entries represent one
// amount. Always work in the account currency, before dashboard conversion.
export function logAmountPolicy(state, item) {
  const locked = reason => ({reason});
  if (item.kind === 'payroll') return locked('工资包含实发、个税和社保分录，请在当月薪税中核对。');
  if (item.kind === 'balanceAdjustment') return locked('校准差额由当时的账面余额计算，请重新校准账户余额。');
  if (item.kind === 'benefitRedemption') return locked('核销记录按次数计算，没有现金金额。');
  const pair = ['transfer','creditRepayment'].includes(item.kind);
  if (item.kind === 'commitmentTrigger') {
    const plan = state.commitments.find(row => row.id === item.commitmentID);
    if (!plan || plan.kind === 'debtService') return locked('本期金额与还款计划相关，请在周期档案核对本金和利息。');
  } else if (!pair && !['expense','income','fixedAssetPurchase','purchaseRefund'].includes(item.kind)) {
    return locked('请在原业务页面核对这笔记录。');
  }
  const entries = item.entries || [];
  const amount = Math.abs(entries[0]?.monetaryDelta);
  const first = account(state, entries[0]?.accountID);
  if (entries.length !== (pair ? 2 : 1) || !amount || entries.some(line => {
    const target = account(state,line.accountID);
    return !target || ledgerCurrency(target) !== ledgerCurrency(first) || !Number.isFinite(line.monetaryDelta) ||
      Math.abs(line.monetaryDelta) !== amount || line.benefitID;
  })) return locked('这笔记录有特殊分录，无法按单一金额修改。');
  return {amount, currency:ledgerCurrency(first)};
}

// The same role and currency filters drive the editor and server validation.
// A card balance is debt: unlike a cash account, a purchase increases it.
export function ledgerCurrency(row) {
  const code=String(row?.currency||'人民币').trim().toUpperCase();
  return ({CNY:'人民币',USD:'美元',HKD:'港币',EUR:'欧元',JPY:'日元',GBP:'英镑'})[code]||code;
}
const spendableCash=row=>row?.kind==='cash'||isWalletBalanceAccount(row);
const purchaseAccount=row=>spendableCash(row)||row?.kind==='creditCard';
const ordinaryAccount=row=>purchaseAccount(row)||isMealCard(row);
const accountKeys=['accountID','fromAccountID','toAccountID','creditAccountID'];

export function logAccountFields(state,item){
  const lines=item.entries||[], plan=item.kind==='commitmentTrigger'&&state.commitments.find(p=>p.id===item.commitmentID);
  // Older loan payments can predate commitment IDs. The cash/liability
  // pair still identifies the funding leg unambiguously.
  const debt=plan?.kind==='debtService'||(!plan&&item.kind==='commitmentTrigger'&&lines.length===2&&
    account(state,lines[1].accountID)?.kind==='liability'&&lines[1].monetaryDelta<=0);
  if(!debt&&logAmountPolicy(state,item).reason)return [];
  if(debt&&(!lines[0]?.accountID||!(lines[0].monetaryDelta<0)||!spendableCash(account(state,lines[0].accountID))))return [];
  const field=(key,label,i,allowed)=>{
    const id=lines[i]?.accountID,original=account(state,id);
    const choices=state.accounts.filter(row=>row.id===id||(!row.archived&&allowed(row)&&ledgerCurrency(row)===ledgerCurrency(original)));
    return {key,label,i,id,choices};
  };
  if(item.kind==='creditRepayment'){
    const card=lines.findIndex(e=>account(state,e.accountID)?.kind==='creditCard');
    if(card<0||!spendableCash(account(state,lines[1-card].accountID)))return [];
    return [field('fromAccountID','还款资金账户',1-card,spendableCash),field('creditAccountID','还入信用卡',card,a=>a.kind==='creditCard')];
  }
  if(item.kind==='transfer'){
    const meal=lines.findIndex(e=>isMealCard(account(state,e.accountID)));
    if(meal>=0){
      if(lines[meal].accountID!==item.mealCardID)return [];
      const intoCard=lines[meal].monetaryDelta>0;
      return intoCard
        ?[field('fromAccountID','充值付款账户',1-meal,mealFundingAccount),field('toAccountID','充值饭卡',meal,isMealCard)]
        :[field('fromAccountID','退余额饭卡',meal,isMealCard),field('toAccountID','退回账户',1-meal,mealFundingAccount)];
    }
    const from=lines.findIndex(e=>e.monetaryDelta<0);
    if(from<0||!(lines[1-from].monetaryDelta>0))return [];
    return [field('fromAccountID','转出账户',from,spendableCash),field('toAccountID','转入账户',1-from,spendableCash)];
  }
  if(item.kind==='income'||plan?.kind==='income')return [field('accountID','收款账户',0,spendableCash)];
  if(item.kind==='purchaseRefund')return [field('accountID','退款到账账户',0,ordinaryAccount)];
  if(item.kind==='expense')return [field('accountID','付款账户',0,ordinaryAccount)];
  if(item.kind==='fixedAssetPurchase')return [field('accountID','购入付款账户',0,purchaseAccount)];
  if(plan||debt)return [field('accountID','本期付款账户',0,debt?spendableCash:purchaseAccount)];
  return [];
}

export function sameAccountRefunds(state,item){
  if(item.kind!=='expense'||item.entries?.length!==1)return [];
  return state.logs.filter(row=>row.kind==='purchaseRefund'&&row.refundOfID===item.id&&
    row.entries.length===1&&row.entries[0].accountID===item.entries[0].accountID);
}

function reassignEntry(state,line,to){
  const source=account(state,line.accountID),target=account(state,to);
  const reverse=(source.kind==='creditCard')!==(target.kind==='creditCard');
  return {...line,accountID:to,monetaryDelta:reverse?-line.monetaryDelta:line.monetaryDelta};
}

function withCardTerms(state,item,terms) {
  if (!['expense','fixedAssetPurchase'].includes(item.kind) || item.entries.length!==1 ||
      account(state,item.entries[0].accountID)?.kind!=='creditCard' || !(item.entries[0].monetaryDelta>0))
    throw new ValidationError('只有单笔信用卡消费或购入实物可以设置分期');
  if (!cardInstallmentAmounts(item.entries[0].monetaryDelta,terms).length)
    throw new ValidationError('信用卡分期需填写 2 至 60 的整数期数，且每期本金至少一分');
  return {...item,cardInstallmentTerms:terms};
}

function reviseLogAccounts(state,next,item,patch){
  const keys=accountKeys.filter(key=>Object.hasOwn(patch,key));
  const fields=logAccountFields(state,item);
  const result={...item,entries:[...item.entries]};
  for(const key of keys){
    const field=fields.find(f=>f.key===key);
    if(!field)throw new ValidationError('不能直接更换这笔记录的账户，请核对原业务');
    const target=field.choices.find(row=>row.id===patch[key]);
    if(!target)throw new ValidationError('请选择同币种、在用且适用于这笔记录的'+field.label);
    const line=item.entries[field.i];
    if(target.id===line.accountID)continue;
    const changed=reassignEntry(state,line,target.id);
    result.entries[field.i]=changed;
    const old=account(state,line.accountID);
    if(item.kind==='expense'){
      const credit=target.kind==='creditCard',meal=isMealCard(target);
      if(meal){
        result.mealCardID=target.id;
        result.category='餐饮';
      }else delete result.mealCardID;
      if(isMealCard(old)!==meal)result.tags=meal?[...new Set([...(item.tags||[]),'饭卡'])]:(item.tags||[]).filter(t=>t!=='饭卡');
      if(['信用卡负债增加','现金账户减少','饭卡余额减少'].includes(item.memo))
        result.memo=credit?'信用卡负债增加':meal?'饭卡余额减少':'现金账户减少';
      if(['饭卡消费','支出入账'].includes(line.note))changed.note=meal?'饭卡消费':'支出入账';
    }
    if(item.kind==='fixedAssetPurchase'&&['现金支出','信用卡购入'].includes(line.note))
      changed.note=target.kind==='creditCard'?'信用卡购入':'现金支出';
    if(item.kind==='creditRepayment'&&key==='creditAccountID'&&item.title===old.name+'还款')result.title=target.name+'还款';
    if(item.kind==='transfer'&&isMealCard(target)){
      result.mealCardID=target.id;
      if(item.title.startsWith(old.name+' · '))result.title=target.name+item.title.slice(old.name.length);
    }
    if(item.kind==='commitmentTrigger'&&['现金流出','信用卡支出'].includes(line.note))
      changed.note=target.kind==='creditCard'?'信用卡支出':'现金流出';
  }
  if(result.kind==='transfer'&&result.entries[0].accountID===result.entries[1].accountID)
    throw new ValidationError('转出和转入账户不能相同');
  if(Object.hasOwn(patch,'cancelInstallments')){
    if(patch.cancelInstallments!==true||!item.cardInstallmentTerms||Object.hasOwn(patch,'cardInstallmentTerms'))
      throw new ValidationError('请单独确认改为一次付清');
    delete result.cardInstallmentTerms;
  }
  if(result.cardInstallmentTerms&&account(state,result.entries[0].accountID)?.kind!=='creditCard')
    throw new ValidationError('改用非信用卡账户前，请确认取消本笔分期');
  if(patch.moveRefunds!==undefined){
    const same=sameAccountRefunds(state,item);
    const ids=new Map(same.map(row=>[row.id,logSnapshot(row)]));
    const target=result.entries[0].accountID;
    if(!same.length||!Array.isArray(patch.moveRefunds)||patch.moveRefunds.length!==same.length||
        !same.every(row=>patch.moveRefunds.includes(ids.get(row.id)))||target===item.entries[0].accountID)
      throw new ValidationError('关联退款已变化，请重新打开原消费并核对退款账户');
    next.logs=next.logs.map(row=>ids.has(row.id)?{...row,entries:[reassignEntry(state,row.entries[0],target)]}:row);
  }
  return result;
}

function finishLogEdit(state,next,previous,item){
  if(previous.statementReceipt&&(previous.kind!==item.kind||financeDay(previous.occurredAt)!==financeDay(item.occurredAt)||
    previous.entries[0].accountID!==item.entries[0].accountID||previous.entries[0].monetaryDelta!==item.entries[0].monetaryDelta))
    throw new ValidationError(isPaymentSource(previous)?'请先在流水详情中解除账单来源，再修改日期、金额或账户':previous.renewalReceipt?'请先在订阅核对中解除账单来源，再修改日期、金额或账户':'请先在周期收支中解除账单来源，再修改日期、金额或账户');
  // Validate the complete history of both the removed and newly added leg.
  verifyMealHistory(next,{entries:[...previous.entries,...item.entries]});
  if(item.kind==='creditRepayment'){
    const cardLine=row=>row.entries.find(e=>account(state,e.accountID)?.kind==='creditCard');
    const old=cardLine(previous),updated=cardLine(item);
    if(updated&&(old?.accountID!==updated.accountID||updated.monetaryDelta<old.monetaryDelta)){
      const available=currentBalance(state,updated.accountID)-(old?.accountID===updated.accountID?old.monetaryDelta:0);
      if(-updated.monetaryDelta>roundMoney(available))throw new ValidationError('还款金额不能超过所选信用卡待还金额');
    }
  }
  const source=previous.entries[0]?.accountID,target=item.entries[0]?.accountID;
  if(item.purchaseAutomation?.kind==='membership'&&source!==target){
    const id=item.purchaseAutomation.profileID;
    const latest=next.logs.find(log=>log.purchaseAutomation?.profileID===id);
    if(id&&latest?.id===item.id)next.memberships=next.memberships.map(row=>
      row.id===id&&row.purchaseOrigin==='expense'&&!row.autoRenew&&row.purchaseManagedDates!==false&&row.paymentAccountID===source
        ?{...row,paymentAccountID:target}:row);
  }
  const purchase=item.kind==='purchaseRefund'?next.logs.find(row=>row.id===item.refundOfID):item;
  const checked=reconcilePurchaseAutomation(recheckRenewal(recheckReceipt(next,previous,item),previous,item,invalidRenewal),purchase);
  if(previous.tripID&&previous.kind==='expense'&&item.kind!=='expense'){
    const cleared=dropTripExpenses(checked,new Map([[item.id,item]]),'converted');
    return {...cleared,logs:cleared.logs.map(l=>l.id===item.id?{...l,tripID:undefined}:l)};
  }
  return item.tripID?recheckTripLog(checked,checked.logs.find(l=>l.id===item.id),previous):checked;
}


function reviseLogAmount(state, item, raw) {
  const policy = logAmountPolicy(state, item);
  if (policy.reason) throw new ValidationError(policy.reason);
  if (!['string','number'].includes(typeof raw) || !/^\d+(?:\.\d{1,2})?$/.test(String(raw).trim()))
    throw new ValidationError('请输入有效金额，最多保留两位小数');
  const amount = assertAmount(raw);
  if (amount === policy.amount) return item;
  if (item.cardInstallmentTerms && !cardInstallmentAmounts(amount,item.cardInstallmentTerms).length)
    throw new ValidationError('分期金额过小，每期本金至少一分');
  if (Math.abs(item.mealDepositDelta || 0)+Math.abs(item.mealPending || 0) > amount) throw new ValidationError('金额不能小于本笔饭卡押金');
  if (item.kind === 'expense' && amount < (purchaseRefundStatus(state,item)?.refunded || 0))
    throw new ValidationError('消费金额不能低于已退金额，请先核对退款记录');
  if (item.kind === 'purchaseRefund') {
    const basis = purchaseRefundStatus(state,state.logs.find(row => row.id === item.refundOfID));
    if (!basis || amount > roundMoney(basis.paid - basis.refunded + policy.amount))
      throw new ValidationError('退款合计不能超过原消费金额');
  }
  // Preserve IDs, signs (including two negative legs of a card repayment),
  // import keys, attachments and links. Never mutate a shared state snapshot.
  const entries = item.entries.map(line => ({...line, monetaryDelta:Math.sign(line.monetaryDelta) * amount}));
  const corrected = {...item,entries};
  if (item.detachedPossessions?.length)
    corrected.detachedPossessions = item.detachedPossessions.map(row => ({...row,purchasePrice:amount}));
  return corrected;
}

export function updateLogMeta(state, id, patch = {}) {
  const next=workingCopy(state),index=next.logs.findIndex(row=>row.id===id);
  if(index<0)throw new ValidationError('未找到要编辑的日志');
  const previous=next.logs[index];
  const reassign=accountKeys.some(key=>Object.hasOwn(patch,key))||Object.hasOwn(patch,'moveRefunds')||Object.hasOwn(patch,'cancelInstallments');
  const moved=reassign?reviseLogAccounts(state,next,previous,patch):previous;
  const changeTerms=Object.hasOwn(patch,'cardInstallmentTerms');
  // Validate the final pair, even when both amount and number of terms changed.
  const basis=changeTerms?{...moved,cardInstallmentTerms:undefined}:moved;
  const corrected=Object.hasOwn(patch,'amount')?reviseLogAmount(state,basis,patch.amount):basis;
  const item=changeTerms?withCardTerms(state,corrected,patch.cardInstallmentTerms):corrected;
  const desired=patch.kind||item.kind;
  if(corrected!==basis){
    const linked=next.possessions.filter(row=>row.sourceLogID===id);
    if(linked.length>1)throw new ValidationError('一笔付款关联了多件实物，请先核对各自的购入价');
    if(linked.length)next.possessions=next.possessions.map(row=>row.sourceLogID===id?{...row,purchasePrice:Math.abs(item.entries[0].monetaryDelta)}:row);
  }
  if((reassign||changeTerms||Object.hasOwn(patch,'amount'))&&Object.keys(patch).every(key=>[...accountKeys,'amount','moveRefunds','cancelInstallments','cardInstallmentTerms'].includes(key))){
    next.logs[index]=item;
    if(item.category!==previous.category)next.logs=next.logs.map(row=>row.refundOfID===id?{...row,category:item.category}:row);
    return finishLogEdit(state,next,previous,item);
  }
  const title=String(patch.title??item.title).trim();if(!title)throw new ValidationError('标题不能为空');
  if(desired!==item.kind&&!['expense','fixedAssetPurchase'].every(k=>[item.kind,desired].includes(k)))throw new ValidationError('当前只支持普通支出与固资购买之间转换');
  const occurredAt=patch.occurredAt?optionalISODate(patch.occurredAt,'发生时间'):item.occurredAt;
  const changedDate=Date.parse(occurredAt)!==Date.parse(item.occurredAt);
  if(item.statementBatch&&item.commitmentID&&!item.periodMatch){
    const plan=state.commitments.find(c=>c.id===item.commitmentID);
    if(desired!==item.kind||changedDate&&(!plan||recurrencePeriod(plan,occurredAt)!==item.recurrencePeriod))throw new ValidationError("已关联周期计划的流水不能跨期或更改收支类型");
  }
  if (item.kind === 'purchaseRefund') {
    const original = next.logs.find(row => row.id === item.refundOfID);
    if (!original || Date.parse(occurredAt) < Date.parse(original.occurredAt)) throw new ValidationError('退款时间不能早于原消费');
    if (patch.category && patch.category !== item.category) throw new ValidationError('退款分类跟随原消费');
  }
  const linkedRefunds = next.logs.filter(row => row.refundOfID === id);
  if (linkedRefunds.length && (desired !== item.kind || linkedRefunds.some(row => Date.parse(row.occurredAt) < Date.parse(occurredAt)))) {
    throw new ValidationError("原消费的类型或日期与已登记退款冲突");
  }
  if(changedDate&&['balanceAdjustment','benefitRedemption'].includes(item.kind))throw new ValidationError('余额校准与权益核销涉及历史库存，请通过更正记录调整日期');
  if(changedDate&&item.kind==='payroll'&&financeDay(occurredAt).slice(0,7)!==financeDay(item.occurredAt).slice(0,7))throw new ValidationError('工资测算不能跨月移动，请在薪税页面更正对应月份');
  const attribution={};
  if(Object.hasOwn(patch,'hobbyID')){
    const hobbyID=patch.hobbyID?String(patch.hobbyID):undefined;
    if(hobbyID&&!next.hobbies.some(row=>row.id===hobbyID))throw new ValidationError('请选择有效的兴趣项目');
    if(hobbyID&&!['expense','fixedAssetPurchase','commitmentTrigger'].includes(desired))throw new ValidationError('只有支出记录可以关联兴趣');
    attribution.hobbyID=hobbyID;
  }
  if(Object.hasOwn(patch,'hobbyCostType')){
    const costType=String(patch.hobbyCostType||'');if(costType&&!Object.hasOwn(HOBBY_COST_TYPES,costType))throw new ValidationError('兴趣开销用途无效');attribution.hobbyCostType=costType||undefined;
  }
  let detached=item.detachedPossessions;
  const linked=next.possessions.filter(row=>row.sourceLogID===id);
  if(item.kind==='fixedAssetPurchase'&&desired==='expense'){
    detached=linked.map(row=>structuredClone(row));next.possessions=next.possessions.filter(row=>row.sourceLogID!==id);
  }
  if(item.kind==='expense'&&desired==='fixedAssetPurchase'){
    const line=item.entries.find(e=>e.accountID),target=next.accounts.find(a=>a.id===line?.accountID);
    if(!purchaseAccount(target)||ledgerCurrency(target)!=='人民币')throw new ValidationError('转为固资购买需使用人民币付款账户');
    const restored=linked.length?[]:detached?.length?detached:[{id:uuid(),name:title,category:String(patch.category||item.category||'一般物品'),purchaseStatus:'purchased',purchaseDate:occurredAt,purchasePrice:Math.abs(Number(line.monetaryDelta)),sourceLogID:id,hobbyID:attribution.hobbyID??item.hobbyID}];
    for(const row of restored){if(next.possessions.some(p=>p.id===row.id))throw new ValidationError('实物档案已存在，请先核对关联关系');next.possessions.push({...row,purchaseDate:occurredAt});}detached=undefined;
  }
  if(desired==='fixedAssetPurchase'){
    next.possessions=next.possessions.map(row=>{
      if(row.sourceLogID!==id)return row;
      if((row.valuations||[]).some(v=>financeDay(v.date)<financeDay(occurredAt)))throw new ValidationError('购买日期不能晚于已有估值日期，请先核对估值记录');
      return {...row,name:title,purchaseDate:occurredAt,category:String(patch.category??row.category),...(Object.hasOwn(attribution,'hobbyID')?{hobbyID:attribution.hobbyID}:{})};
    });
  }else if(Object.hasOwn(attribution,'hobbyID'))next.possessions=next.possessions.map(row=>row.sourceLogID===id?{...row,hobbyID:attribution.hobbyID}:row);
  const rawTags=patch.tags===undefined?item.tags||[]:Array.isArray(patch.tags)?patch.tags:String(patch.tags).split(/[、,，]/);
  const custom=rawTags.map(t=>String(t).trim()).filter(isRecordTag).slice(0,12);
  const system=(item.tags||[]).filter(t=>!isRecordTag(t)&&!(t==='fixed-asset'&&desired!=='fixedAssetPurchase'));
  if(desired==='fixedAssetPurchase'&&!system.includes('fixed-asset'))system.push('fixed-asset');
  let period=item.recurrencePeriod;
  if(item.kind==='commitmentTrigger'&&changedDate){const row=next.commitments.find(r=>r.id===item.commitmentID);if(row){const without={...next,logs:next.logs.filter(l=>l.id!==id)};if(recurrenceRecorded(without,row,financeDay(occurredAt)))throw new ValidationError('目标周期已经入账，不能重复');if(row.startDate&&financeDay(occurredAt)<financeDay(row.startDate)||row.endDate&&financeDay(occurredAt)>financeDay(row.endDate))throw new ValidationError('日期不在周期档案有效期间');period=recurrencePeriod(row,occurredAt);if(row.skippedPeriods?.includes(period))throw new ValidationError('目标周期已暂缓，请先恢复该期');}}
  next.logs[index]={...item,...attribution,kind:desired,title,occurredAt,monthKey:financeDay(occurredAt).slice(0,7),recurrencePeriod:period,detachedPossessions:detached,memo:String(patch.memo??item.memo??'').trim(),category:String(patch.category??item.category??'').trim()||item.category,counterparty:String(patch.counterparty??item.counterparty??'').trim(),tags:[...new Set([...system,...custom])]};
  if(item.mealCardID&&item.kind==='expense')next.logs[index].category='餐饮';
  if (linkedRefunds.length && next.logs[index].category !== previous.category) {
    const category = next.logs[index].category;
    next.logs = next.logs.map(row => row.refundOfID === id ? {...row, category} : row);
  }
  next.logs.sort((a,b)=>Date.parse(b.occurredAt)-Date.parse(a.occurredAt));
  return finishLogEdit(state,next,previous,next.logs.find(row=>row.id===id));
}

// A deleted row contains journal entries, not the input fields used by applyLog.
// Keep original IDs so refunds, purchases and import deduplication still work.
export function restoreLog(state, item) {
  if (!item || typeof item.id !== "string" || !item.id || !Number.isFinite(Date.parse(item.occurredAt)) ||
      typeof item.title !== "string" || !Array.isArray(item.entries) || !item.entries.length ||
      !["income","expense","fixedAssetPurchase","creditRepayment","transfer","purchaseRefund","balanceAdjustment","benefitRedemption"].includes(item.kind))
    throw new ValidationError("回收记录不完整或类型无法恢复");
  let next = workingCopy(state);
  next=restoreReceipt(next,item,message=>{throw new ValidationError(message);});
  if (next.logs.some(row => row.id === item.id || (item.importKey && row.importKey === item.importKey)))
    throw new ValidationError("这笔流水已在账本中，请勿重复恢复");
  for (const line of item.entries) {
    if (item.kind === "benefitRedemption") {
      if (!line?.benefitID || !next.benefits.some(row => row.id === line.benefitID) ||
          !Number.isFinite(line.quantityDelta) || line.quantityDelta >= 0 || line.accountID ||
          redeemableBenefit(next,next.benefits.find(row=>row.id===line.benefitID),item.occurredAt) < -line.quantityDelta)
        throw new ValidationError("原权益不存在或可核销数量不足");
    } else if (!line?.accountID || !account(next,line.accountID) || line.benefitID || !Number.isFinite(line.monetaryDelta)) {
      throw new ValidationError("原账户不存在或流水金额无效");
    }
  }
  if (item.hobbyID && !next.hobbies.some(row=>row.id===item.hobbyID)) throw new ValidationError("关联兴趣项目已移除");
  if (item.tripID && !next.trips?.some(row=>row.id===item.tripID)) throw new ValidationError("关联行程已移除");
  const original = item.kind === "purchaseRefund" && next.logs.find(row => row.id === item.refundOfID);
  if (item.kind === "purchaseRefund") {
    const basis = purchaseRefundStatus(next,original);
    const amount = Math.abs(item.entries[0].monetaryDelta);
    if (!basis || item.entries.length !== 1 || !amount || amount > basis.remaining || Date.parse(item.occurredAt)<Date.parse(original.occurredAt))
      throw new ValidationError("请先恢复原消费，并核对可退金额");
  }
  next.possessions = next.possessions.map(row => {
    if (row.removedSourceLogID !== item.id) return row;
    if (row.sourceLogID) throw new ValidationError('物品已关联其他流水，请先核对购买记录');
    const {removedSourceLogID, purchaseVoided, ...rest} = row;
    return {...rest,sourceLogID:item.id};
  });
  const profile = item.purchaseAutomation;
  if (profile?.kind === "possession" && profile.profileID) {
    const row = next.possessions.find(value=>value.id===profile.profileID);
    if (!row || (row.sourceLogID && row.sourceLogID!==item.id)) throw new ValidationError("物品档案已变更，请核对原购买记录");
    next.possessions = next.possessions.map(value=>value===row ? {...row,sourceLogID:item.id} : value);
  }
  insertLogSorted(next.logs,item);
  verifyMealHistory(next,item);
  return reconcilePurchaseAutomation(recheckRenewal(restoreTripExpense(next,item),null,item,invalidRenewal),original || item);
}

export function removeLog(state, id) {
  const next = workingCopy(state);
  const index = next.logs.findIndex((item) => item.id === id);
  if (index < 0) throw new ValidationError("未找到要删除的日志");
  const item = next.logs[index];
  if (next.logs.some(row => row.refundOfID === id)) throw new ValidationError("这笔消费关联了退款，请先核对并移除退款记录");
  if (item.kind === "payroll") throw new ValidationError("薪资入账参与年度累计个税计算，不能直接删除，请用新日志冲正");
  if(item.statementReceipt)throw new ValidationError(isPaymentSource(item)?'请先在流水详情中解除账单来源，再删除这条流水':item.renewalReceipt?'请先在订阅核对中解除账单来源，再删除这条流水':'请先在周期收支中解除账单来源，再删除这条流水');
  if (item.kind === "commitmentTrigger") throw new ValidationError("周期承诺入账推进了期数，不能直接删除，请在周期责任中调整");
  next.logs.splice(index, 1);
  // Keep the asset and its valuations for recovery, without counting deleted
  // purchases as holdings. Automated links have their own reconciler.
  next.possessions = next.possessions.map(row => {
    if (row.sourceLogID !== id || row.id === item.purchaseAutomation?.profileID) return row;
    const {sourceLogID, ...rest} = row;
    return {...rest,removedSourceLogID:id,purchaseVoided:'removed'};
  });
  verifyMealHistory(next,item);
  return reconcilePurchaseAutomation(recheckRenewal(recheckReceipt(dropTripExpenses(next,new Map([[id,item]])),item,null),item,null,invalidRenewal),item.refundOfID?next.logs.find(row=>row.id===item.refundOfID):item);
}

/**
 * Commitments flagged as auto-trigger whose due day has passed this month
 * without a recorded entry. The server scheduler applies these on boot and
 * every half hour so recurring charges land even when nobody opens the app.
 */
function shiftBillingDate(isoDate, cycle) {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return null;
  const step = cycle === "yearly" ? 12 : 1;
  const next = new Date(date.getFullYear(), date.getMonth() + step, date.getDate());
  return next.toISOString();
}

/**
 * Active auto-renew memberships whose billing date has already passed get
 * rolled forward (possibly several cycles) so the renewal prompts stay in
 * the future. Pure: returns the next state, or the same state untouched.
 */
export function advanceOverdueMemberships(state, today = new Date()) {
  let changed = false;
  let next = state;
  (state.memberships || []).forEach((item, index) => {
    if(item.billingAnchor||item.receiptRevision)return; // Preserve reviewed periods on legacy callers.
    if (item.status !== "active" || item.autoRenew !== true || !item.nextBillingDate || item.billingCycle==="unknown") return;
    let rolled = item.nextBillingDate;
    let guard = 0;
    while (new Date(rolled).getTime() < new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime() && guard < 60) {
      const shifted = shiftBillingDate(rolled, item.billingCycle);
      if (!shifted) break;
      rolled = shifted;
      guard += 1;
    }
    if (rolled !== item.nextBillingDate) {
      if (!changed) { next = { ...state, memberships: [...state.memberships] }; changed = true; }
      next.memberships[index] = { ...item, nextBillingDate: rolled };
    }
  });
  return next;
}

/** Skip only the selected calendar period. Other weeks, including history, are unchanged. */
export function deferCommitment(state, commitmentID, {day, resume = false} = {}) {
  const expectedDue = day;
  day ||= financeDay();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || financeDay(day+'T12:00:00+08:00') !== day) throw new ValidationError("暂缓日期无效");
  const next = workingCopy(state);
  const index = next.commitments.findIndex((item) => item.id === commitmentID);
  if (index < 0) throw new ValidationError("未找到该周期承诺");
  const item = next.commitments[index];
  if (item.isActive === false) throw new ValidationError("承诺已停用，无需暂缓");
  const {period,due} = periodOccurrence(item,day);
  const periods = new Set(item.skippedPeriods || []);
  if (resume ? !periods.has(period) : periods.has(period)) return state;
  if (resume) periods.delete(period);
  else {
    if (recurrenceRecorded(state,item,day)) throw new ValidationError("本期已经入账，请刷新账本后核对");
    if (item.totalTerms > 0 && item.paidTerms >= item.totalTerms) throw new ValidationError("已完成全部期数");
    if (!due || (expectedDue && due !== expectedDue)) throw new ValidationError("计划日期已变更，请刷新账本后再试");
    periods.add(period);
  }
  next.commitments[index] = { ...item, skippedPeriods: [...periods] };
  return next;
}

export function dueCommitmentTriggers(state, today = new Date()) {
  const day=financeDay(today);
  return (state.commitments||[]).filter(r=>r.isActive!==false&&r.autoTrigger===true).flatMap(row=>{
    const from=recurrenceFrequency(row)==='weekly'?addFinanceDays(day,-6):day.slice(0,7)+'-01';
    return pendingOccurrences(state,row,from,day).filter(on=>!duplicatePlan(state,row,on)&&!receiptReview(state,row,on)).map(on=>({commitmentID:row.id,occurredAt:on+'T09:00:00+08:00',title:row.name+'（自动入账）'}));
  });
}

/* ---------------- 账单 CSV 导入（微信 / 支付宝） ---------------- */

/** CSV cells plus their original line numbers (including blank and quoted lines). */
function parseCSVRecords(text) {
  const records = [];
  let row = [], field = "", inQuotes = false, line = 1, rowLine = 1;
  const finishRow = () => {
    row.push(field.replace(/\r$/, ""));
    if (row.some((cell) => cell.trim())) records.push({ cells: row, line: rowLine });
    row = [];
    field = "";
  };
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (inQuotes) {
      if (char === '"' && text[index + 1] === '"') { field += '"'; index += 1; }
      else if (char === '"') inQuotes = false;
      else field += char;
    } else if (char === '"') inQuotes = true;
    else if (char === ",") { row.push(field); field = ""; }
    else if (char === "\n") finishRow();
    else field += char;
    if (char === "\n") { line += 1; if (!inQuotes) rowLine = line; }
  }
  if (inQuotes) throw new ValidationError(`CSV 第 ${rowLine} 行的引号未闭合，请检查文件`);
  if (field.trim() || row.length) finishRow();
  return records;
}

export function parseCSV(text) {
  return parseCSVRecords(text).map((record) => record.cells);
}

// 按字段名称映射，避免两个平台列数不同导致方向、金额和交易号错位。
const STATEMENT_HEADERS = {
  table:tableColumns,
  wechat: { date: "交易时间", type: "交易类型", counterparty: "交易对方", description: "商品", direction: "收/支", amount: "金额", payment: "支付方式", status: "当前状态", transaction: "交易单号", merchant: "商户单号", note: "备注" },
  alipay: { date: "交易时间", type: "交易分类", counterparty: "交易对方", description: "商品说明", direction: "收/支", amount: "金额", payment: "收/付款方式", status: "交易状态", transaction: "交易订单号", merchant: "商家订单号", note: "备注" },
};

/** Detects WeChat/Alipay statement CSVs and returns normalized rows. */
export function parseStatementCSV(rawText) {
  return parseStatementTable(parseCSVRecords(rawText.replace(/^\uFEFF/, "")));
}

export function parseStatementTable(table) {
  const normalize = statementColumn;
  const headerIndex = table.findIndex(({ cells }) => {
    const names = cells.map(normalize);
    return names.includes("交易时间") && names.includes("金额");
  });
  if (headerIndex < 0) throw new ValidationError("账单里找不到表头行，请确认导出的是明细账单");
  const originalHeader=table[headerIndex].cells;
  const header = originalHeader.map(normalize);
  const englishTable=originalHeader.some(name=>/^amount \(cny\)$/i.test(name.trim()));
  if(englishTable&&!header.includes("流水编号"))throw new ValidationError("请选择有效的通用账单表头，至少包含交易时间、收/支、金额和流水编号。");
  // 仅用表头识别平台，商家名和备注里的「支付宝」「交易单号」不会干扰。
  // 单号列缺失时用「成对特征列」兜底：否则用户导出缺列只会看到「无法识别格式」，
  // 而真正的问题是缺了哪一列。
  const kind = header.includes("流水编号") ? "table" : header.includes("交易订单号") || (header.includes("交易分类") && header.includes("收/付款方式"))
    ? "alipay"
    : header.includes("交易单号") || (header.includes("交易类型") && header.includes("支付方式"))
      ? "wechat"
      : null;
  if (!kind) {
    // 表头已经是收支明细，只是认不出平台——多半是缺了单号列，直接说清楚。
    const hasAmountAndDirection = header.includes("交易时间") && header.includes("收/支");
    throw new ValidationError(hasAmountAndDirection
      ? "账单缺少必需的列：交易单号（微信）或交易订单号（支付宝），无法识别平台。请重新导出「明细账单」。"
      : "无法识别账单格式，请导出微信或支付宝的账单 CSV");
  }
  const columns = Object.fromEntries(Object.entries(STATEMENT_HEADERS[kind]).map(([key, name]) => [key, header.indexOf(name)]));
  // 缺哪一列要说清楚：用户看到「缺少 交易单号」才知道自己导出的不是明细账单。
  const missing = ["date", "direction", "amount", "transaction"]
    .filter((key) => columns[key] < 0)
    .map((key) => STATEMENT_HEADERS[kind][key]);
  if (missing.length) {
    if(kind==="table")throw new ValidationError("请选择有效的通用账单表头，至少包含交易时间、收/支、金额和流水编号。");
    throw new ValidationError(`账单缺少必需的列：${missing.join("、")}。请在${kind === "wechat" ? "微信" : "支付宝"}里导出「明细账单」而不是汇总账单。`);
  }
  if(Object.values(STATEMENT_HEADERS[kind]).some(k=>header.filter(v=>v===k).length>1))throw new ValidationError("表头存在重复列，请检查原文件");
  const rows = [], errors = [], ignored = [];
  let excluded = 0;
  let needsReview = 0;
  for (const { cells, line } of table.slice(headerIndex + 1)) {
    const cell = (key) => columns[key] >= 0 ? String(cells[columns[key]] || "").trim() : "";
    const direction = kind==="table"?tableDirection(cell("direction")):cell("direction");
    const occurredAt = cell("date");
    const status = cell("status"), type = cell("type");
    const skip=(reason,review=false)=>{
      excluded++;
      if(review)needsReview++;
      ignored.push({row:line,reason,review,date:occurredAt,party:cell("counterparty"),amount:cell("amount"),type});
    };
    if (!["收入", "支出"].includes(direction)) {
      if (["不计收支","/","中性交易"].includes(direction))skip("不计收支 · "+(type||status||"资金往来"),/退款|偿还|还款|转账|提现/.test(type+status));
      else if(kind==="table"||cell("transaction")||cell("amount"))errors.push({row:line,reason:"收/支需填写收入或支出"});
      continue;
    }
    // Keep refunds and funding movements out of the ordinary income/expense
    // importer until their original transaction and accounts can be verified.
    const reconciliation = kind==="table" ? /退款|转账|还款|提现|\b(?:refunds?|transfers?|repayments?|withdrawals?)\b/i.test(type) : kind === "alipay"
      ? ["退款", "账户存取", "投资理财", "信用借还", "转账红包"].includes(type) || /退款|还款/.test(status)
      : /退款|提现|零钱通转|充值|还款|借款/.test(type) || /退款/.test(status) || type === "转账";
    if (reconciliation) { skip("需与原单或转出账户核对 · "+(type||status),true);continue; }
    const accepted = kind === "alipay"
      ? ["交易成功", "支付成功", "等待对方收货", "等待确认收货", "充值成功", "代付成功"]
      : ["支付成功", "已存入零钱", "已转入零钱通", "已收款"];
    if (status && !accepted.includes(status)) { skip("交易状态 · "+status);continue; }
    // 金额：去掉货币符号/千分位，负号一并去掉——方向由「收/支」列决定，与金额正负无关。
    const amountText = cell("amount").replace(/[¥￥\s]/g, "");
    const amount = Math.abs(Number(amountText.replace(/,/g,"")));
    if (kind!=="table"&&/^[-+]?0+(?:\.0+)?$/.test(amountText)){skip("零元订单 · 请核对合并付款或优惠",true);continue;}
    // 时间：官方导出是 2026-01-05 12:30:00，历史版本出现过 / 分隔和中文年月日。
    // 归一后必须补前导零再拼 ISO——`2026-1-5T12:30` 不是合法 ISO，Date.parse 会得到 NaN。
    const normalized = occurredAt
      .replace(/年|月/g, "-")
      .replace(/日/g, "")
      .replace(/\//g, "-")
      .replace(/\s+/g, " ")
      .trim();
    const stamp = normalized.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
    const pad = (value) => String(value).padStart(2, "0");
    const shanghaiTime = stamp
      ? `${stamp[1]}-${pad(stamp[2])}-${pad(stamp[3])}T${pad(stamp[4]||"00")}:${pad(stamp[5]||"00")}:${pad(stamp[6] || "00")}+08:00`
      : occurredAt;
    if (!occurredAt || Number.isNaN(Date.parse(shanghaiTime)) ||
        (stamp ? financeDay(shanghaiTime)!==shanghaiTime.slice(0,10) : !/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/.test(occurredAt))) {
      errors.push({ row: line, reason: occurredAt ? `日期「${occurredAt}」无法解析（支持 2026-01-05 12:30:00 / 2026/1/5 12:30）` : "缺少交易时间" });
      continue;
    }
    if (!/^[-+]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(amountText)||!Number.isFinite(amount) || amount <= 0 || amount>1e9) {
      errors.push({ row: line, reason: `金额「${amountText}」无效` });
      continue;
    }
    const transactionID = cell("transaction");
    if(!transactionID||transactionID==='/'||transactionID.length>115||/^[\d.]+e[+-]?\d+$/i.test(transactionID)){
      errors.push({row:line,reason:kind==="table"?"请为每笔交易填写稳定、唯一的流水编号":"请使用带完整交易单号的原始文件，单号不可为空或科学计数法"});
      continue;
    }
    rows.push({
      sourceRow: line,
      occurredAt: new Date(shanghaiTime).toISOString(),
      direction,
      amount,
      counterparty: cell("counterparty"),
      memo: [cell("type"), cell("description"), cell("note")].filter(Boolean).join(" · "),
      payMethod: cell("payment"),
      paymentStatus: status,
      importKey: kind+":"+transactionID,
      category: kind === "wechat" ? "" : englishTable?tableCategory(type,direction):type,
    });
  }
  return { kind, rows, errors, excluded, needsReview, ignored };
}

/** 导入分类规则：按「对方关键词 → 分类」自动归类，导入与预览共用。 */
export function applyImportRules(state, row) {
  if (row.direction !== "支出") return row.category || "其他";
  const match=matchingClassificationRule(state.importRules,row.counterparty,row.memo);
  return match ? String(match.category).slice(0,24) : row.category || "其他";
}

// A paid recurring item can be acknowledged by its imported transaction. Loan
// principal and finite-term plans need their own settlement and never qualify.
export function statementCommitment(state,row){
  const day=financeDay(row.occurredAt);
  const matches=state.commitments.filter(c=>c.isActive!==false&&!(c.totalTerms>0)&&
    c.cashAccountID===row.accountID&&Number(c.amount)===Number(row.amount)&&
    c.kind===(row.direction==='收入'?'income':'fixedCost')&&recurrenceDates(c,day,day).length);
  return matches.length===1&&!duplicatePlan(state,matches[0],day)&&!recurrenceRecorded(state,matches[0],day)?matches[0]:null;
}

// Validate the whole group before posting its first row. Preview, the legacy
// endpoint and batch import must agree even when files arrive in reverse order.
export function statementConflicts(rows){
  const first=new Map(),conflicts=new Set();
  for(const row of rows){
    const key=row?.importKey;
    if(typeof key!=='string'||!key.trim()||key.length>128||!['收入','支出'].includes(row.direction))continue;
    const amount=Number(row.amount);
    if(!Number.isFinite(amount)||amount<=0||amount>1e9||roundMoney(amount)!==amount)continue;
    const cents=Math.round(amount*100)*(row.direction==='收入'?1:-1);
    if(!first.has(key))first.set(key,cents);
    else if(first.get(key)!==cents)conflicts.add(key);
  }
  return conflicts;
}

// Invalid groups are reported per source row. Independent orders still post.
export function importStatementRows(state, rows, accountID, options={}) {
  const batch=options.batch===true, preserve=batch&&options.preserve===true;
  if(accountID&&!mealFundingAccount(account(state,accountID)))throw new ValidationError("请选择在用的人民币收付账户");
  const conflicts=statementConflicts(rows);
  const known=new Map(state.logs.filter(log=>log.importKey).map(log=>[log.importKey,log]));
  const recovered=new Map(),addedKeys=new Map(),totals=new Map(),sources=new Set();
  const failed=[];
  let next=state, applied=0, skipped=0, income=0, expense=0, first='',last='';
  const batchID=batch?uuid():'',linkedPeriods=new Set(),evidence=new Map();
  rows.forEach((row,position)=>{
    try{
      if(!row||!['收入','支出'].includes(row.direction)||typeof row.importKey!=='string'||
          !row.importKey.trim()||row.importKey.length>128||batch&&!/^(wechat|alipay|table):\S/.test(row.importKey))
        throw new ValidationError('缺少有效方向或唯一流水编号');
      const amount=Number(row.amount),kind=row.direction==='收入'?'income':'expense';
      const at=Date.parse(row.occurredAt),day=financeDay(row.occurredAt);
      if(!Number.isFinite(at)||day<'1900-01-01'||!Number.isFinite(amount)||amount<=0||amount>1e9||roundMoney(amount)!==amount)
        throw new ValidationError('请检查交易日期或金额');
      if(conflicts.has(row.importKey))throw new ValidationError('本批同单号金额或方向冲突，请核对该单号的全部原始行');
      const original=known.get(row.importKey);
      const seen=addedKeys.get(row.importKey);
      if(original||seen){
        const actual=original&&logDisplayAmount(state,original);
        if((original&&((original.kind!==kind&&!(original.statementReceipt&&actual*(kind==='income'?1:-1)>0))||roundMoney(Math.abs(actual))!==amount))||
           (seen&&(seen.direction!==row.direction||Number(seen.amount)!==amount)))throw new ValidationError('交易单号相同但金额或方向不一致，请核对原单');
        const description=String(row.memo||'').trim().slice(0,2000);
        if(!batch&&original&&!original.statementMemo&&['现金账户减少','信用卡负债增加','现金流入'].includes(original.memo)
            &&description&&original.counterparty===row.counterparty)recovered.set(original.id,description);
        skipped++;
        return;
      }
      // An account supplied by a legacy client remains authoritative.
      const id=accountID||row.accountID,target=account(state,id);
      if(!mealFundingAccount(target)||kind==='income'&&target.kind!=='cash')throw new ValidationError(kind==='income'?'请选择在用的人民币现金、储蓄卡或余额账户':'请选择在用的人民币付款账户');
      if(preserve&&at>Date.now())throw new ValidationError('未来交易无法保留当前余额');
      const posted=postedReceipts(state,{...row,accountID:id});
      if(row.existingReceipt||posted.some(h=>h.sameName)){
        if(!batch||!row.existingReceipt||!posted.length||postedSnapshot(posted)!==row.existingReceipt.expected)
          throw new ValidationError(posted.some(h=>h.payment)?'发现同日相符的原单，请选择关联原单或单独入账':'发现同日周期流水或状态已变化，请核对后再导入');
        if(row.existingReceipt.action==='attach'){
          const hit=posted.find(h=>h.log.id===row.existingReceipt.logID);
          if(!hit?.sameAmount||row.linkPlan||evidence.has(hit.log.id))throw new ValidationError('账单与已有流水不匹配或本批已关联过');
          evidence.set(hit.log.id,{plan:hit.plan,member:hit.member,payment:hit.payment,reason:hit.reason,row});
          addedKeys.set(row.importKey,{...row,skipAutoMatch:true});
          sources.add(row.importKey.split(':')[0]);
          if(!first||day<first)first=day;
          if(!last||day>last)last=day;
          return;
        }
        if(row.existingReceipt.action!=='separate')throw new ValidationError('请核对同日周期流水');
      }
      let link;
      if(batch&&row.linkPlan){
        const match=statementCommitment(state,{...row,accountID:id});
        if(!match||match.id!==row.linkPlan)throw new ValidationError('周期计划或本期状态已变更，请核对后重试');
        link={commitmentID:match.id,recurrencePeriod:recurrencePeriod(match,row.occurredAt)};
        if(linkedPeriods.has(match.id+'|'+link.recurrencePeriod))throw new ValidationError('该计划本期已关联其他流水');
      }
      const source=row.importKey.split(':')[0];
      next=applyLog(next,{
        kind,amount,accountID:id,
        title:String(row.counterparty||('账单'+row.direction)).slice(0,200),
        memo:[row.memo,row.payMethod?'支付方式 '+row.payMethod:''].filter(Boolean).join(' · '),
        counterparty:String(row.counterparty||'').slice(0,200),
        transactionCategory:kind==='expense'?String(applyImportRules(state,row)).slice(0,60):undefined,
        incomeCategory:source==='table'&&kind==='income'?row.category:undefined,
        occurredAt:row.occurredAt,importKey:row.importKey,tags:[source==='table'?'表格导入':source],
      });
      if(link)linkedPeriods.add(link.commitmentID+'|'+link.recurrencePeriod);
      addedKeys.set(row.importKey,{...row,link});
      applied++;
      if(!batch)return;
      const cents=Math.round(amount*100);
      if(kind==='income')income+=cents;else expense+=cents;
      const info=totals.get(id)||{net:0,at};
      info.net+=kind==='income'||target.kind==='creditCard'?cents:-cents;
      info.at=Math.min(at,info.at);totals.set(id,info);sources.add(source);
      if(!first||day<first)first=day;
      if(!last||day>last)last=day;
    }catch(error){failed.push({position:position+1,row:row?.sourceRow||position+1,error:error.message});}
  });
  if(recovered.size)next={...next,logs:next.logs.map(log=>recovered.has(log.id)?{...log,statementMemo:recovered.get(log.id)}:log)};
  if(batch&&(applied||evidence.size)){
    // Compensate each account immediately before its earliest imported row.
    // This leaves opening balances, existing entries and income statistics untouched.
    const offsets=new Set();
    if(preserve)for(const [id,{net,at}] of totals){
      if(!net)continue;
      const occurredAt=new Date(at-1).toISOString();
      const prior=currentBalanceAt(next,id,occurredAt);
      const actualBalance=roundMoney(prior)===prior?roundMoney(prior-net/100):prior-net/100;
      const offsetID=uuid();
      next=applyLog(next,{id:offsetID,kind:'balanceAdjustment',accountID:id,occurredAt,actualBalance,title:'补录校准 · '+account(state,id).name});
      const adjustment=next.logs.find(log=>log.id===offsetID);
      adjustment.entries[0].monetaryDelta=-net/100;
      offsets.add(offsetID);
    }
    next.logs=next.logs.map(item=>{
      const row=addedKeys.get(item.importKey);
      if(!row&&!offsets.has(item.id))return item;
      return {...item,...row?.link,statementBatch:batchID,...(row?{statementMethod:String(row.payMethod||'').slice(0,100)}:{})};
    });
    next=attachStatementEvidence(next,evidence,batchID);
    const summary={id:batchID,at:new Date().toISOString(),sources:[...sources],applied,matched:evidence.size,first,last,income:income/100,expense:expense/100,
      preserve,adjustments:offsets.size,accounts:totals.size};
    next.statementBatches=[summary,...(state.statementBatches||[])].slice(0,30);
  }
  // Wait for the complete batch: two receipts can be indistinguishable.
  const chosen=[],fresh=[];
  if(applied&&(linkedPeriods.size||next.commitments.some(row=>row.receiptMatching==='exact'))){
    const plans=new Map(next.commitments.map(plan=>[plan.id,plan]));
    for(const log of next.logs){
      const entry=addedKeys.get(log.importKey);
      if(!entry)continue;
      if(entry.link)chosen.push({row:plans.get(entry.link.commitmentID),day:financeDay(log.occurredAt),log,mode:'statement'});
      else if(!entry.skipAutoMatch)fresh.push(log);
    }
    next=matchNewReceipts(next,fresh,chosen);
  }
  if(applied&&anyAutomaticBills(next)){
    const eligible=next.logs.filter(log=>{
      const entry=addedKeys.get(log.importKey);
      return entry&&(!batch||log.statementBatch===batchID)&&!(entry.skipRenewalMatch??entry.skipAutoMatch);
    });
    next=matchNewRenewals(next,eligible);
  }
  if(applied&&automaticTickets(next)){
    const eligible=new Set();
    for(const log of next.logs){
      const entry=addedKeys.get(log.importKey);
      if(!entry||log.kind!=='expense'||batch&&log.statementBatch!==batchID||(entry.skipTripMatch??entry.skipAutoMatch))continue;
      if(matchingClassificationRule(next.importRules,log.counterparty,log.title,log.memo)?.link==='none')continue;
      eligible.add(log.id);
    }
    next=matchTripReceipts(next,eligible);
  }
  if(applied&&rows.some(r=>r?.expectedTicket))verifyExpectedTickets(state,next,addedKeys,invalidRenewal);
  if(applied&&rows.some(r=>r?.expectedRenewal)){
    const requested=new Map(rows.filter(r=>r?.expectedRenewal).map(r=>[r.importKey,r]));
    const before=billingSources(state);
    for(const log of next.logs){
      if(!addedKeys.has(log.importKey)||!requested.has(log.importKey))continue;
      const {expectedRenewal,expectedMember}=requested.get(log.importKey);
      if(billingKey(log.renewalReceipt)!==expectedRenewal||log.renewalReceipt?.mode!=='automatic'||
          expectedMember!==undefined&&memberSnapshot(before.get(expectedRenewal))!==expectedMember)
        throw new ValidationError('订阅匹配条件已变化，请重新核对本批账单');
    }
  }
  if(applied&&rows.some(r=>r?.expectedAutoPlan)){
    const requested=new Map(rows.filter(r=>r?.expectedAutoPlan).map(r=>[r.importKey,r.expectedAutoPlan]));
    for(const log of next.logs){
      if(!addedKeys.has(log.importKey)||!requested.has(log.importKey))continue;
      if(log.commitmentID!==requested.get(log.importKey)||log.periodMatch?.mode!=='automatic')
        throw new ValidationError('自动关联条件已变化，请刷新账本再核对本批');
    }
  }
  return {state:next,applied,matched:evidence.size,skipped,recovered:recovered.size,failed};
}

/**
 * Next-N-days cash projection: today's spendable cash walked forward by
 * commitment due days and auto-renew memberships. Informational only —
 * nothing is written to the ledger.
 */
/** Arbitrary-window income/expense report with per-category ranking. */
/** Summary for the exact visible set of logs. All amounts use the configured CNY rates.
 * Income/spending are recognized when recorded; cash movement is a separate dimension. */
export function spendingCategory(item) {
  return String(item.category || (item.kind === "commitmentTrigger" ? "固定支出" : item.kind === "fixedAssetPurchase" ? "固定资产" : "其他"));
}
// Raw contributions intentionally keep fractional CNY until aggregation.
// A refund is part of spending, even when it is the only row in the period.
export function flowContribution(state,item,flow){
  if(flow==='income')return incomeAmount(state,item);
  if(flow==='expense')return spendingAmount(state,item)-refundAmount(state,item);
  if(flow==='net')return incomeAmount(state,item)-flowContribution(state,item,'expense');
  if(flow!=='cashChange'||item.kind==='balanceAdjustment')return 0;
  let total=0;
  for(const line of item.entries)if(account(state,line.accountID)?.kind==='cash')total+=lineBaseAmount(state,line);
  return total;
}

export function summarizeLogs(state, logs) {
  return ledgerSummary(state,logs);
}
function ledgerSummary(state, logs,groups) {
  let income = 0, expense = 0, refunded = 0, cashChange = 0, adjustment = 0, transfers = 0;
  const grouped = new Map();
  for (const item of logs) {
    income += incomeAmount(state, item);
    const refund = refundAmount(state, item);
    const spent = spendingAmount(state, item) - refund;
    refunded += refund;
    expense += spent;
    if (spent !== 0) {
      if(groups)groups[budgetBucket(item)]+=spent;
      const label = spendingCategory(item);
      grouped.set(label, (grouped.get(label) || 0) + spent);
    }
    if (item.kind === "transfer") transfers += 1;
    for (const line of item.entries) {
      if (account(state, line.accountID)?.kind !== "cash") continue;
      const value = lineBaseAmount(state, line);
      if (item.kind === "balanceAdjustment") adjustment += value;
      else cashChange += value;
    }
  }
  const categories = [...grouped.entries()].map(([label, value]) => ({ label, value: roundMoney(value) })).sort((a, b) => b.value - a.value);
  return { income: roundMoney(income), expense: roundMoney(expense), refunded: roundMoney(refunded), net: roundMoney(income - expense), cashChange: roundMoney(cashChange), adjustment: roundMoney(adjustment), transfers, categories, logCount: logs.length, savingRate: income > 0 ? (income - expense) / income : null };
}

// 表单中的 Date 代表用户选择的年月日。账本边界一律按北京时间，
// 生成报表和从图表进入账本时使用相同的半开区间。
function reportDay(value){
  if(value instanceof Date){
    if(!Number.isFinite(value.getTime()))return '';
    return `${value.getFullYear()}-${String(value.getMonth()+1).padStart(2,'0')}-${String(value.getDate()).padStart(2,'0')}`;
  }
  if(value==null||value==='')return '';
  return financeDay(value);
}
export function rangeReport(state, startDate, endDate) {
  const from=reportDay(startDate),to=reportDay(endDate);
  const startMs=Date.parse(from+'T00:00:00+08:00');
  const endMs=Date.parse(to+'T23:59:59.999+08:00');
  if(!from||!to||from>to||from!==financeDay(startMs)||to!==financeDay(endMs))throw new ValidationError("报表日期区间无效");
  const logs = ledgerWindow(state,from,to);
  return { startDate: startMs, endDate: endMs, ...summarizeLogs(state, logs) };
}

/** Up to eight contiguous ranges, independent of device time zone and DST. */
export function reportTimeSeries(state, startDate, endDate) {
  const report = rangeReport(state, startDate, endDate);
  const start=financeDay(report.startDate);
  const dayCount=(report.endDate-report.startDate+1)/86400000;
  const step=Math.max(1,Math.ceil(dayCount/8));
  const result=[];
  for(let offset=0;offset<dayCount;offset+=step){
    const from=addFinanceDays(start,offset);
    const to=addFinanceDays(start,Math.min(dayCount-1,offset+step-1));
    result.push({label:Number(from.slice(5,7))+'/'+Number(from.slice(8)),...rangeReport(state,from,to)});
  }
  return result;
}

/** Category comparisons must use the full category map before any top-N grouping. */
export function categoryComparison(state, referenceDate) {
  const reference = new Date(referenceDate);
  const current = categorySpendingForMonth(state, reference);
  const previous = categorySpendingForMonth(state, new Date(reference.getFullYear(), reference.getMonth() - 1, 15));
  return [...new Set([...current.keys(), ...previous.keys()])].map((label) => {
    const value = current.get(label) || 0, before = previous.get(label) || 0;
    return { label, value, before, change: before > 0 ? (value - before) / before : null };
  }).sort((a, b) => b.value - a.value || b.before - a.before);
}

/** Historical ledger projection, not income minus spending (purchases and debt principal differ). */
export function netWorthSeries(state, referenceDate = new Date(), months = 6) {
  const reference = new Date(referenceDate);
  const count = Math.min(24, Math.max(1, Math.floor(Number(months) || 6)));
  return Array.from({ length: count }, (_, index) => {
    const end = new Date(reference.getFullYear(), reference.getMonth() - (count - index - 1) + 1, 0, 23, 59, 59, 999);
    const date = end > reference ? reference : end;
    return { label: `${date.getMonth() + 1}月`, net: totals(state, date).trueNetWorth };
  });
}

/** Full-year report: totals, 12-month comparison and category ranking. */
export function annualReport(state, year) {
  const months = cashFlowSeries(state,year+'-12-15',12);
  const report = rangeReport(state, new Date(year, 0, 1), new Date(year, 11, 31));
  const {income,expense}=report;
  return {
    year,
    income,
    expense,
    net: income - expense,
    savingRate: income > 0 ? Math.round((income - expense) / income * 100) : 0,
    months,
    topCategories: report.categories,
    cashChange: report.cashChange,
    adjustment: report.adjustment,
    logCount: report.logCount,
  };
}

/** Year-to-date tax & security-fund summary from payroll state and records. */
export function taxSummary(state,year=new Date().getFullYear(),reference=new Date()){
  const cutoff=financeDay(reference).slice(0,7),rows=(state.socialSecurity||[]).filter(r=>String(r.month||'').startsWith(`${year}-`)&&r.month<=cutoff),totals=socialContributionTotals(rows);
  return {year,personalTotal:totals.personalSocial.value,employerTotal:totals.companySocial.value,providentFundTotal:totals.fund.value,monthsRecorded:new Set(rows.map(r=>r.month)).size,recordCount:rows.length,hasMissing:!totals.all.complete,payrollYTDTaxableIncome:Number(state.payrollYTDTaxableIncome||0),payrollYTDTaxPaid:Number(state.payrollYTDTaxPaid||0)};
}

export function cashFlowForecast(state, days = 30, reference = new Date()) {
  const count = Math.min(90, Math.max(1, Math.floor(Number(days) || 30)));
  const first=financeDay(reference),through=addFinanceDays(first,count);
  const start = new Date(first+'T00:00:00');
  const dayKey = (date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  const startingBalance = state.accounts.filter((item) => item.kind === "cash")
    .reduce((sum, item) => sum + currentBalanceAt(state, item.id, reference) * rateFor(state, item.currency), 0);
  const events = [];
  for(const item of state.commitments||[])for(const on of pendingOccurrences(state,item,first,through)) {
    if(duplicatePlan(state,item,on)||receiptReview(state,item,on))continue;
    events.push({date:new Date(on+'T12:00:00'),amount:(item.kind==='income'?1:-1)*Math.abs(Number(item.amount||0))*rateFor(state,account(state,item.cashAccountID)?.currency),label:item.name});
  }
  const months=new Set([first.slice(0,7),through.slice(0,7)]);
  for(let offset=28;offset<count;offset+=28)months.add(addFinanceDays(first,offset).slice(0,7));
  const charges=renewalBook(state);
  for(const item of billingSources(state).values()){
    if(item.status!=='active'||!item.autoRenew||!item.nextBillingDate||!(item.price>0)||
        account(state,item.paymentAccountID)?.kind==='creditCard')continue;
    const entry=charges.get(item.id),estimate=billEstimate(state,item);
    if(!estimate||isArchiveBill(item)&&!entry)continue;
    for(const month of months){
      const on=membershipOccurrence(item,month);
      if(!on||on<first||on>through||resolvedRenewal(entry,on)||entry?.reviews.has(on))continue;
      events.push({date:new Date(on+'T12:00:00'),amount:-estimate,label:item.name});
    }
  }
  const byDay = new Map();
  for (const event of events) {
    const key = dayKey(event.date);
    byDay.set(key, (byDay.get(key) || 0) + event.amount);
  }
  const series = [];
  let running = startingBalance;
  for (let offset = 0; offset <= count; offset += 1) {
    const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + offset);
    running += byDay.get(dayKey(day)) || 0;
    const dateText = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
    series.push({ date: dateText, label: `${day.getMonth() + 1}/${day.getDate()}`, balance: running, dayChange: byDay.get(dayKey(day)) || 0 });
  }
  const upcoming = events.filter((event) => event.date >= start).sort((a, b) => a.date - b.date).slice(0, 6);
  return { series, upcoming, startingBalance, lowestBalance: Math.min(...series.map((item) => item.balance)) };
}

/** 账本巡检：发现结构性数据问题（孤儿引用/僵尸档案/口径异常），只读。 */
export function ledgerAuditReport(state) {
  const issues = [];
  const push = (id, tone, title, note) => issues.push({ id, tone, title, note });
  const accountIDs = new Set(state.accounts.map((item) => item.id));
  const benefitIDs = new Set((state.benefits || []).map((item) => item.id));
  const hobbyIDs = new Set((state.hobbies || []).map((item) => item.id));
  const logIDs = new Set(state.logs.map((item) => item.id));
  let orphanEntries = 0;
  for (const log of state.logs) {
    for (const line of log.entries) {
      if (line.accountID && !accountIDs.has(line.accountID)) orphanEntries += 1;
      if (line.benefitID && !benefitIDs.has(line.benefitID)) orphanEntries += 1;
    }
  }
  if (orphanEntries) push("orphan-entries", "amber", `${orphanEntries} 条分录指向不存在的账户/权益`, "多为删除档案后遗留，余额计算会忽略它们；建议核对");
  const orphanHobbyLogs = state.logs.filter((item) => item.hobbyID && !hobbyIDs.has(item.hobbyID)).length;
  if (orphanHobbyLogs) push("orphan-hobby", "blue", `${orphanHobbyLogs} 条日志关联已删除的兴趣`, "兴趣统计会漏掉这些流水");
  const orphanSource = (state.possessions || []).filter((item) => item.sourceLogID && !logIDs.has(item.sourceLogID)).length;
  if (orphanSource) push("orphan-source", "blue", `${orphanSource} 件物品的购买日志已被删除`, "物品与日志脱钩，日均成本仍按物品口径计算");
  const staleCommitments = (state.commitments || []).filter((item) => item.isActive !== false && item.totalTerms > 0 && Number(item.paidTerms || 0) >= item.totalTerms).length;
  if (staleCommitments) push("stale-commitment", "amber", `${staleCommitments} 项承诺期数已满但仍启用`, "会继续出现在现金流预测里，建议停用");
  const idleBenefits = (state.benefits || []).filter((item) => {
    return benefitPeriod(item).expired&&benefitQuantity(state,item.id)>0;
  }).length;
  if (idleBenefits) push("expired-benefits", "amber", `${idleBenefits} 项权益已过期但仍有库存`, "过期库存不再计入可用估值，可清理避免误读");
  const cards = state.accounts.filter((item) => item.kind === "creditCard");
  const missingCycle = cards.filter((item) => !item.statementDay || !item.dueDay).length;
  if (missingCycle) push("missing-cycle", "amber", `${missingCycle} 张卡缺账单日/还款日`, "算不出账期，账单与免息期推荐失效");
  if (!issues.length) push("all-clear", "green", "巡检通过", "未发现结构性问题");
  return { issues, checkedAt: new Date().toISOString() };
}

export function allTags(state) {
  const counts = new Map();
  for (const log of state.logs) for (const tag of log.tags || []) counts.set(tag, (counts.get(tag) || 0) + 1);
  return [...counts.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
}

/** 标签重命名/合并（to 已存在即合并）/删除（to 为空），返回影响的日志数。 */
export function renameTag(state, from, to) {
  const source = String(from || "").trim();
  const target = String(to || "").trim();
  if (!isRecordTag(source) || (target && !isRecordTag(target))) throw new ValidationError("请选择自定义标签，新名称不能超过 24 个字符或包含分隔符");
  if (target === source) throw new ValidationError("请输入不同的标签名");
  const next = workingCopy(state);
  let affected = 0;
  next.logs = next.logs.map((log) => {
    if (!Array.isArray(log.tags) || !log.tags.includes(source)) return log;
    affected += 1;
    const tags = target ? [...new Set(log.tags.map(tag => tag === source ? target : tag))] : log.tags.filter(tag => tag !== source);
    return { ...log, tags };
  });
  if (!affected) throw new ValidationError(`没有日志使用标签「${source}」`);
  return { state: next, affected };
}

export function formatMoney(value) {
  return CNY_FORMATTER.format(value);
}

let compactMoneyEnabled = true;

export function setCompactMoneyEnabled(value) {
  compactMoneyEnabled = value === true;
}

export function formatCompact(value) {
  const amount = Math.abs(Number(value) || 0);
  // 负零防护：-0、-0.001 这类值统一显示为 ¥0，不穿破显示层（B-09）。
  if (!compactMoneyEnabled) return formatMoney(amount < 0.005 ? 0 : Number(value) || 0);
  if (amount < 0.005) return "¥0";
  const sign = value < 0 ? "-" : "";
  const exact = Number.isInteger(amount) ? INTEGER_FORMATTER.format(amount) : DECIMAL_FORMATTER.format(amount);
  // 「¥5.0万」这种整数万位不保留小数尾巴，读起来更像人写的。
  // 「万」是量词不是数字的一部分，前面留一个空格：「-¥68.5 万」比「-¥68.5万」好断句，
  // 负号也贴着货币符号而不会和数据纠缠在一起。
  if(english()&&amount>=10_000){
    // Promote before two-decimal rounding would display 1,000K or 1,000M.
    const [unit,suffix]=amount>=999_995_000_000?[1e12,'T']:
      amount>=999_995_000?[1e9,'B']:amount>=999_995?[1e6,'M']:[1e3,'K'];
    return `${sign}¥${EN_COMPACT_FORMATTER.format(amount/unit)}${suffix}`;
  }
  if (amount >= 10_000) return `${sign}¥${DECIMAL_FORMATTER.format(amount / 10_000)} 万`;
  return `${sign}¥${exact}`;
}

const EN_SHORT_DATE_FORMATTER=new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",timeZone:"Asia/Shanghai"});
export function formatDate(value) {
  return (english()?EN_SHORT_DATE_FORMATTER:SHORT_DATE_FORMATTER).format(new Date(value));
}

export function daysHeld(value, asOf = new Date()) {
  return Math.max(1, Math.floor((new Date(asOf) - new Date(value)) / DAY));
}

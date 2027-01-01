import {visitOptions,paymentBreakdown} from './trip-suggestions.js?v=20270101.12';
import {visitRequest} from './trip-assignment.js?v=20270101.12';
import {tripPostings,tripOrigin} from './trip-activity.js?v=20270101.12';
import {createSourceReview} from './source-review.js?v=20270101.12';
import {sourceDetached,similarPayment} from './payment-sources.js?v=20270101.12';
import {createTripCheck,tripLogReview} from './trip-check.js?v=20270101.12';
import {tripConfirmed,tripSnapshot,priorTripEdit} from './trip-receipts.js?v=20270101.12';
import {duplicatePlan,duplicateBill,scheduledBillID,belongsToPlan} from './schedule-index.js?v=20270101.12';
import {createScheduleCheck} from './schedule-check.js?v=20270101.12';
import {createPaymentReview} from './payment-review.js?v=20270101.12';
import {createPolicyCheck} from './policy-check.js?v=20270101.12';
import {policyRenewalDefaults,policySnapshot} from './policy-terms.js?v=20270101.12';
import {billingJournal} from './billing-journal.js?v=20270101.12';
import {billingKey,phoneEditSnapshot,phoneLineStamp,isPhoneBill,isArchiveBill,isPolicyBill,policyKey,billingSources,effectiveBill} from './billing-sources.js?v=20270101.12';
import {createRenewalCheck,paymentLinks} from './renewal-check.js?v=20270101.12';
import {memberSnapshot,canTrackRenewal} from './renewal-match.js?v=20270101.12';
import {createReceiptCheck,matchButton} from './receipt-check.js?v=20270101.12';
import {ledgerContext,ledgerHeaders,missingLedgerCapability} from './ledger-context.js?v=20270101.12';
import {manualDuplicate} from './statement-reconcile.js?v=20270101.12';
import {receiptReview,receiptRevision} from './recurring-match.js?v=20270101.12';
import {parseFormEntry} from './entry-language.js?v=20270101.12';
import {t,toEnglish} from './ui-copy.js?v=20270101.12';
import {initLanguage,setLanguage} from './i18n.js?v=20270101.12';
import {localText,savedLanguage,preferredLanguage,LANGUAGE_KEY} from './locale.js?v=20270101.12';
import {createEntryGuide} from './entry-guide.js?v=20270101.12';
import {installMonthPicker} from './month-picker.js?v=20270101.12';
import {createBotListPlugin} from './bot-list-plugin.js?v=20270101.12';
import {movieDetailHTML} from './movie-library.js?v=20270101.12';
import {showAccountMovements,knownPaymentRate} from './account-activity.js?v=20270101.12';
import {bindRecordEditor} from './record-editor.js?v=20270101.12';
import {DESK_VIEWS,recordSelection,recordCSV,csvCell} from './record-tools.js?v=20270101.12';
import { createAdminConsole, adminTime } from "./admin.js?v=20270101.12";
import {createAccountCenter} from './account-center.js?v=20270101.12';
import {termRow} from './member-terms.js?v=20270101.12';
import {journey,boardHTML,boardDetails} from './travel-board.js?v=20270101.12';
import {createTravelActions} from './travel-actions.js?v=20270101.12';
import {createCloudPanel} from './cloud.js?v=20270101.12';
import {bindDocumentEditor,pendingOriginals} from './document-editor.js?v=20270101.12';
import {createDocumentFiles} from './document-files.js?v=20270101.12';
import {createAppleInbox} from './apple-inbox.js?v=20270101.12';
import {paydayBreakdown} from './payday.js?v=20270101.12';
import { mealCardUI,mealCardsHTML } from './meal-cards.js?v=20270101.12';
import { mealCardSummary,paymentAccountRemoval } from './model.js?v=20270101.12';
import { bindReceiptCenter, receiptLocation } from './digital-receipts.js?v=20270101.12';
import { digitalCenterHTML, filterDigitalCards, bindAISpending } from './digital-center.js?v=20270101.12';
import { aiSpending } from './ai-spending.js?v=20270101.12';
import {PRODUCT,VERSION_LABEL} from './product-config.js?v=20270101.12';
import {SHORTCUTS,SHORTCUT_IDS,normalizeShortcut,formatShortcut,effectiveShortcut,shortcutMatches,conflictingShortcut} from './shortcuts.js?v=20270101.12';
import {createWebPlatform,installationState} from './platform.js?v=20270101.12';
import {createSidebar} from './sidebar.js?v=20270101.12';
import {createFeatureDirectory} from './app-shell.js?v=20270101.12';
import {createAttentionUI,benefitRuleFormHTML} from './attention.js?v=20270101.12';
import {createSecuritySettingsUI} from './security-settings.js?v=20270101.12';
import {createMonthlyUI} from './monthly-review-ui.js?v=20270101.12';
import {reviewFor,monthlySecurityDraft,salaryCandidates} from './monthly-review.js?v=20270101.12';
import {securityHTML,securityCSV,securityReport} from './security.js?v=20270101.12';
import {reviewHTML,refreshReviewInvitations,bindReviewChart} from './review.js?v=20270101.12';
import {createReviewExport} from './review-card.js?v=20270101.12';
import {reviewPeriod,suggestedReviewPeriod,shiftReviewPeriod,reviewMatches} from './review-period.js?v=20270101.12';
import {personalViews,navigationSelection,sidebarNavigationHTML,mobileNavigationHTML,navigationDestinations,navigationCatalog,dailyHomeView,NAVIGATION_ITEM_IDS,NAVIGATION_PRESETS,presetHidden,PROFILE_ROLES,recommendedPreset} from './navigation.js?v=20270101.12';
import {attentionSnapshot} from './attention-model.js?v=20270101.12';
import {steamMatches} from './steam-receipts.js?v=20270101.12';
import {createGamesUI} from './games.js?v=20270101.12';
import {GAME_COST_KINDS} from './game-model.js?v=20270101.12';
import {reminderEvents} from './alerts.js?v=20270101.12';
import {createMessageEditor} from './message-editor.js?v=20270101.12';
import {createReminderSettings} from './reminder-settings.js?v=20270101.12';
import {createFacePicker,faceHTML,isPrintedFace} from './card-faces.js?v=20270101.12';
import {createCreditLimitDialog,cardJournalHTML} from './credit-limit.js?v=20270101.12';
import {recurringReport,recurringCSV} from './recurring-desk.js?v=20270101.12';
import {filterPaymentRows,paymentOverviewHTML,stackCards,paymentAccountsHTML,recurringView,cardInstallmentListHTML} from './payment-views.js?v=20270101.12';
import {termPicker,bindTerms,updateTerms,repaymentOptions} from './credit-entry.js?v=20270101.12';
import {logEditorHTML,categoryOptions,bindPaymentEditor,paymentPatch} from './log-editor.js?v=20270101.12';
import {AI_SPEND_TAG,AI_SKIP_TAG,SYSTEM_TAGS,COMMON_TAGS,INCOME_CATEGORIES,isMealCard,expenseCategoryGroups,expensePaymentChoices,frequentExpenseCategories,matchesExpenseCategory,dailyPayment,paymentRegion,ACCOUNT_REGIONS,isRecordTag,recordTagChoices,TAG_GROUPS,paymentType,nativeAmount,isWalletBalanceAccount,paymentAccountLabel,isBankCard,bankCardSuffix} from './record-options.js?v=20270101.12';
import {isQuickAccount,matchesQuickAccount,entryTitle,titleCategory,recentEntryTitles,entryParties} from './quick-entry.js?v=20270101.12';
import {financeDay,entryMoment,addFinanceDays,recurrenceLabel,recurrenceFrequency,pendingOccurrences,recurringMonthAmount,upcomingPeriodEntries} from './recurrence.js?v=20270101.12';
import { createConnectionsUI } from './connections.js?v=20270101.12';
import { createChatActivityUI } from './chat-activity.js?v=20270101.12';
import { createFinanceAssistantUI } from './finance-assistant.js?v=20270101.12';
import { createRuleSettings } from './rule-settings.js?v=20270101.12';
import {createBackupCenter,clearBackupCache} from './backup.js?v=20270101.12';
import { createStorageSettings } from './storage-settings.js?v=20270101.12';
import {createStatementCenter} from "./statement-center.js?v=20270101.12";
import { STATEMENT_SOURCES, statementSource } from './statement-import.js?v=20270101.12';
import { createModelHistory } from './model-history.js?v=20270101.12';
import { createScreenshotArchive } from './screenshot-archive.js?v=20270101.12';
import { createApiSettings } from './api-settings.js?v=20270101.12';
import { createBotHistory, renderDelivery } from './activity-log.js?v=20270101.12';
import { createCardNumberDialog } from './card-number.js?v=20270101.12';
import { createAIModelSettings } from './ai-model-settings.js?v=20270101.12';
import { travelPoints } from './geo-places.js?v=20270101.12';
import { travelRoute } from './travel-route.js?v=20270101.12';
import { renderTravelChart } from './travel-echarts.js?v=20270101.12';
import {purchaseSnapshot,linkedProfile} from './purchase-links.js?v=20270101.12';
import {purchaseLogControls,purchasePanel} from './purchase-views.js?v=20270101.12';
import {chinaHoliday,hasChinaHolidaySchedule,chinaHolidayYears} from './china-holidays.js?v=20270101.12';
import { calendarScene } from "./calendar-scene.js?v=20270101.12";
import { calendarDateLabel } from "./calendar-labels.js?v=20270101.12";
import { INVENTORY_SORTS, VIEW_SETTING_GROUPS, VIEW_SETTING_IDS, settingsForView, bindViewPreferences, viewSettingsHTML, viewSetting, readViewSettings, setViewSetting, resetViewSettings } from './view-settings.js?v=20270101.12';
import { HOBBY_STARTS, hobbyStartHTML, hobbyFocusHTML, hobbyCardHTML, hobbyOverviewHTML, hobbyWalletHTML, hobbyActivitiesHTML } from './hobby-card.js?v=20270101.12';
import { createBookshelfUI } from './bookshelf.js?v=20270101.12';
import { plannedBooks,booksHTML,moviesHTML,movieMetricsHTML,tripsHTML,travelListContent,tripMapHeadingHTML,tripMapLegendHTML,tripDetailHTML,travelMapDestinationsHTML,visionsHTML,lifeFormHTML,networkParentOptions,insuranceHTML,investmentsHTML,healthHTML,medicationsHTML,loansHTML,petsHTML,donationsHTML,pensionCardHTML,bumpPosterVersion } from './life.js?v=20270101.12';
import { createNetworkUI } from './network-ui.js?v=20270101.12';
import {vehiclesHTML} from './vehicles.js?v=20270101.12';
import { HOBBY_PROFILES, HOBBY_CARD_TYPES, hobbyProfileID, hobbyAccessCards, suggestedHobbyCardEnd } from './hobby-profile.js?v=20270101.12';
import {createProgressUI} from './progress.js?v=20270101.12';
import {createAchievementUI} from './achievement-ui.js?v=20270101.12';
import {platformHTML} from './platform-info.js?v=20270101.12';
import { createRuntimeStatus } from './status.js?v=20270101.12';
import { createAccountAvatar } from './account-avatar.js?v=20270101.12';
import {connectivityHTML} from './connectivity.js?v=20270101.12';
import {createCharacterUI,SLOTS,characterOf,LEVEL_LABELS} from './character.js?v=20270101.12';
import { ledgerSearchRows, recordMatches, searchWords, searchProfiles, searchWorkspace, visibleTag } from './workspace-search.js?v=20270101.12';
import { logSnapshot } from './ledger-activity.js?v=20270101.12';
import { createLedgerUpdates } from './ledger-updates.js?v=20270101.12';
import {openBillingJournal,openPhoneJournal,bindPhoneDeck,phoneFee,phoneRegionName} from './phones.js?v=20270101.12';
import {phoneCity,phonePlanFormModel,phoneSubscriptionPrice} from './phone-plans.js?v=20270101.12';
import {createTicketEditor} from './tickets.js?v=20270101.12';
import {createTravelRouteEditor} from './travel-route-editor.js?v=20270101.12';
import { calendarTrips, calendarHeat, calendarDate, calendarMonth, calendarCells, calendarDayLedger, calendarSelection, shiftCalendarDay, shiftCalendarMonth } from './calendar.js?v=20270101.12';
import { weatherLabel, healthExportStream, hasHealthMetrics, dailyMetricsOf, hasWeather, vitalItems, vitalDetails, formatTemperature, HealthExportParser, mergeDailyMetrics, monthDayKeys } from './daily-metrics.js?v=20270101.12';
import { uiIcon, logIcon } from './icons.js?v=20270101.12';
import { nudgeHTML,starterHTML } from './record-scenes.js?v=20270101.12';
import { calm, settle, installSegments, flyObject, tossCoin, installDepth, turnLeaf, glideTo, moveNavPill, installScrubbing, installSheets, installSwipe, slideIn, rollText, tick } from './motion.js?v=20270101.12';
import { mountCardStack } from './card-stack.js?v=20270101.12';
import { mountShowroom } from './showroom.js?v=20270101.12';
import { objectImg, objectFor, objectURL } from './objects.js?v=20270101.12';
import { mountCargoRiver, mountDrawers, mountTanks } from './scenes.js?v=20270101.12';
import { daysGone } from './scene-models.js?v=20270101.12';
import { cashFlowLabels, inCashFlow, dashboardMonth, dashboardFigures } from './dashboard.js?v=20270101.12';
import { mountRings } from './worth-rings.js?v=20270101.12';
import { sectionRows } from './section-model.js?v=20270101.12';
import { mountTerrain } from './terrain.js?v=20270101.12';
import { yearDays } from './terrain-model.js?v=20270101.12';
import { mountWater } from './water.js?v=20270101.12';
import { riverModel, mountRiver, categorySlot } from './river.js?v=20270101.12';
import { rulerDays, rulerHTML, mountRuler } from './day-ruler.js?v=20270101.12';
import {
  LOG_KINDS,
  SCHEMA_VERSION,
  ValidationError,
  account,
  applyAccount,
  applyLog,
  applyRecord,
  bankProfileOf, creditLine, creditPoolKey,
  redeemableBenefit,
  DEFAULT_BUDGET_RATIOS,
  monthlyBudgetPlan,
  BUDGET_CATEGORY_MAP,
  previousMonthBudget, budgetCopySource, suggestedBudget,
  roundMoney,
  evaluateAmountExpression,
  spendingCategory,budgetBucket,ledgerWindow,monthWindow,
  cashFlowSeries,
  creditAnnualFeeSchedule,
  creditCardSnapshots,
  creditCardPortfolio,
  CARD_PORTFOLIO_FILTERS,
  CARD_PORTFOLIO_SORTS,
  creditOverview,
  creditPerkPlan,
  creditRepaymentSchedule,
  currentBalance,
  FEE_POLICY_LABELS,
  WAIVER_METHOD_LABELS,
  feePolicyOf,
  sharesWaiverProgressOf,
  waiverMethodOf,
  waiverThresholdOf,
  currentBalanceAt,
  dataPrompts,
  daysHeld,
  expenseBreakdown,
  financialHealth,
  formatCompact,
  formatDate,
  formatMoney,
  hobbySummary,
  hobbySpendingReport,
  unassignedHobbySpending,
  HOBBY_COST_TYPES,
  isValidState,
  rateFor,
  allTags,
  cardBenefitScorecard,
  ledgerAuditReport,
  cardUsageAnalytics,
  portfolioHealthReport,
  updateLogMeta,
  logAmountPolicy,
  logAccountFields,
  ledgerCurrency,
  cashFlowForecast,
  annualReport,
  rangeReport,
  taxSummary,
  logDisplayAmount,
  internalMovement,
  purchaseRefundStatus,
  monthlyStats,
  incomeAmount,
  incomeMonthSummary,
  incomeYearSummary,
  summarizeLogs,
  netWorthSeries,
  categoryComparison,
  reportTimeSeries,
  removeLog,
  possessionSavingsSnapshot,
  possessionValuation,
  assetCenterSnapshot,
  seededState,
  setCompactMoneyEnabled,
  totals,
  upgradeState,
} from "./model.js?v=20270101.12";
import { SETTINGS_SECTIONS, SETTINGS_SUBSECTIONS, WORKSPACE_VIEWS, WORKSPACE_GROUPS, workspacePrimaryAction, workspacePage, workspaceSectionKey, ABOUT_LABELS, workspaceRoute, workspaceHash, setupProgress, WorkspaceDrafts } from "./workspace.js?v=20270101.12";
import {benefitDesk,benefitReport,benefitCSV} from './benefit-desk.js?v=20270101.12';
import { incomePreset,incomeYearCSV,incomeYearHTML } from './income-desk.js?v=20270101.12';
import { annualPlanHTML,annualPlanCSV,setupAnnualEditor } from './annual-plan.js?v=20270101.12';
import { annualBudgetSummary } from "./model.js?v=20270101.12";
import { prepaymentSimulation } from "./life-model.js?v=20270101.12";
import {aboutGroup,aboutOverview,featureMapHTML,manualPage,manualDefault,manualDirectoryHTML,manualNavigationHTML,releaseListHTML,roadmapHTML} from './about.js?v=20270101.12';

import { accountChecksHTML, assetDirectoryCSV, conversionFields, assetAccountsHTML, assetPossessionsHTML, assetPossessionDetailHTML } from "./assets.js?v=20270101.12";
import { moneyViewHTML } from "./money-view.js?v=20270101.12";
import { INVENTORY_ICON_GROUPS, inventoryIcon, inventoryIconLabel } from "./inventory-icons.js?v=20270101.12";
import { inventoryArt } from "./inventory-art.js?v=20270101.12";

import { blankLedger, readCachedLedger, LocalLedgerCache } from "./session.js?v=20270101.12";

const APP_BUILD = PRODUCT.build;
const clientPlatform = createWebPlatform({window,document});

const STORAGE_KEY = "personal-erp.web.v1";
const PENDING_KEY = "personal-erp.pending-operations.v1";
const PRE_IMPORT_BACKUP_KEY = "personal-erp.pre-import-backup.v1";
const SIDEBAR_KEY = "personal-erp.sidebar-collapsed";
const NOTIFICATION_READ_KEY = "personal-erp.notifications.read.v1";
const NOTIFICATION_SENT_KEY = "personal-erp.notifications.sent.v1";
const LAST_USER_KEY = "personal-erp.last-user";
const LAST_SCOPE_KEY = "personal-erp.last-ledger.v1";
const ENTRY_SEEN_KEY = "personal-erp.account-entry-seen";
const FIRST_HOME_VIEWS = ["calendar","dashboard","assistant"];
let firstSetupOwner="",firstSetupReturn=null;

// Per-user local caches: two accounts sharing one browser must never see (or
// flush into each other) the other's ledger cache or offline queue.
function scopedKeys() {
  const userID = authUser?.id || localStorage.getItem(LAST_USER_KEY) || "guest";
  const owner = authUser?.sharedLedger?userID+':shared':userID;
  return {
    state: `${STORAGE_KEY}:${owner}`,
    pending: `${PENDING_KEY}:${owner}`,
    preImport: `${PRE_IMPORT_BACKUP_KEY}:${owner}`,
    notificationsRead: `${NOTIFICATION_READ_KEY}:${owner}`,
    notificationsSent: `${NOTIFICATION_SENT_KEY}:${owner}`,
    recentInputs: `personal-erp.recent-inputs.v1:${owner}`,
    templates: `personal-erp.templates.v2:${owner}`,
  };
}

function rememberLastUser() {
  if (authUser?.id) {
    localStorage.setItem(LAST_USER_KEY, authUser.id);
    localStorage.setItem(LAST_SCOPE_KEY,JSON.stringify({id:authUser.id,sharedLedger:!!authUser.sharedLedger,sharedRole:authUser.sharedRole}));
  } else {
    localStorage.removeItem(LAST_USER_KEY);
    localStorage.removeItem(LAST_SCOPE_KEY);
  }
}
const PREFERENCES_KEY = "personal-erp.preferences.v1";
const DEFAULT_PREFERENCES = { theme: "system", contrast: "system", pageSize: 120, moneyStyle: "compact", daysAhead: 7, accent: "mono", fontScale: "standard", reduceMotion: false, weekStart: 1, defaultHome: "calendar", hiddenNav: [], shortcuts: {}, recentAmounts: [], recentCategories: [], weather: null };
const ACCENT_OPTIONS = ["mono", "forest", "blue", "amber", "plum", "slate"];

// Optional entries can disappear when the user changes or a plugin is disabled.
const allCoreHidden = hidden => NAVIGATION_ITEM_IDS.every(id=>id==='bot-list'||hidden.includes(id));
function loadPreferences() {
  try {
    const stored = JSON.parse(localStorage.getItem(PREFERENCES_KEY) || "{}");
    const daysAhead = Math.min(90, Math.max(1, Number(stored.daysAhead) || DEFAULT_PREFERENCES.daysAhead));
    const recentAmounts = []; // Financial input history is loaded after account identity is known.
    const recentCategories = [];
    const theme = ["light", "dark", "system"].includes(stored.theme) ? stored.theme : "system";
    // 返回值必须把读出来的每一项都带上：漏掉 daysAhead 会让 /api/prompts 请求
    // 变成 days=undefined，漏掉 recentAmounts 会让提交时 .filter 抛错。
    return {
      theme,
      contrast: ["standard", "more"].includes(stored.contrast) ? stored.contrast : "system",
      pageSize: Number(stored.pageSize) || DEFAULT_PREFERENCES.pageSize,
      moneyStyle: stored.moneyStyle === "full" ? "full" : "compact",
      // B-10: 导出时间持久化——刷新后 30 天备份提醒才有依据。
      lastExportAt: typeof stored.lastExportAt === "string" ? stored.lastExportAt : null,
      sidebar: ["expanded", "collapsed"].includes(stored.sidebar) ? stored.sidebar : "adaptive",
      lastBackupReminderDay: typeof stored.lastBackupReminderDay === "string" ? stored.lastBackupReminderDay : null,
      // 森林绿是旧版默认值，大多不是用户自己挑的：换新配色时统一过渡一次，之后尊重选择。
      accent: ACCENT_OPTIONS.includes(stored.accent)&&(stored.accent!=="forest"||stored.palette===2) ? stored.accent : DEFAULT_PREFERENCES.accent,
      palette: 2,
      fontScale: ["compact", "standard", "large"].includes(stored.fontScale) ? stored.fontScale : DEFAULT_PREFERENCES.fontScale,
      reduceMotion: stored.reduceMotion === true,
      weekStart: Number(stored.weekStart) === 0 ? 0 : 1,
      defaultHome: ["calendar","dashboard","assistant"].includes(stored.defaultHome) ? stored.defaultHome : "calendar",
      viewSettings: readViewSettings(stored),
      // Legacy weather choice, superseded by the ledger's city when present.
      weather: stored.weather && typeof stored.weather === "object"
        && typeof stored.weather.place === "string" && stored.weather.place.trim()
        && Number.isFinite(Number(stored.weather.latitude)) && Number.isFinite(Number(stored.weather.longitude))
        ? { place: stored.weather.place.trim(), latitude: Number(stored.weather.latitude), longitude: Number(stored.weather.longitude) }
        : null,
      profile: stored.profile && typeof stored.profile === "object" && stored.profile.preset
        ? { role: String(stored.profile.role || ""), preset: String(stored.profile.preset), chosenAt: stored.profile.chosenAt || null }
        : null,
      // 首启定位（职业 + 用途预设）：结构宽松透传，读不到字段时视为未设置。
      profile: stored.profile && typeof stored.profile === "object" && stored.profile.preset
        ? { role: String(stored.profile.role || ""), preset: String(stored.profile.preset), chosenAt: stored.profile.chosenAt || null }
        : null,
      // 侧边栏专注模式：只认已知条目，且不允许把全部入口关掉
      // （全部关闭会让侧边栏只剩「全部功能」，用户会以为应用坏了）。
      shortcuts: (() => {
        // 只认已知动作；值要么是键名，要么是 null（停用）
        const raw = stored.shortcuts && typeof stored.shortcuts === "object" ? stored.shortcuts : {};
        const map = {};
        for (const id of SHORTCUT_IDS) {
          if (raw[id] === null) map[id] = null;
          else if (typeof raw[id] === "string" && raw[id].trim()) map[id] = raw[id].trim().toLowerCase();
        }
        return map;
      })(),
      hiddenNav: (() => {
        const raw = Array.isArray(stored.hiddenNav) ? stored.hiddenNav.filter((id) => NAVIGATION_ITEM_IDS.includes(id)) : [];
        const unique = [...new Set(raw)];
        return allCoreHidden(unique) ? [] : unique;
      })(),
      daysAhead,
      recentAmounts,
      recentCategories,
    };
  } catch (_) {
    return { ...DEFAULT_PREFERENCES };
  }
}

let preferences = loadPreferences();

function hydrateRecentInputs() {
  let stored = {};
  try { stored = JSON.parse(localStorage.getItem(scopedKeys().recentInputs) || "{}") || {}; } catch (_) { /* empty history */ }
  preferences.recentAmounts = Array.isArray(stored.recentAmounts) ? stored.recentAmounts.filter((value) => Number.isFinite(Number(value))).slice(0,6) : [];
  preferences.recentCategories = Array.isArray(stored.recentCategories) ? stored.recentCategories.filter((value) => typeof value === "string").slice(0,5) : [];
}
function savePreferences() {
  const { recentAmounts, recentCategories, ...displayPreferences } = preferences;
  try {
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify(displayPreferences));
    localStorage.setItem(scopedKeys().recentInputs, JSON.stringify({recentAmounts,recentCategories}));
  }
  catch (_) { /* preferences are non-critical */ }
}
// ── 侧边栏「专注模式」 ────────────────────────────────────────────
// 偏好存在本机 localStorage（和主题、每页条数一起），属于显示偏好，
// 不进服务器账本，也不影响任何统计口径。
function navItemHidden(id){return (preferences.hiddenNav||[]).includes(id);}

function navStillVisible(view,tab){
  const selected=navigationSelection(view,{tab});
  // 不在导航目录里的视图（payment-debit / payment-virtual 等）永远算可见
  if(!NAVIGATION_ITEM_IDS.includes(selected.item))return true;
  return !navItemHidden(selected.item);
}

function goDefaultHome(){
  activeView=dailyHomeView(preferences.hiddenNav,preferences.defaultHome)||'dashboard';
  activeAssetTab='accounts';
  renderActiveView();
  renderViewState();
}

function applyNavigationVisibility(){
  // 渲染函数解构的是 {hidden}，而偏好里的字段叫 hiddenNav——
  // 直接传 preferences 会让隐藏列表永远是空的：勾掉入口后侧边栏不动，刷新才生效。
  const hidden=activeNavHidden();
  rail.close();
  $(".nav-list").innerHTML=sidebarNavigationHTML({hidden});
  $(".mobile-more-content").innerHTML=mobileNavigationHTML({hidden});
  botList.renderShortcuts();
  updateDailyEntryDestination();
  renderNavigationState(true);
  refreshRailBadges();
  featureDirectory.refresh();
}

function updateDailyEntryDestination(){
  for(const button of $$('[data-personal-view]'))button.hidden=navItemHidden(button.dataset.view);
  const home=dailyHomeView(preferences.hiddenNav,preferences.defaultHome);
  const logo=$('.sidebar .brand');
  const firstVisible=$('#sidebar-navigation [data-view]');
  logo.dataset.view=home||firstVisible?.dataset.view||'calendar';
  if(!home&&firstVisible?.dataset.assetTarget)logo.dataset.assetTarget=firstVisible.dataset.assetTarget;
  else delete logo.dataset.assetTarget;
  logo.href=workspaceHash(logo.dataset.view,{tab:logo.dataset.assetTarget});
  for(const entry of $$('[data-daily-home]')){
    entry.dataset.view=home||'calendar';
    entry.hidden=!home;
  }
}

// 所有"一次改多项"的动作都走这里：预设、整组开关、一键显示。
// 统一在这里做三件事——写偏好、重渲染、给一次可撤销的提示。
function applyNavChange(nextHidden, message){
  const before=[...(preferences.hiddenNav||[])];
  const next=[...new Set(nextHidden.filter((id)=>NAVIGATION_ITEM_IDS.includes(id)))];
  if(allCoreHidden(next)){
    toast("至少保留一个入口，否则侧边栏会空掉","error");
    renderNavVisibilitySettings();
    return;
  }
  if(next.join()===before.join()){renderNavVisibilitySettings();return;}
  preferences.hiddenNav=next;
  savePreferences();
  applyNavigationVisibility();
  renderNavVisibilitySettings();
  if(!navStillVisible(activeView,activeAssetTab))goDefaultHome();
  toast(message,"success",{label:"撤销",onClick:()=>{
    preferences.hiddenNav=before;
    savePreferences();
    applyNavigationVisibility();
    renderNavVisibilitySettings();
    toast("已撤销");
  }});
}

function setNavItemHidden(id,mustHide){
  if(!NAVIGATION_ITEM_IDS.includes(id))return;
  const next=new Set(preferences.hiddenNav||[]);
  if(mustHide)next.add(id);else next.delete(id);
  const label=navigationCatalog().flatMap((group)=>group.items).find((item)=>item.id===id)?.label||"";
  applyNavChange([...next],mustHide?`已隐藏「${label}」`:`已显示「${label}」`);
}

function setNavGroupHidden(groupId,mustHide){
  const group=navigationCatalog().find((item)=>item.id===groupId);
  if(!group)return;
  const next=new Set(preferences.hiddenNav||[]);
  group.items.forEach((item)=>{if(mustHide)next.add(item.id);else next.delete(item.id);});
  applyNavChange([...next],mustHide?`已隐藏「${group.label}」整组`:`已显示「${group.label}」整组`);
}

function renderNavVisibilitySettings(){
  syncProfileCurrentRow();
  const list=$("#nav-visibility-list");
  if(!list)return;
  const hidden=new Set(preferences.hiddenNav||[]);
  if(!botList.enabled)hidden.delete('bot-list');

  // 场景预设：当前隐藏集合与某个预设完全一致时高亮它
  const presets=$("#nav-presets");
  if(presets){
    const current=[...hidden].sort().join();
    presets.innerHTML=NAVIGATION_PRESETS.map((preset)=>{
      const target=presetHidden(preset).filter(id=>botList.enabled||id!=='bot-list').sort().join();
      const active=current===target;
      return `<button type="button" class="nav-preset ${active?"is-active":""}" data-nav-preset="${preset.id}" aria-pressed="${active}"><strong>${escapeHTML(preset.label)}</strong><small>${escapeHTML(preset.description)}</small></button>`;
    }).join("");
  }

  const previousGroups=[...list.querySelectorAll("[data-nav-group]")];
  const expanded=new Set(previousGroups.filter(group=>group.dataset.beforeSearch===undefined?group.open:group.dataset.beforeSearch==="open").map(group=>group.dataset.navGroup));
  const focused=document.activeElement?.dataset;
  list.innerHTML=navigationCatalog().map((group,index)=>{
    if(!botList.enabled)group.items=group.items.filter(item=>item.id!=='bot-list');
    const visible=group.items.filter(item=>!hidden.has(item.id)).length;
    const open=previousGroups.length?expanded.has(group.id):index===0;
    const rows=group.items.map(item=>`<label class="nav-visibility-item ${hidden.has(item.id)?"is-hidden":""}" data-nav-row="${item.id}"><div><strong>${escapeHTML(item.label)}</strong>${item.description?`<small>${escapeHTML(item.description)}</small>`:""}</div><input type="checkbox" data-nav-toggle-item="${item.id}" ${hidden.has(item.id)?"":"checked"} aria-label="${escapeHTML(item.label)}" /></label>`).join("");
    return `<details class="nav-visibility-group" data-nav-group="${group.id}" ${open?"open":""}><summary><strong>${escapeHTML(group.label)}</strong><small>${visible} / ${group.items.length} 已显示</small></summary>
      <div class="appearance-nav-tools"><button type="button" class="link-button" data-nav-group-toggle="${group.id}" data-nav-group-hide="${visible?"1":"0"}">${visible?"整组隐藏":"整组显示"}</button></div>${rows}</details>`;
  }).join("");
  const count=$("#nav-visibility-count");
  count.textContent=hidden.size?`已隐藏 ${hidden.size} 项`:`已显示全部 ${NAVIGATION_ITEM_IDS.length-(botList.enabled?0:1)} 项`;
  // 没有任何隐藏项时「全部显示」是空操作，收起来少一个视觉噪音
  const showAll=$("#nav-visibility-show-all");
  if(showAll)showAll.hidden=hidden.size===0;
  filterNavVisibilityRows();
  if(focused?.navToggleItem)list.querySelector(`[data-nav-toggle-item="${focused.navToggleItem}"]`)?.focus({preventScroll:true});
  if(focused?.navGroupToggle)list.querySelector(`[data-nav-group-toggle="${focused.navGroupToggle}"]`)?.focus({preventScroll:true});
}

// 搜索只过滤列表显示，不改动任何配置；分组标题在组内全被过滤时一起收起。
function filterNavVisibilityRows(){
  const field=$("#nav-visibility-search");
  const query=(field?.value||"").trim().toLocaleLowerCase("zh-CN");
  const list=$("#nav-visibility-list");
  if(!list)return;
  for(const group of list.querySelectorAll("[data-nav-group]")){
    let visible=0;
    for(const row of group.querySelectorAll("[data-nav-row]")){
      const text=(row.textContent||"").toLocaleLowerCase("zh-CN");
      const show=!query||text.includes(query);
      row.hidden=!show;
      if(show)visible+=1;
    }
    group.hidden=visible===0;
    if(query){
      if(group.dataset.beforeSearch===undefined)group.dataset.beforeSearch=group.open?"open":"closed";
      group.open=visible>0;
    }else if(group.dataset.beforeSearch!==undefined){
      group.open=group.dataset.beforeSearch==="open";
      delete group.dataset.beforeSearch;
    }
  }
  $("#nav-search-empty").hidden=Boolean(list.querySelector("[data-nav-group]:not([hidden])"));
}


document.addEventListener("change",(event)=>{
  const input=event.target.closest("[data-nav-toggle-item]");
  if(input)setNavItemHidden(input.dataset.navToggleItem,!input.checked);
});
document.addEventListener("input",(event)=>{
  if(event.target?.id==="nav-visibility-search")filterNavVisibilityRows();
});
// 海报加载失败（豆瓣没收录 / 断网）时摘掉 img，露出卡片底下的胶片占位图；
// 用捕获阶段监听，避免给每个 <img> 挂内联 onerror（CSP 不允许内联脚本）。
document.addEventListener("error", (event) => {
  const img = event.target;
  if (img instanceof HTMLImageElement && img.closest(".movie-poster,.book-cover,.bk-cover")) img.remove();
}, true);
document.addEventListener("click",(event)=>{
  const preset=event.target.closest("[data-nav-preset]");
  if(preset){
    const target=NAVIGATION_PRESETS.find((item)=>item.id===preset.dataset.navPreset);
    if(target)applyNavChange(presetHidden(target),`已套用「${target.label}」`);
    return;
  }
  const groupToggle=event.target.closest("[data-nav-group-toggle]");
  if(groupToggle){
    setNavGroupHidden(groupToggle.dataset.navGroupToggle,groupToggle.dataset.navGroupHide==="1");
    return;
  }
  if(event.target.closest("#nav-visibility-show-all")){
    applyNavChange([],"已显示全部入口");
  }
});

// ── 快捷键设置 ───────────────────────────────────────────────────
// 录制状态放在模块级：keydown 主处理器第一行会检查它，避免录制时又触发一次动作。
let shortcutRecording = "";

function setShortcut(id, key) {
  if (!SHORTCUT_IDS.includes(id)) return false;
  if (key) {
    const taken = conflictingShortcut(preferences.shortcuts, id, key);
    if (taken) { toast(`${formatShortcut(key)} 已被「${taken}」占用`, "error"); return false; }
  }
  preferences.shortcuts = { ...(preferences.shortcuts || {}), [id]: key };
  savePreferences();
  renderShortcutSettings();
  return true;
}

function renderShortcutSettings() {
  const list = $("#shortcut-list");
  if (!list) return;
  const row=item=>{
    const key=effectiveShortcut(preferences.shortcuts,item.id);
    const recording=shortcutRecording===item.id;
    const label=recording?"按下新键…":key?formatShortcut(key):"已停用";
    const aliases=item.aliases?.map(alias=>formatShortcut(alias)).join("、");
    const help=aliases?`<small>备用键 ${escapeHTML(aliases)}</small>`:"";
    return `<div class="shortcut-row" data-shortcut-row="${item.id}"><div class="shortcut-copy"><strong>${escapeHTML(item.label)}</strong>${help}</div>
      <button type="button" class="shortcut-key ${recording?"is-recording":""}" data-shortcut-edit="${item.id}" ${key?"":"disabled"} aria-pressed="${recording}" aria-label="修改「${escapeHTML(item.label)}」的快捷键">${escapeHTML(label)}</button>
      <label class="shortcut-toggle"><input type="checkbox" data-shortcut-enable="${item.id}" ${key?"checked":""} aria-label="启用「${escapeHTML(item.label)}」" />启用</label></div>`;
  };
  const focused=document.activeElement?.dataset;
  list.innerHTML=[["global","全局操作"],["logs","收支账本内"]].map(([scope,title])=>
    `<section class="appearance-shortcut-group"><h3>${title}</h3>${SHORTCUTS.filter(item=>item.scope===scope).map(row).join("")}</section>`
  ).join("");
  if(focused?.shortcutEdit)list.querySelector(`[data-shortcut-edit="${focused.shortcutEdit}"]`)?.focus({preventScroll:true});
  if(focused?.shortcutEnable)list.querySelector(`[data-shortcut-enable="${focused.shortcutEnable}"]`)?.focus({preventScroll:true});
}

document.addEventListener("click", (event) => {
  const edit = event.target.closest("[data-shortcut-edit]");
  if (edit) {
    shortcutRecording = shortcutRecording === edit.dataset.shortcutEdit ? "" : edit.dataset.shortcutEdit;
    renderShortcutSettings();
    if (shortcutRecording) toast("按下要使用的按键，Esc 取消", "success");
    return;
  }
  if (event.target.closest("#shortcuts-reset")) {
    preferences.shortcuts = {};
    shortcutRecording = "";
    savePreferences();
    renderShortcutSettings();
    toast("快捷键已恢复默认");
  }
});

document.addEventListener("change", (event) => {
  const toggle = event.target.closest("[data-shortcut-enable]");
  if (!toggle) return;
  const item = SHORTCUTS.find((entry) => entry.id === toggle.dataset.shortcutEnable);
  if (!item) return;
  if (!setShortcut(item.id, toggle.checked ? item.defaultKey : null)) { renderShortcutSettings(); return; }
  toast(toggle.checked ? "已启用该快捷键" : "已停用该快捷键");
});

function cancelShortcutRecording(){
  if(!shortcutRecording)return;
  const button=document.querySelector(`[data-shortcut-edit="${shortcutRecording}"]`);
  if(button){
    button.textContent=formatShortcut(effectiveShortcut(preferences.shortcuts,shortcutRecording));
    button.classList.remove("is-recording");
    button.setAttribute("aria-pressed","false");
  }
  shortcutRecording="";
}
document.addEventListener("focusin",event=>{
  if(shortcutRecording && event.target.dataset.shortcutEdit!==shortcutRecording)cancelShortcutRecording();
});

// 录制用捕获阶段：先于主 keydown 处理器拿到按键，避免一边录制一边触发动作。
document.addEventListener("keydown", (event) => {
  if (!shortcutRecording) return;
  if(activeView!=="settings"||activeSettingsTab!=="appearance"||settingsSubpages.get("appearance")!=="shortcuts"){
    shortcutRecording="";
    return;
  }
  if(event.key==="Tab"){cancelShortcutRecording();return;}
  event.preventDefault();
  event.stopPropagation();
  if (event.key === "Escape") {
    shortcutRecording = "";
    renderShortcutSettings();
    return;
  }
  const key = normalizeShortcut(event);
  if (!key) return; // 只按了修饰键，继续等
  const id = shortcutRecording;
  shortcutRecording = "";
  if (setShortcut(id, key)) toast(`快捷键已更新为 ${formatShortcut(key)}`);
  else renderShortcutSettings();
}, true);

// ── 前端错误兜底 ─────────────────────────────────────────────────
// 之前页面出错只有控制台痕迹，用户只会看到「好像坏了」。这里统一收集成
// 一条可复制的诊断信息，右下角提示并提供「详情」。
let lastErrorDetail = "";

function describeError(error, context) {
  const message = error?.message || String(error || "未知错误");
  const stack = error?.stack || "";
  return [
    `版本：${VERSION_LABEL}`,
    `时间：${new Date().toISOString()}`,
    `页面：${location.href}`,
    `场景：${context}`,
    `信息：${message}`,
    stack ? `堆栈：\n${stack}` : "",
  ].filter(Boolean).join("\n");
}

function reportClientError(error, context) {
  lastErrorDetail = describeError(error, context);
  try { console.error(`[${context}]`, error); } catch (_) { /* console 不可用时忽略 */ }
  toast("页面出错了", "error", {
    label: "详情",
    onClick: () => {
      $("#error-summary").textContent = "下面是这次错误的诊断信息，可以复制后反馈。";
      $("#error-detail").textContent = lastErrorDetail;
      $("#error-dialog").showModal();
    },
  });
}

window.addEventListener("error", (event) => {
  // 资源加载失败没有 error 对象（比如某张图 404），不打扰用户
  if (!event.error) return;
  reportClientError(event.error, "脚本错误");
});
window.addEventListener("unhandledrejection", (event) => {
  reportClientError(event.reason, "未处理的异步错误");
});
const elementCache = new Map();
// Hot selectors target static shell elements, so resolved nodes are cached
// and only re-queried if the node was detached from the document.
const $ = (selector) => {
  const cached = elementCache.get(selector);
  if (cached && cached.isConnected) return cached;
  const element = document.querySelector(selector);
  if (element) elementCache.set(selector, element);
  return element;
};
const $$ = (selector) => [...document.querySelectorAll(selector)];
const botList = createBotListPlugin({
  root:$('#bot-list-content'), settings:$('#bot-list-settings'), confirmAction, platform:clientPlatform,
  expire:handleAuthExpired, notify:toast, esc:value=>escapeHTML(value),
  ready:()=>appReady && activeView==='bot-list',
  defaultTab:()=>viewSetting(preferences,'bot-list','defaultTab'),
  tabOptions:VIEW_SETTING_GROUPS.find(group=>group.id==='bot-list').fields.find(field=>field.key==='defaultTab').options,
  saveTab(value) {
    setViewSetting(preferences,'bot-list','defaultTab',value);
    savePreferences();
    renderViewPreferences();
  },
  onChange(enabled) {
    if (enabled && navItemHidden('bot-list')) {
      preferences.hiddenNav=preferences.hiddenNav.filter(id=>id!=='bot-list');
      savePreferences();
    }
    applyNavigationVisibility();
    renderNavVisibilitySettings();
  },
});
function activeNavHidden(){
  const hidden=preferences.hiddenNav||[];
  return botList.enabled ? hidden : [...hidden,'bot-list'];
}
$(".nav-list").innerHTML=sidebarNavigationHTML({hidden:activeNavHidden()});
$(".mobile-more-content").innerHTML=mobileNavigationHTML({hidden:activeNavHidden()});

// 版本号只有一个来源（product-config），侧边栏、设置与关于页都读它。
// 用户报问题时最常见的第一个问题就是「你用的哪个版本」。
(() => {
  const footer = $("#app-version");
  if (footer) {
    footer.textContent = VERSION_LABEL;
    footer.title = `版本 ${PRODUCT.version} · 构建 ${PRODUCT.build} · 发布于 ${PRODUCT.releasedAt}`;
  }
  const detail = $("#app-version-detail");
  if (detail) detail.textContent = `${VERSION_LABEL} · 发布于 ${PRODUCT.releasedAt} · ${navigator.onLine ? "在线" : "离线"}`;
})();

$("#check-update").addEventListener("click", async () => {
  const button = $("#check-update");
  if (!("serviceWorker" in navigator)) return toast("当前环境不支持在线更新检查", "error");
  button.disabled = true;
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    if (!registration) return toast("尚未启用离线缓存，刷新页面即可获取最新版本");
    await registration.update();
    await new Promise((resolve) => setTimeout(resolve, 800));
    if (registration.waiting || registration.installing) {
      showAppUpdate();
      toast("发现新版本，按提示刷新即可");
    } else {
      toast(`已是最新版本（${VERSION_LABEL}）`);
    }
  } catch (error) {
    toast(error.message || "检查更新失败", "error");
  } finally {
    button.disabled = false;
  }
});

const rail=createSidebar();
updateDailyEntryDestination();
const featureDirectory=createFeatureDirectory({dialog:$("#mobile-more-sheet"),getAdmin:()=>authUser?.role==='admin',getHidden:activeNavHidden});
const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[character]);
const kind = (id) => LOG_KINDS.find((item) => item.id === id) || LOG_KINDS[0];
const localDateValue = financeDay;
const monthValue = (date = new Date()) => localDateValue(date).slice(0, 7);
// System-created names have localized labels. A custom name stays verbatim
// even if it happens to be a word such as “设置”.
const starterAccounts={cmb_debit:'现金账户',alipay:'零钱账户',provident:'公积金',medical:'医保个人账户'};
function defaultAccountName(row){
  return Boolean(row&&!row.institution&&Object.hasOwn(starterAccounts,row.id)&&starterAccounts[row.id]===row.name);
}
const accountDisplay=row=>defaultAccountName(row)?t(paymentAccountLabel(row)):paymentAccountLabel(row);
const tagPresets=new Set([...Object.values(SYSTEM_TAGS),...COMMON_TAGS,'表格导入']);
const displayTag=tag=>tagPresets.has(tag)?(tag==='日常'?localText('日常','Everyday'):t(tag)):tag;
const accountName = (id) => { const row=account(state,id);return row?paymentAccountLabel(row):"非现金分录"; };
const newID = () => globalThis.crypto?.randomUUID?.() || `operation-${Date.now()}-${Math.random().toString(16).slice(2)}`;

let state = blankLedger();
let bootGeneration = 0;
let snapshotGeneration = 0;
let apiAvailable = false;
let authUser = null;
let authMode = "login";
let registrationOpen = true;
let apiStorage = "local";
let serverPrompts = [];
let activeView = "calendar";
let calendarMonthValue = calendarDate().slice(0,7);
let calendarDay = calendarDate();
let calendarFilter = viewSetting(preferences,"calendar","defaultFilter");
let movieYearFilter='all';
let movieKindFilter='all',movieOrder='latest',moviePage=1,movieTab='library';
let healthYear='';// 健康医疗正在查看的年份，空值代表今年
let lifeFilters={books:"all",movies:"all",travel:"all",visions:"all",insurance:"all",investments:"all",health:"all",medications:"all",loans:"all",vehicles:"all",phones:"all",pets:"all",donations:"all",digital:"all"};
let focusedLoanID="";
let billingSection="", billingCardID="", billingInstallmentID="", billingAnchorActive="";
// 视图设置里的默认筛选要等 lifeFilters 声明后再应用，否则会踩 TDZ。
for(const id of Object.keys(lifeFilters)){const filter=viewSetting(preferences,id,'defaultFilter');if(filter)lifeFilters[id]=filter;}
let lifeSearch={movies:"",books:"",travel:"",visions:"",phones:"",...Object.fromEntries(DESK_VIEWS.map(view=>[view,'']))};
const deskFilters=Object.fromEntries(DESK_VIEWS.map(view=>[view,{}]));
function deskOptions(view){
  return {...deskFilters[view],query:lifeSearch[view],...(view==='health'?{year:healthYear}:view==='vehicles'?{period:garagePeriod}:{})};
}
function clearDesk(view){
  deskFilters[view]={};
  lifeSearch[view]='';
  if(view==='vehicles')garagePeriod='all';
}
let reviewSelection=suggestedReviewPeriod(viewSetting(preferences,'review','period'));
const reviewDrafts=new Map(),savingReviews=new Set();
let activeLogKind = "expense";
let activeLogFilter = "all";
let activeAssetTab = "accounts";
let assetFilterOwner = null;
let benefitFilter={};
function defaultAssetFilters(tab,kind="all") {
  return {query:"",kind,sort:viewSetting(preferences,"assets",tab==="possessions"?"inventorySort":"accountSort"),nonzero:false};
}
let assetFilters = {accounts:defaultAssetFilters("accounts"), possessions:defaultAssetFilters("possessions")};
let securityMonth = "";
let logSearch = "";
let logMonth = "";
let logFlow = "", logCategory = "", logBucket = "";
let logSource = "";
let logDateScope = null;
let logAccount = "";
let logPlan = "", logTrip = "", logVisit = "";
let logSort = viewSetting(preferences,"logs","sort");
let syncTimer;
let promptSnapshotInitialized = false;

let notificationReadCache = null,notificationReadOwner='';

function readNotificationIDs() {
  const key=scopedKeys().notificationsRead;
  if (notificationReadCache&&notificationReadOwner===key) return notificationReadCache;
  notificationReadOwner=key;
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    notificationReadCache = new Set(Array.isArray(value) ? value.map(String) : []);
  } catch (_) {
    notificationReadCache = new Set();
  }
  return notificationReadCache;
}

function writeNotificationIDs(ids) {
  localStorage.setItem(scopedKeys().notificationsRead, JSON.stringify([...ids].slice(-200)));
  notificationReadOwner=scopedKeys().notificationsRead;
  notificationReadCache = ids;
}

window.addEventListener("storage", (event) => {
  if (event.key?.startsWith(NOTIFICATION_READ_KEY) || event.key?.startsWith(NOTIFICATION_SENT_KEY)) notificationReadCache = null;
});

let localPromptCache;
function promptItems() {
  if(serverPrompts.length)return serverPrompts;
  const day=financeDay(),days=state.notificationSettings?.reminderDays||preferences.daysAhead;
  if(localPromptCache?.state===state&&localPromptCache.day===day&&localPromptCache.days===days)return localPromptCache.items;
  const items=reminderEvents(state,new Date(),{daysAhead:days});
  localPromptCache={state,day,days,items};
  return items;
}

function unreadNotificationCount(prompts = promptItems()) {
  const read = readNotificationIDs();
  return prompts.filter((item) => !read.has(String(item.id))).length;
}

function updateNotificationBadge(prompts = promptItems()) {
  const count = unreadNotificationCount(prompts);
  const badge = $("#notification-count");
  if (badge) {
    badge.textContent = count > 99 ? "99+" : String(count);
    badge.title="未读消息数量";badge.setAttribute("aria-label",`${count} 条未读消息`);
    badge.hidden = count === 0;
    badge.closest('button')?.setAttribute('aria-label',count?`待办与提醒，${count} 条未读`:'待办与提醒');
  }
}

async function persistNotificationSettings(settings,strict=false) {
  const saveOwner=scopedKeys().state;
  const previous=state.notificationSettings||{};
  const proposed={...previous,...settings};
  if(!strict){state={...state,notificationSettings:proposed};persistLocal({flash:false});}
  if(!apiAvailable){if(strict)throw new Error('服务器未连接，请恢复网络后保存');return false;}
  try{
    const response=await fetch('/api/notification-settings',{method:'PUT',headers:{...ledgerHeaders(authUser),'content-type':'application/json'},body:JSON.stringify(settings)});
    const payload=await response.json();if(response.status===401){handleAuthExpired();throw new Error('登录已过期，请重新登录后保存设置');}if(!response.ok)throw new Error(payload.error||'服务器未保存设置');
    if(saveOwner!==scopedKeys().state||authUser?.sharedRole==='read')throw new Error('账户已切换，请在当前账户重新核对设置');
    state={...state,notificationSettings:payload.settings};persistLocal({flash:false});return true;
  }catch(error){if(strict)throw error;return false;}
}


let pushControlGeneration=0;
function updateNotificationControls() {
  for(const id of ['notification-start-hour','preference-days']){const row=document.getElementById(id)?.closest('.settings-row');if(row)row.hidden=state.notificationSettings?.attention!==undefined;}
  const pushButton=$("#enable-push"),generation=++pushControlGeneration;
  if(!isSecureContext||!('serviceWorker' in navigator)||!('PushManager' in window)){pushButton.disabled=true;pushButton.textContent='需 HTTPS 与浏览器支持';}
  else navigator.serviceWorker.getRegistration().then(r=>r?.pushManager.getSubscription()).then(subscription=>{if(generation===pushControlGeneration){pushButton.disabled=false;pushButton.textContent=subscription?'关闭本设备后台推送':'开启后台推送';}}).catch(()=>{});
  if(state.notificationSettings?.reminderDays)$("#preference-days").value=String(state.notificationSettings.reminderDays);
  const hour=$("#notification-start-hour");if(hour)hour.value=String(state.notificationSettings?.digestHour??9);
  const enabled = Boolean(state.notificationSettings?.pushEnabled);
  const toggle = $("#notification-push-toggle");
  const support = $("#notification-support");
  if (toggle) {
    toggle.textContent = enabled ? "已开启" : "开启提醒";
    toggle.classList.toggle("is-enabled", enabled);
  }
  if (support) {
    support.textContent = typeof window.Notification === "undefined"
      ? "当前浏览器不支持通知"
      : window.Notification.permission === "granted" ? "浏览器通知已授权" : "点击开启后申请权限";
  }
}

async function togglePushNotifications() {
  const enabled = Boolean(state.notificationSettings?.pushEnabled);
  if (!enabled) {
    if (typeof window.Notification === "undefined") return toast("当前浏览器不支持通知", "error");
    let permission = window.Notification.permission;
    if (permission === "default") permission = await window.Notification.requestPermission();
    if (permission !== "granted") return toast("未获得浏览器通知权限，站内消息仍可正常使用", "error");
  }
  await persistNotificationSettings({ pushEnabled: !enabled });
  updateNotificationControls();
  toast(!enabled ? "浏览器提醒已开启" : "浏览器提醒已关闭");
}

function notifyNewPrompts(prompts) {
  const ids = prompts.map((item) => String(item.id));
  let sent = new Set();
  try {
    const value = JSON.parse(localStorage.getItem(NOTIFICATION_SENT_KEY) || "[]");
    sent = new Set(Array.isArray(value) ? value.map(String) : []);
  } catch (_) {
    sent = new Set();
  }
  if (!promptSnapshotInitialized) {
    promptSnapshotInitialized = true;
    localStorage.setItem(scopedKeys().notificationsSent, JSON.stringify(ids.slice(-200)));
    return;
  }
  const fresh = prompts.filter((item) => !sent.has(String(item.id)));
  if (state.notificationSettings?.pushEnabled && typeof window.Notification !== "undefined" && window.Notification.permission === "granted") {
    fresh.slice(0, 3).forEach((item) => new window.Notification("家底册 · 数据提示", { body: `${item.title}：${item.note}` }));
  }
  localStorage.setItem(scopedKeys().notificationsSent, JSON.stringify([...sent, ...ids].slice(-200)));
}


function pendingOperations() {
  try {
    const value = JSON.parse(localStorage.getItem(scopedKeys().pending) || "[]");
    return Array.isArray(value) ? value : [];
  } catch (_) {
    return [];
  }
}

function savePendingOperations(operations) {
  localStorage.setItem(scopedKeys().pending, JSON.stringify(operations));
}

function enqueuePending(type, input) {
  const operations = pendingOperations();
  if (!operations.some((item) => item.input?.id === input.id)) operations.push({ type, input, ledger:ledgerContext(authUser), queuedAt: new Date().toISOString() });
  savePendingOperations(operations);
}

const mutationEndpoint = { log: "/api/log", account: "/api/account", record: "/api/record" };
const localMutation = { log: applyLog, account: applyAccount, record: applyRecord };
const PENDING_OPERATIONS_LIMIT = 1000;

function requireLedgerSupport(type,input) {
  if(authUser?.id&&missingLedgerCapability(sessionCapabilities,type,input))
    throw new ValidationError(localText("服务端暂不支持这项关联，请升级服务后重试","This service cannot save the link. Update it and try again."));
}

function mutationReceived(payload,type,input){
  if(!isValidState(payload))return false;
  if(type!=='log'||!input.id)return true;
  const saved=payload.logs.find(l=>l.id===input.id);
  if(!saved)return false;
  if(input.tripVisit){
    const trip=payload.trips?.find(t=>t.id===input.tripID);
    // A later reassignment can change the current stop. The original
    // posting event is still a valid receipt for the queued operation.
    const posted=trip?.receiptHistory?.some(row=>row.action==='postedAtVisit'&&row.logID===input.id&&row.visitID===input.tripVisit.visitID);
    if(!posted&&!(saved.tripID===input.tripID&&trip?.spendLinks?.some(l=>l.logID===input.id&&l.visitID===input.tripVisit.visitID)))return false;
  }
  return !input.renewal||!!saved.renewalReceipt&&billingKey(saved.renewalReceipt)===billingKey(input.renewal)&&saved.renewalReceipt.day===input.renewal.day;
}

async function flushPendingOperations(serverState, isCurrent = () => true) {
  const operations = pendingOperations();
  // Preflight the complete queue before posting a prefix to an older service.
  for(const op of operations){
    if(op.ledger!==undefined&&op.ledger!==ledgerContext(authUser))throw new ValidationError("离线操作属于另一个账本");
    requireLedgerSupport(op.type,op.input);
  }
  let latest = serverState;
  for (let index = 0; index < operations.length; index += 1) {
    if (!isCurrent()) return latest;
    const operation = operations[index];
    const response = await fetch(mutationEndpoint[operation.type], { method: "POST", headers: { ...ledgerHeaders(authUser),"content-type": "application/json" }, body: JSON.stringify(operation.input) });
    const payload = await response.json();
    if (!isCurrent()) return latest;
    if (!response.ok) {
      savePendingOperations(operations.slice(index));
      throw new ValidationError(payload.error || "离线记录无法自动合并");
    }
    if(!mutationReceived(payload,operation.type,operation.input))
      throw new ValidationError(localText("未收到完整记账回执，请核对后重试","Incomplete posting receipt. Check the ledger and retry."));
    latest = payload;
    savePendingOperations(operations.slice(index + 1));
  }
  return latest;
}

function setLoading(active) {
  $("#app-loading").classList.toggle("active", active);
  $("#app-loading").setAttribute("aria-hidden", String(!active));
}

function setSyncStatus(mode, text) {
  const target = $("#sync-status");
  if (!target) return;
  target.className = `sidebar-sync ${mode === "local" ? "offline" : mode === "server" ? "server" : mode === "error" ? "error" : ""}`;
  target.title = text;
  const visible = $("#workspace-sync-status");
  visible.dataset.status = mode;
  visible.title = text;
  const connected = authUser?.sharedLedger ? (authUser.sharedRole==='read'?'共享 · 只读':'家庭共享') : '已连接';
  visible.querySelector("span").textContent = mode === "server" ? connected : mode === "local" ? "本机模式" : mode === "error" ? "同步待处理" : "连接中";
  visible.setAttribute("aria-label", `${text}，查看运行状态`);
}

const localLedgerCache = new LocalLedgerCache(localStorage, { onError: () => setSyncStatus("error", "浏览器存储空间不足") });
function flushLocalCache() { localLedgerCache.flush(); }

function persistLocal({ flash = true } = {}) {
  if (!appReady) return;
  localLedgerCache.save(scopedKeys().state, state, !apiAvailable);
  const queued = pendingOperations().length;
  if (!apiAvailable && queued) setLedgerStatus("offline", `有 ${queued} 条记录待同步。连接恢复后重试，同步完成前请保留此设备的数据。`);
  if (flash) {
    window.clearTimeout(syncTimer);
    setSyncStatus(apiAvailable ? "server" : "local", apiAvailable ? "已同步到服务器" : "刚刚保存到本机");
    syncTimer = window.setTimeout(() => setSyncStatus(apiAvailable ? "server" : "local", apiAvailable ? `已连接 · ${apiStorage === "mysql" ? "MySQL" : "JSON"}` : "本机离线模式"), 1400);
  }
}

// 某些浏览器在离线重开标签页后不会触发 online。只在断线状态下探测，
// 网络恢复且不打断编辑时，沿用 boot 的账户核验与待同步队列。
let reconnectTimer, reconnectDelay = 5000, probingConnection = false;
function scheduleReconnect() {
  clearTimeout(reconnectTimer);
  if ($("#workspace").dataset.ledgerStatus !== "offline") return;
  reconnectTimer = setTimeout(recoverConnection, reconnectDelay);
}
async function recoverConnection() {
  if (probingConnection || $("#workspace").dataset.ledgerStatus !== "offline") return;
  const safeToReload = () => document.visibilityState === "visible" && canRefreshLedger()
    && !document.activeElement?.matches("input, textarea, select, [contenteditable=true]");
  if (!navigator.onLine || !safeToReload()) return scheduleReconnect();
  probingConnection = true;
  const generation = bootGeneration;
  const request = new AbortController();
  const timeout = setTimeout(() => request.abort(), 6000);
  try {
    const response = await fetch("/api/health", {cache:"no-store",signal:request.signal});
    if (!response.ok) throw new Error("服务尚未恢复");
    if (generation !== bootGeneration || !safeToReload() || $("#workspace").dataset.ledgerStatus !== "offline") return;
    if (apiAvailable && !pendingOperations().length) {
      setSyncStatus("server", "网络已恢复");
      setLedgerStatus("ready");
      refreshPrompts();
    } else {
      // 健康端点可达时账本仍可能暂不可读。成功进入 ready 才将重试间隔复原。
      reconnectDelay = Math.min(60000, reconnectDelay * 2);
      await boot();
    }
  } catch {
    reconnectDelay = Math.min(60000, reconnectDelay * 2);
  } finally {
    clearTimeout(timeout);
    probingConnection = false;
    if (generation === bootGeneration) scheduleReconnect();
  }
}
function setLedgerStatus(status, text = "") {
  $("#workspace").dataset.ledgerStatus = status;
  if (status === "ready") reconnectDelay = 5000;
  scheduleReconnect();
  $("#workspace").setAttribute("aria-busy", String(status === "loading"));
  const notice = $("#ledger-status-notice");
  notice.hidden = status === "ready";
  notice.dataset.status = status;
  $("#ledger-status-title").textContent = ({loading:"正在载入你的账本",offline:"正在查看本机账本副本",unavailable:"暂时无法读取账本"})[status] || "";
  $("#ledger-status-message").textContent = text;
  $("#retry-ledger").hidden = status === "loading";
  $("#ledger-status-help").hidden = status !== "offline";
  $$("[data-view-primary]").forEach(button => { button.disabled = ["loading", "unavailable"].includes(status); });
}

document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushLocalCache(); });
window.addEventListener("pagehide", flushLocalCache);

async function commitMutation(type, input) {
  if (!appReady) throw new ValidationError("账本尚未载入，请先恢复连接后再操作");
  if (authUser?.sharedRole === 'read') throw new ValidationError('当前为只读账本');
  const generation=bootGeneration,scope=reviewScope();
  const assertCurrent=()=>{
    if(generation!==bootGeneration||!appReady||scope!==reviewScope()||authUser?.sharedRole==='read')
      throw new ValidationError("当前账本已切换，请刷新后重新核对");
  };
  setLoading(true);
  try {
    if (apiAvailable) {
      try {
        requireLedgerSupport(type,input);
        const stable=type==='log'&&input.id&&input.tripVisit;
        const body=JSON.stringify(input);
        const send=()=>fetch(mutationEndpoint[type],{method:'POST',headers:{...ledgerHeaders(authUser),
          'content-type':'application/json'},body,...(stable?{signal:AbortSignal.timeout(15000)}:{})});
        let response;
        try{response=await send();}catch(error){if(!stable)throw error;}
        assertCurrent();
        // A lost response can follow a committed posting. Reuse its id and
        // date, and never reinterpret a denied request as an offline expense.
        if(stable&&(!response||[502,503,504].includes(response.status))){
          await new Promise(resolve=>setTimeout(resolve,400));
          assertCurrent();
          response=await send();
          assertCurrent();
        }
        if(response.status===401){
          handleAuthExpired();
          throw new ValidationError("登录已过期，请重新登录");
        }
        if(!response.ok){
          const error=await response.json().catch(()=>null);
          throw new ValidationError(error?.error||"服务器拒绝了这次操作");
        }
        const payload=await response.json();
        assertCurrent();
        if(!mutationReceived(payload,type,input))throw new Error('Missing saved state');
        state = payload;
        persistLocal();
        return;
      } catch (error) {
        if (error instanceof ValidationError) throw error;
        assertCurrent();
        apiAvailable = false;
        apiStorage = "local";
        setSyncStatus("error", "服务器不可用，操作已加入待同步队列");
        setLedgerStatus("offline", "新记录暂存在此设备，连接恢复后会同步。请在同步完成后退出登录。");
      }
    }
    const queued = pendingOperations();
    if (queued.length >= PENDING_OPERATIONS_LIMIT && !queued.some((item) => item.input?.id === input.id)) {
      throw new ValidationError(`离线待同步队列已满（${PENDING_OPERATIONS_LIMIT} 条），请先恢复网络连接同步`);
    }
    state = localMutation[type](state, input);
    enqueuePending(type, input);
    persistLocal();
  } finally {
    if(generation===bootGeneration)setLoading(false);
  }
}

function sayEntryDuplicate(duplicate,day){
  const payer=state.accounts.find(a=>a.id===duplicate.log.entries[0]?.accountID);
  const value=nativeAmount(duplicate.amount,payer?.currency);
  return localText(`${day} 已登记“${duplicate.log.title}” ${value}。只有确认为另一笔交易时才继续。`,
    `${duplicate.log.title} (${value}) was recorded on ${day}. Continue only if this is a separate transaction.`);
}
async function commitLog(input) {
  return commitMutation("log", { ...input, id: input.id || newID() });
}

async function commitAccount(input) {
  return commitMutation("account", { ...input, id: input.id || newID() });
}

async function commitRecord(input) {
  const normalized = { ...input, id: input.id || newID() };
  if (normalized.recordType === "possession" && normalized.purchaseStatus === "purchased") normalized.purchaseLogID ||= newID();
  if(['tripLogLink','tripTicket','tripTicketDelete'].includes(normalized.recordType))normalized.tripOperation ||= newID();
  if(normalized.recordType==='tripLogLink'&&normalized.expectedPayment!==undefined)
    return commitReviewAction(normalized);
  return commitMutation("record", normalized);
}

function handleAuthExpired() {
  documentFiles.clear();
  connections.clear();
  apiSettings.clear();
  financeAssistantUI.reset();
  modelHistory.render(false);
  botHistory.render(false);
  screenshotArchive.render(false);
  cardNumberDialog.close();
  creditLimitDialog.close();
  aiModelSettings.clear();
  reminders.clear(); messageEditor.clear(); monthlyUI.close();
  gamesUI.clear();
  securitySettings.clear();
  clearAdminData();
  const expired=Boolean(authUser?.id);
  showAuthScreen({directLogin:expired});
  if(expired)$("#auth-error").textContent="登录已过期，请重新登录";
}

const gamesUI=createGamesUI({confirmAction,getLayout:()=>viewSetting(preferences,'games','layout'),getCovers:()=>viewSetting(preferences,'games','covers'),
  saveLayout:value=>{setViewSetting(preferences,'games','layout',value);savePreferences();},refresh:()=>syncChatLedger(undefined,{required:true}),
  writable:()=>appReady&&authUser?.sharedRole!=='read',getDefaultSort:()=>viewSetting(preferences,'games','sort'),getState:()=>state,getOwner:()=>scopedKeys().state,isReady:()=>appReady,commitRecord,onChange:renderAfterMutation,notify:toast,viewLog:openLogDetail});
$("#game-cost-form select[name=costKind]").innerHTML=Object.entries(GAME_COST_KINDS).map(([v,l])=>`<option value="${v}">${l}</option>`).join('');
async function writeMonthly(input){
  if(!appReady||!apiAvailable||pendingOperations().length)throw new ValidationError('请先连接服务器并完成账本同步');
  const scope=scopedKeys().state;
  const response=await fetch('/api/monthly-review',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(input)});
  const payload=await response.json();
  if(scope!==scopedKeys().state)throw new ValidationError('当前账户已变化');
  if(!response.ok){
    if(response.status===409)await syncChatLedger();
    throw new ValidationError(payload.error||'保存失败，请重试');
  }
  state=payload;persistLocal({flash:false});renderAfterMutation();
}
const monthlyUI=createMonthlyUI({payments:()=>paymentReview.preview(),getState:()=>state,canEdit:()=>authUser?.sharedRole!=='read',isReady:()=>appReady,
  write:writeMonthly,accounts:selectOptions,toast,
  edit:row=>row.kind==='salary'?openPayslip('',row.month):openRecordDialog('socialSecurity','',{month:row.month})});
const messageEditor = createMessageEditor({getState:()=>state,getOwner:()=>scopedKeys().state,onSave:settings=>persistNotificationSettings(settings,true),notify:toast,isReady:()=>appReady&&apiAvailable,canWrite:()=>authUser?.sharedRole!=='read'});
const reminders = createReminderSettings({getState:()=>state,getUser:()=>authUser,onSave:settings=>persistNotificationSettings(settings,true),notify:toast,isReady:()=>appReady&&apiAvailable});
const renderAppleInbox=createAppleInbox(()=>authUser,calendarSourceSummary,confirmAction);
const apiSettings=createApiSettings({getUser:()=>authUser,connected:()=>appReady&&apiAvailable,copy:text=>clientPlatform.copyText(text),confirmAction});
const connections = createConnectionsUI({getState:()=>state,getUser:()=>authUser,isReady:()=>appReady&&apiAvailable,notify:toast,onExpired:handleAuthExpired,confirmAction});
const ledgerUpdates = createLedgerUpdates({refresh:refreshLedger,notify:toast});
function changeLedgerSession() {
  document.querySelectorAll('dialog[open]').forEach(dialog=>dialog.close());
  $('#toast-region').replaceChildren();
  resetLogFilters();
  return boot();
}
async function syncChatLedger(id,{open=false,required=false,manual=false,review=false}={}){
    const owner=authUser?.id;
    const previous=state;
    const generation=bootGeneration;
    try{
      const response=await fetch('/api/state',{cache:'no-store',headers:ledgerHeaders(authUser)});
      if (generation !== bootGeneration || owner !== authUser?.id) return;
      if(response.status===401)return handleAuthExpired();
      if(response.status===409)return changeLedgerSession();
      if(!response.ok)throw Error('无法载入最新流水');
      const ledger=await response.json();
      if(!isValidState(ledger))throw Error('账本数据未能完整载入');
      if (manual) {
        const session = await fetch('/api/auth/me',{cache:'no-store'});
        if (generation !== bootGeneration || owner !== authUser?.id) return;
        if (session.status === 401) return handleAuthExpired();
        const embedded = !owner && session.status===404;
        if (!session.ok && !embedded) throw Error('无法核对当前账本身份');
        const {user} = embedded ? {} : await session.json();
        if (generation !== bootGeneration || owner !== authUser?.id) return;
        if (!embedded && (!owner || owner !== user?.id || !!user.sharedLedger !== !!authUser.sharedLedger || user.sharedRole !== authUser.sharedRole)) {
          return changeLedgerSession();
        }
        if (!canRefreshLedger()) throw Error('请完成当前编辑后再刷新');
      }
      if(generation!==bootGeneration || owner!==authUser?.id || !appReady)return;
      if(state===previous&&!pendingOperations().length){
        state=ledger;
        persistLocal({flash:false});
        renderAfterMutation();
        if (manual) {
          setSyncStatus('server','已获取最新账本');
          ledgerUpdates.refreshed(previous,ledger,review);
          refreshPrompts();
        } else ledgerUpdates.clearNotice();
      }else if(required)throw Error('有待同步或刚发生的账本更改，请稍后重新载入。');
      if(open){
        if(state.logs.some(log=>log.id===id))openLogDetail(id);
        else toast(ledger.logs.some(log=>log.id===id)?'账本正在同步，请稍后打开流水':'这笔流水已经移除','error');
      }
    }catch(error){if(required)throw error;toast(error.message,'error');}
}
function canRefreshLedger() {
  return !document.querySelector('dialog[open], #app-loading.active') && !hasUnsavedBudgetDrafts();
}
async function refreshLedger({review=false}={}) {
  const button = $('#refresh-ledger');
  if (button.disabled || !appReady) return;
  if (!canRefreshLedger()) return toast('请完成当前编辑后再刷新','error');
  if (!apiAvailable || pendingOperations().length) return toast('请先重试连接并同步本机记录','error');
  button.disabled = true;
  button.setAttribute('aria-busy','true');
  try {
    await syncChatLedger(undefined,{manual:true,required:true,review});
  } catch (error) {
    toast(error.message || '刷新失败，请稍后再试','error');
  } finally {
    button.disabled = false;
    button.removeAttribute('aria-busy');
  }
}
$('#refresh-ledger').addEventListener('click',refreshLedger);
const openLatestChatLog=id=>syncChatLedger(id,{open:true});
const chatActivity = createChatActivityUI({getState:()=>state,getUser:()=>authUser,isReady:()=>appReady&&apiAvailable,
  notify:toast,onExpired:handleAuthExpired,onOpen:openLatestChatLog,onRecorded:syncChatLedger});
const financeAssistantUI = createFinanceAssistantUI({getState:()=>state,getUser:()=>authUser,isReady:()=>appReady&&apiAvailable,
  getContext:()=>({view:activeView,tab:activeView==='assets'?activeAssetTab:activeView==='settings'?activeSettingsTab:''}),
  onExpired:handleAuthExpired,onOpen:openLatestChatLog,onRecorded:syncChatLedger,onActivity:chatActivity.refresh,notify:toast,
  commit:async input=>{if(input)await commitRecord(input);else await syncChatLedger();renderAfterMutation();}});
const ruleSettings = createRuleSettings({getState:()=>state,getUser:()=>authUser,isReady:()=>appReady,commitRecord,
  reload:()=>syncChatLedger(undefined,{required:true}),onSaved:renderAfterMutation,notify:toast});
const modelHistory=createModelHistory({getUser:()=>authUser,isReady:()=>appReady&&apiAvailable,onExpired:handleAuthExpired,confirmAction});
const screenshotArchive=createScreenshotArchive({notify:toast,onRecorded:syncChatLedger,getUser:()=>authUser,isReady:()=>appReady&&apiAvailable,onExpired:handleAuthExpired,confirmAction});
const botHistory=createBotHistory({getUser:()=>authUser,isReady:()=>appReady&&apiAvailable,onExpired:handleAuthExpired});
let activeActivityTab='bots',activeActivityChannel='',activeActivityDraft='';

let pendingCardAccess = location.hash.startsWith('#payments?') && window.isSecureContext
  ? new URLSearchParams(location.hash.split('?')[1]).get('cardAccess') : '';
const facePicker=createFacePicker({getState:()=>state,commitRecord,onChange:renderAfterMutation,themeOf:cardFaceTheme});
const creditLimitDialog=createCreditLimitDialog({getState:()=>state,canWrite:()=>appReady&&authUser?.sharedRole!=='read',commitRecord,onChange:renderAfterMutation});
const cardNumberDialog=createCardNumberDialog({getUser:()=>authUser,onExpired:handleAuthExpired,onSaved:tail=>{
  toast('完整卡号已保存 · 尾号 '+tail);
  syncChatLedger();
}});
const aiModelSettings=createAIModelSettings({getUser:()=>authUser,isReady:()=>appReady&&apiAvailable,onExpired:handleAuthExpired,confirmAction});
const securitySettings=createSecuritySettingsUI({getState:()=>state,getOwner:()=>scopedKeys().state,isReady:()=>appReady,commitRecord,onChange:renderAfterMutation,notify:toast});
$("#record-form .form-grid").insertAdjacentHTML('beforeend',benefitRuleFormHTML());
const attentionUI=createAttentionUI({onReview:()=>paymentReview.render(),getState:()=>state,isReady:()=>appReady,getOwner:()=>scopedKeys().state,onSave:settings=>persistNotificationSettings(settings,true),commitRecord,onChange:renderAfterMutation,onRouteChange:syncWorkspaceRoute,notify:toast,openBenefit:(id,cardID)=>openRecordDialog('benefit',id,{linkedAccountID:cardID}),canEdit:()=>authUser?.sharedRole!=='read',openSource:openAttentionSource});


const BACKUP_REMINDER_MS = 30 * 24 * 60 * 60 * 1000;

function remindAboutBackup() {
  if (!preferences.lastExportAt) return;
  const elapsed = Date.now() - new Date(preferences.lastExportAt).getTime();
  const today = localDateValue();
  if (elapsed > BACKUP_REMINDER_MS && preferences.lastBackupReminderDay !== today) {
    preferences.lastBackupReminderDay = today;
    savePreferences();
    toast("已超过 30 天未导出备份，建议到「设置 · 数据与备份」导出一次");
  }
}

function showAuthScreen({directLogin=false}={}) {
  receiptCheck.clear();
  renewalCheck.clear();
  policyCheck.clear();
  paymentReview.clear();
  scheduleCheck.clear();
  tripCheck.clear();
  sourceReview.clear();
  localPromptCache=undefined;
  entryGuide.cancel();
  if(botList.syncUser(null))applyNavigationVisibility();
  ledgerUpdates.clear();
  resetLogFilters();
  rail.close();
  attentionUI.clear();
  networkUI.clear();
  securitySettings.clear();
  clearAdminData();
  closeAccountMenu();
  accountCenter.clear();
  cloudPanel.render("");
  statementCenter.clear();
  travelActions.close();travelMapSelection.routes.clear();
  Object.assign(travelMapSelection,{day:'',focusVisit:'',tripID:'',stop:0,undo:null});
  documentFiles.clear();
  accountAvatar.clear();
  runtimeView.clear();
  bootGeneration += 1;
  snapshotGeneration += 1;
  flushLocalCache();
  rememberBudgetDraft();
  $$("dialog[open]").forEach(dialog => dialog.close());
  appReady = false;
  state = blankLedger();
  chatActivity.render(false);
  modelHistory.render(false);
  botHistory.render(false);
  screenshotArchive.render(false);
  for(const id of ['activity-delivery','security-events','security-events-pager','admin-audit-table'])document.getElementById(id).replaceChildren();
  netWorthSnapshots = [];
  apiAvailable = false;
  preferences.recentAmounts = [];
  preferences.recentCategories = [];
  authUser=null;
  setLoading(false);
  if(directLogin||localStorage.getItem(ENTRY_SEEN_KEY)==="1")openEntryAuth("login");
  else showWelcome();
  financeAssistantUI.render(false);
}

function displayEntryScreen(id){
  document.body.classList.remove("entry-pending");
  document.body.classList.toggle("auth-active",Boolean(id));
  for(const screen of ["welcome-screen","auth-overlay","first-setup"])$("#"+screen).hidden=screen!==id;
}
function showWelcome({unavailable=false,review=false}={}){
  if(!review&&!localStorage.getItem(LANGUAGE_KEY)&&!localStorage.getItem(ENTRY_SEEN_KEY)&&!localStorage.getItem(LAST_USER_KEY)){
    const suggested=preferredLanguage(navigator.languages?.length?navigator.languages:[navigator.language]);
    if(suggested==="en")setLanguage(suggested,{save:true});
  }
  entryGuide.reset();
  displayEntryScreen("welcome-screen");
  $("#welcome-screen").toggleAttribute("data-entry-review",review);
  $("#entry-return").hidden=$("#entry-configure").hidden=!review;
  for(const button of $$("#welcome-screen [data-entry-auth]")){
    if(review){button.hidden=true;continue;}
    if(button.dataset.entryAuth==="register")button.hidden=unavailable||!registrationOpen;
    else if(button.id==="entry-invite-login")button.hidden=unavailable||registrationOpen;
    else button.hidden=unavailable||!registrationOpen;
  }
  $("#entry-retry").hidden=!unavailable;
  $("#entry-connection-message").textContent=review?"":unavailable?"暂时无法连接到账本服务。":registrationOpen?"":"此服务由管理员开通账户。";
  $("#welcome-heading").focus({preventScroll:true});
}
function openEntryAuth(mode){
  if(mode==="register"&&!registrationOpen)return;
  localStorage.setItem(ENTRY_SEEN_KEY,"1");
  displayEntryScreen("auth-overlay");
  setMfaMode(false);
  setAuthMode(mode);
  $$('.auth-tab[data-auth-tab="register"]').forEach(tab=>{tab.hidden=!registrationOpen;});
  $("#auth-username").focus({preventScroll:true});
}
function hideAuthScreen(){
  displayEntryScreen("");
}

const initialSetupKey=()=>scopedKeys().state+":first-setup-pending";
function firstSetupPending(){
  return Boolean(authUser?.id&&(authUser.id===firstSetupOwner||localStorage.getItem(initialSetupKey())==="1"));
}
const entryGuide=createEntryGuide({
  onFinish:finishFirstSetup,applyTheme,
  refreshLanguage(){
    if(appReady&&!document.body.classList.contains('auth-active')){
      renderViewState();
      renderActiveView();
    }
  }
});
function openFirstSetup(){
  if(!appReady)return toast("账本尚未载入，请先重试连接","error");
  displayEntryScreen("first-setup");
  const first=firstSetupPending();
  firstSetupReturn=first?null:locationRoute();
  entryGuide.open({preferences,initial:first,canEdit:authUser?.sharedRole!=="read",
    accounts:Object.values(expensePaymentChoices(state).groups).some(group=>group.length>0)});
}
function finishFirstSetup(action,selection){
  if(!appReady||$("#first-setup").hidden)return;
  if(action!=="skip"){
    const selected=selection.defaultHome;
    if(FIRST_HOME_VIEWS.includes(selected)){
      if(selected!==preferences.defaultHome&&navItemHidden(selected)){
        preferences.hiddenNav=preferences.hiddenNav.filter(id=>id!==selected);
      }
      preferences.defaultHome=selected;
    }
    preferences.theme=selection.theme;
    preferences.moneyStyle=selection.moneyStyle;
    savePreferences();
    applyTheme();setCompactMoneyEnabled(preferences.moneyStyle==="compact");
    applyNavigationVisibility();updateDailyEntryDestination();syncPreferencesFields();
  }
  if(firstSetupPending()){
    firstSetupOwner="";
    localStorage.removeItem(initialSetupKey());
    localStorage.setItem(scopedKeys().state+":setup-dismissed","true");
  }
  hideAuthScreen();
  const home=workspaceRoute(workspaceHash(dailyHomeView(preferences.hiddenNav,preferences.defaultHome)||"calendar"));
  const returning=(action==="skip"||action==="enter")&&firstSetupReturn;
  const next=action==="account"?workspaceRoute("#assets?tab=accounts"):returning||home;
  firstSetupReturn=null;
  applyWorkspaceRoute(next);
  render();
  if(returning)$("#view-"+activeView+" [data-reopen-setup]")?.focus({preventScroll:true});
  if(action==="account")openRecordDialog("account");
  else if(action==="import")statementCenter.open();
  else if(action==="log")openLogDialog('expense');
  else $("#page-title").focus?.({preventScroll:true});
}
$("#welcome-screen").addEventListener("click",event=>{
  const action=event.target.closest("[data-entry-auth]");
  if(action&&!action.hidden)openEntryAuth(action.dataset.entryAuth);
});
function closeWelcomeReview(){
  if(!appReady||$("#welcome-screen").hidden||!$("#welcome-screen").hasAttribute("data-entry-review"))return;
  setLanguage(savedLanguage());
  hideAuthScreen();
  $("#about-intro [data-reopen-setup]")?.focus({preventScroll:true});
}
$("#entry-return").addEventListener("click",closeWelcomeReview);
$("#entry-configure").addEventListener("click",openFirstSetup);
document.addEventListener("keydown",event=>{
  if(event.key!=="Escape"||event.defaultPrevented||event.isComposing||$("#welcome-screen").hidden||!$("#welcome-screen").hasAttribute("data-entry-review"))return;
  event.preventDefault();
  closeWelcomeReview();
});
$("#entry-back").addEventListener("click",()=>{
  if($("#auth-submit").disabled)return;
  $("#auth-password").value="";
  setMfaMode(false);
  showWelcome();
});
$("#entry-retry").addEventListener("click",async event=>{
  const button=event.currentTarget;
  button.disabled=true;
  try{await boot();}finally{button.disabled=false;}
});
function passwordScore(value) {
  if (!value || value.length < 8) return 0;
  if (value.length >= 12 && /[a-z]/.test(value) && /[A-Z]/.test(value) && /\d/.test(value)) return 3;
  if (value.length >= 10 && /[a-zA-Z]/.test(value) && /\d/.test(value)) return 2;
  return 1;
}

function setAuthMode(mode) {
  authMode = mode === "register" && registrationOpen ? "register" : "login";
  $("#auth-heading").textContent=authMode==="register"?"创建你的账本":"登录你的账本";
  $("#entry-auth-description").textContent=authMode==="register"
    ?"先建立账户，下一步可以选常用首页、添加账户或导入账单。"
    :"登录后可在这台设备继续处理收支、待办和资产。";
  $$(".auth-tab").forEach((tab) => {
    const active = tab.dataset.authTab === authMode;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  $("#auth-display-field").hidden = authMode !== "register";
  $("#auth-submit").textContent = authMode === "register" ? "创建账户" : "登录";
  $("#auth-password").setAttribute("autocomplete", authMode === "register" ? "new-password" : "current-password");
  $("#password-strength").hidden = authMode !== "register";
  $("#auth-error").textContent = "";
  $("#auth-hint").textContent = authMode === "register"
    ? "创建独立账本，之后可在设置中导入账单或导出备份。"
    : registrationOpen ? "每个账户拥有独立账本，数据保存在当前服务中。" : "当前平台仅受邀账户可登录，如需账户请联系管理员。";
}

const accountAvatar = createAccountAvatar({ getUser: () => authUser, isOnline: () => apiAvailable, onExpired: handleAuthExpired, notify: toast });
const runtimeView = createRuntimeStatus({
  root: $("#runtime-status"),
  getUser: () => authUser,
  getState: () => state,
  isOnline: () => apiAvailable,
  getPending: () => pendingOperations().length,
  manageSessions: () => openSettings("account","devices"),
});

const accountMenu = $("#account-shell-menu");
let accountMenuAnchor = null;
$$("[data-shell-icon]").forEach(element => { element.innerHTML = uiIcon(element.dataset.shellIcon); });

function closeAccountMenu(restoreFocus = false) {
  if (!accountMenuAnchor) return;
  const anchor = accountMenuAnchor;
  accountMenuAnchor = null;
  anchor.setAttribute("aria-expanded", "false");
  accountMenu.hidden = true;
  if (restoreFocus) anchor.focus({ preventScroll: true });
}

function openAccountMenu(anchor) {
  if (accountMenuAnchor === anchor) return closeAccountMenu(true);
  closeAccountMenu();
  const rect = anchor.getBoundingClientRect();
  const mobile = anchor.id === "mobile-account-toggle";
  accountMenuAnchor = anchor;
  syncAccountTheme();
  anchor.setAttribute("aria-expanded", "true");
  accountMenu.classList.toggle("is-mobile", mobile);
  accountMenu.hidden = false;
  accountMenu.scrollTop=0;
  accountMenu.style.bottom = Math.max(12, innerHeight - rect.top + 8) + "px";
  accountMenu.style.maxHeight = Math.max(0, rect.top - 20) + "px";
  accountMenu.style.left = (mobile
    ? Math.max(10, Math.min(innerWidth - accountMenu.offsetWidth - 10, rect.right - accountMenu.offsetWidth))
    : Math.max(10, rect.left)) + "px";
  [...accountMenu.querySelectorAll("button")].find(button => !button.hidden && (mobile || !button.classList.contains("account-menu-mobile-only")))?.focus({ preventScroll: true });
}

document.addEventListener("click", event => {
  const anchor = event.target.closest("[data-account-menu-toggle]");
  if (anchor) return openAccountMenu(anchor);
  if (event.target.closest("[data-account-menu-profile]")) {
    closeAccountMenu();
    openSettings("account","profile");
    return;
  }
  if (event.target.closest("[data-open-account-features]")) {
    closeAccountMenu();
    featureDirectory.open();
    return;
  }
  if (event.target.closest("#theme-toggle")) return;
  if (!accountMenu.contains(event.target) || event.target.closest("button")) closeAccountMenu();
});
accountMenu.addEventListener("keydown", event => {
  if(["ArrowUp","ArrowDown","Home","End"].includes(event.key)){
    const items=[...accountMenu.querySelectorAll('button')].filter(b=>!b.hidden&&b.getClientRects().length);
    if(!items.length)return;
    event.preventDefault();
    const index=items.indexOf(document.activeElement)+(event.key==="ArrowDown"?1:-1);
    items[event.key==="Home"?0:event.key==="End"?items.length-1:(index+items.length)%items.length].focus();
    return;
  }
  if (event.key !== "Escape") return;
  event.preventDefault();
  event.stopPropagation();
  closeAccountMenu(true);
});
accountMenu.addEventListener("focusout",event=>{
  if(accountMenuAnchor&&event.relatedTarget&&!accountMenu.contains(event.relatedTarget)&&event.relatedTarget!==accountMenuAnchor)closeAccountMenu();
});
window.addEventListener("resize", () => closeAccountMenu());

function updateUserChip() {
  if(botList.syncUser(authUser))applyNavigationVisibility();
  const label = authUser?.displayName || authUser?.username || "本机账本";
  const identity = authUser?.username && authUser.username !== label ? "@" + authUser.username : authUser?.id ? "账户与设置" : "本机模式";
  document.body.toggleAttribute('data-readonly-ledger',authUser?.sharedRole==='read');
  $("#sidebar-user-name").textContent = $("#account-menu-name").textContent = label;
  $("#sidebar-user-id").textContent = $("#account-menu-identity").textContent = identity;
  if (authUser?.sharedLedger) $('#sidebar-user-id').textContent = authUser.sharedRole==='read'?'家庭共享 · 只读':'家庭共享 · 可编辑';
  $("#sidebar-account-toggle").setAttribute("aria-label", label + "，打开账户菜单");
  $("#logout-button").hidden = !authUser?.id;
  $("[data-account-menu-profile]").hidden = !authUser?.id;
  $("#mobile-account-toggle").hidden = !authUser?.id;
  $("[data-mobile-more]").hidden = Boolean(authUser?.id);
  accountAvatar.sync();
}

let pendingMfaToken = null;
function setMfaMode(on) {
  pendingMfaToken = on ? pendingMfaToken : null;
  $("#auth-username-field").hidden = on;
  $("#auth-password").closest("label").hidden = on;
  $("#auth-display-field").hidden = on || authMode !== "register";
  $("#auth-mfa-field").hidden = !on;
  $("#mfa-hint").hidden = !on;
  $("#mfa-cancel").hidden = !on;
  $("#auth-submit").textContent = on ? "验证并登录" : authMode === "register" ? "创建账本" : "登录";
  $("#auth-mfa-code").value = "";
  if(on){
    $("#auth-heading").textContent="验证登录";
    $("#entry-auth-description").textContent="用认证器验证码或备份码确认是你本人。";
  }else if(authMode==="login"){
    $("#auth-heading").textContent="登录你的账本";
    $("#entry-auth-description").textContent="登录后可在这台设备继续处理收支、待办和资产。";
  }
}
async function submitAuth(event) {
  event.preventDefault();
  const submit = $("#auth-submit");
  const errorEl = $("#auth-error");
  errorEl.textContent = "";
  submit.disabled = true;
  $("#entry-back").disabled=true;
  try {
    // 第二段：验证码确认
    if (pendingMfaToken) {
      const mfaResponse = await fetch("/api/auth/mfa", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mfaToken: pendingMfaToken, code: $("#auth-mfa-code").value.trim() }) });
      const mfaResult = await mfaResponse.json().catch(() => null);
      if (!mfaResponse.ok) throw new Error(mfaResult?.error || "验证失败");
      pendingMfaToken = null;
      $("#auth-mfa-code").value="";
      $("#auth-password").value="";
      authUser = mfaResult.user || null;
      rememberLastUser();
      updateUserChip();
      await boot();
      const name=authUser?.displayName||authUser?.username||"";
      toast(localText(`欢迎回来，${name}（两步验证通过）`,`Welcome back, ${name}. Two-step verification passed.`));
      return;
    }
    const isRegistration = authMode === "register";
    const payload = { username: $("#auth-username").value.trim(), password: $("#auth-password").value };
    if (isRegistration) payload.displayName = $("#auth-display-name").value.trim();
    const endpoint = isRegistration ? "/api/auth/register" : "/api/auth/login";
    const response = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
    const result = await response.json().catch(() => null);
    if (!response.ok) throw new Error(result?.error || "操作失败，请检查输入");
    if (result.mfaRequired) {
      pendingMfaToken = result.mfaToken;
      setMfaMode(true);
      $("#auth-mfa-code").focus();
      return;
    }
    authUser = result.user || null;
    rememberLastUser();
    updateUserChip();
    if(authUser?.id&&(isRegistration||(!result.previousLoginAt&&result.state?.logs?.length===0&&!authUser.sharedLedger&&
        localStorage.getItem(scopedKeys().state+":setup-dismissed")!=="true"))){
      firstSetupOwner=authUser.id;
      localStorage.setItem(initialSetupKey(),"1");
    }
    $("#auth-password").value="";
    await boot();
    const lastLoginText = result.previousLoginAt
      ? `，上次登录 ${new Date(result.previousLoginAt).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}`
      : "";
    if(!firstSetupPending())toast(localText(`欢迎回来，${authUser?.displayName || authUser?.username || ""}${lastLoginText}`,`Welcome back, ${authUser?.displayName || authUser?.username || ""}`));
  } catch (error) {
    errorEl.textContent = error.message;
  } finally {
    submit.disabled = false;
    $("#entry-back").disabled=false;
  }
}

async function boot() {
  const generation = ++bootGeneration;
  paymentReview.clear();
  scheduleCheck.clear();
  tripCheck.clear();
  sourceReview.clear();
  botList.unmount();
  ledgerUpdates.clear();
  const isCurrent = () => generation === bootGeneration;
  flushLocalCache();
  rememberBudgetDraft();
  budgetDraft = null;
  appReady = false;
  apiAvailable = false;
  sessionCapabilities = undefined;
  serverPrompts = [];
  netWorthSnapshots = [];
  snapshotGeneration += 1;
  state = blankLedger();
  setLedgerStatus("loading", "正在核对登录状态与账户数据，请稍候。");
  updateBudgetControls();
  setLoading(true);
  let cached = null;
  try {
    // A transient connection reset must not turn an authenticated response into
    // a guest ledger. Retry the session lookup once before using the local cache.
    let meResponse;
    for (let attempt=0; attempt<2 && isCurrent(); attempt++) {
      meResponse = await fetch("/api/auth/me", { cache: "no-store" }).catch(() => null);
      if (meResponse || window.navigator.onLine===false) break;
    }
    if (!isCurrent()) return;
    if (meResponse?.ok) {
      const me = await meResponse.json();
      if (!isCurrent()) return;
      registrationOpen = me?.registrationOpen !== false;
      if (me?.authenticated === false) { showAuthScreen(); return; }
      authUser = me?.user || null;
      rememberLastUser();
      if(authUser?.id)localStorage.setItem(ENTRY_SEEN_KEY,"1");
      updateUserChip();
      serverVersion = me?.serverVersion || "";
      sessionCapabilities = me?.ledgerCapabilities;
      $$('.auth-tab[data-auth-tab="register"]').forEach(tab => { tab.hidden = !registrationOpen; });
      if (!registrationOpen && authMode === "register") setAuthMode("login");
    } else if (!meResponse) {
      const lastUserID = localStorage.getItem(LAST_USER_KEY);
      if (lastUserID && authUser?.id !== lastUserID){
        let scope={};
        try{scope=JSON.parse(localStorage.getItem(LAST_SCOPE_KEY))||{};}catch{}
        authUser = { id:lastUserID, username:"离线账户", displayName:"离线账户",
          sharedLedger:scope.id===lastUserID&&scope.sharedLedger===true,
          sharedRole:scope.id===lastUserID?scope.sharedRole:undefined };
      }
      hydrateRecentInputs();
      throw new Error("无法核对账户，正在检查本机账本副本");
    } else if (meResponse.status !== 404) {
      if ([401,403].includes(meResponse.status)) { showAuthScreen(); return; }
      throw new Error("登录服务暂不可用");
    }
    cached = readCachedLedger(localStorage, scopedKeys().state);
    hydrateRecentInputs();
    const [stateResponse, health, prompts] = await Promise.all([
      fetch("/api/state", { cache:"no-store",headers:ledgerHeaders(authUser) }),
      fetch("/api/health", { cache:"no-store" }).then(row=>row.ok?row.json():null).catch(()=>null),
      fetch(`/api/prompts?days=${state.notificationSettings?.reminderDays||preferences.daysAhead}`, { headers:ledgerHeaders(authUser),cache:"no-store" }).then(row=>row.ok?row.json():null).then(row=>row?.prompts||[]).catch(()=>[]),
    ]);
    if (!isCurrent()) return;
    if ([401,403].includes(stateResponse.status)) { handleAuthExpired(); return; }
    if (!stateResponse.ok) throw new Error("账本服务暂不可用");
    const payload = await stateResponse.json();
    if (!isCurrent()) return;
    if (!isValidState(payload)) throw new Error("账本数据未能完整载入");
    apiAvailable = true;
    apiStorage = health?.storage || "server";
    serverPrompts = prompts;
    const queued = pendingOperations().length;
    const held=queued&&authUser?.sharedRole==='read';
    const loaded = queued&&!held ? await flushPendingOperations(payload, isCurrent) : payload;
    if (!isCurrent()) return;
    state = loaded;
    if(queued)serverPrompts=[];
    appReady = true;
    if(firstSetupPending())openFirstSetup();
    else hideAuthScreen();
    updateUserChip();
    notifyNewPrompts(serverPrompts);
    setLedgerStatus("ready");
    persistLocal({flash:false});
    setSyncStatus("server", held?"只读 · 待同步操作已暂停":queued ? `已合并 ${queued} 条离线操作` : `已连接 · ${apiStorage === "mysql" ? "MySQL" : "JSON"}`);
    loadNetWorthSnapshots();
  } catch (error) {
    if (!isCurrent()) return;
    console.warn("账本载入未完成", error);
    cached ||= readCachedLedger(localStorage, scopedKeys().state);
    apiAvailable = false;
    apiStorage = "local";
    state = cached || blankLedger();
    appReady = Boolean(cached);
    if (cached) {
      hideAuthScreen();
      const count = pendingOperations().length;
      setLedgerStatus("offline", count ? `有 ${count} 条记录待同步，连接恢复后重试；同步完成前请保留此设备的数据。` : "当前为上次保存在此设备的账本副本，联网后重试以获取最新数据。");
      if (error instanceof ValidationError) {
        clearTimeout(reconnectTimer);
        $("#ledger-status-message").textContent = error.message+localText("。待同步记录已保留，请核对后重试。"," Pending records are still on this device.");
      }
      setSyncStatus("local", "本机账本副本 · 等待连接恢复");
      updateUserChip();
    } else {
      setLedgerStatus("unavailable", "此设备没有可用的账本副本。请检查服务与网络后重试，你的服务器账本不会因此被重置。");
      setSyncStatus("error", "账本未载入 · 请重试连接");
      if(document.body.classList.contains("entry-pending")||document.body.classList.contains("auth-active"))showWelcome({unavailable:true});
    }
  } finally {
    if (!isCurrent()) return;
    setLoading(false);
    if (document.body.classList.contains("auth-active")) return;
    const latest = state.logs[0]?.occurredAt ? new Date(state.logs[0].occurredAt) : new Date();
    if (!$("#stats-month").value) $("#stats-month").value = monthValue(latest);
    render();
    if (appReady && pendingCardAccess) {
      const requested = account(state,pendingCardAccess);
      pendingCardAccess = '';
      if (activeView==='payments' && requested && isBankCard(requested)) cardNumberDialog.open(requested);
    }
    if (appReady) remindAboutBackup();
  }
}

async function refreshPrompts() {
  if (!apiAvailable) return;
  const generation = bootGeneration, baseline = state;
  try {
    const response = await fetch(`/api/prompts?days=${state.notificationSettings?.reminderDays||preferences.daysAhead}&changes=1`, { headers:ledgerHeaders(authUser),cache: "no-store" });
    if (generation!==bootGeneration) return;
    if(response.status===409)return changeLedgerSession();
    if (response.status === 401) {
      handleAuthExpired();
      return;
    }
    if (!response.ok) return;
    const payload = await response.json();
    if (generation!==bootGeneration || !appReady || baseline!==state) return;
    if (payload.activity) {
      const {userID,shared,role} = payload.activity;
      if (authUser?.id && (userID!==authUser.id || shared!==Boolean(authUser.sharedLedger) || role!==(authUser.sharedRole||''))) {
        return changeLedgerSession();
      }
      const receiptChanged=payload.activity.receiptRevision!=null&&payload.activity.receiptRevision!==receiptRevision(state);
      if(receiptChanged&&canRefreshLedger()&&!pendingOperations().length){
        await syncChatLedger();
        if(generation!==bootGeneration||!appReady)return;
      }else if (!pendingOperations().length) ledgerUpdates.check(payload.activity,state.logs);
      if(payload.activity.healthAt&&payload.activity.healthAt!==state.healthSync?.at){
        const data=await fetch('/api/daily-metrics',{cache:'no-store'});
        if(data.ok){
          const patch=await data.json();
          if(generation!==bootGeneration||baseline!==state)return;
          applyMetricResponse(patch);
        }
      }
    }
    if(payload.monthlyRevision!=null&&payload.monthlyRevision!==(state.monthlyReview?.revision||0)&&canRefreshLedger()&&!pendingOperations().length)await syncChatLedger();
    if (generation!==bootGeneration || !appReady) return;
    monthlyUI.refresh();
    serverPrompts = Array.isArray(payload.prompts) ? payload.prompts : [];
    notifyNewPrompts(serverPrompts);
    updateNotificationBadge(serverPrompts);
    if (activeView === "dashboard") renderDashboard();
    if (activeView === "notifications") renderNotifications();
  } catch (_) {
    // Local prompt calculation remains available when the API is unreachable.
  }
}

let confirmResolver = null;

/**
 * 统一危险操作确认框。重构时曾被整体删除，8 处调用点全部变成
 * ReferenceError —— 由结构测试锁定定义存在，防止再次丢失。
 */
function confirmAction({ title, text, confirmLabel = "确认", danger = false }) {
  return new Promise((resolve) => {
    const dialog = $("#confirm-dialog");
    if (!dialog) { resolve(window.confirm(`${title}\n${text}`)); return; }
    $("#confirm-title").textContent = title;
    $("#confirm-text").textContent = text;
    const accept = $("#confirm-accept");
    accept.textContent = confirmLabel;
    accept.classList.toggle("danger-text", danger);
    confirmResolver = resolve;
    dialog.showModal();
  });
}

$("#confirm-accept").addEventListener("click", () => {
  if (confirmResolver) { const resolve = confirmResolver; confirmResolver = null; $("#confirm-dialog").close(); resolve(true); }
});
$("#confirm-cancel").addEventListener("click", () => {
  if (confirmResolver) { const resolve = confirmResolver; confirmResolver = null; $("#confirm-dialog").close(); resolve(false); }
});
$("#confirm-dialog").addEventListener("close", () => {
  if (confirmResolver) { const resolve = confirmResolver; confirmResolver = null; resolve(false); }
});

function toast(message, type = "success", action = null) {
  const region = $("#toast-region");
  // Keep undo and error messages while collapsing repeated save receipts.
  if(!action && type==='success'){
    for(const previous of region.querySelectorAll('.toast.success:not(.has-action)')){
      if(window.matchMedia('(max-width: 760px)').matches||previous.querySelector('span')?.textContent===String(message))previous.remove();
    }
  }
  while (region.children.length >= 4) (region.querySelector('.success:not(.has-action)')||region.firstElementChild).remove();
  const item = document.createElement("div");
  item.className = `toast ${type}${action ? " has-action" : ""}`;
  item.innerHTML = `<i>${type === "error" ? "!" : "✓"}</i><span>${escapeHTML(message)}</span>`;
  if (action) {
    // 批量改动都要能撤销：预设、整组开关、一键显示都走这里。
    const button = document.createElement("button");
    button.type = "button";
    button.className = "toast-action";
    button.textContent = action.label;
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      item.remove();
      action.onClick();
    });
    item.append(button);
  }
  item.addEventListener("click", () => item.remove());
  region.append(item);
  window.setTimeout(() => item.remove(), action ? action.duration || 6000 : 3200);
}

function exportLogsCSV() {
  const rows = filteredLogs();
  const header = ["日期", "类型", "标题", "分类", "往来对象", "收支金额（人民币）", "账户", "备注", "标签", "转账或还款金额（原币）", "原币币种", "信用卡分期期数"];
  const escapeCell = csvCell;
  const lines = [header.map(escapeCell).join(",")];
  for (const item of rows) {
    const value = logDisplayAmount(state, item);
    lines.push([
      financeDay(item.occurredAt),
      kind(item.kind).title,
      item.title,
      item.category || "",
      item.counterparty || "",
      value === null ? "" : value.toFixed(2),
      logAccounts(item),
      item.memo || "",
      (item.tags || []).join(" "),
      internalMovement(state,item)?.amount.toFixed(2)||'',
      item.entries[0]?.accountID?ledgerCurrency(account(state,item.entries[0].accountID)):'',
      item.cardInstallmentTerms||'',
    ].map(escapeCell).join(","));
  }
  try{clientPlatform.downloadFile({content:`\uFEFF${lines.join("\r\n")}`,type:"text/csv;charset=utf-8",name:`personal-erp-logs-${authUser?.username||"local"}-${localDateValue()}.csv`});toast(`已发起 ${rows.length} 条日志的下载`);}
  catch(error){toast(error.message,"error");}
}

function exportBackup() {
  try{
    const payload=JSON.stringify({...state,exportedAt:new Date().toISOString()},null,2);
    clientPlatform.downloadFile({content:payload,type:"application/json",name:`personal-erp-${authUser?.username||"local"}-${localDateValue()}.json`});
    preferences.lastExportAt=new Date().toISOString();savePreferences();
    localStorage.setItem(scopedKeys().state+':last-export',preferences.lastExportAt);
    if(activeSettingsTab==="data")backupCenter.render();
    toast("备份下载已开始，请确认文件已保存");
  }catch(error){toast(error.message,"error");}
}

const accountCenter=createAccountCenter({
  getUser:()=>authUser, online:()=>apiAvailable, setMfa:totpEnabled=>{authUser={...authUser,totpEnabled};},
  expire:handleAuthExpired,notify:toast,esc:escapeHTML,confirm:confirmAction,copy:value=>clientPlatform.copyText(value)
});

document.addEventListener("click", async (event) => {
  const incomeMonthLink = event.target.closest("[data-income-month]");
  if (incomeMonthLink) return openIncomeMonth(incomeMonthLink.dataset.incomeMonth);
  const incomeMonthStep = event.target.closest("[data-income-month-step]");
  if (incomeMonthStep) {
    const [year, month] = ($("#income-month").value || monthValue()).split("-").map(Number);
    const index = year * 12 + month - 1 + Number(incomeMonthStep.dataset.incomeMonthStep);
    return openIncomeMonth(`${Math.floor(index / 12)}-${String(index % 12 + 1).padStart(2, "0")}`);
  }
  if (event.target.closest("[data-income-current-month]")) return openIncomeMonth(monthValue());
  if(event.target.closest('[data-income-export]')&&appReady){
    const year=$('#income-year-select').value;
    try{
      clientPlatform.downloadFile({content:incomeYearCSV(incomeYearSummary(state,year)),type:'text/csv;charset=utf-8',name:`年度薪税-${year}.csv`});
    }catch{toast('导出失败，请稍后重试','error');}
    return;
  }
  if(event.target.closest('[data-income-salary]'))return openIncomeEntry(true);
  const editPayslip = event.target.closest("[data-edit-payslip]");
  if (editPayslip) return openPayslip(editPayslip.dataset.editPayslip);
  if (event.target.closest("[data-open-payslip]")) return openPayslip();
  if (event.target.closest("[data-close-payslip]")) return $("#payslip-dialog").close();
  if (event.target.closest("[data-income-security]")) {
    const month=$("#income-month").value || monthValue();
    const existing=state.socialSecurity.filter(row=>row.month===month);
    if (existing.length===1) return openRecordDialog("socialSecurity",existing[0].id);
    return openRecordDialog("socialSecurity","",{month});
  }

});

async function submitPasswordChange(event) {
  event.preventDefault();
  const submit = $("#submit-password");
  const errorEl = $("#password-error");
  if($("#password-confirm").value!==$("#password-new").value){
    errorEl.textContent="两次输入的新密码不一致";$("#password-confirm").focus();return;
  }
  if($("#password-current").value===$("#password-new").value){
    errorEl.textContent="新密码需要与当前密码不同";$("#password-new").focus();return;
  }
  errorEl.textContent = "";
  submit.disabled = true;
  try {
    const response = await fetch("/api/auth/password", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ currentPassword: $("#password-current").value, newPassword: $("#password-new").value }),
    });
    const result = await response.json().catch(() => null);
    if (response.status === 401 && result?.error === "请先登录") {
      handleAuthExpired();
      throw new Error("登录已过期，请重新登录");
    }
    if (!response.ok) throw new Error(result?.error || "密码修改失败");
    $("#password-form").reset();
    for(const toggle of $$('#password-form [data-toggle-pwd][aria-pressed="true"]'))toggle.click();
    accountCenter.sessions();
    const meter = document.getElementById("pwd-strength-meter");
    if (meter) { meter.dataset.level = "0"; document.getElementById("pwd-strength-label").textContent = "至少 8 位，建议字母+数字混合"; }
    toast("密码已更新，下次登录使用新密码");
  } catch (error) {
    errorEl.textContent = error.message;
  } finally {
    submit.disabled = false;
  }
}

let activeSettingsTab = "account";
let activeAboutTab = "intro", activeManualDoc=manualDefault, activeAboutRelease="";
const settingsCategory = $("#settings-mobile-category");
settingsCategory.replaceChildren(...$$("#settings-nav [data-settings-tab]").map(button=>{
  const option=document.createElement("option");
  option.value=button.dataset.settingsTab;
  option.textContent=button.querySelector("strong").textContent;
  return option;
}));
settingsCategory.add(Object.assign(document.createElement("option"),{value:"about",textContent:"关于家底册"}));
settingsCategory.addEventListener("change",()=>{
  if(settingsCategory.value==="about"){settingsCategory.value=activeSettingsTab;location.hash="#about?tab=intro";}
  else openSettings(settingsCategory.value);
});

// 设置页的分区导航。默认落在「账号与安全」；顶栏的数据按钮与消息中心的
// 「提醒设置 →」都带着目标分区进来，入口统一收口在 openSettings(tab)。
function switchSettingsTab(tab) {
  activeSettingsTab = SETTINGS_SECTIONS.includes(tab) ? tab : "account";
  settingsCategory.value=activeSettingsTab;
  $$("[data-settings-panel]").forEach((panel) => panel.classList.toggle("active", panel.dataset.settingsPanel === activeSettingsTab));
  // 只点亮左侧分区导航；跨页入口（如「提醒设置 →」）不带 active 状态。
  // aria-current 与视觉态必须同步：读屏用户靠它判断当前分区。
  $$("#settings-nav [data-settings-tab]").forEach((item) => {
    const on = item.dataset.settingsTab === activeSettingsTab;
    item.classList.toggle("active", on);
    if (on) item.setAttribute("aria-current", "page"); else item.removeAttribute("aria-current");
  });
  syncPreferencesFields();
  updateNotificationControls();
  if (activeSettingsTab === "data") refreshDataPanel();
  if (activeSettingsTab === "appearance") syncPwaCard();
  if(activeSettingsTab==="notifications")reminders.render();
  if(activeSettingsTab==="notifications")syncQuietHoursFields();
  if(activeSettingsTab!=="integrations")connections.render();
  if(activeSettingsTab!=="integrations"){apiSettings.clear();renderAppleInbox(false);}
  if(activeSettingsTab!=="integrations")aiModelSettings.render(false);
  // 分区内三级页签：记住上次停留的子页，切回来不会跳回第一页。
  // 只在面板「已经可见」后同步，避免隐藏容器里做无效布局计算。
  syncSettingsSubpage(activeSettingsTab);
  if (activeView === "settings") syncWorkspaceRoute();
}

// ── 分区内的三级页签（数据与备份 / 外观 / 提醒） ─────────────
// 判据：只有内容确实跨多个意图时才拆页签。一屏能看完的分区（快捷键、运行状态）
// 硬拆成「一个子页一张卡」会让每次查看都多两次点击，比不分更差。
const settingsSubpages = new Map();

function applySettingsSubpage(panel, target) {
  const group=panel.dataset.settingsPanel;
  if(group!=="appearance"||target!=="shortcuts")cancelShortcutRecording();
  panel.querySelectorAll("[data-settings-subpage]").forEach((button) => {
    const id=button.dataset.settingsSubpage;
    const on=id===target;
    button.id='settings-tab-'+group+'-'+id;
    button.setAttribute("aria-controls",'settings-page-'+group+'-'+id);
    button.classList.toggle("active", on);
    button.setAttribute("aria-selected", String(on));
    button.tabIndex = on ? 0 : -1;
  });
  panel.querySelectorAll("[data-settings-subpage-panel]").forEach((section) => {
    const id=section.dataset.settingsSubpagePanel;
    section.id ||= 'settings-page-'+group+'-'+id;
    panel.querySelector('#settings-tab-'+group+'-'+id)?.setAttribute("aria-controls",section.id);
    section.setAttribute("role","tabpanel");
    section.setAttribute("aria-labelledby",'settings-tab-'+group+'-'+id);
    section.hidden=id!==target;
  });
  settingsSubpages.set(group, target);
  if(activeView==='settings'&&activeSettingsTab===group)cloudPanel.render(group==='integrations'&&['access','apple'].includes(target)||group==='data'&&target==='backup'?target:'');
  if(group==="account"&&activeView==="settings"&&activeSettingsTab==="account")accountCenter.render(target);
  if(group==='notifications'&&target==='templates')messageEditor.render();
  if(group==="integrations"){
    renderAppleInbox(target==="apple"&&activeView==="settings");
    connections.render(target);
    aiModelSettings.render(target==="models");
    if(target==="rules")ruleSettings.render();
    if(target==="access"&&activeView==="settings"&&activeSettingsTab==="integrations")statementCenter.render();
    if(target==="api" && activeView==="settings")apiSettings.render();
    else apiSettings.clear();
  }
  if(group==="data"&&target==="storage")storageSettings.load();
  if(group==="data"&&target==="runtime")runtimeView.load(true);
  else runtimeView.cancel();
  if(group==="appearance"){
    if(target==="navigation")renderNavVisibilitySettings();
    if(target==="shortcuts")renderShortcutSettings();
  }
}

function syncSettingsSubpage(tab) {
  const panel = document.querySelector(`[data-settings-panel="${tab}"]`);
  if (!panel) return;
  const buttons = [...panel.querySelectorAll("[data-settings-subpage]")];
  if (!buttons.length) return;
  const remembered = settingsSubpages.get(tab);
  const target = buttons.some((button) => button.dataset.settingsSubpage === remembered)
    ? remembered
    : buttons[0].dataset.settingsSubpage;
  applySettingsSubpage(panel, target);
}

// 子页切换走事件委托：页签由 HTML 静态给出，但分区面板会被重渲染替换，
// 顶层逐个 addEventListener 容易在替换后失效。
document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-settings-subpage]");
  if (!button) return;
  const panel = button.closest("[data-settings-panel]");
  if(panel){
    applySettingsSubpage(panel,button.dataset.settingsSubpage);
    if(activeView==="settings")renderViewState();
  }
});

document.addEventListener("keydown",event=>{
  const current=event.target.closest(".settings-subnav [data-settings-subpage]");
  if(!current||!["ArrowLeft","ArrowRight","Home","End"].includes(event.key))return;
  const tabs=[...current.parentElement.querySelectorAll("[data-settings-subpage]")];
  const step=event.key==="ArrowLeft"?-1:1;
  const next=event.key==="Home"?tabs[0]:event.key==="End"?tabs.at(-1):tabs[(tabs.indexOf(current)+step+tabs.length)%tabs.length];
  event.preventDefault();
  next.click();
  next.focus();
});

function openSettings(tab="account",section="") {
  applyWorkspaceRoute(workspaceRoute("#settings?"+new URLSearchParams({tab,section})));
  renderViewState();
  renderActiveView();
  window.scrollTo({ top: 0 });
}

// 偏好控件分散在「外观与显示」和「提醒与通知」两张卡里，
// 顶栏的主题快捷切换也会改写同一份 preferences——统一从这里同步到界面。
function syncPreferencesFields() {
  const fields = [
    ["#preference-page-size", String(preferences.pageSize)],
    ["#preference-money", preferences.moneyStyle],
    ["#preference-days", String(preferences.daysAhead)],
    ["#preference-font-scale", preferences.fontScale],
    ["#preference-contrast", preferences.contrast],
    ["#preference-home", preferences.defaultHome],
    ["#preference-sidebar", preferences.sidebar],
  ];
  for (const [selector, value] of fields) {
    const input = $(selector);
    if (input) input.value = value;
  }
  $("#appearance-money-example").textContent=formatCompact(128500.75);
  applyReduceMotion();
}

let aboutRuntime=null,aboutRuntimeRequest=null,showAllReleases=false;
const aboutPanels=()=>$$('#about-panels [data-about-panel]');
function refreshAboutRuntime(){
  const intro=$("#about-runtime"),platform=$("#about-platform-storage");
  const backend=aboutRuntime?.storage==='mysql'?'MySQL':aboutRuntime?.storage==='json'?'JSON 文件':'服务端';
  const status=!apiAvailable?(appReady?'本机账本副本':'尚未连接'):aboutRuntime?.migrating?'存储迁移中':aboutRuntime?'服务已连接':'存储待核对';
  if(intro){intro.textContent=status;intro.dataset.ready=String(apiAvailable&&Boolean(aboutRuntime));}
  if(platform)platform.textContent=apiAvailable&&aboutRuntime?status+' · '+backend:status;
}
function loadAboutRuntime(){
  refreshAboutRuntime();
  if(!apiAvailable||aboutRuntimeRequest)return;
  aboutRuntimeRequest=fetch('/api/health',{cache:'no-store'}).then(async response=>{
    if(!response.ok)throw new Error('未获取到服务状态');
    aboutRuntime=await response.json();
  }).catch(()=>{aboutRuntime=null;}).finally(()=>{
    aboutRuntimeRequest=null;
    refreshAboutRuntime();
  });
}

function renderAboutFeatures(){
  const {html,count}=featureMapHTML(navigationDestinations({admin:authUser?.role==='admin',hidden:activeNavHidden()}),$("#about-feature-search").value);
  $("#about-map").innerHTML=html;
  $("#about-map-count").textContent=`${count} 个功能入口`;
}
function renderAboutReleases(){
  const {html,count,remaining}=releaseListHTML($("#about-release-search").value,showAllReleases);
  $("#about-changelog").innerHTML=html;
  $("#about-release-count").textContent=`共 ${count} 个版本`;
  $("#about-release-more").hidden=!remaining;
  $("#about-release-more").textContent=`查看更早的 ${remaining} 个版本`;
}
function renderManualDirectory(){
  const nav=$("#manual-nav");
  nav.innerHTML=manualDirectoryHTML(activeManualDoc,$("#about-doc-search").value);
  showCurrentChapter();
}
function showCurrentChapter(){
  const nav=$("#manual-nav"),link=nav.querySelector('[aria-current="page"]');
  if(!link||!nav.clientHeight)return;
  const area=nav.getBoundingClientRect(),item=link.getBoundingClientRect();
  if(item.top<area.top||item.bottom>area.bottom)nav.scrollTop+=item.top-area.top-(area.height-item.height)/2;
}
function renderManualPage(){
  const page=manualPage(activeManualDoc);
  activeManualDoc=page.id;
  const body=$("#manual-body");
  if(body.dataset.doc!==page.id)$("#manual-toggle").setAttribute("aria-expanded","false");
  if(body.dataset.doc!==page.id||body.dataset.locale!==document.documentElement.lang){
    body.dataset.locale=document.documentElement.lang;
    body.setAttribute("translate","no");
    body.innerHTML=page.html.replace(/<h1>/,'<h2>').replace(/<\/h1>/,'</h2>');
    for(const table of body.querySelectorAll('table')){
      const wrapper=document.createElement('div');
      wrapper.className='ab-doc-table';
      table.before(wrapper);wrapper.append(table);
    }
    body.dataset.doc=page.id;
    $("#about-doc-neighbors").innerHTML=manualNavigationHTML(page);
  }
  renderManualDirectory();
}
function renderAboutGuide(){
  const progress=setupProgress(state);
  const canWrite=authUser?.sharedRole!=='read';
  const steps=[
    {done:progress.balances,icon:'wallet',title:'建立账户',description:'先添加一张常用银行卡或支付余额，核对期初金额。',href:'#assets?tab=accounts'},
    {done:progress.records,icon:'file',title:'记录第一笔收支',description:'从全景日历记一笔，或先导入微信、支付宝账单。',href:'#calendar'},
    {done:progress.budget,icon:'target',title:'设置月度预算',description:'按生活开支和储蓄目标安排当月可用资金。',href:'#budget'},
  ];
  $("#about-steps").innerHTML=steps.map(step=>`<a class="ab-step" href="${step.href}"><span class="ab-glyph">${uiIcon(step.icon)}</span><div><strong>${step.title}</strong><small>${step.description}</small></div><span class="ab-step-state">${step.done?'已完成':canWrite?'去设置':'查看'} ${uiIcon('chevron')}</span></a>`).join('');
  $("#about-step-progress").textContent=`${progress.completed} / 3 已完成`;
  $("#about-progress").value=progress.completed;
}
function renderAbout(){
  if(!Object.hasOwn(ABOUT_LABELS,activeAboutTab))activeAboutTab='intro';
  const group=aboutGroup(activeAboutTab);
  for(const link of $$('#about-nav [data-about-tab]')){
    const selected=link.dataset.aboutGroup?link.dataset.aboutGroup===group:link.dataset.aboutTab===activeAboutTab;
    if(selected)link.setAttribute('aria-current',link.dataset.aboutGroup&&group!=='intro'?'location':'page');
    else link.removeAttribute('aria-current');
  }
  for(const nav of $$('[data-about-subnav]'))nav.hidden=nav.dataset.aboutSubnav!==group;
  for(const panel of aboutPanels())panel.hidden=panel.dataset.aboutPanel!==activeAboutTab;
  for(const glyph of $$('#view-about [data-about-icon]:empty'))glyph.innerHTML=uiIcon(glyph.dataset.aboutIcon);
  switch(activeAboutTab){
    case 'intro':
      if(!$("#about-intro").firstElementChild)$("#about-intro").innerHTML=aboutOverview();
      loadAboutRuntime();break;
    case 'guide':renderAboutGuide();break;
    case 'features':renderAboutFeatures();break;
    case 'platform':
      if(!$("#about-platform").firstElementChild)$("#about-platform").innerHTML=platformHTML();
      $("#about-origin").textContent=location.origin;
      $("#about-client-mode").textContent=clientPlatform.capabilities().standalone?'独立应用窗口':'Web 浏览器';
      loadAboutRuntime();break;
    case 'connectivity':
      if(!$("#about-connectivity").firstElementChild)$("#about-connectivity").innerHTML=connectivityHTML();
      break;
    case 'manual':renderManualPage();break;
    case 'roadmap':$("#about-roadmap").innerHTML=roadmapHTML();break;
    case 'changelog':renderAboutReleases();break;
  }
}
function selectAbout(tab){
  activeAboutTab=tab;
  if(tab==='changelog'){
    activeAboutRelease='';
    $("#about-release-search").value='';
    showAllReleases=false;
  }
  renderViewState();
  renderAbout();
  syncWorkspaceRoute();
}
$("#about-feature-search").addEventListener('input',renderAboutFeatures);
$("#manual-toggle").addEventListener("click",event=>{
  const button=event.currentTarget;
  const expand=button.getAttribute("aria-expanded")!=="true";
  button.setAttribute("aria-expanded",String(expand));
  if(expand)showCurrentChapter();
});
$("#manual-nav").addEventListener("click",event=>{
  const target=event.target.closest("[data-manual-page]");
  if(!target||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  if($("#manual-toggle").getAttribute("aria-expanded")==="true"){
    $("#manual-toggle").setAttribute("aria-expanded","false");
    $("#manual-body").focus({preventScroll:true});
  }
});
$("#about-doc-search").addEventListener('input',renderManualDirectory);
$("#about-release-search").addEventListener('input',()=>{
  if(activeAboutRelease){activeAboutRelease='';syncWorkspaceRoute();}
  renderAboutReleases();
});
$("#about-release-more").addEventListener('click',()=>{
  showAllReleases=true;renderAboutReleases();
});
$("#about-platform").addEventListener('click',async event=>{
  if(!event.target.closest('[data-about-copy-version]'))return;
  if(clientPlatform.capabilities().clipboard){
    try{await clientPlatform.copyText(VERSION_LABEL);toast('已复制当前版本与构建号');return;}
    catch(error){/* Fall through to selecting the displayed version. */}
  }
  const selection=window.getSelection(),range=document.createRange();
  range.selectNodeContents($("#about-version-line"));
  selection.removeAllRanges();selection.addRange(range);
  toast('已选中版本与构建号，可直接复制');

});

// ── 首次定位引导：职业 + 用途 → 推荐模块组合 ────────────────
let profileRoleChoice = "";
function profilePresetCards() {
  const recommended = recommendedPreset(profileRoleChoice);
  return NAVIGATION_PRESETS.map(preset => `<button type="button" class="nav-preset profile-preset" data-profile-preset="${preset.id}" ${recommended === preset.id ? 'data-recommended="1"' : ''}><strong>${preset.label}</strong><small>${preset.description}</small>${recommended === preset.id ? '<i>推荐</i>' : ''}</button>`).join("") + `<button type="button" class="nav-preset profile-preset" data-profile-preset="all"><strong>全部保留</strong><small>先都看看，想清楚了再收</small></button>`;
}
function openProfileOnboarding() {
  const dialog = $("#profile-dialog");
  if (!dialog) return;
  profileRoleChoice = preferences.profile?.role || "";
  $("#profile-roles").innerHTML = PROFILE_ROLES.map(role => `<button type="button" class="profile-role ${profileRoleChoice === role.id ? "is-active" : ""}" data-profile-role="${role.id}">${role.label}</button>`).join("");
  $("#profile-presets").innerHTML = profilePresetCards();
  dialog.showModal();
}
function applyProfileChoice(presetID) {
  const role = PROFILE_ROLES.find(r => r.id === profileRoleChoice);
  preferences.profile = { role: profileRoleChoice || "", preset: presetID, chosenAt: new Date().toISOString() };
  const hidden = presetID === "all" ? [] : presetHidden(NAVIGATION_PRESETS.find(p => p.id === presetID));
  preferences.hiddenNav = hidden.filter(id => NAVIGATION_ITEM_IDS.includes(id));
  savePreferences();
  applyNavigationVisibility();
  syncProfileCurrentRow();
  toast(`已按「${role?.label || "你的选择"} · ${presetID === "all" ? "全部保留" : NAVIGATION_PRESETS.find(p => p.id === presetID)?.label}」定制模块`);
}
function syncProfileCurrentRow() {
  const text = $("#profile-current-text");
  if (!text) return;
  const profile = preferences.profile;
  text.textContent = profile?.preset
    ? `${PROFILE_ROLES.find(r => r.id === profile.role)?.label || "未选角色"} · ${profile.preset === "all" ? "全部保留" : NAVIGATION_PRESETS.find(p => p.id === profile.preset)?.label}`
    : "未设置 · 平台以全功能形态展示";
}

// ── 账户子页与活动翻页 ────────────────────────────────────
document.addEventListener("click", event => {
  const pager = event.target.closest("[data-events-page]");
  if (pager && !pager.disabled) loadSecurityEvents(securityEventsPage + (pager.dataset.eventsPage === "next" ? 1 : -1));
});

// ── 定位引导与网络拓扑 ────────────────────────────────────
$("#profile-roles")?.addEventListener("click", event => {
  const button = event.target.closest("[data-profile-role]");
  if (!button) return;
  profileRoleChoice = button.dataset.profileRole;
  $$("#profile-roles .profile-role").forEach(b => b.classList.toggle("is-active", b === button));
  $("#profile-presets").innerHTML = profilePresetCards();
});
$("#profile-presets")?.addEventListener("click", event => {
  const button = event.target.closest("[data-profile-preset]");
  if (!button) return;
  $$("#profile-presets .profile-preset").forEach(b => b.classList.remove("is-selected"));
  button.classList.add("is-selected");
});
$("#profile-skip")?.addEventListener("click", () => { $("#profile-dialog").close(); toast("已保留全部模块，随时在设置里定制"); });
$("#profile-form")?.addEventListener("submit", event => {
  event.preventDefault();
  const selected = document.querySelector("#profile-presets .is-selected")?.dataset.profilePreset
    || recommendedPreset(profileRoleChoice)
    || (profileRoleChoice === "" ? "all" : null);
  if (!selected) return toast("先选一个用途，或点「先都看看」", "error");
  applyProfileChoice(selected);
  $("#profile-dialog").close();
});
$("#profile-edit")?.addEventListener("click", () => openProfileOnboarding());
const networkUI=createNetworkUI({
  getState:()=>state, getOwner:()=>scopedKeys().state, isReady:()=>appReady,
  canEdit:()=>authUser?.sharedRole!=='read', showAddress:()=>viewSetting(preferences,'network','showAddress'),
  openEditor:preset=>openLifeDialog('networkDevice','',preset), openSiteEditor:preset=>openLifeDialog('networkSite','',preset), onRouteChange:syncWorkspaceRoute,
});

// ── 免打扰时段 ────────────────────────────────────────────
function fillQuietHourOptions() {
  for (const id of ["#notification-quiet-start", "#notification-quiet-end"]) {
    const select = $(id);
    if (!select || select.options.length > 1) continue;
    for (let hour = 0; hour <= 23; hour += 1) {
      const option = document.createElement("option");
      option.value = String(hour);
      option.textContent = `${String(hour).padStart(2, "0")}:00`;
      select.append(option);
    }
  }
}
function syncQuietHoursFields() {
  fillQuietHourOptions();
  const settings = state.notificationSettings || {};
  const start = $("#notification-quiet-start"), end = $("#notification-quiet-end");
  if (start) start.value = Number.isInteger(settings.quietStart) ? String(settings.quietStart) : "";
  if (end) end.value = Number.isInteger(settings.quietEnd) ? String(settings.quietEnd) : "";
}
async function saveQuietHours() {
  const start = $("#notification-quiet-start")?.value ?? "";
  const end = $("#notification-quiet-end")?.value ?? "";
  if ((start === "") !== (end === "")) return toast(start === "" ? "再选一个开始时间，免打扰才会生效" : "再选一个结束时间，免打扰才会生效");
  if (start !== "" && start === end) return toast("开始与结束不能相同，请换一个时间", "error");
  try {
    await persistNotificationSettings({ quietStart: start === "" ? null : Number(start), quietEnd: end === "" ? null : Number(end) }, true);
    toast(start === "" ? "已关闭免打扰" : `免打扰 ${start.padStart(2, "0")}:00–${end.padStart(2, "0")}:00 已生效`);
  } catch (error) { toast(error.message || "保存失败", "error"); }
}

// ── 两步验证（TOTP）与登录活动 ───────────────────────────────
const AUDIT_LABELS = { statement_imported:"导入账单",statement_undone:"撤销账单导入",login: "登录成功", login_failed: "密码错误", login_blocked: "登录被拒绝", rate_limited: "尝试过于频繁", registered: "注册账户", mfa_challenge: "要求两步验证", mfa_failed: "验证码错误", password_changed: "修改密码", totp_setup: "开始配置两步验证", totp_enabled: "开启两步验证", totp_disabled: "关闭两步验证", totp_renewed: "重新生成备份码", session_revoked:"单个会话退出", sessions_revoked:"退出其他设备", profile_updated:"修改个人资料", business_api_write: "业务接口写入", integration_token_created: "创建令牌", integration_token_revoked: "吊销令牌" };
let securityEventsPage=1,securityEventsRequest=0;
async function loadSecurityEvents(page = 1) {
  const box = $("#security-events");
  if (!box||!authUser||activeView!=="activity"||activeActivityTab!=="security") return;
  const owner=authUser.id,request=++securityEventsRequest;
  box.setAttribute('aria-busy','true');
  try {
    const resp = await fetch(`/api/auth/events?page=${page}&pageSize=10`, { headers: { accept: "application/json" } });
    if (!resp.ok) throw new Error();
    const { events, page: currentPage, pages, total } = await resp.json();
    if(owner!==authUser?.id||request!==securityEventsRequest)return;
    securityEventsPage = currentPage;
    const pager = $("#security-events-pager");
    if (pager) pager.innerHTML = pages > 1 ? `<button class="secondary-button" data-events-page="prev" ${currentPage <= 1 ? "disabled" : ""}>‹ 上一页</button><span class="pager-info">第 ${currentPage} / ${pages} 页 · 共 ${total} 条</span><button class="secondary-button" data-events-page="next" ${currentPage >= pages ? "disabled" : ""}>下一页 ›</button>` : total ? `<span class="pager-info">共 ${total} 条</span>` : "";
    box.innerHTML = events.length ? events.map(row => {
      const time = row.at ? new Date(row.at).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
      const label = AUDIT_LABELS[row.event] || row.event;
      const detail = [row.mfa === "totp" ? "验证码" : row.mfa === "backup" ? "备份码" : "", row.ip].filter(Boolean).join(" · ");
      const risky = ["login_failed", "mfa_failed", "login_blocked", "rate_limited"].includes(row.event);
      return `<article class="doc-row"><div class="doc-row-main"><strong>${escapeHTML(label)}</strong><small>${time}${detail ? " · " + escapeHTML(detail) : ""}</small></div><span class="status-tag ${risky ? "tone-red" : "is-muted"}">${risky ? "注意" : "正常"}</span></article>`;
    }).join("") : `<p class="muted" style="font-size:12px">暂无记录。</p>`;
  } catch (_) { if(owner===authUser?.id&&request===securityEventsRequest)box.textContent="暂时无法读取安全记录。"; }
  finally{if(request===securityEventsRequest)box.removeAttribute('aria-busy');}
}
$('#refresh-security-log').onclick=()=>loadSecurityEvents(securityEventsPage);
bindViewPreferences($('#settings-views-content'),()=>preferences);
function renderViewPreferences(focusKey) {
  const host=$("#settings-views-content");
  host.innerHTML=viewSettingsHTML(preferences,settingsSubpages.get('views'));
  refreshCalendarSource();
  if(focusKey)Array.from(host.querySelectorAll('[data-view-key]')).find(el=>el.dataset.viewKey===focusKey)?.focus({preventScroll:true});
}
function renderSettings() {
  reminders.render();
  if(activeSettingsTab==='views')renderViewPreferences();
  const eyebrow = document.getElementById("page-eyebrow");
  if (eyebrow) eyebrow.textContent = "设置";
  const offlineHead = document.getElementById("offline-head");
  if (offlineHead) offlineHead.hidden = Boolean(authUser && apiAvailable);
  const authed = Boolean(authUser);
  $("#profile-authed").hidden = !authed;
  $("#profile-offline-hint").hidden = authed;
  if (!authed) {
    // 离线模式摊开本机数据实况；导出/导入/重置在「数据与备份」分区仍然可用。
    $("#offline-facts").innerHTML = [
      ["财务记录", `${state.logs.length} 条`],
      ["账户与卡片", `${state.accounts.length} 个`],
      ["数据版本", `schema v${SCHEMA_VERSION}`],
      ["存储位置", apiAvailable ? "服务器" : "本机浏览器"],
    ].map(([label, value]) => `<div class="offline-fact"><small>${label}</small><strong>${value}</strong></div>`).join("");
  } else {
    $("#profile-username").textContent = authUser.username;
    $("#profile-role").textContent = authUser.role === "admin" ? "管理员" : "成员";
    $("#profile-created-at").textContent = authUser.createdAt ? new Date(authUser.createdAt).toLocaleDateString("zh-CN") : "—";
    $("#profile-storage").textContent = apiAvailable ? (apiStorage === "mysql" ? "MySQL 数据库" : "服务器 JSON") : "本机浏览器";

    const sharedCard = $("#shared-status-card");
    if (sharedCard) {
      const shared = authUser?.sharedLedger === true;
      sharedCard.hidden = !shared;
      if (shared) $("#shared-status-text").textContent = `你正在使用家庭共享账本（${authUser.sharedRole === "read" ? "只读：可查看全部数据" : "可写：与家庭成员共同记账"}）`;
    }
  }
  switchSettingsTab(activeSettingsTab);
  const pushStatus = document.getElementById('push-permission-status');
  if (pushStatus) {
    pushStatus.textContent = typeof Notification === 'undefined' ? '浏览器不支持' : Notification.permission === 'granted' ? '已授权' : Notification.permission === 'denied' ? '已被拒绝' : '未授权';
    pushStatus.style.color = (typeof Notification !== 'undefined' && Notification.permission === 'granted') ? 'var(--green)' : 'var(--muted)';
  }
}

function logTemplates() {
  try { return JSON.parse(localStorage.getItem(scopedKeys().templates) || "[]"); }
  catch (_) { return []; }
}

function saveLogTemplates(templates) {
  localStorage.setItem(scopedKeys().templates, JSON.stringify(templates.slice(0, 20)));
}

function fillLogFromTemplate(template) {
  activeLogKind = template.kind || "expense";
  openLogDialog(activeLogKind,template);
  $("#log-title").value = template.title || "";
  $("#log-merchant").value=template.merchant||"";
  $("#log-note").value=template.memo||"";
  entryCategoryManual=!!template.category;
  if(template.category&&activeLogKind==='income'){
    const select=$('#log-income-category');
    if(![...select.options].some(o=>o.value===template.category))select.add(new Option(template.category,template.category));
    select.value=template.category;
  }
  $("#log-amount").value = template.amount || "";
  if (template.tags) $("#log-tags").value = template.tags.filter(isRecordTag).slice(0,8).join(",");
  if(template.category&&activeLogKind==="expense"){
    const picker=$("#log-transaction-category");
    picker.value=template.category;
    if(!picker.value){
      picker.querySelector('[data-new-category]').selected=true;
      $("#entry-new-category").value=template.category;
    }
    updateNewCategory();
  }
  if(template.merchant)$('#log-merchant').dataset.custom='1';
  if(template.hobbyCostType)$('#log-hobby-cost-type').value=template.hobbyCostType;
  if(template.cardInstallmentTerms&&account(state,$('#log-account').value)?.kind==='creditCard')
    $('#log-installment-terms').value=template.cardInstallmentTerms;
  $("#entry-details").open=Boolean(template.memo||template.tripID||template.hobbyID);

  renderLogTagChoices();
  updateFormPreview();
}

const cloudPanel=createCloudPanel({
  context:()=>({state,user:authUser,online:appReady&&apiAvailable}),
  sync:()=>syncChatLedger(undefined,{required:true}),review:file=>statementCenter.review(file),
  copy:text=>clientPlatform.copyText(text),confirm:confirmAction,notify:toast,
});
const statementCenter=createStatementCenter({
  requireLedgerSupport,
  onReviewPayments:id=>paymentReview.openImport(id),
  context:()=>({state,user:authUser,ready:appReady,online:apiAvailable,queued:pendingOperations().length,signed:!!localStorage.getItem(LAST_USER_KEY)}),
  esc:escapeHTML,confirm:confirmAction,notify:toast,expire:handleAuthExpired,
  commit:next=>{state=next;persistLocal();renderAfterMutation();},
  record:openRecordDialog,card:openCardDialog,savePlan:async input=>{await commitRecord(input);renderAfterMutation();},
  rules:()=>openSettings("integrations","rules"),
});

// 「数据与备份」分区的动态内容。原先挤在一个 430px 宽的弹窗里，
// 现在作为设置页的常驻面板：进入该分区、恢复回收站或重置账本后都会刷新。
const backupCenter=createBackupCenter({
  download:options=>clientPlatform.downloadFile(options),
  context:()=>({state,serverLedger:!!authUser?.id,readOnly:authUser?.sharedRole==='read',online:apiAvailable,storage:apiStorage,queued:pendingOperations().length,snapshots:netWorthSnapshots}),
  commit:next=>{state=next;persistLocal();render();loadNetWorthSnapshots();},keys:scopedKeys,
  notify:toast,confirm:confirmAction,escapeHTML,nativeAmount,loading:setLoading,refresh:refreshDataPanel,
});
const storageSettings=createStorageSettings({
  downloadReplica:()=>backupCenter.download(true),root:$('[data-settings-subpage-panel="storage"]'),getUser:()=>authUser,isOnline:()=>apiAvailable,
  getPending:()=>pendingOperations().length,syncDevice:boot,confirm:confirmAction,notify:toast,onExpired:handleAuthExpired,
});

function refreshDataPanel() {
  const queued = pendingOperations().length;
  const ledgerBytes = new Blob([JSON.stringify(state)]).size;
  $("#data-ledger-stats").textContent = `${state.logs.length} 条日志 · ${state.accounts.length} 个账户 · ${(state.benefits || []).length} 项权益 · ${(state.commitments || []).length} 项周期责任 · 约 ${formatBytes(ledgerBytes)}`;
  const exportHint = document.getElementById("export-size-hint");
  if (exportHint) exportHint.textContent = `约 ${formatBytes(new Blob([JSON.stringify(state,null,2)]).size)}`;
  $("#data-server-version").textContent = serverVersion ? `版本 v${serverVersion} · ${apiStorage}` : "离线模式（数据仅保存在本机浏览器）";
  $("#data-auto-backup").textContent=apiStorage==="mysql"
    ?"MySQL 保存账本与附件。可在「备份与恢复」下载独立副本。"
    :"服务器按日导出账本与附件，保留最近 7 份。";
  backupCenter.render();
  renderLedgerAudit();
  const queuedOps = pendingOperations();
  const queueHost = $("#offline-queue");
  if (queueHost) {
    queueHost.innerHTML = queuedOps.length
      ? `<div class="settings-row"><div><strong>待同步操作</strong><small>${queuedOps.length} 条离线记录，恢复连接后自动合并</small></div><button class="asset-action secondary-action" id="clear-queue">清空</button></div><div class="mom-list">${queuedOps.slice(0, 8).map((op) => `<div class="mom-row"><span>${op.type === "log" ? "记账" : op.type === "account" ? "账户" : "档案"}</span><small>${escapeHTML(String(op.input?.title || op.input?.name || op.input?.recordType || "—"))}</small><b>${op.queuedAt ? formatDate(op.queuedAt) : ""}</b></div>`).join("")}</div>`
      : `<div class="settings-row"><div><strong>待同步操作</strong><small>没有离线队列，全部已同步</small></div></div>`;
    $("#clear-queue")?.addEventListener("click", async () => {
      const scope=scopedKeys().state;
      if (queuedOps.length && await confirmAction({title:"丢弃待同步的操作？",text:`${queuedOps.length} 条本机操作将不再上传。清空后无法撤回。`,confirmLabel:"确认丢弃",danger:true})) {
        if(scope!==scopedKeys().state||JSON.stringify(queuedOps)!==JSON.stringify(pendingOperations())){
          refreshDataPanel();
          return toast("待同步的内容已变化，请重新核对","error");
        }
        savePendingOperations([]);
        refreshDataPanel();
        toast("离线队列已清空");
      }
    });
  }
  $("#pending-data-summary").textContent = queued ? `有 ${queued} 条操作尚未同步，请恢复服务器连接后再导入或重置。` : apiAvailable ? `本机操作已上传，当前连接至${apiStorage === "mysql" ? " MySQL" : "服务器 JSON"}。` : "当前为本机离线模式；新操作会在恢复连接后自动合并。";
}

function logAccounts(item, max = Infinity) {
  const names = item.entries.map(line=>{
    if(!line.accountID)return '';
    const row=account(state,line.accountID);
    return row?accountDisplay(row):t('非现金分录');
  }).filter(Boolean);
  const unique = [...new Set(names)];
  if (!unique.length) return "权益库存";
  // 一笔薪资拆分常常涉及 3 个以上账户，全量拼出来在 100px 的列里只剩「招商储蓄 → 公…」。
  // 超过 max 时保留前两个再加计数，完整链路仍放在整行的 title 里。
  if (unique.length > max) return `${unique.slice(0, max).join(" → ")} → +${unique.length - max}`;
  return unique.join(" → ");
}

let commandMatches = [];
let commandActive = 0;
let commandScope = 'all';
let commandLimit = 24;

function openCommandPalette() {
  if(document.body.classList.contains("auth-active") || document.querySelector('dialog[open]:not(#command-palette)'))return;
  const dialog = $("#command-palette");
  if (!dialog.open) dialog.showModal();
  const input = $("#command-input");
  input.value = "";
  commandScope = 'all';
  renderCommandResults("");
  input.focus();
}

function commandIndex(scope, query) {
  const items = [];
  if (scope === 'all' || scope === 'action') {
    const actions = [
      ['new-log','记一笔','plus','记账 新增'],
      ['refresh','刷新账本','refresh','同步 家庭 机器人 更新'],
      ...(ledgerUpdates.available() ? [['recent-changes','最近一次流水更新','clock','变动 同步 变化 家庭']] : []),
      ['open-settings','打开设置','sliders','偏好 配置 外观'],
      ['open-navigation','侧边栏设置','grid','导航 隐藏 显示 模块 专注 精简'],
      ['open-data','数据与备份','archive','导入 重置 回收站'],
      ['export-backup','导出 JSON 备份','outgoing','备份 导出'],
      ['export-csv','导出 CSV','file','报表 导出'],
      ['toggle-theme','切换主题','moon','深色 浅色']
    ];
    for (const [id,label,icon,keywords] of actions) {
      if (id === 'new-log' && authUser?.sharedRole === 'read') continue;
      items.push({type:'action',id,label,icon,keywords,hint:'快捷操作'});
    }
  }
  if (scope === 'all' || scope === 'view') {
    const views = navigationDestinations({admin:authUser?.role==='admin',hidden:activeNavHidden()});
    for (const view of views) items.push({...view,type:'view',context:view.tab?{tab:view.tab}:{},hint:view.group});
    if(query&&!navItemHidden('review')){
      for(const period of ['year','month']){
        const p=suggestedReviewPeriod(period);
        items.push({type:'view',view:'review',label:p.label,icon:'archive',hint:p.title,
          keywords:period==='year'?'年报 年终总结':'月报 月末总结',context:{period,[period]:p[period]}});
      }
    }
  }
  if (!appReady || (scope === 'all' && !query)) return items;
  if (scope === 'account' || scope === 'all') {
    for (const row of state.accounts) {
      items.push({type:'account',id:row.id,label:paymentAccountLabel(row),icon:'card',
        hint:row.kind==='creditCard'?'信用卡':'账户',keywords:[row.bankName,row.institution,bankCardSuffix(row)].join(' ')});
    }
  }
  if (scope === 'profile' || scope === 'all') items.push(...searchProfiles(state));
  return items;
}

function selectCommand(position) {
  commandActive = position;
  const selected = $('#command-option-'+position);
  for (const row of $$('#command-results .command-row')) {
    row.classList.toggle('active',row === selected);
    row.setAttribute('aria-selected',String(row === selected));
  }
  if (selected) {
    $('#command-input').setAttribute('aria-activedescendant',selected.id);
    selected.scrollIntoView({block:'nearest'});
  } else $('#command-input').removeAttribute('aria-activedescendant');
}

function renderCommandResults(query, append=false) {
  const trimmed = query.trim();
  const prefix = trimmed.startsWith('>') ? 'action' : trimmed.startsWith('#') ? 'view' : '';
  const scope = prefix || commandScope;
  const term = prefix ? trimmed.slice(1).trim() : trimmed;
  if (!append) commandLimit = 24;
  for (const tab of $$('[data-search-scope]')) tab.setAttribute('aria-pressed',String(tab.dataset.searchScope===scope));
  const {matches,count} = searchWorkspace(state,commandIndex(scope,term),term,scope,commandLimit);
  const browsing = !trimmed && scope === 'all';
  const previous = commandMatches.length;
  commandMatches = matches;
  const list = $('#command-results');
  list.classList.toggle('command-browse',browsing);
  list.innerHTML = matches.map((row,i) => {
    const icon = row.type === 'log' ? logIcon(row.kind) : uiIcon(row.icon || 'grid');
    const detail = [row.hint,row.detail].filter(Boolean).join(' · ');
    return `<button type="button" data-command-type="${row.type}" role="option"  tabindex="-1" id="command-option-${i}" class="command-row" data-command-index="${i}">
      <span class="command-symbol">${icon}</span>
      <span class="command-text"><strong>${escapeHTML(row.label)}</strong>${row.type==='action'?'':`<small>${escapeHTML(detail)}</small>`}</span>
      ${row.amount?`<b class="command-amount">${escapeHTML(row.amount)}</b>`:''}${uiIcon('chevron')}</button>`;
  }).join('') || `<div class="command-empty">${uiIcon('search')}<strong>没有匹配的结果</strong><span>试试其他关键词或切换搜索范围</span></div>`;
  $('#command-count').textContent = !trimmed && scope==='all' ? '快捷操作与页面' : `${count} 条结果`;
  $('#command-more').hidden = count <= matches.length;
  if (!append) list.scrollTop = 0;
  selectCommand(append ? previous : 0);
}

$('.command-scopes').addEventListener('click', event => {
  const tab = event.target.closest('[data-search-scope]');
  if (!tab) return;
  commandScope = tab.dataset.searchScope;
  const input = $('#command-input');
  input.value = input.value.trimStart().replace(/^[>#]\s*/, '');
  renderCommandResults(input.value);
  input.focus();
});
$('#command-more').addEventListener('click',()=>{
  commandLimit += 40;
  renderCommandResults($('#command-input').value,true);
  $('#command-input').focus({preventScroll:true});
});
$('#command-palette').addEventListener('close',()=>{
  if ($('#command-palette').open) return;
  commandMatches = [];
  $('#command-input').value = '';
  $('#command-results').replaceChildren();
});

function runCommandMatch(item) {
  $("#command-palette").close();
  if (item.type === "view") {
    applyWorkspaceRoute({view:item.view,context:item.context});
    renderViewState();
    renderActiveView();
  } else if (item.type === "log") {
    openLogDetail(item.id);
  } else if (item.type === "account") {
    openAccountLedger(item.id);
  } else if (item.type === "profile") {
    if(item.target==='network') {
      location.hash = workspaceHash('network',{site:item.site,device:item.id});
      return;
    }
    openRelatedRecord(item.target,item.id);
  } else if (item.type === "action") {
    if (item.id === "new-log") openLogDialog();
    else if (item.id === "refresh") refreshLedger();
    else if (item.id === "recent-changes") ledgerUpdates.open();
    else if (item.id === "export-backup") exportBackup();
    else if (item.id === "export-csv") exportLogsCSV();
    else if (item.id === "open-settings") openSettings("account");
    else if (item.id === "open-data") openSettings("data");
    else if (item.id === "open-navigation") openSettings("navigation");
    else if (item.id === "toggle-theme") setTheme(document.documentElement.dataset.theme==="dark"?"light":"dark");
  }
}

function highlightText(text, query) {
  const raw = String(text ?? "");
  const needle = (query || "").trim();
  if (!needle) return escapeHTML(raw);
  const lower = raw.toLocaleLowerCase("zh-CN");
  const target = needle.toLocaleLowerCase("zh-CN");
  const parts = [];
  let cursor = 0;
  let hit = lower.indexOf(target);
  while (hit !== -1) {
    parts.push(escapeHTML(raw.slice(cursor, hit)), `<mark>${escapeHTML(raw.slice(hit, hit + target.length))}</mark>`);
    cursor = hit + target.length;
    hit = lower.indexOf(target, cursor);
  }
  parts.push(escapeHTML(raw.slice(cursor)));
  return parts.join("");
}

let logRenderLimit = preferences.pageSize;
let notificationFilter = "all";
let netWorthSnapshots = [];
let serverVersion = "";
let sessionCapabilities;
let statsMode = "month";
let insightFlow=viewSetting(preferences,'insights','showFlow');
let logTagFilter = "all";

const WEEKDAY_FORMATTER = new Intl.DateTimeFormat("zh-CN", { weekday: "short", timeZone:"Asia/Shanghai" });

// 表头：五列与 .log-row 的网格模板共用同一份列宽（见 .log-table-head）。
const LOG_TABLE_HEAD = `<div class="log-table-head" aria-hidden="true"><span>时间</span><span>交易摘要</span><span>分类与标签</span><span>收支账户</span><span>金额</span></div>`;

// 记录的语义色只有三档，依据是它自身的金额方向：流入=绿、流出=红、
// 无金额变动（内部转账、权益核销、余额校准归零）=中性。
// 徽章与金额共用同一档，颜色因此不可能互相矛盾——原先那套逐个手写的
// LOG_KINDS.tone（绿/橙/粉/红/棕）正是「支出与扣款混用粉与红」的来源。
function logDirection(value, adjustment) {
  const amount = value !== null ? value : adjustment;
  if (amount === null || amount === 0) return "neutral";
  return amount > 0 ? "in" : "out";
}

// 一条记录 = 一行五列，不再把「分类 · 日期 · 备注 · 标签」用间隔点串成
// 一条长句。摘要是第一视觉，备注退到第二行，其余各归其列。
// maxExtras 控制额外徽章数：大盘面板只有 684px，展开 2 个会把徽章挤成省略号，
// 所以那里只展开 1 个并用「+N」交代剩余；全部记录页有 1036px，可以展开 2 个。
const CATEGORY_ICONS={餐饮:'fork',购物:'bag',交通:'car',出行:'car',居住:'home',房租:'home',医疗:'health',健康:'health',娱乐:'film',数码:'device',旅行:'travel',宠物:'paw',会员:'ticket',通讯:'phone',学习:'book',工资:'coins',奖金:'coins',利息:'trend'};
function categoryIcon(item) {
  const name=CATEGORY_ICONS[item.category];
  return name?uiIcon(name):logIcon(item.kind);
}
function renderLogRow(item, maxExtras = 2) {
  const metadata = kind(item.kind);
  const value = logDisplayAmount(state, item);
  const quantity = item.entries.reduce((sum, line) => sum + Number(line.quantityDelta || 0), 0);
  const adjustment = item.kind === "balanceAdjustment"
    ? item.entries.reduce((sum, line) => sum + Number(line.monetaryDelta || 0), 0)
    : null;
  const amount = value !== null ? value : adjustment;
  const direction = logDirection(value, adjustment);
  const movement=internalMovement(state,item);
  const valueMarkup = amount !== null
    ? `<span class="log-value is-${direction}">${amount > 0 ? "+" : ""}${formatMoney(amount)}</span>`
    : movement
      ? `<span class="log-value is-neutral">${escapeHTML(nativeAmount(movement.amount,movement.currency))}</span>`
    : `<span class="log-value is-neutral">${quantity ? `${Math.abs(quantity)} 次` : "内部变动"}</span>`;

  const occurredAt = new Date(item.occurredAt);
  const day = financeDay(item.occurredAt);
  const hobby = item.hobbyID ? (state.hobbies || []).find((candidate) => candidate.id === item.hobbyID) : null;
  // 徽章最多 4 个（类型 + 2 个额外 + 溢出计数），再多就把这一列撑爆了。
  const tags = (item.tags || []).map(visibleTag).filter(tag => tag && ![metadata.title,item.category].includes(tag));
  const extras = [...new Set([item.cardInstallmentTerms?t(Number(item.cardInstallmentTerms)+' 期分期'):'',t(item.category),hobby?.name,...tags.map(tag=>`#${displayTag(tag)}`)].filter(Boolean))];
  const shown = extras.slice(0, maxExtras);
  const overflow = extras.length - shown.length;
  const badge = (text, modifier) => `<span class="log-tag${modifier}" translate="no">${escapeHTML(text)}</span>`;

  return `<button class="log-row" data-user-title data-log-id="${escapeHTML(item.id)}" title="${escapeHTML(`${logAccounts(item)} · ${formatDate(item.occurredAt)} · ${extras.join(" ")}`)}">`
    + `<span class="log-date"><b>${day.slice(5)}</b><small>${day.slice(0,4)}<span class="log-weekday"> · ${WEEKDAY_FORMATTER.format(occurredAt)}</span></small></span>`
    + `<span class="log-icon" data-tone="${direction}" data-river-slot="${direction==='out'?categorySlot(item.category||'其他'):''}" aria-hidden="true">${categoryIcon(item)}</span>`
    + `<span class="log-copy"><span class="log-title" translate="no">${highlightText(item.title, logSearch)}</span><span class="log-memo" translate="no">${highlightText([...new Set([item.counterparty&&!item.title?.includes(item.counterparty)?item.counterparty:"",item.memo].filter(Boolean))].join(" · ")||t("已记账"), logSearch)}</span><span class="log-sub">${highlightText([item.cardInstallmentTerms?Number(item.cardInstallmentTerms)+' 期分期':'',item.category&&item.category!==item.title?item.category:metadata.title,logAccounts(item,2)].filter(Boolean).join('，'),logSearch)}</span></span>`
    + `<span class="log-tags">${badge(t(metadata.title), ` is-${direction}`)}${shown.map((text) => badge(text, text.startsWith("#") ? " is-hash" : "")).join("")}${overflow > 0 ? badge(`+${overflow}`, " is-more") : ""}</span>`
    + `<span class="log-account" translate="no">${escapeHTML(logAccounts(item, 2))}</span>`
    + valueMarkup
    + `</button>`;
}

function emptyState(title = "还没有记录", hint = null, action = null) {
  // B-13: 默认不提"调整筛选"——只有确认有筛选器的容器才传入该提示。
  const text = hint || "添加第一条记录后，可在这里查看和管理。";
  const actionAttribute = action?.view ? `data-view="${escapeHTML(action.view)}"` : action?.record ? `data-create-record="${escapeHTML(action.record)}"` : action?.card ? "data-add-empty-card" : action?.kind ? `data-quick-kind="${escapeHTML(action.kind)}"` : "";
  const actionMarkup = actionAttribute ? `<button class="secondary-button" ${actionAttribute}>${escapeHTML(action.label)}</button>` : "";
  // 这里原本是一个 28px 的 "⌁" 字符，渲染出来像一处游离的杂点。
  // 空状态是插画槽位而非图标槽位，用线性 SVG 更稳，也跨平台一致。
  return `<div class="empty-state"><div>${objectImg({account:"bank",possession:"box",benefit:"ticket",membership:"calendar"}[action?.record]||(action?.card?"card":action?.kind?"receipt":"box"),"empty-object")}<strong>${escapeHTML(title)}</strong><p>${escapeHTML(text)}</p>${actionMarkup}</div></div>`;
}

function renderLogList(selector, logs) {
  // 大盘的「最近动态」是窄预览面板，徽章只展开 1 个。
  $(selector).innerHTML = logs.length ? LOG_TABLE_HEAD + logs.map((item) => renderLogRow(item, 1)).join("") : emptyState();
}

const CHART_WIDTH = 600;
const CHART_HEIGHT = 100;

// 「好看的」坐标刻度：把 [min,max] 撑到一个步长为 1/2/2.5/5×10ⁿ 的区间上，
// 这样 Y 轴写的是 ¥10万 这类可读数字，而不是 ¥137,412 这种量级的乱数。
// 刻度数收在 4 条以内，否则 150px 高的绘图区里标签会挤成一坨。
function niceScale(min, max, tickCount = 3) {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return { min: 0, max: 1, ticks: [1, 0.5, 0] };
  if (min === max) {
    // 全 0 数据（空账本新装）不造出 -1 刻度：金额轴出现「-¥1」是纯噪声。
    if (min === 0) return { min: 0, max: 1, ticks: [1, 0] };
    const pad = Math.abs(min) * 0.1 || 1;
    min -= pad;
    max += pad;
  }
  const build = (rawStep) => {
    const magnitude = 10 ** Math.floor(Math.log10(rawStep));
    const normalized = rawStep / magnitude;
    const step = (normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10) * magnitude;
    const low = Math.floor(min / step) * step;
    const high = Math.ceil(max / step) * step;
    const ticks = [];
    for (let value = low; value <= high + step / 2; value += step) ticks.push(Number(value.toPrecision(12)));
    return { min: low, max: high, ticks };
  };
  // 先按理想步长算；若刻度多于 4 条（撑边后可能多出两条），放大步长重算。
  let result = build((max - min) / Math.max(1, tickCount - 1));
  if (result.ticks.length > 4) result = build((max - min) / Math.max(1, tickCount));
  // Y 轴自上而下排列，与绘图区的顶/中/底一致。
  return { ...result, ticks: [...result.ticks].sort((a, b) => b - a) };
}

// 净资产趋势折线。刻度、网格与悬停提示三件套补齐后，它才是一条能读数的图，
// 而不只是一根装饰线。
function netWorthTrendChart(series, summary, { absolute = false } = {}) {
  if (!series.length) return `<p class="chart-empty">暂无趋势数据。</p>`;
  // B-03: 快照序列的 net 就是绝对净资产，直接用；现金流推算序列才倒推。
  const values = absolute
    ? series.map((item) => item.net)
    : (() => {
      let running = summary.trueNetWorth;
      return [...series].reverse().map((item) => {
        const value = running;
        running -= item.net;
        return value;
      }).reverse();
    })();

  const { min, max, ticks } = niceScale(Math.min(...values), Math.max(...values), 3);
  const span = Math.max(1e-6, max - min);
  const ratioY = (value) => (max - value) / span;
  const ratioX = (index) => (values.length === 1 ? 0.5 : index / (values.length - 1));

  const path = values
    .map((value, index) => `${index ? "L" : "M"}${(ratioX(index) * CHART_WIDTH).toFixed(1)},${(ratioY(value) * CHART_HEIGHT).toFixed(1)}`)
    .join(" ");
  const area = `${path} L${CHART_WIDTH},${CHART_HEIGHT} L0,${CHART_HEIGHT} Z`;
  const grid = ticks.map((value) => `<path class="grid" d="M0 ${(ratioY(value) * CHART_HEIGHT).toFixed(1)}H${CHART_WIDTH}"/>`).join("");
  // 点与提示用 HTML 而非 SVG：viewBox 被非等比拉伸，圆点会变椭圆、文字会被压扁。
  const hits = values.map((value, index) => {
    const edge = index === 0 ? " is-first" : index === values.length - 1 ? " is-last" : "";
    const label = series[index].label;
    return `<button class="chart-hit${edge}" type="button" tabindex="0" style="left:${(ratioX(index) * 100).toFixed(2)}%;top:${(ratioY(value) * 100).toFixed(2)}%" aria-label="${escapeHTML(label)} 净资产 ${formatMoney(value)}"><span class="chart-tip"><small>${escapeHTML(label)}</small><strong>${formatCompact(value)}</strong></span></button>`;
  }).join("");

  // 月份/日期标签抽稀到 6 个左右，但按数据点的真实 x 定位，保持与折线对齐。
  const labelStride = Math.max(1, Math.ceil(values.length / 6));
  const labelIndexes = [...new Set(values.map((_, index) => index).filter((index) => index % labelStride === 0 || index === values.length - 1))];
  const labels = labelIndexes
    .map((index) => `<span style="left:${(ratioX(index) * 100).toFixed(2)}%">${escapeHTML(series[index].label)}</span>`)
    .join("");

  return `<div class="chart-axis" aria-hidden="true">${ticks.map((value) => `<span>${formatCompact(value)}</span>`).join("")}</div>`
    + `<div class="chart-plot"><svg class="line-chart" viewBox="0 0 ${CHART_WIDTH} ${CHART_HEIGHT}" preserveAspectRatio="none" aria-hidden="true">${grid}<path class="area" d="${area}"/><path class="line" d="${path}"/></svg>${hits}</div>`
    + `<div class="chart-labels">${labels}</div>`;
}

async function loadNetWorthSnapshots() {
  if (!apiAvailable) return;
  const generation = ++snapshotGeneration;
  const owner = scopedKeys().state;
  try {
    const response = await fetch("/api/snapshot/daily", { cache: "no-store" });
    if (!response.ok) return;
    const payload = await response.json();
    if (!apiAvailable || !appReady || owner !== scopedKeys().state || generation !== snapshotGeneration) return;
    netWorthSnapshots = Array.isArray(payload.snapshots) ? payload.snapshots : [];
    if(activeView==="settings"&&activeSettingsTab==="data")backupCenter.render();
    if (activeView === "dashboard") renderDashboard();
  } catch (_) { /* chart falls back to the cash-flow projection */ }
}

function movieViewOptions(){
  return {posterSource:viewSetting(preferences,'movies','posterSource'),showDoubanRating:viewSetting(preferences,'movies','showDoubanRating'),
    edit:authUser?.sharedRole!=='read',layout:viewSetting(preferences,'movies','layout'),page:moviePage,order:movieOrder,kind:movieKindFilter};
}
const movieDialog=$("#movie-detail-dialog");
const movieTickets=()=>purchaseSnapshot(state).groups.filter(g=>g.kind==='movie');
function renderMovies(){
  const groups=movieTickets();
  const ticketTotal=groups.length?groups.reduce((sum,g)=>sum+g.net,0):null;
  const opts=movieViewOptions();
  const hasRecords=state.movies?.length||groups.length;
  const tabs=hasRecords?`<div class="mv-head"><nav class="view-subtabs" aria-label="影视分区">
    <button type="button" data-movie-tab="library" aria-pressed="${movieTab==='library'}">我的片单</button>
    <button type="button" data-movie-tab="tickets" aria-pressed="${movieTab==='tickets'}">购票记录 ${groups.reduce((n,g)=>n+g.rows.length,0)}</button>
  </nav>${movieTab==='library'&&opts.posterSource!=='off'&&state.movies?.length&&opts.edit?'<button type="button" class="link-button" data-poster-refresh>更新海报</button>':''}</div>`:'';
  if(!hasRecords)movieTab='library';
  const body=movieTab==='tickets'?
    (purchasePanel(state,'movie')||`<section class="mv-empty">${uiIcon('ticket')}<h3>还没有购票记录</h3><p>在片单中打开一部电影，点击「记票款」保存支出。已有「电影票《片名》」的流水也会在这里汇总。</p><button class="secondary-button" data-movie-tab="library">回到片单</button></section>`):
    moviesHTML(state,lifeFilters.movies,lifeSearch.movies,movieYearFilter,opts);
  $("#movies-content").innerHTML=tabs+movieMetricsHTML(state,{ticketTotal})+body;
}
$("#movies-content").addEventListener('change',event=>{
  const control=event.target.dataset.movieControl;
  if(!control)return;
  if(control==='kind')movieKindFilter=event.target.value;
  if(control==='year')movieYearFilter=event.target.value;
  if(control==='order')movieOrder=event.target.value;
  moviePage=1;
  renderMovies();
  $("#movies-content [data-movie-control="+control+"]")?.focus({preventScroll:true});
});
$("#movies-content").addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(!button)return;
  const {movieTab:tab,moviePage:page,movieLayout:layout,movieDetail:id}=button.dataset;
  if(id){
    const row=state.movies.find(r=>r.id===id);
    if(!row)return;
    movieDialog.innerHTML=movieDetailHTML(state,row,movieTickets(),movieViewOptions());
    movieDialog.showModal();movieDialog.scrollTop=0;
    return;
  }
  if(tab){movieTab=tab;renderMovies();return;}
  if(page){
    moviePage=Number(page);renderMovies();
    $('#movies-content .mv-tiles')?.scrollIntoView({block:'start'});
    $('#movies-content .mv-open')?.focus({preventScroll:true});return;
  }
  if(layout){setViewSetting(preferences,'movies','layout',layout);savePreferences();renderMovies();}
});
movieDialog.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(!button)return;
  if(button.hasAttribute('data-close-movie'))return movieDialog.close();
  if(button.dataset.movieTicket){
    const row=state.movies.find(r=>r.id===button.dataset.movieTicket);
    if(!row)return;
    movieDialog.close();
    return openLogDialog('expense',{title:`电影票《${row.title}》`});
  }
  if(button.matches('[data-log-id],[data-life-edit],[data-movie-finish]'))movieDialog.close();
});
movieDialog.addEventListener('close',()=>{if(!movieDialog.open)movieDialog.replaceChildren();});
const bookshelfUI=createBookshelfUI({root:$("#books-content"),getState:()=>state,commit:commitRecord,notify:toast,render:renderBooks,
  getWishlist:()=>plannedBooks(state,lifeSearch.books),
  afterSave:status=>{if(lifeFilters.books!=='all')lifeFilters.books=status;}
});
document.addEventListener('click',event=>{
  const layout=event.target.closest('[data-book-layout]')?.dataset.bookLayout;
  if(!layout)return;
  setViewSetting(preferences,'books','layout',layout);savePreferences();bookshelfUI.reset();renderBooks();syncTopbarTools();
});
function renderBooks(){ $("#books-content").innerHTML=booksHTML(state,lifeFilters.books,lifeSearch.books,{posterSource:viewSetting(preferences,'books','posterSource'),selected:bookshelfUI?.selected(),cacheVersion:'v2',layout:viewSetting(preferences,'books','layout'),pages:bookshelfUI.pages(),edit:authUser?.sharedRole!=='read'}); }
let travelChart=null;
let travelMapCoverage=null;
let travelMapRequest=null;
let travelMapSource=viewSetting(preferences,'travel','mapSource');
let travelMapMessage="";
const travelMapSelection={day:"",focusVisit:'',routes:new Map(),undo:null,world:false,mapMode:"all",mapRegion:"",tripID:"",stop:0};
let activeTravelRoute=null;

const selectedTravel=()=>(state.trips||[]).find(trip=>trip.id===travelMapSelection.tripID);
const travelActions=createTravelActions({
  ui:travelMapSelection,selected:selectedTravel,getState:()=>state,commit:commitRecord,
  refresh:()=>{renderAfterMutation();syncWorkspaceRoute();},changeDay:changeTravelDay,notify:toast,
  editable:()=>appReady&&authUser?.sharedRole!=='read',editTrip:id=>openLifeDialog('trip',id)
});
const travelDetails=$("#travel-detail-dialog");
let travelDetailPanel='info';
// 大屏用到的渲染器和地图数据较大，点开时才加载。
async function openTravelAtlas(button,{play=''}={}) {
  button.disabled=true;
  try{
    const {openAtlas}=await import('./atlas.js?v=20270101.12');
    const atlas=openAtlas({state,play,onOpenTrip:id=>{selectTravelTrip(id);openTravelDetails();},onAddTrip:()=>openLifeDialog('trip')});
    atlas.element.addEventListener('close',()=>button.isConnected&&button.focus({preventScroll:true}));
  }catch(error){console.error(error);toast('足迹大屏没有打开，请检查网络后重试','error');}
  finally{button.disabled=false;}
}
function renderTravelDetails(){
  const trip=selectedTravel();
  if(!trip){if(travelDetails.open)travelDetails.close();return;}
  $("#travel-detail-title").textContent=trip.title;
  travelDetails.querySelector('[data-life-edit="trip"]').dataset.lifeId=trip.id;
  travelDetails.querySelectorAll('[data-travel-panel]').forEach(button=>{
    const selected=button.dataset.travelPanel===travelDetailPanel;
    button.setAttribute('aria-selected',String(selected));
    button.tabIndex=selected?0:-1;
  });
  const body=$("#travel-detail-body");
  const focused=body.contains(document.activeElement);
  body.setAttribute('aria-labelledby',`travel-detail-${travelDetailPanel}-tab`);
  body.innerHTML=tripDetailHTML(state,trip,travelDetailPanel);
  if(focused)body.focus({preventScroll:true});
}
function openTravelDetails(panel='info'){
  if(!selectedTravel()||travelDetails.open)return;
  travelDetailPanel=panel;
  renderTravelDetails();
  travelDetails.showModal();
  travelDetails.scrollTop=0;
  $("#travel-detail-title").focus({preventScroll:true});
}
travelDetails.addEventListener('click',event=>{
  if(event.target===travelDetails||event.target.closest('[data-close-travel-detail]'))return travelDetails.close();
  if(event.target.closest('[data-ticket-add]'))return openTicketEditor();
  const ticketEdit=event.target.closest('[data-ticket-edit]');if(ticketEdit)return openTicketEditor(ticketEdit.dataset.ticketEdit);
  const ticketPlay=event.target.closest('[data-ticket-play]');if(ticketPlay){const id=travelMapSelection.tripID;travelDetails.close();openTravelAtlas(ticketPlay,{play:id});return;}
  const tab=event.target.closest('[data-travel-panel]');
  if(!tab||travelDetailPanel===tab.dataset.travelPanel)return;
  travelDetailPanel=tab.dataset.travelPanel;
  renderTravelDetails();
  travelDetails.scrollTop=0;
});
travelDetails.addEventListener('keydown',event=>{
  if(!event.target.matches('[data-travel-panel]')||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
  event.preventDefault();
  const panels=['info','tickets','expenses'],panel=event.key==='Home'?panels[0]:event.key==='End'?panels.at(-1):panels[(panels.indexOf(travelDetailPanel)+(event.key==='ArrowRight'?1:-1)+panels.length)%panels.length];
  const tab=travelDetails.querySelector(`[data-travel-panel=${panel}]`);
  tab.click();tab.focus();
});
let ticketChoices=new Map();
const ticketEditor=createTicketEditor({
  save:(record,trip)=>commitRecord({...record,expectedJourney:tripSnapshot(trip),
    ...(record.logID?{expectedLog:logSnapshot(ticketChoices.get(record.logID))}:{})}),
  choices(trip,ticket){
    const used=new Set((state.trips||[]).flatMap(row=>(row.tickets||[]).filter(item=>row.id!==trip.id||item.id!==ticket?.id)).map(item=>item.logID));
    const rows=state.logs.filter(log=>log.kind==='expense'&&(!log.tripID||log.tripID===trip.id)&&!used.has(log.id)).map(log=>({
      log,day:financeDay(log.occurredAt),rank:log.id===ticket?.logID?2:log.tripID===trip.id?1:0}));
    const near=row=>row.rank||!trip.startDate||Math.abs(Date.parse(row.day)-Date.parse(trip.startDate))<=180*864e5;
    const visible=rows.filter(near).sort((a,b)=>b.rank-a.rank||b.day.localeCompare(a.day)).slice(0,120);
    ticketChoices=new Map(visible.map(({log})=>[log.id,log]));
    return '<option value="">暂不关联</option>'+visible.map(({log,day})=>`<option value="${escapeHTML(log.id)}">${escapeHTML(log.title)}，${day}，${formatMoney(Math.abs(logDisplayAmount(state,log)||0))}</option>`).join('');
  },
  onSaved(message){renderAfterMutation();renderTravelDetails();toast(message);},
});
function openTicketEditor(id='') {
  const trip=selectedTravel();if(!trip)return;
  if(authUser?.sharedRole==='read')return toast('当前为只读账本','error');
  ticketEditor.open(trip,(trip.tickets||[]).find(row=>row.id===id)||null);
}
const travelRouteEditor=createTravelRouteEditor({
  dialog:$("#travel-route-editor"),
  save:commitRecord,
  onSaved(id){
    if(travelMapSelection.tripID===id)Object.assign(travelMapSelection,{day:'',focusVisit:'',stop:0,undo:null});
    renderAfterMutation();
    $("[data-edit-route]")?.focus({preventScroll:true});
    toast('路线已保存');
  },
});

function refreshTripList(){
  const list=$('.travel-trip-list');
  if(!list)return;
  list.innerHTML=travelListContent(state,lifeFilters.travel,lifeSearch.travel,travelMapSelection.tripID);
  list.scrollTop=0;
  const picker=$('#travel-trip-picker');
  const selected=selectedTravel();
  const choices=Array.from(list.querySelectorAll('[data-map-trip]'),b=>new Option(b.title,b.dataset.mapTrip));
  if(selected&&!choices.some(opt=>opt.value===selected.id))choices.unshift(new Option(selected.title,selected.id));
  picker.replaceChildren(new Option('全部足迹',''),...choices);
  picker.value=selected?.id||'';
}
function toggleMapStage(){
  const existing=$('#travel-content .atlas-stage');
  if(existing){existing.close();return;}
  const frame=$('.travel-map-frame'),stage=document.createElement('dialog');
  const button=frame.querySelector('[data-map-maximize]');
  stage.className='atlas-stage';stage.setAttribute('aria-label','展开地图');
  frame.before(stage);stage.append(frame);
  const mark=on=>{
    button.setAttribute('aria-pressed',String(on));
    button.setAttribute('aria-label',on?'退出大图':'展开地图');
    button.querySelector('path').setAttribute('d',on?'M4 9h5V4m11 5h-5V4M4 15h5v5m11-5h-5v5':'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5');
    button.focus({preventScroll:true});
  };
  stage.addEventListener('close',()=>{
    if(stage.isConnected){stage.before(frame);stage.remove();mark(false);}
  },{once:true});
  stage.addEventListener('click',e=>{if(e.target===stage)stage.close();});
  stage.showModal();mark(true);
}
function syncTravelOverview(){
  const destinations=$("#travel-destinations");
  if(!destinations||!travelMapCoverage)return;
  destinations.innerHTML=travelMapDestinationsHTML(state,travelMapCoverage,travelMapSelection);
  $$("[data-map-mode]").forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.mapMode===travelMapSelection.mapMode)));
  $('[data-map-world]')?.setAttribute('aria-pressed',String(travelMapSelection.world));
  travelChart?.setSelection(travelMapSelection.mapMode,travelMapSelection.mapRegion,travelMapSelection.world);
}

function selectTravelRegion(name,moveFocus=false){
  if(travelMapSelection.tripID)selectTravelTrip("");
  travelMapSelection.mapRegion=name;
  if(name)travelMapSelection.world=[...travelMapCoverage.visited,...travelMapCoverage.planned].some(p=>p.country!=='中国'&&p.country===name);
  syncTravelOverview();
  const panel=$("#travel-destinations");
  if(name&&panel){
    $('#travel-content .atlas-stage')?.close();
    panel.closest("details").open=true;
    if(window.matchMedia('(max-width: 768px)').matches)panel.scrollIntoView({block:'nearest'});
  }
  if(moveFocus){
    if(name)travelChart?.focusRegion?.(name);
    panel?.querySelector("h3")?.focus({preventScroll:true});
  }
}

function syncTravelDayPosition(){
  const day=$('.tp-days [aria-pressed=true]'),rail=$('.tp-scroller'),row=$('.tp-step[aria-pressed=true]');
  if(day){
    const nav=day.parentElement;
    if(day.offsetLeft<nav.scrollLeft||day.offsetLeft+day.offsetWidth>nav.scrollLeft+nav.clientWidth)
      nav.scrollLeft=day.offsetLeft-(nav.clientWidth-day.offsetWidth)/2;
  }
  if(rail&&row){
    if(rail.scrollWidth>rail.clientWidth+2)rail.scrollLeft=row.offsetLeft-rail.offsetLeft-5;
    if(rail.scrollHeight>rail.clientHeight+2){
      const y=row.getBoundingClientRect().top-rail.getBoundingClientRect().top;
      if(y<0||y+row.offsetHeight>rail.clientHeight)rail.scrollTop+=y-rail.clientHeight/3;
    }
  }
}
function changeTravelDay(day,keep=false){
  const trip=selectedTravel();if(!trip)return;
  travelMapSelection.day=day;
  if(!keep){travelMapSelection.stop=0;travelMapSelection.focusVisit='';}
  const model=journey(trip,travelMapSelection);
  activeTravelRoute=model.route;
  travelMapSelection.day=model.day;
  travelMapSelection.stop=model.current?.number||0;
  $("#travel-route-content").innerHTML=boardHTML(state,trip,travelMapSelection);
  $("#travel-map-legend").innerHTML=tripMapLegendHTML(activeTravelRoute);
  travelChart?.setRoute(activeTravelRoute);
  if(model.current)travelChart?.focusStop(model.current.number,false);
  syncTravelDayPosition();
  syncWorkspaceRoute();
}
function selectTravelStop(number,moveMap=true,explicit=true){
  if(!activeTravelRoute?.stops.some(stop=>stop.number===number))return;
  travelMapSelection.stop=number;
  if(explicit){
    travelMapSelection.focusVisit=activeTravelRoute.stops.find(s=>s.number===number)?.visitID||'';
    syncWorkspaceRoute();
  }
  $$("[data-route-stop]").forEach(button=>button.setAttribute("aria-pressed",String(Number(button.dataset.routeStop)===number)));
  const trip=selectedTravel(),panel=$('.tp-right');
  if(panel&&trip){
    panel.innerHTML=boardDetails(state,trip,journey(trip,travelMapSelection),travelMapSelection);
    panel.scrollTop=0;
  }
  if(!moveMap)syncTravelDayPosition();
  if(activeTravelRoute.located.some(s=>s.number===number))travelChart?.focusStop(number,moveMap);
}

function selectTravelTrip(id,{scrollMap=false}={}){
  if(id&&!(state.trips||[]).some(trip=>trip.id===id))return;
  if(travelMapSelection.tripID===id&&!travelMapSelection.mapRegion)return;
  Object.assign(travelMapSelection,{day:'',focusVisit:'',undo:null});
  travelMapSelection.tripID=id;
  $('#travel-content .travel-workspace').classList.toggle('tp-active',!!id);
  travelMapSelection.mapRegion="";
  travelMapSelection.stop=0;
  const trip=selectedTravel();
  const plan=trip?journey(trip,travelMapSelection):null;
  activeTravelRoute=plan?.route||null;
  travelMapSelection.stop=plan?.current?.number||0;
  $("#travel-map-summary").innerHTML=tripMapHeadingHTML(trip,activeTravelRoute,travelMapCoverage,state);
  setTripReturn();
  const world=$('[data-map-world]');if(world)world.hidden=Boolean(trip);
  $('.atlas-back').hidden=!trip;
  if(trip)$('.travel-place-index').open=false;
  $("#travel-map-layers").hidden=Boolean(trip);
  $("#travel-map-legend").innerHTML=tripMapLegendHTML(activeTravelRoute,travelMapSource==="street");
  $("#travel-route-content").innerHTML=trip?boardHTML(state,trip,travelMapSelection):"";
  const picker=$("#travel-trip-picker");
  if(id&&![...picker.options].some(option=>option.value===id)){
    const option=document.createElement('option');
    option.value=id;option.textContent=trip.title;picker.add(option);
  }
  picker.value=id;
  $$(".travel-trip-button[data-map-trip]").forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.mapTrip===id)));
  travelChart?.setRoute(activeTravelRoute);
  if(travelMapSelection.stop)travelChart?.focusStop(travelMapSelection.stop,false);
  syncTravelOverview();
  syncTravelDayPosition();
  syncWorkspaceRoute();
  if(scrollMap&&!$('#travel-content .atlas-stage[open]')){
    const heading=$("#travel-map-heading");
    heading.querySelector('h2').focus({preventScroll:true});
    heading.scrollIntoView({block:"nearest"});
  }
}

const phoneDirectory=$("#phones-content");
const collapsedPhoneRegions=new Set();
let phoneRegion="",phoneCityFilter="",phoneDirectoryTab="numbers",phoneMasked;
function renderPhones(){
  if(appReady&&phoneRegion&&!(state.phones||[]).some(row=>phoneRegionName(row)===phoneRegion)){phoneRegion="";phoneCityFilter="";}
  if(phoneCityFilter&&!(state.phones||[]).some(row=>phoneRegionName(row)===phoneRegion&&phoneCity(row)===phoneCityFilter))phoneCityFilter="";
  const selected=phoneDirectory.querySelector('.sim-deck')?.dataset.current;
  phoneDirectory.innerHTML=digitalCenterHTML(state,'phones',{readOnly:authUser?.sharedRole==="read",directory:{
    filter:lifeFilters.phones,query:lifeSearch.phones,region:phoneRegion,city:phoneCityFilter,tab:phoneDirectoryTab,
    collapsed:collapsedPhoneRegions,mask:phoneMasked??viewSetting(preferences,'phones','maskNumbers')
  }});
  bindPhoneDeck(phoneDirectory,selected);
  if(activeView==='phones')renderPrimaryAction();
}
phoneDirectory.addEventListener('toggle',event=>{
  if(lifeFilters.phones!=='all'||phoneRegion||lifeSearch.phones.trim()||event.target.tagName!=='DETAILS')return;
  if(!event.target.parentElement?.matches('[data-phone-country]'))return;
  const country=event.target.closest('[data-phone-country]')?.dataset.phoneCountry;
  if(country)collapsedPhoneRegions[event.target.open?'delete':'add'](country);
},true);
phoneDirectory.addEventListener('change',event=>{
  if(event.target.id==='phone-country-filter'){
    phoneRegion=event.target.value;phoneCityFilter='';renderPhones();
    $('#phone-country-filter')?.focus({preventScroll:true});return;
  }
  if(event.target.id!=='phone-city-filter')return;
  phoneCityFilter=event.target.value;renderPhones();$("#phone-city-filter")?.focus({preventScroll:true});
});
phoneDirectory.addEventListener('click',async event=>{
  if(event.target.closest('[data-renewal-check]')){
    phoneDirectory.querySelector('.sim-schedule[open]')?.close();
    phoneDirectory.querySelector('.ph-fee-dialog[open]')?.close();
    return; // The shared payment handler opens the selected period.
  }
  const mask=event.target.closest('[data-phone-mask]');
  if(mask){
    phoneMasked=mask.getAttribute('aria-pressed')!=='true';
    if(phoneMasked)lifeSearch.phones='';
    renderPhones();
    phoneDirectory.querySelector('[data-phone-mask]')?.focus({preventScroll:true});
    return;
  }
  if(event.target.closest('[data-phone-schedule]')){
    phoneDirectory.querySelector('.sim-schedule')?.showModal();return;
  }
  const target=event.target.closest('[data-phone-target]');
  if(target){
    const {phoneTarget,phoneId}=target.dataset;
    phoneDirectory.querySelector('.sim-schedule[open]')?.close();
    if(phoneTarget==='number'){
      phoneDirectoryTab='numbers';phoneRegion='';phoneCityFilter='';lifeSearch.phones='';lifeFilters.phones='all';
      const row=state.phones.find(r=>r.id===phoneId);
      if(row)collapsedPhoneRegions.delete(phoneRegionName(row));
      renderPhones();syncWorkspaceRoute();
      const line=[...phoneDirectory.querySelectorAll('[data-phone-row]')].find(el=>el.dataset.phoneRow===phoneId);
      line?.focus({preventScroll:true});line?.scrollIntoView({block:'center'});
      return;
    }
  }
  const tab=event.target.closest('[data-phone-tab]');
  if(tab){
    phoneDirectoryTab=tab.dataset.phoneTab;renderPhones();syncWorkspaceRoute();
    phoneDirectory.querySelector('[data-phone-tab][aria-pressed=true]')?.focus({preventScroll:true});
    return;
  }
  const create=event.target.closest('[data-phone-new-plan]'), edit=event.target.closest('[data-phone-edit-plan]');
  if(create||edit){openLifeDialog('phonePlan',edit?.dataset.phoneEditPlan||'');return;}
  const remove=event.target.closest('[data-phone-delete-plan]');
  if(remove){
    const plan=phonePlanFormModel(state,remove.dataset.phoneDeletePlan);
    if(!plan)return;
    const expectedPhone=phoneEditSnapshot(state,'phonePlan',plan.id);
    const confirmed=await confirmAction({title:'删除套餐 · '+plan.title,text:`将解除 ${plan.members.length} 个号码的套餐绑定。号码档案会保留。`,confirmLabel:'删除套餐',danger:true});
    if(!confirmed)return;
    remove.disabled=true;
    try{await commitRecord({recordType:'phonePlanDelete',id:plan.id,expectedPhone});renderAfterMutation();toast('已删除套餐');}
    catch(error){toast(error.message,'error');}
    finally{remove.disabled=false;}
    return;
  }
  if(event.target.closest('[data-phone-history]'))return openPhoneJournal(phoneDirectory,state);
  if(event.target.closest('[data-phone-fees]')){
    phoneDirectory.querySelector('.ph-fee-dialog')?.showModal();return;
  }
  const planLink=event.target.closest('[data-phone-view-plan]');
  if(planLink||target?.dataset.phoneTarget==='plan'){
    const planID=planLink?.dataset.phoneViewPlan||target.dataset.phoneId;
    phoneDirectoryTab='plans';renderPhones();syncWorkspaceRoute();
    const card=[...phoneDirectory.querySelectorAll('[data-phone-plan-card]')].find(item=>item.dataset.phonePlanCard===planID);
    card?.focus({preventScroll:true});card?.scrollIntoView({block:'center'});return;
  }
  const copy=event.target.closest('[data-phone-copy]');
  if(copy){
    const number=copy.querySelector('.phone-number');
    const full=state.phones.find(r=>r.id===copy.dataset.phoneCopy)?.number;
    if(!full)return;
    try{await clientPlatform.copyText(full);toast('号码已复制');}
    catch{if(number.textContent!==full){toast('未能复制，请先显示号码再手动复制');return;}
      const range=document.createRange();range.selectNodeContents(number);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);toast('号码已选中，可手动复制');}
    return;
  }
  const filter=event.target.closest('[data-phone-filter]');
  const missing=event.target.closest('[data-phone-missing]');
  if(filter||missing||event.target.closest('[data-phone-attention]')){
    if(!filter){phoneRegion="";phoneCityFilter="";lifeSearch.phones="";phoneDirectoryTab="numbers";syncWorkspaceRoute();}
    lifeFilters.phones=filter?.dataset.phoneFilter||(missing?'missing':'attention');
    renderPhones();
    phoneDirectory.querySelector('[data-phone-filter][aria-pressed=true]')?.focus({preventScroll:true});
    return;
  }
  if(event.target.closest('[data-phone-reset]')){
    phoneRegion="";phoneCityFilter="";lifeSearch.phones="";lifeFilters.phones='all';
    renderPhones();
    phoneDirectory.querySelector('[data-life-search=phones]')?.focus({preventScroll:true});
  }
});
function renderTravel(){
  $('#travel-content .atlas-stage')?.close();
  travelMapRequest?.abort();
  travelChart?.destroy();
  travelChart=null;
  if(appReady&&travelMapSelection.tripID&&!selectedTravel())travelMapSelection.tripID="";
  const trip=selectedTravel();
  const model=trip?journey(trip,travelMapSelection):null;
  activeTravelRoute=model?.route||null;
  if(appReady)Object.assign(travelMapSelection,{day:model?.day||'',stop:model?.current?.number||0,
    focusVisit:travelMapSelection.focusVisit===model?.current?.visitID?travelMapSelection.focusVisit:''});
  const {points,coverage}=travelPoints(state);
  travelMapCoverage=coverage;
  $("#travel-content").innerHTML=tripsHTML(state,lifeFilters.travel,lifeSearch.travel,{...travelMapSelection,mapSource:travelMapSource,mapMessage:travelMapMessage,coverage});
  setTripReturn();
  if(activeTravelRoute){
    $("#travel-map-legend").innerHTML=tripMapLegendHTML(activeTravelRoute);
    syncTravelDayPosition();
  }
  if(travelDetails.open)renderTravelDetails();
  mountTravelMapIfNeeded(points,coverage);
}

async function mountTravelMapIfNeeded(points,coverage){
  const container=$("#travel-map-canvas");
  const request=new AbortController();
  travelMapRequest=request;
  try{
    const config={points,coverage,onRegion:selectTravelRegion,onStop:number=>selectTravelStop(number,false),signal:request.signal,initialRegion:travelMapSelection.mapRegion};
    const rendered=travelMapSource==="street"
      ? await (await import("./travel-streets.js?v=20270101.12")).renderStreetMap(container,config)
      : await renderTravelChart(container,config);
    if(!rendered)return;
    if(request.signal.aborted||activeView!=="travel"||container!==$("#travel-map-canvas")){rendered.destroy();return;}
    travelChart=rendered;
    travelChart.setSelection(travelMapSelection.mapMode,travelMapSelection.mapRegion,travelMapSelection.world);
    travelChart.setRoute(activeTravelRoute);
    if(travelMapSelection.stop)selectTravelStop(travelMapSelection.stop,false,false);
  }catch(error){
    if(request.signal.aborted||!container.isConnected)return;
    if(travelMapSource==="street"){
      travelMapSource="overview";
      travelMapMessage="街道底图暂时无法加载，已切回离线地图。";
      renderActiveView();
      return;
    }
    container.innerHTML='<div class="travel-map-error"><strong>地图加载失败</strong><p>可继续查看已录入的站点和行程资料。</p></div>';
    container.parentElement.querySelector(".travel-map-zoom").hidden=true;
  }
}

$("#travel-content").addEventListener("wheel",event=>{
  const days=event.target.closest('.tp-days');
  if(!days||event.ctrlKey||event.deltaX||!event.deltaY||days.scrollWidth<=days.clientWidth)return;
  const before=days.scrollLeft;
  days.scrollLeft+=event.deltaY*(event.deltaMode===1?16:1);
  if(before!==days.scrollLeft)event.preventDefault();
},{passive:false});

$("#travel-content").addEventListener("click", event=>{
  const atlasButton=event.target.closest('[data-open-atlas]');
  if(atlasButton){openTravelAtlas(atlasButton);return;}
  const pickDay=event.target.closest('[data-tp-day]');
  if(pickDay)return changeTravelDay(pickDay.dataset.tpDay);
  const action=event.target.closest('[data-tp]');
  if(action)return travelActions.action(action.dataset.tp);
  if(event.target.closest('[data-map-maximize]'))return toggleMapStage();
  if(event.target.closest('[data-map-world]')){
    travelMapSelection.world=!travelMapSelection.world;
    travelMapSelection.mapRegion='';
    return syncTravelOverview();
  }
  if(event.target.closest('[data-travel-reset]')){
    lifeFilters.travel='all';lifeSearch.travel='';
    $('[data-life-search=travel]').value='';$('[data-travel-status]').value='all';
    refreshTripList();$('[data-life-search=travel]').focus();return;
  }
  const source=event.target.closest("[data-map-source]");
  if(source&&travelMapSource!==source.dataset.mapSource){
    const expanded=Boolean($('#travel-content .atlas-stage[open]'));
    travelMapSource=source.dataset.mapSource;

    travelMapMessage="";
    renderActiveView();
    if(expanded)toggleMapStage();
    $("[data-map-source][aria-pressed='true']")?.focus({preventScroll:true});
    return;
  }
  const layer=event.target.closest("[data-map-mode]");
  if(layer){
    travelMapSelection.mapMode=layer.dataset.mapMode;
    travelMapSelection.mapRegion="";
    return syncTravelOverview();
  }
  const region=event.target.closest("[data-map-region]");
  if(region)return selectTravelRegion(region.dataset.mapRegion,true);
  const zoom=event.target.closest("[data-map-zoom]");
  if(zoom)return travelChart?.zoom(zoom.dataset.mapZoom);
  const stop=event.target.closest("[data-route-stop]");
  if(stop)return selectTravelStop(Number(stop.dataset.routeStop));
  const trip=event.target.closest("[data-map-trip]");
  if(trip)return selectTravelTrip(trip.dataset.mapTrip,{scrollMap:true});
  if(event.target.closest('[data-travel-detail]'))return openTravelDetails(event.target.closest('[data-trip-costs]')?'expenses':'info');
  const edit=event.target.closest("[data-edit-route]");
  if(edit&&edit.dataset.editRoute===travelMapSelection.tripID){
    if(!appReady)return toast('账本尚未载入，请先重试连接','error');
    const selected=selectedTravel();
    if(selected)travelRouteEditor.open(selected);
  }
});
$("#travel-content").addEventListener("change",event=>{
  if(event.target.id==="travel-trip-picker")selectTravelTrip(event.target.value,{scrollMap:true});
  if(event.target.matches("[data-travel-status]")){
    lifeFilters.travel=event.target.value;
    refreshTripList();
    $("[data-travel-status]")?.focus({preventScroll:true});
  }
});
function renderVisions(){ $("#visions-content").innerHTML=visionsHTML(state,lifeFilters.visions,lifeSearch.visions,deskOptions("visions")); }
function reviewScope(){return scopedKeys().state+(authUser?.sharedLedger?':shared':':personal');}
function reviewDraftKey(p=reviewSelection){return `${reviewScope()}:${p.key}`;}
function hasUnsavedReviewDrafts(){
  if(!appReady||authUser?.sharedRole==='read')return false;
  const prefix=reviewScope()+':';
  return [...reviewDrafts.keys()].some(key=>key.startsWith(prefix));
}
function trackReviewDraft(form){
  if(authUser?.sharedRole==='read')return;
  const key=reviewDraftKey(),draft=Object.fromEntries(new FormData(form));
  const saved=state.annualReviews?.find(row=>reviewMatches(row,reviewSelection));
  const changed=savingReviews.has(key)||Object.keys(draft).some(field=>draft[field]!==String(saved?.[field]??''));
  if(changed)reviewDrafts.set(key,draft);
  else reviewDrafts.delete(key);
  $("#review-save-status").textContent=changed?'有未保存的文字':saved?.updatedAt?'本期文字已保存':'本期还没有保存文字';
}
function renderReviewInvitations(){
  refreshReviewInvitations($("#review-invitations"),{
    view:activeView,enabled:appReady&&!navItemHidden('review'),scope:reviewScope(),today:financeDay()
  });
}
function refreshReviewDay(){
  if(!appReady||document.hidden)return;
  renderReviewInvitations();
  if(activeView==='review'&&reviewSelection.today!==financeDay()&&!document.activeElement?.matches('#period-review-form textarea'))renderReview();
}
function reviewState(){
  const p=reviewSelection,draft=authUser?.sharedRole!=='read'&&reviewDrafts.get(reviewDraftKey());
  if(!draft)return state;
  const otherNotes=(state.annualReviews||[]).filter(row=>!reviewMatches(row,p));
  return {...state,annualReviews:[...otherNotes,{...draft,periodKey:p.key,period:p.period,year:p.year}]};
}
function renderReview(){
  reviewSelection=reviewPeriod(reviewSelection);
  const p=reviewSelection;
  $('[data-review-current]').textContent={year:'今年',month:'本月',week:'本周'}[p.period];
  $("#review-year").value=p.year;$("#review-month").value=p.month||p.start.slice(0,7);$("#review-week").value=p.week||p.start;
  for(const period of ['year','month','week'])$("#review-"+period+"-field").hidden=p.period!==period;
  $$('[data-review-period]').forEach(button=>{const on=button.dataset.reviewPeriod===p.period;button.classList.toggle('active',on);button.setAttribute('aria-pressed',String(on));});
  const readOnly=authUser?.sharedRole==='read',root=$("#review-content");
  const changed=root.firstElementChild?.dataset.reviewKey!==p.key;
  const editor=!changed&&root.querySelector('textarea:focus');
  root.innerHTML=reviewHTML(reviewState(),p,p.today,{readOnly});
  if(changed&&activeView==='review')window.scrollTo({top:0});
  bindReviewChart(root);
  if(editor){
    const field=$("#period-review-form").elements.namedItem(editor.name);
    field.focus({preventScroll:true});
    field.setSelectionRange(editor.selectionStart,editor.selectionEnd,editor.selectionDirection);
    field.scrollTop=editor.scrollTop;
  }
  if(!readOnly&&reviewDrafts.has(reviewDraftKey()))$("#review-save-status").textContent='有未保存的文字';
  if(!readOnly&&savingReviews.has(reviewDraftKey()))$("#period-review-form [type=submit]").disabled=true;
}
function selectReview(input){try{reviewSelection=reviewPeriod(input);renderReview();syncWorkspaceRoute();}catch(e){toast(e.message,'error');renderReview();}}
const openReviewExport=createReviewExport($("#review-export-dialog"),clientPlatform);
function renderInsurance(){
  $('#insurance-content').innerHTML=insuranceHTML(state,lifeFilters.insurance,{...deskOptions('insurance'),readOnly:authUser?.sharedRole==='read'});
}
function renderInvestments(){ $("#investments-content").innerHTML=investmentsHTML(state,lifeFilters.investments,deskOptions('investments')); }
const documentFiles=createDocumentFiles({
  context:()=>({state,user:authUser,online:apiAvailable,active:activeView==='documents'}),
  defaults:()=>Object.fromEntries(['defaultFilter','layout','order','preview'].map(key=>[key,viewSetting(preferences,'documents',key)])),
  remember:(key,value)=>{setViewSetting(preferences,'documents',key,value);savePreferences();},
  edit:id=>openLifeDialog('document',id),
  archive:async(id,archived)=>{
    await commitRecord({recordType:'lifeArchive',collection:'documents',id,archived});
    renderAfterMutation();
  },
  confirm:confirmAction,notify:toast,copy:text=>clientPlatform.copyText(text),download:options=>clientPlatform.downloadFile(options)
});
function renderDocuments(){documentFiles.render();}
let digitalReceiptOptions={}, showReceiptID='';
function renderDigital(){
  const root=$("#digital-content"),tab=lifeFilters.digital;
  const owner=authUser?.id||'';
  const same=root.dataset.owner===owner&&root.dataset.tab===tab;
  const previous=same?root.querySelector('[data-dc-search]')?.value:'';
  if(!same)digitalReceiptOptions={};
  if(tab==='purchases'&&showReceiptID)digitalReceiptOptions=receiptLocation(state,showReceiptID);
  showReceiptID='';
  const options={
    receipts:digitalReceiptOptions,
    ai:tab==='all'||tab==='subscriptions'?aiSpending(state):null,
    readOnly:authUser?.sharedRole==='read',
    period:same?root.querySelector('[data-ai-period][aria-pressed=true]')?.dataset.aiPeriod:undefined,
    openServices:same?[...root.querySelectorAll('[data-ai-service][open]')].map(d=>d.dataset.aiService):[],
  };
  root.innerHTML=digitalCenterHTML(state,tab,options);
  if(tab==='purchases')bindReceiptCenter(root,state,digitalReceiptOptions,{
    readOnly:options.readOnly,
    exportCSV(content){
      try{clientPlatform.downloadFile({content,type:'text/csv;charset=utf-8',name:`数字购买-${financeDay()}.csv`});}
      catch(error){toast(error.message||'导出失败','error');}
    },
    onEdit(id){
      openLogDetail(id);
      const selector=$('#detail-dialog [data-purchase-kind]');
      if(!selector)return;
      selector.closest('details').open=true;
      selector.focus();
      selector.closest('details').scrollIntoView({block:'nearest'});
    },
  });
  if(options.ai)bindAISpending(root,options,()=>{
    openLogDialog('expense');
    if($("#log-dialog").open)chooseEntryTag(AI_SPEND_TAG,true);
  });
  root.dataset.tab=tab;
  root.dataset.owner=owner;
  const field=root.querySelector('[data-dc-search]');
  if(field){
    field.value=previous||'';
    if(field.value)filterDigitalCards(root,field.value);
    field.oninput=()=>filterDigitalCards(root,field.value);
  }
}
function renderHealth(){ $("#health-content").innerHTML=healthHTML(state,lifeFilters.health,new Date(),deskOptions('health')); }
function renderMedications(){ $("#medications-content").innerHTML=medicationsHTML(state,lifeFilters.medications,deskOptions('medications')); }
function renderLoans(){ $("#loans-content").innerHTML=loansHTML(state,lifeFilters.loans,focusedLoanID,deskOptions('loans')); }
const garage=$("#vehicles-content");
let garagePeriod=viewSetting(preferences,'vehicles','defaultPeriod')||"all";
function renderVehicles(){
  if(appReady&&lifeFilters.vehicles!=="all"&&!(state.vehicles||[]).some(vehicle=>vehicle.id===lifeFilters.vehicles))lifeFilters.vehicles="all";
  const scroll=garage.querySelector('.garage-vehicle-list')?.scrollLeft||0;
  garage.innerHTML=vehiclesHTML(state,lifeFilters.vehicles,garagePeriod,financeDay(),deskOptions('vehicles'));
  const list=garage.querySelector('.garage-vehicle-list');
  if(list){list.scrollLeft=scroll;revealTab(list);}
}
garage.addEventListener('click',event=>{
  const vehicle=event.target.closest('[data-garage-vehicle]');
  const period=event.target.closest('[data-garage-period]');
  if(!vehicle&&!period)return;
  if(vehicle)lifeFilters.vehicles=vehicle.dataset.garageVehicle;
  else garagePeriod=period.dataset.garagePeriod;
  renderVehicles();
  garage.querySelector(vehicle?'[data-garage-vehicle][aria-pressed=true]':'[data-garage-period][aria-pressed=true]')?.focus({preventScroll:true});
});
function renderPets(){ $("#pets-content").innerHTML=petsHTML(state,lifeFilters.pets,deskOptions('pets')); }
function renderDonations(){ $("#donations-content").innerHTML=donationsHTML(state,lifeFilters.donations,deskOptions('donations')); }
function renderNetwork(){ networkUI.render(); }
// 录入电影 / 书籍时边打字边问豆瓣：只填空字段，手工改过的不会被覆盖。
// 搜不到就静默放过，让用户自定义——不阻断录入。
let lookupController;
function attachDoubanAutofill(type,isEditing){
  lookupController?.abort();
  if(isEditing||!['movie','book'].includes(type)||viewSetting(preferences,type==='movie'?'movies':'books','posterSource')==='off')return;
  const title=$("#life-title"),year=type==='movie'?$("#life-year"):null;
  const automatic=new Map(),panel=$("#life-dialog");
  const controller=lookupController=new panel.ownerDocument.defaultView.AbortController();
  const {signal}=controller;
  let timer,sequence=0;
  const fill=(key,value)=>{
    if(!value||!Number.isFinite(value)&&typeof value!=='string')return;
    const el=document.getElementById(`life-${key}`);
    if(!el||el.value.trim())return;
    el.value=String(value);
    if(!el.validity.valid){el.value='';return;}
    automatic.set(el,el.value);
    el.dispatchEvent(new Event('input',{bubbles:true}));
  };
  const schedule=event=>{
    if(!event.isTrusted&&event.target===year&&automatic.has(year))return;
    clearTimeout(timer);
    // 只移除上次由查询带入且从未手改的值。
    for(const [el,value] of automatic){
      if(el!==event.target&&el.value===value)el.value='';
    }
    automatic.clear();
    const q=title.value.trim(),requestedYear=year?.value||'',key=++sequence;
    if(q.length<2||requestedYear&&!/^\d{4}$/u.test(requestedYear))return;
    const current=()=>!signal.aborted&&key===sequence&&title.isConnected&&title.value.trim()===q&&panel.open;
    timer=setTimeout(async()=>{
      if(!current())return;
      try{
        const params=new URLSearchParams({type,title:q,year:requestedYear});
        const res=await fetch('/api/lookup?'+params,{cache:'no-store',signal});
        if(!res.ok)return;
        const d=await res.json();
        if(!current()||requestedYear&&String(d.year)!==requestedYear)return;
        if(type==='movie'){fill('year',d.year);fill('director',d.director);fill('genre',d.genre);fill('runtime',d.runtime);}
        else{fill('author',d.author);fill('totalPages',d.pages);}
        fill('doubanRating',d.rating);
        if(automatic.size)toast(`已补充《${d.title}》的作品资料`);
      }catch(_){/* 离线仍可手工填写 */}
    },700);
  };
  title.addEventListener('input',schedule,{signal});
  year?.addEventListener('input',schedule,{signal});
  panel.addEventListener('input',event=>{if(event.isTrusted)automatic.delete(event.target);},{signal});
  panel.addEventListener('close',()=>{clearTimeout(timer);controller.abort();},{once:true,signal});
}
function openLifeDialog(type,id='',preset={}){
  if(!appReady)return toast('账本尚未载入，请先重试连接','error');
  const keys={book:'books',movie:'movies',trip:'trips',vision:'visions',policy:'insurancePolicies',holding:'investments',document:'documents',healthRecord:'healthRecords',medication:'medications',loan:'loans',vehicle:'vehicles',vehicleCost:'vehicleCosts',pet:'pets',petCost:'petCosts',donation:'donations',pensionRecord:'pensions',networkDevice:'networkDevices',networkSite:'networkSites',phone:'phones',digitalAsset:'digitalAssets'};
  if(authUser?.sharedRole==='read')return toast('当前账本权限为只读','error');
  if(!keys[type]&&type!=='phonePlan')return;
  const item=type==='phonePlan'?phonePlanFormModel(state,id):(state[keys[type]]||[]).find(r=>r.id===id);
  $("#life-dialog").dataset.lifeType=type;
  const form=$("#life-form");
  form.expectedPhone=['phone','phonePlan'].includes(type)?phoneEditSnapshot(state,type,id):undefined;
  form.phoneLineStamps=type==='phonePlan'?new Map(state.phones.map(row=>[row.id,phoneLineStamp(row)])):null;
  form.expectedPolicy=type==='policy'?policySnapshot(item):undefined;
  form.receiptScope=reviewScope();
  form.newTerm=null;form.returnToPolicy='';form.returnToBill='';
  $("#life-form").reset();$("#life-type").value=type;$("#life-id").value=item?.id||'';
  $("#life-dialog-title").textContent=`${item?'编辑':'新增'}${{book:'书籍',movie:'电影',trip:'旅行',vision:'愿景',policy:'保单',holding:'持仓',document:'证件档案',healthRecord:'健康记录',medication:'药品',loan:'贷款档案',vehicle:'车辆档案',vehicleCost:'用车费用',pet:'宠物档案',petCost:'宠物开销',donation:'捐赠',pensionRecord:'养老金缴存',networkDevice:'网络设备',networkSite:'网络区域',phone:'手机号',phonePlan:'手机套餐',digitalAsset:'虚拟资产'}[type]}`;
  const defaults={};
  if(type==='movie'&&!item){
    if(movieKindFilter!=='all')defaults.kind=movieKindFilter;
    if(lifeFilters.movies==='watched'){defaults.status='watched';defaults.watchedAt=financeDay();}
    else defaults.format='undecided';
  }
  if(type==='vision'&&!item&&['goal','experience','subscription'].includes(lifeFilters.visions))defaults.kind=lifeFilters.visions;
  if(type==='document')defaults.docType=documentFiles.formContext(id).type||'qualification';
  if(type==='phone'){
    defaults.country=phoneRegion==='国家或地区待补'?'中国':phoneRegion||'中国';
    defaults.region=phoneCityFilter;
  }else if(type==='petCost'){
    defaults.petID=lifeFilters.pets==='all'?'':lifeFilters.pets;
    defaults.date=financeDay();
  }else if(type==='vehicleCost'){
    defaults.vehicleID=lifeFilters.vehicles==='all'?'':lifeFilters.vehicles;
    defaults.date=financeDay();
  }else if(type==='networkDevice'&&activeView==='network'){
    const selectedSite=networkUI.activeSite();
    if(selectedSite)defaults.location=selectedSite;
  }
  $("#life-fields").innerHTML=lifeFormHTML(type,item||{...defaults,...preset},state);$("#life-form").dataset.purchaseGroup=preset.purchaseGroupKey||'';$("#life-error").textContent='';
  if(type==='document')bindDocumentEditor($('#life-fields'),documentFiles.formContext(id));
  attachDoubanAutofill(type,Boolean(item));
  if(type==='movie'){
    $('#life-doubanRating').max=10;
    $('#life-doubanRating').step='0.1';
    $('#life-runtime').max=1000;
    $('#life-runtime').step='1';
  }
  if(type==='phone'){
    const selector=$('#life-planID'), summary=$('#life-fields .ph-shared-billing');
    const linked=$('#life-membershipID');
    const showBilling=()=>{
      const member=linked?.value?state.memberships?.find(m=>m.id===linked.value):null;
      const source=phoneSubscriptionPrice(item,member);
      const plan=phonePlanFormModel(state,selector.value);
      for(const key of ['billingCycle','billingAmount','billingCurrency','nextBillingDate','paymentAccountID']){
        const field=$('#life-'+key);
        field.closest('label').hidden=Boolean(plan||source);
        field.disabled=Boolean(plan);
      }
      summary.hidden=!plan&&!source;
      summary.textContent=plan?[plan.title,'全组 '+(phoneFee(plan)||'费用待补'),plan.nextBillingDate&&'下次付款 '+plan.nextBillingDate].filter(Boolean).join(' · '):'';
      if(!plan&&source){
        summary.textContent='关联订阅「'+member.name+'」 · '+(phoneFee(source)||'费用待补')+'。通信费按订阅计算。';
        if(phoneFee(source)&&phoneFee(source)!==phoneFee(item)&&['monthly','yearly','once'].includes(source.billingCycle)){
          const adopt=document.createElement('button');
          adopt.type='button';adopt.className='ph-adopt';adopt.textContent='填入订阅费用';
          adopt.onclick=()=>{
            for(const [key,value] of Object.entries(source))$('#life-'+key).value=value;
            adopt.textContent='已填入，保存后生效';
          };
          summary.append(adopt);
        }
      }
    };
    linked?.addEventListener('change',showBilling);
    selector.addEventListener('change',showBilling);
    showBilling();
  }
  if(type==='digitalAsset' && preset.purchaseGroupKey && !preset.billing){
    const billing=$('#life-billing');
    billing.prepend(new Option('选择授权方式',''));
    billing.value='';
    billing.required=true;
  }
  bindRecordEditor($("#life-fields"),type,item,state);
  $("#life-dialog").showModal();
  if(type==='document')$("#life-title").focus({preventScroll:true});
}

// Compact month cells keep the action visible even when the title is long.
const PLAN_SHORT_LABELS = {
  还款日: "还款", 账单日: "出账", 会员续费: "续费", 到期提醒: "到期",
  固定收入: "收入", 固定支出: "支出", 分期还款: "分期", 旅程出发: "出发",
  旅程返程: "返程", 保费缴纳: "保费", 保障到期: "到期", 续保缴费: "续保", 保险续保: "续保", 权益到期: "权益",
  月供还款: "月供", 愿景目标: "目标", 观影: "观影", 开始阅读: "开读", 读完: "读完",
  生日: "生日", 通关: "通关", 公益捐赠: "捐赠", 用药提醒: "用药", 出行准备: "出行",
  保修到期: "保修", 证件到期: "证件", 年费核对: "年费", 出行准备: "出行", 用药提醒: "用药",
};
function planShortLabel(label) {
  const time=/^\d{1,2}:\d{2}/.exec(label||'');
  return PLAN_SHORT_LABELS[label] || (time ? time[0] : String(label || "").slice(0, 2));
}

const CALENDAR_MOVEMENTS = {transfer:'转账',repayment:'还款',adjustment:'余额校准',other:'其他记录'};
function calendarRecordHTML({log,amount,type},today) {
  const isIncome=type==='income',isExpense=type==='expense';
  const label=type==='refund'?'消费退款':CALENDAR_MOVEMENTS[type]||(log.tags?.includes('salary-estimate')?'工资测算待核对':kind(log.kind).title);
  const value=amount===null?'查看详情':`${isIncome||type==='refund'?'+':''}${formatCompact(amount)}`;
  const category=String(log.category||'').trim();
  const caption=category && category!==label ? label+' · '+category : label;
  return `<button class="calendar-event is-record is-${type}" data-log-id="${escapeHTML(log.id)}">
    <span class="calendar-event-icon">${logIcon(log.kind)}</span>
    <span class="calendar-event-copy"><strong>${escapeHTML(log.title||label)}</strong><small>${escapeHTML(caption)}${calendarDate(log.occurredAt)>today?' · 未来日期记录':''}</small></span>
    <span class="calendar-event-value ${isIncome?'tone-green':isExpense?'tone-red':''}"${amount===null?'':` title="${formatMoney(amount)}"`}>${value}</span>
  </button>`;
}
function calendarLedgerHTML(ledger,today) {
  const {records,movements,movementTotals}=ledger;
  const actual=records.filter(record=>['income','expense','refund'].includes(record.type));
  const totals=Object.entries(movementTotals).map(([type,amount])=>`<span>${CALENDAR_MOVEMENTS[type]} <strong>${formatCompact(amount)}</strong></span>`).join('');
  return `${actual.length?`<section class="calendar-agenda-section"><h3>当日收支 <small>${actual.length}</small></h3>
    ${actual.map(record=>calendarRecordHTML(record,today)).join('')}</section>`:''}
    ${movements.length?`<section class="calendar-agenda-section"><h3>资金往来及其他 <small>${movements.length}</small></h3>
    ${totals?`<p class="calendar-movement-totals">${totals}</p>`:''}
    ${movements.map(record=>calendarRecordHTML(record,today)).join('')}</section>`:''}`;
}

function calendarDayAmounts(ledger){
  const {income,expense,refunded}=ledger.summary;
  const grossExpense=roundMoney(expense+refunded);
  return [
    {label:'收入',amount:income,tone:'tone-green',prefix:'+'},
    {label:'支出',amount:grossExpense,tone:'tone-red',prefix:'−'},
    {label:'退款',amount:refunded,tone:'calendar-movement-count',prefix:'退 '},
  ].filter(item=>item.amount>0);
}

function calendarDaySummary(ledger){
  if(!ledger.records.some(record=>['income','expense','refund'].includes(record.type)))return '';
  const {income,expense,refunded}=ledger.summary;
  const figures=[['已记收入',income,'tone-green'],['净支出',expense,'tone-red']];
  if(refunded)figures.push(['退款',refunded,'']);
  return `<dl class="calendar-selected-totals">${figures.map(([label,value,tone])=>`<div><dt>${label}</dt><dd class="${tone}">${formatMoney(value)}</dd></div>`).join('')}</dl>`;
}

function calendarPlanValue(event) {
  if(event.amount == null) return uiIcon('chevron');
  const prefix=event.certainty==='estimated'?'约 ':'';
  return prefix+(event.direction==='in'?'+':'')+formatCompact(event.amount);
}

function calendarSelectedPlans(plans) {
  if(!plans.length)return '';
  const commonNote=plans.length>1 && plans.every(plan=>plan.note===plans[0].note) ? plans[0].note : '';
  const icons={policy:'shield',policyExpiry:'shield',card:'card',cardStatement:'card',membership:'repeat',phoneBill:'phone',loan:'wallet',vision:'target'};
  return `<section class="calendar-agenda-section">
    <h3>待办 <small>${plans.length}</small></h3>
    ${commonNote?`<p class="calendar-plan-note">${escapeHTML(commonNote)}</p>`:''}
    ${plans.map(event=>`<button class="calendar-event is-plan" data-calendar-target="${event.target}" data-calendar-occurrence="${escapeHTML(event.day)}"${event.renewalDay?` data-billing-period="${escapeHTML(event.renewalDay)}"`:''} data-calendar-record="${escapeHTML(event.sourceID||'')}">
      <span class="calendar-event-icon">${uiIcon(icons[event.source]||'calendar')}</span>
      <span class="calendar-event-copy">
        <strong>${escapeHTML(event.title)}</strong>
        <small>${escapeHTML(event.label)}${event.overdue?' · 待核对':''}</small>
        ${event.note&&!commonNote?`<em>${escapeHTML(event.note)}</em>`:''}
      </span>
      <span class="calendar-event-value">${calendarPlanValue(event)}</span>
    </button>`).join('')}
  </section>`;
}

function calendarOtherPlans(report,href) {
  const rows=report.plans.filter(event=>event.day!==calendarDay &&
    (report.month!==report.today.slice(0,7)||event.day>=report.today))
    .sort((a,b)=>a.day.localeCompare(b.day));
  const showRows=calendarFilter!=='records' && rows.length>0;
  return `<section class="card calendar-month-plans">
    <h3>${showRows?'当月其他待办':'当月待办'} <small>${showRows?rows.length:report.plans.length}</small>
      <a class="link-button" href="${href}">查看全部 ${uiIcon('chevron')}</a>
    </h3>
    ${showRows?rows.slice(0,5).map(event=>`<button class="calendar-event is-plan" data-calendar-target="${event.target}" data-calendar-occurrence="${escapeHTML(event.day)}"${event.renewalDay?` data-billing-period="${escapeHTML(event.renewalDay)}"`:''} data-calendar-record="${escapeHTML(event.sourceID||'')}">
      <time datetime="${event.day}" class="calendar-due-date">${event.day.slice(8)}<small>日</small></time>
      <span class="calendar-event-copy"><strong>${escapeHTML(event.title)}</strong><small>${escapeHTML(event.label)}</small></span>
      <span class="calendar-event-value">${calendarPlanValue(event)}</span>
    </button>`).join(''):''}
  </section>`;
}

function calendarDayHeading(day,today) {
  const date=new Date(day+'T12:00:00+08:00');
  const weekday=date.toLocaleDateString('zh-CN',{timeZone:'Asia/Shanghai',weekday:'long'});
  const label=calendarDateLabel(day,'solar',true),lunar=label.spoken||'';
  return `<div class="calendar-agenda-heading">
    <h2 aria-live="polite"><time datetime="${day}"><b>${Number(day.slice(8))}</b><span>${Number(day.slice(5,7))}月<i>${Number(day.slice(8))}日</i></span></time> <span class="calendar-leaf-week">${weekday}${lunar?`<small>${escapeHTML(lunar)}</small>`:''}</span></h2>
    ${day===today?'<span class="calendar-agenda-status is-current">今天</span>':day>today?'<span class="calendar-agenda-status">未来</span>':''}
    <div class="calendar-day-nav">
      <button type="button" data-calendar-day-step="-1" aria-label="前一天" ${day==='1900-01-01'?'disabled':''}>${uiIcon('chevron')}</button>
      <button type="button" data-calendar-day-step="1" aria-label="后一天" ${day==='9999-12-31'?'disabled':''}>${uiIcon('chevron')}</button>
    </div>
  </div>`;
}

function renderCalendar() {
  const selection=calendarSelection(calendarMonthValue,calendarDay);
  calendarMonthValue=selection.month; calendarDay=selection.day;
  $("#calendar-month").value=calendarMonthValue;
  $("#calendar-month-title").textContent=`${calendarMonthValue.slice(0,4)}年${Number(calendarMonthValue.slice(5,7))}月`;
  // 周起始日来自本机偏好：周一为默认，可切换周日；只影响月历排列。
  const weekStart=preferences.weekStart===0?0:1;
  const weekdays=["周日","周一","周二","周三","周四","周五","周六"];
  $(".calendar-weekdays").innerHTML=Array.from({length:7},(_,offset)=>{
    const index=(weekStart+offset)%7;
    return `<span class="${index===0||index===6?'is-weekend':''}">${weekdays[index]}</span>`;
  }).join("");
  const showHolidays=viewSetting(preferences,'calendar','showChinaHolidays');
  const year=calendarMonthValue.slice(0,4);
  const holidayNote=$("#calendar-holiday-unavailable");
  holidayNote.hidden=!showHolidays||hasChinaHolidaySchedule(year)||!appReady;
  holidayNote.textContent=holidayNote.hidden?'':`${year} 年放假安排未收录。已收录 ${chinaHolidayYears} 年。`;
  if(!appReady) { $("#calendar-grid").innerHTML=""; $("#calendar-agenda").innerHTML=""; $("#calendar-summary").innerHTML=""; $("#calendar-legend").innerHTML=""; return; }
  const dateStyle=viewSetting(preferences,'calendar','dateStyle');
  const showLunar=viewSetting(preferences,'calendar','showLunar');
  const cells=calendarCells(calendarMonthValue,weekStart);
  $("#calendar-grid").style.setProperty("--cal-weeks",String(cells.length/7));
  const adjacentDays=cells.filter(cell=>!cell.inMonth&&cell.day).map(cell=>cell.day);
  const report=calendarMonth(state,calendarMonthValue,undefined,{adjacentDays});
  const metricsByDay=dailyMetricsOf(state);
  const futureCount=report.logs.filter(row=>calendarDate(row.occurredAt)>report.today).length;
  const estimatedPayroll=report.logs.some(log=>log.tags?.includes('salary-estimate'));
  const visible=events=>events.filter(e=>calendarFilter==="all"||(calendarFilter==="records"?e.type!=="plan":e.type==="plan"));
  const lifeCount=[...report.days.values()].flat().filter(e=>e.type==="info"&&e.source!=="cardStatement").length;
  const {net,income,expense,refunded}=report.summary;
  const season=['winter','spring','summer','autumn'][Math.floor(Number(calendarMonthValue.slice(5))%12/3)];
  const tripDays=calendarTrips(state,cells.map(cell=>cell.day).filter(Boolean));
  const spentOn=day=>calendarDayLedger(state,(report.days.get(day)||[]).filter(e=>e.type==='record').map(e=>e.log)).summary.expense;
  const heat=calendarHeat(Object.fromEntries(cells.filter(cell=>cell.inMonth&&cell.day).map(cell=>[cell.day,spentOn(cell.day)])));
  const landscape=$(".calendar-landscape");
  landscape.dataset.season=season;
  if(!landscape.querySelector('.calendar-scene'))landscape.insertAdjacentHTML('afterbegin',calendarScene);
  $("#calendar-legend").innerHTML=`<span><i class="is-record"></i>流水 <b>${report.logs.length}</b></span>
    <span><i class="is-plan"></i>待办 <b>${report.plans.length}</b></span><span><i class="is-info"></i>生活档案 <b>${lifeCount}</b></span>
    <a class="link-button" href="${workspaceHash('logs',{month:calendarMonthValue})}">整月流水</a>`;
  $("#calendar-summary").innerHTML=`
    <div class="calendar-summary-money is-net"><span>月结余</span><strong title="${formatMoney(net)}">${formatCompact(net)}</strong></div>
    <div class="calendar-summary-money"><span>${uiIcon('incoming')}月收入</span><strong class="tone-green" title="${formatMoney(income)}">${formatCompact(income)}</strong></div>
    <div class="calendar-summary-money"><span>${uiIcon('outgoing')}月净支出</span><strong class="tone-red" title="${formatMoney(expense)}">${formatCompact(expense)}</strong></div>
    ${estimatedPayroll||futureCount||refunded?`<div class="calendar-summary-notes">
      ${estimatedPayroll?'<span title="工资包含测算补录，到账待核对">含工资测算</span>':''}
      ${futureCount?`<span>${futureCount} 笔未来日期流水</span>`:''}
      ${refunded?`<span>已扣退款 <strong>${formatCompact(refunded)}</strong></span>`:''}
    </div>`:''}`;
  $$("[data-calendar-filter]").forEach(b=>{b.classList.toggle("active",b.dataset.calendarFilter===calendarFilter);b.setAttribute("aria-pressed",String(b.dataset.calendarFilter===calendarFilter));});
  $("#calendar-grid").innerHTML=cells.map(({day,inMonth})=>{
    if(!day)return '<span class="calendar-day is-outside" aria-hidden="true"></span>';
    const dayEvents=report.days.get(day)||[];
    const events=visible(dayEvents),records=dayEvents.filter(e=>e.type==='record');
    const ledger=calendarDayLedger(state,records.map(e=>e.log));
    const amounts=calendarDayAmounts(ledger);
    const plans=events.filter(e=>e.type==='plan'),other=events.filter(e=>e.type==='info');
    const selected=day===calendarDay,today=day===report.today,trip=tripDays.get(day);
    const todayTag=today?'<small class="calendar-today-label" aria-hidden="true">今天</small>':'';
    const dateLabel=calendarDateLabel(day,dateStyle,showLunar);
    const holiday=showHolidays?chinaHoliday(day):null;
    const holidayLabel=holiday?`${holiday.name} · ${holiday.label}`:'';
    const dayMetric=visibleMetrics(metricsByDay[day]);
    const weatherHigh=formatTemperature(dayMetric?.tempHigh),weatherLow=formatTemperature(dayMetric?.tempLow);
    const weatherBadge=hasWeather(dayMetric)?(weatherHigh||weatherLow):'';
    const condition=weatherLabel(dayMetric?.weatherCode);
    const tempTitle=[condition,weatherHigh?`最高 ${weatherHigh}`:'',weatherLow?`最低 ${weatherLow}`:''].filter(Boolean).join(' · ');
    const cellVitals=calendarDayVitalsHTML(dayMetric);
    const label=[day+(today?' 今天':''),dateLabel.spoken,holidayLabel,tempTitle,`${records.length} 条已记账`,...amounts.map(item=>`${item.label} ${formatMoney(item.amount)}`),
      ledger.movements.length?`${ledger.movements.length} 笔资金往来或其他记录`:'',`${plans.length} 项待办与预计`,...vitalItems(dayMetric).map(item=>item.label),trip?`${trip.title}行程中`:'',...events.slice(0,3).map(event=>event.title)].filter(Boolean).join('，');
    const flows=amounts.map(item=>{
      const value=item.prefix+formatCompact(item.amount);
      // Currency is already shown in the heading. Keep the sign and precision
      // together on phones by dropping the repeated unit and grouping marks.
      const narrow=value.replace(/[¥, ]/g,'');
      const size=narrow.length>=9?' is-long':narrow.length>=7?' is-medium':'';
      return `<span class="calendar-flow ${item.tone}${size}" title="${formatMoney(item.amount)}"><span class="calendar-flow-wide">${value}</span><span class="calendar-flow-narrow">${narrow}</span></span>`;
    }).join('');
    const extra=Math.max(0,plans.length-2)+Math.max(0,other.length-1);
    const weekend=[0,6].includes(new Date(day+'T12:00:00Z').getUTCDay());
    return `<button class="calendar-day ${weekend?'is-weekend':''} ${!inMonth?'is-outside':''} ${selected?'is-selected':''} ${today?'is-today':''}" data-calendar-day="${day}" data-date-style="${dateStyle}" aria-label="${escapeHTML(label)}" aria-pressed="${selected}" ${today?'aria-current="date"':''} tabindex="${selected?0:-1}" style="--heat:${heat[day]||0}"><span class="calendar-day-head"><span class="calendar-day-number"><span class="calendar-date-digit">${escapeHTML(dateLabel.primary)}</span>${todayTag}${weatherBadge?`<span class="calendar-day-temp" title="${escapeHTML(tempTitle)}"><span>${escapeHTML(condition)}</span>${escapeHTML(weatherBadge)}</span>`:''}</span>${holiday?`<span class="calendar-holiday" data-kind="${holiday.kind}" title="${holidayLabel}"><span>${holiday.mark}</span><small>${holiday.name}</small></span>`:''}</span>${dateLabel.secondary?`<span class="cal-secondary-date">${escapeHTML(dateLabel.secondary)}</span>`:''}<span class="calendar-day-flows">${flows}${ledger.movements.length?`<span class="calendar-movement-count">${ledger.movements.length} 笔往来</span>`:''}</span>${cellVitals}<span class="calendar-day-plans">${plans.slice(0,2).map(e=>`<span class="calendar-plan-chip ${e.overdue?'is-overdue':''}" title="${escapeHTML(`${e.title} · ${e.label}`)}"><i>${escapeHTML(e.title)}</i><b data-short="${escapeHTML(planShortLabel(e.label))}">${escapeHTML(e.label)}</b></span>`).join('')}${other.slice(0,1).map(e=>`<span class="calendar-plan-chip is-info" title="${escapeHTML(`${e.title} · ${e.label}`)}"><i>${escapeHTML(e.title)}</i><b data-short="${escapeHTML(planShortLabel(e.label))}">${escapeHTML(e.label)}</b></span>`).join('')}${extra?`<small>另 ${extra} 项</small>`:''}</span>${trip?`<span class="calendar-trip ${trip.first?'is-first':''} ${trip.last?'is-last':''}" aria-hidden="true">${trip.first||new Date(day+'T12:00:00Z').getUTCDay()===weekStart||inMonth&&day.endsWith('-01')?`<span>${escapeHTML(trip.title)}</span>`:''}</span>`:''}<span class="calendar-day-dots" aria-hidden="true">${records.length?'<i class="is-record"></i>':''}${plans.length?'<i class="is-plan"></i>':''}${other.length?'<i class="is-info"></i>':''}</span></button>`;
  }).join("");
  const selectedHoliday=showHolidays?chinaHoliday(calendarDay):null;
  const dayEvents=report.days.get(calendarDay)||[];
  const events=visible(dayEvents);
  const planEvents=events.filter(e=>e.type==='plan'),infos=events.filter(e=>e.type==='info');
  const dayLedger=calendarDayLedger(state,dayEvents.filter(e=>e.type==='record').map(e=>e.log));
  const monthReminders=workspaceHash('notifications',{period:'month',day:calendarDay});
  const agenda=$("#calendar-agenda");
  const dayChanged=agenda.dataset.day!==calendarDay || agenda.dataset.filter!==calendarFilter;
  const leaving=agenda.dataset.day&&agenda.dataset.day!==calendarDay?agenda.querySelector('.calendar-agenda-heading'):null,forward=calendarDay>(agenda.dataset.day||'');
  agenda.dataset.filter=calendarFilter;
  agenda.dataset.day=calendarDay;
  agenda.innerHTML=`<button type="button" class="calendar-return link-button" data-calendar-return>${uiIcon('calendar')} 返回月历</button><article class="card calendar-day-detail">${calendarDayHeading(calendarDay,report.today)}${selectedHoliday?`<div class="calendar-holiday-agenda" data-kind="${selectedHoliday.kind}"><span>${selectedHoliday.mark}</span><strong>${selectedHoliday.name} · ${selectedHoliday.label}</strong><a class="link-button" href="${selectedHoliday.source}" target="_blank" rel="noopener noreferrer">放假通知</a></div>`:''}${calendarDaySummary(dayLedger)}${calendarVitalsAgendaHTML(visibleMetrics(metricsByDay[calendarDay]))}<div class="calendar-day-actions"><button class="primary-button" data-calendar-add="expense">${uiIcon('outgoing')}记支出</button><button class="secondary-button" data-calendar-add="income">${uiIcon('incoming')}记收入</button></div>${!state.accounts.length?'<p class="calendar-empty-hint">先添加账户，再开始记录每天的收支。</p><button class="link-button" data-create-record="account" data-primary-inline>添加第一个账户</button>':''}
    ${dayLedger.records.length?`<a class="ledger-day-link" href="${workspaceHash('logs',{from:calendarDay,to:calendarDay})}">${uiIcon('file')}查看当天流水<span>${dayLedger.records.length} 笔 ${uiIcon('chevron')}</span></a>`:''}
    ${calendarSelectedPlans(planEvents)}
    ${calendarFilter==='plans'?'':calendarLedgerHTML(dayLedger,report.today)}
    ${infos.length?`<section class="calendar-agenda-section"><h3>档案与行程</h3>${infos.map(e=>`<button class="calendar-event" data-calendar-target="${e.target}" data-trip-day="${e.target==='travel'?escapeHTML(e.day||''):''}" data-calendar-record="${escapeHTML(e.sourceID||'')}" data-calendar-open-month="${escapeHTML(e.month||'')}"><span class="calendar-event-icon">${uiIcon(e.source==='movie'?'film':e.source==='book'?'book':e.source==='healthVisit'?'health':e.source==='petBirthday'?'heart':e.source==='gameFinish'?'game':e.source==='donation'?'incoming':e.target==='travel'?'travel':e.source==='cardStatement'?'card':'shield')}</span><span class="calendar-event-copy"><strong>${escapeHTML(e.title)}</strong><small>${e.label}</small><em>${escapeHTML(e.note)}</em></span><span>›</span></button>`).join('')}</section>`:''}
    ${!events.length?`<div class="calendar-day-empty">${uiIcon('calendar')}<span>${calendarFilter==='all'?'当天暂无记录':'当前筛选下无记录'}</span></div>`:''}

    </article>${calendarOtherPlans(report,monthReminders)}`;
  if(dayChanged)agenda.scrollTop=0;
  if(leaving)turnLeaf(leaving,agenda.querySelector('.calendar-agenda-heading'),forward);
  glideTo($('#calendar-pick'),$('#calendar-grid [aria-pressed=true]'));
  scheduleCalendarWeather();
  renderTerrain({weekStart,showHolidays,showLunar,today:report.today});
}

// ── 时间地形：和下面的日期格用同一份数据，只读不改账 ──
const SHAPE_KEY='personal-erp.calendar-shape';
let calendarShape='month',terrain=null,terrainFailed=false,terrainYear={};
try{const saved=localStorage.getItem(SHAPE_KEY);if(['year','month','flat'].includes(saved))calendarShape=saved;}catch{/* 存不了就用默认 */}
function terrainData({weekStart,showHolidays,showLunar,today}){
  const year=calendarMonthValue.slice(0,4),key=JSON.stringify([year,calendarFilter,showHolidays,showLunar,weekStart,today,state.logs.length]);
  if(terrainYear.key===key&&terrainYear.state===state&&terrainYear.stamp===terrainStamp())return terrainYear.value;
  const days={},months={},whole={income:0,expense:0,net:0},list=yearDays(year),trips=calendarTrips(state,list);
  for(let m=1;m<=12;m++){
    const month=`${year}-${String(m).padStart(2,'0')}`,report=calendarMonth(state,month);
    for(const name of Object.keys(whole))whole[name]=roundMoney(whole[name]+report.summary[name]);
    for(const [day,events] of report.days){
      if(!day.startsWith(month))continue;
      const {income,expense}=calendarFilter==='plans'?{income:0,expense:0}:calendarDayLedger(state,events.filter(e=>e.type==='record').map(e=>e.log)).summary;
      const brief=(event,late)=>({title:event.title,short:planShortLabel(event.label),late});
      days[day]={income,expense,plans:calendarFilter==='records'?[]:events.filter(e=>e.type==='plan').map(e=>brief(e,!!e.overdue)),infos:calendarFilter==='all'?events.filter(e=>e.type==='info').map(e=>brief(e)):[]};
      months[month]=roundMoney((months[month]||0)+expense);
    }
  }
  for(const day of list){
    const trip=trips.get(day),holiday=showHolidays?chinaHoliday(day):null,lunar=showLunar?calendarDateLabel(day,'digits',true).secondary:'';
    if(!trip&&!holiday&&!lunar)continue;
    const row=days[day]||={income:0,expense:0,plans:[],infos:[]};
    if(trip)row.trip={name:trip.first||day.endsWith('-01')||new Date(day+'T12:00:00Z').getUTCDay()===weekStart?trip.title:''};
    if(holiday)row.holiday=`${holiday.mark} ${holiday.name}`;if(lunar)row.lunar=lunar;
  }
  const value={year:Number(year),days,months,whole,top:Math.max(0,...Object.values(days).map(row=>row.expense)),weekStart,today};
  terrainYear={key,state,stamp:terrainStamp(),value};return value;
}
// 流水、旅行、待办任何一项改过都要重算。
const terrainStamp=()=>[state.updatedAt,state.logs.at(0)?.id,state.logs.at(-1)?.id,state.trips?.length,state.commitments?.length,state.memberships?.length,Math.round(state.logs.reduce((sum,row)=>sum+(Number(row.amount)||0)+(Date.parse(row.occurredAt)||0)%1e7,0))].join('|');
function renderTerrain(options=null){
  const host=$('#calendar-terrain'),sheet=$('.calendar-sheet');
  if(options)renderTerrain.options=options;
  if(!appReady||!renderTerrain.options)return;
  const wide=sheet.clientWidth>0,use=calendarShape!=='flat'&&!terrainFailed&&wide;
  for(const button of $$('[data-calendar-shape]')){button.setAttribute('aria-pressed',String(button.dataset.calendarShape===(terrainFailed?'flat':calendarShape)));if(terrainFailed)button.disabled=button.dataset.calendarShape!=='flat';}
  if(!wide)return;
  host.hidden=!use;sheet.classList.toggle('has-terrain',use);$('.calendar-board').dataset.shape=use?calendarShape:'flat';
  if(!use){glideTo($('#calendar-pick'),$('#calendar-grid [aria-pressed=true]'),true);return;}
  $('#calendar-month-title').textContent=calendarShape==='year'?`${calendarMonthValue.slice(0,4)}年`:$('#calendar-month-title').textContent;
  if(!terrain){
    terrain=mountTerrain(host,{format:formatCompact,onDay:openCalendarDay,
      onMonth:(month,view,day)=>{setCalendarShape(view,false);selectCalendarDate(day||(calendarDay.startsWith(month)?calendarDay:`${month}-01`));},
      onLost:()=>{terrainFailed=true;terrain=null;host.textContent='';renderCalendar();}});
    if(!terrain){terrainFailed=true;return renderTerrain();}
    new ResizeObserver(()=>{if(activeView==='calendar'&&terrain?.data)renderTerrain();}).observe(host);
  }
  const data=terrainData(renderTerrain.options);
  if(calendarShape==='year')$('#calendar-summary').innerHTML=[['全年结余',data.whole.net,'is-net',''],['全年收入',data.whole.income,'','tone-green'],['全年净支出',data.whole.expense,'','tone-red']].map(([label,value,kind,tone])=>`<div class="calendar-summary-money ${kind}"><span>${label}</span><strong class="${tone}" title="${formatMoney(value)}">${formatCompact(value)}</strong></div>`).join('');
  terrain.show({...data,view:calendarShape,month:calendarMonthValue,selected:calendarDay});
}
function setCalendarShape(shape,render=true){
  if(shape==='flat'&&terrain?.data&&calendarShape!=='flat'){terrain.flatten().then(()=>{if(calendarShape==='flat')renderCalendar();});render=false;}
  calendarShape=shape;try{localStorage.setItem(SHAPE_KEY,shape);}catch{/* 只影响下次打开 */}
  if(render)renderCalendar();
}

// ── 日历叠加层：天气与健康（数据在 state.dailyMetrics） ──────────────
function calendarDayVitalsHTML(metric){
  const items=vitalItems(metric);
  if(!items.length) return '';
  return `<span class="calendar-day-vitals">${items.map(item=>`<span class="vital" title="${escapeHTML(item.label)}">${uiIcon(item.icon)}<span>${escapeHTML(item.short)}</span></span>`).join('')}</span>`;
}

function calendarVitalsAgendaHTML(metric){
  const rows=vitalDetails(metric);
  const weather=hasWeather(metric);
  const city=state.weatherSource?.months?.[calendarDay.slice(0,7)]?.place||'';
  if(!rows.length&&!weather)return '';
  const high=formatTemperature(metric.tempHigh),low=formatTemperature(metric.tempLow);
  const weatherLine=weather?`<div class="calendar-vital-weather">${uiIcon('temp')}<strong>${escapeHTML([city,weatherLabel(metric.weatherCode),high?`最高 ${high}`:'',low?`最低 ${low}`:''].filter(Boolean).join(' · '))}</strong></div>`:'';
  const list=rows.length?`<dl class="calendar-vital-list">${rows.map(row=>`<div><dt>${uiIcon(({steps:'steps',exerciseMinutes:'bike',sleepMinutes:'moon',energy:'energy'})[row.key])}${escapeHTML(row.label)}</dt><dd>${escapeHTML(row.value)}</dd></div>`).join('')}</dl>`:'';
  const label=weather&&rows.length?'天气与健康':weather?'天气':'健康';
  return `<section class="calendar-agenda-section calendar-vitals"><h3>${label}</h3>${weatherLine}${list}</section>`;
}

function visibleMetrics(metric){
  if(!metric)return null;
  const {tempHigh,tempLow,weatherCode,...health}=metric;
  return {...(viewSetting(preferences,'calendar','showWeather')?{tempHigh,tempLow,weatherCode}:{}),...(viewSetting(preferences,'calendar','showVitals')?health:{})};
}
function calendarSourceSummary(){
  const sync=state.healthSync;
  const latest=sync?.day||Object.entries(dailyMetricsOf(state)).filter(([,m])=>hasHealthMetrics(m)).map(([day])=>day).sort().at(-1);
  const place=state.weatherSource?.place||preferences.weather?.place;
  return [place||'天气城市待设置',latest?(sync?.source==='shortcut'?'快捷指令':'健康导入')+' · '+latest:'尚未收到健康数据',
    sync?.at?'上次同步 '+new Date(sync.at).toLocaleString('zh-CN',{hour12:false}):''].filter(Boolean).join('　');
}
function applyMetricResponse(data){
  state={...state,dailyMetrics:data.dailyMetrics||{},weatherSource:data.weatherSource,healthSync:data.healthSync};
  persistLocal({flash:false});
  if(activeView==='calendar')renderCalendar();
  if(activeView==='settings')refreshCalendarSource();
}
function refreshCalendarSource(){
  for(const el of $$('[data-health-summary],[data-calendar-source]'))el.textContent=calendarSourceSummary();
}
let weatherRequest=0,weatherBusy=false,weatherFailure='';
const weatherAttempts=new Map();
function scheduleCalendarWeather(){
  const place=state.weatherSource?.place||preferences.weather?.place;
  if(activeView!=='calendar'||!appReady||!viewSetting(preferences,'calendar','showWeather')||!place||!apiAvailable||
     authUser?.sharedRole==='read'||weatherBusy)return;
  const month=calendarMonthValue,previous=state.weatherSource?.months?.[month];
  const key=JSON.stringify([bootGeneration,month,place]);
  if(previous?.place===place&&(month<financeDay().slice(0,7)||Date.now()-Date.parse(previous.at)<3*3600_000))return;
  if(Date.now()-(weatherAttempts.get(key)||0)<900000)return;
  weatherAttempts.set(key,Date.now());
  fetchWeatherForMonth(month,place).catch(error=>{
    weatherFailure=error.message;
  });
}
async function fetchWeatherForMonth(month,place){
  const ticket=++weatherRequest,gen=bootGeneration;
  weatherBusy=true;
  try{
    const response=await fetch('/api/weather?place='+encodeURIComponent(place)+'&month='+month,{cache:'no-store'});
    const payload=await response.json();
    if(!response.ok)throw Error(payload.error||'天气服务暂时不可用');
    if(ticket!==weatherRequest||gen!==bootGeneration)return '';
    if(!Object.keys(payload.days||{}).length)throw Error('该月暂无可用天气，请切换到本月再试');
    await saveDailyMetrics(payload.days,{place:payload.place||place});
    if(gen!==bootGeneration||ticket!==weatherRequest)return '';
    preferences.weather=null;
    savePreferences();
    weatherFailure='';
    return (payload.place||place)+' · '+month+' · 已更新 '+Object.keys(payload.days).length+' 天';
  }finally{
    if(ticket===weatherRequest){weatherBusy=false;if(calendarMonthValue!==month||gen!==bootGeneration)scheduleCalendarWeather();}
  }
}
async function saveDailyMetrics(metrics,metadata={}){
  if(authUser?.sharedRole==='read')throw Error('当前账本只读');
  const generation=bootGeneration;
  if(!apiAvailable){
    if(authUser)throw Error('连接恢复后请重新导入，尚未写入 NAS');
    applyMetricResponse({...state,dailyMetrics:mergeDailyMetrics(state.dailyMetrics,metrics)});
    return;
  }
  const response=await fetch('/api/daily-metrics',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({metrics,...metadata})});
  if(response.status===401){handleAuthExpired();throw Error('请重新登录');}
  const data=await response.json();
  if(!response.ok)throw Error(data.error||'保存失败');
  if(generation!==bootGeneration)throw Error('当前账户已切换');
  applyMetricResponse(data);
}

function setVitalsStatus(id,text,tone=''){
  const node=$(id); if(!node) return;
  node.textContent=text||''; node.dataset.tone=tone;
}

function openVitalsDialog(){
  const dialog=$("#vitals-dialog"); if(!dialog) return;
  const city=state.weatherSource?.place||preferences.weather?.place||'';
  const info=state.weatherSource?.months?.[financeDay().slice(0,7)];
  $("#vitals-city").value=city;
  $("#vitals-health-current").textContent=calendarSourceSummary();
  for(const id of ["#vitals-save-city","#vitals-import-health"])$(id).disabled=authUser?.sharedRole==='read';
  if(weatherFailure)setVitalsStatus('#vitals-city-status',weatherFailure,'error');
  else setVitalsStatus("#vitals-city-status",info?.at?'最近更新 '+new Date(info.at).toLocaleString('zh-CN'):'');
  setVitalsStatus("#vitals-health-status",'');
  if(!dialog.open) dialog.showModal();
}
if($("#vitals-dialog")){
  $("#vitals-connect").onclick=()=>$("#vitals-dialog").close();
  $("[data-close-vitals]").onclick=()=>$("#vitals-dialog").close();
  $("#vitals-dialog").addEventListener("click",event=>{ if(event.target===$("#vitals-dialog")) $("#vitals-dialog").close(); });
  $("#vitals-save-city").addEventListener("click",async event=>{
    const name=$("#vitals-city").value.trim();
    if(!name||!apiAvailable)return setVitalsStatus("#vitals-city-status",name?'请先连接服务器':'请输入城市名','error');
    const button=event.currentTarget;
    button.disabled=true;
    setVitalsStatus("#vitals-city-status","正在获取天气…");
    try{
      const status=await fetchWeatherForMonth(financeDay().slice(0,7),name);
      setVitalsStatus("#vitals-city-status",status,'ok');
      $("#vitals-health-current").textContent=calendarSourceSummary();
    }catch(error){setVitalsStatus("#vitals-city-status",error.message,'error');}
    finally{button.disabled=false;}
  });
  $("#vitals-import-health").addEventListener("click",()=>$("#vitals-health-file")?.click());
  $("#vitals-health-file").addEventListener("change",async event=>{
    const file=event.target.files?.[0]; if(!file) return;
    const started=bootGeneration;
    $('#vitals-import-health').disabled=true;
    setVitalsStatus("#vitals-health-status","正在解析 export.xml…");
    try{
      const parser=new HealthExportParser();
      const reader=(await healthExportStream(file)).getReader();
      const decoder=new TextDecoder("utf-8");
      let received=0;
      while(true){
        const {value,done}=await reader.read();
        if(done)break;
        parser.push(decoder.decode(value,{stream:true}));
        received+=value.byteLength;
        if(received>30_000_000) setVitalsStatus("#vitals-health-status",`已读 ${(received/1_000_000).toFixed(0)} MB…`);
      }
      parser.push(decoder.decode());
      const {days,records}=parser.finish();
      const dates=Object.keys(days).sort();
      if(!dates.length){ setVitalsStatus("#vitals-health-status","文件里没有找到步数、睡眠、锻炼或活动能量记录","error"); event.target.value=''; return; }
      setVitalsStatus("#vitals-health-status",`解析到 ${dates.length} 天，正在保存…`);
      if(started!==bootGeneration)return;
      if(dates.length>4000)throw Error('数据超过 4000 天，请分段导入');
      await saveDailyMetrics(days,{source:'xml'});
      $("#vitals-health-current").textContent=calendarSourceSummary();
      setVitalsStatus("#vitals-health-status",`已导入 ${dates.length} 天（${dates[0]} ~ ${dates[dates.length-1]}，${records} 条记录）`,"ok");
      toast(`已导入 ${dates.length} 天健康数据`);
    }catch(error){ setVitalsStatus("#vitals-health-status",`导入失败：${error.message||error}`,"error"); }
    finally{$('#vitals-import-health').disabled=false;}
    event.target.value='';
  });
}

function setFundsExpanded(open){
  $('#funds-detail').hidden=!open;
  $('[data-funds-toggle]').setAttribute('aria-expanded',String(open));
}
$('#funds-panel').addEventListener('click',event=>{
  if(event.target.closest('[data-funds-toggle]'))setFundsExpanded($('#funds-detail').hidden);
});
// ── 流水、账户、预算的立体场景：都只读现成的数据；显卡不可用时整块收起，页面其余部分照旧 ──
const sceneOptions={logs:['logs','showScene'],budget:['budget','showScene'],assets:['assets','showAccountScene'],possessions:['assets','showInventoryScene']};
const scenes={logs:{host:'#ledger-scene',mount:mountCargoRiver},assets:{host:'#accounts-scene',mount:mountDrawers},budget:{host:'#budget-scene',mount:mountTanks},possessions:{host:'#possessions-scene',mount:mountShowroom}};
function renderScene(name,data,handlers){
  const entry=scenes[name],host=$(entry.host);entry.data=data;entry.handlers=handlers;
  if(!data||entry.failed||!viewSetting(preferences,...sceneOptions[name])){host.hidden=true;entry.data=null;return;}
  // 所在页面还没显示时量不到尺寸，等入场时再画。
  if(!host.parentElement.clientWidth)return;
  host.hidden=false;
  if(!entry.scene){
    const lost=()=>{entry.failed=true;entry.scene=null;host.textContent='';host.hidden=true;};
    entry.scene=entry.mount(host,{...Object.fromEntries(Object.keys(handlers).map(key=>[key,(...args)=>entry.handlers[key](...args)])),onLost:lost});
    if(!entry.scene)return lost();
    let width=host.clientWidth;new ResizeObserver(()=>{if(host.clientWidth&&host.clientWidth!==width){width=host.clientWidth;if(entry.data)entry.scene?.show(entry.data);}}).observe(host);
  }
  entry.scene.show(data);
}
function arriveScene(name){
  if(name==='assets')arriveScene('possessions');
  const entry=scenes[name];if(!entry?.data)return;if(entry.scene&&!$(entry.host).hidden)entry.scene.replay();else renderScene(name,entry.data,entry.handlers);}

// ── 双环：和净资产同一套余额；拖动下面的时间线，两个环回到那一天 ──
let worth=null,worthDay='';
function renderWorth(day=''){
  if(!appReady)return;
  const now=new Date(),date=day&&day!==financeDay(now)?new Date(day+'T23:59:59.999+08:00'):now,summary=assetCenterSnapshot(state,date),rows=sectionRows(summary),cash=waterMetric==='cash';
  if(cash){rows.above=rows.above.filter(row=>row.group==='cash');rows.below=rows.below.filter(row=>row.group==='overdrawn');}
  worth||=mountRings({dial:$('#worth-dial'),have:$('#worth-have'),owe:$('#worth-owe')},{format:formatCompact,exact:formatMoney,onOpen:row=>{
    if(row.id.startsWith('a:'))openAccountLedger(row.ref);
    else if(row.id.startsWith('p:'))openInventoryDetail(row.ref);
    else {worthExpanded=true;renderWorth(worthDay);}
  }});
  const sum=list=>roundMoney(list.reduce((all,row)=>all+row.value,0));
  // 看现金或回到过去时，两栏合计跟着当前这组走；平时用账本口径的总数。
  $('#total-assets').textContent=formatMoney(cash?sum(rows.above):summary.grossAssets);$('#total-debt-inline').textContent=formatMoney(cash?sum(rows.below):summary.totalLiabilities);
  $('.worth-group.is-owe').hidden=!rows.below.length;$('.worth-group.is-have').hidden=!rows.above.length;
  $('.worth-group.is-have h3 span').textContent=cash?'可用余额':'资产';
  $('.worth-group.is-owe h3 span').textContent=cash?'负余额':'负债';
  $('#worth-list-label').textContent=(day?day.slice(5).replace('-',' / ')+' ':'当前')+(cash?'现金构成':'资产与负债');
  const count=rows.above.length+rows.below.length;
  const toggle=$('#worth-expand');
  toggle.hidden=rows.above.length<=3&&rows.below.length<=2;
  toggle.textContent=worthExpanded?'收起明细':`展开全部 ${count} 项`;
  toggle.setAttribute('aria-expanded',String(worthExpanded));
  $('#worth-empty').hidden=Boolean(count);
  $('.worth-foot > span').hidden=cash;
  const up=sum(rows.above),down=sum(rows.below);
  const rate=up?Math.round(down/up*100):null;
  $('.ring-ratio').innerHTML=cash?`<b>${count}</b><small>有余额账户</small>`:`<b>${rate==null?'—':rate>999?'999%+':rate+'%'}</b><small>负债率</small>`;
  worthDay=day;worth.show(rows,worthExpanded);
}
let waterMetric=viewSetting(preferences,'dashboard','metric'),waterDays=Number(viewSetting(preferences,'dashboard','days'))||30,waterDrawn='';
let worthExpanded=false,showFlow=viewSetting(preferences,'dashboard','showFlow');
// 逐日重建余额：与「净资产趋势」同一个 totals()，只是取点更密。
function waterSeries(now) {
  const field=waterMetric==='cash'?'liquidAssets':'trueNetWorth';
  const today=financeDay(now);
  return Array.from({length:waterDays},(_,index)=>{
    const day=addFinanceDays(today,index-waterDays+1);
    const end=new Date(day+'T23:59:59.999+08:00'),date=end>now?now:end;
    const [month,d]=day.slice(5).split('-').map(Number);
    return {day,label:day===today?'今天':`${month}月${d}日`,value:roundMoney(totals(state,date)[field]),mark:d===1||new Date(day).getUTCDay()===1};
  });
}
function renderWater(now=new Date()) {
  const stage=$('#water-stage'),name=waterMetric==='cash'?'现金':'净资产',points=waterSeries(now);
  const drawn=JSON.stringify([document.documentElement.lang,waterMetric,waterDays,points.at(-1).day,points.map(point=>point.value)]);
  for(const button of $$('[data-water-metric]'))button.setAttribute('aria-pressed',String(button.dataset.waterMetric===waterMetric));
  for(const button of $$('[data-water-days]'))button.setAttribute('aria-pressed',String(Number(button.dataset.waterDays)===waterDays));
  const first=points[0].value;
  // 手指拖动时数字紧跟手指，不做滚动；松手回到今天时再滚回去。
  const read=(point,atRest,index)=>{
    const value=$('#net-worth'),before=value.textContent;
    value.textContent=formatMoney(point.value);
    if(atRest&&stage.__water&&before!==value.textContent)rollText(value,before);
    $('#water-title').textContent=atRest?(waterMetric==='cash'?'现金余额':'账面净资产'):`${point.label}的${name}`;
    const change=roundMoney(point.value-first);
    $('#water-caption').textContent=`较 ${points[0].label} ${Math.abs(change)<.005?'持平':(change>0?'+':'−')+formatCompact(Math.abs(change))}`;
  };
  read(points.at(-1),true);
  if(drawn===waterDrawn&&stage.__water)return;
  waterDrawn=drawn;
  mountWater(stage,{points,format:formatCompact,describe:point=>`${point.label}，${name} ${formatMoney(point.value)}`,onPick:(point,index,atRest)=>{read(point,atRest);const day=atRest?'':point.day;if(day!==worthDay)renderWorth(day);}});
}
function renderRiver(month,report,previous,{host=$('#dashboard-river'),note=$('#river-note')}={}) {
  const incomes=new Map();
  for(const item of state.logs){
    const time=Date.parse(item.occurredAt);
    if(!(time>=report.startDate&&time<=report.endDate))continue;
    const value=summarizeLogs(state,[item]).income;
    if(value)incomes.set(item.category||kind(item.kind).title,(incomes.get(item.category||kind(item.kind).title)||0)+value);
  }
  const model=riverModel({income:[...incomes].map(([label,value])=>({label,value})),categories:report.categories});
  const before=previous&&new Map(previous.categories.map(row=>[row.label,row.value]));
  host.hidden=note.hidden=!model.total;
  if(!model.total)return;
  const rest=`收入 ${formatCompact(report.income)}，花掉 ${formatCompact(report.expense)}，${report.net>=0?'留下':'超出'} ${formatCompact(Math.abs(report.net))}。点一条支流看细节。`;
  note.textContent=rest;
  mountRiver(host,{model,format:formatCompact,
    explain:row=>{
      const share=value=>value<.01?'不到 1%':Math.round(value*100)+'%';
      if(row.kind==='keep')return `留下 ${formatMoney(row.value)}，占进来的 ${share(row.value/model.inflow)}。`;
      if(row.kind==='draw')return `花的比进来的多 ${formatMoney(row.value)}，这部分动用了存款或借款。`;
      if(row.kind==='refund')return `退款 ${formatMoney(row.value)}，已冲减对应支出。`;
      if(row.kind==='income')return `${row.label} ${formatMoney(row.value)}，占进来的 ${share(row.value/Math.max(1,model.inflow))}。`;
      if(row.kind==='rest')return `${row.names.join('、')}，合计 ${formatMoney(row.value)}。`;
      if(!before)return `${row.label} ${formatMoney(row.value)}，占支出 ${share(row.value/Math.max(1,model.outflow))}。`;
      const change=roundMoney(row.value-(before.get(row.label)||0));
      return `${row.label} ${formatMoney(row.value)}，占支出 ${share(row.value/Math.max(1,model.outflow))}，${before.has(row.label)?Math.abs(change)<.005?'与上月持平':`比上月${change>0?'多':'少'} ${formatCompact(Math.abs(change))}`:'上月没有这项'}。`;
    },
    onSelect:(row,text)=>{
      tick(6);note.textContent=text||rest;
      if(row&&!row.grouped&&['spend','income'].includes(row.kind)){
        const anchor=document.createElement('a');
        const scope=month?{month}:{from:financeDay(report.startDate),to:financeDay(report.endDate)};
        anchor.className='link-button';
        anchor.href=workspaceHash('logs',{...scope,flow:row.kind==='spend'?'expense':'income',category:row.label});
        anchor.textContent='看这些流水';note.append(' ',anchor);
      }
    }});
}
function renderDashboard() {
  const now = new Date();
  const summary = assetCenterSnapshot(state,now);
  const assets = summary.grossAssets;
  const health = financialHealth(state,summary);
  const ratio = Math.round(summary.totalDebtRatio * 100);
  const funds=$("#funds-panel");
  const expanded=funds.querySelector('[data-funds-toggle]')?.getAttribute('aria-expanded')==='true';
  funds.innerHTML=moneyViewHTML(state,summary);
  if(expanded)setFundsExpanded(true);
  const greeting = now.getHours() < 11 ? "早上好" : now.getHours() < 18 ? "下午好" : "晚上好";
  $("#welcome-title").textContent = `${greeting}${authUser?.displayName ? `，${authUser.displayName}` : ""}`;
  $("#today-label").textContent = new Intl.DateTimeFormat("zh-CN", { year: "numeric", month: "long", day: "numeric", weekday: "long" }).format(now);
  const futureLogs = state.logs.filter((item) => Date.parse(item.occurredAt) > now.getTime()).length;
  $(".net-worth-card .worth-foot > span").textContent = futureLogs ? `已排除 ${futureLogs} 条未来流水` : "实物按估值或购入原价计入";
  const positiveAssets = Math.max(0, summary.liquidAssets) + Math.max(0, summary.restrictedAssets) + Math.max(0, summary.fixedAssets);
  const totalForDonut = positiveAssets || 1;
  const donutP1 = Math.max(0, summary.liquidAssets) / totalForDonut * 100;
  const donutP2 = donutP1 + Math.max(0, summary.restrictedAssets) / totalForDonut * 100;
  $("#networth-donut").style.background = positiveAssets ? "" : "var(--surface-soft)";
  $("#networth-donut").style.setProperty("--p1", `${donutP1}%`);
  $("#networth-donut").style.setProperty("--p2", `${donutP2}%`);
  $("#donut-total").textContent = formatCompact(positiveAssets);
  const hasNegativeAssets = summary.liquidAssets < 0 || summary.restrictedAssets < 0 || summary.fixedAssets < 0;
  $("#donut-total-label").textContent = hasNegativeAssets ? "正余额合计" : "总资产";
  $("#asset-structure-note").textContent = hasNegativeAssets ? "按正余额绘图；负余额仍计入净资产。" : "现金、受限与实物资产占比";
  $("#networth-donut").nextElementSibling.title = "环图仅展示正资产；负现金余额仍计入账面净资产。实物按已填参考估值计入，未估值时按原值。";
  $("#networth-donut-legend").innerHTML = `<div class="legend-row"><i class="legend-dot"></i><span>现金</span><strong>${formatCompact(summary.liquidAssets)}</strong></div><div class="legend-row"><i class="legend-dot" style="background:var(--purple)"></i><span>受限</span><strong>${formatCompact(summary.restrictedAssets)}</strong></div><div class="legend-row"><i class="legend-dot" style="background:var(--amber)"></i><span>实物</span><strong>${formatCompact(summary.fixedAssets)}</strong></div>`;
  // 净资产卡三行同屏：净资产精确到分，总资产/总负债若用「万」取整，
  // 就会出现 -¥666,539.00 对不上 ¥19.4 万 − ¥86 万 的观感（差 539 元）。
  // 财务页面里这种"算不平"比数字长更难受，所以这里统一用精确金额。
  $("#total-assets").textContent = formatMoney(assets);
  $("#total-debt-inline").textContent = formatMoney(summary.totalLiabilities);
  renderWater(now);
  renderWorth();
  renderNetWorthGoal(summary.trueNetWorth);
  $("#debt-ratio-ring").textContent = assets > 0 ? `${ratio}%` : "—";
  $("#debt-ring").style.setProperty("--ratio", `${Math.min(100, ratio)}%`);
  $("#debt-ring").style.setProperty("--ring-color", health.level === "healthy" ? "var(--green)" : health.level === "watch" ? "var(--amber)" : "var(--red)");
  $("#health-label").textContent = health.label;
  $("#health-label").className = `health-label ${health.level === "watch" ? "warn" : health.level === "risk" ? "risk" : ""}`;
  const healthScale = document.querySelector(".health-scale");
  if (healthScale) { healthScale.dataset.level = health.level; healthScale.hidden = health.label === "待评估"; }
  $("#health-tip").textContent = health.tip;
  // 刻度游标：先按 level 落到对应分区（稳健 2–31% / 关注 36–64% / 承压 69–98%），
  // 再按负债率在分区内继续右移。分区映射保证「承压」的指针不会跑到「稳健」下面。
  const clamp01 = (value) => Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  const cursorZone = health.level === "healthy" ? [2, 31] : health.level === "watch" ? [36, 64] : [69, 98];
  const cursorOffset = health.level === "healthy"
    ? clamp01(summary.totalDebtRatio / 0.35)
    : health.level === "watch"
      ? clamp01((summary.totalDebtRatio - 0.35) / 0.35)
      : clamp01((summary.totalDebtRatio - 0.7) / 1.3);
  const cursorColor = health.level === "healthy" ? "var(--green)" : health.level === "watch" ? "var(--amber)" : "var(--red)";
  $("#health-cursor").style.setProperty("--cursor", `${(cursorZone[0] + cursorOffset * (cursorZone[1] - cursorZone[0])).toFixed(1)}%`);
  $("#health-cursor").style.setProperty("--cursor-color", cursorColor);
  $("#health-track").setAttribute("aria-label", `财务健康度：${health.label}`);
  // 优先用服务端每日快照；不足两点就退回近 6 个月的现金流推算。
  const snapshotPoints = netWorthSnapshots.slice(-30);
  const useSnapshots = snapshotPoints.length >= 2;
  const trendSeries = useSnapshots
    ? snapshotPoints.map((item) => ({ label: item.day.slice(5), net: item.netWorth }))
    : netWorthSeries(state, now, 6);
  // A-07: 无任何流水时不画无意义的空白折线，给空态引导。
  const hasAnyActivity = state.logs.length > 0 || useSnapshots;
  $("#networth-chart").innerHTML = hasAnyActivity
    ? netWorthTrendChart(trendSeries, summary, { absolute: true })
    : `<div class="chart-empty-onboarding"><span class="empty-mark"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 17l6-6 4 4 7-7"/><path d="M14 8h6v6"/></svg></span><strong>还没有趋势数据</strong><p>录入账户余额、写下第一笔流水后，这里会画出你的净资产走势。</p></div>`;
  $("#trend-caption").textContent = useSnapshots
    ? (snapshotPoints.length >= 2 && snapshotPoints[0].day.slice(0, 7) !== snapshotPoints[snapshotPoints.length - 1].day.slice(0, 7)
      ? `${snapshotPoints[0].day.slice(5)} 起 ${snapshotPoints.length} 个快照点`
      : `${snapshotPoints[0].day.slice(5)} 至 ${snapshotPoints.at(-1).day.slice(5)} · ${snapshotPoints.length} 个快照`)
    : "月末账本重建 · 本月截至今日 · 当前汇率与实物参考估值";
  const setup = setupProgress(state);
  const setupKey = `${scopedKeys().state}:setup-dismissed`;
  const setupStartedKey = `${scopedKeys().state}:setup-started`;
  if (state.logs.length < 3 && setup.completed < 3 && localStorage.getItem(setupKey) !== "true") localStorage.setItem(setupStartedKey, "true");
  const showOnboarding = (state.logs.length < 3 || localStorage.getItem(setupStartedKey) === "true") && setup.completed < 3 && localStorage.getItem(setupKey) !== "true";
  $("#onboarding-slot").innerHTML = showOnboarding ? `<article class="card setup-card"><div class="setup-heading"><div><p class="eyebrow">开始使用</p><h2>三步建立你的家庭账本</h2><p>先整理账户，再记录收支；有旧账单也可以直接导入。</p></div><button class="text-button" data-dismiss-setup>稍后设置</button></div><div class="setup-progress" aria-label="已完成 ${setup.completed} 项，共 3 项"><i style="width:${setup.completed / 3 * 100}%"></i></div><div class="setup-steps"><button class="setup-step ${setup.balances ? "is-done" : ""}" data-open-calibrate><span>${setup.balances ? "✓" : "1"}</span><div><strong>设置账户余额</strong><small>录入各账户当前余额</small></div><b></b></button><button class="setup-step ${setup.records ? "is-done" : ""}" data-quick-kind="expense"><span>${setup.records ? "✓" : "2"}</span><div><strong>记录第一笔收支</strong><small>选择账户和分类</small></div><b></b></button><button class="setup-step ${setup.budget ? "is-done" : ""}" data-view="budget"><span>${setup.budget ? "✓" : "3"}</span><div><strong>制定月度预算</strong><small>安排储蓄和日常支出</small></div><b></b></button></div><div class="setup-foot"><span>${setup.completed} / 3 项已完成</span><button class="link-button" data-import-statement>导入已有账单</button></div></article>` : "";
  // 四张指标卡的右上角原来混杂着「账户数 / 业务分类 / 件数 / 负债率」四种语义，
  // 横排扫视时无法相互比较。这里统一为「较上月末的变动率」：同一个量纲、
  // 同一个方向含义（资产涨为绿、负债涨为红），副信息退到 title 里。
  // 基准日取上月末，直接调 totals(state, asOf) 投影，不在视图层重算领域逻辑。
  const previousMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
  const previousTotals = totals(state, previousMonthEnd);
  const changeNote = (current, before, invert) => {
    const base = Number(before);
    if (!Number.isFinite(base) || Math.abs(base) <= 0.005) return { text: "—", tone: "", title: "上月没有可比数据" };
    const change = (current - base) / Math.abs(base);
    const magnitude = Math.abs(change) * 100;
    if (magnitude < 0.05) return { text: "持平", tone: "", title: "较上月末基本持平" };
    const text = `${change > 0 ? "↑" : "↓"}${magnitude >= 100 ? Math.round(magnitude) : magnitude.toFixed(1)}%`;
    // 负债增加不是好消息，方向色要反过来。
    const good = invert ? change < 0 : change > 0;
    return { text, tone: good ? "tone-green" : "tone-red", title: `较上月末 ${text}` };
  };
  const metricDefs = [
    { kind:"cash", label: "现金账户", value: summary.liquidAssets, icon: "wallet", tone: "", before: previousTotals.liquidAssets, invert: false, note: `${state.accounts.filter((item) => item.kind === "cash").length} 个账户` },
    { kind:"restrictedAsset", label: "受限资产", value: summary.restrictedAssets, icon: "shield", tone: "green", before: previousTotals.restrictedAssets, invert: false, note: summary.prepaidAssets?"含账户溢缴款":"公积金与医保" },
    { kind:"owned", label: "实物资产", value: summary.fixedAssets, icon: "box", tone: "amber", before: previousTotals.fixedAssets, invert: false, note: `${state.possessions.filter(item => possessionValuation(item).owned).length} 项已持有` },
    { kind:"debt", label: "总负债", value: summary.totalLiabilities, icon: "card", tone: "red", before: previousTotals.totalLiabilities, invert: true, note: assets>0?`负债率 ${ratio}%`:"暂无可比资产" },
  ];
  $("#asset-metrics").innerHTML = metricDefs.map((item) => {
    const change = changeNote(item.value, item.before, item.invert);
    return `<button class="card metric metric-card" data-asset-jump="${item.kind==="owned"?"possessions":"accounts"}" data-asset-kind="${item.kind}" title="${formatMoney(item.value)}"><div class="metric-top"><span class="metric-icon ${item.tone}">${uiIcon(item.icon)}</span><span class="metric-change ${change.tone}" title="${change.title} · ${escapeHTML(item.note)}">${change.text}</span></div><div class="metric-label">${item.label}</div><div class="metric-value ${item.tone === "red" ? "tone-red" : ""}">${formatCompact(item.value)}</div><p class="metric-note">${escapeHTML(item.note)}<span class="${change.tone}">${change.text} · 较上月末</span></p></button>`;
  }).join("");
  const quick = ["expense", "income", "transfer", "creditRepayment", "balanceAdjustment", "fixedAssetPurchase"].map((id) => kind(id));
  $("#quick-actions").innerHTML = quick.map((item) => `<button class="quick-action" data-quick-kind="${item.id}"><span>${logIcon(item.id)}</span>${item.id === "fixedAssetPurchase" ? "实物购买" : item.title}</button>`).join("");
  const prompts = promptItems();
  const unread = unreadNotificationCount(prompts);
  const today = financeDay(now);
  const week = attentionSnapshot(state, 'week', today, now);
  const reminders = workspaceHash('notifications', { period: 'week', day: today });
  $("#prompt-card").innerHTML = `<div class="panel-heading"><div><h2>待办与提醒</h2><p>${week.count ? `本周关注 ${week.count} 项${week.overdue ? ` · ${week.overdue} 项待核对` : ''}` : '本周暂无待办'}${unread ? ` · ${unread} 条未读` : ''}</p></div><a class="link-button" href="${reminders}">查看清单</a></div>`;
  renderDashboardPeriod();
  renderLogList("#dashboard-logs", [...state.logs].sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt)).slice(0, 6));
  updateNotificationBadge(prompts);
}

function promptDestination(target) {
  if(target==='policyExpiry')return {view:'insurance'};
  if(target==='memberships')return {view:'digital',digitalTab:'subscriptions'};
  if(["cards-billing","cards-manage","payments","payment-debit","payment-virtual","payment-meal","logs","income","income-monthly","travel","documents","insurance"].includes(target))return {view:target};
  if (target === "hobbies") return { view: "hobbies" };
  if (target === "cards") return { view: "cards" };
  if (target === "cards-strategy") return { view: "cards-strategy" };
  if (target === "insights") return { view: "insights" };
  if (target === "budget") return { view: "budget" };
  // 资产分区的合法 tab
  if (["accounts", "benefits", "possessions", "commitments", "security"].includes(target)) {
    return { view: "assets", tab: target };
  }
  // 未知目标默认落到账户明细
  console.warn(`[promptDestination] 未知 target: ${target}，落到账户明细`);
  return { view: "assets", tab: "accounts" };
}

// Existing record IDs drive cross-view actions. A removed ID can never open a new-record form.
function openAttentionSource(item, { historical = false } = {}) {
  const key=scheduledBillID(item),bill=key&&billingSources(state).get(key);
  const duplicate=bill&&duplicateBill(state,bill,item.day);
  if(duplicate)return scheduleCheck.open(duplicate.plan.id,key);
  if(item.target==='policyExpiry')return policyCheck.open(item.sourceID,item.day);
  if(item.target==='insurance'&&item.day)return renewalCheck.open(policyKey(item.sourceID),item.day);
  if(item.target==='phones'&&item.day&&isPhoneBill(billingSources(state).get(item.sourceID)))
    return renewalCheck.open(item.sourceID,item.day);
  if(item.target==='memberships'&&item.day&&!item.termExpiry&&
     canTrackRenewal(state.memberships.find(row=>row.id===item.sourceID))){
    return renewalCheck.open(item.sourceID,item.day);
  }
  if(item.target==='commitments'&&item.day){
    const row=state.commitments.find(r=>r.id===item.sourceID);
    if(row&&(row.billingDelegate||duplicatePlan(state,row,item.day)))return scheduleCheck.open(row.id);
    if(row&&receiptReview(state,row,item.day))return receiptCheck.open(row.id,item.day);
  }
  if (item.target === 'commitments' && item.day && item.day <= financeDay() && !historical && authUser?.sharedRole !== 'read') {
    const commitment = state.commitments.find((row) => row.id === item.sourceID && row.isActive);
    if (commitment) {
      return openLogDialog('commitmentTrigger', { commitmentID: commitment.id, date: item.day });
    }
  }
  return openRelatedRecord(item.target, item.sourceID, { month: item.day?.slice(0, 7), day:item.day });
}

function openRelatedRecord(target,id,{month,day}={}) {
  if(target==='tasks'){location.hash=workspaceHash('notifications',{day});return;}
  const recordTargets = {
    commitments:['commitments','commitment'], memberships:['memberships','membership'],
    benefits:['benefits','benefit'], security:['socialSecurity','socialSecurity'],
  };
  const lifeTargets = {
    digital:['digitalAssets','digitalAsset'], vehicles:['vehicles','vehicle'], phones:['phones','phone'],
    insurance:['insurancePolicies','policy'],
    books:['books','book'], movies:['movies','movie'], health:['healthRecords','healthRecord'],
    medications:['medications','medication'], pets:['pets','pet'], donations:['donations','donation'], visions:['visions','vision'],
  };
  const exists = collection => Boolean(id && state[collection]?.some(row=>row.id===id));
  const open = (collection,show) => exists(collection) ? show() : toast('关联档案已移除或尚未载入','error');
  const link = (view,context) => {
    const hash = workspaceHash(view,context);
    if(location.hash===hash)restoreWorkspaceFromLocation();
    else location.hash=hash;
  };
  if(target==='documents'){
    if(!id)return link('documents',{});
    return open('documents',()=>{documentFiles.locate(id);link('documents',{});});
  }
  if(authUser?.sharedRole==='read') {
    if(target==='phonePlans')return link('phones',{tab:'plans'});
    if(['commitments','benefits','security'].includes(target))return link('assets',{tab:target,month});
    if(target==='memberships')return link('digital',{tab:'subscriptions'});
    if(Object.hasOwn(lifeTargets,target))return link(target,{});
  }
  if(target==='phonePlans')return openLifeDialog('phonePlan',id);
  if (Object.hasOwn(recordTargets,target) && (target!=='security' || id)) {
    const [collection,type]=recordTargets[target];
    return open(collection,()=>openRecordDialog(type,id));
  }
  if (Object.hasOwn(lifeTargets,target)) {
    const [collection,type]=lifeTargets[target];
    return open(collection,()=>openLifeDialog(type,id));
  }
  if(target==='possessions')return open('possessions',()=>openInventoryDetail(id));
  if(target==='hobbies')return open('hobbies',()=>openHobbyDetail(id,'cards'));
  if(target==='games')return open('games',()=>gamesUI.showDetail(id));
  if(target==='travel')return open('trips',()=>link('travel',{trip:id,day}));
  if(target==='loans')return open('loans',()=>link('loans',{loan:id}));
  if(target==='cards-billing')return open('accounts',()=>link('cards-billing',{card:id}));
  if(target==='cards-manage')return open('accounts',()=>openCardDialog(id));
  if(target==='security')return link('assets',{tab:'security',month});
  if(Object.hasOwn(WORKSPACE_VIEWS,target))return link(target,{month});
}

function relatedRecordButton(target,id,label,day,visit) {
  return `<button type="button" class="link-button" data-related-target="${escapeHTML(target)}" data-related-record="${escapeHTML(id)}"${day?` data-related-day="${escapeHTML(day)}"`:''}${visit?` data-related-visit="${escapeHTML(visit)}"`:''}>${escapeHTML(label)}</button>`;
}

function markNotificationsRead(ids = promptItems().map((item) => item.id)) {
  const read = readNotificationIDs();
  ids.forEach((id) => read.add(String(id)));
  writeNotificationIDs(read);
  if(authUser?.sharedRole!=='read')persistNotificationSettings({ lastReadAt: new Date().toISOString() });
  updateNotificationBadge();
}

// 消息中心只渲染消息本身。推送开关、Webhook 与提前天数已迁到「设置 · 提醒与通知」，
// 这里不再触碰那些控件——否则看消息的页面会顺手改写配置界面的状态。
function renderNotifications() {
  attentionUI.render();
  const all = promptItems();
  const today = financeDay();
  const yesterday = addFinanceDays(today, -1);
  const dayLabel = (item) => {
    const day = financeDay(item.at || new Date());
    if (day === today) return '今天';
    if (day === yesterday) return '昨天';
    return day ? day.slice(5, 7) + '月' + day.slice(8) + '日' : '日期待核对';
  };
  const read = readNotificationIDs();
  const unread = all.filter((item) => !read.has(String(item.id))).length;
  const critical = all.filter((item) => item.tone === 'red').length;
  const prompts = notificationFilter === 'unread' ? all.filter((item) => !read.has(String(item.id)))
    : notificationFilter === 'critical' ? all.filter((item) => item.tone === 'red') : all;
  const counts = { all: all.length, unread, critical };
  const labels = { all: '全部', unread: '未读', critical: '高优先级' };
  $$("[data-notification-filter]").forEach((chip) => {
    const id = chip.dataset.notificationFilter;
    chip.classList.toggle("active", id === notificationFilter);
    chip.setAttribute("aria-pressed", String(id === notificationFilter));
    chip.innerHTML = labels[id] + ` <span>${counts[id]}</span>`;
  });
  const badge = $("#attention-unread-count");
  badge.hidden = !unread;
  badge.textContent = unread > 99 ? '99+' : String(unread);
  $("#notification-summary").textContent = unread ? `${unread} 条未读 · 共 ${all.length} 条` : `共 ${all.length} 条消息`;
  $("[data-mark-notifications-read]").disabled = !unread;
  let lastDayLabel = "";
  $("#notification-list").innerHTML = prompts.length ? prompts.map((item) => {
    const heading = dayLabel(item) !== lastDayLabel ? (lastDayLabel = dayLabel(item), `<div class="log-day-divider"><span>${dayLabel(item)}</span></div>`) : "";
    const destination = promptDestination(item.target);
    const isRead = read.has(String(item.id));
    return `${heading}<button class="notification-row ${isRead ? "is-read" : ""}" data-notification-id="${escapeHTML(item.id)}" data-prompt-target="${escapeHTML(item.target)}"${['documents','commitments','memberships','phones','insurance','policyExpiry'].includes(item.target)&&item.sourceID?` data-prompt-source="${escapeHTML(item.sourceID)}" data-prompt-day="${escapeHTML(item.day||'')}"`:''}><i class="${item.tone}">${item.tone === "red" ? "!" : item.tone === "amber" ? "◷" : "i"}</i><span><strong>${escapeHTML(item.title)}</strong><small>${escapeHTML(item.note)}</small><em>${item.schedulePlanID?'核对重复安排':item.needsReceiptReview?'核对已有流水':item.target==='policyExpiry'?'续保安排':item.target==='insurance'?'核对保费':item.renewalDay?'核对扣费':destination.view === "assets" ? `打开${workspacePage("assets",destination).title}` : destination.view === "digital" ? "打开虚拟资产 · 订阅会员" : destination.view === "cards" ? "打开卡片总览" : destination.view === "cards-strategy" ? "打开用卡策略" : destination.view === "insights" ? "打开月度洞察" : destination.view === "budget" ? "打开月度预算" : destination.view === "hobbies" ? "打开兴趣项目" : "查看详情"}</em></span><b>${isRead ? "已读" : "未读"} ›</b></button>`;
  }).map((html) => html).join("") : `<div class="notification-empty"><span>✓</span><strong>${notificationFilter === "unread" ? "没有未读消息" : notificationFilter === "critical" ? "没有高优先级消息" : "暂无站内消息"}</strong><p>账本提示与资料提醒会显示在这里。</p></div>`;
  updateNotificationBadge(all);
}

function filteredLogs() {
  const filterPlan=logPlan&&state.commitments.find(p=>p.id===logPlan);
  const words = searchWords(logSearch);
  const searchIndex = words.length ? ledgerSearchRows(state) : null;
  const scopedDays=logDateScope?.days?new Set(logDateScope.days.split(',')):null;
  const rows=logTrip?tripPostings(state,logTrip,{...logDateScope,visitID:logVisit}):
    logMonth?monthWindow(state,logMonth):logDateScope?ledgerWindow(state,logDateScope.from,logDateScope.to):state.logs;
  const decorated = rows.filter((item) => {
    if (activeLogFilter !== "all" && item.kind !== activeLogFilter) return false;
    if (logTrip&&logMonth&&financeDay(item.occurredAt).slice(0,7)!==logMonth)return false;
    if (logBucket && budgetBucket(item)!==logBucket) return false;
    if (logFlow && !inCashFlow(state,item,logFlow)) return false;
    if (logCategory && (logFlow==='income'?item.category||kind(item.kind).title:spendingCategory(item))!==logCategory) return false;
    if (logSource && statementSource(item) !== logSource) return false;
    if (logAccount && !item.entries.some(line => line.accountID === logAccount)) return false;
    if (logPlan && item.commitmentID !== logPlan && !belongsToPlan(filterPlan,item)) return false;
    if (scopedDays && !scopedDays.has(financeDay(item.occurredAt))) return false;
    if (logTagFilter !== "all" && !(item.tags || []).includes(logTagFilter)) return false;
    if (searchIndex && !recordMatches(searchIndex.get(item.id),words)) return false;
    return true;
  }).map((item) => ({ item, time: Date.parse(item.occurredAt), amount: Math.abs(logDisplayAmount(state, item) ?? internalMovement(state,item)?.base ?? 0) }));
  return decorated.sort((a, b) => logSort === "oldest"
    ? a.time - b.time
    : logSort === "amount" ? b.amount - a.amount
      : b.time - a.time).map((row) => row.item);
}

function resetLogFilters(clearScope=true) {
  window.clearTimeout(logSearchTimer);
  logSearch = '';
  activeLogFilter = logTagFilter = 'all';
  logSort = viewSetting(preferences,'logs','sort') || 'newest';
  logRenderLimit = preferences.pageSize;
  if (clearScope) {
    logBucket = logCategory = logFlow = logTrip = logVisit = logPlan = logAccount = logSource = logMonth = '';
    logDateScope = null;
  }
}

function ledgerDay() {
  return logDateScope && logDateScope.from === logDateScope.to ? logDateScope.from : '';
}

function renderLogFilters() {
  const tags = [...new Set(state.logs.flatMap(row => row.tags || []))].filter(visibleTag);
  tags.sort((a,b) => visibleTag(a).localeCompare(visibleTag(b),'zh-CN'));
  if (!tags.includes(logTagFilter)) logTagFilter = 'all';
  const tagSelect = $('#log-tag-filter');
  tagSelect.innerHTML = '<option value="all">全部标签</option>' + tags.map(tag =>
    `<option value="${escapeHTML(tag)}">${escapeHTML(visibleTag(tag))}</option>`).join('');
  tagSelect.value = logTagFilter;
  const accountSelect = $('#log-account-filter');
  const selected = state.accounts.find(row => row.id === logAccount);
  accountSelect.innerHTML = '<option value="">全部账户</option>' + state.accounts.map(row =>
    `<option value="${escapeHTML(row.id)}">${escapeHTML(paymentAccountLabel(row))}</option>`).join('');
  if (logAccount && !selected) accountSelect.add(new window.Option('账户已移除',logAccount));
  accountSelect.value = logAccount;

  const kinds = [{id:'all',title:'全部类型'},...LOG_KINDS];
  $('#log-filters').innerHTML = kinds.map(row =>
    `<button type="button" class="filter ${activeLogFilter===row.id?'active':''}" aria-pressed="${activeLogFilter===row.id}" data-log-filter="${row.id}">${logIcon(row.id)}${row.id==='commitmentTrigger'?'周期入账':row.title}</button>`
  ).join('');
  const trip=logTrip&&state.trips?.find(t=>t.id===logTrip);
  const visit=logVisit&&trip?.routeStops?.find(v=>v.visitID===logVisit);
  const chips = [
    ['trip',logTrip && (trip?.title || localText('行程已移除','Trip removed'))],
    ['visit',logVisit && (visit?.name || localText('站点已移除','Stop removed'))],
    ['account',logAccount && (selected ? paymentAccountLabel(selected) : '账户已移除')],
    ['plan',logPlan && (state.commitments.find(row=>row.id===logPlan)?.name || '周期档案已移除')],
    ['tag',logTagFilter!=='all' && visibleTag(logTagFilter)],
    ['flow',logFlow&&cashFlowLabels[logFlow]],
    ['bucket',logBucket&&(logBucket==='essential'?'生活必需开销':'额外娱乐支出')],
    ['category',logCategory&&'分类 · '+logCategory],
    ['kind',activeLogFilter!=='all' && kind(activeLogFilter).title]
  ].filter(([,label]) => label);
  $('#log-filter-chips').innerHTML = chips.map(([field,label]) =>
    `<button type="button" data-remove-log-filter="${field}" aria-label="移除筛选 ${escapeHTML(label)}">${escapeHTML(label)} ×</button>`
  ).join('');
  $('#log-filter-count').hidden = !chips.length;
  $('#log-filter-count').textContent = String(chips.length);
  $('#clear-log-filters').hidden = !(chips.length || logMonth || logDateScope || logSource || logSearch);
  $('#log-search').value = logSearch;
  $('#log-month-filter').value = logMonth;
  $('#log-sort').value = logSort;
  $('#statement-log-scope').hidden = !logSource;
  $('#statement-log-source').textContent = logSource ? `账单来源 · ${STATEMENT_SOURCES[logSource]}` : '';
}

function renderLogs() {
  const back=$('#ledger-return'),origin=history.state?.ledgerSource;
  back.hidden=true;
  if(activeView==='logs'&&origin&&validLedgerOrigin(origin)){
    const source=workspaceRoute(origin);
    back.href=workspaceHash(source.view,source.context);
    back.querySelector('strong').textContent=workspacePage(source.view,source.context).title;
    back.hidden=false;
  }
  renderLogFilters();
  const logs = filteredLogs();
  const stats = summarizeLogs(state,logs);
  const day = ledgerDay();
  const scope = logDateScope?.days?.split(',').join('、') || day || (logDateScope ? `${logDateScope.from} 至 ${logDateScope.to}` : logMonth || '全部日期');
  $('#log-summary-scope').textContent = scope;
  $('#log-summary-scope').parentElement.title = scope+' · 选择月份';
  const firstDay = logDateScope?.days?.split(',')[0] || logDateScope?.from;
  $('#log-calendar-link').href = workspaceHash('calendar',{month:firstDay?.slice(0,7)||logMonth,day:firstDay});
  $('[data-log-period=current]').setAttribute('aria-pressed', String(logMonth === financeDay().slice(0,7)));
  $('[data-log-period=all]').setAttribute('aria-pressed', String(!logDateScope && !logMonth));
  const metrics = [
    ['收支结余',formatCompact(stats.net),'wallet',''],
    ['收入',formatCompact(stats.income),'incoming','tone-green'],
    [stats.refunded?'净支出':'支出',formatCompact(stats.expense),'outgoing','tone-red'],
    logFlow==='cashChange'?['现金净变动',formatCompact(stats.cashChange),'transfer','']:['内部转账',stats.transfers+' 笔','transfer','']
  ];
  $('#log-summary').innerHTML = metrics.map(([label,amount,icon,tone]) =>
    `<div class="summary-item"><small>${uiIcon(icon)}${label}</small><strong class="${tone}">${amount}</strong></div>`
  ).join('');
  $('#log-result-count').textContent = `${logs.length.toLocaleString('zh-CN')} 笔流水 · 人民币`;
  const visible = logs.slice(0, logRenderLimit);
  const remainder = logs.length - visible.length;
  // 按天分组：日期写在分组标题上，每行就不必再重复一遍，也给时间尺提供落点。
  const byDay=new Map();
  if(logSort!=='amount')for(const item of logs){const key=financeDay(item.occurredAt);if(!byDay.has(key))byDay.set(key,[]);byDay.get(key).push(item);}
  const groups=[...byDay].map(([key,items])=>{const sum=summarizeLogs(state,items);return {day:key,income:sum.income,expense:sum.expense};});
  const hasFilters = logCategory || logFlow || logTrip || logPlan || logAccount || logSearch || logMonth || logSource || logDateScope || logTagFilter !== "all" || activeLogFilter !== "all";
  const emptyWithReset = emptyState("还没有匹配的记录", hasFilters ? "试试清除筛选或换一个关键词。" : "添加收入或支出，逐步建立你的收支记录。", hasFilters || authUser?.sharedRole==="read" ? null : { kind: "expense", label: "记第一笔" }) + (hasFilters ? `<button class="load-more" data-clear-log-filters>清除全部筛选条件</button>` : "");
  // 必须写成箭头函数：直接 map(renderLogRow) 会把数组下标当成 maxExtras 传进去。
  const totalsByDay=new Map(groups.map(group=>[group.day,group]));
  let openDay='';
  const rows=visible.map((item)=>{
    const key=financeDay(item.occurredAt),group=totalsByDay.get(key);
    if(!group||key===openDay)return renderLogRow(item,2);
    openDay=key;
    return `<div class="log-day" data-log-day="${key}"><h3>${ledgerDayTitle(key)}</h3><span>${group.income>0?`<b class="tone-green">+${formatCompact(group.income)}</b>`:''}${group.expense>0?`<b>-${formatCompact(group.expense)}</b>`:group.expense<0?`<b>退款净额 ${formatCompact(-group.expense)}</b>`:''}</span></div>`+renderLogRow(item,2);
  }).join("");
  $("#all-logs").innerHTML = (visible.length ? rows : emptyWithReset) + (remainder > 0 ? `<button class="load-more" data-load-more-logs>显示更多（还有 ${remainder} 条）</button>` : "");
  const shown=new Set(visible.map(item=>financeDay(item.occurredAt))),days=rulerDays(groups.filter(group=>shown.has(group.day)));
  $("#ledger-ruler").innerHTML=rulerHTML(days);
  mountRuler($("#ledger-ruler [data-day-ruler]"),{days,titleOf:ledgerDayTitle,
    describe:row=>row.has?[row.expense>0&&`花了 ${formatCompact(row.expense)}`,row.expense<0&&`退款净额 ${formatCompact(-row.expense)}`,row.income>0&&`进账 ${formatCompact(row.income)}`].filter(Boolean).join('，')||'有内部变动':'没有记录',
    listTop:()=>topbarEnd()+($("#ledger-ruler").offsetHeight||0)+10});
  // 河和时间尺是同一根时间轴：拖哪边，另一边都跟着走。
  const track=$("#ledger-ruler .day-ruler-track"),cargo=new Map();
  for(const item of visible){const value=logDisplayAmount(state,item);if(!value)continue;const key=financeDay(item.occurredAt);if(!cargo.has(key))cargo.set(key,[]);cargo.get(key).push({id:item.id,value,title:item.title||item.category||kind(item.kind).title,slot:categorySlot(item.category||'其他')});}
  // 河刚写过去的位置会原样回传，差得远才是用户在拨尺子。
  let sent=NaN;
  renderScene('logs',track&&cargo.size?{key:JSON.stringify([days[0].day,days.at(-1).day,logMonth,logAccount,activeLogFilter,logSearch]),days:days.map((row,i)=>({i,has:cargo.has(row.day),label:`${Number(row.day.slice(5,7))}月${Number(row.day.slice(8))}日`,items:cargo.get(row.day)||[]}))}:null,
    {format:formatCompact,onOpen:id=>$$('#all-logs [data-log-id]').find(node=>node.dataset.logId===id)?.click(),onMove:value=>{sent=value;track.scrollLeft=value*11;}});
  track?.addEventListener('scroll',()=>{const at=track.scrollLeft/11;if(Math.abs(at-sent)<.75)return;sent=NaN;scenes.logs.scene?.moveTo(at);},{passive:true});
}
// 顶栏吸顶后的下沿：时间尺要停在它下面。
function topbarEnd() {
  const bar=document.querySelector('.topbar'),style=bar&&window.getComputedStyle(bar);
  return style?.position==='sticky'?(parseFloat(style.top)||0)+bar.offsetHeight:0;
}
function ledgerDayTitle(day) {
  const today=financeDay(),date=new Date(`${day}T12:00:00+08:00`),name=day===today?'今天':day===addFinanceDays(today,-1)?'昨天':'';
  return `${name?name+'，':''}${day.slice(0,4)===today.slice(0,4)?'':day.slice(0,4)+' 年 '}${Number(day.slice(5,7))} 月 ${Number(day.slice(8))} 日 ${WEEKDAY_FORMATTER.format(date)}`;
}

let planDesk={};
const receiptOptions={
  stateOf:()=>state,scope:reviewScope,reload:()=>syncChatLedger(null,{required:true,manual:true}),canEdit:()=>appReady&&authUser?.sharedRole!=='read',
  commit:commitRecord,online:()=>apiAvailable,showLog:openLogDetail,requestID:newID,notify:toast,confirmAction,
  refresh:()=>{renderAfterMutation();if($('#log-dialog').open)renderEntryExisting();}
};
// A batch depends on several live agreements. Unlike recording a single
// expense offline, its outcome must be acknowledged by the current ledger.
// Retry a lost response with the identical operation id and payload.
async function commitReviewAction(input){
  const owner=reviewScope(),generation=bootGeneration;
  const assertCurrent=()=>{
    if(owner!==reviewScope()||generation!==bootGeneration||!receiptOptions.canEdit())
      throw new ValidationError(localText('账本或权限已变化，请刷新后重试','Ledger or permission changed. Reload and try again.'));
    if(!apiAvailable||pendingOperations().length)
      throw new ValidationError(localText('请先恢复连接并同步本机记录','Reconnect and sync local changes first.'));
    requireLedgerSupport('record',input);
  };
  const body=JSON.stringify(input);
  if(new Blob([body]).size>2400000)throw new ValidationError(localText('所选流水内容较长，请分批确认','This selection is too large. Match fewer receipts at a time.'));
  setLoading(true);
  try{
    for(let attempt=0;attempt<2;attempt++){
      assertCurrent();
      try{
        const response=await fetch('/api/record',{method:'POST',headers:{...ledgerHeaders(authUser),
          'content-type':'application/json'},body,signal:AbortSignal.timeout(15000)});
        assertCurrent();
        if(response.status===401){handleAuthExpired();throw new ValidationError('登录已过期，请重新登录');}
        if(response.status>=500)throw Error('Ledger unavailable');
        if(!response.ok){
          const error=await response.json().catch(()=>null);
          throw new ValidationError(error?.error||'请刷新后重新核对');
        }
        const payload=await response.json();
        assertCurrent();
        if(!isValidState(payload))throw Error('Missing review state');
        const verified=input.recordType==='paymentSource'?sourceDetached(payload.logs.find(l=>l.id===input.logID),input.id):
          input.recordType==='tripLogLink'?priorTripEdit(payload,input,msg=>{throw new ValidationError(msg);}):
          input.recordType==='tripReceipt'?tripConfirmed(payload.trips.find(t=>t.id===input.tripID),input):
          input.recordType==='scheduleLink'?
          payload.commitments.find(p=>p.id===input.commitmentID)?.receiptHistory?.some(e=>e.operation===input.id&&e.action===input.action):
          payload.receiptBatches?.some(b=>b.id===input.id||b.undoID===input.id);
        if(!verified)throw Error('Missing review confirmation');
        state=payload;persistLocal({flash:false});
        return;
      }catch(error){
        if(error instanceof ValidationError)throw error;
        assertCurrent();
        if(attempt)throw Object.assign(new Error(localText('服务器还未确认这次结果。可以重试同一请求，或刷新核实。',
          'No confirmation from the server. Retry this request or reload to verify.')),{retryable:true});
        await new Promise(resolve=>setTimeout(resolve,400));
      }
    }
  }finally{if(generation===bootGeneration)setLoading(false);}
}
const confirmedReview={...receiptOptions,isReady:()=>appReady,commit:commitReviewAction,
  scope:()=>JSON.stringify([reviewScope(),bootGeneration,authUser?.sharedRole]),
  online:()=>apiAvailable&&!pendingOperations().length};
const paymentReview=createPaymentReview(confirmedReview);
const tripCheck=createTripCheck(confirmedReview);
const sourceReview=createSourceReview(confirmedReview);
const scheduleCheck=createScheduleCheck({...confirmedReview,openBill:id=>renewalCheck.open(id)});
const receiptCheck=createReceiptCheck(receiptOptions);
const renewalCheck=createRenewalCheck({...receiptOptions,post:commitLog,edit:(id,row)=>{
  if(!isArchiveBill(row))return openRecordDialog('membership',id);
  openLifeDialog(row.sourceType,row.sourceID);
  $('#life-form').returnToBill=id;
}});
const policyCheck=createPolicyCheck({...receiptOptions,edit:(item,row)=>{
  openLifeDialog('policy',item.id);
  $('#life-form').returnToPolicy=row.id;
},create:(row,expectedPrior)=>{
  openLifeDialog('policy','',policyRenewalDefaults(row));
  const form=$('#life-form');
  form.newTerm={id:newID(),renewalOfID:row.id,priorExpiry:row.expiresAt,termOperation:newID(),expectedPrior};
  form.returnToPolicy=row.id;
  $('#life-dialog-title').textContent=localText('登记后续保单','Record next policy');
  const start=form.elements.effectiveAt;
  start.required=true;start.min=addFinanceDays(row.expiresAt,1);
  const context=document.createElement('p');
  context.className='rd-editor-note span-two';
  context.textContent=localText(`原保障至 ${row.expiresAt}，请按新合同填写生效日与缴费日期。保存后自动关联原保单。`,
    `Coverage ends on ${row.expiresAt}. Enter dates from the new contract. Saving links both policies.`);
  $('#life-fields').prepend(context);
}});
$('#insurance-content').addEventListener('click',event=>{
  if(event.target.closest('[data-policy-history]'))return openBillingJournal($('#insurance-content'),
    billingJournal(state,isPolicyBill).journal,localText('保费缴纳记录','Premium payments'));
  const target=event.target.closest('[data-policy-review]');
  if(target)return policyCheck.open(target.dataset.policyReview,target.dataset.policyDay);
  const mode=event.target.closest('[data-policy-mode]');
  if(mode){
    clearDesk('insurance');lifeFilters.insurance='all';
    if(mode.getAttribute('aria-pressed')!=='true')deskFilters.insurance.mode=mode.dataset.policyMode;
    renderInsurance();
    const feedback=$('#insurance-content .rd-feedback')||$('#insurance-content .life-grid');
    if(feedback){feedback.tabIndex=-1;feedback.focus({preventScroll:true});feedback.scrollIntoView({block:'center'});}
  }
});
document.addEventListener('click',event=>{
  const travel=event.target.closest('[data-trip-receipt]');
  if(travel){
    if(travel.closest('#detail-dialog'))$('#detail-dialog').close();
    return tripCheck.open(travel.dataset.tripReceipt,travel.dataset.trTicket,travel.dataset.trBatch);
  }
  const schedule=event.target.closest('[data-schedule-check]');
  if(schedule)return scheduleCheck.open(schedule.dataset.scheduleCheck,schedule.dataset.scheduleSource,schedule.dataset.slImport);
  const renewal=event.target.closest('[data-renewal-check]');
  if(renewal){
    if(renewal.closest('#detail-dialog'))$('#detail-dialog').close();
    return renewalCheck.open(renewal.dataset.renewalCheck,renewal.dataset.renewalDay);
  }
  const button=event.target.closest('[data-receipt-check]');
  if(!button)return;
  if(button.closest('#detail-dialog'))$('#detail-dialog').close();
  receiptCheck.open(button.dataset.receiptCheck,button.dataset.receiptDay);
});
let recurringFilter=viewSetting(preferences,'assets','recurring');
let inventoryDetailID="";
const inventoryDetailDialog=$("#possession-detail-dialog");
const inventoryAddDialog=$("#possession-add-dialog");
function renderInventoryDetail(summary){
  const item=state.possessions.find(row=>row.id===inventoryDetailID);
  if(!item){inventoryDetailDialog.close();return false;}
  $("#possession-detail-title").textContent=item.name;
  $("#possession-detail-category").textContent=item.category||"未分类";
  const content=$("#possession-detail-content");
  content.innerHTML=`<div class="object-hero" data-depth>${objectImg(objectFor(item))}</div>`+assetPossessionDetailHTML(state,summary,item);
  if(authUser?.sharedRole==="read")content.querySelectorAll("[data-edit-record],[data-value-possession],[data-check-possession]").forEach(button=>button.remove());
  return true;
}
for(const dialog of [inventoryDetailDialog,inventoryAddDialog])dialog.addEventListener("click",event=>{
  if(event.target===dialog||event.target.closest("[data-close-inventory-dialog]"))dialog.close();
});
inventoryAddDialog.addEventListener("click",event=>{
  if(event.target.closest(".inventory-add-options button"))inventoryAddDialog.close();
});
function openInventoryDetail(id,image=null) {
  const from=image||$$('.view.active [data-open-possession]').find(node=>node.dataset.openPossession===id)?.querySelector('.object');
  inventoryDetailID=id;
  if (!renderInventoryDetail(assetCenterSnapshot(state))) return;
  if (!inventoryDetailDialog.open) inventoryDetailDialog.showModal();
  inventoryDetailDialog.scrollTop=0;
  flyObject(from,$('#possession-detail-content .object-hero .object'));
  $("#possession-detail-title").focus({preventScroll:true});
}

function syncAssetStage(tab,rendered){
  const inventory=tab==='possessions',key=inventory?'possessions':'assets';
  const button=$(`[data-asset-stage="${tab}"]`),enabled=viewSetting(preferences,...sceneOptions[key]);
  const recordCount=inventory?state.possessions.length:state.accounts.length;
  button.disabled=!rendered.ids.length;
  button.setAttribute('aria-expanded',String(enabled&&!scenes[key].failed&&rendered.ids.length>0));
  button.textContent=enabled&&!scenes[key].failed?'收起'+(inventory?'展架':'抽屉'):(inventory?'展示架':'立体抽屉');
  $(`[data-asset-export="${tab}"]`).disabled=!rendered.ids.length;
  if(!recordCount){
    $(inventory?'#asset-inventory-heading':'#asset-ledger-heading').hidden=true;
    $('#asset-overview').hidden=true;
    $('#asset-directory-toolbar').hidden=true;
    $('#asset-directory-caption').hidden=true;
  }
}
function renderAssets() {
  const owner = scopedKeys().state;
  if (assetFilterOwner !== owner) {
    $('#asset-side').replaceChildren();
    assetFilterOwner = owner;
    benefitFilter={};
    planDesk={month:activeAssetTab==="commitments"?locationRoute().context.month||"":""};
    assetFilters = {accounts:defaultAssetFilters("accounts",locationRoute().context.kind), possessions:defaultAssetFilters("possessions")};
    $("#asset-valuation-dialog").close();
    inventoryDetailDialog.close();inventoryAddDialog.close();
  }
  $("#view-assets").classList.toggle("is-loading", !appReady);
  $("#asset-dashboard").setAttribute("aria-busy", String(!appReady));
  if (!appReady) {
    $("#asset-dashboard").hidden = false;
    $("#asset-dashboard").innerHTML = '<div class="card asset-loading-state" role="status">正在载入资产，请稍候…</div>';
    ["#asset-overview", "#asset-ledger-heading", "#asset-inventory-heading", "#accounts-scene", "#possessions-scene", "#asset-directory-layout", "#asset-directory-toolbar", "#asset-directory-caption"].forEach(selector => { $(selector).hidden = true; });
    return;
  }
  const isInventory=activeAssetTab==="possessions";
  if(activeAssetTab!=='accounts')renderScene('assets',null,{});
  if(!isInventory)renderScene('possessions',null,{});
  $("#view-assets").classList.toggle("is-possessions",isInventory);
  $("#view-assets").classList.toggle("is-perks",activeAssetTab==='benefits');
  $("#view-assets .asset-module-nav").hidden=isInventory||activeAssetTab==="benefits"||activeAssetTab==="accounts"||activeAssetTab==="commitments";
  $("#asset-inventory-heading").hidden=!isInventory;
  $('#asset-ledger-heading').hidden=activeAssetTab!=='accounts';
  $("#view-assets").classList.toggle("is-recurring",activeAssetTab==="commitments");
  $("#view-assets").classList.toggle("is-security",activeAssetTab==="security");
  const summary = isInventory||activeAssetTab==="accounts"?assetCenterSnapshot(state):null;
  const tabConfig = {
    accounts: { title: "账户明细", description: "查看资金与负债的账面余额和流水，关联贷款可查看档案。", add: "新增账户", count: state.accounts.length },
    benefits: { title: "权益库存", description: "把到期时间、可用数量和实际价值放在一起管理。", add: "新增权益", count: state.benefits.length },
    possessions: { title: "实物资产与愿望", description: "购入原值、参考估值和待购计划，分别管理。", add: "新增实物 / 愿望", count: state.possessions.length },
    commitments: { title: "周期收支", description: "统一管理每周与每月的固定收入、支出和分期。", add: "新增档案", count: state.commitments.length },
    security: { title: "社保公积金", description: "查看本月应入账、本年累计与历年累计。", add: "录入缴费", count: state.socialSecurity.length },
  };
  const currentTab = tabConfig[activeAssetTab];
  const moduleTitle = $("#asset-module-title");
  const addRecord = $("#add-asset-record");
  moduleTitle.textContent = currentTab.title;
  moduleTitle.classList.toggle("sr-only", currentTab.title === workspacePage("assets",{tab:activeAssetTab}).title);
  $("#asset-module-description").textContent = currentTab.description;
  addRecord.hidden = ["accounts","benefits","security","commitments"].includes(activeAssetTab);
  addRecord.innerHTML = `<span>＋</span> ${currentTab.add}`;
  const target = $("#asset-content");
  const side = $("#asset-side");
  target.setAttribute("aria-labelledby",isInventory?"asset-inventory-title":"asset-module-title");
  side.hidden=isInventory||activeAssetTab==="commitments";
  const periodControl = $("#asset-period-control");
  if (periodControl) periodControl.hidden = activeAssetTab !== "security";

  const directory = ["accounts", "possessions"].includes(activeAssetTab);
  $("#view-assets").classList.toggle("is-accounts",activeAssetTab==="accounts");
  $("#asset-dashboard").hidden=true;
  $("#asset-overview").hidden=activeAssetTab==="accounts";
  $("#asset-directory-layout").hidden=false;
  $("#asset-directory-toolbar").hidden = !directory;
  $("#asset-directory-caption").hidden = !directory||isInventory;
  $("#inventory-layout").hidden = !isInventory;
  if (directory) {
    const filters = assetFilters[activeAssetTab];
    $("#asset-search").value = filters.query;
    $("#asset-search").placeholder = isInventory ? "搜索名称、位置或编号" : "搜索账户名称、机构或尾号";
    $("#asset-kind-label").textContent=isInventory?"范围":"分类";
    $("#asset-kind-filter").setAttribute("aria-label",isInventory?"物品范围":"账户分类");
    $("#asset-kind-filter").innerHTML = (isInventory ? [["all","全部记录"],["owned","已持有"],["planned","购买计划"],["unchecked","待盘点"],["warranty-soon","保修临期"],["missing-date","缺购入日期"]] : [["all","全部账户"],["cash","可动用资金"],["restrictedAsset","受限资产"],["debt","有待还款"],["liability","负债账户"],["creditCard","信用卡"],["negative","负余额"],["prepaid","溢缴及多还"],["missing","缺少机构"]]).map(([value,label]) => `<option value="${value}" ${filters.kind===value?"selected":""}>${label}</option>`).join("");
    $("#asset-sort").innerHTML = Object.entries(isInventory ? INVENTORY_SORTS : {value:"金额从高到低",name:"名称顺序"}).map(([key,label]) => `<option value="${key}">${label}</option>`).join("");
    $("#asset-sort").value = filters.sort;
    $("#asset-location-field").hidden=!isInventory;
    $("#asset-category-field").hidden=!isInventory;
    if (isInventory) {
      const categories=[...new Set(state.possessions.map(item=>item.category).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"zh-CN"));
      const locations=[...new Set(state.possessions.map(item=>item.storageLocation).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"zh-CN"));
      if(filters.category?.startsWith('value:')&&!categories.includes(filters.category.slice(6)))filters.category="";
      if(filters.location?.startsWith('place:')&&!locations.includes(filters.location.slice(6)))filters.location="";
      $("#asset-location-field").hidden=!locations.length&&!filters.location;
      $("#asset-category-filter").innerHTML='<option value="">全部分类</option>'+categories.map(category=>`<option value="value:${escapeHTML(category)}">${escapeHTML(category)}</option>`).join("")+(state.possessions.some(item=>!item.category)?'<option value="none">未分类</option>':'');
      $("#asset-category-filter").value=filters.category||"";
      $("#asset-location-filter").innerHTML='<option value="">全部位置</option><option value="none">未填位置</option>'+locations.map(location=>`<option value="place:${escapeHTML(location)}">${escapeHTML(location)}</option>`).join("");
      $("#asset-location-filter").value=filters.location||"";
    }

    $("#asset-nonzero-field").hidden = activeAssetTab !== "accounts";
    $("#asset-nonzero").checked = Boolean(filters.nonzero);
  }
  if (activeAssetTab === "accounts") {
    const rendered = assetAccountsHTML(state, summary, assetFilters.accounts);
    target.innerHTML = state.accounts.length ? rendered.content : starterHTML({tone:'accounts',title:'从第一个账户开始',note:'录入已有余额，之后的收付会更新账户明细。',options:[
      {icon:'wallet',label:'添加资金账户',hint:'银行卡、现金或余额',attrs:'data-create-record="account"'},
      {icon:'card',label:'添加信用卡',hint:'放在支付方式里管理',attrs:'data-view="cards-manage"'},
      {icon:'incoming',label:'导入历史流水',hint:'关联已有支付方式',attrs:'data-inventory-import'}
    ]});
    $("#asset-overview").replaceChildren();
    $("#asset-directory-caption").textContent = rendered.caption;
    const shown=new Set(rendered.ids),filtered=rendered.ids.length!==state.accounts.length;
    renderScene('assets',rendered.ids.length?{visible:filtered?shown:null,accounts:summary.accounts.map(({item,balance,cny,isDebt})=>({id:item.id,kind:item.kind,name:item.name,cny,isDebt,
      note:[item.institution||item.bankName,item.lastFour&&`尾号 ${item.lastFour}`].filter(Boolean).join('，')||(item.kind==='cash'?'可动用资金':item.kind==='restrictedAsset'?'受限资产':item.kind==='creditCard'?'信用卡':'贷款及其他负债'),
      text:(isDebt?(cny>0?'欠 ':cny<0?'溢缴 ':''):'')+formatMoney(isDebt?Math.abs(cny):cny)}))}:null,{exact:formatMoney,onOpen:openAccountLedger});
    syncAssetStage('accounts',rendered);
    side.hidden=!state.accounts.length;
    const ratesFocused=side.querySelector('.asset-rates-details');
    const rates=ratesFocused?.dataset.edited==='true'?ratesFocused:null;
    side.innerHTML=accountChecksHTML(summary,assetFilters.accounts.kind)+conversionFields(state);
    if(rates)side.querySelector('.asset-rates-details').replaceWith(rates);
  } else if(activeAssetTab==='commitments') {
    const rendered=recurringView(state,recurringFilter,authUser?.sharedRole!=='read',planDesk);
    $('#asset-overview').hidden=!rendered.metrics;
    $("#asset-overview").innerHTML=rendered.metrics;
    target.innerHTML=rendered.content;
    side.replaceChildren();
  } else if (activeAssetTab === "benefits") {
    const desk=benefitDesk(state,benefitFilter,authUser?.sharedRole!=='read');
    $('#asset-overview').hidden=!desk.metrics;
    $('#asset-overview').innerHTML=desk.metrics;
    target.innerHTML=desk.content;
    side.hidden=!desk.side;
    side.innerHTML=desk.side;
  } else if (isInventory) {
    const layout = viewSetting(preferences,"assets","inventoryLayout");
    $$("[data-inventory-layout]").forEach(button=>button.setAttribute("aria-pressed",String(layout===button.dataset.inventoryLayout)));
    const rendered = assetPossessionsHTML(state, summary, {...assetFilters.possessions,layout});
    target.innerHTML = rendered.content;
    const values=new Map(summary.possessions.map(row=>[row.item.id,row.value])),byID=new Map(state.possessions.map(item=>[item.id,item]));
    const stand=rendered.ids.map(id=>byID.get(id)).filter(item=>item&&(values.has(item.id)||item.purchaseStatus==='planned')).map(item=>({id:item.id,name:item.name,object:objectFor(item),planned:!values.has(item.id),value:Number(values.get(item.id)??item.purchasePrice)||0}));
    renderScene('possessions',stand.length?{items:stand}:null,{format:formatCompact,onOpen:(id,image)=>openInventoryDetail(id,image)});
    $("#asset-overview").innerHTML = rendered.overview;
    $("#asset-inventory-count").textContent = rendered.caption;
    syncAssetStage('possessions',rendered);
    if(inventoryDetailDialog.open)renderInventoryDetail(summary);
  } else if (activeAssetTab === "security") {
    const selectedMonth=securityMonth||financeDay().slice(0,7);securityMonth=selectedMonth;
    const rendered=securityHTML(state,selectedMonth);$("#asset-overview").innerHTML=rendered.overview+monthlyUI.strip(selectedMonth,'security');target.innerHTML=rendered.content+pensionCardHTML(state,Number(selectedMonth.slice(0,4)));side.innerHTML=rendered.side;
    $("#security-month-filter").value=selectedMonth;
    $('[data-security-export]').disabled=!rendered.report.yearRows.length;
    $('[data-security-current]').disabled=selectedMonth===financeDay().slice(0,7);


  }
}

function signedDaysBetween(value, reference = new Date()) {
  const target = new Date(value);
  if (Number.isNaN(target.getTime())) return null;
  const startDay = new Date(reference.getFullYear(), reference.getMonth(), reference.getDate());
  const targetDay = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  return Math.round((targetDay - startDay) / 86_400_000);
}

/** 年费状态 → 语气色，卡片徽章与进度条共用。 */
function feeTone(status) {
  if (status === "hard" || status === "pending") return "red";
  if (status === "met" || status === "lifetime-free" || status === "none") return "green";
  if (status === "first-year-free") return "blue";
  return "amber";
}

/* -------------------------------------------------------------------------
 * 卡面主题：银行 id → 卡面配色。
 * 银行身份本身由 model.js 的 bankProfileOf 识别——识别是领域事实，
 * 配色是表现决策，两者分开放，避免领域层被 Web 的视觉约定污染。
 * 渐变取自各行 VI 主色的深浅两档，同色系（招行/工行/中行都偏红）
 * 靠明度与色相微调拉开，并配合卡面上的银行缩写区分。
 * ------------------------------------------------------------------------- */
const BANK_CARD_THEMES = {
  icbc: { from: "#c8102e", to: "#6d0a17" },
  ccb: { from: "#0b5fa5", to: "#053257" },
  abc: { from: "#1e8b4f", to: "#0c4a2a" },
  boc: { from: "#b3172c", to: "#5e0b17" },
  bocom: { from: "#17409b", to: "#0a1e52" },
  cmb: { from: "#e0323f", to: "#7d1622" },
  citic: { from: "#a51c34", to: "#550d1b" },
  spdb: { from: "#0060b8", to: "#023a6f" },
  cib: { from: "#12457a", to: "#062543" },
  cmbc: { from: "#0e7a5f", to: "#05493a" },
  ceb: { from: "#6b3fa0", to: "#3a1f5c" },
  pab: { from: "#e8590c", to: "#8f350a" },
  hxb: { from: "#b01f24", to: "#5d1014" },
  cgb: { from: "#c1272d", to: "#6d1519" },
  psbc: { from: "#007a53", to: "#00452f" },
  bob: { from: "#b8232f", to: "#5e1119" },
  bosc: { from: "#1f5f8b", to: "#0c3350" },
  nbcb: { from: "#0f6f9c", to: "#073c58" },
  jsbank: { from: "#1d6fb8", to: "#0b3c66" },
  hsbc: { from: "#d6001c", to: "#7a0010" },
  scb: { from: "#0f7b6c", to: "#064439" },
  citi: { from: "#0f6ba8", to: "#063a5e" },
};

/** 未识别到银行时的中性卡面，比"随机取一个色"更诚实。 */
const NEUTRAL_CARD_THEME = { from: "#3a4a63", to: "#1e2536" };

/** 插画卡面使用简短的卡组织标识。 */
const CARD_NETWORK_LABELS = {
  "American Express": "AMEX",
  Mastercard: "MC",
  MasterCard: "MC",
  Visa: "VISA",
  UnionPay: "UNIONPAY",
  JCB: "JCB",
  Discover: "DISCOVER",
};

function cardNetworkLabel(network) {
  const raw = String(network || "").trim();
  if (!raw) return "CARD";
  return CARD_NETWORK_LABELS[raw] || raw.toUpperCase();
}

/** 卡面主题：优先按银行，识别不到再退回账户的 accent，最后才是中性色。 */
function cardFaceTheme(card) {
  const bankID = bankProfileOf(card)?.id;
  if (bankID && BANK_CARD_THEMES[bankID]) return { ...BANK_CARD_THEMES[bankID], bankID };
  return { ...NEUTRAL_CARD_THEME, bankID: "" };
}

function creditLifecycleAlerts(cards, reference = new Date()) {
  const alerts = [];
  const checkedPools = new Set();
  cards.forEach((card) => {
    const fee = card.annualFeeCycle;
    const statement = card.statement;

    // 年费：先处理「算不出周期」，再提醒即将入账的金额。
    if (fee.requiresOpenedAt) {
      alerts.push({ card, tone: "amber", icon: "?", title: `${card.name} 未设置开卡日期`, note: "补充开卡日期后才能推算年费周期与免年费进度" });
    } else if (fee.status === "pending") {
      // 提醒面板很窄，金额放最前面，后半段被省略也不影响判断。
      const gap = fee.progress.unit === "count" ? `还差 ${Math.ceil(fee.progress.remaining)} 笔` : `还差 ${formatCompact(fee.progress.remaining)}`;
      alerts.push({
        card,
        tone: fee.daysToNextCharge <= 30 ? "red" : "amber",
        icon: "¥",
        title: `${card.name} 年费未达标`,
        note: `${formatCompact(fee.amount)} · ${gap} · ${formatDate(fee.nextChargeDate)} 入账`,
      });
    } else if (fee.status === "hard" && fee.amount > 0 && fee.daysToNextCharge <= 60) {
      alerts.push({ card, tone: "amber", icon: "¥", title: `${card.name} 刚性年费`, note: `${formatCompact(fee.amount)} · 不可减免 · ${formatDate(fee.nextChargeDate)} 入账` });
    } else if (fee.status === "met") {
      alerts.push({ card, tone: "blue", icon: "✓", title: `${card.name} 已达免年费标准`, note: `免 ${formatCompact(fee.amount)} · ${formatDate(fee.nextChargeDate)} 起` });
    }

    // 还款：逾期优先于临近到期。
    if (statement.overdue) {
      alerts.push({ card, tone: "red", icon: "!", title: `${card.name} 已过还款日`, note: `应还 ${formatCompact(statement.dueAmount)} · 逾期 ${Math.abs(statement.remainingDays)} 天，计违约金与循环利息` });
    } else if (statement.dueAmount > 0 && statement.remainingDays <= 3) {
      alerts.push({ card, tone: "amber", icon: "◷", title: `${card.name} ${statement.remainingDays === 0 ? "今天" : `${statement.remainingDays} 天后`}到期还款`, note: `应还 ${formatCompact(statement.dueAmount)} · 最低 ${formatCompact(statement.minimumPayment)}` });
    }

    const expiryDays = card.expiresAt ? signedDaysBetween(card.expiresAt, reference) : null;
    if (expiryDays !== null && expiryDays < 0) {
      alerts.push({ card, tone: "red", icon: "!", title: `${card.name} 已过有效期`, note: `有效期 ${formatDate(card.expiresAt)}，请确认换卡或停用` });
    } else if (expiryDays !== null && expiryDays <= 180) {
      alerts.push({ card, tone: "amber", icon: "◷", title: `${card.name} 即将到期`, note: `剩余 ${expiryDays} 天 · 有效期 ${formatDate(card.expiresAt)}` });
    } else if (!card.expiresAt) {
      alerts.push({ card, tone: "amber", icon: "?", title: `${card.name} 未设置有效期`, note: "补充有效期后可获得换卡提醒" });
    }

    const limitReference = card.lastLimitIncreaseAt || card.openedAt;
    const limitDays = limitReference ? signedDaysBetween(limitReference, reference) : null;
    const limitAge = limitDays === null ? null : -limitDays;
    if (!card.parentCardID && Number(card.poolLimit || card.creditLimit || 0) > 0 && limitAge !== null && limitAge >= 180) {
      alerts.push({ card, tone: "blue", icon: "↑", title: `${card.name} 可评估提额`, note: `${card.lastLimitIncreaseAt ? "距上次提额" : "距开卡"} ${limitAge} 天` });
    }

    const poolKey = card.poolKey;
    if (!checkedPools.has(poolKey) && Number(card.usageRatio || 0) >= 0.7) {
      checkedPools.add(poolKey);
      alerts.push({ card, tone: "red", icon: "%", title: `${card.name} 额度使用偏高`, note: `额度池已使用 ${Math.round(card.usageRatio * 100)}%，建议优先还款` });
    }
  });
  const priority = { red: 0, amber: 1, blue: 2 };
  return alerts.sort((a, b) => (priority[a.tone] ?? 9) - (priority[b.tone] ?? 9));
}

function creditShortcuts(card) {
  const id = escapeHTML(card.id);
  const writable = authUser?.sharedRole !== 'read';
  return `<a class="link-button" href="${escapeHTML(workspaceHash('cards-billing',{card:card.id}))}">账单与分期</a>` +
    (isBankCard(card) ? `<button type="button" class="pay-key" data-card-number="${id}">${writable ? '完整卡号' : '卡片资料'}</button>` : '') +
    (writable && isBankCard(card) ? `<button type="button" class="pay-key" data-card-face="${id}">换卡面</button>` : '') +
    `<button type="button" class="pay-key" data-credit-limit="${id}">${writable ? '调额度' : '调额记录'}</button>`;
}

function creditCardHeading(card, theme) {
  const bank = bankProfileOf(card);
  const bankCard = isBankCard(card);
  const printed = isPrintedFace(card);
  const tail = bankCard && bankCardSuffix(card);
  const label = paymentAccountLabel(card);
  const issuer = bank?.shortName || card.bankName;
  const network = bankCard && card.cardNetwork !== "无" && card.cardNetwork;
  const details = [issuer && !card.name.includes(issuer) && issuer, network, card.isSupplementary && "附属卡"].filter(Boolean);
  const tier = [bankCard && card.cardTier !== "无" && card.cardTier, card.currency || "人民币"].filter(Boolean);
  const id = escapeHTML(card.id);
  const caption = [bankCard && !tail && "尾号待补", ...tier].filter(Boolean).join(" · ");
  return `<header class="credit-card-heading">
    <button type="button" class="credit-card-face${printed ? ' is-print' : ''}" style="--card-from:${theme.from};--card-to:${theme.to}"
      ${bankCard ? 'data-card-number' : 'data-edit-card'}="${id}" aria-label="${bankCard ? '查看完整卡号' : '编辑'} ${escapeHTML(label)}">
      ${faceHTML(card)}
      ${printed ? '' : `<span class="bank-mark" aria-hidden="true">${escapeHTML(bank?.abbr || (bankCard ? "CARD" : "信用支付"))}</span>
        ${bankCard ? '<span class="card-chip" aria-hidden="true"></span>' : ''}
        ${network ? `<b class="credit-card-network">${escapeHTML(cardNetworkLabel(network))}</b>` : ''}`}
    </button>
    <div class="credit-card-bank">
      ${details.length ? `<small>${escapeHTML(details.join(" · "))}</small>` : ''}
      <strong>${escapeHTML(card.name)}</strong>
      ${tail && label !== card.name ? `<span class="masked-card-number">•••• ${escapeHTML(tail)}</span>` : ''}
      <small>${escapeHTML(caption)}</small>
    </div>
  </header>`;
}

function renderCards() {
  const overview = creditOverview(state);
  const cards = creditCardSnapshots(state);
  const utilization = Math.round(overview.usageRatio * 100);
  const overviewItems = [
    ["卡片数量", `${overview.cardCount} 张`, `${overview.poolCount} 个额度池`, "▤", ""],
    ["信用总额度", formatCompact(overview.totalLimit), "共享额度只计一次", "◇", "blue"],
    ["当前待还", formatCompact(overview.used), `使用率 ${utilization}%`, "−", "red"],
    ["本期最低还款", formatCompact(overview.minimumPaymentDue), "含分期本金 · 账本测算", "◷", overview.minimumPaymentDue > 0 ? "amber" : "green"],
    ["年费风险", formatCompact(overview.annualFeeAtRisk), overview.annualFeeAtRiskCount > 0 ? `${overview.annualFeeAtRiskCount} 张卡未达标` : "全部免年费", "¥", overview.annualFeeAtRiskCount > 0 ? "red" : "green"],
  ];
  $("#credit-overview").innerHTML = overviewItems.map(([label, value, note, icon, tone]) => `<article class="card credit-kpi"><span class="metric-icon ${tone}">${icon}</span><div><small>${label}</small><strong class="${tone === "red" ? "tone-red" : ""}">${value}</strong><p>${note}</p></div></article>`).join("");
  $("#credit-card-count").textContent = `${cards.length} 张信用卡 · ${overview.poolCount} 个额度池 · 年费合计 ${formatCompact(overview.annualFeeTotal)}`;
  renderPortfolioHealthBadge();
  $("#credit-card-grid").innerHTML = cards.length ? cards.map((card) => {
    const usedPercent = Math.round(card.usageRatio * 100);
    const theme = cardFaceTheme(card);
    const benefits = (card.coreBenefits || []).slice(0, 2).map((item) => `<span>${escapeHTML(item)}</span>`).join("");
    const fee = card.annualFeeCycle;
    const statement = card.statement;
    const feePercent = Math.round(fee.progress.ratio * 100);
    const feeToneClass = feeTone(fee.status);
    const showFeeProgress = fee.policy === "waiver" && fee.threshold > 0;
    const dueTone = statement.overdue ? "tone-red" : statement.remainingDays <= 3 && statement.dueAmount > 0 ? "tone-amber" : "";
    return `<article class="credit-card-unit"${theme.bankID ? ` data-bank="${escapeHTML(theme.bankID)}"` : ""}>
      ${creditCardHeading(card,theme)}
      <div class="credit-card-data">
      <div class="card-statement-line">
        <span><small>总待还</small><strong class="tone-red">${escapeHTML(nativeAmount(card.balance,card.currency))}</strong></span>
        <span><small>本期应还</small><strong>${statement.configured?escapeHTML(nativeAmount(statement.dueAmount,card.currency)):"待核实"}</strong></span>
        <span><small>预计最低</small><strong>${statement.configured?escapeHTML(nativeAmount(statement.minimumPayment,card.currency)):"待核实"}</strong></span>
        <span><small>到期还款</small><strong class="${dueTone}">${statement.dueDate?formatDate(statement.dueDate):"待核实"}</strong></span>
      </div>
      <div class="card-limit-line">
        <div class="card-utilization"><span style="width:${usedPercent}%"></span></div>
        <span class="card-limit-meta">${card.poolLimit>0?escapeHTML(nativeAmount(card.poolRemaining,card.currency))+" 可用":"额度待核实"} · 账单 ${card.statementDay?card.statementDay+" 日":"待核实"} · 还款 ${card.dueDay?card.dueDay+" 日":"待核实"}${card.poolLimit>0?" · "+usedPercent+"%":""}</span>
      </div>
      <div class="card-fee-line">
        <div class="card-fee-head">
          <span class="status-tag fee-${feeToneClass}">${escapeHTML(FEE_POLICY_LABELS[fee.policy] || fee.policy)}</span>
          ${fee.amount > 0 ? `<span class="card-fee-amount">${escapeHTML(nativeAmount(fee.amount,card.currency))}</span>` : ""}
        </div>
        <small>${escapeHTML(fee.label)}${fee.nextChargeDate ? ` · ${formatDate(fee.nextChargeDate)} 入账` : ""}</small>
        ${showFeeProgress ? `<div class="credit-progress"><span style="width:${feePercent}%"></span></div><small>${escapeHTML(WAIVER_METHOD_LABELS[fee.method])} ${fee.progress.value} / ${fee.progress.target} · ${feePercent}%${card.pooledFeeActivity ? " · 含附属卡" : ""}</small>` : ""}
      </div>
      ${benefits ? `<div class="benefit-tags">${benefits}</div>` : ""}${cardJournalHTML(state,card,authUser?.sharedRole!=='read')}<div class="card-actions">${creditShortcuts(card)}${authUser?.sharedRole!=='read'&&card.balance>0&&!card.archived?`<button data-repay-card="${escapeHTML(card.id)}">记还款</button>`:''}<button data-edit-card="${escapeHTML(card.id)}">账户资料</button></div>
    </div>
    </article>`;
  }).join("") : emptyState("还没有信用卡", "添加第一张信用卡，查看额度、还款与年费提醒。", { card: true, label: "添加信用卡" });

  const lifecycleAlerts = creditLifecycleAlerts(cards);
  $("#credit-action-panel").innerHTML = `<div class="panel-heading"><div><h2>行动提醒</h2><p>年费入账、到期还款、提额与额度风险</p></div><span class="calendar-badge">${lifecycleAlerts.length} 项</span></div><div class="credit-action-list">${lifecycleAlerts.slice(0, 6).map((item) => `<button class="credit-action-row" data-edit-card="${escapeHTML(item.card.id)}"><i class="${item.tone}">${item.icon}</i><span><strong>${escapeHTML(item.title)}</strong><small>${escapeHTML(item.note)}</small></span><b>›</b></button>`).join("") || `<p class="muted panel-empty">当前没有需要处理的卡片事项。</p>`}</div>`;

  const repayments = creditRepaymentSchedule(state).slice(0, 5);
  const upcomingTotal = repayments.reduce((sum, item) => sum + item.dueAmount*rateFor(state,item.currency), 0);
  $("#credit-due-preview").innerHTML = `<div class="panel-heading"><div><h2>即将到期</h2><p>取最近 5 笔 · 完整账单见「账单与还款」</p></div><span class="calendar-badge">${formatCompact(upcomingTotal)}</span></div><div class="due-list">${repayments.map((row) => `<div class="due-row"><span class="due-date${row.overdue ? " overdue" : ""}"><b>${row.date.getDate()}</b><small>${row.date.getMonth() + 1}月</small></span><span><strong>${escapeHTML(row.bankName || "信用卡")} · ${escapeHTML(row.lastFour || "未设置")}</strong><small>${row.overdue ? `已逾期 ${Math.abs(row.daysAhead)} 天` : row.daysAhead === 0 ? "今天到期" : `${row.daysAhead} 天后到期`} · 应还 ${escapeHTML(nativeAmount(row.dueAmount,row.currency))} · 最低 ${escapeHTML(nativeAmount(row.minimumPayment,row.currency))}</small></span><i class="${row.overdue || row.daysAhead <= 5 ? "urgent" : ""}"></i></div>`).join("") || `<p class="muted panel-empty">暂无账单提醒。</p>`}</div><div class="panel-foot"><button class="link-button" data-view="cards-billing">查看全部</button></div>`;
}

/* -------------------------------------------------------------------------
 * 卡片管理：回答「我现在该动哪一张卡」。
 * 分类、排序、筛选全部由 model.js 的 creditCardPortfolio 算好，这里只排版 + 记交互状态。
 * ---------------------------------------------------------------------- */
let cardPortfolioView = { filter: "all", sort: "attention", group: "bank", query: "" };

let cardPortfolioSearchTimer = null;

function renderCardManager() {
  const portfolio = creditCardPortfolio(state, new Date(), cardPortfolioView);
  const sortSelect = $("#card-portfolio-sort");
  if (sortSelect.dataset.ready !== "1") {
    sortSelect.innerHTML = CARD_PORTFOLIO_SORTS.map((item) => `<option value="${item.id}">${escapeHTML(item.label)}</option>`).join("");
    sortSelect.dataset.ready = "1";
  }
  sortSelect.value = portfolio.sort;

  $("#card-portfolio-filters").innerHTML = CARD_PORTFOLIO_FILTERS.map((item) => `<button type="button" aria-pressed="${portfolio.filter===item.id}" class="filter${portfolio.filter === item.id ? " active" : ""}" data-portfolio-filter="${item.id}">${escapeHTML(item.label)}<b>${portfolio.counts[item.id] ?? 0}</b></button>`).join("");
  $$("#card-portfolio-group [data-portfolio-group]").forEach(button=>{
    const selected=button.dataset.portfolioGroup===portfolio.group;
    button.classList.toggle("active",selected);button.setAttribute("aria-pressed",String(selected));
  });

  const summary = portfolio.summary;
  $("#card-portfolio-summary").innerHTML = [
    ["卡片总数", `${summary.count} 张`, summary.supplementaryCount ? `含 ${summary.supplementaryCount} 张附属卡` : "同银行共享额度"],
    ["信用总额度", formatCompact(summary.totalLimit), "每家银行只计一次"],
    ["当前待还", formatCompact(summary.totalBalance), `${summary.dueCount} 张有欠款`],
    ["需要处理", `${summary.attentionCount} 张`, summary.attentionCount === 0 ? "全部正常" : summary.incompleteCount ? `${summary.incompleteCount} 张资料待补` : `${summary.attentionCount} 张需要关注`],
  ].map(([label, value, note]) => `<div class="portfolio-kpi"><small>${label}</small><strong>${value}</strong><span>${note}</span></div>`).join("");

  const host = $("#card-portfolio-list");
  if (!portfolio.cards.length) {
    host.innerHTML = portfolio.total
      ? emptyState("没有符合筛选条件的卡片", "换个筛选条件，或清空搜索关键词。")
      : emptyState("还没有信用卡", "添加卡片资料后，可按银行分组并逐卡维护。", { card: true, label: "添加信用卡" });
    return;
  }

  host.innerHTML = portfolio.groups.map((group) => `<section class="portfolio-group">
      <header class="portfolio-group-head"><div><h3>${escapeHTML(group.label)}</h3><p>${group.count} 张 · 额度 ${formatCompact(group.limit)} · 待还 ${formatCompact(group.balance)}</p></div>${group.tone ? `<span class="status-tag portfolio-group-tone is-${escapeHTML(group.tone)}">${escapeHTML(group.label)}</span>` : ""}</header>
      <div class="portfolio-card-grid">${group.cards.map(renderCardPortfolioRow).join("")}</div>
    </section>`).join("");
}

function renderCardPortfolioRow(card) {
  const theme=cardFaceTheme(card),bank=bankProfileOf(card),statement=card.statement,fee=card.annualFeeCycle;
  const id=escapeHTML(card.id),tail=bankCardSuffix(card);
  const expiration=String(card.expiresAt||'').slice(0,10);
  const hasExpiry=/^\d{4}-\d{2}-\d{2}$/.test(expiration);
  const expired=hasExpiry&&expiration<financeDay();
  const due=statement.dueDate?financeDay(statement.dueDate):'待核实';
  const money=value=>nativeAmount(value,card.currency);
  const rule=day=>day?'每月 '+day+' 日':'待核实';
  const facts=[
    ['账单日',rule(card.statementDay)], ['还款日',rule(card.dueDay)],
    ['本期还款截止',due,statement.overdue?'is-late':''],['卡片有效期',hasExpiry?expiration+(expired?' · 已过期':''):'待核实',expired?'is-late':'']
  ];
  const identity=[card.bankLabel,tail?'•••• '+tail:isBankCard(card)?'尾号待补':'',card.cardTier!=='无'?card.cardTier:'',card.pairedCardID?'套卡':card.parentCardID?'附属卡':''].filter(Boolean).join(' · ');
  const feeText=card.annualFeeRuleText||(fee.amount>0?(FEE_POLICY_LABELS[fee.policy]||fee.policy)+' · '+money(fee.amount):'');
  return `<article class="portfolio-account">
    <header class="portfolio-account-heading"><span class="portfolio-bank-chip" style="--card-from:${theme.from};--card-to:${theme.to}" aria-hidden="true">${faceHTML(card)}</span>
      <div class="portfolio-card-copy"><h4>${escapeHTML(card.name)}</h4><small>${escapeHTML(identity)}</small></div>
      ${card.needsAttention?`<span class="status-tag portfolio-group-tone is-${escapeHTML(card.statusTone)}">${escapeHTML(card.statusLabel)}</span>`:''}</header>
    <div class="portfolio-account-money"><div><small>本期应还 · 账本测算</small><strong>${statement.configured?money(statement.dueAmount):'待核实'}</strong></div>
      <div><small>${card.poolSize>1?'同银行额度':'信用额度'}</small><strong>${card.poolLimit>0?money(card.poolLimit):'待核实'}</strong></div></div>
    <dl class="portfolio-account-dates">${facts.map(([label,value,tone])=>`<div><dt>${escapeHTML(label)}</dt><dd class="${tone||''}">${escapeHTML(value)}</dd></div>`).join('')}</dl>
    ${feeText?`<p class="portfolio-fee-note">年费 · ${escapeHTML(feeText)}</p>`:''}
    ${cardJournalHTML(state,card,authUser?.sharedRole!=='read')}
    <footer class="portfolio-account-actions">
      ${creditShortcuts(card)}
      <button type="button" class="link-button" data-edit-card="${id}">编辑</button>
      <button type="button" class="link-button" data-account-ledger="${id}">流水</button>
      <button type="button" class="link-button" data-card-analytics="${id}">分析</button>
      ${card.balance>0&&authUser?.sharedRole!=='read'&&!card.archived?`<button type="button" class="link-button" data-repay-card="${id}">记还款</button>`:''}
    </footer>
  </article>`;
}

function scheduledCards(){
  return creditRepaymentSchedule(state,new Date(),state.accounts.length).filter(row=>!billingCardID||row.cardID===billingCardID);
}

function renderCardBilling() {
  // Derive the current card from the order when following an installment link.
  // Moving a purchase to another card must not leave the old card selected.
  if(billingInstallmentID)billingCardID=state.logs.find(row=>row.id===billingInstallmentID&&row.cardInstallmentTerms)?.entries[0]?.accountID||'';
  const writable=authUser?.sharedRole!=='read';
  const repayments=scheduledCards();
  const snapshots=creditCardSnapshots(state).filter(card=>!billingCardID||card.id===billingCardID);
  const selected=billingCardID&&snapshots[0];
  const cards=snapshots.filter(card=>card.balance>0||card.statement.dueAmount>0||billingCardID);
  const missing=cards.filter(card=>!card.statement.configured&&card.balance>0);
  const totals=field=>repayments.reduce((sum,row)=>sum+row[field]*rateFor(state,row.currency),0);
  const debt=cards.reduce((sum,card)=>sum+card.balance*rateFor(state,card.currency),0);
  const overdue=repayments.filter(row=>row.overdue).length;
  const money=(n,row)=>escapeHTML(nativeAmount(n,row.currency));
  const cardURL=id=>escapeHTML(workspaceHash('cards-billing',{card:id}));
  $('#credit-calendar').innerHTML=`<div class="panel-heading"><div><h2>还款日历</h2><p>按还款日排序 · 已扣本期还款</p></div>
    <button class="secondary-button" id="export-repayment-csv" type="button" ${!repayments.length?'disabled':''}>导出日程</button></div>
    ${billingCardID?`<div class="billing-selected"><strong>${selected?escapeHTML(paymentAccountLabel(selected)):'卡片已移除'}</strong><a class="link-button" href="#cards-billing">全部卡片</a>
      ${selected?`<button class="link-button" data-account-ledger="${escapeHTML(selected.id)}">本卡流水</button>`:''}
      ${selected&&writable?`<button class="link-button" data-edit-card="${escapeHTML(selected.id)}">卡片资料</button>`:''}</div>`:''}
    <div class="due-list">${repayments.map(row=>{
      const day=financeDay(row.date);
      return `<div class="due-row"><span class="due-date${row.overdue?' overdue':''}"><b>${Number(day.slice(-2))}</b><small>${Number(day.slice(5,7))}月</small></span>
      <span><strong>${escapeHTML(row.cardName)}${row.lastFour?' · '+escapeHTML(row.lastFour):''}</strong>
      <small>${row.overdue?'已逾期 '+Math.abs(row.daysAhead)+' 天':row.daysAhead===0?'今天到期':row.daysAhead+' 天后到期'} · 原账单 ${money(row.statementAmount,row)}</small></span>
      <strong class="due-amount">${money(row.dueAmount,row)}<small>最低 ${money(row.minimumPayment,row)}</small></strong>
      ${writable?`<button class="asset-action" data-repay-card="${escapeHTML(row.cardID)}">记还款</button>`:''}<i class="${row.daysAhead<=5?'urgent':''}"></i></div>`;
    }).join('')||`<p class="muted panel-empty">${missing.length?'暂时无法估算应还，请先补齐账期。':'暂无待还账单'}</p>`}</div>`;
  $('#card-billing-panel').innerHTML=`<div class="panel-heading"><div><h2>本期账单</h2><p>折合人民币 · 总待还（含未出账） ${formatMoney(debt)}</p></div>
    <span class="calendar-badge">${overdue?overdue+' 张逾期':repayments.length+' 张待还'}</span></div>
    <div class="billing-total"><div><small>本期应还</small><strong>${formatMoney(totals('dueAmount'))}</strong></div><div><small>预计最低还款</small><strong class="tone-amber">${formatMoney(totals('minimumPayment'))}</strong></div></div>
    <div class="billing-list">${cards.map(card=>{
      const s=card.statement,id=escapeHTML(card.id);
      const status=!s.configured?'待补账期':s.dueAmount>0?'本期应还 '+money(s.dueAmount,card):'本期无应还';
      return `<div class="billing-row${s.overdue?' is-overdue':''}"><div class="billing-row-copy"><strong>${escapeHTML(paymentAccountLabel(card))}</strong>
        <small>${status}</small></div><div class="billing-row-money"><strong>${money(card.balance,card)}</strong><small>总待还</small></div>
        ${!s.configured&&writable?`<button class="asset-action" data-edit-card="${id}">补账期</button>`:billingCardID?`<button class="asset-action" data-account-ledger="${id}">流水</button>`:`<a class="asset-action" href="${cardURL(card.id)}">查看</a>`}</div>`;
    }).join('')}</div>`;
  const cardPlans=cardInstallmentListHTML(state,billingInstallmentID,billingCardID,writable);
  const commitments = billingCardID?[]:state.commitments.filter(item=>item.isActive&&(Number(item.totalTerms)>0||item.kind==="debtService"));
  const recurringPlans = commitments.map((item) => {
    const total = Number(item.totalTerms || 0);
    const paid = Math.min(total, Number(item.paidTerms || 0));
    const progress = total ? Math.round(paid / total * 100) : 0;
    return `<div class="installment-row"><span class="installment-icon">${item.kind === "debtService" ? "⌂" : "◷"}</span><div class="installment-copy"><strong>${escapeHTML(item.name)}</strong><small>${escapeHTML(item.category || (item.kind === "debtService" ? "分期负债" : "固定支出"))} · ${escapeHTML(item.repaymentMode || "按月支付")}${item.platform ? ` · ${escapeHTML(item.platform)}` : ""}</small><div class="installment-progress"><span style="width:${progress}%"></span></div></div><div class="installment-terms"><strong>${total ? `${paid}/${total} 期` : "持续中"}</strong><small>每月 ${formatCompact(item.monthlyPayment || item.amount)}</small></div>${writable?`<button class="asset-action" data-trigger-commitment="${escapeHTML(item.id)}">记本期</button>`:''}</div>`;
  }).join("");
  const plans=$('#installment-list');
  plans.closest('article').querySelector('h2').textContent=billingCardID?'本卡分期':'信用卡分期';
  plans.closest('article').querySelector('.panel-heading p').textContent='消费按订单记一次，分期本金随信用卡账单还款';
  plans.closest('article').querySelector('[data-asset-target]').hidden=Boolean(billingCardID);
  plans.innerHTML=(cardPlans||`<p class="muted panel-empty">暂无信用卡分期。记支出时选信用卡即可设置期数，也可从原流水补设。</p>`)+
    (recurringPlans?`<div class="panel-heading recurring-heading"><h3>周期还款与支出</h3></div>${recurringPlans}`:'');
}

function renderBenefitScorecard() {
  const host = $("#benefit-scorecard-panel");
  if (!host) return;
  const cards = creditCardSnapshots(state);
  if (!cards.length) { host.innerHTML = `<div class="panel-heading"><div><h2>年费回收记分卡</h2><p>对照年费成本与已使用权益价值</p></div></div>${emptyState("还没有信用卡", "添加卡片并关联权益后，这里会计算每张卡的年费回收率。")}`; return; }
  const rows = cards.map((card) => ({ card, score: cardBenefitScorecard(state, card) }));
  host.innerHTML = `<div class="panel-heading"><div><h2>年费回收记分卡</h2><p>权益使用价值 ÷ 年费——决定这张卡值得留还是该降级</p></div></div>
    <div class="scorecard-list">${rows.map(({ card, score }) => {
      const percent = score.recovery === null ? null : Math.min(150, Math.round(score.recovery * 100));
      const toneClass = score.verdict.tone === "green" ? "tone-green" : score.verdict.tone === "red" ? "tone-red" : "";
      return `<div class="scorecard-row">
        <div class="scorecard-card"><strong>${escapeHTML(card.name)}</strong><small>${escapeHTML(card.bankLabel || card.bankName || "信用卡")} · •••• ${escapeHTML(bankCardSuffix(card) || (isBankCard(card)?"尾号待补":"—"))}</small></div>
        <div class="scorecard-meter">${percent === null
          ? `<span class="scorecard-nofee">无年费</span>`
          : `<div class="progress"><i class="${(score.recovery || 0) >= 1 ? "" : "warn"}" style="width:${Math.min(100, percent)}%"></i></div><b class="${toneClass}">${percent}%</b>`}</div>
        <div class="scorecard-money"><span>已回收 <strong class="${toneClass}">${formatCompact(score.realized)}</strong></span><span>${score.annualFee > 0 ? `年费 ${formatCompact(score.annualFee)}` : "无年费"}</span><span>库存价值 ${formatCompact(score.stockValue)}</span></div>
        <div class="scorecard-verdict is-${score.verdict.tone}"><strong>${escapeHTML(score.verdict.label)}</strong><small>${escapeHTML(score.verdict.hint)}</small></div>
        <div class="scorecard-benefits">${score.rows.length ? score.rows.slice(0, 3).map((row) => `<span class="scorecard-benefit-chip">${escapeHTML(row.name)} · 已用 ${Math.round(row.used)} / 剩 ${Math.round(row.stock)}</span>`).join("") : `<span class="muted">未关联权益</span><button class="asset-action secondary-action" data-link-benefit="${escapeHTML(card.id)}">＋ 关联权益</button>`}</div>
      </div>`;
    }).join("")}</div>`;
}

function renderPortfolioHealthBadge() {
  const host = $("#portfolio-health-badge");
  if (!host) return;
  const report = portfolioHealthReport(state);
  if (report.score === null) { host.hidden = true; return; }
  host.hidden = false;
  const tone = report.verdict.tone === "green" ? "tone-green" : report.verdict.tone === "red" ? "tone-red" : "";
  host.innerHTML = `<div class="health-badge-main"><span class="health-badge-score ${tone}">${report.score}</span><div><strong>组合健康度</strong><small>${escapeHTML(report.verdict.label)} · ${escapeHTML(report.verdict.hint)}</small></div></div><div class="health-badge-components">${report.components.map((item) => `<span title="${escapeHTML(item.note)}">${escapeHTML(item.label)} ${item.score}/${item.max}</span>`).join("")}</div>`;
}

function openPortfolioHealth() {
  const report = portfolioHealthReport(state);
  if (report.score === null) return toast("还没有信用卡", "error");
  const bar = (item) => `<div class="health-component"><div class="health-component-head"><span>${escapeHTML(item.label)}</span><small>${escapeHTML(item.note)}</small><b>${item.score}/${item.max}</b></div><div class="progress"><i class="${item.score / item.max < 0.5 ? "warn" : ""}" style="width:${Math.round(item.score / item.max * 100)}%"></i></div></div>`;
  $("#portfolio-health-body").innerHTML = `<span class="detail-kind">信用卡组合</span><h2>健康报告 · ${report.score} 分</h2><div class="detail-total ${report.verdict.tone === "red" ? "tone-red" : "tone-green"}">${escapeHTML(report.verdict.label)}</div><p class="muted">${escapeHTML(report.verdict.hint)}</p><div class="health-components">${report.components.map(bar).join("")}</div><div class="health-facts">${[
    ["睡眠卡", report.sleepingCount ? `${report.sleepingCount} 张 3-6 个月未消费` : "无"],
    ["沉睡卡", report.dormantCount ? `${report.dormantCount} 张超 6 个月未消费` : "无"],
    ["逾期", report.overdueCount ? `${report.overdueCount} 张` : "无"],
    ["平均使用率", `${Math.round((report.avgUsage || 0) * 100)}%`],
    ["年费平均回收", report.avgRecovery === null ? "无年费卡" : `${Math.round(report.avgRecovery * 100)}%`],
  ].map(([label, value]) => `<div><span>${label}</span><strong>${escapeHTML(value)}</strong></div>`).join("")}</div>`;
  $("#portfolio-health-dialog").showModal();
}

function openCardAnalytics(cardID) {
  const card = state.accounts.find((item) => item.id === cardID);
  if (!card || card.kind !== "creditCard") return;
  const snapshot = creditCardSnapshots(state).find((item) => item.id === cardID);
  const usage = cardUsageAnalytics(state, cardID, new Date(), 6, card?.openedAt);
  const score = cardBenefitScorecard(state, card);
  const maxSpend = Math.max(1, ...usage.months.map((item) => item.spend));
  const monthBars = usage.months.map((item) => `<div class="analytics-month" title="${item.key}：消费 ${formatCompact(item.spend)} · ${item.transactions} 笔 · 还款 ${formatCompact(item.repayments)}"><span class="analytics-bar" style="height:${Math.max(4, item.spend / maxSpend * 100)}%"></span><small>${item.label}</small></div>`).join("");
  const sleepTag = usage.dormant
    ? `<span class="status-tag expired">${usage.monthsSinceActive === null ? "从未消费" : `沉睡 ${usage.monthsSinceActive} 个月`}</span>`
    : usage.sleeping
      ? `<span class="status-tag expiring">睡眠 ${usage.monthsSinceActive} 个月</span>`
      : `<span class="status-tag ready">在用</span>`;
  $("#card-analytics-body").innerHTML = `
    <span class="detail-kind">用卡分析</span>
    <h2>${escapeHTML(card.name)} ${sleepTag}</h2>
    <div class="analytics-facts">
      <div><span>月均消费</span><strong>${formatCompact(usage.avgMonthlySpend)}</strong></div>
      <div><span>6 个月活跃</span><strong>${usage.activeMonths}/6 个月</strong></div>
      <div><span>最近消费</span><strong>${usage.lastActiveAt ? formatDate(usage.lastActiveAt) : "从未"}</strong></div>
      <div><span>当前待还</span><strong class="tone-red">${formatCompact(snapshot?.balance || 0)}</strong></div>
    </div>
    <div class="analytics-section"><h3>近 6 个月消费</h3><div class="analytics-bars">${monthBars || `<p class="muted">近 6 个月没有消费记录。</p>`}</div></div>
    <div class="analytics-section"><h3>消费类别（近 90 天）</h3><div class="analytics-categories">${usage.categories.length ? usage.categories.map((item) => `<span class="scorecard-benefit-chip">${escapeHTML(item.label)} · ${formatCompact(item.value)}</span>`).join("") : `<p class="muted">近 90 天没有类别消费。</p>`}</div></div>
    <div class="analytics-section"><h3>年费回收</h3><div class="analytics-scorecard"><strong class="${score.verdict.tone === "green" ? "tone-green" : score.verdict.tone === "red" ? "tone-red" : ""}">${escapeHTML(score.verdict.label)}</strong><small>${escapeHTML(score.verdict.hint)}</small>${score.recovery !== null ? `<div class="progress"><i class="${(score.recovery || 0) >= 1 ? "" : "warn"}" style="width:${Math.min(100, Math.round(score.recovery * 100))}%"></i></div>` : ""}${score.rows.length ? `<div class="scorecard-benefits">${score.rows.map((row) => `<span class="scorecard-benefit-chip">${escapeHTML(row.name)}：已用 ${Math.round(row.used)} · 剩 ${Math.round(row.stock)} · 回收 ${formatCompact(row.realizedValue)}</span>`).join("")}</div>` : `<p class="muted">未关联权益。</p>`}</div></div>`;
  $("#card-analytics-dialog").showModal();
}

function renderCardStrategy() {
  const feeSchedule = creditAnnualFeeSchedule(state);
  const pendingFees = feeSchedule.filter((row) => row.payableAmount > 0);
  $("#annual-fee-panel").innerHTML = `<div class="panel-heading"><div><h2>年费日程</h2><p>下次入账日与免年费进度</p></div><span class="calendar-badge">${pendingFees.length} 项待达标</span></div><div class="fee-list">${feeSchedule.map((row) => {
    const percent = Math.round(row.progress.ratio * 100);
    const detail = row.policy === "waiver"
      ? `${WAIVER_METHOD_LABELS[row.method] || row.method} ${row.progress.value} / ${row.progress.target}`
      : FEE_POLICY_LABELS[row.policy] || row.policy;
    return `<div class="fee-row"><div><strong>${escapeHTML(row.cardName)}</strong><small>${escapeHTML(FEE_POLICY_LABELS[row.policy] || row.policy)} · ${formatDate(row.date)} 入账 · 标准年费 ${formatCompact(row.amount)}</small></div><span class="${row.payableAmount > 0 ? "tone-red" : "tone-green"}">${row.payableAmount > 0 ? formatCompact(row.payableAmount) : "免收"}</span><div class="progress"><i style="width:${percent}%"></i></div><small class="fee-detail">${escapeHTML(detail)} · ${escapeHTML(row.label)}</small></div>`;
  }).join("") || `<p class="muted panel-empty">当前卡片均无年费压力。</p>`}</div>`;

  const cards = creditCardSnapshots(state);
  $("#card-benefit-panel").innerHTML = `<div class="panel-heading"><div><h2>卡片权益与积分</h2><p>查看现有权益、积分规则与使用范围</p></div></div><div class="benefit-list">${cards.map((card) => {
    const benefits = (card.coreBenefits || []).filter(Boolean);
    const rate = Number(card.pointsPerYuan || 0);
    return `<div class="benefit-card-row"><div class="benefit-card-head"><strong>${escapeHTML(card.name)}</strong><span class="benefit-rate">${rate > 0 ? `${rate} 分 / 元` : "未设积分倍率"}</span></div><small>${escapeHTML(card.bankLabel || card.bankName || "信用卡")} · •••• ${escapeHTML(bankCardSuffix(card) || (isBankCard(card)?"尾号待补":"—"))}</small>${benefits.length ? `<div class="benefit-tags">${benefits.slice(0, 4).map((item) => `<span>${escapeHTML(item)}</span>`).join("")}</div>` : `<p class="benefit-empty">还没登记权益，去「卡片管理 · 编辑」补上核心权益。</p>`}<button class="link-button" data-edit-card="${escapeHTML(card.id)}">编辑权益</button></div>`;
  }).join("") || `<p class="muted panel-empty">还没有信用卡。</p>`}</div>`;
  renderBenefitScorecard();
  renderPerkPlan();
}

const WEEKDAY_LABELS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
const shortDate = (date) => `${date.getMonth() + 1}/${date.getDate()}`;
/** 推荐面板的查看范围：7 天（本周）/ 30 天（本月）。 */
let perkRangeDays = 7;

/**
 * 「账期与刷卡参考」面板。
 * 结论由 model.js 的 creditPerkPlan 算好，这里只负责排版：
 * 摘要（多免息几天 / 约省多少）→ 每日该刷哪张卡 → 各卡最佳刷卡窗口。
 */
function renderPerkPlan() {
  const host = $("#perk-panel");
  if (!host) return;
  const plan = creditPerkPlan(state, new Date(), { days: perkRangeDays });
  const rangeSwitch = `<div class="perk-range-switch" role="group" aria-label="查看范围"><button class="filter${perkRangeDays === 7 ? " active" : ""}" data-perk-range="7">本周</button><button class="filter${perkRangeDays === 30 ? " active" : ""}" data-perk-range="30">本月</button></div>`;
  const heading = `<div class="panel-heading"><div><h2>账期与刷卡参考</h2><p>账单日刚过时刷卡，免息期最长；每天挑免息期最久的那张</p></div>${rangeSwitch}</div>`;

  if (!plan.hasCards) {
    host.innerHTML = `${heading}<div class="perk-body">${emptyState("还没有信用卡", "添加卡片并填好账单日与还款日后，这里会给出每天该刷哪张卡。")}</div>`;
    return;
  }

  const cardMap = new Map(creditCardSnapshots(state).map((card) => [card.id, card]));
  const dotOf = (cardID) => {
    const theme = cardFaceTheme(cardMap.get(cardID) || {});
    return `<i class="perk-dot" style="--card-from:${theme.from};--card-to:${theme.to}" aria-hidden="true"></i>`;
  };

  const dayRow = (item) => {
    const label = shortDate(item.date);
    const weekday = WEEKDAY_LABELS[item.date.getDay()];
    if (item.blocked) {
      return `<div class="perk-day-row is-blocked"><span class="perk-date">${label}<small>${weekday}</small></span><span class="perk-note">所有卡额度已用满，先还款再刷</span></div>`;
    }
    if (!item.best) {
      return `<div class="perk-day-row is-empty"><span class="perk-date">${label}<small>${weekday}</small></span><span class="perk-note">没有可用卡片</span></div>`;
    }
    const best = item.best;
    const flags = [];
    if (item.onStatementDay) flags.push(`<span class="perk-flag is-caution">账单日出账日，建议避开</span>`);
    best.dayPerks.forEach((text) => flags.push(`<span class="perk-flag is-perk">${escapeHTML(text)}</span>`));
    if (best.pointsPerYuan > 0) flags.push(`<span class="perk-flag">${best.pointsPerYuan} 分/元</span>`);
    const room = best.room === null ? "" : ` · 可用 ${formatCompact(best.room)}`;
    return `<div class="perk-day-row${item.onStatementDay ? " is-caution" : ""}">
      <span class="perk-date">${label}<small>${weekday}</small></span>
      <span class="perk-pick">${dotOf(best.cardID)}<span><strong>${escapeHTML(best.cardName)}</strong><small>${escapeHTML(best.bankName)}${best.lastFour ? ` · ${escapeHTML(bankCardSuffix(best))}` : ""}${room}</small></span></span>
      <span class="perk-free">免息 <strong>${best.freeDays}</strong> 天<small>${shortDate(best.dueDate)} 还款</small></span>
      <span class="perk-flags">${flags.join("")}</span>
    </div>`;
  };

  const weeks = new Map();
  plan.plans.forEach((item) => {
    if (!weeks.has(item.weekIndex)) weeks.set(item.weekIndex, []);
    weeks.get(item.weekIndex).push(item);
  });
  const weekBlocks = [...weeks].map(([index, items]) => `<div class="perk-week">
    <p class="perk-week-label">第 ${index + 1} 周 · ${shortDate(items[0].date)} – ${shortDate(items[items.length - 1].date)}</p>
    ${items.map(dayRow).join("")}
  </div>`).join("");

  const hasSpend = plan.monthlySpend > 0;
  const savingNote = hasSpend
    ? `月消费 ${formatCompact(plan.monthlySpend)} · 按 ${(plan.annualRate * 100).toFixed(0)}% 年化估算`
    : "暂无近 90 天信用卡消费，补录流水后估算收益";
  const summary = `<div class="perk-summary">
    <div><small>按推荐刷卡</small><strong>${Math.round(plan.averageFreeDays)} 天</strong><p>平均免息期</p></div>
    <div><small>比随手刷多</small><strong class="tone-green">+${Math.round(plan.extraDays)} 天</strong><p>随手刷约 ${Math.round(plan.baselineFreeDays)} 天</p></div>
    <div><small>预计可省</small><strong class="${hasSpend ? "tone-green" : ""}">${hasSpend ? formatMoney(plan.estimatedSaving) : "—"}</strong><p>${escapeHTML(savingNote)}</p></div>
  </div>`;

  const windows = plan.windows.length ? `<div class="perk-windows">
    <p class="perk-week-label">各卡最佳刷卡窗口</p>
    ${plan.windows.map((item) => `<div class="perk-window-row">
      <span class="perk-window-card">${dotOf(item.cardID)}<span><strong>${escapeHTML(item.cardName)}</strong><small>${escapeHTML(item.bankName)}</small></span></span>
      <span>账单 ${item.statementDay} 日 · 还款 ${item.dueDay} 日</span>
      <span>最佳 <strong>${shortDate(item.bestDate)}</strong></span>
      <span>最长免息 <strong>${item.maxFreeDays}</strong> 天</span>
      ${item.alwaysPerks.length ? `<span class="perk-flag is-perk">${escapeHTML(item.alwaysPerks.join("、"))}</span>` : ""}
    </div>`).join("")}
  </div>` : "";

  const incomplete = plan.incomplete.length
    ? `<p class="perk-incomplete">${plan.incomplete.map((item) => escapeHTML(item.name)).join("、")} 缺账单日或还款日，未参与推荐。<button class="link-button" data-edit-card="${escapeHTML(plan.incomplete[0].id)}">去补全</button></p>`
    : "";

  host.innerHTML = `${heading}<div class="perk-body">${summary}${weekBlocks}${windows}${incomplete}</div>`;
}

function selectedStatsDate() {
  const value = $("#stats-month").value;
  return value ? new Date(`${value}-15T09:00:00`) : new Date();
}

function renderCashflowChart(series) {
  const max = Math.max(1, ...series.flatMap((item) => [item.income, item.expense+(item.refunded||0), item.refunded||0]));
  // 整段区间都没有流水时，画柱状图没有意义——直接给空状态。
  if (!series.some((item) => item.income !== 0 || item.expense !== 0 || item.refunded>0)) {
    return emptyState("这段时间还没有流水", "记一笔之后，收入与支出趋势会显示在这里。");
  }
  // 单个有值的柱子保底 3%，否则会细到看不见；零值柱不留高度但保留占位，
  // 让各月的双柱节奏保持一致。
  const bar = (value, modifier) => value > 0
    ? `<span class="bar ${modifier}" style="height:${Math.max(3, value / max * 100)}%"></span>`
    : `<span class="bar ${modifier} is-zero" aria-hidden="true"></span>`;
  return series.map((item) => {
    const empty = item.income === 0 && item.expense === 0 && !item.refunded;
    // 无记录月份原先被画成一根 2% 的"残桩"，看起来像渲染坏了。
    // 改为灰色占位柱 + 变淡的月份标签，并在 tooltip 里说明原因。
    const bars = empty
      ? `<span class="bar is-empty" aria-hidden="true"></span><span class="bar is-empty" aria-hidden="true"></span>`
      : bar(item.income, "") + bar(item.expense+(item.refunded||0), "expense") + (item.refunded?bar(item.refunded,"refund"):"");
    const title = empty
      ? `${item.label}：没有流水记录`
      : `${item.label}：收入 ${formatMoney(item.income)}，支出 ${formatMoney(item.expense+(item.refunded||0))}${item.refunded?`，退款 ${formatMoney(item.refunded)}，净支出 ${formatMoney(item.expense)}`:""}`;
    const range=item.key?{month:item.key}:{from:financeDay(item.startDate),to:financeDay(item.endDate)};
    return `<a class="bar-group${empty ? " is-empty" : ""}" href="${escapeHTML(workspaceHash('logs',range))}" aria-label="${escapeHTML(title)}，查看流水" title="${escapeHTML(title)}"><div class="bars">${bars}</div><label>${item.label}</label></a>`;
  }).join("");
}

const REPORT_COLORS = ["var(--primary)", "var(--purple)", "var(--amber)", "var(--cyan)", "var(--red)", "#7e9f73"];
function localDateKey(value) {
  const date = new Date(value);
  return localDateValue(date);
}
function monthReport(month) {
  const date = new Date(`${month}-01T00:00:00`);
  return rangeReport(state, date, new Date(date.getFullYear(), date.getMonth() + 1, 0));
}
function reportMoney(value, tone = "") {
  return `<strong class="${tone}" title="${formatMoney(value)}">${formatCompact(value)}</strong>`;
}
function reportCurrencyNote() {
  const missing = [...new Set(state.accounts.filter(a=>knownPaymentRate(state,a)===null).map(a=>a.currency))];
  return missing.length ? ` · ${missing.join("、")}未配置汇率，暂按 1:1 估算` : "";
}
function reportKpis(report) {
  return [
    ["入账收入", formatCompact(report.income), "现金与受限资产的收入", "tone-green", report.income],
    [report.refunded ? "净支出" : "入账支出", formatCompact(report.expense), report.refunded ? `已扣本期退款 ${formatCompact(report.refunded)}` : "含信用卡消费、固资购买及月供", "tone-red", report.expense],
    ["收支结余", formatCompact(report.net), "入账收入 − 入账支出", report.net < 0 ? "tone-red" : "", report.net],
    ["结余率", report.income > 0 ? `${Math.round(report.net / report.income * 100)}%` : "—", report.income > 0 ? "收支结余 ÷ 入账收入" : "没有收入时不计算比率", "", null],
  ].map(([label,value,note,tone,exact],i)=>{
    const flow=['income','expense','net'][i];
    const link=flow?workspaceHash('logs',{flow,from:financeDay(report.startDate),to:financeDay(report.endDate)}):'';
    const content=link?`<a href="${escapeHTML(link)}" aria-label="${label} ${formatMoney(exact)}，查看流水">${value}</a>`:value;
    return `<article class="insight-kpi"><small>${label}${link?uiIcon('chevron'):''}</small><strong class="${tone}"${exact!==null?` title="${formatMoney(exact)}"`:''}>${content}</strong><p>${note}</p></article>`;
  }).join('');
}
function renderDashboardPeriod() {
  const input=$("#dashboard-month"),current=financeDay().slice(0,7);
  if(!input.value||!input.validity.valid)input.value=current;
  const month=input.value;
  $('#dashboard-period-title').textContent=month===current?'本月概况':'月度概况';
  $('#dashboard-now').hidden=month===current;
  $('[data-dashboard-step="-1"]').disabled=month===input.min;
  $('[data-dashboard-step="1"]').disabled=month===input.max;
  $("#dashboard-calendar-link").href=workspaceHash('calendar',{month});
  $('#dashboard-ledger-link').href=workspaceHash('logs',{month});
  const report=dashboardMonth(state,month);
  const previous=dashboardMonth(state,addFinanceDays(month+'-01',-1).slice(0,7));
  $("#dashboard-period-kpis").innerHTML=dashboardFigures(month,report,previous);
  $("#dashboard-period-caption").textContent=report.logCount?`${report.logCount} 条流水${reportCurrencyNote()}`:'当月暂无流水';
  const available=report.income!==0||report.expense!==0||report.categories.some(row=>row.value!==0);
  const toggle=$('#dashboard-flow-toggle');
  toggle.hidden=!available;
  toggle.setAttribute('aria-expanded',String(available&&showFlow));
  toggle.textContent=showFlow?'收起流向':'资金流向';
  $('#dashboard-flow').hidden=!available||!showFlow;
  if(available&&showFlow)renderRiver(month,report,previous);
}
function renderExpenseChart(parts,report) {
  const ranked = parts.filter(item => item.value > 0).sort((a, b) => b.value - a.value);
  const total = ranked.reduce((sum, item) => sum + item.value, 0);
  if (!total) return emptyState("本期没有正的分类净支出", "退款与逐笔金额可在收支账本查看。");
  const top = ranked.slice(0, 5);
  if (ranked.length > 5) top.push({ grouped:true,label: "其余分类", value: ranked.slice(5).reduce((sum, item) => sum + item.value, 0) });
  let offset = 0;
  const stops = top.map((item, index) => { const begin = offset; offset += item.value / total * 100; return `${REPORT_COLORS[index]} ${begin}% ${offset}%`; });
  const ranks=top.map((item,index)=>{
    const label=escapeHTML(item.label);
    const link=escapeHTML(workspaceHash('logs',{flow:'expense',from:financeDay(report.startDate),to:financeDay(report.endDate),category:item.label}));
    const tag=item.grouped?'div':'a';
    return `<${tag} class="category-rank-row" ${item.grouped?'':`href="${link}" aria-label="查看${label}流水"`}>
      <span><i style="background:${REPORT_COLORS[index]}"></i>${label}</span><strong title="${formatMoney(item.value)}">${formatCompact(item.value)}</strong>
      <small>${(item.value / total * 100).toFixed(1)}%</small><div class="category-track"><i style="width:${item.value / total * 100}%;background:${REPORT_COLORS[index]}"></i></div></${tag}>`;
  }).join('');
  return `<div class="expense-composition"><div class="donut" style="background:conic-gradient(${stops.join(",")})"><div>${reportMoney(total)}<small>分类正净支出</small></div></div><div class="category-ranking">${ranks}</div></div>`;
}
function selectedInsightReport() {
  if (statsMode === "range") {
    const start = $("#stats-range-start").value, end = $("#stats-range-end").value;
    if (!start || !end) throw new ValidationError("请选择开始与结束日期，再应用区间。");
    return { ...rangeReport(state, start, end), title: `${start} 至 ${end}`, series: reportTimeSeries(state, start, end), period: "区间" };
  }
  const month = $("#stats-month").value || monthValue();
  if (statsMode === "year") {
    const year = Number($("#stats-year").value || month.slice(0, 4));
    if (!Number.isInteger(year) || year < 1900 || year > 9999) throw new ValidationError("请输入 1900–9999 之间的年份。");
    const annual = annualReport(state, year);
    return { ...rangeReport(state, new Date(year, 0, 1), new Date(year, 11, 31)), title: `${year} 年`, series: annual.months, period: "年度" };
  }
  return { ...monthReport(month), title: `${month.replace("-", " 年 ")} 月`, series: cashFlowSeries(state, new Date(`${month}-15T09:00:00`), 6), period: "月度" };
}
function buildMonthlyBriefing() {
  const report = selectedInsightReport();
  return [`# 家底册 · ${report.title}`, "", `- 入账收入：${formatMoney(report.income)}`, `- 入账支出：${formatMoney(report.expense)}`, `- 收支结余：${formatMoney(report.net)}`, `- 现金净变动（不含校准）：${formatMoney(report.cashChange)}`, `- 余额校准：${formatMoney(report.adjustment)}`, `- 流水：${report.logCount} 条`, "", "## 支出结构", ...report.categories.map((item) => `- ${item.label}：${formatMoney(item.value)}`), "", `口径：按日志发生时间，折合 CNY；转账、信用卡还款不重复计入支出。${reportCurrencyNote()}`].join("\n");
}
async function copyMonthlyBriefing() {
  try { await clientPlatform.copyText(buildMonthlyBriefing()); toast("当前报表摘要已复制"); }
  catch (error) { toast(error instanceof ValidationError ? error.message : "浏览器未授权剪贴板，请手动复制", "error"); }
}
function renderInsights() {
  const isMonth = statsMode === "month", isYear = statsMode === "year", isRange = statsMode === "range";
  $$("#stats-mode-group .filter").forEach((chip) => { chip.classList.toggle("active", chip.dataset.statsMode === statsMode); chip.setAttribute("aria-pressed", String(chip.dataset.statsMode === statsMode)); });
  $("#stats-month-prev").hidden = !isMonth;
  $("#stats-month-next").hidden = !isMonth;
  $("#stats-month").parentElement.hidden = !isMonth;
  $("#stats-year-wrap").hidden = !isYear;
  if (!$("#stats-year").value) $("#stats-year").value = ($("#stats-month").value || monthValue()).slice(0, 4);
  for (const id of ["stats-range-start-wrap", "stats-range-end-wrap", "stats-range-apply"]) $(`#${id}`).hidden = !isRange;
  $("#expense-mom").innerHTML = "";
  $("#report-error").hidden = true;
  for (const id of ["budget-card", "payroll-card", "forecast-card", "commitment-card", "annual-card"]) $(`#${id}`).hidden = true;
  let report;
  try { report = selectedInsightReport(); }
  catch (error) {
    $("#report-error").hidden = false;
    $("#report-error").textContent = error.message;
    $("#report-context").textContent = "尚未生成报表";
    $("#insight-kpis").innerHTML = "";
    $('#insight-river-card').hidden=true;
    $('#insight-actions').hidden=true;
    $("#cashflow-title").textContent = "区间收支";
    $("#cashflow-subtitle").textContent = "选择有效日期后生成图表";
    $("#cashflow-chart").innerHTML = emptyState("等待有效日期", "开始日期不能晚于结束日期。");
    $("#expense-chart").innerHTML = "";
    return;
  }
  $("#report-context").innerHTML = `<div><span class="period-badge">${report.period}</span><strong>${escapeHTML(report.title)}</strong><span>${report.logCount} 条流水</span></div><span>折合 CNY · 当前汇率 · 按发生日期${escapeHTML(reportCurrencyNote())}</span>`;
  $("#insight-kpis").innerHTML = reportKpis(report);
  const scope={from:financeDay(report.startDate),to:financeDay(report.endDate)};
  $('#insight-actions').hidden=false;
  $('#insight-ledger').href=workspaceHash('logs',scope);
  const available=report.income!==0||report.expense!==0||report.categories.some(r=>r.value!==0);
  const toggle=$('#insight-flow-toggle');
  toggle.hidden=!available;
  toggle.setAttribute('aria-expanded',String(available&&insightFlow));
  toggle.textContent=insightFlow?'收起流向':'资金流向';
  $('#insight-river-card').hidden=!available||!insightFlow;
  if(available&&insightFlow){
    const month=isMonth?scope.from.slice(0,7):'';
    const previous=month?monthReport(addFinanceDays(scope.from,-1).slice(0,7)):null;
    renderRiver(month,report,previous,{host:$('#insight-river'),note:$('#insight-river-note')});
  }
  $('#insight-csv').onclick=()=>{
    const cells=[['入账收入',report.income],['净支出',report.expense],['其中退款',report.refunded],['收支结余',report.net],['现金净变动',report.cashChange],['余额校准',report.adjustment]];
    const labels=cells.map(([title,amount])=>['收支指标',title,amount]);
    const categories=report.categories.map(item=>['支出分类',item.label,item.value]);
    const content=recordCSV({columns:['起始日期','截止日期','类型','名称','人民币金额'],rows:[...labels,...categories],cell:row=>[scope.from,scope.to,...row]});
    try{clientPlatform.downloadFile({content,name:`收支分析-${scope.from}-${scope.to}.csv`,type:'text/csv;charset=utf-8'});}
    catch{toast('导出失败，请稍后再试','error');}
  };
  $("#cashflow-title").textContent = isMonth ? "近 6 个月收支趋势" : `${report.title}收支趋势`;
  $("#cashflow-subtitle").textContent = isMonth ? "截至所选月份 · 柱形展示收入与支出" : "与当前报表使用相同日期范围";
  $("#expense-structure-title").textContent = "支出结构";
  $("#cashflow-chart").innerHTML = renderCashflowChart(report.series);
  $("#expense-chart").innerHTML = renderExpenseChart(report.categories,report);
  $("#payroll-card").hidden = false;
  $("#payroll-card").innerHTML = `<div class="panel-heading"><div><p class="eyebrow">CASH RECONCILIATION</p><h3>现金与收支的区别</h3></div></div><div class="insight-item"><span>收支结余</span>${reportMoney(report.net)}</div><div class="insight-item"><span>现金净变动</span>${reportMoney(report.cashChange)}</div><div class="insight-item"><span>现金余额校准</span>${reportMoney(report.adjustment)}</div><p class="data-caption">公积金和医保收入增加受限资产；信用卡消费增加负债，还款才减少现金。内部转账不计收入或支出，余额校准单独列示。</p>`;
  if (isMonth) {
    const reference = selectedStatsDate();
    const rows = categoryComparison(state, reference).slice(0, 6);
    $("#expense-mom").innerHTML = rows.length ? `<div class="comparison-heading"><h3>分类变化</h3><span>上月 → 所选月</span></div>${rows.map((item) => `<div class="mom-row"><span>${escapeHTML(item.label)}</span><small>${formatCompact(item.before)} → ${formatCompact(item.value)}</small><b class="${item.change > 0 ? "tone-red" : item.change < 0 ? "tone-green" : ""}">${item.change === null ? "新增" : `${item.change > 0 ? "+" : ""}${Math.round(item.change * 100)}%`}</b></div>`).join("")}` : "";
    renderMonthBudgetInsight(report);

    if ($("#stats-month").value === monthValue()) renderCurrentOutlook();
  } else {
    if (isYear) {
      const year = Number($("#stats-year").value);
      const security = taxSummary(state, year);
      const securityValue=value=>value===null?'<strong>未录入</strong>':reportMoney(value);
      $("#commitment-card").hidden = false;
      $("#commitment-card").innerHTML = `<div class="panel-heading"><div><p class="eyebrow">SOCIAL SECURITY</p><h3>${year} 年保障缴纳</h3><p>来自已录入的社保与公积金档案</p></div></div><div class="insight-item"><span>个人社保</span>${securityValue(security.personalTotal)}</div><div class="insight-item"><span>单位社保</span>${securityValue(security.employerTotal)}</div><div class="insight-item"><span>公积金合计</span>${securityValue(security.providentFundTotal)}</div><p class="data-caption">记录 ${security.monthsRecorded} 个月、${security.recordCount} 份档案。${security.hasMissing?"缴费存在缺项，仅含已填金额。":""}历史个税累计尚未按年份归档，暂不作为本年税额展示。</p>`;
    }
    $("#annual-card").hidden = false;
    $("#annual-card").innerHTML = `<div class="panel-heading"><div><p class="eyebrow">CATEGORY DETAILS</p><h3>全部支出分类</h3><p>${report.categories.length} 个分类 · ${report.title}</p></div></div>${report.categories.map((item) => `<div class="insight-item"><span>${escapeHTML(item.label)}</span>${reportMoney(item.value)}</div>`).join("") || `<p class="data-caption">本期暂无支出。</p>`}`;
  }
}
function renderCurrentOutlook() {
  const forecast = cashFlowForecast(state, 30);
  $("#forecast-card").hidden = false;
  $("#forecast-card").innerHTML = `<div class="panel-heading"><div><p class="eyebrow">LOOKING AHEAD</p><h3>未来 30 天固定收支</h3><p>从今天起算 · 按现有周期档案估算</p></div></div><div class="insight-item"><span>当前现金</span>${reportMoney(forecast.startingBalance)}</div><div class="insight-item"><span>预计最低现金</span>${reportMoney(forecast.lowestBalance, forecast.lowestBalance < 0 ? "tone-red" : "")}</div><div class="forecast-events">${forecast.upcoming.map((event) => `<div class="forecast-event"><span>${formatDate(event.date)} · ${escapeHTML(event.label)}</span>${reportMoney(event.amount, event.amount < 0 ? "tone-red" : "tone-green")}</div>`).join("") || `<p class="data-caption">期间没有预排的固定收支。</p>`}</div><p class="data-caption">含启用承诺和会员续费；不含日常消费、信用卡还款及未录入的未来收入。</p>`;
  $("#commitment-card").hidden = false;
  $("#commitment-card").innerHTML = `<div class="panel-heading"><div><p class="eyebrow">RECURRING</p><h3>当前周期承诺</h3><p>按启用中的档案列示</p></div><button class="link-button" data-view="assets" data-asset-target="commitments">管理</button></div>${state.commitments.filter((item) => item.isActive).map((item) => `<div class="insight-item"><span>${escapeHTML(item.name)} · ${item.dueDay} 日</span>${reportMoney(item.amount, item.kind === "income" ? "tone-green" : "")}</div>`).join("") || `<p class="data-caption">暂无启用中的承诺。</p>`}`;
}

function incomeValue(field) {
  return field?.value === null || field?.value === undefined ? "—" : formatMoney(field.value);
}
function incomeFieldNote(field) { return field?.count ? field.complete ? "记录完整" : "部分记录已填，尚有缺项" : "待补录"; }
function openIncomeEntry(asSalary=false){
  if(!appReady)return;
  const period=activeView==='income-monthly'?$('#income-month').value:$('#income-year-select').value;
  if(!period)return openLogDialog('income');
  const summary=asSalary?incomeMonthSummary(state,period):null;
  if(asSalary&&reviewFor(state,period,'salary'))return openPayslip('',period);
  const preset=incomePreset(state,period,summary);
  openLogDialog('income',preset);
  if(asSalary)$('#log-income-category').value='工资';
  const context=$('#income-entry-context');
  context.textContent=`${period} · ${preset.amount!==undefined?'已带入工资单实发，请核对账户和日期。':preset.date?'请核对实际入账金额和日期。':'请选择实际到账日期。'}`;
  context.hidden=false;
  updateFormPreview();
}
function openIncomeMonth(month) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || month < "1900-01" || month > "9999-12") return;
  $("#income-month").value = month;
  activeView = "income-monthly";
  renderIncomeHub();
  renderViewState();
}
function renderIncomeHub() {
  const input = $("#income-month");
  if (!input.value) input.value = monthValue();
  if (!appReady) {
    $("#income-period").textContent="正在读取账本与薪税资料…";
    $("#income-cash-total").textContent="—";
    $(".income-hero-button").disabled = true;
    return;
  }
  const month = input.value;
  const data = incomeMonthSummary(state, month);
  $('#monthly-salary').innerHTML=monthlyUI.strip(month,'salary');
  const pendingSalary=reviewFor(state,month,'salary');
  $("[data-income-month-step='-1']").disabled = month <= "1900-01";
  $("[data-income-month-step='1']").disabled = month >= "9999-12";
  const source = data.estimatedNet ? "薪资资料含测算" : data.payslipSource === "statement" ? "工资单记录" : "暂无工资单";
  $("#income-period").innerHTML = `<strong>${month} 收入与薪税</strong><span>${data.salaryLogs.length + data.otherLogs.length} 条收入日志 · ${data.statements.length} 份工资单 · ${data.socialRecords.length} 条保障档案 · 北京时间</span>`;
  const net = data.salary.netCash;
  const estimatedNet = data.estimatedNet;
  const deductions = ["personalSocial", "providentFund", "incomeTax", "otherDeductions"];
  const deductionTotal = deductions.every((key) => data.salary[key].complete) ? roundMoney(deductions.reduce((sum, key) => sum + data.salary[key].value, 0)) : null;
  const netMissing = net.value === null;
  $("#income-cash-title").textContent = estimatedNet ? "本月税后工资 · 测算" : "本月工资实发";
  $("#income-cash-total").textContent = net.value == null ? "—" : formatMoney(net.value);
  $("#income-pay-source").textContent = netMissing ? "待补录" : estimatedNet ? "测算金额" : net.complete ? "工资单记录" : "部分工资单已填";
  $("#income-net-caption").textContent = netMissing ? "补录工资单后显示实发金额。" : estimatedNet ? "包含测算金额，实际到账待工资单和银行流水核对。" : net.complete ? "扣除个人社保、公积金、个税等款项后的工资。" : "仅汇总已填写的实发金额，仍有工资单缺项。";
  const payslipAction = $(".income-hero-button");
  payslipAction.disabled = false;
  payslipAction.removeAttribute("data-edit-payslip");
  payslipAction.removeAttribute("data-open-payslip");
  if (data.statements.length === 1) payslipAction.dataset.editPayslip = data.statements[0].id;
  else payslipAction.dataset.openPayslip = "";
  payslipAction.innerHTML = `${data.statements.length === 1 ? "编辑工资单" : "补录工资单"} <span aria-hidden="true"></span>`;
  $("#income-cash-split").innerHTML = `<div><span>税前应发</span><strong>${incomeValue(data.salary.grossSalary)}</strong></div><span class="income-equation-minus" aria-hidden="true">−</span><div><span>工资单扣款合计</span><strong>${deductionTotal === null ? "—" : formatMoney(deductionTotal)}</strong></div>`;
  const check=paydayBreakdown(state,month,new Date(),data);
  const forecast=check.sourceMonth&&check.net!=null&&(pendingSalary||month===financeDay().slice(0,7));
  if(forecast){
    $("#income-cash-title").textContent="本月预计到卡";
    $("#income-cash-total").textContent=formatMoney(check.net);
    $("#income-pay-source").textContent="发薪日测算";
    $("#income-net-caption").textContent=check.scheduled?`按月度工资方案累计预扣，专项附加扣除每月 ${formatMoney(check.extraDeduction)}。确认前不计入账本。`:`沿用 ${check.sourceMonth} 的固定薪资，按年累计预扣。未计临时奖金和专项附加扣除，未写入账本。`;
    $("#income-cash-split").innerHTML=[['税前应发',check.gross],['个人社保',check.social],['个人公积金',check.fund],['预计个税',check.tax],...(check.other?[['其他扣款',check.other]]:[])].map(([label,n])=>`<div><span>${label}</span><strong>${formatMoney(n)}</strong></div>`).join('');
  }
  if(pendingSalary)payslipAction.textContent='核对预填工资单 ↗';
  const ledgerMismatch = data.ledgerDifference !== null && Math.abs(data.ledgerDifference) > .005;
  const ledgerStatus = forecast ? "预计到卡，待核对" : estimatedNet ? "含测算，待核对" : ledgerMismatch ? "金额待核对" : data.ledgerDifference !== null ? "金额一致" : "待核对";
  $("#income-ledger").innerHTML = `<div class="income-ledger-heading"><div><p class="eyebrow">DEPOSIT CHECK</p><h2>到账核对</h2><button class="link-button" data-view="assets" data-asset-target="commitments">查看周期收支</button></div><span class="income-status-tag ${ledgerMismatch ? "is-warning" : !estimatedNet && data.ledgerDifference !== null ? "is-ready" : ""}">${ledgerStatus}</span></div><div class="income-ledger-row"><span>账本工资入账</span><strong>${formatMoney(data.salaryCash)}</strong></div><div class="income-ledger-row"><span>其他收入</span><strong>${formatMoney(data.otherCash)}</strong></div><div class="income-ledger-row is-total"><span>现金收入合计</span><strong>${formatMoney(data.cashIncome)}</strong></div><p class="income-ledger-note ${ledgerMismatch ? "is-warning" : ""}">${ledgerMismatch ? `工资入账比工资单实发${data.ledgerDifference > 0 ? "多" : "少"} ${formatMoney(Math.abs(data.ledgerDifference))}，请核对到账记录。` : data.ledgerDifference !== null ? "工资单实发与账本工资金额一致。银行到账以实际流水为准。" : "补齐工资单后可核对实际到账金额。"}</p><div class="income-ledger-links">${data.salaryLogs.map(row=>`<button class="income-ledger-link" data-log-id="${escapeHTML(row.id)}">核对 ${escapeHTML(row.title)}</button>`).join('') || `<button class="income-ledger-link" data-income-salary>${pendingSalary?'核对预填工资单':'记录工资到账 ＋'}</button>`}<button class="income-ledger-link" data-quick-kind="income">记录其他收入 <span aria-hidden="true">＋</span></button></div>`;
  if(forecast||data.estimatedNet){
    const note=$('#income-ledger .income-ledger-note');
    note.textContent=check.difference==null?'暂无可核对的实际工资流水。测算不代表银行已入账。':check.difference===0?'账本工资与测算金额一致，个税与缴费仍需以凭证为准。':`账本工资比测算金额${check.difference>0?'多':'少'} ${formatMoney(Math.abs(check.difference))}。`;
  }
  const monthlyCards=forecast?[
    ["个人五险一金 · 预计",formatMoney(check.personal),"个人社保与公积金，已从工资扣除"],
    ["单位五险一金",check.companyTotal==null?"待补充":formatMoney(check.companyTotal),check.companyTotal==null&&check.companyFund!=null?`仅知单位公积金约 ${formatMoney(check.companyFund)}`:"单位承担，不扣减工资"],
    ["双边公积金 · 预计",check.fundTotal==null?"待补充":formatMoney(check.fundTotal),"个人与单位公积金之和"],
    ["当月个税 · 预计",formatMoney(check.tax),"累计预扣测算，待工资单核对"]
  ]:[
    ["个人五险一金", data.personalBenefits === null ? "—" : formatMoney(data.personalBenefits), "个人五险 + 个人公积金 · 已填金额"],
    ["单位五险一金", data.employerBenefits === null ? "—" : formatMoney(data.employerBenefits), "单位缴纳部分 · 单独列示"],
    ["公积金双方合计", data.fundTotal === null ? "—" : formatMoney(data.fundTotal), "已包含在个人与单位缴费中"],
    ["当月已扣 / 已缴个税", data.tax.actual === null ? "—" : formatMoney(data.tax.actual), data.tax.actual !== null ? `已缴 ${formatMoney(data.tax.paid.value || 0)} · 已扣 ${formatMoney(data.tax.withheld.value || 0)}` : data.tax.estimated.value !== null ? `仅有测算 ${formatMoney(data.tax.estimated.value)}，待工资单确认` : "尚未录入本月税额"],
  ];
  $("#income-kpis").innerHTML = monthlyCards.map(([label,value,note]) => `<article class="insight-kpi"><small>${label}</small><strong>${value}</strong><p>${escapeHTML(note)}</p></article>`).join("");
  const bridge = [["税前应发", "grossSalary"], ["个人社保扣除（不含公积金）", "personalSocial"], ["个人公积金", "providentFund"], ["个人所得税", "incomeTax"], ["其他扣款", "otherDeductions"], ["工资单实发", "netCash"]];
  const forecastValues={grossSalary:check.gross,personalSocial:check.social,providentFund:check.fund,incomeTax:check.tax,otherDeductions:check.other,netCash:check.net};
  const difference = data.payslipDifference;
  $("#income-payroll").innerHTML = `<div class="panel-heading"><div><p class="eyebrow">PAYSLIP</p><h2>工资从应发到实发</h2><p>${forecast?"预计金额":source} · 与银行入账分别核对</p></div><button class="secondary-button" ${data.statements.length === 1 ? `data-edit-payslip="${escapeHTML(data.statements[0].id)}"` : "data-open-payslip"}>${data.statements.length === 1 ? "编辑工资单" : pendingSalary?"核对工资单":"补录工资单"}</button></div>${bridge.map(([label, key], i) => `<div class="income-bridge-row ${i === 5 ? "is-total" : ""}"><span>${i > 0 && i < 5 ? "− " : ""}${forecast&&i===5?"预计到卡":label}</span><div><strong>${forecast?formatMoney(forecastValues[key]):incomeValue(data.salary[key])}</strong>${forecast||data.salary[key].complete ? "" : `<small>${incomeFieldNote(data.salary[key])}</small>`}</div></div>`).join("")}<p class="data-caption">${forecast?"按固定工资推算，未计入年度收入。":difference === null ? "填齐应发、扣款与实发后，可核对工资单金额是否平衡。" : Math.abs(difference) <= .005 ? "✓ 应发 − 社保 − 公积金 − 个税 − 其他扣款 = 实发" : `工资单存在 ${formatMoney(difference)} 差额，请核对是否遗漏补贴、奖金或扣款。`}</p><p class="data-caption">实发金额以工资单为准；到账差异可在上方“到账核对”中检查。</p>`;
  $("#income-benefits").innerHTML = `<div class="panel-heading"><div><p class="eyebrow">BENEFITS</p><h2>五险一金缴纳明细</h2><p>严格按 ${month} 的档案汇总</p></div><button class="secondary-button" data-income-security>补录 / 核对</button></div><div class="contribution-table"><div class="contribution-row is-head"><span>项目</span><span>个人缴纳</span><span>单位缴纳</span></div>${data.contributions.map((row) => `<div class="contribution-row"><span>${row.label}</span><strong title="${incomeFieldNote(row.personal)}">${incomeValue(row.personal)}${row.personal.count && !row.personal.complete ? "*" : ""}</strong><strong title="${incomeFieldNote(row.company)}">${incomeValue(row.company)}${row.company.count && !row.company.complete ? "*" : ""}</strong></div>`).join("")}<div class="contribution-row is-total"><span>已录入合计</span><strong>${data.personalBenefits === null ? "—" : formatMoney(data.personalBenefits)}</strong><strong>${data.employerBenefits === null ? "—" : formatMoney(data.employerBenefits)}</strong></div></div><div class="income-benefit-note"><span>公积金个人 + 单位</span><strong>${data.fundTotal === null ? "—" : formatMoney(data.fundTotal)}</strong></div><p class="data-caption">${!data.socialRecords.length ? "本月尚无档案，不借用其他月份数据。" : data.hasUnknownBenefits ? "— 表示该项尚未录入，* 表示存在缺项；合计仅包含已填项目。" : "明细已填写；是否实缴以档案状态和实际缴费凭证为准。"} 单位社保与公积金不直接算作个人现金收入；公积金缴纳记录也不会重复增加资产余额。</p>${data.benefitDifference !== null ? `<p class="income-reconcile ${Math.abs(data.benefitDifference)>.005 ? "is-warning" : ""}">${Math.abs(data.benefitDifference)>.005 ? `工资资料中的个人社保 + 公积金，与保障档案相差 ${formatMoney(data.benefitDifference)}，请核对两边记录。` : "✓ 工资资料与保障档案的个人扣缴金额一致"}</p>` : ""}${data.socialRecords.map((row) => `<button class="income-record-link" data-edit-record="${escapeHTML(row.id)}" data-record-type="socialSecurity">${escapeHTML(row.employer || "未填单位")} · ${escapeHTML(({draft:"待确认",confirmed:"已核对",paid:"已缴费"})[row.status] || "待确认")} · 编辑档案</button>`).join("")}`;
  $("#income-tax").innerHTML = `<div class="panel-heading"><div><p class="eyebrow">INCOME TAX</p><h2>当月个税与确认状态</h2><p>工资单已扣、税务已缴和测算分开展示</p></div></div>${[["税务记录已缴",data.tax.paid],["工资单已扣",data.tax.withheld],["测算税额（未确认为实缴）",forecast?{value:check.tax}:data.tax.estimated]].map(([label,field]) => `<div class="insight-item"><span>${label}</span><strong>${incomeValue(field)}</strong></div>`).join("")}<p class="data-caption">税款从工资单或个人所得税记录补录；不根据五险一金金额猜测，也不使用全局累计值冒充当月税额。</p><div class="income-statement-list">${data.statements.map((row) => `<button class="income-record-link" data-edit-payslip="${escapeHTML(row.id)}">${escapeHTML(row.employer || "未填单位")} · ${escapeHTML(({paid:"已缴",withheld:"已扣",estimated:"测算"})[row.taxStatus])} · 编辑工资单</button>`).join("") || `<button class="secondary-button" data-open-payslip>补录本月个税 / 工资单</button>`}</div>`;
  const categories = new Map();
  for (const row of data.otherLogs) {const label=row.category || "其他收入"; categories.set(label,(categories.get(label)||0)+incomeAmount(state,row));}
  $("#income-other").innerHTML = `<div class="panel-heading"><div><p class="eyebrow">OTHER INCOME</p><h2>其他收入来源</h2><p>兼职、租金、利息、投资收益等已入账收入</p></div><button class="secondary-button" data-quick-kind="income">记收入</button></div>${[...categories].map(([label,value]) => `<div class="insight-item"><span>${escapeHTML(label)}</span>${reportMoney(value,"tone-green")}</div>`).join("") || `<p class="data-caption">本月还没有其他收入记录。</p>`}<div class="income-recent">${data.otherLogs.slice(0,5).map((row) => `<button class="income-record-link" data-log-id="${escapeHTML(row.id)}">${escapeHTML(row.title)} · ${formatDate(row.occurredAt)}</button>`).join("")}</div>`;

}
function renderIncomeAnnual() {
  if (!appReady) {
    $("#income-year-data").innerHTML = `<p class="data-caption">正在读取年度收入与保障资料…</p>`;
    return;
  }
  const select = $("#income-year-select");
  const currentYear=Number(financeDay().slice(0,4));
  const year=Number(select.value)||currentYear;
  const years=new Set([currentYear,currentYear-1,currentYear+1,year]);
  for(const r of [...(state.payrollStatements||[]),...(state.socialSecurity||[])])years.add(Number(r.month?.slice(0,4)));
  for(const r of state.logs)years.add(Number(financeDay(r.occurredAt).slice(0,4)));
  select.innerHTML=[...years].filter(y=>Number.isInteger(y)&&y>=1900&&y<=9999).sort((a,b)=>b-a).map(y=>`<option value="${y}">${y} 年</option>`).join('');
  select.value=String(year);
  $('#income-year-title').textContent=year+' 年度累计';
  $('#income-year-data').innerHTML=incomeYearHTML(incomeYearSummary(state,year),viewSetting(preferences,'income','openMonths'));
}

function populatePayslipLinks(selected = "") {
  const month = $("#payslip-month").value;
  const data = incomeMonthSummary(state, month);
  const logs = [...data.salaryLogs, ...data.otherLogs].filter((row)=>incomeAmount(state,row)>0);
  $("#payslip-log").innerHTML = `<option value="">暂不关联（不生成入账）</option>${logs.map((row)=>`<option value="${escapeHTML(row.id)}">${escapeHTML(row.title)} · 现金 ${formatMoney(row.entries.reduce((sum,line)=>account(state,line.accountID)?.kind==="cash" && Number(line.monetaryDelta)>0 ? sum+Number(line.monetaryDelta)*rateFor(state,account(state,line.accountID)?.currency) : sum,0))}</option>`).join("")}`;
  $("#payslip-log").value=selected;
}
function openPayslip(id = "",requestedMonth="") {
  if (!appReady) return toast("账本正在加载，请稍后重试", "error");
  const month=requestedMonth||$("#income-month").value||monthValue();
  const review=!id?reviewFor(state,month,'salary'):null;
  const row=(state.payrollStatements || []).find((item)=>item.id===id)||review?.draft;
  const managed=id&&state.monthlyReview?.history?.[row?.month]?.salary?.managedID===row?.linkedLogID&&row?.linkedLogID;
  $("#payslip-form").reset();
  $("#payslip-form").monthly=review;
  $("#payslip-month").disabled=!!review||!!managed;
  $("#payslip-log").disabled=!!managed;
  $("#payslip-title").textContent=review?'确认本月工资':'工资单与个税记录';
  $("#payslip-save").textContent=review?'确认录入':'保存薪税记录';
  const destination=state.accounts.find(a=>a.id===state.monthlyReview?.accountID);
  $('#payslip-form .data-caption').textContent=review?(review.issue||'已按薪资方案预填，可直接修订。')+(destination?' 未关联流水时，确认后记入 '+paymentAccountLabel(destination)+'。':' 只保存工资单。'):managed?'修订实发金额会同步更新本流程生成的工资流水。':'金额为人民币。仅保存工资单，不新增流水，未知金额请留空。';
  $("#payslip-id").value=row?.id || "";
  $("#payslip-month").value=row?.month || $("#income-month").value || monthValue();
  for(const [field,key] of [["employer","employer"],["gross","grossSalary"],["net","netCash"],["social","personalSocial"],["fund","providentFund"],["tax","incomeTax"],["other","otherDeductions"],["note","note"]]) $("#payslip-"+field).value=row?.[key] ?? (field==="other" ? "0" : "");
  $("#payslip-tax-status").value=row?.taxStatus || "withheld";
  $("#payslip-net-status").value=review?'recorded':row?.netStatus || "recorded";
  const candidates=review?salaryCandidates(state,month):[];
  populatePayslipLinks(row?.linkedLogID || (candidates.length===1?candidates[0].id:''));
  if(review)$('#payslip-log').options[0].textContent=destination?'按设置生成工资入账':'只存工资单，不记流水';
  $("#payslip-error").textContent="";
  $("#payslip-dialog").showModal();
}

function renderMonthBudgetInsight(report) {
  const month = $("#stats-month").value || monthValue();
  const plan = monthlyBudgetPlan(state, month);
  const budget = monthlyStats(state, selectedStatsDate()).budget;
  const cap = Number(budget.totalBudget || 0);
  $("#budget-card").hidden = false;
  const progress = cap > 0 ? Math.max(0,report.expense / cap * 100) : 0;
  $("#budget-card").innerHTML = `<div class="panel-heading"><div><p class="eyebrow">PLAN VS ACTUAL</p><h3>预算执行</h3><p>${month} · 计划与实际分开展示</p></div><button class="secondary-button" data-goto-budget>调整预算</button></div>${cap > 0 ? `<div class="budget-execution"><strong class="${progress > 100 ? "tone-red" : ""}">${progress.toFixed(0)}<small>%</small></strong><span>支出预算使用率</span></div><div class="progress"><span class="${progress > 100 ? "warn" : ""}" style="width:${Math.min(100, progress)}%"></span></div><div class="insight-item"><span>实际支出 / 预算</span><strong>${formatCompact(report.expense)} / ${formatCompact(cap)}</strong></div><div class="insight-item"><span>${report.expense > cap ? "超出预算" : "预算剩余"}</span>${reportMoney(Math.abs(cap - report.expense), report.expense > cap ? "tone-red" : "")}</div>` : `<div class="report-empty"><strong>还没有支出预算</strong><p>先设置储蓄、必需与娱乐计划，再对照实际执行情况。</p></div>`}<p class="data-caption">实际收入 ${formatCompact(plan.actualIncome)} · 实际结余 ${formatCompact(plan.actualBalance)}。结余是账本计算值，不代表已转入储蓄账户。</p>`;
}


/* -------------------------------------------------------------------------
 * 月度预算（收入 / 财务管理下的二级页面）
 *
 * 状态管理：页面上可编辑的那份叫「草稿」，保存在模块级变量 budgetDraft；
 * 只有点「保存预算」才经 commitRecord → applyRecord 落进 state.monthlyBudgets。
 * 这样做的原因和别处一样——state 是投影出来的事实源，键盘每一次按键都不该写账本。
 *
 * 双向联动的真值在金额上：占比永远是 amount / income 现算的结果，
 * 改占比时反推出金额，改金额时回写占比显示。落库只存金额。
 * ---------------------------------------------------------------------- */
let budgetDraft = null;
let budgetDraftOwner = "";
const budgetDraftCache = new WorkspaceDrafts();
let appReady = false; // boot() 拉到服务器账本后才置 true

function budgetDraftFor(month) {
  const raw = (state.monthlyBudgets || []).find((item) => item.month === month);
  // 数字 0 直接显示成空串：0 是「没录」，不是「预算为 0」。
  const text = (value) => (Number(value || 0) ? String(roundMoney(value)) : "");
  if (!raw) return { month, income: "", savings: "", essential: "", lifestyle: "" };
  return { month, income: text(raw.income), savings: text(raw.savings), essential: text(raw.essential), lifestyle: text(raw.lifestyle) };
}

function rememberBudgetDraft() {
  if (budgetDraft && budgetDraftOwner) budgetDraftCache.remember(budgetDraftOwner, budgetDraft.month, budgetDraft);
}
function selectBudgetDraft(month) {
  rememberBudgetDraft();
  budgetDraftOwner = scopedKeys().state;
  budgetDraft = budgetDraftCache.read(budgetDraftOwner, month) || budgetDraftFor(month);
}
function dirtyBudgetDraft(draft) {
  const saved = budgetDraftFor(draft.month);
  return ["income", "savings", "essential", "lifestyle"].some((key) => Number(draft[key] || 0) !== Number(saved[key] || 0));
}
function hasUnsavedBudgetDrafts() {
  rememberBudgetDraft();
  return budgetDraftCache.values(scopedKeys().state).some(dirtyBudgetDraft);
}

function budgetDraftPlan() {
  const plan = monthlyBudgetPlan(state, budgetDraft.month, budgetDraft);
  plan.items = plan.items.map((item) => ({ ...item, percent: item.ratio * 100, suggested: DEFAULT_BUDGET_RATIOS[item.id] * 100 }));
  return plan;
}

/**
 * 每一行只用一句话说清「这一项现在怎么样」。
 * 储蓄项要读真实结余：模型里储蓄的「已用」取 max(0, 收入−支出)，
 * 支出大于收入的月份会显示成 0，看着像"没开始"，其实是净流出。
 */
function budgetUsageLink(item,totals){
  const key=item.id, savings=key==='savings';
  const href=workspaceHash('logs',{month:totals.month,flow:savings?'net':'expense',bucket:savings?'':key});
  return `<a href="${escapeHTML(href)}" data-budget-ledger="${key}">${budgetUsageText(item,totals)}${uiIcon('chevron')}</a>`;
}
function budgetUsageText(item, totals) {
  if (item.id === "savings") {
    const actual = roundMoney(Number(totals?.actualBalance ?? item.spent) || 0);
    const goal = roundMoney(item.amount || 0);
    if (!goal) return actual < 0?`本月净流出 ${formatMoney(-actual)}`:`本月结余 ${formatMoney(actual)}`;
    if (actual < 0) return `本月净流出 ${formatMoney(-actual)} · <b class="tone-red">离目标还差 ${formatMoney(roundMoney(goal-actual))}</b>`;
    return `本月结余 ${formatMoney(actual)}${goal > 0 && actual >= goal ? ` · <b class="tone-green">目标达成</b>` : ` · 还差 ${formatMoney(Math.max(0, goal - actual))}`}`;
  }
  if(item.spent<0)return `退款净额 ${formatMoney(-item.spent)} · 还剩 ${formatMoney(item.remaining)}`;
  return `已花 ${formatMoney(item.spent)}${item.over ? ` · <b class="tone-red">超支 ${formatMoney(item.overBy)}</b>` : ` · 还剩 ${formatMoney(Math.max(0, item.remaining))}`}`;
}

let budgetSaving = false;
function updateBudgetControls() {
  const busy = !appReady || budgetSaving || authUser?.sharedRole==='read';
  $$("#view-budget input, #budget-month, #budget-save, #budget-copy-previous, #budget-apply-default").forEach((input) => { input.disabled = (input.id==='budget-month'?(!appReady||budgetSaving):busy)||Boolean(input.closest('.is-preview')); });
  const month=$('#budget-month').value||monthValue();
  const source=budgetCopySource(state,month);
  const copy=$('#budget-copy-previous');
  copy.disabled=busy||!source;
  copy.textContent=source&&!previousMonthBudget(state,month)?'复制 '+source.month:'复制上月';
  copy.title=source?'复制 '+source.month+' 的预算，保存前可修改':'还没有可以复制的历史预算';
  $("#budget-save").textContent = budgetSaving ? "保存中…" : "保存预算";
  const status = $("#budget-draft-status");
  const dirty = budgetDraft && dirtyBudgetDraft(budgetDraft);
  status.textContent = budgetSaving ? "正在保存" : dirty ? "未保存 · 切月保留草稿" : state.monthlyBudgets?.some((row) => row.month === $("#budget-month").value) ? "已保存" : "尚未制定";
  status.dataset.state = dirty ? "dirty" : "saved";
}

function budgetMonthLabel(month) {
  const match = /^(\d{4})-(\d{2})$/.exec(String(month || ""));
  return match ? `${match[1]} 年 ${Number(match[2])} 月` : String(month || "");
}

const budgetPercent=(amount,income)=>income>0?Number((Number(amount||0)/income*100).toFixed(2)):'';

function renderBudgetAllocationTotal(totals){
  const over=totals.unallocated<0;
  $("#budget-alloc-foot").innerHTML=`<div class="budget-alloc-foot-row"><span>三份合计</span>
    <strong><span data-budget-allocated>${formatMoney(totals.allocated)}</span> <small>/ 收入 ${formatMoney(totals.income)}</small></strong></div>
    <div class="budget-alloc-foot-row"><span>${over?"超出收入":totals.unallocated?"还没分配":"已分配完"}</span>
    <strong data-budget-unallocated class="${over?'tone-red':''}">${formatMoney(Math.abs(totals.unallocated))}</strong></div>`;
}

/**
 * 预算页第一屏只回答一个问题：这个月还能不能花、花了多少。
 * 原来四个近义指标（计划收入 / 计划已分配 / 计划待分配 / 计划收入减实际支出）
 * 里三个在没配预算时是破折号，看着像坏掉了，所以合并成「一句结论 + 四个事实」。
 */
function renderBudgetSummary(plan) {
  const host = $("#budget-summary");
  if (!host) return;
  const rows = plan.items || [];
  const amountOf = (id) => roundMoney(rows.find((item) => item.id === id)?.amount || 0);
  const spendingCap = roundMoney(amountOf("essential") + amountOf("lifestyle"));
  const savingsGoal = amountOf("savings");
  const spent = roundMoney(plan.spent || 0);
  const remaining = roundMoney(spendingCap - spent);
  const usedPercent = spendingCap > 0 ? Math.max(0, Math.round((spent / spendingCap) * 100)) : 0;
  const over = plan.allocated > 0 && spent > spendingCap;
  const configured = plan.income > 0;
  const source = budgetCopySource(state,plan.month);
  const monthLabel = budgetMonthLabel(plan.month);

  // 未配置时不摆一排「未填 / 未定」——先给已知的实际数字，空位留给结论。
  const facts = configured
    ? [
      ["计划收入", formatCompact(plan.income), "按本月计划分配"],
      ["可花额度", plan.allocated > 0 ? formatCompact(spendingCap) : "未分配", "必需 + 娱乐"],
      ["本月已花", formatCompact(spent), `${monthLabel}账本支出`],
      ["储蓄计划", savingsGoal > 0 ? formatCompact(savingsGoal) : "未定", `占收入 ${plan.income > 0 ? Math.round((savingsGoal / plan.income) * 100) : 0}%`],
    ]
    : [
      ["本月已花", formatCompact(spent), `${monthLabel}账本支出`],
      ["本月实际收入", plan.actualIncome > 0 ? formatCompact(plan.actualIncome) : "未录入", "来自账本流水"],
      ["本月结余", formatCompact(plan.actualBalance), "收入 − 支出"],
      ["最近预算",source?formatCompact(roundMoney(Number(source.essential||0)+Number(source.lifestyle||0))):"暂无",source?source.month+" 可花额度":"首次制定"],
    ];

  const flows={'本月已花':'expense','本月实际收入':'income','本月结余':'net'};
  const factsHTML=`<div class="bg-facts">${facts.map(([label,value,note])=>{
    const flow=flows[label],link=flow?workspaceHash('logs',{month:plan.month,flow}):'';
    const text=flow==='expense'&&plan.refunded?'本月净支出':label;
    const inner=`<small>${text}${flow?uiIcon('chevron'):''}</small><strong>${value}</strong><span>${note}</span>`;
    return link?`<a class="bg-fact" data-budget-flow="${flow}" href="${escapeHTML(link)}">${inner}</a>`:`<div class="bg-fact">${inner}</div>`;
  }).join('')}</div>`;

  if (!configured) {
    host.innerHTML = `<article class="card bg-hero-card is-empty">
      <div class="bg-hero-main">
        <p class="eyebrow">${monthLabel}</p>
        <h2>这个月还没定预算</h2>
        <p class="bg-hero-sub">按收入分配储蓄、生活必需和娱乐额度。</p>
        <div class="bg-hero-actions">
          <button class="primary-button" data-budget-focus-income>填写计划收入</button>
          ${plan.actualIncome>0?`<button type="button" class="secondary-button" data-budget-seed="${plan.actualIncome}">按实际收入试算</button>`:''}
        </div>
      </div>
      ${factsHTML}
    </article>`;
    return;
  }

  if(!plan.allocated){
    host.innerHTML=`<article class="card bg-hero-card"><div class="bg-hero-main">
      <p class="eyebrow">${monthLabel}</p><h2>待分配 ${formatMoney(plan.income)}</h2>
      <p class="bg-hero-sub">下方可以按金额或占比调整。保存后生效。</p></div>${factsHTML}</article>`;
    return;
  }
  host.innerHTML = `<article class="card bg-hero-card ${over ? "is-over" : ""}">
    <div class="bg-hero-main">
      <p class="eyebrow">${monthLabel} · ${over ? "已超预算" : "预算执行中"}</p>
      <h2>${over ? `已超支 ${formatMoney(Math.abs(remaining))}` : `还剩 ${formatMoney(remaining)} 可花`}</h2>
      <p class="bg-hero-sub">${over
        ? `可花额度 ${formatMoney(spendingCap)}，实际已花 ${formatMoney(spent)}。`
        : `可花额度 ${formatMoney(spendingCap)}，已花 ${formatMoney(spent)}。`}</p>
      <div class="bg-hero-bar ${over ? "is-over" : ""}"><i style="width:${Math.min(100, Math.max(0, usedPercent))}%"></i></div>
      <p class="bg-hero-meter">${spendingCap>0?`预算已用 <b>${usedPercent}%</b>`:'未分配消费额度'}${plan.unallocated < 0 ? ` · <b class="tone-red">分配超出收入 ${formatMoney(Math.abs(plan.unallocated))}</b>` : ""}</p>
    </div>
    ${factsHTML}
  </article>`;
}

function renderBudgetScene(plan) {
  if(!plan.income||!plan.allocated||!viewSetting(preferences,'budget','showScene'))return renderScene('budget',null,{});
  const spending=monthlyStats(state,new Date(Number(plan.month.slice(0,4)),Number(plan.month.slice(5,7))-1,15,9)).categorySpending;
  renderScene('budget',{items:plan.items,income:plan.income,spending,map:BUDGET_CATEGORY_MAP,preview:!(plan.income>0),gone:daysGone(plan.month,financeDay())},{
    format:formatCompact,
    // 拖隔板等于改右边两个输入框：校验、草稿、未保存提醒都走原来那一套。
    onSplit:(left,right,values)=>{
      for(const [i,id] of [left,right].entries()){const field=$(`[data-budget-field="${id}"][data-budget-mode="amount"]`);if(!field||field.disabled||!values)return;field.value=String(values[i]);field.dispatchEvent(new Event('input',{bubbles:true}));}
    },
    onFocus:id=>{const field=$(`[data-budget-field="${id}"]`)||$('#budget-income');field.scrollIntoView({block:'center',behavior:'smooth'});field.focus({preventScroll:true});},
  });
}

let annualBudgetYear = financeDay().slice(0,4);
const canWritePlan=()=>appReady&&authUser?.sharedRole!=='read';
const annualBudgetEdit=setupAnnualEditor({
  dialog:$('#annual-goal-dialog'),getState:()=>state,owner:()=>scopedKeys().state,
  writable:canWritePlan,save:commitRecord,confirmAction,done:renderAfterMutation,notify:toast
});
function renderAnnualBudget() {
  $('#annual-year').value=annualBudgetYear;
  for(const b of $$('[data-annual-year-step]')){
    const year=Number(annualBudgetYear)+Number(b.dataset.annualYearStep);
    b.disabled=year<1900||year>9999;
  }
  const target=$('#annual-budget-content');
  if(!appReady){target.innerHTML='<p class="muted">账本加载中…</p>';return;}
  const data=annualBudgetSummary(state,annualBudgetYear);
  target.innerHTML=annualPlanHTML(data,canWritePlan());
  renderPrimaryAction();
}

function renderMonthlyBudget() {
  let month = $("#budget-month").value;
  if (!month) { month = $("#stats-month")?.value || monthValue(); $("#budget-month").value = month; }
  updateBudgetControls();
  // boot 完成前禁止编辑，避免用空账本覆盖服务器预算。
  if (!appReady) { $("#budget-alloc-list").innerHTML = `<p class="muted" style="padding:12px 0">账本加载中…</p>`; return; }
  if (!budgetDraft || budgetDraft.month !== month || budgetDraftOwner !== scopedKeys().state) selectBudgetDraft(month);
  updateBudgetControls();
  const incomeInput = $("#budget-income");
  if (incomeInput.value !== String(budgetDraft.income ?? "")) incomeInput.value = budgetDraft.income ?? "";

  const totals = budgetDraftPlan();
  const rows = totals.items;
  const hasIncome = totals.income > 0;

  renderBudgetSummary(totals);
  renderBudgetScene(totals);

  $("#budget-income-note").textContent = hasIncome
    ? `金额与占比可以互改。调整收入时，保留已填金额。`
    : "";

  // 收入为空 / 为 0：不摆一排填不动的输入框，也不重复一遍空状态——
  // 直接把「三份长什么样」按建议比例预览出来，顺手给一个一键填好。
  if (!hasIncome) {
    const actual = roundMoney(totals.actualIncome || 0);
    $("#budget-alloc-list").innerHTML = rows.map((item) => `<div class="budget-alloc-row is-preview" data-budget-row="${item.id}">
      <div class="budget-alloc-name"><strong>${escapeHTML(item.label)}</strong><p>${escapeHTML(item.hint)}</p><span class="budget-alloc-used">建议占收入 ${Math.round(item.suggested)}%</span></div>
      <div class="budget-alloc-side"><label class="budget-alloc-input"><span class="sr-only">${escapeHTML(item.label)}每月预算</span><i>¥</i><input type="number" disabled placeholder="待填收入" /></label></div>
    </div>`).join("");
    $("#budget-alloc-foot").innerHTML = `<p class="budget-preview-hint">${actual > 0
      ? `本月实际收入 ${formatMoney(actual)}。 <button type="button" class="link-button" data-budget-seed="${actual}">用它按建议比例一键填好</button>`
      : "也可以先填写计划收入，之后再按实际流水调整。"}</p>`;
    renderBudgetStructureCard(rows, totals, { preview: true });
    return;
  }

  $("#budget-alloc-list").innerHTML = rows.map((item) => {
    const share = budgetPercent(item.amount,totals.income);
    const percent = Math.round(item.progress * 100);
    return `<div class="budget-alloc-row ${item.over ? "is-over" : ""}" data-budget-row="${item.id}">
      <div class="budget-alloc-name"><strong>${escapeHTML(item.label)}</strong><p>${escapeHTML(item.hint)}</p><span class="budget-alloc-used">${budgetUsageLink(item, totals)}</span></div>
      <div class="budget-alloc-side">
        <label class="budget-alloc-input"><span class="sr-only">${escapeHTML(item.label)}每月预算</span><i>¥</i><input type="number" min="0" step="0.01" inputmode="decimal" data-budget-field="${item.id}" data-budget-mode="amount" value="${item.amount || ""}" placeholder="0.00" /></label>
        <label class="budget-alloc-input is-percent"><span class="sr-only">${escapeHTML(item.label)}占收入比例</span><input type="number" min="0" max="100" step="0.01" inputmode="decimal" data-budget-field="${item.id}" data-budget-mode="percent" value="${share}" placeholder="0" /><i>%</i></label>
      </div>
      <div class="budget-alloc-bar"><div class="progress"><span class="${item.over ? "warn" : ""}" style="width:${Math.min(100, Math.max(0, item.progress * 100)).toFixed(1)}%"></span></div><small>${percent}%</small></div>
    </div>`;
  }).join("");

  renderBudgetAllocationTotal(totals);

  renderBudgetStructureCard(rows, totals);
  updateBudgetControls();
}

/** 只刷新派生显示，不重建输入框——否则每敲一个键焦点就丢了。 */
function syncBudgetDraft() {
  const totals = budgetDraftPlan();
  const rows = totals.items;
  const byId = new Map(rows.map((item) => [item.id, item]));
  $$("#budget-alloc-list [data-budget-mode]").forEach((input) => {
    const item = byId.get(input.dataset.budgetField);
    if (!item || document.activeElement === input) return;
    input.value = input.dataset.budgetMode==="percent"?budgetPercent(item.amount,totals.income):item.amount||"";
  });
  $$("#budget-alloc-list .budget-alloc-row").forEach((row) => {
    const item = byId.get(row.dataset.budgetRow);
    if (!item) return;
    row.classList.toggle("is-over", item.over);
    const used = row.querySelector(".budget-alloc-used");
    if (used) used.innerHTML = budgetUsageLink(item, totals);
    const bar = row.querySelector(".budget-alloc-bar .progress span");
    if (bar) { bar.className = item.over ? "warn" : ""; bar.style.width = `${Math.min(100, Math.max(0, item.progress * 100)).toFixed(1)}%`; }
    const caption = row.querySelector(".budget-alloc-bar small");
    if (caption) caption.textContent = `${Math.round(item.progress * 100)}%`;
  });
  renderBudgetSummary(totals);
  renderBudgetScene(totals);
  renderBudgetAllocationTotal(totals);
  renderBudgetStructureCard(rows, totals);
  updateBudgetControls();
}

function renderBudgetStructureCard(rows, totals, { preview = false } = {}) {
  const widthOf = (item) => (preview ? item.suggested : Math.max(0, Math.min(100, item.percent)));
  const legend = rows.map((item) => `<div class="budget-structure-row"><span class="budget-structure-dot is-${item.id}"></span><span>${escapeHTML(item.label)}</span><strong>${preview ? "待定" : formatMoney(item.amount)}</strong><small>${preview ? `建议 ${Math.round(item.suggested)}%` : `${item.percent.toFixed(0)}% · 建议 ${item.suggested}%`}</small></div>`).join("");
  const note = preview
    ? "这是按建议比例预览的结构；填好收入后会换成金额。"
    : totals.unallocated < 0
      ? `<span class="tone-red">已超出计划收入 ${formatMoney(Math.abs(totals.unallocated))}</span>`
      : totals.unallocated > 0
        ? `还有 ${formatMoney(totals.unallocated)} 没分配`
        : "三份正好分完计划收入";
  $("#budget-progress-card").innerHTML = `<div class="panel-heading"><div><h3>预算去向</h3><p>${preview ? "建议比例预览" : "每月预算怎么分，后面的百分比是建议值"}</p></div><button class="asset-action" data-configure-budget>分类预算</button></div>
    <div class="budget-structure-bar">${rows.map((item) => `<span class="is-${item.id}" style="width:${widthOf(item).toFixed(2)}%" title="${escapeHTML(item.label)} ${Math.round(widthOf(item))}%"></span>`).join("")}</div>
    <div class="budget-structure-legend">${legend}</div>
    <p class="budget-structure-note">${note}</p>
    ${totals.roundingDifference?'<p class="budget-structure-note">外币折算后各分组单独取整，合计以全部流水为准。</p>':''}`;
}

function applyBudgetRatios() {
  const income = Number(budgetDraft?.income || 0);
  if (income <= 0) { toast("先填写计划月收入，再套用比例", "error"); return; }
  budgetDraft = { ...budgetDraft, ...suggestedBudget(income) };
  renderMonthlyBudget();
  toast("已按建议比例分配，可继续微调");
}

function copyPreviousBudget() {
  const previous = budgetCopySource(state, budgetDraft?.month || monthValue());
  if (!previous) { toast("还没有可复制的历史预算", "error"); return; }
  budgetDraft = { month: budgetDraft.month, income: previous.income, savings: previous.savings, essential: previous.essential, lifestyle: previous.lifestyle };
  renderMonthlyBudget();
  toast(`已复制 ${previous.month} 的配置，可直接编辑`);
}

async function saveMonthlyBudget() {
  if (!appReady || !budgetDraft || budgetSaving || authUser?.sharedRole==='read') return;
  const error = $("#budget-form-error");
  error.textContent = "";
  budgetSaving = true;
  updateBudgetControls();
  try {
    await commitRecord({
      recordType: "budget",
      month: budgetDraft.month,
      income: budgetDraft.income || 0,
      savings: budgetDraft.savings || 0,
      essential: budgetDraft.essential || 0,
      lifestyle: budgetDraft.lifestyle || 0,
    });
    budgetDraftCache.remove(budgetDraftOwner, budgetDraft.month);
    budgetDraft = null;
    renderAfterMutation();
    toast("月度预算已保存");
  } catch (caught) {
    error.textContent = caught instanceof ValidationError ? caught.message : "保存失败，请检查输入";
  } finally {
    budgetSaving = false;
    updateBudgetControls();
  }
}

let hobbyEntryRequired = false;
let hobbyFilter = "all";
let hobbySearch = "";
let hobbySort = "recent";
let hobbyUIOwner = "";
let hobbyDetailID = "";
let hobbyDetailMode = "all";
let hobbyDetailSection = "overview";
const hobbyOptions = (rows, value) => Object.entries(rows).map(([id, label]) =>
  `<option value="${escapeHTML(id)}"${id === value ? ' selected' : ''}>${escapeHTML(label)}</option>`).join('');
$("#record-hobby-profile").insertAdjacentHTML('beforeend', hobbyOptions(
  Object.fromEntries(Object.entries(HOBBY_PROFILES).map(([id, profile]) => [id, profile.label]))
));

$("#hobby-search").addEventListener("input", (event) => { hobbySearch = event.target.value; renderHobbies(); });
$("#hobby-status-filter").addEventListener("change", (event) => { hobbyFilter = event.target.value; renderHobbies(); });
$("#hobby-sort").addEventListener("change", (event) => { hobbySort = event.target.value; renderHobbies(); });
for (const id of ["hobby-detail-year", "hobby-detail-month"]) for (const type of ["input", "change"]) $("#" + id).addEventListener(type, (event) => { if (event.target.validity.valid && event.target.value) renderHobbyDetail(); });
document.addEventListener("click", (event) => {
  const detail = event.target.closest("[data-hobby-detail]");
  if (detail) return openHobbyDetail(detail.dataset.hobbyDetail, detail.dataset.hobbySection);
  const tab = event.target.closest("[data-hobby-section-tab]");
  if (tab) { hobbyDetailSection = tab.dataset.hobbySectionTab; return renderHobbyDetail(); }
  if (event.target.closest("[data-close-hobby-detail]")) return $("#hobby-detail-dialog").close();
  const period = event.target.closest("[data-hobby-period]");
  if (period) { hobbyDetailMode = period.dataset.hobbyPeriod; renderHobbyDetail(); return; }
  if (event.target.closest("[data-hobby-detail-expense]")) return openLogDialog("expense", { hobbyID: hobbyDetailID, requireHobby: true });
  if (event.target.closest("[data-hobby-detail-equipment]")) return openRecordDialog("possession", "", { hobbyID: hobbyDetailID });
  const log = event.target.closest("[data-hobby-log]");
  if (log) return openLogDetail(log.dataset.hobbyLog);
  const equipment = event.target.closest("[data-hobby-equipment]");
  if (equipment) return openRecordDialog("possession", equipment.dataset.hobbyEquipment);
  const recurring = event.target.closest("[data-hobby-recurring]");
  if (recurring) return openRecordDialog("commitment", "", { hobbyID: recurring.dataset.hobbyRecurring });
  if (event.target.closest("[data-reset-hobby-filters]")) { hobbyFilter = "all"; hobbySearch = ""; renderHobbies(); }
});
$("#hobby-detail-dialog").addEventListener("click", (event) => { if (event.target === event.currentTarget) event.currentTarget.close(); });


$("#hobby-profile-body").addEventListener("submit", async event=>{
  const form=event.target.closest("[data-hobby-price]");
  if(!form)return;
  event.preventDefault();
  const button=form.querySelector('button');
  button.disabled=true;
  try {
    await commitRecord({recordType:'hobbyEquipmentCost',hobbyID:hobbyDetailID,possessionID:form.dataset.hobbyPrice,...Object.fromEntries(new FormData(form))});
    renderHobbies();
    toast('已更新兴趣投入，未新增消费');
  }catch(error){toast(error.message,'error');}
  finally{button.disabled=false;}
});
function exportHobbyCosts(groups) {
  const rows=groups.flatMap(({hobby,entries})=>entries.map(row=>({name:hobby.name,...row})));
  if(!rows.length)return toast('当前范围没有可导出的兴趣开销');
  const content=recordCSV({
    columns:['兴趣','日期','标题','分类','来源','已退（元）','净投入（元）'],rows,
    cell:row=>[row.name,row.date||'',row.title,HOBBY_COST_TYPES[row.costType],row.source==='ledger'?'已记账':'历史装备',row.refunded||0,row.amount],
  });
  try{clientPlatform.downloadFile({content,name:`兴趣开销-${financeDay()}.csv`,type:'text/csv;charset=utf-8'});}
  catch{toast('未能下载开销明细，请重试','error');}
}
$('#hobby-start').addEventListener('click',event=>{
  const key=event.target.closest('[data-hobby-start]')?.dataset.hobbyStart;
  const chosen=HOBBY_STARTS.find(([id])=>id===key);
  if(!chosen||authUser?.sharedRole==='read')return;
  openRecordDialog('hobby','',{start:chosen});
});
function renderHobbies() {
  const owner = scopedKeys().state;
  if (hobbyUIOwner !== owner) { hobbyUIOwner = owner; hobbyFilter = viewSetting(preferences,'hobbies','defaultFilter'); hobbySearch = ""; hobbySort = viewSetting(preferences,'hobbies','order'); hobbyDetailID = ""; $("#hobby-detail-dialog").close(); $("#hobby-link-dialog").close(); $("#hobby-editor-dialog").close(); }
  const hobbies = state.hobbies || [];
  const canEdit=authUser?.sharedRole!=='read';
  const start=$('#hobby-start');
  start.hidden=Boolean(hobbies.length);
  start.innerHTML=hobbies.length?'':hobbyStartHTML();
  for(const el of $$('#hobby-kpis,#view-hobbies .hobby-toolbar,#hobby-scope,#hobby-list'))el.hidden=!hobbies.length;
  const all = hobbies.map((item) => hobbySummary(state, item.id)).filter(Boolean);
  const sum = (key) => roundMoney(all.reduce((total, item) => total + item[key], 0));
  const kpis = [["本月兴趣开销", sum("monthCost"), `${financeDay().slice(0,7)} · 按发生日期`], ["本年兴趣开销", sum("yearCost"), `${financeDay().slice(0, 4)} 年`], ["累计投入", sum("totalCost"), "已入账开销 + 历史装备补录"]];
  $("#hobby-kpis").innerHTML = kpis.map(([label, value, note]) => `<div class="hobby-kpi"><small>${label}</small><strong>${formatCompact(value)}</strong><span>${note}</span></div>`).join("") + `<div class="hobby-kpi"><small>兴趣项目</small><strong>${hobbies.length}<em> 个</em></strong><span>${hobbies.filter((row) => row.status === "active").length} 进行中 · ${hobbies.filter((row) => row.status === "paused").length} 已暂停</span></div>`;
  $("#hobby-search").value = hobbySearch;
  $("#hobby-status-filter").value = hobbyFilter;
  $("#hobby-sort").value = hobbySort;
  const query = hobbySearch.trim().toLocaleLowerCase("zh-CN");
  const summaries = all.filter(({ hobby }) => (hobbyFilter === "all" || hobby.status === hobbyFilter) && (!query || [hobby.name, hobby.category, hobby.goal].join(" ").toLocaleLowerCase("zh-CN").includes(query)));
  summaries.sort((a, b) => hobbySort === "cost" ? b.totalCost - a.totalCost : hobbySort === "month" ? b.monthCost - a.monthCost : hobbySort === "name" ? a.hobby.name.localeCompare(b.hobby.name, "zh-CN") : String(b.lastActivityAt || "").localeCompare(String(a.lastActivityAt || "")));
  $("#hobby-scope").textContent = summaries.length === hobbies.length ? `${hobbies.length} 个兴趣` : `${summaries.length} / ${hobbies.length} 个兴趣`;
  if ($("#hobby-detail-dialog").open) renderHobbyDetail();
  const grid=$('#hobby-list');
  const single=summaries.length===1;
  grid.classList.toggle('is-pair',summaries.length<=2);
  const action=$('#view-hobbies [data-hobby-expense]');
  action.dataset.hobbyExpense=single?summaries[0].hobby.id:'';
  action.hidden=!canEdit;
  $('#hobby-csv').disabled=!summaries.some(item=>item.entries.length);
  $('#hobby-csv').onclick=()=>exportHobbyCosts(summaries);
  if (!summaries.length) {
    grid.innerHTML = hobbies.length ? `<div class="hb-nomatch">${emptyState('没有匹配的兴趣','调整关键词或状态，查看其他项目。')}<button type="button" class="secondary-button" data-reset-hobby-filters>清除筛选</button></div>` : '';
    return;
  }
  const labels = { active: "进行中", paused: "已暂停", completed: "已完成" };
  const options={esc:escapeHTML,compact:formatCompact,canEdit};
  grid.innerHTML=summaries.map(summary=>hobbyCardHTML(summary.hobby,summary,{
    ...options,statusLabel:labels[summary.hobby.status]||'进行中'
  })).join('')+(single?hobbyFocusHTML(summaries[0],options):'');
}

function openHobbyDetail(id, section = "overview") {
  if (!(state.hobbies || []).some((item) => item.id === id)) return;
  if (hobbyDetailID !== id) {
    hobbyDetailMode = "all";
    $("#hobby-detail-year").value = financeDay().slice(0, 4);
    $("#hobby-detail-month").value = financeDay().slice(0, 7);
  }
  hobbyDetailID = id;
  hobbyDetailSection = section;
  renderHobbyDetail();
  if (!$("#hobby-detail-dialog").open) $("#hobby-detail-dialog").showModal();
  $("#hobby-detail-dialog").scrollTop = 0;
}

function renderHobbyDetail() {
  const hobby = (state.hobbies || []).find((item) => item.id === hobbyDetailID);
  if (!hobby) { $("#hobby-detail-dialog").close(); return; }
  const canEdit = authUser?.sharedRole !== 'read';
  const options = { esc: escapeHTML, compact: formatCompact, canEdit, uses:state.hobbyPassUses||[] };
  $("#hobby-detail-title").textContent = hobby.name;
  $("#hobby-detail-profile").textContent = HOBBY_PROFILES[hobbyProfileID(hobby)].label + "档案";
  $$("[data-hobby-section-tab]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.hobbySectionTab === hobbyDetailSection));
  });
  const panel = $("#hobby-profile-body");
  panel.hidden = hobbyDetailSection === "spending";
  $("#hobby-spending-panel").hidden = !panel.hidden;
  if (!panel.hidden) {
    panel.innerHTML = hobbyDetailSection === "cards" ? hobbyWalletHTML(hobby, options)
      : hobbyDetailSection === "activities" ? hobbyActivitiesHTML(hobby, options)
      : hobbyOverviewHTML(hobby, hobbySummary(state, hobby.id), options);
    return;
  }
  $("#hobby-spending-actions").hidden = !canEdit;
  const year = $("#hobby-detail-year").value || financeDay().slice(0, 4);
  const month = $("#hobby-detail-month").value || financeDay().slice(0, 7);
  let report;
  try { report = hobbySpendingReport(state, hobbyDetailID, { mode: hobbyDetailMode, year, month }); } catch (error) { return toast(error.message, "error"); }
  $("#hobby-detail-year-wrap").hidden = hobbyDetailMode !== "year";
  $("#hobby-detail-month-wrap").hidden = hobbyDetailMode !== "month";
  $$("[data-hobby-period]").forEach((button) => { button.classList.toggle("active", button.dataset.hobbyPeriod === hobbyDetailMode); button.setAttribute("aria-pressed", String(button.dataset.hobbyPeriod === hobbyDetailMode)); });
  const scope = hobbyDetailMode === "all" ? "全部已发生开销" : hobbyDetailMode === "year" ? `${year} 年` : month;
  $('#hobby-range-csv').disabled=!report.entries.length;
  $('#hobby-range-csv').onclick=()=>exportHobbyCosts([{hobby,entries:report.entries}]);
  const max = report.categories[0]?.amount || 1;
  $("#hobby-detail-body").innerHTML = `<p class="hobby-detail-caption">${scope} · ${report.entries.length} 笔 · 人民币 · 按北京时间归属月份</p><div class="hobby-detail-kpis"><div><small>本范围投入</small><strong>${formatCompact(report.total)}</strong></div><div><small>装备购置</small><strong>${formatCompact(report.equipmentCost)}</strong></div><div><small>活动与其他</small><strong>${formatCompact(report.serviceCost)}</strong></div></div><p class="hobby-cost-provenance">账单净额 ${formatCompact(report.recordedTotal)}${report.archiveTotal ? ` + 历史装备档案 ${formatCompact(report.archiveTotal)}（未重复生成流水）` : " · 装备与购买流水只统计一次"}${report.unknownDateCount ? `；${report.unknownDateCount} 条历史装备缺少日期，仅计入全部范围` : ""}。</p>${report.categories.length ? `<section class="hobby-cost-breakdown"><h3>开销用在哪里</h3>${report.categories.map((row) => `<div class="hobby-category-row"><span>${row.label}<small>${row.count} 笔</small></span><strong>${formatCompact(row.amount)}</strong><div><i style="width:${Math.round(row.amount / max * 100)}%"></i></div></div>`).join("")}</section>` : ""}<section class="hobby-expense-list"><div class="hobby-detail-list-heading"><h3>逐笔开销</h3>${canEdit ? '<button class="link-button" data-hobby-link-existing>关联已有支出</button>' : ''}</div>${report.entries.length ? report.entries.map((row) => `<button class="hobby-expense-row" ${row.logID ? `data-hobby-log="${escapeHTML(row.logID)}"` : `data-hobby-equipment="${escapeHTML(row.possessionID)}"`}><span class="hobby-expense-icon" aria-hidden="true">${row.costType === "equipment" ? "◇" : "↗"}</span><span class="hobby-expense-copy"><strong>${escapeHTML(row.title)}</strong><small>${row.date || "日期待补录"} · ${HOBBY_COST_TYPES[row.costType]} · ${row.source === "ledger" ? escapeHTML(logAccounts(row.item)) : "历史装备档案"}${row.refunded?' · 已扣退款 '+formatMoney(row.refunded):''}</small></span><span class="hobby-expense-value">${formatCompact(row.amount)}<small>${row.source === "ledger" ? "已入账" : "档案补录"}</small></span></button>`).join("") : (hobbySummary(state,hobbyDetailID)?.missingPrices?.length?'<button type="button" class="secondary-button" data-hobby-section-tab="overview">装备金额待核对，去补价</button>':emptyState("这个范围还没有开销", "换一个月份或年份，也可以记下本次活动的费用。"))}</section>`;
}


let hobbyLinkBusy = false;
function openHobbyLink() {
  $("#hobby-link-search").value = "";
  renderHobbyLink();
  $("#hobby-link-dialog").showModal();
  $("#hobby-link-dialog").scrollTop = 0;
}
function renderHobbyLink() {
  const hobby = (state.hobbies || []).find((row) => row.id === hobbyDetailID);
  if (!hobby) return $("#hobby-link-dialog").close();
  $("#hobby-link-title").textContent = `关联到「${hobby.name}」`;
  const query = $("#hobby-link-search").value.trim().toLocaleLowerCase("zh-CN");
  const rows = unassignedHobbySpending(state).filter(({ item }) => [item.title, item.category, logAccounts(item)].join(" ").toLocaleLowerCase("zh-CN").includes(query));
  $("#hobby-link-list").innerHTML = `<p class="data-caption">${rows.length} 笔可关联支出 · 点击一条即可关联</p>` + (rows.length ? rows.map(({ item, date, amount }) => `<button class="hobby-expense-row" data-link-hobby-log="${escapeHTML(item.id)}" ${hobbyLinkBusy ? "disabled" : ""}><span class="hobby-expense-icon" aria-hidden="true">＋</span><span class="hobby-expense-copy"><strong>${escapeHTML(item.title)}</strong><small>${date} · ${escapeHTML(item.category || "其他")} · ${escapeHTML(logAccounts(item))}</small></span><span class="hobby-expense-value">${formatCompact(amount)}<small>关联到此兴趣</small></span></button>`).join("") : emptyState("没有匹配的已有支出", "已归入其他兴趣的记录，可以从账本详情中调整；也可以清除关键词重试。"));
}
// Compare only the selected record. An unrelated entry from a family member
// must not prevent a correction to this one.
async function sendLogChange(id, method, change, expectedLog) {
  const generation=bootGeneration;
  const response=await fetch(`/api/log/${encodeURIComponent(id)}`,{
    method,headers:{'content-type':'application/json'},body:JSON.stringify({...change,expectedLog})
  });
  const payload=await response.json().catch(()=>null);
  if (generation!==bootGeneration) throw new Error('当前账本已变化');
  if (response.status===401) { handleAuthExpired(); throw new Error('登录已过期，请重新登录'); }
  if (!response.ok || !isValidState(payload)) throw Object.assign(
    new Error(payload?.error || '修改未完成，请刷新账本后核对'),{conflict:response.status===409});
  state=payload;
  ledgerUpdates.clearNotice();
}
async function commitLogMetadata(id, patch, expectedLog=logSnapshot(state.logs.find(row=>row.id===id))) {
  if (authUser?.sharedRole==='read') throw new ValidationError('当前为只读账本');
  // The offline queue only replays creates. Never report a successful edit
  // against a cached server ledger that would revert on the next refresh.
  if (!apiAvailable && authUser?.id) throw new ValidationError('账本离线，请恢复连接后再保存修改。');
  if (apiAvailable) await sendLogChange(id,'PATCH',patch,expectedLog);
  else state = updateLogMeta(state, id, patch);
  persistLocal();
}
function showLogConflict(id,error) {
  const detail=$('#detail-body');
  if (!$('#detail-dialog').open) return;
  detail.querySelector('.log-conflict')?.remove();
  const box=document.createElement('div');
  box.className='log-conflict';
  box.setAttribute('role','alert');
  const message=document.createElement('span');
  message.textContent=error.message;
  const button=document.createElement('button');
  button.type='button';
  button.className='link-button';
  button.textContent='查看最新记录';
  button.addEventListener('click',async()=>{
    if ($('#edit-title') && !(await confirmAction({title:'载入最新流水',text:'将放弃本次未保存的修改，保留账本里最新的内容。',confirmLabel:'载入最新流水'}))) return;
    button.disabled=true;
    try {
      await syncChatLedger(undefined,{required:true});
      if (!box.isConnected || !$('#detail-dialog').open) return;
      if (state.logs.some(row=>row.id===id)) openLogDetail(id);
      else { $('#detail-dialog').close(); toast('该记录已移除，账本已刷新'); }
    } catch (e) { message.textContent=e.message; }
    finally {button.disabled=false;}
  });
  box.append(message,button);
  detail.prepend(box);
  button.focus();
}
$("#hobby-link-search").addEventListener("input", renderHobbyLink);
document.addEventListener("click", async (event) => {
  if (event.target.closest("[data-close-hobby-link]")) return $("#hobby-link-dialog").close();
  if (event.target.closest("[data-hobby-link-existing]")) return openHobbyLink();
  const link = event.target.closest("[data-link-hobby-log]");
  if (!link || hobbyLinkBusy) return;
  hobbyLinkBusy = true; renderHobbyLink();
  try { await commitLogMetadata(link.dataset.linkHobbyLog, { hobbyID: hobbyDetailID }); renderAfterMutation(); toast("已关联兴趣，原有金额与账户保持不变"); }
  catch (error) { toast(error.message || "关联失败", "error"); }
  finally { hobbyLinkBusy = false; renderHobbyLink(); }
});
$("#hobby-link-dialog").addEventListener("click", (event) => { if (event.target === event.currentTarget) event.currentTarget.close(); });

function formatBytes(size) {
  if (!Number.isFinite(size) || size <= 0) return "0 KB";
  if (size >= 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(size / 1024))} KB`;
}

const adminCache = { events: [] };

// 深链参数必须在路由把 hash 规范化之前抓下来，否则 ?user= 会被抹掉。
let pendingAdminUser = location.hash.startsWith("#admin?") ? new URLSearchParams(location.hash.split("?")[1]).get("user") : "";
const ADMIN_EVENT_PAGE_SIZE = 20;
let adminEventPage = 1;
let auditRequest=0;
async function loadAdminAudit(){
  if (authUser?.role!=="admin"||!apiAvailable||activeView!=="activity"||activeActivityTab!=="admin") return;
  const owner=authUser.id, request=++auditRequest;
  const params=new URLSearchParams({limit:ADMIN_EVENT_PAGE_SIZE,offset:(adminEventPage-1)*ADMIN_EVENT_PAGE_SIZE,...auditFilter()});
  const table=$("#admin-audit-table");
  table.textContent="正在读取系统审计…";
  try{
    const audit=await adminRequest("/api/admin/audit?"+params);
    if(owner!==authUser?.id||request!==auditRequest)return;
    Object.assign(adminCache,{events:audit.events||[],auditTotal:Number(audit.total)||0});
    renderAdminAudit();
  }catch(error){if(owner===authUser?.id&&request===auditRequest)table.textContent=error.message;}
}


const ADMIN_EVENT_LABELS = {
  login: "登录", logout: "退出登录", login_failed: "登录失败", login_blocked: "登录被拒", registered: "新注册",
  password_changed: "修改密码", profile_updated: "修改资料", session_revoked: "设备下线", sessions_revoked: "全部下线",
  account_deleted: "注销账户", admin_user_updated: "成员设置变更", admin_password_reset: "管理员重置密码",
  admin_sessions_revoked: "管理员强制下线", admin_user_deleted: "管理员删除账号", admin_ledger_copied: "复制账本",
  rate_limited: "触发限流", mfa_challenge: "请求两步验证", mfa_failed: "两步验证失败", totp_setup: "配置验证器",
  totp_enabled: "开启两步验证", totp_disabled: "关闭两步验证", totp_renewed: "更新恢复码",
  storage_replicate: "复制存储数据", storage_sync: "同步存储", storage_schedule: "修改同步计划",
  storage_backend_switched: "切换主存储", integration_token_created: "创建访问令牌", integration_token_revoked: "撤销访问令牌",
  attachment_added: "添加附件", push_subscribed: "订阅推送", snapshot_backfilled: "补录资产快照"
};
const auditEvents = new Map(Object.entries(ADMIN_EVENT_LABELS).map(([code,label]) => [label,code]));
$("#audit-options").innerHTML = [...auditEvents.keys()].map(label => `<option value="${escapeHTML(label)}"></option>`).join("");
function auditFilter() {
  const value = $("#audit-event-filter").value.trim();
  const event = auditEvents.get(value) || value;
  const user = $("#audit-user-filter").value.trim();
  return { ...(event ? {event} : {}), ...(user ? {user} : {}), ...(auditEvents.has(value) ? {exact:"1"} : {}) };
}
$("#audit-query").addEventListener("submit", event => {
  event.preventDefault();
  adminEventPage = 1;
  loadAdminAudit();
});
$("#audit-clear-filter").addEventListener("click", () => {
  $("#audit-query").reset();
  adminEventPage = 1;
  loadAdminAudit();
});
function adminEventLabel(key) { return ADMIN_EVENT_LABELS[key] || key || "未知"; }

const adminConsole = createAdminConsole({
  root: $("#admin-console"), request: adminRequest, getUser: () => authUser,
  getState: () => state, hasPending: () => pendingOperations().length > 0,
  copy: value => clientPlatform.copyText(value), confirm: confirmAction, notify: toast,
  escape: escapeHTML, formatBytes, eventLabel: adminEventLabel,
  postersChanged: () => { if (typeof bumpPosterVersion === "function") bumpPosterVersion(); }
});
function clearAdminData() {
  adminConsole.clear();
  auditRequest++;
  adminEventPage = 1;
  adminCache.events = [];
  adminCache.auditTotal = 0;
  $("#audit-query").reset();
  $("#admin-audit-table").replaceChildren();
}

function renderAdmin() {
  if (activeView !== "admin") return;
  adminConsole.render(apiAvailable, pendingAdminUser);
  if (apiAvailable && authUser) pendingAdminUser = "";
}

function renderAdminAudit(){
  const auditTotal = adminCache.auditTotal || 0;
  const auditPages = Math.max(1, Math.ceil(auditTotal / ADMIN_EVENT_PAGE_SIZE));
  if (adminEventPage > auditPages) adminEventPage = auditPages;
  const pager = auditTotal ? `<div class="admin-pager"><span>共 ${auditTotal} 条 · 第 ${adminEventPage} / ${auditPages} 页</span><div class="admin-pager-buttons"><button class="secondary-button" data-audit-page="prev" ${adminEventPage <= 1 ? "disabled" : ""}>上一页</button><button class="secondary-button" data-audit-page="next" ${adminEventPage >= auditPages ? "disabled" : ""}>下一页</button></div></div>` : "";
  $("#admin-audit-table").innerHTML = adminCache.events.length
    ? `<div class="admin-audit-list">${adminCache.events.map((event) => `<div class="admin-audit-row"><span class="audit-time">${escapeHTML(adminTime(event.at, true))}</span><span class="audit-event ${String(event.event || "").includes("failed") || String(event.event || "").includes("blocked") || String(event.event || "").includes("rate") ? "tone-red" : ""}">${escapeHTML(ADMIN_EVENT_LABELS[event.event] || event.event || "未知")}</span><span class="muted">${escapeHTML([event.by,event.username].filter(Boolean).join(" → ") || event.ip || "—")}</span></div>`).join("")}</div>`
    + pager
    : emptyState("暂无匹配的事件", "可以清除筛选查看全部安全事件。");
}

async function adminRequest(url, { method, body } = {}) {
  const response = await fetch(url, {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (response.status === 401) {
    handleAuthExpired();
    throw new Error("登录已过期");
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(payload?.error || "操作失败");
  return payload;
}

let lastRenderedView = null;

// ===== R2: 账本巡检 =====
function renderLedgerAudit() {
  const host = $("#ledger-audit-panel");
  if (!host) return;
  const report = ledgerAuditReport(state);
  host.innerHTML = `<div class="panel-heading"><div><h3>账本巡检</h3><p>结构性数据问题体检 · ${formatDate(report.checkedAt)}</p></div><button class="asset-action secondary-action" id="rerun-audit">重跑</button></div><div class="audit-issues">${report.issues.map((issue) => `<div class="audit-issue"><i class="${issue.tone}">${issue.tone === "green" ? "✓" : issue.tone === "red" ? "!" : "◷"}</i><div><strong>${escapeHTML(issue.title)}</strong><small>${escapeHTML(issue.note)}</small></div></div>`).join("")}</div>`;
  $("#rerun-audit")?.addEventListener("click", () => { renderLedgerAudit(); toast("巡检已重跑"); });
}

// ===== R3: 标签管理器 =====
const tagManager = $('#tag-manager-dialog');
const tagSearch = $('#tag-manager-search');
function renderTagManager() {
  const tags = allTags(state).filter(tag=>isRecordTag(tag.name));
  const query = tagSearch.value.trim().toLocaleLowerCase('zh-CN');
  const visible = tags.filter(tag=>tag.name.toLocaleLowerCase('zh-CN').includes(query));
  $('#tag-manager-count').textContent = query ? visible.length+' / '+tags.length+' 个' : tags.length+' 个自定义标签';
  $('#tag-merge-list').innerHTML = tags.map(tag=>`<option value="${escapeHTML(tag.name)}"></option>`).join('');
  $('#tag-manager-list').innerHTML = visible.map(tag=>{
    const name = escapeHTML(tag.name);
    return `<div class="tag-management-row">
      <button class="tag-use" type="button" data-filter-by-tag="${name}" aria-label="查看标签 ${name} 的流水">
        <strong>#${name}</strong><small>${tag.count} 笔流水</small>
      </button>
      <input data-tag-rename="${name}" aria-label="${name} 的新名称" list="tag-merge-list" maxlength="24" placeholder="新名称或已有标签" />
      <button type="button" class="text-button" data-tag-rename-go="${name}">保存</button>
      <button type="button" class="text-button danger-text" data-tag-delete="${name}" aria-label="删除标签 ${name}">删除</button>
    </div>`;
  }).join('') || `<p class="muted">${query?'没有匹配的标签':'记账时可以在「标签」中选择或创建标签。'}</p>`;
}
tagSearch.addEventListener('input',renderTagManager);
tagManager.addEventListener('keydown',event=>{
  if (event.key==='Enter' && !event.isComposing && event.target.matches('[data-tag-rename]')) {
    event.preventDefault();
    event.target.closest('.tag-management-row').querySelector('[data-tag-rename-go]').click();
  }
});
tagManager.addEventListener('click',event=>{
  const button = event.target.closest('[data-filter-by-tag]');
  if (!button) return;
  tagManager.close();
  logTagFilter = button.dataset.filterByTag;
  applyLogFilters();
});
function openTagManager() {
  if (authUser?.sharedRole==='read') return;
  tagSearch.value='';
  renderTagManager();
  if (!tagManager.open) tagManager.showModal();
}
async function applyTagChange(name, target) {
  if (target && !isRecordTag(target)) return toast('请输入有效的自定义标签名称','error');
  if (target === name) return toast('请输入不同的标签名','error');
  const tags=allTags(state);
  const count=tags.find(tag=>tag.name===name)?.count || 0;
  const merge = target && tags.some(tag=>tag.name===target);
  const title = !target ? '删除标签' : merge ? '合并标签' : '重命名标签';
  const operation = target ? `「${name}」将${merge?'合并到':'改为'}「${target}」。` : `将移除「${name}」，流水本身会保留。`;
  if (!await confirmAction({title,text:operation+'当前账本共 '+count+' 笔相关流水。',confirmLabel:title,danger:!target||merge})) return;
  try {
    await commitRecord({recordType:'tagChange',from:name,to:target});
    if (logTagFilter===name) logTagFilter=target||'all';
    renderAfterMutation();
    tagSearch.value='';
    renderTagManager();
    toast(target ? `标签已更新为「${target}」` : `已移除标签「${name}」`);
  } catch (error) {
    toast(error.message || '操作失败','error');
  }
}

// ===== R4: 净资产目标 =====
function renderNetWorthGoal(current=totals(state,new Date()).trueNetWorth) {
  const host = $("#goal-slot");
  if (!host) return;
  const goal = state.goal?.netWorth;
  if (!goal || goal <= 0) {
    host.innerHTML = `<button class="link-button" id="set-goal">设定净资产目标</button>`;
    $("#set-goal")?.addEventListener("click", () => { $("#goal-input").value = ""; $("#goal-dialog").showModal(); });
    return;
  }
  const percent = Math.max(0, Math.min(100, Math.round(current / goal * 100)));
  host.innerHTML = `<div class="goal-line"><div class="goal-progress"><span style="width:${percent}%"></span></div><small>${percent}% · ${formatCompact(current)} / ${formatCompact(goal)}</small><button class="link-button" id="edit-goal">调整</button></div>`;
  $("#edit-goal")?.addEventListener("click", () => { $("#goal-input").value = goal; $("#goal-dialog").showModal(); });
}
function currentWorkspaceContext() {
  if(activeView==='phones'&&phoneDirectoryTab==='plans')return {tab:'plans'};
  if(activeView==='digital')return lifeFilters.digital==='all' && viewSetting(preferences,'digital','defaultTab')==='all'?{}:{tab:lifeFilters.digital};
  if (activeView === "notifications") return attentionUI.getContext();
  if (activeView === "calendar") return {month:calendarMonthValue,day:calendarDay,
    detail:$('.calendar-workspace').classList.contains('day-open')?'day':''};
  if(activeView==='review'){const p=reviewSelection;return {period:p.period,...(p.period==='year'?{year:p.year}:p.period==='month'?{month:p.month}:{week:p.week})};}
  if (activeView === "dashboard") return { month: $("#dashboard-month").value };
  if(activeView==='travel')return {trip:travelMapSelection.tripID,day:travelMapSelection.day,visit:travelMapSelection.focusVisit};
  if(activeView==='loans')return {loan:focusedLoanID};
  if(activeView==='network')return networkUI.context();
  if(activeView==='cards-billing')return {section:billingSection,card:billingCardID,installment:billingInstallmentID};
  if (activeView === "logs") return { ...(logDateScope || { month: logMonth }), source: logSource, account:logAccount, plan:logPlan, trip:logTrip,visit:logVisit, flow:logFlow, bucket:logBucket, category:logCategory };
  if (activeView === "assets") return { tab: activeAssetTab, kind:activeAssetTab==="accounts"&&assetFilters.accounts.kind!=="all"?assetFilters.accounts.kind:"", month: activeAssetTab === "security" ? securityMonth : activeAssetTab==="commitments"?planDesk.month||"":"" };
  if(activeView==="settings")return {tab:activeSettingsTab,section:settingsSubpages.get(activeSettingsTab)};
  if (activeView === "about") return { tab: activeAboutTab, doc:activeAboutTab==="manual"?activeManualDoc:undefined, version:activeAboutTab==="changelog"?activeAboutRelease:undefined };
  if (activeView === "activity") return {tab:activeActivityTab,channel:activeActivityChannel,draft:activeActivityDraft};
  if (activeView === "income") return { year: $("#income-year-select").value };
  if (activeView === "budget-annual") return { year: annualBudgetYear };
  if (activeView === "income-monthly") return { month: $("#income-month").value };
  if (activeView === "budget") return { month: $("#budget-month").value };
  if (activeView === "insights") return { mode: statsMode, month: statsMode === "month" ? $("#stats-month").value : "", year: statsMode === "year" ? $("#stats-year").value : "", from: statsMode === "range" ? $("#stats-range-start").value : "", to: statsMode === "range" ? $("#stats-range-end").value : "" };
  return {};
}

let restoringWorkspace = false;
// Keep the exact source only in this history entry. A copied ledger URL never
// carries a name, an arbitrary redirect or another member's navigation state.
const sourceViews=new Set(['budget','budget-annual','calendar','dashboard','insights','review','assets',
  'income','income-monthly','cards-billing','payments','payment-virtual','payment-debit','payment-meal',
  'travel','digital','notifications','hobbies','games']);
function validLedgerOrigin(hash){
  if(typeof hash!=='string'||hash.length>1000||!hash.startsWith('#'))return false;
  const {view,context}=workspaceRoute(hash);
  return sourceViews.has(view)&&workspaceHash(view,context)===hash;
}
// Keep the incoming review or filtered ledger as a browser history entry.
// A shared trip URL can never supply a redirect or override the back button.
function validTripSource(hash){
  return typeof hash==='string'&&hash.length<1001&&/^#(?:logs|review)(?:\?|$)/.test(hash)&&
    (hash==='#logs'||validLedgerOrigin(hash)||workspaceHash('logs',workspaceRoute(hash).context)===hash);
}
function openTripFromSource(id,day,visit){
  if(!state.trips?.some(row=>row.id===id))return toast(localText('行程已移除','Trip removed'),'error');
  const from=workspaceHash(activeView,currentWorkspaceContext());
  history.pushState(validTripSource(from)?{tripSource:from}:null,'',workspaceHash('travel',{trip:id,day,visit}));
  restoreWorkspaceFromLocation();
}
function setTripReturn(){
  const button=$('#travel-content .trip-return'),from=history.state?.tripSource;
  if(!button||!validTripSource(from))return;
  const label=from.startsWith('#logs')?localText('返回账本','Back to ledger'):localText('返回回顾','Back to review');
  button.removeAttribute('data-map-trip');button.dataset.tripSourceBack='';
  button.setAttribute('aria-label',label);
  button.innerHTML=uiIcon('chevron')+escapeHTML(label);
}
document.addEventListener('click',event=>{
  if(!appReady||event.defaultPrevented||event.button||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return;
  const route=event.target.closest('a[data-rv-route]');
  if(route&&activeView==='review'){
    event.preventDefault();return openTripFromSource(workspaceRoute(route.hash).context.trip);
  }
  if(event.target.closest('[data-trip-source-back]')&&activeView==='travel'&&validTripSource(history.state?.tripSource)){
    event.preventDefault();history.back();return;
  }
  if(event.target.closest('#ledger-return')&&activeView==='logs'&&validLedgerOrigin(history.state?.ledgerSource)){
    event.preventDefault();history.back();return;
  }
  const link=event.target.closest('a[href^="#logs"]');
  if(!link||link.target||!sourceViews.has(activeView)||workspaceRoute(link.hash).view!=='logs')return;
  const from=workspaceHash(activeView,currentWorkspaceContext());
  if(!validLedgerOrigin(from))return;
  event.preventDefault();
  history.pushState({ledgerSource:from},'',link.hash);
  restoreWorkspaceFromLocation();
});
function syncWorkspaceRoute() {
  const target = workspaceHash(activeView, currentWorkspaceContext());
  if (target === location.hash) return;
  const previous=workspaceRoute(location.hash);
  const sameView=previous.view===activeView;
  const accountStep=sameView&&activeView==='settings'&&activeSettingsTab==='account'&&(
    previous.context.tab!=='account'||(previous.context.section||'profile')!==settingsSubpages.get('account')
  );
  // Each visit to the route board gets one history entry. Switching days or
  // trips replaces that entry, and returning reuses the original overview.
  if(!restoringWorkspace&&sameView&&activeView==='travel'){
    if(travelMapSelection.tripID&&!previous.context.trip)return history.pushState({fromTripList:true},"",target);
    if(travelMapSelection.tripID&&validTripSource(history.state?.tripSource))return history.replaceState(history.state,'',target);
    if(history.state?.fromTripList){
      if(!travelMapSelection.tripID)return history.back();
      return history.replaceState(history.state,"",target);
    }
  }
  const retained=sameView&&activeView==='logs'&&validLedgerOrigin(history.state?.ledgerSource)
    ?{ledgerSource:history.state.ledgerSource}:null;
  history[restoringWorkspace || (sameView&&!accountStep) ? "replaceState" : "pushState"](retained, "", target);
}

function locationRoute() {
  return workspaceRoute(location.hash,{review:viewSetting(preferences,'review','period'),notifications:viewSetting(preferences,'notifications','period')});
}

function useViewDefaults(view) {
  const read=key=>viewSetting(preferences,view,key);
  if(DESK_VIEWS.includes(view)){
    clearDesk(view);deskFilters[view].order=read('order');
    if(view==='pets')deskFilters.pets.period=read('period');
  }
  if(view==='insights')insightFlow=read('showFlow');
  if(view==='dashboard'){
    showFlow=read('showFlow');
    worthExpanded=false;
    waterMetric=read('metric');waterDays=Number(read('days'))||30;
  }
  if(view==='character')characterUI.reset();
  if(view==='achievements')resetAchievements();
  if(view==='documents')documentFiles.reset();
  const filter=read('defaultFilter');
  if(filter && Object.hasOwn(lifeFilters,view))lifeFilters[view]=filter;
  if(view==='calendar')calendarFilter=filter;
  if(view==='vehicles')garagePeriod=read('defaultPeriod');
  if(view==='travel')travelMapSource=read('mapSource');
  if(view==='loans')focusedLoanID='';
  if(view==='network')networkUI.restore();
  if(view==='cards-billing')billingSection=billingCardID=billingInstallmentID='';
  if(view==='calendar')$(".calendar-workspace").classList.remove("day-open");
  if(view==='progress')progressUI.reset();
  if(view==='games')gamesUI.useDefaultSort();
  if(view==='books')bookshelfUI.reset();
  if(view==='movies'){moviePage=1;movieOrder=read('order');movieTab='library';movieKindFilter='all';movieYearFilter='all';}
  if(view==='hobbies'){hobbySort=read('order');hobbyFilter=filter;hobbySearch='';}
  if(view==='logs')logSort=read('sort');
  if(view==='assets'){
    assetFilters.accounts.sort=read('accountSort');
    assetFilters.possessions.sort=read('inventorySort');
    recurringFilter=read('recurring');
  }
  if(view==='cards-manage')cardPortfolioView.group=read('group');
  if(view==='digital')lifeFilters.digital=read('defaultTab');
  if(view==='phones'){phoneDirectoryTab='numbers';phoneMasked=read('maskNumbers');if(phoneMasked)lifeSearch.phones='';}
  if(view==='review')reviewSelection=suggestedReviewPeriod(read('period'));
  if(view==='notifications')attentionUI.restore({period:read('period')});
}

function defaultView(view){
  return view==='digital'&&viewSetting(preferences,'digital','defaultTab')==='phones'?'phones':view;
}
function applyWorkspaceRoute(route) {
  const fromOtherView=route.view!==activeView;
  if(route.view==='digital'&&!route.context.tab)route={...route,view:defaultView(route.view)};
  if(route.view!==activeView)useViewDefaults(route.view);
  if(route.view==='notifications')attentionUI.restore({period:viewSetting(preferences,'notifications','period'),...route.context});
  activeView = route.view;
  if (activeView === "admin" && location.hash.startsWith("#admin?")) {
    pendingAdminUser = new URLSearchParams(location.hash.split("?")[1]).get("user") || "";
  }
  const context = route.context;
  if(activeView==="phones")phoneDirectoryTab=context.tab||"numbers";
  if(activeView==="digital")lifeFilters.digital=context.tab||viewSetting(preferences,"digital","defaultTab");
  if(activeView==='review'){
    const period=context.period||viewSetting(preferences,'review','period');
    reviewSelection=context[period]?reviewPeriod({...context,period}):suggestedReviewPeriod(period);
  }
  if (activeView === "calendar") {
    const selection=calendarSelection(context.month,context.day);
    calendarMonthValue=selection.month;calendarDay=selection.day;
    // Keep legacy day URLs and desktop layout. A narrow-screen visit from
    // another view should land on the requested day's agenda, not the grid.
    const agenda=context.detail==='day'||Boolean(context.day&&fromOtherView&&($('#workspace').clientWidth||window.innerWidth)<850);
    $('.calendar-workspace').classList.toggle('day-open',agenda);
    if(agenda)calendarFilter='all';
  }
  if (activeView === "assets") { activeAssetTab = context.tab || "accounts"; if(activeAssetTab==="accounts")assetFilters.accounts=defaultAssetFilters("accounts",context.kind); securityMonth = activeAssetTab==="security"?context.month||"":""; if(activeAssetTab==="commitments")planDesk.month=context.month||""; }
  if(activeView==="settings"){
    activeSettingsTab=context.tab||"account";
    if(activeSettingsTab==='account'&&!context.section)settingsSubpages.set('account','profile');
    if(SETTINGS_SUBSECTIONS[activeSettingsTab]?.includes(context.section))settingsSubpages.set(activeSettingsTab,context.section);
  }
  if(activeView==='travel'){travelMapSelection.day=context.day||'';travelMapSelection.focusVisit=context.visit||'';travelMapSelection.tripID=context.trip||'';travelMapSelection.stop=0;travelMapSelection.mapRegion='';}
  if(activeView==='network')networkUI.restore(context);
  if(activeView==='loans'){focusedLoanID=context.loan||'';if(!focusedLoanID)lifeFilters.loans='all';}
  if(activeView==='cards-billing'){billingSection=context.section||'';billingCardID=context.card||'';billingInstallmentID=context.installment||'';}
  if (activeView === "about"){
    activeAboutTab=context.tab||"intro";
    if(activeAboutTab==="manual")activeManualDoc=manualPage(context.doc).id;
    if(activeAboutTab==="changelog"){
      activeAboutRelease=context.version||'';
      $("#about-release-search").value=activeAboutRelease;
      showAllReleases=false;
    }
  }
  if (activeView === "activity") {activeActivityTab=context.tab||"bots";activeActivityChannel=context.channel||"";activeActivityDraft=context.draft||"";}
  const monthInputs = { dashboard: "#dashboard-month", logs: "#log-month-filter", "income-monthly": "#income-month", budget: "#budget-month", insights: "#stats-month" };
  if (context.month && monthInputs[activeView]) $(monthInputs[activeView]).value = context.month;
  if (activeView === "logs"){
    const sameScope=workspaceHash('logs',currentWorkspaceContext())===workspaceHash('logs',context);
    logMonth=context.month||"";
    logFlow=context.flow||'';
    logBucket=context.bucket||'';
    logCategory=context.category||'';
    logAccount=context.account||"";
    logPlan=context.plan||"";
    logTrip=context.trip||"";logVisit=logTrip&&context.visit||"";
    logSource=context.source||"";
    logDateScope=context.from?{from:context.from,to:context.to,days:context.days}:null;
    if (!sameScope || !restoringWorkspace) resetLogFilters(false);
  }
  if (activeView === "income" && context.year) $("#income-year-select").innerHTML = `<option value="${context.year}">${context.year} 年</option>`;
  if (activeView === "budget-annual" && context.year) annualBudgetYear = context.year;
  if (activeView === "insights") {
    statsMode = context.mode || "month";
    if (context.year) $("#stats-year").value = context.year;
    if (context.from) $("#stats-range-start").value = context.from;
    if (context.to) $("#stats-range-end").value = context.to;
  }
}

let lastPopURL='';
function restoreWorkspaceFromLocation(event) {
  // A history traversal and a same-page fragment navigation may each emit
  // popstate followed by hashchange. The first event already restored the
  // whole view, including the selected filters and the current editor.
  if(event?.type==='popstate')lastPopURL=location.href;
  else{
    const repeated=event?.type==='hashchange'&&event.newURL&&event.newURL===lastPopURL;
    lastPopURL='';
    if(repeated)return;
  }
  // One anchor navigation may fire both popstate and hashchange. Keep the
  // newly focused review editor and its selection intact on the second event.
  if(event?.type==='hashchange'&&activeView==='review'&&location.hash===workspaceHash('review',currentWorkspaceContext()))return;
  // The in-page back button already restored the list and its scroll position.
  if(activeView==='travel'&&location.hash==='#travel'&&!travelMapSelection.tripID&&$('#travel-map-summary'))return;
  if (document.querySelector("dialog[open]")) document.querySelectorAll("dialog[open]").forEach((dialog) => dialog.close());
  restoringWorkspace = true;
  try {
    applyWorkspaceRoute(locationRoute());
    renderActiveView();
    renderViewState();
  } finally { restoringWorkspace = false; }
}

function refreshRailBadges(){
  const logCount=$("#nav-log-count");
  if(logCount){
    logCount.hidden=!state.logs.length;
    logCount.textContent=state.logs.length.toLocaleString("zh-CN");
    logCount.title="账本流水总笔数";
  }
  updateNotificationBadge();
}

function renderNavigationState(force=false){
  const selected=navigationSelection(activeView,{tab:activeAssetTab});
  const routeKey=activeView+(activeView==='assets'?':'+activeAssetTab:'');
  const routeChanged=rail.render(selected,routeKey,force);
  if(routeChanged)$$("[data-mobile-category]").forEach(category=>{category.open=category.dataset.mobileCategory===selected.group;});
  $$("[data-mobile-nav-item]").forEach(item=>{const active=item.dataset.mobileNavItem===selected.item;item.classList.toggle('active',active);if(active)item.setAttribute('aria-current','page');else item.removeAttribute('aria-current');});
}

function syncMoneyDisplayControls() {
  const button=$("#workspace-money-style");
  const full = preferences.moneyStyle === "full";
  button.hidden=!["calendar","dashboard","logs","income","income-monthly","insights","budget","budget-annual","assets","investments"].includes(activeView);
  button.querySelector(".money-style-label").textContent = full ? "金额 · 元" : "金额 · 自动";
  button.querySelector(".money-style-symbol").textContent = full ? "元" : "¥";
  button.title = full ? "按金额大小自动使用元或万元" : "统一显示到元和分";
  button.setAttribute("aria-label", full ? "金额显示为元，切换到自动单位" : "金额使用自动单位，切换到元和分");
}

function renderPrimaryAction(){
  let action=authUser?.sharedRole==='read'?null:workspacePrimaryAction(activeView,{tab:activeView==="phones"?phoneDirectoryTab:activeAssetTab});
  if(action&&activeView==='budget-annual')action={...action,label:(state?.annualBudgets||[]).some(r=>String(r.year)===annualBudgetYear)?'编辑目标':'设置目标'};
  if(action&&activeView==='income-monthly'&&reviewFor(state,$('#income-month').value,'salary'))action={...action,label:'核对工资单'};
  if(action&&activeView==='assets'&&activeAssetTab==='security'&&reviewFor(state,securityMonth,'security'))action={...action,label:'核对缴费'};
  const buttons=$$('[data-view-primary]');
  for(const button of buttons){
    if(button.dataset.actionAttr)button.removeAttribute(button.dataset.actionAttr);
    button.hidden=!action;
    if(!action){delete button.dataset.actionAttr;continue;}
    button.dataset.actionAttr=action.attribute;
    button.setAttribute(action.attribute,action.value);
    button.setAttribute('aria-label',action.label);
    button.title=action.label;
    button.querySelector('span').textContent=button.classList.contains('mobile-add')?(action.compact||action.label):action.label;
  }
  $('.mobile-nav').classList.toggle('without-primary-action',!action);
  document.body.toggleAttribute('data-has-view-primary',Boolean(action));
}

function renderViewState() {
  if(activeView!=="settings"||activeSettingsTab!=="account")accountCenter.render(null);
  if(activeView!=="settings"||activeSettingsTab!=="appearance")cancelShortcutRecording();
  monthlyUI.refresh();
  renderPrimaryAction();
  const prefLink=$("#current-view-preferences");
  const prefID=settingsForView(activeView);
  const configurable=activeView!=='calendar'&&VIEW_SETTING_IDS.includes(prefID);
  prefLink.hidden=!configurable;
  if(configurable){
    prefLink.href='#settings?tab=views&section='+prefID;
    prefLink.innerHTML=uiIcon('sliders');
  }
  $('#view-'+activeView)?.toggleAttribute('data-hide-view-summary',viewSetting(preferences,activeView,'showSummary')===false);
  $('#runtime-status').toggleAttribute('data-hide-view-summary',!viewSetting(preferences,'status','showSummary'));
  const optionalPanel={dashboard:'showQuick',payments:'showBalance','cards-billing':'showCalendar','cards-strategy':'showScore'}[activeView];
  if(optionalPanel)$('#view-'+activeView).toggleAttribute('data-hide-optional',!viewSetting(preferences,activeView,optionalPanel));
  syncMoneyDisplayControls();
  if(activeView!=="settings"){cloudPanel.render("");renderAppleInbox(false);connections.render();aiModelSettings.render(false);apiSettings.clear();}
  if(activeView!=="activity"){modelHistory.render(false);chatActivity.render(false);botHistory.render(false);screenshotArchive.render(false);}
  if(activeView==="assistant")renderAssistantWorkspace();
  else financeAssistantUI.render(false);
  $$(".view").forEach((view) => view.classList.toggle("active", view.id === `view-${activeView}`));
  // 助手是固定高度的对话界面：整页不滚动，只有消息区滚动，输入框才能钉在底部。
  document.documentElement.classList.toggle("is-assistant-view", activeView === "assistant");
  const inDailyWorkspace=WORKSPACE_VIEWS[activeView]?.navigation==='home';
  $('#mobile-account-toggle').classList.toggle('active',personalViews.includes(activeView)||activeView==='settings');
  $$('[data-view]').forEach((item) => {
    const active = item.hasAttribute('data-daily-home') ? inDailyWorkspace&&!personalViews.includes(activeView) : item.dataset.view === activeView&&(!item.dataset.assetTarget||item.dataset.assetTarget===activeAssetTab);
    item.classList.toggle("active", active);
    if (item.tagName === "BUTTON") active ? item.setAttribute("aria-current", "page") : item.removeAttribute("aria-current");
  });
  renderNavigationState();
  renderReviewInvitations();
  // 切换视图时重置滚动容器：上个页面的滚动深度不能吃掉新页面的内容。
  const metaContext={tab:activeView==='assets'?activeAssetTab:activeView==='settings'?activeSettingsTab:activeView==='activity'?activeActivityTab:activeAboutTab,
    section:activeView==='settings'?settingsSubpages.get(activeSettingsTab):undefined};
  const sectionKey=workspaceSectionKey(activeView,metaContext);
  if (lastRenderedView !== sectionKey) {
    lastRenderedView = sectionKey;
    $("#page-description").hidden=true;$("#page-help").setAttribute("aria-expanded","false");
    const main = document.querySelector(".main-content");
    if (main) main.scrollTop = 0;
    window.scrollTo({ top: 0 });
  }
  const currentMeta=workspacePage(activeView,metaContext);
  $("#page-title").textContent=currentMeta.title;
  $("#page-eyebrow").textContent=currentMeta.group+(authUser?.sharedRole==='read'?' · 只读':'');
  $("#page-description").textContent = currentMeta.description;
  $("#page-help").title=currentMeta.description;
  const subnav = $("#workspace-subnav");
  const sectionLinks = WORKSPACE_GROUPS[currentMeta.navigation] || [];
  const links = sectionLinks.filter(([view])=>{
    if(view===activeView)return true;
    if(inDailyWorkspace)return personalViews.includes(view)===personalViews.includes(activeView)&&!navItemHidden(view);
    if(currentMeta.navigation==='planning')return !navItemHidden(navigationSelection(view).item);
    return true;
  });
  const activeSection = currentMeta.subnavigation || activeView;
  const inPayments = currentMeta.navigation === 'payments';
  subnav.dataset.navigation = currentMeta.navigation || '';
  subnav.toggleAttribute('data-personal',personalViews.includes(activeView));
  subnav.setAttribute('aria-label', inPayments ? '支付方式页面' : '当前模块页面');
  subnav.hidden = !links.length||((inDailyWorkspace||currentMeta.navigation==='planning')&&links.length===1);
  subnav.innerHTML = links.map(([view,title])=>{
    const selected = view===activeSection;
    const current = selected ? (view===activeView ? 'page' : 'location') : '';
    const back = inPayments && view==='payments' && activeView!=='payments';
    return `<button type="button" data-view="${view}" class="${selected?'active':''}"${current?` aria-current="${current}"`:''}>${back?'<span aria-hidden="true">←</span> ':''}${back?'返回支付总览':title}</button>`;
  }).join('');
  const detailNav = $("#workspace-subnav-detail");
  const detailLinks = WORKSPACE_GROUPS[currentMeta.subnavigation] || [];
  detailNav.hidden = !detailLinks.length;
  detailNav.innerHTML = detailLinks.map(([view,title])=>
    `<button type="button" data-view="${view}"${view===activeView?' class="active" aria-current="page"':''}>${title}</button>`
  ).join('');
  revealActiveTabs();
  const more = $("[data-mobile-more]");
  const dailyEntry=$("#mobile-daily-entry");
  const moreActive=!(inDailyWorkspace&&!dailyEntry.hidden)&&!["logs", "assets"].includes(activeView);
  more.classList.toggle("active", moreActive);
  $("#mobile-account-toggle").classList.toggle("active", ["settings", "about", "activity", "admin"].includes(activeView));
  if (activeView !== "settings") runtimeView.cancel();
  more.setAttribute("aria-current", moreActive ? "page" : "false");
  // The page header owns the introduction; page-level toolbars only hold actions.
  const intro = $(`#view-${activeView} > .section-heading`);
  intro?.classList.add("workspace-actions");
  refreshRailBadges();
  document.body.classList.toggle("is-admin", Boolean(authUser && authUser.role === "admin"));
  if (activeView === "settings") renderSettings();
  if (activeView !== "admin") adminConsole.clear();
  document.title = `${currentMeta.title} · ${PRODUCT.name}`;
  if(activeView!=='documents'&&document.body.dataset.activeView==='documents')documentFiles.leave();
  document.body.dataset.activeView=activeView;
  syncWorkspaceRoute();
  scheduleArrival();
  const installmentAnchor = activeView==='cards-billing' && billingSection==='installments' ? billingInstallmentID||'all' : '';
  if(installmentAnchor && installmentAnchor!==billingAnchorActive)requestAnimationFrame(()=>{
    if(activeView!=='cards-billing'||billingAnchorActive!==installmentAnchor)return;
    const match=[...$$("#installment-list [data-installment-log]")].find(el=>el.dataset.installmentLog===billingInstallmentID);
    (match||$("#installment-list")).scrollIntoView({block:'center'});
    match?.querySelector("summary").focus({preventScroll:true});
  });
  billingAnchorActive=installmentAnchor;
}

const meals=mealCardUI({getState:()=>state,writable:()=>appReady&&authUser?.sharedRole!=='read',commitLog,commitRecord,renderAfterMutation,toast,openLogDialog});
function renderPaymentDirectory(type) {
  const target = $(type ? '#payment-'+type+'-content' : '#payment-overview-content');
  const sameOwner = target.dataset.owner === authUser?.id;
  const query = sameOwner && target.querySelector('[data-payment-filter]')?.value;
  const selected = sameOwner && target.querySelector('[data-pay-type]')?.value;
  const month=sameOwner?target.querySelector('[data-pay-month]')?.value:'';
  target.dataset.owner = authUser?.id || '';
  const options = {writable:authUser?.sharedRole!=='read',themeOf:cardFaceTheme,showBalance:viewSetting(preferences,'payments','showBalance'),sort:viewSetting(preferences,'payments','accountSort')};
  target.innerHTML = type==="meal"?mealCardsHTML(state,options):type ? paymentAccountsHTML(state,type,options.sort,{...options,month}) : paymentOverviewHTML(state,options);
  if(!type)mountCardStack(target.querySelector('[data-card-stack]'),stackCards(state,options));
  const search = target.querySelector('[data-payment-filter]');
  if(search && (query || selected)) {
    search.value = query || '';
    if(selected&&target.querySelector('[data-pay-type]'))target.querySelector('[data-pay-type]').value=selected;
    filterPaymentRows(target);
  }
}
function renderPayments(){ renderPaymentDirectory(); }
function renderPaymentDebit(){ renderPaymentDirectory('debit'); }
function renderPaymentVirtual(){ renderPaymentDirectory('virtual'); }
function renderAssistantWorkspace(){
  financeAssistantUI.render(true);
  $('#assistant-log-shortcut').hidden=!viewSetting(preferences,'assistant','showLogShortcut');
}
$('#activity-delivery-refresh').addEventListener('click',async event=>{
  const button=event.currentTarget;
  button.disabled=true;
  try{await syncChatLedger(undefined,{required:true});}
  catch(error){toast(error.message,'error');}
  finally{button.disabled=false;}
});
function renderActivityWorkspace(){
  const admin=authUser?.role==='admin';
  const needsAdmin=activeActivityTab==='admin'&&!admin;
  const tab=needsAdmin?'bots':activeActivityTab;
  $('[data-activity-tab="admin"]').hidden=!admin;
  $$('[data-activity-tab]').forEach(link=>{
    if(link.dataset.activityTab===tab)link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  });
  $$('[data-activity-panel]').forEach(panel=>{panel.hidden=panel.dataset.activityPanel!==tab;});
  revealTab($('.activity-tabs'));
  chatActivity.render(tab==='entries',activeActivityDraft);
  modelHistory.render(tab==='models');
  botHistory.render(tab==='bots',activeActivityChannel);
  screenshotArchive.render(tab==='screenshots');
  if(tab==='delivery')renderDelivery($('#activity-delivery'),appReady?state.notificationSettings?.deliveryHistory||[]:[]);
  if(tab==='security')loadSecurityEvents();
  if(tab==='admin')loadAdminAudit();
}

function openCharacterEditor({ kind, slot = '', index = -1 } = {}) {
  if(!appReady||authUser?.sharedRole==='read'||document.querySelector('.ch-dialog[open]'))return;
  const character = characterOf(state);
  const isSlot = kind === 'slot';
  const current = isSlot
    ? (character.equipment[slot] || { name: '', note: '' })
    : (character.skills[index] || { name: '', level: 3 });
  const definition=SLOTS.find(row=>row.id===slot);
  const label=isSlot?definition?.label||'装备':'技能';
  const linked=(state.possessions||[]).find(row=>row.id===current.possessionID);
  const options=(state.possessions||[]).filter(item=>possessionValuation(item).owned);
  if(linked&&!options.includes(linked))options.unshift(linked);
  const dialog=document.createElement("dialog");
  dialog.className='ch-dialog';
  dialog.setAttribute('aria-labelledby','character-editor-title');
  dialog.innerHTML=`
    <form class="ch-editor-card">
      <h3 id="character-editor-title">${current.name?'编辑':isSlot?'登记':'添加'}${escapeHTML(label)}</h3>
      ${isSlot ? `<p>如已在实物资产登记，可从列表选择并带入名称。</p><label>关联实物
        <select name="possessionID">
          <option value="">手动填写</option>
          ${options.map(row=>`<option value="${escapeHTML(row.id)}" ${current.possessionID===row.id?'selected':''}>${escapeHTML(row.name)}</option>`).join('')}
        </select>
      </label>` : ''}
      <label>名称<input name="name" maxlength="40" value="${escapeHTML(current.name||'')}" placeholder="${isSlot?escapeHTML(definition?.hint||'装备名称'):'例如 游泳、驾驶'}" required /></label>
      ${isSlot
        ? `<label>备注<input name="note" maxlength="60" value="${escapeHTML(current.note||'')}" placeholder="可选" /></label>`
        : `<label>熟练度<select name="level">${LEVEL_LABELS.slice(1).map((name,i)=>`<option value="${i+1}" ${Number(current.level)===i+1?'selected':''}>${i+1} · ${name}</option>`).join('')}</select></label>`}
      <p class="ch-form-error" role="alert" hidden></p>
      <div class="ch-editor-foot">
        ${current.name ? `<button type="button" class="link-button danger-text" data-ch-remove>${isSlot?'清除装备':'移除技能'}</button>` : ''}
        <button type="button" class="secondary-button" data-ch-close>取消</button>
        <button type="submit" class="primary-button">保存</button>
      </div>
    </form>`;
  const previousFocus=document.activeElement;
  document.body.appendChild(dialog);
  const form=dialog.querySelector('form'),errorLine=form.querySelector('[role="alert"]');
  const trigger=previousFocus?.matches('[data-character-slot],[data-character-skill],[data-character-add-skill]')?previousFocus:null;
  let saving=false;
  const save=async value=>{
    if(saving)return;
    saving=true;
    for(const button of form.querySelectorAll('button'))button.disabled=true;
    errorLine.hidden=true;
    try{
      await commitCharacter({kind,slot,index,value});
      dialog.close();
    }catch(error){
      errorLine.textContent=error.message||'保存失败，请重试。';
      errorLine.hidden=false;
    }finally{
      saving=false;
      for(const button of form.querySelectorAll('button'))button.disabled=false;
    }
  };
  dialog.addEventListener('close',()=>{
    dialog.remove();
    if(trigger?.isConnected)trigger.focus();
    else if(isSlot)document.querySelector(`[data-character-slot="${slot}"]`)?.focus();
    else document.querySelector('[data-character-add-skill]')?.focus();
  },{once:true});
  dialog.addEventListener('cancel',event=>{if(saving)event.preventDefault();});
  form.querySelector('[data-ch-close]').addEventListener('click',()=>dialog.close());
  form.querySelector('[data-ch-remove]')?.addEventListener('click',()=>save(null));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data=new FormData(form),name=String(data.get('name')||'').trim();
    if(!name){errorLine.textContent='请填写名称。';errorLine.hidden=false;return;}
    const possessionID=String(data.get('possessionID')||'');
    save(isSlot?{name,note:String(data.get('note')||'').trim(),...(possessionID?{possessionID}:{})}:
      {name,level:Number(data.get('level'))||1});
  });
  const picker = form.querySelector('select[name=possessionID]');
  const nameInput = form.querySelector('input[name=name]');
  picker?.addEventListener('change', () => {
    const row = (state.possessions || []).find((item) => item.id === picker.value);
    if (row && nameInput) nameInput.value = row.name;
  });
  dialog.showModal();
  nameInput.focus();
}

/** 子技能点亮/熄灭：0 与 3 之间切换，不改其它数据。 */
async function toggleSkillChild(skillIndex, childIndex) {
  const character = characterOf(state);
  const next = {
    equipment: { ...character.equipment },
    skills: character.skills.map((row) => ({ ...row, children: Array.isArray(row.children) ? row.children.map((c) => ({ ...c })) : row.children })),
  };
  const skill = next.skills[skillIndex];
  if (!skill || !Array.isArray(skill.children) || !skill.children[childIndex]) return;
  const child = skill.children[childIndex];
  child.level = child.level > 0 ? 0 : 3;
  try {
    await commitRecord({ recordType: 'character', character: next });
    renderCharacter();
    toast(child.level > 0 ? `已点亮：${child.name}` : `已熄灭：${child.name}`);
  } catch (error) {
    toast(error.message || '保存失败', 'error');
  }
}

async function commitCharacter({ kind, slot, index, value }) {
  const character = characterOf(state);
  if (kind === 'slot') {
    await changeCharacterEquipment(slot,value,character.equipment[slot]||null);
  } else {
    const skills=[...character.skills];
    if(!value?.name)skills.splice(index,1);
    else if(index>=0)skills[index]={...skills[index],...value};
    else skills.push(value);
    await commitRecord({recordType:'character',character:{equipment:character.equipment,skills}});
    toast('已保存');
  }
  renderCharacter();
}

async function changeCharacterEquipment(slot,item,expected){
  await commitRecord({recordType:'character',equipmentChange:{slot,item,expected}});
  toast(item?'装备已更新':'已卸下装备');
}


const hobbyEditor = $("#hobby-editor-dialog");
const hobbyEditorForm = $("#hobby-editor-form");
let hobbyEditorDraft;
let hobbyEditorBusy = false;

function showHobbyEditor(hobby, recordType, title, fields, existing = null) {
  if (!appReady || authUser?.sharedRole === 'read') return false;
  hobbyEditorDraft = { hobbyID: hobby.id, id: existing?.id || newID(), recordType, edit: Boolean(existing), existing };
  $("#hobby-editor-title").textContent = title;
  $("#hobby-editor-context").textContent = hobby.name;
  $("#hobby-editor-fields").innerHTML = fields;
  hobbyEditorForm.querySelector('[type=submit]').textContent=recordType==='hobbyPassUse'?'确认核销':'保存';
  $("#hobby-editor-remove").hidden = !existing;
  $("#hobby-editor-error").textContent = "";
  hobbyEditor.showModal();
  return true;
}

const hobbyField = (name, label, { value = '', type = 'text', attributes = '', span = false } = {}) =>
  `<label${span ? ' class="hobby-span"' : ''}><span>${label}</span><input name="${name}" type="${type}" value="${escapeHTML(value ?? '')}" ${attributes}></label>`;
const hobbyTextArea = (value = '') => `<label class="hobby-span"><span>备注</span><textarea name="note" maxlength="500" rows="2">${escapeHTML(value)}</textarea></label>`;

function openHobbyPassEditor(hobbyID, passID) {
  const hobby = state.hobbies.find((item) => item.id === hobbyID);
  if (!hobby) return;
  const existing = hobbyAccessCards(hobby).find((card) => card.id === passID);
  if (passID && !existing) return;
  const current = existing || { startsAt: financeDay(), purchasedAt: financeDay(), kind: 'count' };
  const { place } = HOBBY_PROFILES[hobbyProfileID(hobby)];
  const availableKinds = existing
    ? Object.fromEntries(Object.entries(HOBBY_CARD_TYPES).filter(([kind]) => (kind === 'count') === (existing.kind === 'count')))
    : HOBBY_CARD_TYPES;
  const fields = `
    <label><span>卡券类型</span><select name="kind">${hobbyOptions(availableKinds, current.kind)}</select></label>
    ${hobbyField('name', '卡券名称', { value: current.name, attributes: 'maxlength="60" required' })}
    ${hobbyField('venue', place, { value: current.venue, attributes: 'maxlength="80"' })}
    ${hobbyField('price', '购卡金额（元）', { value: current.price, type: 'number', attributes: 'min="0" max="1000000000" step="0.01"' })}
    ${hobbyField('purchasedAt', '购买日期', { value: current.purchasedAt, type: 'date' })}
    ${hobbyField('startsAt', '生效日期', { value: current.startsAt || current.purchasedAt, type: 'date' })}
    ${hobbyField('expiresAt', '到期日期（含当天）', { value: current.expiresAt, type: 'date' })}
    ${hobbyField('total', '总次数', { value: current.total, type: 'number', attributes: 'min="1" max="100000" step="1"' })}
    ${hobbyField('used', '已用次数', { value: current.used ?? 0, type: 'number', attributes: 'min="0" max="100000" step="1"' })}
    ${hobbyTextArea(current.note)}
    <p class="hobby-form-note hobby-span">购卡金额用于档案。付款可在「开销」中登记或关联已有流水。</p>`;
  if (!showHobbyEditor(hobby, 'hobbyCard', existing ? '编辑卡券' : '添加卡券', fields, existing)) return;
  const controls = hobbyEditorForm.elements;
  let lastSuggestion = suggestedHobbyCardEnd(controls.startsAt.value, controls.kind.value);
  const sync = (suggest) => {
    const count = controls.kind.value === 'count';
    for (const name of ['total', 'used']) {
      controls[name].disabled = !count;
      controls[name].closest('label').hidden = !count;
    }
    controls.total.required = count;
    controls.startsAt.required = !count;
    controls.expiresAt.required = !count;
    const next = suggestedHobbyCardEnd(controls.startsAt.value, controls.kind.value);
    if (suggest && (!controls.expiresAt.value || controls.expiresAt.value === lastSuggestion)) controls.expiresAt.value = next;
    lastSuggestion = next;
  };
  sync(false);
  controls.kind.onchange = controls.startsAt.onchange = () => sync(true);
  if (existing?.kind === 'count' && state.hobbyPassUses?.some((row) => row.hobbyID === hobbyID && row.passID === passID)) {
    $("#hobby-editor-remove").hidden = true;
  }
}

function openHobbyActivityEditor(hobbyID, activityID) {
  const hobby = state.hobbies.find((item) => item.id === hobbyID);
  if (!hobby) return;
  const existing = hobby.activities?.find((row) => row.id === activityID);
  if (activityID && !existing) return;
  const template = HOBBY_PROFILES[existing?.profile || hobbyProfileID(hobby)];
  const day = financeDay();
  const fields = template.fields.map((field) => {
    const value = existing?.fields?.[field.key];
    if (field.options) return `<label><span>${field.label}</span><select name="${field.key}"><option value="">请选择</option>${hobbyOptions(Object.fromEntries(field.options.map((option) => [option, option])), value)}</select></label>`;
    return hobbyField(field.key, field.unit ? `${field.label}（${field.unit}）` : field.label, {
      value, type: field.max ? 'number' : 'text',
      attributes: field.max ? `min="0" max="${field.max}" step="${field.step || 1}"` : `maxlength="120" placeholder="${escapeHTML(field.placeholder || '')}"`,
    });
  }).join('');
  showHobbyEditor(hobby, 'hobbyActivity', (existing ? '编辑' : '记录') + template.activity,
    hobbyField('date', '活动日期', { value: existing?.date || day, type: 'date', attributes: `required max="${day}"` })
      + fields + hobbyTextArea(existing?.note), existing);
}

function openHobbySkillsEditor(hobbyID) {
  const hobby = state.hobbies.find((item) => item.id === hobbyID);
  if (!hobby) return;
  const current = hobby.skills || [];
  showHobbyEditor(hobby, 'skills', '技能清单',
    `<label class="hobby-span"><span>技能名称</span><textarea name="names" rows="7" placeholder="蛙泳&#10;自由泳&#10;蝶泳">${escapeHTML(current.map((row) => row.name).join('\n'))}</textarea><small>每行一项，最多 12 项。</small></label>`);
}

async function submitHobbyEditor(input, message) {
  if (hobbyEditorBusy || !hobbyEditorDraft) return;
  hobbyEditorBusy = true;
  const actions = hobbyEditorForm.querySelectorAll('.dialog-actions button');
  actions.forEach((button) => { button.disabled = true; });
  $("#hobby-editor-error").textContent = "";
  try {
    await commitRecord(input);
    hobbyEditor.close();
    renderAfterMutation();
    toast(message);
  } catch (error) {
    $("#hobby-editor-error").textContent = error.message || "保存失败，请重试";
  } finally {
    hobbyEditorBusy = false;
    actions.forEach((button) => { button.disabled = false; });
  }
}

hobbyEditor.addEventListener('click', (event) => {
  if (!hobbyEditorBusy && (event.target === hobbyEditor || event.target.closest('[data-hobby-editor-close]'))) hobbyEditor.close();
});
hobbyEditor.addEventListener('cancel', (event) => { if (hobbyEditorBusy) event.preventDefault(); });
hobbyEditorForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const { hobbyID, id, recordType, edit, existing } = hobbyEditorDraft;
  const values = Object.fromEntries(new FormData(hobbyEditorForm));
  if(recordType==='hobbyPassUse'){
    const passID=hobbyEditorDraft.passID,count=Number(values.count);
    return submitHobbyEditor({recordType,id,hobbyID,passID,day:values.day,count},`已核销 ${count} 次`);
  }
  if (recordType === 'skills') {
    const hobby = state.hobbies.find((row) => row.id === hobbyID);
    const levelByName = new Map((hobby?.skills || []).map((row) => [row.name, row.level]));
    const names = [...new Set(values.names.split(/[\n,，、;；]+/).map((row) => row.trim().slice(0, 12)).filter(Boolean))].slice(0, 12);
    return submitHobbyEditor({ recordType: 'hobbySkills', id: hobbyID,
      skills: names.map((name) => ({ name, level: levelByName.get(name) || 0 })) }, '技能清单已保存');
  }
  if (recordType === 'hobbyActivity') {
    const { date, note, ...fields } = values;
    const task = submitHobbyEditor({ recordType, id, hobbyID, edit, date, note, fields }, '活动已保存');
    if (!$("#hobby-detail-dialog").open && activeView === 'hobbies') task.then(() => {
      if (!hobbyEditor.open) openHobbyDetail(hobbyID, 'activities');
    });
    return;
  }
  return submitHobbyEditor({ ...values, recordType, id, hobbyID, edit, expectedUsed: existing?.used || 0 }, '卡券已保存');
});
$("#hobby-editor-remove").addEventListener('click', async () => {
  if (hobbyEditorBusy || !hobbyEditorDraft?.existing) return;
  const { hobbyID, id, recordType, existing } = hobbyEditorDraft;
  const label = recordType === 'hobbyCard' ? '卡券' : '活动';
  if (await confirmAction({ title: `删除这条${label}？`, text: '删除后无法恢复。', confirmLabel: '删除', danger: true })) {
    await submitHobbyEditor({ recordType, id, hobbyID, kind: existing.kind, remove: true }, `${label}已删除`);
  }
});

async function toggleHobbySkill(hobbyID, index) {
  const hobby = state.hobbies.find((item) => item.id === hobbyID);
  const skill = hobby?.skills?.[index];
  if (!skill || authUser?.sharedRole === 'read') return;
  const on = !Number(skill.level);
  try {
    await commitRecord({ recordType: 'hobbySkills', id: hobbyID, skillChange: { name: skill.name, level: on ? 3 : 0 } });
    renderHobbies();
    renderCharacter();
    $$(`[data-hobby-skill]`).find((button) => button.dataset.hobbySkill === `${hobbyID}:${index}`)?.focus({ preventScroll: true });
    toast(on ? `已点亮：${skill.name}` : `已熄灭：${skill.name}`);
  } catch (error) { toast(error.message || '保存失败', 'error'); }
}

function useHobbyPass(hobbyID,passID){
  const hobby=state.hobbies.find(item=>item.id===hobbyID);
  const pass=hobby?.passes?.find(row=>row.id===passID);
  if(!pass||hobbyEditor.open||hobbyEditorBusy)return;
  const left=Number(pass.total)-Number(pass.used||0);
  if(left<=0)return toast('这张卡已经用完','error');
  const min=financeDay(pass.startsAt||pass.purchasedAt||'');
  const end=financeDay(pass.expiresAt||''),today=financeDay();
  const max=end&&end<today?end:today;
  const fields=hobbyField('day','使用日期',{value:max,type:'date',attributes:`required ${min?'min="'+min+'"':''} max="${max}"`})
    +hobbyField('count','使用次数',{value:1,type:'number',attributes:`required min="1" max="${Math.min(100,left)}" step="1"`})
    +'<p class="hobby-span hb-receipt" role="status"></p>';
  if(!showHobbyEditor(hobby,'hobbyPassUse','核销 · '+pass.name,fields))return;
  hobbyEditorDraft.passID=passID;
  const {day,count}=hobbyEditorForm.elements;
  const hint=()=>{
    const used=(state.hobbyPassUses||[]).filter(row=>row.passID===passID&&row.hobbyID===hobbyID&&row.day===day.value)
      .reduce((sum,row)=>sum+Number(row.count),0);
    hobbyEditorForm.querySelector('.hb-receipt').textContent=
      (used?`这天已核销 ${used} 次，请核对是否重复。`:'')+
      `当前剩余 ${left} 次${count.validity.valid?'，本次核销后剩 '+(left-count.valueAsNumber)+' 次':''}。仅扣减次卡，不增加开销或活动次数。`;
  };
  day.oninput=count.oninput=hint;hint();
}

const progressUI = createProgressUI({root:$('#progress-content'),getState:()=>state,calm,layout:()=>viewSetting(preferences,'progress','layout'),weekStart:()=>preferences.weekStart});
let progressEntered = false;
function renderProgress() {
  progressUI.render({enter:!progressEntered});progressEntered=true;
}
setInterval(() => {
  if (activeView !== 'progress') { progressEntered=false; return; }
  if (appReady && !document.hidden && !progressUI.busy()) renderProgress();
}, 60_000);
const {render:renderAchievements,reset:resetAchievements}=createAchievementUI({
  defaultStatus:()=>viewSetting(preferences,'achievements','status'),
  root:$("#achievements-content"),dialog:$("#achievement-dialog"),getState:()=>state,getOwner:()=>scopedKeys().state,
  showNear:()=>viewSetting(preferences,'achievements','showNear')!==false,notify:toast
});

const characterUI=createCharacterUI({root:$("#character-content"),getState:()=>state,getUser:()=>authUser,isReady:()=>appReady,
  defaults:()=>({mode:viewSetting(preferences,'character','mode'),sort:viewSetting(preferences,'character','sort')}),
  changeEquipment:changeCharacterEquipment,editSlot:slot=>openCharacterEditor({kind:'slot',slot}),
  showItem:openInventoryDetail,notify:toast});
function renderCharacter(){characterUI.render();}

const viewRenderers = {"bot-list":botList.mount,progress:renderProgress,achievements:renderAchievements,character:renderCharacter,activity:renderActivityWorkspace,assistant:renderAssistantWorkspace, games:()=>gamesUI.render(), network:renderNetwork, "budget-annual":renderAnnualBudget, insurance:renderInsurance, investments:renderInvestments, documents:renderDocuments, digital:renderDigital, health:renderHealth, medications:renderMedications, loans:renderLoans, vehicles:renderVehicles, pets:renderPets, donations:renderDonations, payments:renderPayments,"payment-debit":renderPaymentDebit,"payment-virtual":renderPaymentVirtual,"payment-meal":()=>renderPaymentDirectory("meal"), movies: renderMovies, books: renderBooks, travel: renderTravel, phones: renderPhones, visions: renderVisions, review: renderReview, calendar: renderCalendar, dashboard: renderDashboard, logs: renderLogs, cards: renderCards, "cards-manage": renderCardManager, "cards-billing": renderCardBilling, "cards-strategy": renderCardStrategy, assets: renderAssets, notifications: renderNotifications, hobbies: renderHobbies, income: renderIncomeAnnual, "income-monthly": renderIncomeHub, insights: renderInsights, budget: renderMonthlyBudget, settings: renderSettings, admin: renderAdmin, about: renderAbout };

// 记住从哪一页来：在同一层级里往后走从右边滑入，往前走从左边滑入。
let arrivedAt='';
const viewOrder=()=>[...new Set([...$$('.sidebar [data-view]')].map(node=>node.dataset.view+'|'+(node.dataset.assetTarget||'')))];
// 切页时状态和内容分两步渲染，等两步都完成、下一帧绘制前再入场。
let arrivalFrame=0;
function scheduleArrival() { if(!arrivalFrame)arrivalFrame=window.requestAnimationFrame(()=>{arrivalFrame=0;animateArrival();}); }
function animateArrival() {
  const key=activeView+'|'+(activeView==='assets'?activeAssetTab:''),section=$('#view-'+activeView);
  if(!appReady||!section)return;
  if(key===arrivedAt)return settle(section);
  const order=viewOrder(),from=order.indexOf(arrivedAt),to=order.indexOf(key);
  arrivedAt=key;
  document.documentElement.style.setProperty('--topbar-end',topbarEnd()+'px');
  settle(section,{entering:true,direction:from<0||to<0?0:Math.sign(to-from)});
  moveNavPill($('.mobile-nav'));
  if(activeView==='calendar'){if(terrain?.data)terrain.replay();else renderTerrain();}
  arriveScene(activeView);
  if(activeView==='dashboard')worth?.replay();
}
function renderActiveView() {
  if(activeView!=='bot-list')botList.unmount();
  if(activeView!=='character')characterUI.hide();
  if (activeView !== "travel") {
    travelMapRequest?.abort();
    travelMapRequest=null;
    travelChart?.destroy();
    travelChart=null;
  }
  if (activeView !== "network") networkUI.leave();
  (viewRenderers[activeView] || renderDashboard)();
  syncTopbarTools();
  revealActiveTabs();
  scheduleArrival();
}

// 仅滚动横向菜单自身，深链接和缩放不会把页面带回顶部。
function revealTab(bar) {
  if (!bar?.clientWidth || bar.scrollWidth<=bar.clientWidth+1) return;
  const selected=bar.querySelector('[aria-current], [aria-pressed="true"], .active');
  if (!selected?.offsetWidth) return;
  const boundary=bar.getBoundingClientRect(), item=selected.getBoundingClientRect();
  if(item.left < boundary.left || item.right > boundary.right)
    bar.scrollLeft+=item.left-boundary.left-(bar.clientWidth-item.width)/2;
}
let tabFrame=0;
function revealActiveTabs() {
  if(tabFrame)return;
  tabFrame=requestAnimationFrame(()=>{
    tabFrame=0;
    for(const bar of $$('#workspace-subnav:not([hidden]), #workspace-subnav-detail:not([hidden]), .view.active .activity-tabs, .view.active .garage-vehicle-list, .view.active #card-portfolio-filters'))revealTab(bar);
  });
}
window.addEventListener('resize',revealActiveTabs);
window.addEventListener('resize',()=>moveNavPill($('.mobile-nav')));
// 收起回顾、切换地形和开合侧栏都能改变格子尺寸，即使视窗没有变化。
function alignCalendarSelection(){
  if(activeView==='calendar'&&!$('.calendar-sheet').classList.contains('has-terrain')){
    glideTo($('#calendar-pick'),$('#calendar-grid [aria-pressed=true]'),true);
  }
}
if(typeof ResizeObserver==='function')new ResizeObserver(alignCalendarSelection).observe($('#calendar-grid'));
else window.addEventListener('resize',alignCalendarSelection);
installScrubbing();
installSegments();
installDepth();
installSheets();

// Move page controls without duplicating their IDs or replacing their handlers.
const workspaceToolRow = window.matchMedia("(min-width: 901px)");
function syncTopbarTools() {
  const slot = $("#topbar-tools");
  const section = document.getElementById("view-" + activeView);
  // The assistant temporarily places its controls inside the main header.
  // 这里不能用带缓存的 $：工具条会被搬走，缓存里的旧节点会让它在下一次被误删。
  const previous = document.querySelector('.workspace-commands > [data-topbar]') || slot.firstElementChild;
  const focused = document.activeElement;
  if (previous && workspaceToolRow.matches && section?.contains(previous.__topbarHome) && !section.querySelector("[data-topbar]")) return;
  if (previous) {
    const home = previous.__topbarHome;
    if (home?.isConnected) home.replaceWith(previous);
    else previous.remove();
    previous.__topbarHome = null;
  }
  const tools = workspaceToolRow.matches && section?.querySelector("[data-topbar]");
  if (tools) {
    const placeholder = document.createComment("workspace-tools-home");
    tools.replaceWith(placeholder);
    tools.__topbarHome = placeholder;
    // 助手页没有二级导航，工具条直接并进主操作行，避免多出一条只有按钮的空行。
    const host = activeView === "assistant" ? document.querySelector(".workspace-commands") : slot;
    (host || slot).append(tools);
  }
  if (previous?.contains(focused) && document.contains(focused)) focused.focus({preventScroll:true});
}
workspaceToolRow.addEventListener("change", syncTopbarTools);

// Mutations only invalidate the visible view plus shared chrome; other views
// re-render lazily when navigated to.
function renderAfterMutation() {
  // A completed payment must immediately disappear from the bell, even offline.
  renewalCheck.refresh();
  policyCheck.refresh();
  paymentReview.update();
  scheduleCheck.update();
  tripCheck.update();
  sourceReview.update();
  receiptCheck.refresh();
  serverPrompts=[];
  renderActiveView();
  if (activeView !== "hobbies" && $("#hobby-detail-dialog").open) renderHobbyDetail();
  renderViewState();
  loadNetWorthSnapshots();
}

function render() {
  if(["games","books","travel","visions"].includes(activeView))renderActiveView();
  renderCalendar();
  renderDashboard();
  renderLogs();
  renderCards();
  renderCardManager();
  renderCardBilling();
  renderCardStrategy();
  renderPayments();renderPaymentDebit();renderPaymentVirtual();
  renderAssets();
  renderNotifications();
  renderHobbies();
  renderInsights();
  renderIncomeHub();
  renderIncomeAnnual();
  renderMonthlyBudget();
  if (activeView === "about") renderAbout();
  // 上面是历史全量清单；再按当前视图兜底渲染一次，
  // 保证深链接直接落地（boot 首屏）时新视图不会白屏。
  renderActiveView();
  renderViewState();
}

function selectOptions(items) {
  return items.map(item=>{
    const original=item.kind&&["creditCard","cash"].includes(item.kind)?paymentAccountLabel(item):item.name;
    const preset=defaultAccountName(item);
    return `<option ${preset?'':'translate="no" '}value="${escapeHTML(item.id)}">${escapeHTML(original)}</option>`;
  }).join("");
}

function populateSelects() {
  const cash = state.accounts.filter(item=>!item.archived&&(item.kind==='cash'||isWalletBalanceAccount(item)));
  $("#log-from-account").innerHTML = selectOptions(cash);
  $("#log-to-account").innerHTML = selectOptions(cash);
  $("#log-credit-account").innerHTML = selectOptions(state.accounts.filter(item=>item.kind==="creditCard"&&!item.archived));
  if (cash.length > 1) $("#log-to-account").value = cash[1].id;
  refreshBenefitOptions();
  $("#log-commitment").innerHTML = state.commitments.filter((item) => item.isActive).map((item) => `<option value="${escapeHTML(item.id)}">${escapeHTML(item.name)} · ${escapeHTML(nativeMoney(item.amount,account(state,item.cashAccountID)))}</option>`).join("");
  $("#log-hobby").innerHTML = `<option value="">不关联兴趣项目</option>${selectOptions(state.hobbies || [])}`;
  $("#record-possession-hobby").innerHTML = `<option value="">不关联兴趣项目</option>${selectOptions(state.hobbies || [])}`;
}

let entryAccounts, entryCategories, entryCategoryShortcuts=[], entryTagCatalog=[], entryTagExpanded=false;
let entryRegion='mainland',shownAccountKind='',showAllEntryAccounts=false;
const paymentGroups={meal:'饭卡',debit:'储蓄卡',virtual:'支付余额',cash:'现金',credit:'信用支付'};
const paymentIcons={meal:'meal',debit:'card',virtual:'wallet',cash:'wallet',credit:'card'};

function renderExpenseAccounts(){
  const {groups}=entryAccounts;
  const current=$("#log-account").value;
  $("#entry-region-switch").innerHTML=Object.keys(ACCOUNT_REGIONS).filter(key=>key==='mainland'||groups[key].length)
    .map(key=>`<button type="button" data-entry-region="${key}" aria-pressed="${key===entryRegion}">${ACCOUNT_REGIONS[key]}</button>`).join('');
  const query=$("#entry-account-search").value.normalize('NFKC').toLowerCase().replace(/\s+/gu,'');
  const matches=groups[entryRegion].filter(a=>[paymentAccountLabel(a),toEnglish(paymentAccountLabel(a)),a.institution,a.bankName,bankCardSuffix(a),accountCurrency(a)]
    .join(' ').normalize('NFKC').toLowerCase().replace(/\s+/gu,'').includes(query));
  const showAll=entryRegion!=='mainland'||showAllEntryAccounts||Boolean(query);
  const daily=matches.filter(a=>dailyPayment(a)||paymentType(a)==='meal');
  const rows=showAll||!daily.length?matches:daily;
  $("#entry-all-accounts").hidden=entryRegion!=='mainland'||Boolean(query)||!daily.length||daily.length===matches.length;
  $("#entry-all-accounts").textContent=showAllEntryAccounts?'只看日常付款':'查看其他付款方式';
  const options=Object.entries(paymentGroups).map(([type,label])=>{
    const accounts=rows.filter(a=>paymentType(a)===type);
    if(!accounts.length)return '';
    return `<section><h3>${label}</h3>${accounts.map(a=>`<button type="button" class="entry-option" data-entry-account="${escapeHTML(a.id)}" aria-pressed="${a.id===current}"><span translate="no">${escapeHTML(accountDisplay(a))}</span><small>${accountCurrency(a)==='CNY'?'':escapeHTML(accountCurrency(a))}</small></button>`).join('')}</section>`;
  }).join('');
  $("#entry-account-results").innerHTML=options||`<p class="entry-empty">${query?'没有匹配的账户':'此地区暂无可用账户'}</p>`;
}
function updateExpenseAccountSummary(){
  const selected=account(state,$("#log-account").value);
  $("#entry-pay-name").textContent=selected?accountDisplay(selected):t('选择付款账户');
  $("#entry-pay-meta").textContent=selected?`付款账户 · ${ACCOUNT_REGIONS[paymentRegion(selected)]} · ${paymentGroups[paymentType(selected)]}`:'付款账户';
  $("#entry-pay-icon").innerHTML=uiIcon(paymentIcons[selected?paymentType(selected):'virtual']||'wallet');
  $("#entry-pay-summary .entry-pay-change").textContent=selected?'更换':'选择';
}
function setExpenseAccount(id){
  const picker=$("#log-account");
  const previous=picker.value;
  picker.value=id||'';
  if(picker.value!==previous&&account(state,picker.value)?.kind!=='creditCard')$("#log-installment-terms").value='';
  updateExpenseAccountSummary();
  const chosen=account(state,picker.value);
  if(chosen&&paymentType(chosen)==='meal'){
    $("#log-transaction-category").value="餐饮";
    updateNewCategory();
  }
  renderExpenseAccounts();
}
function updateAccountOptions(){
  const picker=$("#log-account"),sameKind=shownAccountKind===activeLogKind,previous=sameKind?picker.value:'';
  const expense=activeLogKind==='expense';
  $("#entry-pay-picker").hidden=!expense;
  $("#log-account-label").hidden=expense;
  $("#log-account-label").textContent=activeLogKind==='income'?'收款账户':'账户';
  picker.hidden=expense;
  picker.required=activeLogKind==="income";
  if(expense){
    const preferred=sameKind?previous:entryAccounts.defaultID;
    picker.innerHTML='<option value="">选择付款账户</option>'+selectOptions(Object.values(entryAccounts.groups).flat());
    setExpenseAccount(preferred);
  }else{
    const options=state.accounts.filter(a=>!a.archived&&(
      activeLogKind==='balanceAdjustment'?!isMealCard(a):
      activeLogKind==='fixedAssetPurchase'?ledgerCurrency(a)==='人民币'&&['cash','virtual','debit','credit'].includes(paymentType(a)):
      a.kind==='cash'||isWalletBalanceAccount(a)));
    picker.innerHTML=selectOptions(options);
    if(options.some(a=>a.id===previous))picker.value=previous;
  }
  shownAccountKind=activeLogKind;
}
$("#entry-region-switch").addEventListener("click",event=>{
  const button=event.target.closest('[data-entry-region]');
  if(!button||button.dataset.entryRegion===entryRegion)return;
  entryRegion=button.dataset.entryRegion;
  $("#entry-account-search").value='';
  showAllEntryAccounts=false;
  renderExpenseAccounts();
  $("#entry-region-switch [aria-pressed=true]").focus({preventScroll:true});
});
$("#entry-account-search").addEventListener("input",renderExpenseAccounts);
$("#entry-all-accounts").addEventListener("click",()=>{
  showAllEntryAccounts=!showAllEntryAccounts;renderExpenseAccounts();
});
$("#entry-account-results").addEventListener("click",event=>{
  const button=event.target.closest('[data-entry-account]');
  if(!button)return;
  const leavingMeal=mealPayment();
  setExpenseAccount(button.dataset.entryAccount);
  if(leavingMeal&&!mealPayment()){entryCategoryManual=false;suggestPurpose();}
  $("#entry-pay-picker").open=false;
  $("#entry-pay-summary").focus({preventScroll:true});
  $("#quick-entry-status").hidden=true;
  $("#form-error").textContent='';
  updateFormPreview();
});

function kindAvailability(state, kindId) {
  // A-05: 依赖数据为空的类型不可选，title 提示先去录入。
  if (kindId === "payroll") return ["cmb_debit", "provident", "medical"].every((id) => account(state, id)) ? null : "请先在账户明细配置工资、住房公积金和医保账户";
  if (kindId === "benefitRedemption") return (state.benefits || []).length > 0 ? null : "先在生活权益录入后再核销";
  if (kindId === "commitmentTrigger") return (state.commitments || []).some((c) => c.isActive) ? null : "先在周期收支建立档案";
  if (kindId === "creditRepayment") return state.accounts.some((a) => a.kind === "creditCard") ? null : "先到卡片管理添加信用卡";
  return null;
}

let expandedLogKinds = false;
const LOG_TYPE_LABELS = { balanceAdjustment: "余额校准", fixedAssetPurchase: "购买物品", commitmentTrigger: "周期收支入账", benefitRedemption: "使用权益", payroll: "工资测算入账" };
const selectedEntryTags=()=>$("#log-tags").value.split(',').filter(Boolean);
function renderLogTagChoices(){
  const selected=selectedEntryTags(),query=$("#log-tag-search").value.trim();
  const choices=[...new Set([...selected,...entryTagCatalog])];
  const normalize=value=>value.normalize('NFKC').toLocaleLowerCase();
  const filtered=query?choices.filter(tag=>normalize(tag).includes(normalize(query))||normalize(toEnglish(tag)).includes(normalize(query))):choices;
  const chips=tags=>tags.map(tag=>`<button type="button" class="log-choice-tag ${selected.includes(tag)?'is-selected':''}" data-log-choice-tag="${escapeHTML(tag)}" aria-pressed="${selected.includes(tag)}" translate="no">${escapeHTML(displayTag(tag))}</button>`).join('');
  if(entryTagExpanded&&!query){
    const standard=new Set(Object.values(TAG_GROUPS).flat());
    const groups={'我的标签':choices.filter(tag=>!standard.has(tag)),...TAG_GROUPS};
    $("#log-tag-options").innerHTML=Object.entries(groups).filter(([,tags])=>tags.length)
      .map(([label,tags])=>`<section><h3>${label}</h3><div>${chips(tags)}</div></section>`).join('');
  }else{
    const visible=query?filtered:[...new Set([...selected,...choices.slice(0,5)])];
    $("#log-tag-options").innerHTML=chips(visible);
  }
  $("#log-tag-more").hidden=Boolean(query)||choices.length<=8;
  $("#log-tag-more").textContent=entryTagExpanded?'收起标签':`全部标签（${choices.length}）`;
  $("#log-tag-more").setAttribute('aria-expanded',String(entryTagExpanded));
  $("#log-tag-add").hidden=!query||choices.includes(query)||!isRecordTag(query);
  $("#log-tag-count").textContent=selected.length?selected.length+'/8':'';

  $("#log-tag-message").textContent=query&&!filtered.length?isRecordTag(query)?'没有同名标签，可创建。':'请用文字命名，避免订单号、纯数字或系统标签。':'';
}
function chooseEntryTag(tag,add=false){
  if(!isRecordTag(tag))return;
  const selected=new Set(selectedEntryTags());
  if(tag===AI_SPEND_TAG)selected.delete(AI_SKIP_TAG);
  if(tag===AI_SKIP_TAG)selected.delete(AI_SPEND_TAG);
  if(selected.has(tag)&&!add)selected.delete(tag);
  else if(!selected.has(tag)&&selected.size>=8){$("#log-tag-message").textContent='每笔最多选择 8 个标签';return;}
  else selected.add(tag);
  $("#log-tags").value=[...selected].join(',');
  if(add){entryTagCatalog=[...new Set([...entryTagCatalog,tag])];$("#log-tag-search").value='';}
  renderLogTagChoices();updateEntrySummary();
}
$("#log-tag-options").addEventListener('click',event=>{
  const button=event.target.closest('[data-log-choice-tag]');
  if(!button)return;
  $("#log-tag-search").value="";
  chooseEntryTag(button.dataset.logChoiceTag);
  [...$("#log-tag-options").querySelectorAll('[data-log-choice-tag]')].find(el=>el.dataset.logChoiceTag===button.dataset.logChoiceTag)?.focus({preventScroll:true});
});
$("#log-tag-search").addEventListener('input',renderLogTagChoices);
$("#log-tag-search").addEventListener('keydown',event=>{if(event.key==='Enter'&&!event.isComposing){event.preventDefault();chooseEntryTag(event.target.value.trim(),true);}});
$("#log-tag-more").addEventListener('click',()=>{entryTagExpanded=!entryTagExpanded;renderLogTagChoices();});
$("#log-tag-add").addEventListener('click',()=>{
  chooseEntryTag($("#log-tag-search").value.trim(),true);
  $("#log-tag-search").focus({preventScroll:true});
});
$("#log-plan-payer").addEventListener("change",updateFormPreview);
$("#log-commitment").addEventListener("change",()=>{if(activeLogKind==="commitmentTrigger")$("#log-amount").value=state.commitments.find(c=>c.id===$("#log-commitment").value)?.amount||"";updateFormPreview();});
const entryExisting=$("#entry-existing");
function refreshBenefitOptions(){
  const picker=$('#log-benefit'),selected=picker.value,day=$('#log-date').value||financeDay();
  let first='';
  const options=state.benefits.map(item=>{
    const count=redeemableBenefit(state,item,day);
    if(count>0&&!first)first=item.id;
    const label=count>0?'余 '+count+' 次':item.expiresAt&&financeDay(item.expiresAt)<day?'已过期':'本期用完';
    return `<option value="${escapeHTML(item.id)}" ${count>0?'':'disabled'}>${escapeHTML(item.name)}（${label}）</option>`;
  });
  picker.innerHTML=(!first?'<option value="">所选日期没有可用权益</option>':'')+options.join('');
  if(selected&&Array.from(picker.options).some(option=>option.value===selected)){
    const option=Array.from(picker.options).find(option=>option.value===selected);
    if(option.disabled){
      if(first)picker.insertAdjacentHTML('afterbegin','<option value="">原权益在所选日期不可用，请重新选择</option>');
      picker.value='';
    }else picker.value=selected;
  }else picker.value=first;
}
function renderEntryExisting(){
  const date=$("#log-date").value||financeDay();
  const today=financeDay();
  const recurring=date<=today?upcomingPeriodEntries(state,date):[];
  const benefits=(date<=today?state.benefits||[]:[])
    .map(row=>({row,quantity:redeemableBenefit(state,row,date)})).filter(({quantity})=>quantity>0);
  $("#entry-existing-count").textContent=[recurring.length&&recurring.length+' 项周期收支',benefits.length&&benefits.length+' 项权益'].filter(Boolean).join(' · ');
  const labels={income:'固定收入',fixedCost:'固定支出',debtService:'分期还款'};
  const pending=recurring.map(({row,due})=>`<button type="button" data-entry-recurring="${escapeHTML(row.id)}"><span><strong>${escapeHTML(row.name)}</strong><small>${duplicatePlan(state,row,due)?localText('核对重复安排','Check overlap'):receiptReview(state,row,due)?'待匹配':labels[row.kind]||'周期收支'} · ${escapeHTML(due.slice(5))} 计划</small></span><b>${escapeHTML(nativeMoney(row.amount,account(state,row.cashAccountID)))}</b>${uiIcon('chevron')}</button>`).join('');
  const stock=benefits.map(({row,quantity})=>`<button type="button" data-entry-benefit="${escapeHTML(row.id)}"><span><strong>${escapeHTML(row.name)}</strong><small>可用权益</small></span><b>余 ${escapeHTML(quantity)} 次</b>${uiIcon('chevron')}</button>`).join('');
  $("#entry-existing-list").innerHTML=(pending?`<section><h3>本期可确认</h3>${pending}</section>`:'')+
    (stock?`<section><h3>权益核销</h3>${stock}</section>`:'')||'<p class="entry-empty">所选日期暂无可确认的周期收支或可核销权益。</p>';
}
entryExisting.addEventListener('toggle',()=>{if(entryExisting.open)renderEntryExisting();});
entryExisting.addEventListener('click',event=>{
  const recurring=event.target.closest('[data-entry-recurring]');
  const benefit=event.target.closest('[data-entry-benefit]');
  if(!recurring&&!benefit)return;
  const date=$("#log-date").value||financeDay();
  if(recurring){
    const match=upcomingPeriodEntries(state,date).find(({row})=>row.id===recurring.dataset.entryRecurring);
    if(match&&duplicatePlan(state,match.row,match.due))return scheduleCheck.open(match.row.id);
  }
  openLogDialog(recurring?'commitmentTrigger':'benefitRedemption',{
    date,commitmentID:recurring?.dataset.entryRecurring,benefitID:benefit?.dataset.entryBenefit,amount:benefit?1:undefined
  });
});
let entryStops;
function selectEntryTrip(visitID=''){
  const trip=state.trips?.find(t=>t.id===$('#log-trip').value);
  entryStops=visitOptions($('#log-visit'),trip,visitID);
  $('#log-visit-field').hidden=activeLogKind!=='expense'||!entryStops.options.size;
}
$('#log-trip').addEventListener('change',()=>selectEntryTrip());
function renderKindPicker() {
  renderLogTagChoices();
  $("#log-trip-field").hidden = activeLogKind!=="expense";
  $("#log-visit-field").hidden = activeLogKind!=="expense"||!entryStops?.options.size;
  const primary = ["expense", "income"];
  const option = (item) => {
    const unavailable = kindAvailability(state, item.id);
    return `<button type="button" class="kind-option ${activeLogKind === item.id ? "active" : ""}" data-kind="${item.id}" aria-pressed="${activeLogKind === item.id}" ${unavailable ? `disabled title="${unavailable}"` : ""}>${LOG_TYPE_LABELS[item.id] || item.title}</button>`;
  };
  $("#kind-picker").innerHTML = `<div class="primary-log-types">${primary.map((id) => option(kind(id))).join("")}<button type="button" class="kind-option kind-more ${primary.includes(activeLogKind) ? "" : "active"}" data-more-log-types aria-expanded="${expandedLogKinds}" aria-controls="advanced-log-types">${primary.includes(activeLogKind) ? "其他类型" : LOG_TYPE_LABELS[activeLogKind] || kind(activeLogKind).title} <span aria-hidden="true">⌄</span></button></div><div id="advanced-log-types" class="advanced-log-types" ${expandedLogKinds ? "" : "hidden"}>${LOG_KINDS.filter((item) => !primary.includes(item.id) && item.id !== "purchaseRefund").map(option).join("")}</div>`;
  updateFormFields();
  renderTemplateChips();
  renderRecentAmountChips();

}

function renderRecentAmountChips() {
  const host = $("#recent-amounts");
  if (!host) return;
  host.innerHTML = (preferences.recentAmounts || []).length
    ? (preferences.recentAmounts || []).map((v) => `<button type="button" class="filter" data-recent-amount="${v}">¥${v % 1 === 0 ? v : v.toFixed(2)}</button>`).join("")
    : "";
}

function prepareEntryCatalog(){
  entryCategories=expenseCategoryGroups(state);
  entryCategoryShortcuts=frequentExpenseCategories(state.logs,preferences.recentCategories,entryCategories);
  const all=Object.values(entryCategories).flat();
  $("#log-transaction-category").innerHTML='<option value=""></option>'+all.map(name=>`<option value="${escapeHTML(name)}">${escapeHTML(name)}</option>`).join('')+'<option data-new-category value="">新建分类</option>';
  $("#log-income-category").innerHTML=INCOME_CATEGORIES.map(v=>`<option>${escapeHTML(v)}</option>`).join('');
  entryTagCatalog=recordTagChoices(state.logs);
  entryTagExpanded=false;entryAccounts=expensePaymentChoices(state);
  entryRegion=entryAccounts.groups.mainland.length?'mainland':entryAccounts.groups.overseas.length?'overseas':entryAccounts.groups.unknown.length?'unknown':'mainland';
  showAllEntryAccounts=false;
  shownAccountKind='';
}
function renderEntryCategoryResults(){
  const query=$("#entry-category-search").value.trim();
  const selected=$("#log-transaction-category").value;
  $("#entry-category-results").innerHTML=Object.entries(entryCategories).map(([label,categories])=>{
    const results=categories.filter(name=>matchesExpenseCategory(name,query)||toEnglish(name).toLowerCase().includes(query.trim().toLowerCase()));
    return results.length?`<section><h3>${escapeHTML(label)}</h3><div>${results.map(name=>`<button type="button" class="entry-option" data-entry-category="${escapeHTML(name)}" aria-pressed="${selected===name}">${escapeHTML(name)}</button>`).join('')}</div></section>`:'';
  }).join('')||'<p class="entry-empty">没有匹配的分类</p>';
  $("#entry-create-category").textContent=query&&!Object.values(entryCategories).flat().includes(query)?`新建「${query}」`:'新建分类';
}
function showEntryCategories(open){
  $("#entry-category-panel").hidden=!open;
  if(!open)$("#entry-category-search").value='';
  $("#entry-category-toggle").setAttribute('aria-expanded',String(open));
  if(open){renderEntryCategoryResults();$("#entry-category-search").focus({preventScroll:true});}
}
function updateNewCategory(){
  const select=$("#log-transaction-category");
  const custom=activeLogKind==='expense'&&select.selectedOptions[0]?.hasAttribute('data-new-category');
  $("#entry-new-category-field").hidden=!custom;
  $("#entry-new-category").required=Boolean(custom);
  const options=[...new Set([...(select.value?[select.value]:[]),...entryCategoryShortcuts])].slice(0,4);
  $("#entry-category-shortcuts").innerHTML=options.map(name=>`<button type="button" class="entry-option" data-entry-category="${escapeHTML(name)}" aria-pressed="${select.value===name}">${escapeHTML(name)}</button>`).join('');
}
$("#entry-category-toggle").addEventListener("click",()=>showEntryCategories($("#entry-category-panel").hidden));
$("#entry-category-search").addEventListener("input",renderEntryCategoryResults);
$("#transaction-category-field").addEventListener("click",event=>{
  const button=event.target.closest('[data-entry-category]');
  if(!button)return;
  entryCategoryManual=true;
  $("#log-transaction-category").value=button.dataset.entryCategory;
  refreshEntryName();
  updateNewCategory();
  showEntryCategories(false);
  [...$("#entry-category-shortcuts").querySelectorAll('[data-entry-category]')].find(el=>el.dataset.entryCategory===button.dataset.entryCategory)?.focus({preventScroll:true});
  $("#form-error").textContent='';
});
$("#entry-create-category").addEventListener("click",()=>{
  const query=$("#entry-category-search").value.trim();
  const select=$("#log-transaction-category");
  select.querySelector('[data-new-category]').selected=true;
  $("#entry-new-category").value=Object.values(entryCategories).flat().includes(query)?'':query;
  entryCategoryManual=true;
  showEntryCategories(false);updateNewCategory();refreshEntryName();
  $("#entry-new-category").focus();
});
let entryCategoryManual=false;
const dailyEntry=()=>['expense','income'].includes(activeLogKind);
const entryCategory=()=>activeLogKind==='expense'?($("#entry-new-category").required?$("#entry-new-category").value.trim():$("#log-transaction-category").value):$("#log-income-category").value;
const mealPayment=()=>activeLogKind==='expense'&&isMealCard(account(state,$("#log-account").value));
function finalEntryName(){
  return entryTitle({kind:activeLogKind,title:$("#log-title").value,merchant:$("#log-merchant").value,category:entryCategory(),meal:mealPayment()});
}
function toggleSentence(open){
  $("#quick-entry").hidden=!open;
  $("#show-entry-sentence").setAttribute('aria-expanded',String(open));
  if(open)$("#quick-entry-text").focus();
}
function entryHasSentence(){
  const text=$("#log-title").value;
  return dailyEntry()&&/(?:实付|花了|消费了?|充值|支付了?|付了|到账|收入|支出)\s*[¥￥]?\s*\d|\d(?:\.\d+)?\s*(?:元钱?|块钱?)(?:[，。,\s]|$)/u.test(text);
}
function refreshEntryName(){
  const enabled=dailyEntry(),title=$("#log-title").value.trim(),saved=enabled?finalEntryName():'';
  const summary=$("#entry-saved-name");
  summary.textContent=saved&&saved!==title?'将记为「'+saved+'」':'';
  summary.title=saved;
  const box=$("#entry-title-options");
  const sentence=entryHasSentence();
  $("#entry-split").hidden=!sentence;
  const group=entryCategory();
  const items=enabled&&!sentence&&!mealPayment()?recentEntryTitles(state.logs,{
    kind:activeLogKind,category:((!entryCategoryManual&&title)||group==='其他收入')?'':group,query:title,presetLabel:t}):[];
  box.hidden=!items.length;
  box.innerHTML=items.map(({title,category})=>'<button type="button" data-purpose="'+escapeHTML(title)+'" data-group="'+escapeHTML(category||'')+'">'+escapeHTML(title)+'</button>').join('');
}
function suggestPurpose(group){
  if(!dailyEntry()||mealPayment()||entryCategoryManual)return refreshEntryName();
  const title=$("#log-title").value.trim();
  const merchant=$("#log-merchant").value.trim();
  const inferred=titleCategory(title,activeLogKind)||group||
    (activeLogKind==='expense'&&/^(?:盒马(?:鲜生)?|京东|淘宝|拼多多|天猫|山姆|超市|永辉超市|便利店)$/u.test(merchant)?'购物':'');
  const category=$(activeLogKind==='expense'?'#log-transaction-category':'#log-income-category');
  category.value=inferred&&[...category.options].some(o=>o.value===inferred)?inferred:activeLogKind==='income'?'其他收入':'';
  updateNewCategory();
  refreshEntryName();
}
$("#entry-title-options").addEventListener('click',event=>{
  const button=event.target.closest('[data-purpose]');
  if(!button)return;
  $("#log-title").value=button.dataset.purpose;
  suggestPurpose(button.dataset.group);
  $("#form-error").textContent='';
});
$("#log-title").addEventListener('input',()=>{suggestPurpose();$("#form-error").textContent='';});
$("#log-merchant").addEventListener('input',()=>{$("#log-merchant").dataset.custom='1';
  if(!$("#log-title").value.trim())suggestPurpose();else refreshEntryName();});
$("#log-income-category").addEventListener('change',()=>{entryCategoryManual=true;refreshEntryName();});
$("#entry-new-category").addEventListener('input',refreshEntryName);
$("#show-entry-sentence").addEventListener('click',()=>toggleSentence($("#quick-entry").hidden));
$("#entry-split").addEventListener('click',()=>{
  $("#quick-entry-text").value=$("#log-title").value;
  toggleSentence(true);applyQuickEntry();
});
function updateEntrySummary(){
  refreshEntryName();
  const parts=[$("#log-note").value.trim()&&dailyEntry()?"有备注":""];
  if($("#log-trip").value&&activeLogKind==='expense')parts.push(entryStops?.options.get($('#log-visit').value)?.visit.name||localText('已关联旅行','Trip linked'));
  if($("#log-hobby").value&&!$("#hobby-field").hidden)parts.push('已关联兴趣');

  $("#entry-details-summary").textContent=parts.filter(Boolean).join(' · ');
}

function renderTemplateChips() {
  const container = $("#template-chips");
  if (!container) return;
  const templates = logTemplates();
  container.innerHTML = templates.length
    ? `<small>模板：</small>${templates.map((template, index) => `<button type="button" class="filter" data-use-template="${index}">${escapeHTML(template.title || "模板")}</button>`).join("")}<button type="button" class="filter" data-save-template>存为模板</button>`
    : `<button type="button" class="filter" data-save-template>＋ 存为模板</button>`;
}

$("#recent-amounts").addEventListener("click", (event) => {
  const chip = event.target.closest("[data-recent-amount]");
  if (chip) { $("#log-amount").value = chip.dataset.recentAmount; updateFormPreview(); }
});
$("#template-chips").addEventListener("click", (event) => {
  const use = event.target.closest("[data-use-template]");
  if (use) { const templates = logTemplates(); fillLogFromTemplate(templates[Number(use.dataset.useTemplate)] || {}); return; }
  if (event.target.closest("[data-save-template]")) {
    const templates = logTemplates();
    templates.unshift({ kind: activeLogKind,
      accountID:$('#account-field').hidden?undefined:$('#log-account').value,
      cardInstallmentTerms:$('#log-installment-terms').disabled?undefined:Number($('#log-installment-terms').value)||undefined,
      fromAccountID:$('#from-account-field').hidden?undefined:$('#log-from-account').value,
      toAccountID:activeLogKind==='transfer'?$('#log-to-account').value:undefined,
      creditAccountID:activeLogKind==='creditRepayment'?$('#log-credit-account').value:undefined,
      category:dailyEntry()?entryCategory():undefined, merchant:dailyEntry()?$("#log-merchant").value.trim():"", memo:dailyEntry()?$("#log-note").value.trim():"", title: $("#log-title").value.trim(), amount: $("#log-amount").value, tags: String($("#log-tags").value || "").split(",").map((tag) => tag.trim()).filter(Boolean) });
    saveLogTemplates(templates.filter((template) => template.title || template.amount));
    renderTemplateChips();
    toast("已存为记账模板");
  }
});

const evalAmountExpression = evaluateAmountExpression;

function accountCurrency(item) {
  const currency = item?.currency || "人民币";
  const code = { 人民币: "CNY", 美元: "USD", 港币: "HKD", 欧元: "EUR", 日元: "JPY", 英镑: "GBP" }[currency] || currency;
  return /^[A-Z]{3}$/.test(code) ? code : "CNY";
}
function nativeMoney(value, item) {
  return new Intl.NumberFormat("zh-CN", { style: "currency", currency: accountCurrency(item) }).format(value);
}

$('#credit-installment-field').innerHTML=termPicker('log');
bindTerms($('#credit-installment-field'),updateFormPreview);
let autoRepayment=false;
function repaymentCard(){
  return creditCardSnapshots(state).find(row=>row.id===$('#log-credit-account').value);
}
function prefillRepayment(){
  const card=repaymentCard();
  const amount=card?.statement.dueAmount;
  $('#log-amount').value=amount>0&&card.balance>0?Math.min(amount,card.balance).toFixed(2):'';
  autoRepayment=true;
  const from=$('#log-from-account');
  const choices=[...from.options].filter(o=>ledgerCurrency(account(state,o.value))===ledgerCurrency(card));
  if(card&&!choices.some(o=>o.value===from.value))from.value=choices[0]?.value||'';
}
$('#repay-options').addEventListener('click',event=>{
  const button=event.target.closest('[data-repay-amount]');
  if(!button)return;
  $('#log-amount').value=Number(button.dataset.repayAmount).toFixed(2);
  autoRepayment=false;
  updateFormPreview();
  $('#repay-options [aria-pressed=true]')?.focus({preventScroll:true});
});
$('#log-credit-account').addEventListener('change',()=>{
  if(autoRepayment||!$('#log-amount').value)prefillRepayment();
  $('#form-error').textContent='';
});
function showRepaymentPreview(source,amount){
  const card=repaymentCard();
  const target=$('#repay-options');
  target.innerHTML=repaymentOptions(card).map(([label,n])=>`<button type="button" data-repay-amount="${n}" aria-pressed="${amount===n}"><small>${label}</small>${escapeHTML(nativeAmount(n,card.currency))}</button>`).join('');
  target.hidden=!target.childElementCount;
  const money=n=>nativeAmount(roundMoney(n),card?.currency);
  const balance=source&&currentBalance(state,source.id);
  $('#entry-preview').textContent=!card?'请先在支付方式添加信用卡':!source||ledgerCurrency(card)!==ledgerCurrency(source)?'请选择与信用卡同币种的还款账户':
    !card.balance?'这张卡没有待还金额':amount>card.balance?'超过全部待还金额，请核对金额和卡片':
    amount>0?'还款后 · 账户余额 '+money(balance-amount)+' · 信用卡待还 '+money(card.balance-amount)+
      (card.statement.configured&&amount>card.statement.dueAmount?'（含提前还款）':'')+' · 不计支出':
    !card.statement.configured?'账期未设置，请按银行账单填写':!card.statement.dueAmount?'本期无须还款，全部待还包含未出账消费':'按实际还款额登记，不计支出';
}
function updateFormPreview() {
  if(activeLogKind==='commitmentTrigger'){
    const row=state.commitments.find(c=>c.id===$("#log-commitment").value);
    $("#log-dialog-title").textContent=row?.kind==='income'?'确认固定收入':row?.kind==='debtService'?'确认分期还款':'确认固定支出';
    $("#log-title").placeholder=row?.name||"留空使用计划名称";
    $("#hobby-field").hidden=row?.kind==='income'||!state.hobbies?.length;
    const payer=$('#log-plan-payer'),base=account(state,row?.cashAccountID);
    const show=Boolean(base&&row.kind!=='income');
    $('#plan-payer-field').hidden=!show;
    payer.disabled=!show;
    if(show&&payer.dataset.plan!==row.id){
      payer.dataset.plan=row.id;
      payer.replaceChildren(new Option(paymentAccountLabel(base)+' · 计划账户',''));
      for(const item of state.accounts){
        if(item.id!==base.id&&!item.archived&&ledgerCurrency(item)===ledgerCurrency(base)
            &&(item.kind==='cash'||isWalletBalanceAccount(item)))payer.add(new Option(paymentAccountLabel(item),item.id));
      }
      payer.value='';
    }
  }else{
    $('#plan-payer-field').hidden=true;
    $('#log-plan-payer').disabled=true;
  }
  const rawAmount = $("#log-amount").value.trim();
  const amount = evalAmountExpression(rawAmount) || 0;
  const selectedAccount = account(state, $("#log-account").value);
  const allowInstallments=['expense','fixedAssetPurchase'].includes(activeLogKind)&&selectedAccount?.kind==='creditCard';
  $("#credit-installment-field").hidden=!allowInstallments;
  updateTerms($('#credit-installment-field'),allowInstallments?selectedAccount:null,amount,Date.parse($('#log-date').value+'T09:00:00+08:00'));
  $('#repay-options').hidden=true;
  updateEntrySummary();
  const plan=activeLogKind==='commitmentTrigger'?state.commitments.find(c=>c.id===$('#log-commitment').value):null;
  const actualPayer=plan&&plan.kind!=='income'&&$('#log-plan-payer').value;
  const amountAccount = plan?account(state,actualPayer||plan.cashAccountID):["transfer", "creditRepayment"].includes(activeLogKind) ? account(state, $("#log-from-account").value) : selectedAccount;
  const monetary = !["benefitRedemption", "payroll"].includes(activeLogKind);
  $("#amount-prefix").textContent = activeLogKind === "benefitRedemption" ? "×" : monetary && accountCurrency(amountAccount) !== "CNY" ? accountCurrency(amountAccount) : "¥";
  const showAmount = (value) => activeLogKind === "benefitRedemption" ? `${value} 次` : nativeMoney(value, monetary ? amountAccount : null);
  const occurredAt = new Date(entryMoment($("#log-date").value||financeDay(),activeLogKind));

  if(plan){
    const action=plan.kind==='income'?'入账':'付款';
    $('#entry-preview').textContent=`${amountAccount?paymentAccountLabel(amountAccount):'未设置账户'} · ${action} ${showAmount(amount)}`+
      (actualPayer||amount!==plan.amount?'。本次调整不改变后续计划。':'');
    return;
  }
  const selected = activeLogKind === "benefitRedemption" ? $("#log-benefit").selectedOptions[0]?.textContent
      : activeLogKind === "commitmentTrigger" ? $("#log-commitment").selectedOptions[0]?.textContent
        : activeLogKind === "payroll" ? "现金 + 公积金 + 医保自动拆分" : accountName($("#log-account").value);
  const direction = activeLogKind === "payroll" ? "增加" : activeLogKind === "benefitRedemption" ? "库存减少" : "按承诺规则生成";
  if(activeLogKind==='creditRepayment')return showRepaymentPreview(amountAccount,amount);
  if(activeLogKind==='transfer'){
    const to=account(state,$('#log-to-account').value);
    $('#entry-preview').textContent=!amountAccount||!to?'请先准备两个在用账户':to.id===amountAccount.id?'转入账户和转出账户不能相同':
      ledgerCurrency(to)!==ledgerCurrency(amountAccount)?'请选择同币种的转出和转入账户':amount>0?
      '转出后 '+showAmount(currentBalance(state,amountAccount.id)-amount)+' · 转入后 '+showAmount(currentBalance(state,to.id)+amount)+' · 不计收支':'转账只改变账户余额，不计收支';
    return;
  }
  if (activeLogKind === "balanceAdjustment") {
    const bookBalance=selectedAccount?currentBalanceAt(state,selectedAccount.id,occurredAt):null;
    const adjustment = bookBalance === null || rawAmount === "" ? null : amount - bookBalance;
    $("#entry-preview").innerHTML = adjustment === null
      ? `<strong>预计影响：</strong>${escapeHTML(selected || "等待选择")} · 输入实际余额后生成校准差额，不计入收支`
      : `<strong>预计影响：</strong>${escapeHTML(selected || "等待选择")} · ${showAmount(bookBalance)} → ${showAmount(amount)}（差额 ${adjustment > 0 ? "+" : ""}${showAmount(adjustment)}）`;
    $("#account-hint").textContent = selectedAccount ? `该日账面余额 ${showAmount(bookBalance)}` : "";
    return;
  }
  if(activeLogKind==='expense'){
    const meal=selectedAccount&&paymentType(selectedAccount)==='meal';
    $("#transaction-category-field").hidden=Boolean(meal);
    if(meal){
      const {available}=mealCardSummary(state,selectedAccount);
      $("#log-transaction-category").value='餐饮';updateNewCategory();
      $("#account-hint").textContent='餐饮 · 可用 '+showAmount(available)+'（不含押金）';
      $("#entry-preview").textContent=amount>available?'余额不足，请先充值':amount?'本次用餐后剩余 '+showAmount(available-amount):'';
      return;
    }
    $('#entry-preview').textContent=previewPurchase(selectedAccount,amount);
    $("#account-hint").textContent=!selectedAccount&&!entryAccounts.groups[entryRegion].length?'可切换地区，或在支付方式中添加账户。':'';
    return;
  }
  if(activeLogKind==='fixedAssetPurchase'||activeLogKind==='income'){
    $('#entry-preview').textContent=previewPurchase(selectedAccount,amount);
    $('#account-hint').textContent='';
    return;
  }
  $("#entry-preview").innerHTML = `<strong>预计影响：</strong>${escapeHTML(selected || "等待选择")} · ${direction}${amount > 0 && activeLogKind !== "commitmentTrigger" ? ` ${showAmount(amount)}` : ""}`;
  $("#account-hint").textContent = selectedAccount ? `当前余额 ${nativeMoney(currentBalance(state, selectedAccount.id), selectedAccount)}` : "";
}

function previewPurchase(target,amount){
  if(!target||amount<=0)return '';
  const before=currentBalance(state,target.id),credit=target.kind==='creditCard';
  const after=roundMoney(before+(credit||activeLogKind==='income'?amount:-amount));
  const label=value=>t(credit?(value<0?'溢缴款':'总待还'):'余额')+' '+nativeAmount(credit?Math.abs(value):value,target.currency);
  return label(before)+' → '+label(after);
}

function updateFormFields() {
  const transfer = activeLogKind === "transfer";
  const repayment = activeLogKind === "creditRepayment";
  $("#amount-field").hidden = false;
  if(activeLogKind==="commitmentTrigger")$("#log-amount").value=state.commitments.find(c=>c.id===$("#log-commitment").value)?.amount||"";
  $("#account-field").hidden = transfer || repayment || ["commitmentTrigger", "payroll", "benefitRedemption"].includes(activeLogKind);
  $("#from-account-field").hidden = !transfer && !repayment;
  $("#to-account-field").hidden = !transfer;
  $("#credit-account-field").hidden = !repayment;
  $("#from-account-label").textContent = repayment ? "还款账户" : "转出账户";
  $("#benefit-field").hidden = activeLogKind !== "benefitRedemption";
  $("#category-field").hidden = activeLogKind !== "fixedAssetPurchase";
  $("#commitment-field").hidden = activeLogKind !== "commitmentTrigger";
  $("#hobby-field").hidden = !(state.hobbies || []).length || !["expense", "fixedAssetPurchase", "commitmentTrigger"].includes(activeLogKind);
  $("#log-hobby").required = hobbyEntryRequired && activeLogKind === "expense";
  $("#hobby-field small").textContent = $("#log-hobby").required ? "请选择兴趣，这笔支出将自动计入该项目" : "把这笔费用归入一个兴趣项目";
  $("#hobby-cost-type-field").hidden = activeLogKind !== "expense" || !$("#log-hobby").value;
  $("#transaction-category-field").hidden = activeLogKind !== "expense";
  $("#income-category-field").hidden = activeLogKind !== "income";
  if(activeLogKind!=="income")$("#income-entry-context").hidden=true;
  ["#payroll-social-field", "#payroll-fund-field", "#payroll-medical-field", "#payroll-special-field"].forEach((selector) => { $(selector).hidden = activeLogKind !== "payroll"; $(selector).querySelector("input").required = activeLogKind === "payroll"; });
  $("#payroll-entry-note").hidden = activeLogKind !== "payroll";
  $("#log-dialog-title").textContent = activeLogKind === "expense" ? "记录支出" : activeLogKind === "income" ? "记录收入" : LOG_TYPE_LABELS[activeLogKind] || kind(activeLogKind).title;
  const placeholders = { expense: "商户或用途", income: "收入来源", transfer: "转账备注", creditRepayment: "还款备注", balanceAdjustment: "例如：月末对账", benefitRedemption: "核销场景", fixedAssetPurchase: "物品名称", commitmentTrigger: "留空使用计划名称", payroll: "薪资备注" };
  $("#log-title").placeholder = placeholders[activeLogKind] || "标题";
  $("#log-amount").placeholder = activeLogKind === "benefitRedemption" ? "1" : "0.00";
  $("#amount-label").textContent = activeLogKind === "balanceAdjustment" ? "核对后的实际余额" : activeLogKind === "payroll" ? "税前月薪" : activeLogKind === "benefitRedemption" ? "核销数量" : "金额";
  $("#amount-prefix").textContent = activeLogKind === "benefitRedemption" ? "×" : "¥";
  $("#submit-log").textContent = activeLogKind === "balanceAdjustment" ? "保存账户余额" : activeLogKind === "commitmentTrigger" ? "确认入账" : "保存记录";
  updateNewCategory();
  $("#log-amount").required=activeLogKind!=='commitmentTrigger';
  entryExisting.hidden=!["expense","income"].includes(activeLogKind);
  $("#log-benefit").required=activeLogKind==="benefitRedemption";
  if(activeLogKind==="benefitRedemption")refreshBenefitOptions();
  if(activeLogKind!=='expense')showEntryCategories(false);
  const standard=dailyEntry();
  $("#entry-title-label").textContent=activeLogKind==='income'?'收入来源':activeLogKind==='expense'?'用途':'名称';
  $("#entry-merchant-label").textContent=activeLogKind==='income'?'付款方':'商户';
  $("#entry-parties").innerHTML=standard?entryParties(state.logs,activeLogKind).map(value=>'<option value="'+escapeHTML(value)+'"></option>').join(''):'';
  if(standard)$("#log-title").placeholder=activeLogKind==='income'?'如工资、兼职报酬':'如午餐、鞋垫、会员续费';
  $("#entry-merchant-field").hidden=$("#entry-note-field").hidden=!standard;
  $("#show-entry-sentence").hidden=!standard;
  if(!standard){toggleSentence(false);$("#quick-entry-status").hidden=true;}
  updateAccountOptions();
  updateFormPreview();
}

function openLogDialog(requestedKind = "expense", preset = {}) {
  if (!appReady) return toast("账本尚未载入，请先重试连接", "error");
  if (authUser?.sharedRole==='read') return toast('当前为只读账本','error');
  if(requestedKind==='commitmentTrigger'&&preset.commitmentID){
    const row=state.commitments.find(r=>r.id===preset.commitmentID),date=preset.date||financeDay();
    if(row&&(row.billingDelegate||duplicatePlan(state,row,date)))return scheduleCheck.open(row.id);
    if(row&&receiptReview(state,row,date))return receiptCheck.open(row.id,date);
  }
  activeLogKind = requestedKind;
  hobbyEntryRequired = Boolean(preset.requireHobby);
  expandedLogKinds = false;
  $("#log-form").reset();
  delete $('#log-plan-payer').dataset.plan;
  autoRepayment=false;
  delete $('#credit-installment-field [data-term-picker]').dataset.custom;
  delete $("#log-merchant").dataset.custom;
  entryCategoryManual=false;
  $("#log-dialog").scrollTop=0;
  $("#log-tags").value="";
  prepareEntryCatalog();
  showEntryCategories(false);
  $("#entry-pay-picker").open=false;

  $("#entry-details").open=Boolean(preset.tripID||preset.hobbyID||preset.requireHobby);
  $("#entry-tools").open=false;
  entryExisting.open=false;
  $("#quick-entry-text").value = "";
  delete $("#quick-entry-text").dataset.example;
  toggleSentence(false);
  $("#quick-entry-error").textContent = "";
  $("#quick-entry-status").hidden = true;
  populateSelects();
  $("#log-trip").innerHTML = `<option value="">不关联旅行</option>`+(state.trips||[]).filter(t=>!["archived","cancelled"].includes(t.status)).map(t=>`<option value="${escapeHTML(t.id)}">${escapeHTML(t.title)}</option>`).join("");
  if(preset.tripID)$("#log-trip").value=preset.tripID;
  selectEntryTrip(preset.visitID||'');
  const selectedDay = activeView === 'calendar' ? calendarDay : activeView === 'logs' ? ledgerDay() : '';
  $("#log-date").value = preset.date ?? (selectedDay || localDateValue());
  $("#log-date").dataset.exampleDate = $("#log-date").value;
  $("#income-entry-context").hidden=true;
  $("#form-error").textContent = "";
  renderKindPicker();
  if (activeView==='logs' && logAccount && activeLogKind==='expense' && !preset.accountID) {
    const selected = account(state,logAccount);
    if (selected && [...$('#log-account').options].some(option=>option.value===logAccount)) {
      entryRegion = paymentRegion(selected);
      setExpenseAccount(logAccount);
    }
  }
  if(preset.accountID){
    const target=account(state,preset.accountID);
    if(activeLogKind==='expense'){
      if(target&&!target.archived)entryRegion=paymentRegion(target);
      if(target?.kind==='creditCard')showAllEntryAccounts=true;
      setExpenseAccount(preset.accountID);
    }else $('#log-account').value=preset.accountID;
  }
  if (preset.calibrateID && activeLogKind==="balanceAdjustment"){
    $("#log-account").value=preset.calibrateID;
    if(!$("#log-account").value)return toast("账户不可用，请重新选择","error");
  }
  if(preset.commitmentID){
    $("#log-commitment").value=preset.commitmentID;
    $("#log-amount").value=state.commitments.find(row=>row.id===preset.commitmentID)?.amount||"";
  }
  if(preset.benefitID)$("#log-benefit").value=preset.benefitID;
  if (preset.creditAccountID) $("#log-credit-account").value = preset.creditAccountID;
  if(activeLogKind==='creditRepayment'&&preset.amount===undefined)prefillRepayment();
  if(preset.cardInstallmentTerms&&account(state,$('#log-account').value)?.kind==='creditCard')$('#log-installment-terms').value=preset.cardInstallmentTerms;
  if (preset.fromAccountID) $("#log-from-account").value = preset.fromAccountID;
  if (preset.toAccountID) $("#log-to-account").value = preset.toAccountID;
  if(activeLogKind==='transfer'&&preset.fromAccountID&&!preset.toAccountID){
    const to=$("#log-to-account");
    if(to.value===preset.fromAccountID)to.value=[...to.options].find(o=>o.value!==preset.fromAccountID)?.value||'';
  }
  if (preset.category&&activeLogKind==='fixedAssetPurchase')$('#log-category').value=preset.category;
  if([['accountID','account'],['fromAccountID','from-account'],['toAccountID','to-account'],['creditAccountID','credit-account']].some(([key,field])=>preset[key]&&!$('#log-'+field).value)){
    $('#form-error').textContent='原账户已停用或不适用，请重新选择账户';
    if(activeLogKind==='expense')$('#entry-pay-picker').open=true;
  }
  if (preset.amount !== undefined) $("#log-amount").value = preset.amount;
  if (preset.title){$("#log-title").value = preset.title;suggestPurpose();}
  if (preset.hobbyID) { $("#log-hobby").value = preset.hobbyID; $("#log-dialog-title").textContent = `记录${(state.hobbies || []).find((row) => row.id === preset.hobbyID)?.name || "兴趣"}开销`; }
  $("#hobby-cost-type-field").hidden = activeLogKind !== "expense" || !$("#log-hobby").value;
  updateFormPreview();
  renderEntryExisting();
  if(!$("#log-dialog").open)$("#log-dialog").showModal();
  const field=$(activeLogKind === "commitmentTrigger" ? "#log-title" : "#log-amount");
  if(activeLogKind==='creditRepayment'&&window.matchMedia?.('(pointer: coarse)').matches){
    const heading=$('#log-dialog-title');heading.tabIndex=-1;heading.focus({preventScroll:true});
  }else{
    field.focus({preventScroll:true});
    if(activeLogKind==='creditRepayment')field.select();
  }
}

function applyQuickEntry(){
  const control=$("#quick-entry-text");
  const error=$("#quick-entry-error");
  const status=$("#quick-entry-status");
  const date=$("#log-date");
  const defaultDate=control.dataset.example===control.value?date.dataset.exampleDate:date.value;
  const parsed=parseFormEntry(control.value,{defaultDate,expenseCategories:Object.values(entryCategories).flat()});
  if(!parsed.ok){error.textContent=parsed.error;control.focus();return;}
  const draft=parsed.draft;
  const matches=state.accounts.filter(account=>isQuickAccount(account,draft.kind)&&matchesQuickAccount(account,draft.accountName));
  const selected=draft.accountName?(matches.length===1?matches[0]:null):state.accounts.find(a=>
    a.id===(activeLogKind===draft.kind?$("#log-account").value:draft.kind==='expense'?entryAccounts.defaultID:'')&&isQuickAccount(a,draft.kind));
  const keepCategory=activeLogKind===draft.kind&&entryCategoryManual&&draft.categorySource!=='explicit';
  activeLogKind=draft.kind;
  renderKindPicker();
  $("#log-amount").value=draft.amount;
  $("#log-title").value=draft.title;
  if(draft.merchant||!$("#log-merchant").dataset.custom){
    $("#log-merchant").value=draft.merchant||'';
    delete $("#log-merchant").dataset.custom;
  }
  $("#form-error").textContent="";
  $("#log-date").value=draft.date;
  if(!keepCategory){
    $(draft.kind==="expense"?"#log-transaction-category":"#log-income-category").value=draft.category;
    entryCategoryManual=draft.categorySource==='explicit';
  }
  const account=$("#log-account");
  if(draft.kind==='expense'){
    if(selected)entryRegion=paymentRegion(selected);
    setExpenseAccount(selected?.id||'');
  }else{
    account.innerHTML='<option value="">请选择账户</option>'+selectOptions(state.accounts.filter(item=>isQuickAccount(item,draft.kind)));
    account.value=selected?.id||'';
  }
  updateNewCategory();
  $("#entry-tools").open=false;
  error.textContent="";
  status.textContent=selected?"草稿已填好，请核对后保存。":draft.accountName
    ? "没有找到唯一匹配的人民币账户，请手动选择。"
    : "草稿已填好，请选择实际使用的账户。";
  status.hidden=Boolean(selected);
  toggleSentence(false);
  $("#quick-entry-text").value="";
  delete control.dataset.example;
  renderEntryExisting();
  updateFormPreview();
  (selected?$("#log-amount"):draft.kind==='expense'?$("#entry-pay-summary"):account).focus();
}
$("#log-date").addEventListener("change",({target})=>{target.dataset.exampleDate=target.value;});
$("#quick-entry-apply").addEventListener("click",applyQuickEntry);
$("#open-chat-entry-settings").addEventListener("click",()=>{
  $("#log-dialog").close();
  activeView="assistant";
  renderViewState();
  renderActiveView();
});
$("#quick-entry-text").addEventListener("keydown",event=>{
  if(event.key==="Enter"&&!event.isComposing){event.preventDefault();applyQuickEntry();}
});
$("#quick-entry").addEventListener("click",event=>{
  const example=event.target.closest("[data-quick-example]");
  if(!example)return;
  const field=$("#quick-entry-text");
  field.value=t(example.dataset.quickExample);
  field.dataset.example=field.value;
  field.focus();
});

const fullDate = date => new Intl.DateTimeFormat(localText("zh-CN","en"), { dateStyle: "full", timeZone:"Asia/Shanghai" }).format(date);

// Copy into a draft only. Import IDs, refund links and attachment IDs belong
// to the original and must never be replayed as a second transaction.
function buildDuplicateInput(source) {
  const draft={kind:source.kind,title:source.title,date:financeDay(),hobbyID:source.hobbyID,
    tripID:source.tripID,category:source.category,tags:source.tags,hobbyCostType:source.hobbyCostType};
  for(const {key,id} of logAccountFields(state,source))draft[key]=id;
  draft.amount=logAmountPolicy(state,source).amount;
  draft.cardInstallmentTerms=source.cardInstallmentTerms;
  if(['expense','income'].includes(source.kind)){
    draft.merchant=source.counterparty===source.title?'':source.counterparty;
    draft.memo=['信用卡负债增加','现金账户减少','现金流入','饭卡余额减少'].includes(source.memo)?'':source.memo;
  }
  return draft;
}

function duplicateLog(source) {
  const draft=buildDuplicateInput(source);
  if(['expense','income'].includes(draft.kind)){
    fillLogFromTemplate(draft);
  }else{
    openLogDialog(source.kind,draft);
    $('#log-tags').value=(source.tags||[]).filter(isRecordTag).slice(0,8).join(',');
    renderLogTagChoices();
  }
  $('#log-amount').select?.();
}

let editingLogID = null;
let detailSnapshot = '';
const runtimeSupportsAttachments = true; // server rejects on MySQL mode with 501

function loadAttachments(logID) {
  const block = $("#attachment-block");
  if (!block || !apiAvailable) return;
  fetch(`/api/attachment/${encodeURIComponent(logID)}`).then((response) => response.ok ? response.json() : { attachments: [] }).then((payload) => {
    const target = $("#attachment-block");
    if (!target || target.dataset.attachmentLog !== logID) return;
    const items = (payload.attachments || []).map((item) => `<div class="forecast-event"><a href="${escapeHTML(item.url)}" target="_blank" rel="noopener"><img src="${escapeHTML(item.url)}" alt="附件" style="max-height:64px;border-radius:8px" /></a><button class="text-button danger-text" data-delete-attachment="${escapeHTML(item.name)}">删除</button></div>`).join("");
    target.innerHTML = `<div class="forecast-event"><span>凭证附件</span><button class="text-button" data-upload-attachment="${escapeHTML(logID)}">上传图片</button></div>${items}<input type="file" accept="image/png,image/jpeg" id="attachment-input" hidden data-input-for="${escapeHTML(logID)}" />`;
  }).catch(() => {});
}

$('#payment-choice').addEventListener('click',event=>{
  if(event.target.closest('button'))$('#payment-choice').close();
});
document.addEventListener('input',event=>{
  const input=event.target.closest('[data-payment-filter]');
  if(!input)return;
  filterPaymentRows(input.closest('.view'));
});
document.addEventListener('change',event=>{
  if(event.target.matches('[data-pay-type]'))filterPaymentRows(event.target.closest('.view'));
  if(event.target.matches('[data-pay-month]')){
    renderPaymentDirectory(activeView==='payment-debit'?'debit':'virtual');
    document.querySelector('.view.active [data-pay-month]')?.focus({preventScroll:true});
  }
});
document.addEventListener('click',async event=>{
  document.querySelectorAll('.pa-more[open]').forEach(menu=>{
    if(!menu.querySelector('summary').contains(event.target))menu.open=false;
  });
  const bucket=event.target.closest('[data-pay-select-month]');
  if(bucket){
    const select=bucket.closest('.pa-strip').querySelector('[data-pay-month]');
    select.value=bucket.dataset.paySelectMonth;
    select.dispatchEvent(new Event('change',{bubbles:true}));return;
  }
  const reset=event.target.closest('[data-pay-reset]');
  if(reset){
    const parent=reset.closest('.pa-directory');
    const search=parent.querySelector('[data-payment-filter]');
    parent.querySelector('[data-pay-type]').value='';search.value='';
    filterPaymentRows(parent);search.focus();return;
  }
  const transfer=event.target.closest('[data-pay-transfer]');
  if(transfer)return openLogDialog('transfer',{fromAccountID:transfer.dataset.payTransfer});
  if(event.target.closest('[data-add-payment]')){$('#payment-choice').showModal();return;}
  const manage=event.target.closest('[data-payment-remove],[data-payment-restore]');
  if(manage){
    const row=account(state,manage.dataset.paymentRemove||manage.dataset.paymentRestore);
    if(!row)return;
    const action=manage.hasAttribute('data-payment-restore')?'restore':paymentAccountRemoval(state,row);
    const label={restore:'恢复使用',delete:'删除账户',archive:'归档账户'}[action];
    const messages={restore:'恢复后，该账户会重新出现在在用列表和记账选项。',delete:'该账户没有余额或关联记录。删除后无法恢复。',archive:'该账户保留余额和历史流水，移入「已归档」，可随时恢复。'};
    if(!await confirmAction({title:label+' · '+paymentAccountLabel(row),text:messages[action],confirmLabel:label,danger:action==='delete'}))return;
    manage.disabled=true;
    try{await commitRecord({recordType:'paymentAccountStatus',id:row.id,action});renderAfterMutation();toast({delete:'账户已删除',archive:'账户已归档',restore:'账户已恢复'}[action]);}
    catch(error){toast(error.message||'账户操作失败','error');}
    finally{manage.disabled=false;}
  }
  const face=event.target.closest('[data-card-face]');
  if(face && authUser?.sharedRole!=='read'){facePicker.open(face.dataset.cardFace);return;}
  const fill=event.target.closest('.card-journal [data-fill-limit]');
  if(fill){creditLimitDialog.open(fill.dataset.fillLimit,fill.dataset.day);return;}
  const limit=event.target.closest('[data-credit-limit]');
  if(limit){creditLimitDialog.open(limit.dataset.creditLimit);return;}
  const cardNumber=event.target.closest('[data-card-number]');
  if(cardNumber){const row=account(state,cardNumber.dataset.cardNumber);if(row)cardNumberDialog.open(row);}
});
document.addEventListener('click',event=>{
 const payment=event.target.closest('[data-new-payment]');
 if(payment){
   openRecordDialog('account');
   if(!$("#record-dialog").open)return;
   $("#record-account-kind").value="cash";
   $("#record-account-kind").closest("label").hidden=true;
   $("#record-payment-type").value=payment.dataset.newPayment;
   $("#record-name").value=payment.dataset.payName||'';
   $("#record-institution").value=payment.dataset.payInstitution||'';
   $("#record-payment-region").value=payment.dataset.payRegion||'';
   syncPaymentFields();
   return;
 }
 const recurring=event.target.closest('[data-new-recurring]');
 if (recurring) {
   openRecordDialog('commitment');
   const type=recurring.dataset.newRecurring;
   $("#record-commitment-kind").value=type==='auto'?(recurringFilter==='income'?'income':'fixedCost'):type;
   syncCommitmentFields();
   return;
 }
 const month=event.target.closest('[data-plan-month]');
 if(month){planDesk.month=month.dataset.planMonth;renderAssets();syncWorkspaceRoute();return;}
 if(event.target.closest('[data-plan-clear]')){planDesk.query='';recurringFilter='all';renderAssets();return;}
 if(event.target.closest('[data-plan-export]')){
   const report=recurringReport(state,{...planDesk,filter:recurringFilter});
   try{
     clientPlatform.downloadFile({content:recurringCSV(report),name:'周期收支-'+report.month+'.csv',type:'text/csv;charset=utf-8'});
   }catch{toast('导出失败，请稍后再试','error');}
   return;
 }
 const filter=event.target.closest('[data-recurring-filter]');if(filter){recurringFilter=filter.dataset.recurringFilter;renderAssets();return;}
 const record=event.target.closest('[data-recurring-record]');
 if(record)openLogDialog('commitmentTrigger',{commitmentID:record.dataset.recurringRecord,date:record.dataset.recordDay||financeDay()});
});
document.addEventListener("click", async (event) => {
  const upload = event.target.closest("[data-upload-attachment]");
  if (upload) { $("#attachment-input")?.click(); return; }
  const del = event.target.closest("[data-delete-attachment]");
  if (del) {
    const logID = del.closest("#attachment-block")?.dataset.attachmentLog;
    await fetch(`/api/attachment/${encodeURIComponent(logID)}/delete/${encodeURIComponent(del.dataset.deleteAttachment)}`, { method: "DELETE" });
    loadAttachments(logID);
  }
});

document.addEventListener("change", async (event) => {
  const input = event.target.closest("#attachment-input");
  if (!input || !input.files?.[0]) return;
  const logID = input.dataset.inputFor;
  const file = input.files[0];
  if (file.size > 400_000) return toast("图片超过 400KB，请压缩后再上传", "error");
  const dataURL = await new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });
  try {
    const response = await fetch(`/api/attachment/${encodeURIComponent(logID)}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ data: dataURL }) });
    const payload = await response.json().catch(() => null);
    if (!response.ok) throw new Error(payload?.error || "上传失败");
    toast("凭证已保存");
    loadAttachments(logID);
  } catch (error) {
    toast(error.message, "error");
  }
});

$("#detail-body").addEventListener("click",event=>{
  const button=event.target.closest("[data-apply-log-name]");
  if(!button)return;
  $("#edit-title").value=button.dataset.applyLogName;
  $("#edit-title").focus({preventScroll:true});
  button.hidden=true;
});
function renderLogEditor(item) {
  detailSnapshot=logSnapshot(item);
  $("#detail-body").innerHTML = logEditorHTML(state,item);
  $('#detail-dialog').scrollTop = 0;
  // A datetime-local field drops milliseconds and normalizes trailing :00.
  // Keep the exact original timestamp until the date field actually changes.
  const date=$('#edit-occurred-at');
  date.dataset.initial=date.value;
  for(const field of $$('#detail-body select'))field.dataset.initial=field.value;
  bindPaymentEditor($('#detail-body'),state,item);
  // On touch screens, don't cover the account picker with a numeric keyboard
  // before the user has chosen what to correct.
  if(window.matchMedia?.('(pointer: coarse)').matches){
    const heading=$('.log-editor-heading h2');
    heading.tabIndex=-1;
    heading.focus({preventScroll:true});
  }else{
    const target=$('#edit-amount')||$('#edit-title');
    target.focus({preventScroll:true});
    target.select?.();
  }
}
document.addEventListener('change',event=>{if(event.target.id==='edit-kind')$("#edit-category").innerHTML=categoryOptions(event.target.value,"",state);});
$("#detail-body").addEventListener('change',event=>{
  if(!event.target.matches('[data-edit-tag]:checked'))return;
  const tag=event.target.value;
  if(tag!==AI_SPEND_TAG&&tag!==AI_SKIP_TAG)return;
  const other=tag===AI_SPEND_TAG?AI_SKIP_TAG:AI_SPEND_TAG;
  for(const box of $$('[data-edit-tag]:checked'))if(box.value===other)box.checked=false;
});
document.addEventListener('click',event=>{
 if(!event.target.closest('[data-add-edit-tag]'))return;
 const input=$("#edit-new-tag"),value=input.value.trim();if(!value)return;
 if(!isRecordTag(value))return toast('请输入有效的自定义标签名称','error');
 const existing=$$('[data-edit-tag]').find(e=>e.value===value);if(existing){existing.checked=true;existing.dispatchEvent(new Event('change',{bubbles:true}));input.value='';return;}
 const label=document.createElement('label'),box=document.createElement('input'),span=document.createElement('span');box.type='checkbox';box.dataset.editTag='';box.value=value;box.checked=true;span.textContent=value;label.append(box,span);$(".new-log-tag").before(label);input.value='';
});

$('#detail-body').addEventListener('input',event=>{
  const input=event.target;
  if(input.id!=='edit-amount')return;
  input.removeAttribute('aria-invalid');
  $('#edit-error').textContent='';
  const hint=$('#edit-amount-hint');
  hint.dataset.defaultText??=hint.textContent;
  const value=Number(input.value);
  hint.textContent=value>0&&Number.isFinite(value)&&value!==Number(input.dataset.initial)
    ?`原金额 ${Number(input.dataset.initial).toFixed(2)} → ${value.toFixed(2)} · ${value>Number(input.dataset.initial)?'增加':'减少'} ${Math.abs(value-Number(input.dataset.initial)).toFixed(2)}`
    :hint.dataset.defaultText;
});

async function saveLogEdit(id) {
  const save=$('#save-log-edit');
  if(!save||save.disabled||id!==editingLogID)return;
  const amount=$('#edit-amount');
  const date=$('#edit-occurred-at');
  // A money-only correction must not rewrite the original merchant, hidden
  // tags or untouched classifications (including custom imported values).
  const item=state.logs.find(row=>row.id===id);
  if(!item||logSnapshot(item)!==detailSnapshot)return showLogConflict(id,new Error('记录已变化，请重新核对后再修改。'));
  const patch=paymentPatch($('#detail-body'));
  const newTarget=patch.accountID||patch.creditAccountID||patch.toAccountID||patch.fromAccountID;
  for(const key of ['title','memo','counterparty','kind','category']){
    const field=$('#edit-'+key);
    if(!field.disabled&&field.value!==(field.dataset.initial??field.defaultValue))patch[key]=field.value;
  }
  const tags=$$('[data-edit-tag]');
  if(tags.some(box=>box.checked!==box.defaultChecked))patch.tags=tags.filter(box=>box.checked).map(box=>box.value);
  if(!date.disabled&&date.value!==date.dataset.initial){
    if(!date.value||!date.reportValidity()){$('#edit-error').textContent='请填写有效的发生时间';date.focus();return;}
    patch.occurredAt=date.value+"+08:00";
  }
  if(amount&&amount.value!==Number(amount.dataset.initial).toFixed(2)){
    if(!/^\d+(?:\.\d{1,2})?$/.test(amount.value.trim())||Number(amount.value)<=0||Number(amount.value)>1e9){
      $('#edit-error').textContent='请输入大于 0 且不超过 10 亿的金额，最多两位小数';
      amount.setAttribute('aria-invalid','true');
      amount.focus();
      return;
    }
    patch.amount=Number(amount.value);
  }
  save.disabled=true;
  const hobby=$('#edit-hobby'),cost=$('#edit-hobby-cost-type');
  if(hobby&&(hobby.value!==hobby.dataset.initial||cost.value!==cost.dataset.initial)){
    patch.hobbyID=hobby.value;
    patch.hobbyCostType=hobby.value?cost.value:'';
  }
  try {
    await commitLogMetadata(id, patch, detailSnapshot);
    editingLogID = null;
    renderAfterMutation();
    $("#detail-dialog").close();
    if(newTarget){
      const scope=scopedKeys().state;
      const updated=state.logs.find(row=>row.id===id);
      const accounts=['transfer','creditRepayment'].includes(updated.kind)?logAccounts(updated):accountName(newTarget);
      toast('账户已更新 · '+accounts,'success',{label:'查看记录',onClick:()=>{if(scope===scopedKeys().state)openLogDetail(id);}});
    }
    else if(patch.cardInstallmentTerms){
      const scope=scopedKeys().state;
      toast('分期已更新 · '+Number(patch.cardInstallmentTerms)+' 期','success',activeView==='cards-billing'?null:{
        label:'查看分期',onClick:()=>{if(scope===scopedKeys().state)location.hash=workspaceHash('cards-billing',{section:'installments',installment:id});}
      });
    }else toast(patch.cancelInstallments?'已改为一次付清':patch.amount!==undefined?"金额已更新，余额已重算":"记录已更新");
  } catch (error) {
    if (error.conflict) return showLogConflict(id,error);
    if ($("#edit-error")) $("#edit-error").textContent = error instanceof Error ? error.message : "保存失败";
  } finally { save.disabled=false; }
}

function logContextHTML(item) {
  const day=financeDay(item.occurredAt);
  const origin=tripOrigin(state,item);
  const steamOrder=state.steamHistory&&Array.from(steamMatches(state).links).find(([,logID])=>logID===item.id)?.[0];
  const gameIDs=new Set(state.gameCosts?.filter(row=>!row.archived&&(row.logID===item.id||(steamOrder&&row.orderID===steamOrder))).map(row=>row.gameID));
  const commitment=state.commitments?.find(row=>row.id===item.commitmentID);
  const buttons=[
    paymentLinks(state,item),tripLogReview(state,item),
    commitment?matchButton(commitment,item.periodMatch?.day||day,item.periodMatch?.mode==='automatic'?'自动关联':'核对关联'):'',
    day?`<a class="link-button" href="${workspaceHash('calendar',{month:day.slice(0,7),day})}">当日日历</a>`:'',
    item.kind==='payroll'&&day?`<a class="link-button" href="${workspaceHash('income-monthly',{month:day.slice(0,7)})}">当月薪税</a>`:'',
    origin?relatedRecordButton('travel',origin.trip.id,origin.visit?origin.trip.title+' · '+origin.visit.name:origin.trip.title,origin.visit?.day,origin.visit?.visitID):'',
    state.hobbies?.some(row=>row.id===item.hobbyID)?relatedRecordButton('hobbies',item.hobbyID,'兴趣投入'):'',
    ...(state.games||[]).filter(g=>gameIDs.has(g.id)).map(g=>relatedRecordButton('games',g.id,g.title)),
    state.commitments?.some(row=>row.id===item.commitmentID)?relatedRecordButton('commitments',item.commitmentID,'周期档案'):'',
  ];
  for(const id of new Set(item.entries.map(line=>line.benefitID).filter(Boolean))){
    if(state.benefits.some(row=>row.id===id))buttons.push(relatedRecordButton('benefits',id,'已核销权益'));
  }
  return buttons.some(Boolean)?`<div class="linked-record-actions" aria-label="关联位置">${buttons.join('')}</div>`:'';
}

function openLogDetail(id) {
  const item = state.logs.find((candidate) => candidate.id === id);
  if (!item) return;
  const metadata = kind(item.kind);
  const value = logDisplayAmount(state, item);
  const quantity = item.entries.reduce((sum, line) => sum + Number(line.quantityDelta || 0), 0);
  const adjustment = item.kind === "balanceAdjustment"
    ? item.entries.reduce((sum, line) => sum + Number(line.monetaryDelta || 0), 0)
    : null;
  const policy=logAmountPolicy(state,item);
  const total = value !== null ? `${value > 0 ? "+" : ""}${formatMoney(value)}`
    : adjustment !== null ? `校准差额 ${adjustment > 0 ? "+" : ""}${formatMoney(adjustment)}`
      : quantity ? `${Math.abs(quantity)} 次` : policy.amount?escapeHTML(nativeAmount(policy.amount,policy.currency)):"内部变动";
  const entries = item.entries.map((line) => {
    const label = line.accountID ? accountName(line.accountID) : state.benefits.find((benefit) => benefit.id === line.benefitID)?.name || "权益";
    const linkedAccount = line.accountID && account(state,line.accountID);
    const name = linkedAccount ? `<button type="button" class="link-button" data-account-ledger="${escapeHTML(linkedAccount.id)}">${escapeHTML(paymentAccountLabel(linkedAccount))}</button>` : escapeHTML(label);
    const delta = line.accountID ? escapeHTML(nativeAmount(Number(line.monetaryDelta || 0),linkedAccount?.currency)) : `${Number(line.quantityDelta || 0)} 件`;
    return `<div class="entry-row"><span>${name} · ${escapeHTML(line.note || "分录")}</span><strong>${delta}</strong></div>`;
  }).join("");
  const hobby = item.hobbyID ? (state.hobbies || []).find((candidate) => candidate.id === item.hobbyID) : null;
  const refundStatus = purchaseRefundStatus(state,item);
  const original = item.refundOfID && state.logs.find(row => row.id === item.refundOfID);
  const related = original ? `<button class="link-button" data-refund-open-log="${escapeHTML(original.id)}">查看原消费</button>` : (refundStatus?.refunds || []).map(row => `<button class="link-button" data-refund-open-log="${escapeHTML(row.id)}">查看退款 ${escapeHTML(nativeAmount(Math.abs(row.entries[0]?.monetaryDelta),refundStatus.source.currency))}</button>`).join("");
  const blocked=item.kind==='payroll'?'工资影响累计个税，请在当月薪税核对，不能直接删除。':
    item.kind==='commitmentTrigger'?'周期入账已计入期数，不能直接删除。可在周期档案核对进度。':
    item.statementReceipt?'已核对账单来源，解除来源后可改金额、账户或删除。':
    refundStatus?.refunds.length?'如需删除原消费，请先打开并删除关联退款。':'';
  const key=escapeHTML(item.id);
  const duplicable = !policy.reason&&['income','expense','fixedAssetPurchase','creditRepayment','transfer'].includes(item.kind)
    && !(item.kind==='transfer'&&item.mealCardID);
  editingLogID = null;
  detailSnapshot=logSnapshot(item);
  const attachmentBlock = `<div class="attachment-block" id="attachment-block" data-attachment-log="${escapeHTML(item.id)}"></div>`;
  const writable = authUser?.sharedRole !== "read";
  const actions=writable?`
    ${refundStatus?.remaining>0||duplicable?`<div class="log-other-actions">
      ${duplicable?`<button type="button" class="secondary-button" data-duplicate-log="${key}">${uiIcon('copy')}再记一笔</button>`:''}
      ${refundStatus?.remaining>0?`<button type="button" class="secondary-button" data-register-refund="${key}">登记退款</button>`:''}
    </div>`:''}
    ${purchaseLogControls(state,item)}
    ${blocked?`<p class="log-notice">${blocked}</p>`:''}
    <div class="detail-actions">
      <p id="delete-log-error" class="form-error" role="alert"></p>
      ${blocked?'':`<button type="button" class="secondary-button danger-text" data-delete-log="${key}">${uiIcon('trash')}删除记录</button>`}
      <button class="primary-button" type="button" data-edit-log="${key}">${uiIcon('edit')}${policy.reason||item.statementReceipt?'编辑记录':'编辑金额与账户'}</button>
    </div>`:'';
  $("#detail-body").innerHTML = `<span class="detail-kind">${logIcon(item.kind)} ${metadata.title}${item.category ? ` · ${escapeHTML(item.category)}` : ""}${hobby ? ` · ${escapeHTML(hobby.name)}` : ""}</span><h2 translate="no">${escapeHTML(item.title)}</h2><div class="detail-date">${fullDate(new Date(item.occurredAt))}</div>${value!==null||adjustment!==null?`<button type="button" class="detail-total ${value < 0 ? 'tone-red' : value > 0 ? 'tone-green' : ''}" data-copy-amount="${value ?? adjustment}" title="复制金额">${total}${uiIcon('copy')}</button>`:`<div class="detail-total">${total}</div>`}<div class="entry-list">${entries}</div>${item.counterparty&&item.counterparty!==item.title?`<p class="detail-memo">${item.kind==='income'?'付款方':'商户'} · ${escapeHTML(item.counterparty)}</p>`:''}${item.memo&&item.memo!==item.counterparty ? `<p class="detail-memo">${escapeHTML(item.memo)}</p>` : ""}${item.statementMemo?`<p class="detail-memo">账单商品说明 · ${escapeHTML(item.statementMemo)}</p>`:""}${related ? `<div class="refund-related">${related}</div>` : ""}${logContextHTML(item)}${sourceReview.detailHTML(item,writable)}${attachmentBlock}
    ${actions}`;
  if (apiAvailable) loadAttachments(item.id);
  $("#detail-dialog").scrollTop = 0;
  if (!$("#detail-dialog").open) $("#detail-dialog").showModal();
}

document.addEventListener('change',event=>{
  if(event.target.matches('[data-purchase-kind]')){
    event.target.closest('details').querySelector('[data-purchase-name-field]').hidden=['auto','ignore'].includes(event.target.value);
  }
});
document.addEventListener('click',async event=>{
  const extend=event.target.closest('[data-sync-purchase-profile]');
  if(extend){
    extend.disabled=true;
    try{
      const id=extend.dataset.syncPurchaseProfile;
      await commitRecord({recordType:'syncPurchaseProfile',logID:id});
      renderAfterMutation();
      openLogDetail(id);
      const link=state.logs.find(row=>row.id===id)?.purchaseAutomation;
      toast(link?.profileID?'已关联原消费与档案':'请核对原消费的用途和已存在的档案');
    }catch(error){toast(error.message,'error');}
    finally{extend.disabled=false;}
    return;
  }
  const relatedRecord=event.target.closest('[data-related-target]');
  if(relatedRecord){
    relatedRecord.closest('dialog')?.close();
    if(relatedRecord.dataset.relatedTarget==='travel'&&['review','logs'].includes(activeView))
      return openTripFromSource(relatedRecord.dataset.relatedRecord,relatedRecord.dataset.relatedDay,relatedRecord.dataset.relatedVisit);
    return openRelatedRecord(relatedRecord.dataset.relatedTarget,relatedRecord.dataset.relatedRecord);
  }
  const installment=event.target.closest('[data-open-purchase-installments]');
  if(installment){
    $('#detail-dialog').close();
    const id=installment.dataset.openPurchaseInstallments;
    const hash=workspaceHash('cards-billing',{section:'installments',installment:id});
    if(location.hash===hash)restoreWorkspaceFromLocation();
    else location.hash=hash;
    return;
  }
  const linked=event.target.closest('[data-open-linked-purchase]');
  if(linked){
    $('#detail-dialog').close();
    if(linked.dataset.openLinkedPurchase==='membership')openRecordDialog('membership',linked.dataset.linkedProfileId);
    if(linked.dataset.openLinkedPurchase==='possession')openInventoryDetail(linked.dataset.linkedProfileId);
    return;
  }
  const sameRoute=event.target.closest('dialog a[href^="#"]');
  if(sameRoute&&sameRoute.hash===location.hash){
    event.preventDefault();
    sameRoute.closest('dialog').close();
    if (activeView === 'logs' && sameRoute.closest('.account-ledger-scope')) {
      resetLogFilters(false);
      renderLogs();
    }
    return;
  }
  const original=event.target.closest('[data-open-possession-purchase]');
  if(original){
    inventoryDetailDialog.close();
    openLogDetail(original.dataset.openPossessionPurchase);
    return;
  }
  const save=event.target.closest('[data-save-purchase]');
  if(save){
    const fields=save.closest('details');
    save.disabled=true;
    try{
      await commitRecord({recordType:'purchaseLink',logID:save.dataset.savePurchase,choice:fields.querySelector('select').value,name:fields.querySelector('input').value});
      renderAfterMutation();
      openLogDetail(save.dataset.savePurchase);
      toast('账单归类已更新');
    }catch(error){fields.querySelector('[role=status]').textContent=error.message||'保存失败';}
    finally{save.disabled=false;}
    return;
  }
  const go=event.target.closest('[data-purchase-go]');
  if(go){
    const view={membership:'digital',digital:'digital',game:'games',movie:'movies'}[go.dataset.purchaseGo];
    const id=go.closest('.purchase-log').querySelector('[data-save-purchase]').dataset.savePurchase;
    $('#detail-dialog').close();
    if(view==='digital'){lifeFilters.digital='purchases';showReceiptID=id;}
    if(view==='games')gamesUI.openPurchases();
    activeView=view;
    renderActiveView();
    renderViewState();
    const source=document.querySelector('.view.active .purchase-source[data-log-id="'+CSS.escape(id)+'"]');
    for(let parent=source?.parentElement;parent;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;
    source?.focus();
    return;
  }
  const profile=event.target.closest('[data-purchase-profile]');
  if(profile){
    const group=purchaseSnapshot(state).byLog.get(profile.dataset.groupLog);
    if(!group)return;
    const type=profile.dataset.purchaseProfile;
    const existing=linkedProfile(state,group,type);
    const row=group.rows.find(r=>r.id===profile.dataset.groupLog&&r.net>0)||group.rows.find(r=>r.net>0)||group.rows[0];
    if(type==='membership')openRecordDialog(type,existing?.id,existing?{}:{
      purchaseGroupKey:group.key,name:group.name,price:row.paid,accountID:row.accountID
    });
    else openLifeDialog(type,existing?.id,existing?{}:{
      title:group.name,purchaseGroupKey:group.key,price:row.paid,purchasedAt:row.day,billing:group.billing||''
    });
    return;
  }
  if(event.target.closest('[data-setup-liability]')){
    openRecordDialog('account');
    $('#record-account-kind').value='liability';
    $('#record-account-kind').dispatchEvent(new Event('change',{bubbles:true}));
  }
});

function openPurchaseRefund(id) {
  const original = state.logs.find(row => row.id === id);
  const status = purchaseRefundStatus(state, original);
  if (!status?.remaining) return;
  $("#refund-form").reset();
  $("#refund-original-id").value = id;
  $("#refund-original").textContent = original.title;
  $("#refund-balance").textContent = `原单 ${nativeAmount(status.paid,status.source.currency)} · 已退 ${nativeAmount(status.refunded,status.source.currency)}`;
  $("#refund-amount").max = status.remaining;
  $('#refund-all').textContent='退回剩余 '+nativeAmount(status.remaining,status.source.currency);
  $("#refund-date").value = financeDay();
  $("#refund-date").min = financeDay(original.occurredAt);
  $("#refund-date").max = financeDay();
  $("#refund-account").innerHTML = selectOptions(state.accounts.filter(row =>
    !row.archived && paymentType(row) && ledgerCurrency(row)===ledgerCurrency(status.source)
  ));
  if(status.source.archived)$("#refund-account").add(new Option('请选择实际退款账户',''),0);
  $("#refund-account").value = status.source.archived?'':status.source.id;
  $("#refund-account").required=true;
  $("#refund-error").textContent = "";
  $("#refund-dialog").showModal();
}
$('#refund-all').addEventListener('click',()=>{
  $('#refund-amount').value=Number($('#refund-amount').max).toFixed(2);
  $('#refund-amount').focus();
});
$("#refund-form").addEventListener("submit",async event => {
  event.preventDefault();
  const submit=$("#refund-submit");
  if (submit.disabled) return;
  submit.disabled=true;
  $("#refund-error").textContent="";
  try {
    const day=$("#refund-date").value;
    const original=state.logs.find(row=>row.id===$("#refund-original-id").value);
    const endOfDay=Date.parse(day+"T23:59:59.999+08:00");
    const timestamp=Math.min(Date.now(),endOfDay);
    if (!original || !Number.isFinite(timestamp) || timestamp<Date.parse(original.occurredAt)) throw new ValidationError("请填写有效的退款日期");
    await commitLog({
      kind:"purchaseRefund", refundOfID:original.id, accountID:$("#refund-account").value,
      amount:$("#refund-amount").value, occurredAt:new Date(timestamp).toISOString(), memo:$("#refund-memo").value
    });
    $("#refund-dialog").close();
    renderAfterMutation();
    openLogDetail(original.id);
    toast("退款已登记");
  } catch(error) {
    $("#refund-error").textContent=error.message;
  } finally {
    submit.disabled=false;
  }
});
document.addEventListener("click",event=>{
  const register=event.target.closest("[data-register-refund]");
  const related=event.target.closest("[data-refund-open-log]");
  if (register) openPurchaseRefund(register.dataset.registerRefund);
  if (related) openLogDetail(related.dataset.refundOpenLog);
  if (event.target.closest("[data-close-refund]")) $("#refund-dialog").close();
});

function openAccountLedger(accountID,month='') {
  const target=account(state,accountID);
  if(!target)return;
  showAccountMovements($("#account-ledger-body"),state,target,month,content=>{
    try{clientPlatform.downloadFile({content,type:'text/csv;charset=utf-8',name:`账户流水-${financeDay()}.csv`});}
    catch(error){toast(error.message,'error');}
  });
  $("#detail-dialog").close();
  const dialog=$("#account-ledger-dialog");
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
}

function setCardField(id, value = "") {
  const element = $(id);
  if (element) element.value = value ?? "";
}

function setCardToggle(id, checked) {
  const element = $(id);
  if (element) element.checked = Boolean(checked);
}

function updateCardLimitState() {
  const source = $("#card-shared-source"), pair = $("#card-pair"), field = $("#card-limit");
  const existing = account(state,$("#card-id").value);
  const candidate = {id:existing?.id,kind:'creditCard',bankName:$("#card-bank").value,bankCode:$("#card-bank-code").value,name:$("#card-name").value};
  const key = creditPoolKey(state,candidate);
  const peers = state.accounts.filter(row => row.kind==='creditCard' && row.id!==candidate.id && creditPoolKey(state,row)===key);
  const selected = pair.value;
  const currentSource=source.value;
  const options=peers.filter(row=>!row.parentCardID&&isBankCard(row));
  source.replaceChildren(new Option('独立持卡（默认）',''));
  for(const row of options) source.add(new Option(paymentAccountLabel(row), row.id));
  if(options.some(row=>row.id===currentSource))source.value=currentSource;
  pair.replaceChildren(new Option("独立卡，不配对",""));
  for (const row of peers) {
    if(!isBankCard(row) || row.parentCardID || (row.pairedCardID && row.pairedCardID!==candidate.id))continue;
    pair.add(new Option(paymentAccountLabel(row)+' · '+(row.cardNetwork||'未设置卡组织'),row.id));
  }
  pair.value=selected;
  if(!pair.value)pair.value='';
  const shared=Boolean(source.value);
  pair.disabled=shared;
  if(shared)pair.value="";
  const sameBank = existing && creditPoolKey(state,existing)===key;
  const line = creditLine(state, sameBank ? existing.id : peers[0]?.id);
  const limit = line ? roundMoney(line.limit * rateFor(state,line.owner?.currency) / rateFor(state,$("#card-currency").value)) : 0;
  field.disabled=shared;
  field.readOnly=Boolean(!sameBank && limit);
  field.required=!shared && !existing && !limit;
  $("#card-limit-hint").textContent=shared?'附属卡沿用主卡额度':peers.length ? '与同银行 '+peers.length+' 张卡共用额度，调额同步生效' : '同银行共享额度，账单和年费分开';
  if(shared)field.value="";
  else if(limit)field.value=limit;
  else if(field.dataset.autofill===field.value)field.value="";
  field.dataset.autofill=limit?String(limit):'';
}

const WAIVER_HINTS = {
  transactions: "填写本周期需要达到的笔数",
  spend: "填写本周期需要达到的消费金额",
  points: "填写兑换年费所需的积分",
};

/** 年费政策决定哪些字段有意义：无年费/终身免年费时整组隐藏。 */
function updateCardFeeState() {
  const policy = $("#card-fee-policy").value || "none";
  const method = $("#card-waiver-method").value || "transactions";
  const needsWaiver = policy === "waiver";
  document.querySelectorAll("[data-fee-group=\"waiver\"]").forEach((element) => {
    element.hidden = !needsWaiver;
  });
  document.querySelectorAll("[data-fee-group=\"points\"]").forEach((element) => {
    element.hidden = !needsWaiver || method !== "points";
  });
  const hint = $("#card-waiver-hint");
  if (hint) hint.textContent = WAIVER_HINTS[method] || WAIVER_HINTS.transactions;
  const threshold = $("#card-waiver-threshold");
  if (threshold) {
    threshold.step = method === "transactions" ? "1" : "0.01";
    threshold.placeholder = method === "spend" ? "20000" : method === "points" ? "100000" : "6";
  }
}

function openCardDialog(id = "") {
  if (!appReady) return toast("账本尚未载入，请先重试连接", "error");
  const card = id ? account(state, id) : null;
  $("#card-form").reset();
  const line = card && creditLine(state,card.id);
  $("#card-form").dataset.expectedLimit = String(line?.limit || 0);
  $("#card-form").dataset.expectedPool = line?.key || '';
  $$("#card-form details").forEach((details) => { details.open = false; });
  $("#card-opening-balance").disabled = false;
  $("#card-form-error").textContent = "";
  $("#card-dialog-title").textContent = card ? "编辑信用卡资料" : "新增信用卡";
  const candidates = state.accounts.filter((item) => item.kind === "creditCard" && !item.parentCardID && item.id !== card?.id && isBankCard(item));
  $("#card-shared-source").innerHTML = `<option value="">独立持卡（默认）</option>${candidates.map((item) => `<option value="${escapeHTML(item.id)}">${escapeHTML(item.bankCode || item.bankName || "信用卡")} · ${escapeHTML(item.name)}${item.lastFour ? `（${escapeHTML(item.lastFour)}）` : ""}</option>`).join("")}`;
  if (card) {
    setCardField("#card-id", card.id);
    setCardField("#card-name", card.name);
    setCardField("#card-bank", card.bankName);
    setCardField("#card-bank-code", card.bankCode);
    setCardField("#card-last-four", bankCardSuffix(card));
    setCardField("#card-network", card.cardNetwork || "银联");
    setCardField("#card-tier", card.cardTier || "普卡");
    setCardField("#card-currency", card.currency || "人民币");
    setCardField("#card-country", card.country || "中国");
    setCardField("#card-shared-source", card.parentCardID);
    setCardField("#card-limit", card.creditLimit);
    setCardField("#card-opening-balance", card.openingBalance);
    $("#card-opening-balance").disabled = state.logs.some((logItem) => logItem.entries.some((entryItem) => entryItem.accountID === card.id));
    setCardField("#card-statement-day", card.statementDay || "");
    setCardField("#card-due-day", card.dueDay || "");
    setCardField("#card-opened-at", card.openedAt ? String(card.openedAt).slice(0, 10) : "");
    setCardField("#card-expires-at", card.expiresAt ? String(card.expiresAt).slice(0, 10) : "");
    setCardField("#card-fee-policy", feePolicyOf(card));
    setCardField("#card-annual-fee", card.annualFee || 0);
    setCardToggle("#card-first-year-free", card.firstYearFree);
    setCardField("#card-waiver-method", waiverMethodOf(card));
    setCardField("#card-waiver-threshold", waiverThresholdOf(card));
    setCardField("#card-points-per-yuan", card.pointsPerYuan || 0);
    setCardField("#card-supplementary-fee", card.supplementaryFee || 0);
    setCardToggle("#card-shares-waiver", sharesWaiverProgressOf(card));
    setCardField("#card-core-benefits", (card.coreBenefits || []).join("、"));
    setCardField("#card-secondary-benefits", card.secondaryBenefits);
    setCardField("#card-ftf", card.foreignTransactionFee || 0);
    setCardField("#card-cash-fee", card.cashAdvanceFee || 0);
    setCardField("#card-last-limit-date", card.lastLimitIncreaseAt ? String(card.lastLimitIncreaseAt).slice(0, 10) : "");
    setCardField("#card-opening-reward", card.openingReward);
  } else {
    setCardField("#card-country", "中国");
    setCardField("#card-statement-day", "");
    setCardField("#card-due-day", "");
    setCardField("#card-fee-policy", "none");
    setCardField("#card-waiver-method", "transactions");
    setCardField("#card-waiver-threshold", 0);
    setCardToggle("#card-first-year-free", false);
    setCardToggle("#card-shares-waiver", false);
  }
  if ($("#card-shares-waiver")) $("#card-shares-waiver").dataset.touched = "";
  updateCardLimitState();
  if (card?.pairedCardID) $("#card-pair").value = card.pairedCardID;
  updateCardFeeState();
  $("#card-dialog").showModal();
  window.setTimeout(() => $("#card-name").focus(), 60);
}

function recordFor(type, id) {
  const collections = { account: state.accounts, benefit: state.benefits, possession: state.possessions, commitment: state.commitments, membership: state.memberships, socialSecurity: state.socialSecurity, hobby: state.hobbies || [] };
  if (type === "budget") return (state.monthlyBudgets || []).find((item) => item.month === id || item.id === id);
  return (collections[type] || []).find((item) => item.id === id);
}

function syncCommitmentFields(keepCategory=false,existing=''){
 const kind=$("#record-commitment-kind").value,weekly=$("#record-commitment-frequency").value==='weekly';
 for(const field of ['liability','principal','total-principal','mode'])$("#record-commitment-"+field).closest('label').hidden=kind!=='debtService';
 $("#record-commitment-hobby").closest("label").hidden=kind==="income";
 $("#record-commitment-weekday").closest('label').hidden=!weekly;$("#record-commitment-day").closest('label').hidden=weekly;
 $("#record-commitment-day-label").textContent=kind==="debtService"?"每月还款日":kind==="income"?"每月收款日":"每月扣款日";
 const rows=kind==='income'?['工资','奖金','兼职','经营','租金','投资','周期收入','其他']:['房租','水电','生活费','课程','交通','订阅','保险','固定支出','分期负债','其他'];
 const current=existing||(keepCategory?$("#record-commitment-category").value:'');
 $("#record-commitment-category").innerHTML=[...new Set([...rows,...(current?[current]:[])])].map(v=>`<option value="${escapeHTML(v)}" ${v===current?'selected':''}>${escapeHTML(v)}</option>`).join('');
}
function syncPaymentFields(){
  if($("#record-type").value!=='account')return;
  const cash=$("#record-account-kind").value==='cash';
  const debit=cash&&$("#record-payment-type").value==='debit';
  for(const [key,visible] of [['payment-type',cash],['payment-region',cash],['account-lastfour',debit]]){
    const input=$("#record-"+key);
    input.closest('label').hidden=!visible;
    input.disabled=!visible;
  }
}
$("#record-account-kind").addEventListener('change',syncPaymentFields);
$("#record-payment-type").addEventListener('change',syncPaymentFields);
function openRecordDialog(type, id = "", preset = {}) {
  if (!appReady) return toast("账本尚未载入，请先重试连接", "error");
  const item = recordFor(type, id);
  if(type==="account"&&item&&paymentType(item)==="meal")return meals.open("edit",id);
  const titles = { account: "账户", benefit: "权益", possession: "实物资产", commitment: "周期档案", membership: "会员订购", socialSecurity: "社保公积金", hobby: "兴趣项目", budget: "月度预算" };
  $("#record-account-currency").querySelector("[data-original-currency]")?.remove();
  $("#record-form").reset();
  $('#record-form').monthly=null;
  $('#record-social-month').disabled=false;
  $("#record-form").dataset.purchaseGroup=preset.purchaseGroupKey||'';
  $("#record-dialog").classList.toggle("is-social-security",type==="socialSecurity");
  $("#submit-record").textContent=type==='socialSecurity'?'保存月度记录':'保存资料';
  $("#record-commitment-kind").disabled=false;
  $("#record-id").value = item?.id || "";
  $("#record-type").value = type;
  $("#record-dialog-title").textContent = `${item ? "编辑" : "新增"}${titles[type]}`;
  $("#record-form-error").textContent = "";
  ["#record-account-kind", "#record-opening-balance", "#record-possession-status", "#record-possession-price", "#record-possession-date"].forEach((selector) => { $(selector).disabled = false; });
  $("#record-name-field").hidden = ["budget", "membership", "socialSecurity"].includes(type);
  $$('[data-record-group]').forEach((field) => { field.hidden = field.dataset.recordGroup !== type; });
  const nonCreditAccounts = state.accounts.filter((candidate) => candidate.kind !== "creditCard");
  $("#record-benefit-account").innerHTML = `<option value="">不关联账户</option>${selectOptions(state.accounts)}`;
  const cashAccounts = nonCreditAccounts.filter((candidate) => candidate.kind === "cash");
  $("#record-possession-account").innerHTML = selectOptions(cashAccounts);
  $("#record-possession-funding-account").innerHTML = `<option value="">暂不关联</option>${selectOptions(cashAccounts)}`;
  $("#record-commitment-cash").innerHTML = selectOptions(nonCreditAccounts.filter((candidate) => candidate.kind === "cash"));
  $("#record-commitment-liability").innerHTML = `<option value="">不关联负债</option>${selectOptions(nonCreditAccounts.filter((candidate) => candidate.kind === "liability"))}`;
  $("#record-commitment-kind").onchange=()=>syncCommitmentFields();
  $("#record-commitment-frequency").onchange=()=>syncCommitmentFields(true);
  $("#record-commitment-category").innerHTML=categoryOptions('expense',item?.category||'固定支出');
  if(type==='commitment')syncCommitmentFields(true,item?.category);
  $("#record-commitment-hobby").innerHTML = `<option value="">不关联兴趣项目</option>${selectOptions(state.hobbies || [])}`;
  $("#record-membership-account").innerHTML = `<option value="">不关联账户</option>${selectOptions(state.accounts.filter(a=>(!a.archived||a.id===item?.paymentAccountID)&&(["cash","creditCard"].includes(a.kind)||isWalletBalanceAccount(a))))}`;
  $("#record-possession-hobby").innerHTML = `<option value="">不关联兴趣项目</option>${selectOptions(state.hobbies || [])}`;
  $("#record-possession-date").value = localDateValue();
  $("#record-commitment-start").value = localDateValue();
  $("#record-form").expectedMember=undefined;
  $("#record-membership-next").value = "";
  $("#record-membership-renewal").disabled=false;
  $("#member-terms").replaceChildren();
  $("#record-membership-auto").value="unknown";
  $("#record-social-month").value = monthValue();
  $("#record-hobby-started").value = localDateValue();
  if (type === "budget") {
    // 档案弹窗走的是和「月度预算」页同一套三分法字段（收入 / 储蓄 / 必需 / 娱乐），
    // 只是多了餐饮与分类这两项细粒度预算。
    const month = item?.month || $("#stats-month").value || monthValue();
    setCardField("#record-budget-month", month);
    setCardField("#record-budget-income", item?.income || "");
    setCardField("#record-budget-savings", item?.savings ?? item?.savingsGoal ?? "");
    setCardField("#record-budget-essential", item?.essential ?? item?.totalBudget ?? "");
    setCardField("#record-budget-lifestyle", item?.lifestyle || "");
    setCardField("#record-dining-budget", item?.diningBudget || "");
    $("#record-budget-categories").value = Object.entries(item?.categoryBudgets || {}).map(([key, value]) => `${key}:${value}`).join("\n");
  } else if (item) {
    setCardField("#record-name", item.name);
    if (type === "account") {
      $("#record-payment-region").value=item.paymentRegion||"";
      $("#record-payment-type").value=paymentType(item)||"debit";$("#record-account-lastfour").value=bankCardSuffix(item);
      setCardField("#record-account-kind", item.kind); setCardField("#record-institution", item.institution); setCardField("#record-opening-balance", item.openingBalance); const currencies={CNY:"人民币",USD:"美元",HKD:"港币",EUR:"欧元"};
      const currency=item.currency||"人民币", currencySelect=$("#record-account-currency");
      currencySelect.querySelector("[data-original-currency]")?.remove();
      if(![...currencySelect.options].some(option=>option.value===currency)){
        const option=new Option(currencies[currency]||currency,currency);option.dataset.originalCurrency="";currencySelect.add(option);
      }
      currencySelect.value=currency;
      $("#record-account-kind").disabled = true;
      $("#record-opening-balance").disabled = state.logs.some((logItem) => logItem.entries.some((entryItem) => entryItem.accountID === item.id));
    }
    if (type === "benefit") { setCardField("#record-benefit-category", item.category); setCardField("#record-benefit-quantity", item.openingQuantity); setCardField("#record-benefit-value", item.unitValue); setCardField("#record-benefit-expires", item.expiresAt ? financeDay(item.expiresAt) : ""); setCardField("#record-benefit-cycle", item.resetCycle || "不重置"); setCardField("#record-benefit-account", item.linkedAccountID); }
    if (type === "possession") {
      const fillPurchaseDate = !item.purchaseDate && !item.sourceLogID && !item.purchaseVoided;
      setCardField("#record-possession-location", item.storageLocation);
      setCardField("#record-possession-serial", item.serialNumber);
      setCardField("#record-possession-warranty", item.warrantyUntil);
      setCardField("#record-possession-category", item.category); setCardField("#record-possession-hobby", item.hobbyID); setCardField("#record-possession-status", item.purchaseStatus || "purchased"); setCardField("#record-possession-price", item.purchasePrice); setCardField("#record-possession-date", item.purchaseStatus === "planned" ? localDateValue() : (item.purchaseDate ? financeDay(item.purchaseDate) : "")); setCardField("#record-possession-target-date", item.targetDate ? String(item.targetDate).slice(0, 10) : (item.purchaseStatus === "planned" && item.purchaseDate ? String(item.purchaseDate).slice(0, 10) : "")); setCardField("#record-possession-priority", item.priority || "medium"); setCardField("#record-possession-funding-account", item.fundingAccountID); setCardField("#record-possession-platform", item.platform); setCardField("#record-possession-memo", item.memo);
      if (item.purchaseStatus !== "planned") {
        ["#record-possession-status", "#record-possession-price"].forEach(selector => { $(selector).disabled = true; });
        $("#record-possession-date").disabled = !fillPurchaseDate;
      }
    }
    if (type === "commitment") { $("#record-commitment-kind").disabled=state.logs.some(l=>l.commitmentID===item.id); $("#record-commitment-frequency").value=recurrenceFrequency(item);$("#record-commitment-weekday").value=item.weekday||1;$("#record-commitment-end").value=item.endDate?financeDay(item.endDate):""; $("#record-commitment-auto").checked = item.autoTrigger === true; setCardField("#record-commitment-kind", item.kind); setCardField("#record-commitment-category", item.category); setCardField("#record-commitment-amount", item.amount); setCardField("#record-commitment-day", item.dueDay); setCardField("#record-commitment-principal", item.principalPart); setCardField("#record-commitment-total-principal", item.totalPrincipal); setCardField("#record-commitment-total-terms", item.totalTerms); setCardField("#record-commitment-paid-terms", item.paidTerms); setCardField("#record-commitment-start", item.startDate ? String(item.startDate).slice(0, 10) : localDateValue()); setCardField("#record-commitment-mode", item.repaymentMode); setCardField("#record-commitment-cash", item.cashAccountID); setCardField("#record-commitment-liability", item.liabilityAccountID); setCardField("#record-commitment-platform", item.platform); setCardField("#record-commitment-hobby", item.hobbyID); $("#record-commitment-active").checked = item.isActive !== false; }
    if (type === "hobby") { setCardField("#record-hobby-budget", item.monthlyBudget ?? ""); setCardField("#record-hobby-category", item.category); setCardField("#record-hobby-profile", item.profileType || ""); setCardField("#record-hobby-goal", item.goal); setCardField("#record-hobby-status", item.status || "active"); setCardField("#record-hobby-started", item.startedAt ? String(item.startedAt).slice(0, 10) : localDateValue()); setCardField("#record-hobby-target", item.targetDate ? String(item.targetDate).slice(0, 10) : ""); setCardField("#record-hobby-target-sessions", item.targetSessions); setCardField("#record-hobby-completed-sessions", item.completedSessions); setCardField("#record-hobby-notes", item.notes); }
    if (type === "membership") { $("#record-form").expectedMember=memberSnapshot(item);$("#member-terms").innerHTML=(item.entitlements||[]).map(termRow).join("");$("#record-membership-renewal").disabled=Boolean(item.entitlements?.length);setCardField("#record-membership-identity",item.memberAccount);setCardField("#record-membership-level",item.level);setCardField("#record-membership-acquisition",item.acquisitionPrice??""); setCardField("#record-membership-name", item.name); setCardField("#record-membership-provider", item.provider); setCardField("#record-membership-category", item.category); setCardField("#record-membership-plan", item.plan); setCardField("#record-membership-price", item.price); setCardField("#record-membership-cycle", item.billingCycle || "monthly"); setCardField("#record-membership-next", financeDay(item.nextBillingDate||"")); setCardField("#record-membership-renewal", financeDay(item.renewalDate||"")); setCardField("#record-membership-account", item.paymentAccountID); setCardField("#record-membership-status", item.status || "active"); $("#record-membership-auto").value=item.autoRenew?"auto":item.renewUnknown?"unknown":"manual"; setCardField("#record-membership-benefits", (item.benefits || []).join("、")); setCardField("#record-membership-notes", item.notes); }
    if (type === "socialSecurity") { setCardField("#record-social-month", item.month); setCardField("#record-social-city", item.city); setCardField("#record-social-employer", item.employer); setCardField("#record-social-employee-base", item.employeeBase); setCardField("#record-social-employer-base", item.employerBase); setCardField("#record-social-pension-employee", item.pensionEmployee); setCardField("#record-social-pension-employer", item.pensionEmployer); setCardField("#record-social-medical-employee", item.medicalEmployee); setCardField("#record-social-medical-employer", item.medicalEmployer); setCardField("#record-social-unemployment-employee", item.unemploymentEmployee); setCardField("#record-social-unemployment-employer", item.unemploymentEmployer); setCardField("#record-social-provident-employee", item.providentFundEmployee); setCardField("#record-social-provident-employer", item.providentFundEmployer); setCardField("#record-social-provident-rate", item.providentFundRate===null||item.providentFundRate===undefined?"":Number((Number(item.providentFundRate)*100).toFixed(2))); setCardField("#record-social-status", item.status || "draft"); setCardField("#record-social-paid", item.paidAt ? financeDay(item.paidAt) : ""); setCardField("#record-social-note", item.note); }
  }
  if(type==='benefit'){
    const rule=item?.travelRule||{};
    $('#record-benefit-scene').value=rule.scene||'none';$('#benefit-travel-fields').hidden=!rule.scene||rule.scene==='none';
    $('#record-benefit-locations').value=(rule.locations||[]).join('，');$('#record-benefit-usage-cost').value=rule.usageCost??'';$('#record-benefit-travelers').value=rule.maxTravelers??'';$('#record-benefit-booking-hours').value=rule.bookingHours??'';$('#record-benefit-booking-url').value=rule.bookingURL||'';$('#record-benefit-rule-notes').value=rule.notes||'';$('#record-benefit-rule-verified').checked=rule.verified===true;
  }
  if (type === "socialSecurity") {
    const targetMonth=preset.month||financeDay().slice(0,7);
    const review=!item?reviewFor(state,targetMonth,'security'):null;
    const draft=!item?monthlySecurityDraft(state,targetMonth):null;
    $('#record-form').monthly=review;
    if(review){
      $('#record-social-month').disabled=true;
      $('#record-social-status').value='confirmed';
      $('#submit-record').textContent='确认录入';
    }
    if(draft){
      $("#record-dialog-title").textContent="核对 "+draft.month+" 缴费";
      const fields={city:'city',employer:'employer','employee-base':'employeeBase','employer-base':'employerBase','fund-employee-base':'providentFundEmployeeBase','fund-employer-base':'providentFundEmployerBase','pension-employee':'pensionEmployee','pension-employer':'pensionEmployer','medical-employee':'medicalEmployee','medical-employer':'medicalEmployer','unemployment-employee':'unemploymentEmployee','unemployment-employer':'unemploymentEmployer','injury-employee':'injuryEmployee','injury-employer':'injuryEmployer','maternity-employee':'maternityEmployee','maternity-employer':'maternityEmployer','provident-employee':'providentFundEmployee','provident-employer':'providentFundEmployer'};
      for(const [suffix,key] of Object.entries(fields))setCardField('#record-social-'+suffix,draft[key]??'');
      setCardField('#record-social-provident-rate',draft.providentFundRate===null?'':Number((draft.providentFundRate*100).toFixed(6)));
    }
    $('#record-form').securityCalculation=item?.calculation||draft?.calculation||null;
    for(const [suffix,key] of [['fund-employee-base','providentFundEmployeeBase'],['fund-employer-base','providentFundEmployerBase']])if(item)setCardField('#record-social-'+suffix,item.missingFields?.includes(key)?'':item[key]??'');
    if (preset.month) $("#record-social-month").value = preset.month;
    for (const [id,key] of [["employee-base","employeeBase"],["employer-base","employerBase"],["pension-employee","pensionEmployee"],["pension-employer","pensionEmployer"],["medical-employee","medicalEmployee"],["medical-employer","medicalEmployer"],["unemployment-employee","unemploymentEmployee"],["unemployment-employer","unemploymentEmployer"],["provident-employee","providentFundEmployee"],["provident-employer","providentFundEmployer"]]) if(item?.missingFields?.includes(key)) setCardField("#record-social-"+id,"");
    for (const [id,key] of [["injury-employee","injuryEmployee"],["injury-employer","injuryEmployer"],["maternity-employee","maternityEmployee"],["maternity-employer","maternityEmployer"]]) setCardField("#record-social-"+id,item?.missingFields?.includes(key)?"":item?.[key] ?? draft?.[key] ?? "");
  }
  if (type === "possession") {
    $("#record-possession-icon").value = inventoryIconLabel(item?.displayIcon) ? item.displayIcon : "";
    $("#record-possession-acquisition").value = item?.acquisitionMode || preset.acquisitionMode || "purchase";
    if (!item && preset.purchaseStatus) $("#record-possession-status").value = preset.purchaseStatus;
    if (!item && preset.acquisitionMode === "opening") { $("#record-dialog-title").textContent = "补录已有资产"; $("#record-possession-date").value = ""; }
    renderPossessionIconPreview();
  }
  updatePossessionPurchaseFields();
  if(type==='hobby' && !id && preset.start){
    const [key,name,category]=preset.start;
    if(key!=='generic')setCardField('#record-name',name);
    setCardField('#record-hobby-category',category);
    setCardField('#record-hobby-profile',key);
  }
  if (type === "possession" && preset.hobbyID) $("#record-possession-hobby").value = preset.hobbyID;
  if(type==="commitment"&&preset.suggested&&!item){
    const c=preset.suggested;
    setCardField("#record-name",c.name);
    for(const [key,value] of Object.entries({frequency:"monthly",kind:c.kind,day:c.day,cash:c.accountID,amount:c.amount,start:c.start}))setCardField("#record-commitment-"+key,value);
    $("#record-commitment-auto").checked=true;
    $("#record-dialog-title").textContent="核对周期计划 · 下月起";
  }
  if(type==="commitment")syncCommitmentFields(true,item?.category||preset.suggested?.category);
  if (type === "commitment" && preset.hobbyID) $("#record-commitment-hobby").value = preset.hobbyID;
  if(type==='membership'){
    const cycle=$('#record-membership-cycle');
    cycle.querySelector('option[value=""]')?.remove();
    cycle.required=Boolean(preset.purchaseGroupKey);
    if(preset.purchaseGroupKey){
      setCardField('#record-membership-name',preset.name);
      setCardField('#record-membership-price',preset.price);
      setCardField('#record-membership-account',preset.accountID||'');
      setCardField('#record-membership-next','');
      setCardField('#record-membership-category','其他');
      $('#record-membership-auto').value='unknown';
      cycle.prepend(new Option('选择计费周期',''));
      cycle.value='';
    }
  }else $('#record-membership-cycle').required=false;
  if(type==='benefit'&&!item){
    $('#record-benefit-quantity').value=1;
    if(preset.scene&&preset.scene!=='none'){
      $('#record-benefit-scene').value=preset.scene;
      $('#benefit-travel-fields').hidden=false;
      $('#record-benefit-category').value='出行';
      $('#record-name').value=preset.scene==='rail'?'高铁贵宾厅':'机场贵宾厅';
    }
  }
  if (type === "benefit" && preset.linkedAccountID) $("#record-benefit-account").value = preset.linkedAccountID;
  if(type==='account')syncPaymentFields();
  $("#record-dialog").showModal();
  window.setTimeout(() => {
    const focusTarget = type === "budget" ? "#record-budget-month" : type === "membership" ? "#record-membership-name" : type === "socialSecurity" ? "#record-social-month" : "#record-name";
    $(focusTarget).focus();
  }, 60);
}

function renderPossessionIconPreview() {
  if ($("#record-type").value !== "possession") return;
  const displayIcon = $("#record-possession-icon").value;
  const icon = inventoryIcon({
    displayIcon,
    name: $("#record-name").value,
    category: $("#record-possession-category").value,
    purchaseStatus: $("#record-possession-status").value,
  });
  const preview = $("#record-possession-icon-preview");
  if (preview.firstElementChild?.dataset.inventoryIcon !== icon) preview.innerHTML = inventoryArt(icon);
  const caption = $("#record-possession-icon-caption");
  const label = displayIcon ? `手动选择 · ${inventoryIconLabel(icon)}` : `自动匹配 · ${inventoryIconLabel(icon)}`;
  if (caption.textContent !== label) caption.textContent = label;
}

function updatePossessionPurchaseFields() {
  const item = recordFor("possession", $("#record-id").value);
  const isPossession = $("#record-type").value === "possession";
  const planned = $("#record-possession-status").value === "planned";
  const purchasedAlready = Boolean(item) && item.purchaseStatus !== "planned";
  $("#record-possession-purchase-date-field").hidden = !isPossession || planned;
  $("#record-possession-target-date-field").hidden = !isPossession || !planned;
  $("#record-possession-priority-field").hidden = !isPossession || !planned;
  $("#record-possession-funding-field").hidden = !isPossession || !planned;
  const opening = $("#record-possession-acquisition").value === "opening";
  $("#record-possession-acquisition-hint").textContent = opening ? "仅补录已有家底，不新增支出、不扣账户余额；购入日期不清楚时可留空。" : "本次新购将同步记录一笔支出，从所选付款账户扣款。";
  $("#record-possession-acquisition-field").hidden = !isPossession || planned || purchasedAlready;
  $("#record-possession-account-field").hidden = !isPossession || planned || purchasedAlready || opening;
  if (isPossession && !planned && !purchasedAlready && $("#record-possession-funding-account").value && (item?.purchaseStatus === "planned" || !$("#record-possession-account").value)) $("#record-possession-account").value = $("#record-possession-funding-account").value;
  const funding = account(state, $("#record-possession-funding-account").value);
  $("#record-possession-funding-hint").textContent = funding ? `当前余额 ${formatMoney(currentBalance(state, funding.id))}，进度将随账户流水实时变化` : "关联真实储蓄余额，不会重复创建一笔虚拟存款";
}

// Keep foregrounds and their surfaces in the same palette in every frame.
let paletteFrame;
function changePalette() {
  const root = document.documentElement;
  root.dataset.changingPalette = "";
  if (paletteFrame) cancelAnimationFrame(paletteFrame);
  paletteFrame = requestAnimationFrame(() => {
    paletteFrame = requestAnimationFrame(() => { delete root.dataset.changingPalette; });
  });
}

function applyTheme() {
  const effective = preferences.theme === "system"
    ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
    : preferences.theme;
  const more = preferences.contrast === "system"
    ? window.matchMedia("(prefers-contrast: more)").matches
    : preferences.contrast === "more";
  const contrast = more ? "more" : "standard";
  const themeChanged=document.documentElement.dataset.theme!==effective;
  const paletteChanged=themeChanged || document.documentElement.dataset.contrast!==contrast;
  if (paletteChanged) changePalette();
  document.documentElement.dataset.contrast = contrast;
  $("#preference-contrast").value = preferences.contrast;
  $("#appearance-contrast-note").textContent = more
    ? "已增强正文、日期和输入框的对比度，简化背景纹理。"
    : "当前为标准对比度。选择增强可让浅色和深色界面的文字更清晰。";
  document.documentElement.dataset.theme = effective;
  document.documentElement.style.colorScheme = effective;
  syncAccountTheme();
  if(themeChanged)window.dispatchEvent(new window.CustomEvent('erp-theme-change',{detail:effective}));
  if(paletteChanged&&activeView==='calendar'&&terrain?.data)renderTerrain();
  if(paletteChanged)for(const name of activeView==='assets'?['assets','possessions']:[activeView])if(scenes[name]?.data)renderScene(name,scenes[name].data,scenes[name].handlers);
  if(paletteChanged&&activeView==='dashboard')renderWater();
  for(const radio of $$("#preference-theme input"))radio.checked=radio.value===preferences.theme;
  travelChart?.redraw();
  document.querySelector('meta[name="theme-color"]').content = PRODUCT.theme[effective];
}

// 外观三件套与主题同源：都从 preferences 派生，挂到 <html> 上由 theme.css 消费。
function applyAccent() {
  document.documentElement.dataset.accent = ACCENT_OPTIONS.includes(preferences.accent) ? preferences.accent : "mono";
  $$("#preference-accent [data-accent-option]").forEach((button) => {
    const active = button.dataset.accentOption === preferences.accent;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}
function applyFontScale() {
  document.documentElement.dataset.fontScale = ["compact", "standard", "large"].includes(preferences.fontScale) ? preferences.fontScale : "standard";
}
function applyReduceMotion() {
  document.body.classList.toggle("reduce-motion", preferences.reduceMotion === true);
  const toggle = $("#preference-motion");
  if (toggle) {
    const systemReduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    $("#appearance-motion-note").textContent=preferences.reduceMotion?"此工作台已减弱动效。":systemReduced?"系统已开启减弱动效，工作台已跟随。":"关闭时跟随设备的动效设置。";
    toggle.setAttribute("aria-checked", String(preferences.reduceMotion === true));
    toggle.classList.toggle("is-on", preferences.reduceMotion === true);
  }
}

function setTheme(theme) {
  preferences.theme = [ "light", "dark", "system" ].includes(theme) ? theme : "system";
  savePreferences();
  applyTheme();
}

async function quickCommit(input, successMessage) {
  try {
    await commitLog(input);
    renderAfterMutation();
    toast(successMessage);
  } catch (error) {
    toast(error instanceof ValidationError ? error.message : "操作失败，请稍后重试", "error");
  }
}

document.addEventListener("click", async (event) => {
  const notificationChip = event.target.closest("[data-notification-filter]");
  if (notificationChip) { notificationFilter = notificationChip.dataset.notificationFilter; renderNotifications(); return; }
  const refreshRates = event.target.closest("[data-refresh-rates]");
  if (refreshRates) {
    if(!appReady||authUser?.sharedRole==='read')return;
    const panel=refreshRates.closest('details'),scope=scopedKeys().state;
    const status=panel.querySelector('[data-rates-status]');
    const fields=Array.from(panel.querySelectorAll('[data-rate-key]'));
    const values=fields.map(input=>input.value);
    const save=panel.querySelector('[data-save-rates]');
    save.disabled=refreshRates.disabled=true;
    status.hidden=false;status.textContent='正在获取汇率…';
    try {
      const response = await fetch("/api/reference-rates",{signal:AbortSignal.timeout(10000)});
      if (!response.ok) throw new Error("汇率源不可用，请手动填写。");
      const payload = await response.json();
      if(!panel.isConnected||scope!==scopedKeys().state)return;
      const iso = {美元:'USD',港币:'HKD',欧元:'EUR',日元:'JPY',英镑:'GBP'};
      let changed=0;
      fields.forEach((input,i)=>{
        const key=input.dataset.rateKey;
        const code=iso[key]||key.toUpperCase();
        const rate=Number(payload.rates?.[code]);
        if(!Number.isFinite(rate)||rate<=0||input.value!==values[i]||input.dataset.touched)return;
        input.value=Number((1/rate).toPrecision(7));
        changed++;
      });
      if(changed)panel.dataset.edited='true';
      status.textContent=changed?`已预填 ${changed} 项。${payload.asOf?'参考日期 '+financeDay(payload.asOf)+'。':''}手动编辑和未匹配的币种已保留，请核对后保存。`:'没有可预填的币种，已保留当前填写的内容。';
    } catch {status.textContent='暂时无法获取汇率，已保留原值，可以手动修改。';}
    finally{save.disabled=refreshRates.disabled=false;}
    return;
  }
  const saveRates = event.target.closest("[data-save-rates]");
  if (saveRates) {
    if(!appReady||authUser?.sharedRole==='read')return;
    const rates=Object.create(null),panel=saveRates.closest('details');
    for(const input of panel.querySelectorAll('[data-rate-key]')){
      if(input.value===''&&!input.validity.badInput&&!input.defaultValue)continue;
      if(!input.validity.valid||!Number.isFinite(input.valueAsNumber)||input.valueAsNumber<=0){
        input.focus();return toast('请填写大于 0 的有效汇率','error');
      }
      rates[input.dataset.rateKey]=input.valueAsNumber;
    }
    saveRates.disabled=true;
    try {
      await commitRecord({recordType:"rates",rates});
      delete panel.dataset.edited;
      renderAssets();
      toast("汇率已更新，资产与负债已按新汇率折算");
    } catch (error) {
      toast(error instanceof ValidationError ? error.message : "保存失败", "error");
    }finally{saveRates.disabled=false;}
    return;
  }
  if (event.target.closest("[data-dashboard-insights]")) { $("#stats-month").value = $("#dashboard-month").value; statsMode = "month"; activeView = "insights"; renderViewState(); renderActiveView(); return; }
  if (event.target.closest("[data-copy-briefing]")) return copyMonthlyBriefing();
  const commandOpen = event.target.closest("[data-open-command]");
  if (commandOpen) return openCommandPalette();
  const commandRow = event.target.closest("[data-command-index]");
  if (commandRow && commandMatches[Number(commandRow.dataset.commandIndex)]) return runCommandMatch(commandMatches[Number(commandRow.dataset.commandIndex)]);
  const accountLedgerButton = event.target.closest("[data-account-ledger]");
  if (accountLedgerButton) {
    accountLedgerButton.closest("#possession-detail-dialog")?.close();
    return openAccountLedger(accountLedgerButton.dataset.accountLedger,accountLedgerButton.dataset.ledgerMonth);
  }
  if (event.target.closest("[data-export-backup]")) return exportBackup();
  if (event.target.closest("[data-export-csv]")) return exportLogsCSV();
  if (event.target.closest("[data-import-backup]")) return $("#import-data").click();
  if (event.target.closest("#about-intro [data-reopen-setup]")) return showWelcome({review:true});
  if (event.target.closest("[data-reopen-setup]")) return openFirstSetup();
  if (event.target.closest("[data-dismiss-setup]")) { localStorage.setItem(`${scopedKeys().state}:setup-dismissed`, "true"); renderDashboard(); return; }
  if (event.target.closest("[data-add-empty-card]")) return openCardDialog();
  if (event.target.closest("[data-reset-data]")) return backupCenter.replace("reset");
  if (event.target.closest("[data-toggle-push]")) return togglePushNotifications();
  if (event.target.closest("[data-mark-notifications-read]")) {
    markNotificationsRead();
    renderNotifications();
    toast("消息已全部标为已读");
    return;
  }
  if (event.target.closest("[data-restore-pre-import]")) return backupCenter.replace("point");
  const portfolioFilter = event.target.closest("[data-portfolio-filter]");
  if (portfolioFilter) {
    cardPortfolioView = { ...cardPortfolioView, filter: portfolioFilter.dataset.portfolioFilter };
    renderCardManager();
    return;
  }
  const portfolioGroup = event.target.closest("[data-portfolio-group]");
  if (portfolioGroup) {
    cardPortfolioView = { ...cardPortfolioView, group: portfolioGroup.dataset.portfolioGroup };
    renderCardManager();
    return;
  }
  const perkRange = event.target.closest("[data-perk-range]");
  if (perkRange) {
    perkRangeDays = Number(perkRange.dataset.perkRange) === 30 ? 30 : 7;
    renderPerkPlan();
    return;
  }
  const targetAccount=event.target.closest("[data-calibrate-id]");
  if(targetAccount)return openLogDialog("balanceAdjustment",{calibrateID:targetAccount.dataset.calibrateId});
  const calibrate = event.target.closest("[data-open-calibrate]");
  if (calibrate) return state.accounts.length ? openLogDialog("balanceAdjustment") : openRecordDialog("account");
  const open = event.target.closest("[data-open-log]");
  if (open) return openLogDialog(open.dataset.quickKind || "expense");
  if (event.target.closest("[data-new-credit-card]")) return openCardDialog();
  const editCard = event.target.closest("[data-edit-card]");
  if (editCard) return openCardDialog(editCard.dataset.editCard);
  const hobbyExpense = event.target.closest("[data-hobby-expense]");
  if (hobbyExpense) { if (!(state.hobbies || []).length) { toast("先建立一个兴趣，再归集开销"); return openRecordDialog("hobby"); } return openLogDialog("expense", { hobbyID: hobbyExpense.dataset.hobbyExpense, requireHobby: true }); }
  const hobbyPossession = event.target.closest("[data-hobby-possession]");
  if (hobbyPossession) return openRecordDialog("possession", "", { hobbyID: hobbyPossession.dataset.hobbyPossession });
  const editRecord = event.target.closest("[data-edit-record]");
  if (editRecord) return openRecordDialog(editRecord.dataset.recordType, editRecord.dataset.editRecord);
  const kpiFilter = event.target.closest("[data-hobby-kpi-filter]");
  if (kpiFilter) {
    const f = kpiFilter.dataset.hobbyKpiFilter;
    hobbyFilter = hobbyFilter === f ? "all" : f;
    renderHobbies();
    return;
  }
  const delBtn = event.target.closest("[data-delete-hobby]");
  if (delBtn) {
    const hobby = (state.hobbies || []).find((h) => h.id === delBtn.dataset.deleteHobby);
    if (!hobby) return;
    if (!(await confirmAction({ title: `删除「${hobby.name}」分组？`, text: "卡券、活动和技能会随档案删除。开销、装备和周期费用仍保留在账本中。", confirmLabel: "删除分组", danger: true }))) return;
    try { await commitRecord({ recordType: "hobbyDeletion", id: hobby.id }); renderAfterMutation(); toast("兴趣分组已删除，原有记录保留"); }
    catch (error) { toast(error.message || "删除失败", "error"); }
    return;
  }
  const completeBtn = event.target.closest("[data-hobby-complete]");
  if (completeBtn) {
    const hobby = (state.hobbies || []).find((h) => h.id === completeBtn.dataset.hobbyComplete);
    if (hobby && await confirmAction({ title: `归档「${hobby.name}」？`, text: "开销和装备会保留，之后可重新开始。", confirmLabel: "归档" })) {
      try { await commitRecord({ recordType: "hobbyStatus", id: hobby.id, status: "completed" }); render(); toast(`${hobby.name}已标记完成`); } catch (e) { toast(e.message, "error"); }
    }
    return;
  }
  const reopenBtn = event.target.closest("[data-hobby-reopen]");
  if (reopenBtn) {
    const hobby = (state.hobbies || []).find((h) => h.id === reopenBtn.dataset.hobbyReopen);
    if (hobby) {
      try { await commitRecord({ recordType: "hobbyStatus", id: hobby.id, status: "active" }); render(); toast(`${hobby.name}已恢复进行中`); } catch (e) { toast(e.message, "error"); }
    }
    return;
  }
  const hobbySession = event.target.closest("[data-hobby-session]");
  if (hobbySession) return openHobbyActivityEditor(hobbySession.dataset.hobbySession, hobbySession.dataset.hobbyActivityId);
  // 洞察里的「分配」跳到新的月度预算页，并把月份对齐到当前统计月份。
  if (event.target.closest("[data-goto-budget]")) {
    rememberBudgetDraft();
    budgetDraft = null;
    $("#budget-month").value = $("#stats-month").value || monthValue();
    activeView = "budget";
    renderViewState();
    renderActiveView();
    window.scrollTo({top:0,behavior:preferences.reduceMotion||window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
    return;
  }
  if (event.target.closest("[data-configure-budget]")) return openRecordDialog("budget", (activeView === "budget" ? $("#budget-month").value : $("#stats-month").value) || monthValue());
  const budgetSeed = event.target.closest("[data-budget-seed]");
  if (budgetSeed) {
    const income = Number(budgetSeed.dataset.budgetSeed || 0);
    if (!(income > 0) || authUser?.sharedRole==='read') return;
    budgetDraft = { ...(budgetDraft || budgetDraftFor($("#budget-month").value || monthValue())), income };
    applyBudgetRatios();
    return;
  }
  if (event.target.closest("[data-budget-focus-income]")) {
    const input = $("#budget-income");
    input?.focus();
    input?.select?.();
    return;
  }
  const spend=event.target.closest('[data-spend-account]');
  if(spend)return openLogDialog('expense',{accountID:spend.dataset.spendAccount});
  const editPlan=event.target.closest('[data-edit-plan]');
  if(editPlan&&authUser?.sharedRole!=='read'){
    const item=state.logs.find(log=>log.id===editPlan.dataset.editPlan);
    if(!item)return;
    editingLogID=item.id;
    renderLogEditor(item);
    if(!$('#detail-dialog').open)$('#detail-dialog').showModal();
    $('#detail-dialog [data-terms][aria-pressed=true]')?.focus({preventScroll:true});
    return;
  }
  const repayCard = event.target.closest("[data-repay-card]");
  if (repayCard) return openLogDialog("creditRepayment", { creditAccountID: repayCard.dataset.repayCard });
  const prompt = event.target.closest("[data-prompt-target]");
  if (prompt) {
    if (prompt.dataset.notificationId) markNotificationsRead([prompt.dataset.notificationId]);
    if(['commitments','memberships','phones','insurance','policyExpiry'].includes(prompt.dataset.promptTarget)&&prompt.dataset.promptSource&&prompt.dataset.promptDay)
      return openAttentionSource({target:prompt.dataset.promptTarget,sourceID:prompt.dataset.promptSource,day:prompt.dataset.promptDay});
    if(prompt.dataset.promptTarget==='documents'&&prompt.dataset.promptSource)return openRelatedRecord('documents',prompt.dataset.promptSource);
    const destination = promptDestination(prompt.dataset.promptTarget);
    activeView = destination.view;
    if(destination.digitalTab)lifeFilters.digital=destination.digitalTab;
    if (destination.tab) activeAssetTab = destination.tab;
    renderViewState();
    renderActiveView();
    $(destination.view === "assets" ? "#asset-module-title" : `#view-${destination.view}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  const notification = event.target.closest("[data-notification-id]");
  if (notification) {
    markNotificationsRead([notification.dataset.notificationId]);
    const destination = promptDestination(notification.dataset.promptTarget);
    activeView = destination.view;
    if(destination.digitalTab)lifeFilters.digital=destination.digitalTab;
    if (destination.tab) activeAssetTab = destination.tab;
    renderViewState();
    renderActiveView();
    window.scrollTo({top:0,behavior:preferences.reduceMotion||window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
    return;
  }
  const addExisting = event.target.closest("[data-add-existing-asset]");
  if (addExisting) return openRecordDialog("possession", "", {purchaseStatus:"purchased",acquisitionMode:"opening"});
  if(event.target.closest("[data-open-possession-add]"))return inventoryAddDialog.showModal();
  const inventoryItem=event.target.closest("[data-open-possession]");
  if(inventoryItem)return openInventoryDetail(inventoryItem.dataset.openPossession);
  if(event.target.closest('[data-inventory-import]'))return openSettings('integrations','access');
  const assetStage=event.target.closest('[data-asset-stage]');
  if(assetStage){
    const key=assetStage.dataset.assetStage==='possessions'?'possessions':'assets';
    const [group,field]=sceneOptions[key];
    if(scenes[key].failed)return toast('此设备暂时无法使用立体视图，请使用清单。','error');
    setViewSetting(preferences,group,field,!viewSetting(preferences,group,field));
    savePreferences();
    renderAssets();
    if(scenes[key].failed)toast('此设备暂时无法使用立体视图，请使用清单。','error');
    return;
  }
  const assetExport=event.target.closest('[data-asset-export]');
  if(assetExport&&appReady&&activeView==='assets'&&activeAssetTab===assetExport.dataset.assetExport){
    const tab=activeAssetTab,inventory=tab==='possessions',report=assetCenterSnapshot(state);
    const data=(inventory?assetPossessionsHTML:assetAccountsHTML)(state,report,assetFilters[tab]);
    if(!data.ids.length)return toast("当前没有匹配的记录","error");
    try{
      clientPlatform.downloadFile({content:assetDirectoryCSV(state,report,tab,data.ids),type:'text/csv;charset=utf-8',name:`${inventory?'实物清单':'账户明细'}-${financeDay()}.csv`});
    }catch{toast("导出失败，请稍后重试","error");}
    return;
  }
  const inventoryLayout = event.target.closest("[data-inventory-layout]");
  if (inventoryLayout) {
    setViewSetting(preferences,"assets","inventoryLayout",inventoryLayout.dataset.inventoryLayout);
    savePreferences();
    renderAssets();
    return;
  }
  const inventoryFilter=event.target.closest("[data-inventory-filter]");
  if(inventoryFilter){
    const filter=inventoryFilter.dataset.inventoryFilter;
    assetFilters.possessions.kind=assetFilters.possessions.kind===filter?"all":filter;
    renderAssets();
    $(`[data-inventory-filter="${filter}"]`)?.focus({preventScroll:true});
    return;
  }
  if (event.target.closest("[data-new-asset-plan]")) return openRecordDialog("possession", "", {purchaseStatus:"planned"});
  const valuation = event.target.closest("[data-value-possession]");
  if (valuation) return openAssetValuation(valuation.dataset.valuePossession);
  const checkAccount=event.target.closest('[data-account-check]');
  if(checkAccount){
    assetFilters.accounts=defaultAssetFilters('accounts',checkAccount.dataset.accountCheck);
    renderAssets();syncWorkspaceRoute();
    $('#asset-directory-toolbar').scrollIntoView?.({block:'nearest'});
    return;
  }
  if (event.target.closest("[data-reset-asset-filters]")) {
    if (assetFilters[activeAssetTab]) assetFilters[activeAssetTab] = defaultAssetFilters(activeAssetTab);
    renderAssets(); syncWorkspaceRoute(); $("#asset-search").focus({preventScroll:true}); return;
  }
  const assetJump = event.target.closest("[data-asset-jump]");
  if (assetJump) {
    activeView = "assets";
    activeAssetTab = assetJump.dataset.assetJump;
    if (assetFilters[activeAssetTab]) assetFilters[activeAssetTab] = defaultAssetFilters(activeAssetTab,assetJump.dataset.assetKind);
    renderViewState();
    renderActiveView();
    return;
  }
  if(event.target.closest('[data-security-settings]'))return securitySettings.open(securityMonth||financeDay().slice(0,7));
  const securityAdd=event.target.closest('[data-security-add]');if(securityAdd)return openRecordDialog('socialSecurity','',{month:securityAdd.dataset.securityAdd});
  const createRecord = event.target.closest("[data-create-record]");
  if(createRecord)return openRecordDialog(createRecord.dataset.createRecord,'',createRecord.dataset.createRecord==='socialSecurity'?{month:securityMonth||financeDay().slice(0,7)}:{});
  const securityTrend = event.target.closest("[data-security-month]");
  if (securityTrend||event.target.closest('[data-security-current]')) {
    securityMonth=securityTrend?.dataset.securityMonth||financeDay().slice(0,7);
    renderAssets();renderPrimaryAction();syncWorkspaceRoute();
    $('#asset-overview').scrollIntoView({block:'nearest'});
    return;
  }
  if(event.target.closest('[data-security-export]')){
    const report=securityReport(state,securityMonth);
    if(!report.yearRows.length)return;
    try{clientPlatform.downloadFile({content:securityCSV(report),name:`五险一金-${report.year}年截至${report.cutoff}.csv`,type:'text/csv;charset=utf-8'});}
    catch{toast('导出失败，请稍后再试','error');}
    return;
  }
  // 设置分区跳转：分区按钮和「提醒设置 →」这类跨页入口都走这里。
  // 注意它必须排在 [data-view] 之前——分区按钮不挂 data-view，
  // 依赖 data-view 的元素也不会被误判成导航。
  const settingsTab = event.target.closest("[data-settings-tab]");
  if (settingsTab) {
    openSettings(settingsTab.dataset.settingsTab,settingsTab.dataset.settingsSection);
    return;
  }
  const aboutTab = event.target.closest("[data-about-tab]");
  if(aboutTab&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey){
    event.preventDefault();selectAbout(aboutTab.dataset.aboutTab);return;
  }
  const nav = event.target.closest("[data-view]");
  if (nav) {
    event.preventDefault();
    rail.close();
    $("#mobile-more-sheet").close();
    activeView = defaultView(nav.dataset.view);
    useViewDefaults(activeView);
    if(activeView==="assets"){
      activeAssetTab=nav.dataset.assetTarget||"accounts";
      if(activeAssetTab==="accounts")assetFilters.accounts=defaultAssetFilters("accounts");
    }
    renderViewState();
    renderActiveView();
    if(event.detail===0)window.requestAnimationFrame(()=>$("#page-title").focus({preventScroll:true}));
    window.scrollTo({top:0,behavior:preferences.reduceMotion||window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
    return;
  }
  const quick = event.target.closest("[data-quick-kind]");
  if (quick?.dataset.quickKind==="income"&&["income","income-monthly"].includes(activeView))return openIncomeEntry();
  if (quick) return openLogDialog(quick.dataset.quickKind,quick.dataset.quickKind==='creditRepayment'&&activeView==='cards-billing'?{creditAccountID:billingCardID}:{});
  const filter = event.target.closest("[data-log-filter]");
  if (filter) {
    activeLogFilter = filter.dataset.logFilter;
    applyLogFilters();
    $('#log-filters .active')?.focus({preventScroll:true});
    return;
  }
  const loadMore = event.target.closest("[data-load-more-logs]");
  if (loadMore) { logRenderLimit += preferences.pageSize; renderLogs(); return; }
  if (event.target.closest("[data-clear-log-filters]")) { resetLogFilters(); applyLogFilters(); return; }
  const copyAmount = event.target.closest("[data-copy-amount]");
  if (copyAmount) {
    const value = Number(copyAmount.dataset.copyAmount);
    clientPlatform.copyText(String(value)).then(() => toast("金额已复制")).catch(() => toast("复制失败", "error"));
    return;
  }
  const editButton = event.target.closest("[data-edit-log]");
  if (editButton) { editingLogID = editButton.dataset.editLog; const item = state.logs.find((candidate) => candidate.id === editingLogID); if (item) renderLogEditor(item); return; }
  if (event.target.closest("#cancel-log-edit")) {
    openLogDetail(editingLogID);
    $('#detail-dialog [data-edit-log]')?.focus({preventScroll:true});
    return;
  }
  const saveEdit = event.target.closest("#save-log-edit");
  if (saveEdit) return saveLogEdit(saveEdit.dataset.logId);
  const duplicateButton = event.target.closest("[data-duplicate-log]");
  if (duplicateButton) {
    const source = state.logs.find((item) => item.id === duplicateButton.dataset.duplicateLog);
    if (source) {
      $("#detail-dialog").close();
      duplicateLog(source);
    }
    return;
  }
  const deleteLogButton = event.target.closest("[data-delete-log]");
  if (deleteLogButton) {
    const logID = deleteLogButton.dataset.deleteLog;
    const removedItem = state.logs.find((item) => item.id === logID);
    if (!removedItem || authUser?.sharedRole==='read'||deleteLogButton.disabled) return;
    if (!apiAvailable && authUser?.id) {
      $('#delete-log-error').textContent='账本离线，请恢复连接后再删除。';
      return;
    }
    const policy=logAmountPolicy(state,removedItem);
    const money=policy.amount?nativeAmount(policy.amount,policy.currency):'';
    const impact=removedItem.kind==='benefitRedemption'?'本次核销的权益会退回。':
      removedItem.kind==='purchaseRefund'?'原消费保留，可退金额会恢复。':
      removedItem.kind==='fixedAssetPurchase'||removedItem.purchaseAutomation?.kind==='possession'?'关联实物将移出购买统计。':
      removedItem.cardInstallmentTerms?'分期计划也会移除。':'';
    const expected=detailSnapshot;
    const generation=bootGeneration;
    if (!(await confirmAction({title:'删除这笔记录？',
      text:`${financeDay(removedItem.occurredAt)} · ${removedItem.title} ${money}\n删除会撤销这笔变动。${impact}可在本机「数据与备份 → 回收站」恢复。`,
      confirmLabel:'确认删除',danger:true})))return;
    if(!deleteLogButton.isConnected||generation!==bootGeneration||expected!==detailSnapshot)return;
    deleteLogButton.disabled=true;
    setLoading(true);
    try {
      if(!apiAvailable&&authUser?.id)throw new ValidationError('连接已断开，请恢复连接后再删除。');
      if (apiAvailable) {
        await sendLogChange(logID,'DELETE',{},expected);
      } else {
        const next = removeLog(state, logID);
        savePendingOperations(pendingOperations().filter((item) => item.input?.id !== logID));
        state = next;
      }
      let recycled=true;
      const entry={log:removedItem,deletedAt:new Date().toISOString()};
      try {
        const key=scopedKeys().state+':recycle';
        const recycle = JSON.parse(localStorage.getItem(key) || "[]");
        recycle.unshift(entry);
        localStorage.setItem(key,JSON.stringify(recycle.slice(0,50)));
      } catch (_) { recycled=false; }
      persistLocal();
      $("#detail-dialog").close();
      renderAfterMutation();
      if(recycled)toast('记录已删除，已撤销本笔变动','success',{label:'恢复',duration:9000,onClick:()=>backupCenter.restoreEntry(entry)});
      else toast('已删除，但本机回收站保存失败','error');
    } catch (error) {
      if (error.conflict) return showLogConflict(logID,error);
      const message=error instanceof Error ? error.message : "删除失败";
      if ($('#delete-log-error')) $('#delete-log-error').textContent=message;
      else toast(message,'error');
    } finally {
      deleteLogButton.disabled=false;
      setLoading(false);
    }
    return;
  }
  if (event.target.closest("[data-open-tag-manager]")) return openTagManager();
  const tagDelete = event.target.closest("[data-tag-delete]");
  if (tagDelete) return applyTagChange(tagDelete.dataset.tagDelete, "");
  const tagRenameBtn = event.target.closest("[data-tag-rename-go]");
  if (tagRenameBtn) {
    const name = tagRenameBtn.dataset.tagRenameGo;
    const input = tagRenameBtn.closest('.tag-management-row').querySelector('[data-tag-rename]');
    return input?.value?.trim() ? applyTagChange(name, input.value.trim()) : toast("先填写新标签名", "error");
  }
  const linkBenefit = event.target.closest("[data-link-benefit]");
  if (linkBenefit) return openRecordDialog("benefit", "", { linkedAccountID: linkBenefit.dataset.linkBenefit });
  const analyticsButton = event.target.closest("[data-card-analytics]");
  if (analyticsButton) return openCardAnalytics(analyticsButton.dataset.cardAnalytics);
  const passUse = event.target.closest('[data-hobby-pass-use]');
  if (passUse) { useHobbyPass(passUse.dataset.hobbyId, passUse.dataset.hobbyPassUse); return; }
  const passEdit = event.target.closest('[data-hobby-pass-edit]');
  if (passEdit) { openHobbyPassEditor(passEdit.dataset.hobbyId, passEdit.dataset.hobbyPassEdit); return; }
  const passAdd = event.target.closest('[data-hobby-pass-add]');
  if (passAdd) { openHobbyPassEditor(passAdd.dataset.hobbyPassAdd, ''); return; }
  const skillToggle = event.target.closest('[data-hobby-skill]');
  if (skillToggle) {
    const [hobbyID, rawIndex] = skillToggle.dataset.hobbySkill.split(':');
    toggleHobbySkill(hobbyID, Number(rawIndex));
    return;
  }
  if (event.target.closest('[data-hobby-skills-edit]')) {
    openHobbySkillsEditor(event.target.closest('[data-hobby-skills-edit]').dataset.hobbySkillsEdit);
    return;
  }
  const childHit = event.target.closest('[data-skill-child]');
  if (childHit) {
    const [skillIndex, childIndex] = childHit.dataset.skillChild.split(':').map(Number);
    toggleSkillChild(skillIndex, childIndex);
    return;
  }
  const skillHit = event.target.closest('[data-character-skill]');
  if (skillHit) { openCharacterEditor({ kind: 'skill', index: Number(skillHit.dataset.characterSkill) }); return; }
  if (event.target.closest('[data-character-add-skill]')) { openCharacterEditor({ kind: 'skill', index: -1 }); return; }
  const auditPage = event.target.closest("[data-audit-page]");
  if (auditPage) {
    adminEventPage = auditPage.dataset.auditPage === "next" ? adminEventPage + 1 : Math.max(1, adminEventPage - 1);
    loadAdminAudit();
    return;
  }
  const row = event.target.closest("[data-log-id]");
  if (row) { row.closest("#account-ledger-dialog, #travel-detail-dialog, #ledger-changes")?.close(); return openLogDetail(row.dataset.logId); }
  const template=event.target.closest('[data-benefit-template]');
  if(template)return openRecordDialog('benefit','',{scene:template.dataset.benefitTemplate});
  if(event.target.closest('[data-benefit-reset]')){benefitFilter={};renderAssets();return;}
  const jumpBenefit=event.target.closest('[data-benefit-jump]');
  if(jumpBenefit){
    const id=jumpBenefit.dataset.benefitJump;
    benefitFilter={};renderAssets();
    const card=$$('[data-benefit-card]').find(r=>r.dataset.benefitCard===id);
    card?.focus({preventScroll:true});card?.scrollIntoView({block:'center'});
    return;
  }
  if(event.target.closest('[data-benefit-export]')){
    try{
      clientPlatform.downloadFile({content:benefitCSV(benefitReport(state,benefitFilter)),type:'text/csv;charset=utf-8',name:`生活权益-${financeDay()}.csv`});
    }catch{toast('导出失败，请稍后再试','error');}
    return;
  }
  const customBenefit=event.target.closest('[data-benefit-custom]');
  if(customBenefit){
    const id=customBenefit.dataset.benefitCustom;
    const item=state.benefits.find(r=>r.id===id);
    if(!item)return;
    const last=item.expiresAt?financeDay(item.expiresAt):'';
    const date=last&&last<financeDay()?last:financeDay();
    return openLogDialog('benefitRedemption',{benefitID:id,date,amount:1});
  }
  const redeem=event.target.closest('[data-redeem-benefit]');
  if(redeem){
    const item=state.benefits.find(r=>r.id===redeem.dataset.redeemBenefit);
    if(!item||authUser?.sharedRole==='read'||!appReady||redeem.disabled)return;
    redeem.disabled=true;
    try{await quickCommit({kind:'benefitRedemption',benefitID:item.id,amount:1,title:item.name+'核销',occurredAt:new Date().toISOString()},item.name+' 已核销 1 次');}
    finally{redeem.disabled=false;}
    return;
  }
  const deferBtn = event.target.closest("[data-defer-commitment]");
  if (deferBtn) {
    const id = deferBtn.dataset.deferCommitment;
    const row = state.commitments.find(item=>item.id===id);
    if (!row) return;
    const day = deferBtn.dataset.periodDay;
    const resume = deferBtn.dataset.resume==='true';
    const title = resume ? "恢复本期" : "暂缓本期";
    const message = resume ? "恢复这一次计划，自动入账规则也会重新生效。" : "只跳过这一次，不生成流水，也不扣减剩余期数。";
    if (!(await confirmAction({title,text:row.name+' · '+day+'。'+message,confirmLabel:title}))) return;
    try {
      await commitRecord({recordType:'commitmentDeferral',commitmentID:id,day,resume});
      renderAfterMutation();
      toast(resume ? '已恢复本期计划' : '已暂缓本期，后续计划不变');
    } catch (error) { toast(error.message, "error"); }
    return;
  }
  const trigger = event.target.closest("[data-trigger-commitment]");
  if (trigger) return openLogDialog('commitmentTrigger',{commitmentID:trigger.dataset.triggerCommitment});
});

$("#log-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if(!$("#quick-entry").hidden&&$("#quick-entry-text").value.trim())return applyQuickEntry();
  if(entryHasSentence())return $("#entry-split").click();
  const form = new FormData(event.currentTarget);
  if(activeLogKind==='expense'){
    const category=$("#entry-new-category").required?$("#entry-new-category").value.trim():form.get("transactionCategory");
    if(!category){
      $("#form-error").textContent="请选择或填写消费分类";
      if($("#entry-new-category").required)$("#entry-new-category").focus();
      else showEntryCategories(true);
      return;
    }
    form.set("transactionCategory",category);
  }
  if (activeLogKind==='creditRepayment'||activeLogKind==='transfer') {
    const card=activeLogKind==='creditRepayment';
    const target=form.get(card?'creditAccountID':'toAccountID');
    const amount=evalAmountExpression(form.get('amount'));
    const repeated=state.logs.find(row=>row.kind===activeLogKind&&financeDay(row.occurredAt)===form.get('occurredAt')&&
      row.entries.some(e=>e.accountID===form.get('fromAccountID')&&e.monetaryDelta===-amount)&&
      row.entries.some(e=>e.accountID===target&&e.monetaryDelta===(card?-amount:amount)));
    if(repeated&&!(await confirmAction({title:card?'可能重复还款':'可能重复转账',text:'当天已有一笔相同账户和金额的记录，请确认这笔是另外一次。',confirmLabel:'仍然登记'})))return;
  }
  if (activeLogKind === "expense" || activeLogKind === "income") {
    const name=finalEntryName();
    if(!name){
      $("#form-error").textContent=activeLogKind==='income'?'请填写收入来源、付款方或具体分类':'请补充用途、商户或具体分类';
      $("#log-title").focus();return;
    }
    form.set('title',name);
    if(!form.get("accountID")){
      $("#form-error").textContent="请先选择记账账户";
      if(activeLogKind==="expense"){
        $("#entry-pay-picker").open=true;
        $("#entry-pay-summary").focus();
      }else $("#log-account").focus();
      return;
    }

  }
  const typedTag=$("#log-tag-search").value.trim();
  if(typedTag){
    if(!isRecordTag(typedTag)||!selectedEntryTags().includes(typedTag)&&selectedEntryTags().length>=8){
      $("#log-tag-message").textContent="请检查标签名称和数量，或清空搜索内容";
      $("#log-tag-search").focus();return;
    }
    chooseEntryTag(typedTag,true);form.set('tags',$("#log-tags").value);
  }
  const submit = $("#submit-log");
  submit.disabled = true;
  $("#form-error").textContent = "";
  try {
    const id=newID();
    const terms=form.get("cardInstallmentTerms");
    const day=String(form.get("occurredAt"));
    const occurredAt=entryMoment(day,activeLogKind);
    const input={id,cardInstallmentTerms:terms?Number(terms):undefined, tripID:activeLogKind==="expense"?$("#log-trip").value:undefined, kind: activeLogKind, amount: evalAmountExpression(form.get("amount")),  actualBalance: activeLogKind === "balanceAdjustment" ? evalAmountExpression(form.get("amount")) : undefined, title: String(form.get("title")||"").trim(), counterparty:dailyEntry()?String(form.get("counterparty")||"").trim():undefined, memo:dailyEntry()?String(form.get("memo")||"").trim():undefined, accountID: form.get("accountID"), fromAccountID: form.get("fromAccountID"), toAccountID: form.get("toAccountID"), creditAccountID: form.get("creditAccountID"), benefitID: form.get("benefitID"), category: form.get("category"), transactionCategory: activeLogKind === "expense" ? form.get("transactionCategory") : undefined, incomeCategory: activeLogKind === "income" ? $("#log-income-category").value : undefined, commitmentID: form.get("commitmentID"), paymentAccountID:activeLogKind==="commitmentTrigger"?form.get("paymentAccountID")||undefined:undefined, hobbyID: $("#hobby-field").hidden?undefined:form.get("hobbyID"), hobbyCostType: activeLogKind === "expense" && form.get("hobbyID") ? form.get("hobbyCostType") : undefined, tags: String(form.get("tags") || "").split(/[、,，]/).map((tag) => tag.trim()).filter(Boolean), employeeSocialSecurity: form.get("employeeSocialSecurity"), providentFund: form.get("providentFund"), medicalInsurance: form.get("medicalInsurance"), specialAdditionalDeduction: form.get("specialAdditionalDeduction"), occurredAt };
    if(input.tripID&&$('#log-visit').value){
      const option=entryStops?.options.get($('#log-visit').value);
      if(entryStops?.tripID!==input.tripID||!option)throw new ValidationError(localText('请重新选择站点','Choose a stop again.'));
      input.tripVisit={visitID:option.visitID,expected:option.expected};
    }
    if(['expense','income'].includes(input.kind))input.guardStatement=true;
    const duplicate=manualDuplicate(state,input);
    if(duplicate){
      const scope=reviewScope();
      if(!await confirmAction({title:duplicate.payment?localText('同日已有导入流水','Imported transaction found'):duplicate.policy?localText('同日已有保费缴纳','Premium already recorded'):duplicate.phone?localText('同日已有通信缴费','Phone bill already recorded'):duplicate.member?localText('同日已有订阅付款','Subscription payment already recorded'):'同日已有周期流水',text:sayEntryDuplicate(duplicate,day),confirmLabel:'是另一笔，继续记账'}))return;
      if(scope!==reviewScope()||!$("#log-dialog").open)return;
      input.confirmSeparate=duplicate.snapshot;
    }else{
      const similar=similarPayment(state,input);
      if(similar){
        const scope=reviewScope(),amount=Math.abs(similar.entries[0].monetaryDelta);
        if(!await confirmAction({title:localText('可能重复记账','Possible duplicate'),
          text:sayEntryDuplicate({log:similar,amount},financeDay(similar.occurredAt)),
          confirmLabel:localText('是另一笔，继续记账','Record a separate payment')}))return;
        if(scope!==reviewScope()||!$("#log-dialog").open)return;
      }
    }
    await commitLog(input);
    if (activeLogKind === "payroll") $("#stats-month").value = String(form.get("occurredAt")).slice(0, 7);
    $("#log-dialog").close();
    renderAfterMutation();
    const amt = evalAmountExpression(form.get("amount"));
    if (Number.isFinite(amt) && amt > 0) {
      preferences.recentAmounts = [amt, ...(preferences.recentAmounts || []).filter((v) => Math.abs(v - amt) > 0.004)].slice(0, 6);
      const usedCategory = String(form.get("transactionCategory") || "");
      if (activeLogKind==="expense"&&usedCategory) preferences.recentCategories = [usedCategory, ...(preferences.recentCategories || []).filter((c) => c !== usedCategory)].slice(0, 5);
      savePreferences();
    }
    const saved=state.logs.find(row=>row.id===id);
    const linked=saved?.purchaseAutomation;
    const tripLink=saved&&tripOrigin(state,saved);
    const changes=[tripLink?.visit?.name||tripLink?.trip?.title||'',isPolicyBill(saved?.renewalReceipt)?'保费缴纳':isPhoneBill(saved?.renewalReceipt)?'通信缴费':saved?.renewalReceipt?'订阅扣费':'',saved?.periodMatch?'周期收支':'',saved?.cardInstallmentTerms?`${saved.cardInstallmentTerms} 期分期`:'',linked?.profileID?(linked.kind==='possession'?'实物档案':'订阅档案'):''].filter(Boolean);
    tossCoin(objectURL(['income','salary'].includes(activeLogKind)?'moneybag':'coin'),$('.sidebar [data-nav-item="logs"]')?.getClientRects().length?$('.sidebar [data-nav-item="logs"]'):$('.sidebar [data-nav-toggle="finance"]'));
    const receipt=`${LOG_TYPE_LABELS[activeLogKind] || kind(activeLogKind).title}已保存`;
    const paid=saved&&['expense','income','fixedAssetPurchase','creditRepayment','transfer'].includes(saved.kind);
    const detail=paid?' · '+logAccounts(saved):'';
    const scope=scopedKeys().state;
    toast(receipt+detail+(changes.length?' · 已关联'+changes.join('、'):''),'success',paid?{
      label:'查看 / 修改',duration:7500,onClick:()=>{if(scope===scopedKeys().state)openLogDetail(id);}
    }:null);
    if (activeView === "logs") $("#all-logs")?.scrollTo?.({ top: 0, behavior: "smooth" });
  } catch (error) {
    $("#form-error").textContent = error instanceof ValidationError ? error.message : "写入失败，请检查输入";
  } finally {
    submit.disabled = false;
  }
});

// 原生 required 校验失败时只会弹浏览器自己的气泡，表单里的错误条保持空白，
// 用户体感是「点了保存没反应」——新增卡片最容易踩（账单日/还款日故意不预填，
// 逼用户按银行实际填，但漏填时没有任何页面内提示）。
// invalid 不冒泡，所以要在容器上用捕获阶段监听。
function reportMissingRequired(formSelector, errorSelector) {
  const form = $(formSelector);
  if (!form) return;
  form.addEventListener("invalid", (event) => {
    const field = event.target;
    // 只取 label 的第一段文字：后面往往跟着 <small> 说明，拼进错误文案会读成一句话。
    const firstText = [...(field.closest("label")?.childNodes || [])]
      .find((node) => node.nodeType === 3)?.textContent || "";
    const label = (firstText.trim() || field.getAttribute("placeholder") || field.name || localText("必填项","this field"))
      .replace(/\s+/g,localText(""," ")).slice(0,localText(12,52));
    const error = $(errorSelector);
    // 浏览器会为每个不合法字段各发一次 invalid，只保留第一个（表单从上到下第一处缺项），
    // 否则文案会被最后一个字段覆盖，和用户视线顺序相反。
    if (error && !error.textContent) error.textContent = localText(`请先填写「${label}」`,`Please fill in ${label}.`);
  }, true);
  form.addEventListener("input", () => {
    const error = $(errorSelector);
    if (error) error.textContent = "";
  }, true);
}
reportMissingRequired("#card-form", "#card-form-error");
reportMissingRequired("#log-form", "#form-error");
reportMissingRequired("#record-form", "#record-form-error");

$("#card-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const submit = $("#submit-card");
  const existing = form.get("id") ? account(state, form.get("id")) : null;
  submit.disabled = true;
  $("#card-form-error").textContent = "";
  try {
    await commitAccount({
      id: form.get("id") || undefined,
      name: form.get("name"), bankName: form.get("bankName"), bankCode: form.get("bankCode"), lastFour: form.get("lastFour"),
      cardNetwork: form.get("cardNetwork"), cardTier: form.get("cardTier"), currency: form.get("currency"), country: form.get("country"),
      sharedSourceID: form.get("sharedSourceID") || undefined, keepSharedGroup: Boolean(existing && !existing.parentCardID),
      pairedCardID: form.get("pairedCardID") || "", expectedPool: $("#card-form").dataset.expectedPool,
      expectedLimit: existing ? $("#card-form").dataset.expectedLimit : undefined, changeID: newID(),
      creditLimit: form.get("creditLimit"), openingBalance: form.get("openingBalance"), statementDay: form.get("statementDay"), dueDay: form.get("dueDay"),
      openedAt: form.get("openedAt"), expiresAt: form.get("expiresAt"),
      annualFeePolicy: form.get("annualFeePolicy"), annualFee: form.get("annualFee"),
      // 未勾选的复选框不会进入 FormData，因此显式取反补 false。
      firstYearFree: form.get("firstYearFree") === "on",
      waiver: form.get("waiver"), waiverThreshold: form.get("waiverThreshold"),
      pointsPerYuan: form.get("pointsPerYuan"), supplementaryFee: form.get("supplementaryFee"),
      sharesWaiverProgress: form.get("sharesWaiverProgress") === "on",
      coreBenefits: form.get("coreBenefits"), secondaryBenefits: form.get("secondaryBenefits"),
      foreignTransactionFee: form.get("foreignTransactionFee"), cashAdvanceFee: form.get("cashAdvanceFee"), lastLimitIncreaseAt: form.get("lastLimitIncreaseAt"), openingReward: form.get("openingReward"),
    });
    $("#card-dialog").close();
    renderAfterMutation();
    toast(existing ? "信用卡资料已更新" : "信用卡已加入账户中心");
  } catch (error) {
    $("#card-form-error").textContent = error instanceof ValidationError ? error.message : "保存失败，请检查输入";
  } finally {
    submit.disabled = false;
  }
});

$("#record-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const type = $("#record-type").value;
  const id = $("#record-id").value || undefined;
  const base = { recordType: type, id, name: $("#record-name").value, ...(event.currentTarget.dataset.purchaseGroup?{purchaseGroupKey:event.currentTarget.dataset.purchaseGroup}:{}) };
  let input;
  if (type === "account") input = { ...base, kind: $("#record-account-kind").value, institution: $("#record-institution").value, openingBalance: $("#record-opening-balance").value, currency: $("#record-account-currency").value, paymentType:$("#record-payment-type").value,paymentRegion:$("#record-payment-region").value,lastFour:$("#record-account-lastfour").disabled?"":$("#record-account-lastfour").value };
  else if (type === "benefit") input = { ...base, category: $("#record-benefit-category").value, openingQuantity: $("#record-benefit-quantity").value, unitValue: $("#record-benefit-value").value, expiresAt: $("#record-benefit-expires").value, resetCycle: $("#record-benefit-cycle").value, linkedAccountID: $("#record-benefit-account").value };
  else if (type === "possession") input = { ...base, displayIcon: $("#record-possession-icon").value, storageLocation:$("#record-possession-location").value, serialNumber:$("#record-possession-serial").value, warrantyUntil:$("#record-possession-warranty").value, category: $("#record-possession-category").value, hobbyID: $("#record-possession-hobby").value, purchaseStatus: $("#record-possession-status").value, acquisitionMode: $("#record-possession-acquisition").value, purchasePrice: $("#record-possession-price").value, purchaseDate: $("#record-possession-date").value, targetDate: $("#record-possession-target-date").value, priority: $("#record-possession-priority").value, fundingAccountID: $("#record-possession-funding-account").value, cashAccountID: $("#record-possession-account").value, platform: $("#record-possession-platform").value, memo: $("#record-possession-memo").value };
  else if (type === "commitment") input = { ...base, kind: $("#record-commitment-kind").value,frequency:$("#record-commitment-frequency").value,weekday:$("#record-commitment-weekday").value,endDate:$("#record-commitment-end").value, category: $("#record-commitment-category").value, amount: $("#record-commitment-amount").value, dueDay: $("#record-commitment-day").value, principalPart: $("#record-commitment-principal").value, totalPrincipal: $("#record-commitment-total-principal").value, totalTerms: $("#record-commitment-total-terms").value, paidTerms: $("#record-commitment-paid-terms").value, startDate: $("#record-commitment-start").value, repaymentMode: $("#record-commitment-mode").value, cashAccountID: $("#record-commitment-cash").value, liabilityAccountID: $("#record-commitment-liability").value, platform: $("#record-commitment-platform").value, hobbyID: $("#record-commitment-hobby").value, isActive: $("#record-commitment-active").checked, autoTrigger: $("#record-commitment-auto").checked };
  else if (type === "membership") input = { ...base, expectedMember:event.currentTarget.expectedMember, name: $("#record-membership-name").value, provider: $("#record-membership-provider").value, category: $("#record-membership-category").value, plan: $("#record-membership-plan").value, price: $("#record-membership-price").value, billingCycle: $("#record-membership-cycle").value, nextBillingDate: $("#record-membership-next").value, renewalDate: $("#record-membership-renewal").value, paymentAccountID: $("#record-membership-account").value, status: $("#record-membership-status").value, memberAccount:$("#record-membership-identity").value,level:$("#record-membership-level").value,acquisitionPrice:$("#record-membership-acquisition").value,entitlements:[...$("#member-terms").children].map(row=>{const [name,end,time]=row.querySelectorAll("input");return {name:name.value,end:end.value,time:time.value};}),renewUnknown:$("#record-membership-auto").value==="unknown",autoRenew: $("#record-membership-auto").value==="auto", benefits: $("#record-membership-benefits").value, notes: $("#record-membership-notes").value };
  else if (type === "socialSecurity") input = { ...base, calculation: $("#record-form").securityCalculation||undefined, providentFundEmployeeBase: $("#record-social-fund-employee-base").value, providentFundEmployerBase: $("#record-social-fund-employer-base").value, month: $("#record-social-month").value, city: $("#record-social-city").value, employer: $("#record-social-employer").value, employeeBase: $("#record-social-employee-base").value, employerBase: $("#record-social-employer-base").value, pensionEmployee: $("#record-social-pension-employee").value, pensionEmployer: $("#record-social-pension-employer").value, medicalEmployee: $("#record-social-medical-employee").value, medicalEmployer: $("#record-social-medical-employer").value, unemploymentEmployee: $("#record-social-unemployment-employee").value, unemploymentEmployer: $("#record-social-unemployment-employer").value, providentFundEmployee: $("#record-social-provident-employee").value, providentFundEmployer: $("#record-social-provident-employer").value, providentFundRate: $("#record-social-provident-rate").value===""?"":Number($("#record-social-provident-rate").value)/100, status: $("#record-social-status").value, paidAt: $("#record-social-paid").value, note: $("#record-social-note").value };
  else if (type === "hobby") input = { ...base, profileType: $("#record-hobby-profile").value, monthlyBudget: $("#record-hobby-budget").value, category: $("#record-hobby-category").value, goal: $("#record-hobby-goal").value, status: $("#record-hobby-status").value, startedAt: $("#record-hobby-started").value, targetDate: $("#record-hobby-target").value, targetSessions: $("#record-hobby-target-sessions").value, completedSessions: $("#record-hobby-completed-sessions").value, notes: $("#record-hobby-notes").value };
  else {
    const categoryBudgets = {};
    String($("#record-budget-categories").value || "").split("\n").forEach((line) => {
      const [key, value] = line.split(/[:：]/);
      if (key?.trim() && Number(value) >= 0) categoryBudgets[key.trim()] = Number(value);
    });
    input = { ...base, month: $("#record-budget-month").value, income: $("#record-budget-income").value, savings: $("#record-budget-savings").value, essential: $("#record-budget-essential").value, lifestyle: $("#record-budget-lifestyle").value, diningBudget: $("#record-dining-budget").value, categoryBudgets };
  }
  if(type==='benefit')input.travelRule={scene:$('#record-benefit-scene').value,locations:$('#record-benefit-locations').value,usageCost:$('#record-benefit-usage-cost').value,maxTravelers:$('#record-benefit-travelers').value,bookingHours:$('#record-benefit-booking-hours').value,bookingURL:$('#record-benefit-booking-url').value,notes:$('#record-benefit-rule-notes').value,verified:$('#record-benefit-rule-verified').checked};
  if (type === "socialSecurity") for (const [id,key] of [["injury-employee","injuryEmployee"],["injury-employer","injuryEmployer"],["maternity-employee","maternityEmployee"],["maternity-employer","maternityEmployer"]]) input[key]=$("#record-social-"+id).value;
  const submit = $("#submit-record");
  submit.disabled = true;
  $("#record-form-error").textContent = "";
  try {
    const review=$('#record-form').monthly;
    if(review&&type==='socialSecurity')await writeMonthly({action:'confirm',kind:'security',month:review.month,token:review.token,values:input});
    else {
      if(['possession','account'].includes(type))input.id ||= newID();
      await commitRecord(input);
      if(type==='possession'&&activeView==='visions'&&input.purchaseStatus==='planned'){
        clearDesk('visions');
        lifeFilters.visions='all';lifeSearch.visions='';
      }
      if(activeView==='assets'&&((type==='possession'&&activeAssetTab==='possessions')||(type==='account'&&activeAssetTab==='accounts'))){
        const directory=type==='possession'?assetPossessionsHTML:assetAccountsHTML;
        if(!directory(state,assetCenterSnapshot(state),assetFilters[activeAssetTab]).ids.includes(input.id)){
          assetFilters[activeAssetTab]=defaultAssetFilters(activeAssetTab);
          syncWorkspaceRoute();
        }
      }
    }
    if(type==='benefit'&&activeAssetTab==='benefits')benefitFilter={};
    if(type==='commitment'&&activeAssetTab==='commitments'){
      planDesk.query='';
      const row=state.commitments.find(r=>r.id===input.id);
      if(!row||!recurringReport(state,{...planDesk,filter:recurringFilter}).rows.some(c=>c.row.id===row.id))recurringFilter='all';
    }
    if (type === "socialSecurity") securityMonth = input.month;
    if (type === "budget") { budgetDraftCache.remove(scopedKeys().state, input.month); budgetDraft = null; }
    $("#record-dialog").close();
    renderAfterMutation();
    toast(review?"本月缴费已确认":`${id ? "资料已更新" : "资料已新增"}`);
  } catch (error) {
    $("#record-form-error").textContent = error instanceof ValidationError ? error.message : "保存失败，请检查输入";
  } finally {
    submit.disabled = false;
  }
});

$("#log-form").addEventListener("keydown",event=>{
  if(event.key==='Enter'&&['entry-account-search','entry-category-search'].includes(event.target.id))event.preventDefault();
});
$("#log-date").addEventListener("change",()=>{refreshBenefitOptions();renderEntryExisting();});
$("#log-account").addEventListener("change",()=>{if(account(state,$('#log-account').value)?.kind!=='creditCard')$("#log-installment-terms").value="";});
$("#log-form").addEventListener("input",event=>{
  if(event.target.id==='log-amount')autoRepayment=false;
  if(["log-amount","log-installment-terms","log-date","log-note"].includes(event.target.id))updateFormPreview();
});
$("#log-form").addEventListener("change", updateFormPreview);
$("#log-hobby").addEventListener("change", () => { $("#hobby-cost-type-field").hidden = activeLogKind !== "expense" || !$("#log-hobby").value; });
$("#kind-picker").addEventListener("click", (event) => { if (event.target.closest("[data-more-log-types]")) { expandedLogKinds = !expandedLogKinds; renderKindPicker(); return; } const button = event.target.closest("[data-kind]"); if (button) { if(activeLogKind!==button.dataset.kind){entryCategoryManual=false;$("#quick-entry-status").hidden=true;} activeLogKind = button.dataset.kind;
  if(activeLogKind==='creditRepayment'&&!$('#log-amount').value)prefillRepayment();
  else if(activeLogKind!=='creditRepayment'&&autoRepayment){$('#log-amount').value='';autoRepayment=false;}
  if(!['expense','fixedAssetPurchase'].includes(activeLogKind))$('#log-installment-terms').value='';
  renderKindPicker(); } });
$$("[data-amount-chip]").forEach((chip) => chip.addEventListener("click", () => {
  const field = $("#log-amount");
  const current = Number(field.value || 0);
  field.value = String(Math.round((current + Number(chip.dataset.amountChip)) * 100) / 100);
  updateFormPreview();
}));
$("#close-dialog").addEventListener("click", () => $("#log-dialog").close());
$("#cancel-dialog").addEventListener("click", () => $("#log-dialog").close());

/* 卡片管理页：筛选 / 排序 / 分组 / 搜索。 */
$("#card-portfolio-sort").addEventListener("change", (event) => {
  cardPortfolioView = { ...cardPortfolioView, sort: event.target.value };
  renderCardManager();
});
$("#card-portfolio-search").addEventListener("input", (event) => {
  const value = event.target.value;
  window.clearTimeout(cardPortfolioSearchTimer);
  cardPortfolioSearchTimer = window.setTimeout(() => {
    cardPortfolioView = { ...cardPortfolioView, query: value };
    renderCardManager();
  }, 150);
});
$("#add-asset-record").addEventListener("click", () => openRecordDialog({ accounts: "account", benefits: "benefit", possessions: "possession", commitments: "commitment", security: "socialSecurity" }[activeAssetTab],"",activeAssetTab==="security"?{month:securityMonth}:{}));

/* 月度预算：输入即联动，只有在「有无收入」切换时才重建整块 DOM。 */
$("#budget-month").addEventListener("change", () => {
  rememberBudgetDraft();
  budgetDraft = null;
  $("#budget-form-error").textContent = "";
  renderMonthlyBudget();
  syncWorkspaceRoute();
});
$("#budget-income").addEventListener("input", (event) => {
  if (!budgetDraft) return;
  const numeric = Number(event.target.value);
  if (event.target.value !== "" && (!Number.isFinite(numeric) || numeric < 0)) {
    event.target.value = budgetDraft.income;
    $("#budget-form-error").textContent = "月收入只能填 0 或正数";
    return;
  }
  const hadIncome = Number(budgetDraft.income || 0) > 0;
  budgetDraft = { ...budgetDraft, income: event.target.value };
  $("#budget-form-error").textContent = "";
  if (hadIncome !== (Number(event.target.value || 0) > 0)) renderMonthlyBudget();
  else syncBudgetDraft();
});
$("#budget-alloc-list").addEventListener("input", (event) => {
  const field = event.target.closest("[data-budget-field]");
  if (!field || !budgetDraft) return;
  const key = field.dataset.budgetField;
  const income = Number(budgetDraft.income || 0);
  // 负数与非法输入就地拦下：type=number 挡不住手输的 "-5"，
  // 也不该让 NaN 顺着草稿进账本。做法是**还原成上一个合法值**，而不是静默改成 0。
  const previous = budgetDraft[key];
  // 拦下后要把输入框还原成**这个框里**的上一个合法值：金额框还原金额，占比框还原占比。
  const reject = (message, fallback) => {
    field.value = fallback;
    $("#budget-form-error").textContent = message;
  };
  if (field.dataset.budgetMode === "percent") {
    const percent = Number(field.value);
    if (field.value !== "" && (!Number.isFinite(percent) || percent < 0 || percent > 100)) {
      const lastPercent = income > 0 && Number.isFinite(Number(previous)) ? budgetPercent(previous,income) : "";
      return reject("占比只能填 0–100 的数字", String(lastPercent));
    }
    $("#budget-form-error").textContent = "";
    // 占比 → 金额：收入是分母，收入为空时占比没有意义，退回 0。
    budgetDraft = { ...budgetDraft, [key]: income > 0 && Number.isFinite(percent) ? roundMoney(income * percent / 100) : 0 };
  } else {
    const numeric = Number(field.value);
    if (field.value !== "" && (!Number.isFinite(numeric) || numeric < 0)) return reject("金额只能填 0 或正数", previous === "" || previous === undefined ? "" : String(previous));
    $("#budget-form-error").textContent = "";
    budgetDraft = { ...budgetDraft, [key]: field.value === "" ? "" : roundMoney(numeric) };
  }
  syncBudgetDraft();
});
$("#budget-apply-default").addEventListener("click", () => applyBudgetRatios());
$("#budget-copy-previous").addEventListener("click", copyPreviousBudget);
$("#budget-save").addEventListener("click", saveMonthlyBudget);
$("#close-card-dialog").addEventListener("click", () => $("#card-dialog").close());
$("#cancel-card-dialog").addEventListener("click", () => $("#card-dialog").close());
$("#close-record-dialog").addEventListener("click", () => $("#record-dialog").close());
$("#cancel-record-dialog").addEventListener("click", () => $("#record-dialog").close());
for (const field of ["#card-shared-source","#card-bank","#card-bank-code","#card-currency"]) $(field).addEventListener("change", updateCardLimitState);
$("#card-fee-policy").addEventListener("change", updateCardFeeState);
$("#card-waiver-method").addEventListener("change", updateCardFeeState);
$("#card-shares-waiver").addEventListener("change", (event) => { event.target.dataset.touched = "1"; });
$("#record-possession-status").addEventListener("change", updatePossessionPurchaseFields);
$("#record-possession-status").addEventListener("change", renderPossessionIconPreview);
$("#record-name").addEventListener("input", renderPossessionIconPreview);
$("#record-possession-category").addEventListener("input", renderPossessionIconPreview);
const possessionIconSelect = $("#record-possession-icon");
for (const [label, options] of INVENTORY_ICON_GROUPS) {
  const group = document.createElement("optgroup");
  group.label = label;
  for (const [value, title] of options) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = title;
    group.append(option);
  }
  possessionIconSelect.append(group);
}
possessionIconSelect.addEventListener("change", renderPossessionIconPreview);
$("#record-possession-acquisition").addEventListener("change", updatePossessionPurchaseFields);
$("#record-possession-funding-account").addEventListener("change", updatePossessionPurchaseFields);
$("#close-detail").addEventListener("click", () => $("#detail-dialog").close());
$('#detail-dialog').addEventListener('close',()=>{
  renewalCheck.refresh();
  policyCheck.refresh();
  paymentReview.update();
  scheduleCheck.update();
  tripCheck.update();
  sourceReview.update();
  if (!$('#detail-dialog').open) { editingLogID = null; detailSnapshot = ''; }
});
$("#clear-log-source").addEventListener("click", () => {
  logSource = "";
  renderLogs();
  syncWorkspaceRoute();
  $("#log-month-filter").focus();
});
// 「导出日程」按钮在 renderCardBilling() 里动态渲染，顶层绑定时元素还不存在——
// 必须走事件委托，直接 $("#export-repayment-csv").addEventListener 会在启动时
// 抛 null.addEventListener，炸掉整个 app.js 顶层（boot 一起失效）。
document.addEventListener("click", (event) => {
  if (!event.target.closest("#export-repayment-csv")) return;
  const rows=scheduledCards();
  const cell=csvCell;
  const csv = ["卡片,尾号,账单日,到期日,币种,原账单金额,本期应还,最低还款,逾期", ...rows.map(row=>[row.cardName,row.lastFour||'',financeDay(row.statementDate),financeDay(row.date),row.currency,row.statementAmount.toFixed(2),row.dueAmount.toFixed(2),row.minimumPayment.toFixed(2),row.overdue?'是':'否'].map(cell).join(','))].join("\r\n");
  try{clientPlatform.downloadFile({content:`\uFEFF${csv}`,type:"text/csv;charset=utf-8",name:`repayment-schedule-${localDateValue()}.csv`});toast(`已发起 ${rows.length} 期还款日程的下载`);}
  catch(error){toast(error.message,"error");}
});

$("#goal-save").addEventListener("click", async () => {
  const value = Number($("#goal-input").value);
  await commitRecord({ recordType: "goal", netWorth: Number.isFinite(value) ? value : 0 });
  $("#goal-dialog").close();
  renderNetWorthGoal();
  toast(value > 0 ? "净资产目标已设定" : "目标已清除");
});
$("#password-new").addEventListener("input", (event) => {
  const meter = document.getElementById("pwd-strength-meter");
  if (!meter) return;
  const score = passwordScore(event.target.value);
  meter.dataset.level = String(score);
  document.getElementById("pwd-strength-label").textContent = ["至少 8 位字符", "偏弱：加数字或加长", "中：混合字母与数字", "强：含大小写、数字且 ≥12 位"][score];
});
$("#password-form").addEventListener("submit", submitPasswordChange);
$("#command-input").addEventListener("input", (event) => renderCommandResults(event.target.value));
$("#command-input").addEventListener("keydown", (event) => {
  if (event.isComposing) return;
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    if (!commandMatches.length) return;
    selectCommand((commandActive + (event.key === "ArrowDown" ? 1 : -1) + commandMatches.length) % commandMatches.length);
  } else if (event.key === "Enter") {
    event.preventDefault();
    const item = commandMatches[commandActive];
    if (item) runCommandMatch(item);
  }
});
$("#account-ledger-body").addEventListener('click',event=>{
  if(event.target.closest('a[href]'))$('#account-ledger-dialog').close();
});
$("#account-ledger-dialog").addEventListener("close",()=>{if(!$("#account-ledger-dialog").open)$("#account-ledger-body").replaceChildren();});
$("#close-account-ledger").addEventListener("click", () => $("#account-ledger-dialog").close());
document.addEventListener("click", (event) => {
  if (event.target.closest("[data-mobile-more], [data-open-features]")) { featureDirectory.open(); $("[data-mobile-more]").setAttribute("aria-expanded", "true"); return; }
  if (event.target.closest("[data-close-mobile-more]")) { $("#mobile-more-sheet").close(); return; }
  const moreNav = event.target.closest('#mobile-more-sheet [data-view]');
  if (moreNav) { $("#mobile-more-sheet").close(); }
});
$("#mobile-more-sheet").addEventListener("close", () => $("[data-mobile-more]").setAttribute("aria-expanded", "false"));
$("#mobile-more-sheet").addEventListener("click", (event) => { if (event.target === event.currentTarget) event.currentTarget.close(); });
document.addEventListener("click", (event) => {
  if (event.target.closest("[data-close-tag-manager]")) $("#tag-manager-dialog").close();
  if (event.target.closest("[data-close-goal]")) $("#goal-dialog").close();
});
$("#tag-manager-dialog").addEventListener("click", (event) => { if (event.target === event.currentTarget) event.currentTarget.close(); });
$("#goal-dialog").addEventListener("click", (event) => { if (event.target === event.currentTarget) event.currentTarget.close(); });
$("#close-card-analytics").addEventListener("click", () => $("#card-analytics-dialog").close());
$("#close-portfolio-health").addEventListener("click", () => $("#portfolio-health-dialog").close());
[$("#card-analytics-dialog"), $("#portfolio-health-dialog")].forEach((dialog) => dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); }));
$("#portfolio-health-cta").addEventListener("click", openPortfolioHealth);
[$("#log-dialog"), $("#card-dialog"), $("#record-dialog"), $("#detail-dialog")].forEach((dialog) => dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); }));
$("#stats-month").addEventListener("change", renderInsights);
$("#auth-help-button").addEventListener("click", () => { const help = $("#auth-help"); help.hidden = !help.hidden; $("#auth-help-button").setAttribute("aria-expanded", String(!help.hidden)); });
const shiftStatsMonth = (delta) => {
  const current = selectedStatsDate();
  const target = new Date(current.getFullYear(), current.getMonth() + delta, 1);
  $("#stats-month").value = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, "0")}`;
  renderInsights();
  syncWorkspaceRoute();
};
document.addEventListener("click", (event) => {
  if (event.target.closest("#stats-month-prev")) return shiftStatsMonth(-1);
  if (event.target.closest("#stats-month-next")) return shiftStatsMonth(1);
});
$$("#stats-mode-group .filter").forEach((chip) => chip.addEventListener("click", () => { statsMode = chip.dataset.statsMode; renderInsights(); syncWorkspaceRoute(); }));
$("#stats-range-apply").addEventListener("click", renderInsights);
$("#stats-year").addEventListener("change", renderInsights);
["#stats-month", "#stats-year"].forEach((id) => $(id).addEventListener("change", syncWorkspaceRoute));
$("#stats-range-apply").addEventListener("click", syncWorkspaceRoute);

document.addEventListener('change',event=>{
  const el=event.target.closest('[data-view-setting]');
  if(!el)return;
  const {viewSetting:id,viewKey:key}=el.dataset;
  setViewSetting(preferences,id,key,el.type==='checkbox'?el.checked:el.value);
  useViewDefaults(id);
  savePreferences();
  renderViewPreferences(key);
  toast('视图设置已保存');
});
document.addEventListener('click',event=>{
  const reset=event.target.closest('[data-reset-view]');
  if(!reset)return;
  const group=VIEW_SETTING_GROUPS.find(g=>g.id===reset.dataset.resetView);
  if(!group)return;
  resetViewSettings(preferences,group);
  useViewDefaults(group.id);
  savePreferences();
  renderViewPreferences(group.fields[0].key);
  toast(group.label+'已恢复默认设置');
});
document.addEventListener('click',async event=>{
  if(event.target.closest('[data-close-life]'))return $("#life-dialog").close();
  if(event.target.closest('[data-close-trip-link]'))return $("#trip-link-dialog").close();
  if(event.target.closest('[data-life-reset]')){
    if(DESK_VIEWS.includes(activeView))clearDesk(activeView);
    lifeFilters[activeView]='all';
    if(Object.hasOwn(lifeSearch,activeView))lifeSearch[activeView]='';
    if(activeView==='movies'){movieYearFilter='all';movieKindFilter='all';moviePage=1;}
    renderActiveView();return;
  }
  const milestone=event.target.closest('[data-vision-status]');
  if(milestone){
    openLifeDialog('vision',milestone.dataset.lifeId);
    if(!$('#life-dialog').open)return;
    const status=$('#life-status');
    status.value=milestone.dataset.visionStatus;
    status.dispatchEvent(new Event('change',{bubbles:true}));
    (status.value==='completed'?$('#life-completedAt'):$('#life-targetDate')).focus();
    return;
  }
  const finish=event.target.closest('[data-movie-finish]');
  if(finish){
    openLifeDialog('movie',finish.dataset.movieFinish);
    if(!$('#life-dialog').open)return;
    $('#life-status').value='watched';
    $('#life-watchedAt').value=financeDay();
    $('#life-status').dispatchEvent(new Event('change',{bubbles:true}));
    $('#life-watchedAt').focus();return;
  }
  const add=event.target.closest('[data-life-add]');
  if(add){
    const loanAccount=add.dataset.loanAccount&&state.accounts.find(account=>account.id===add.dataset.loanAccount&&account.kind==='liability');
    // 模板入口带的预设只是先填好表单，用户仍要自己确认并保存。
    let preset={};try{preset=JSON.parse(add.dataset.lifePreset||'{}');}catch{/* 预设损坏时打开空白表单 */}
    return openLifeDialog(add.dataset.lifeAdd,'',loanAccount?{accountID:loanAccount.id,title:loanAccount.name}:add.dataset.docType?{docType:add.dataset.docType}:add.dataset.visionKind?{kind:add.dataset.visionKind}:preset);
  }
  const edit=event.target.closest('[data-life-edit]');if(edit)return openLifeDialog(edit.dataset.lifeEdit,edit.dataset.lifeId);
  const metric=event.target.closest('[data-water-metric],[data-water-days]');
  if(metric){tick(6);waterMetric=metric.dataset.waterMetric||waterMetric;waterDays=Number(metric.dataset.waterDays)||waterDays;renderWater();return renderWorth();}
  const jump=event.target.closest('[data-record-jump]');
  if(jump){
    const findCard=()=>[...document.querySelectorAll('.view.active [data-record-card]')].find(node=>node.dataset.recordCard===jump.dataset.recordJump);
    let card=findCard();
    if(!card&&activeView==='visions'){
      clearDesk('visions');lifeFilters.visions='all';renderVisions();
      card=findCard();
    }
    if(!card)return toast('这条记录不在当前筛选范围里');
    card.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
    card.classList.remove('is-pointed');void card.offsetWidth;card.classList.add('is-pointed');
    return;
  }
  const pickedYear=event.target.closest('[data-health-year]');if(pickedYear){healthYear=pickedYear.dataset.healthYear;deskFilters.health.month='';lifeFilters.health='all';renderActiveView();return;}
  const filter=event.target.closest('[data-life-filter]');if(filter){lifeFilters[activeView]=filter.dataset.lifeFilter;
    if(activeView==='visions'&&lifeFilters.visions==='archived')delete deskFilters.visions.mode;
    if(activeView==='insurance'){delete deskFilters.insurance.member;delete deskFilters.insurance.insType;}
    if(activeView==='movies'){moviePage=1;if(lifeFilters.movies==='wishlist')movieYearFilter='all';}
    if(activeView==='books')bookshelfUI.reset();
    renderActiveView();return;}
  if(event.target.closest('[data-poster-refresh]')){
    const items=(state.movies||[]).map((row)=>({title:row.title,year:row.year,type:'movie'}));
    if(!items.length)return toast('还没有影视条目');
    const refresh=event.target.closest('[data-poster-refresh]');refresh.disabled=true;
    toast(`正在重拉 ${items.length} 张海报，豆瓣限速约每张 1 秒…`);
    fetch('/api/posters/refresh',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({items})})
      .then((r)=>r.json().then((d)=>({ok:r.ok,d})))
      .then(({ok,d})=>{
        if(!ok)throw new Error(d.error||'重拉失败');
        bumpPosterVersion();
        renderMovies();
        toast(`海报重拉完成：成功 ${d.ok} 张，仍失败 ${d.failed} 张`);
      })
      .catch((err)=>toast(err.message||'重拉失败','error')).finally(()=>{refresh.disabled=false;});
    return;
  }
  const archive=event.target.closest('[data-life-archive]');if(archive){
    archive.disabled=true;
    const collection={book:'books',movie:'movies',trip:'trips',vision:'visions',document:'documents'}[archive.dataset.lifeArchive],row=(state[collection]||[]).find(r=>r.id===archive.dataset.lifeId);
    try{await commitRecord({recordType:'lifeArchive',collection,id:archive.dataset.lifeId,archived:row?.status!=='archived'});
      if(collection==='movies'&&movieDialog.open)movieDialog.close();
      if(collection==='books')bookshelfUI.reset();
      renderAfterMutation();toast(row?.status==='archived'?'已恢复':'已归档，可在归档中恢复');}
    catch(e){toast(e.message||'更新失败','error');}finally{archive.disabled=false;}
    return;
  }
  const trip=event.target.closest('[data-trip-expense]');
  if(trip){
    const {tripExpense:tripID,tripVisit:visitID}=trip.dataset;
    const target=state.trips.find(t=>t.id===tripID);
    if(!target||['archived','cancelled'].includes(target.status))return toast(localText('请选择可登记开销的旅行','Choose an active trip.'),'error');
    const visit=visitID&&target.routeStops?.find(v=>v.visitID===visitID);
    if(visitID&&!visit)return toast(localText('请重新选择站点','Choose a stop again.'),'error');
    return openLogDialog('expense',{tripID,visitID,date:visit?.day&&visit.day<=financeDay()?visit.day:undefined});
  }
  const link=event.target.closest('[data-trip-link]');if(link){
    const target=state.trips.find(t=>t.id===link.dataset.tripLink);
    if(!target||['archived','cancelled'].includes(target.status))return toast(localText('请选择可登记开销的旅行','Choose an active trip.'),'error');
    if(link.dataset.tripVisit&&!target.routeStops?.some(v=>v.visitID===link.dataset.tripVisit))
      return toast(localText('请重新选择站点','Choose a stop again.'),'error');
    $("#trip-link-id").value=target.id;
    if(!state.logs.some(r=>r.kind==='expense'&&!r.tripID))return toast('没有未关联旅行的支出，可以先记一笔旅行开销');
    tripChoices={state,trip:target,scope:reviewScope(),generation:bootGeneration};
    visitOptions($('#trip-link-visit'),target,link.dataset.tripVisit);
    $('#trip-link-query').value='';
    renderTripLinkChoices();

    $("#trip-link-error").textContent='';$("#trip-link-dialog").showModal();return;
  }
  const unlink=event.target.closest('[data-trip-unlink]');if(unlink){
    const log=state.logs.find(l=>l.id===unlink.dataset.tripUnlink),trip=selectedTravel();
    if(!trip||log?.tripID!==trip.id)return toast('行程或票据已变化，请刷新后重新核对','error');
    const remove=visitRequest(state,trip,log,'',true);
    if(!await confirmAction({title:localText('移出这趟旅行？','Remove from trip?'),text:localText('一并解除票据和站点关联，保留原流水。','Remove ticket and visit links. Keep the payment.'),confirmLabel:localText('解除关联','Unlink')}))return;
    unlink.disabled=true;
    try{
      await commitRecord(remove);
      renderAfterMutation();
    }catch(e){toast(e.message||'取消关联失败','error');}finally{unlink.disabled=false;}
    return;
  }
  if(event.target.closest('[data-review-write]')){
    $('.rv-writing').scrollIntoView({block:'start',behavior:calm()?'auto':'smooth'});
    return $(authUser?.sharedRole==='read'?'#rv-writing-heading':'#period-review-form [name=wins]').focus({preventScroll:true});
  }
  const periodButton=event.target.closest('[data-review-period]');if(periodButton){const period=periodButton.dataset.reviewPeriod,anchor=reviewSelection.future?financeDay():reviewSelection.cutoff;if(period===reviewSelection.period)return;return selectReview({period,...(period==='year'?{year:anchor.slice(0,4)}:period==='month'?{month:anchor.slice(0,7)}:{week:anchor})});}
  const shift=event.target.closest('[data-review-shift]');if(shift){try{return selectReview(shiftReviewPeriod(reviewSelection,Number(shift.dataset.reviewShift)));}catch(e){return toast(e.message,'error');}}
  if(event.target.closest('[data-review-current]'))return selectReview({period:reviewSelection.period});
  const monthLink=event.target.closest('[data-review-month]');if(monthLink)return openIncomeMonth(monthLink.dataset.reviewMonth);
  if(event.target.closest('[data-review-income]')){if(reviewSelection.period==='month')return openIncomeMonth(reviewSelection.month);activeView='income';$("#income-year-select").innerHTML=`<option value="${reviewSelection.year}">${reviewSelection.year} 年</option>`;renderActiveView();renderViewState();return;}
  if(event.target.closest('[data-export-review]')){try{openReviewExport(reviewState(),reviewSelection);}catch(error){toast(error.message,'error');}}

});
// 页面各自保存筛选。导出只读取点击时可见的范围，不依赖已渲染的行数。
document.addEventListener('change',event=>{
  const select=event.target.closest('[data-desk-pick]');
  const view=select?.closest('[data-desk]')?.dataset.desk;
  if(!select||view!==activeView||!DESK_VIEWS.includes(view))return;
  const key=select.dataset.deskPick;
  if(!['order','mode','year','period'].includes(key))return;
  deskFilters[view][key]=select.value;
  if(key==='year')deskFilters[view].month='';
  renderActiveView();
  document.querySelector(`.view.active [data-desk-pick="${key}"]`)?.focus({preventScroll:true});
});
document.addEventListener('click',event=>{
  const view=activeView;
  if(!DESK_VIEWS.includes(view))return;
  const pick=event.target.closest('[data-desk-month]');
  const receipts=event.target.closest('[data-receipt-review]');
  const cell=event.target.closest('[data-policy-member]');
  if(pick||receipts||cell){
    if(cell){
      lifeFilters[view]='active';
      clearDesk(view);
      deskFilters[view]={member:cell.dataset.policyMember,insType:cell.dataset.policyType};
    }else if(receipts){
      clearDesk(view);
      lifeFilters[view]='all';
      deskFilters[view]={year:receipts.dataset.receiptReview,mode:'missing'};
    }else{
      const month=pick.dataset.deskMonth;
      const selected=deskFilters[view].month!==month;
      deskFilters[view].month=selected?month:'';
      if(selected){
        lifeFilters[view]='all';
        lifeSearch[view]='';
        deskFilters[view].mode='all';
        delete deskFilters[view].member;delete deskFilters[view].insType;
      }
    }
    renderActiveView();
    const feedback=document.querySelector('.view.active .rd-feedback');
    if(feedback){
      feedback.tabIndex=-1;feedback.focus({preventScroll:true});feedback.scrollIntoView({block:'center'});
    }
    return;
  }
  if(event.target.closest('[data-desk-export]')){
    const data=recordSelection(view,state,lifeFilters[view],deskOptions(view));
    if(!data.rows.length)return toast('当前筛选下没有记录');
    try{clientPlatform.downloadFile({content:recordCSV(data),type:'text/csv;charset=utf-8',name:`${data.title}-${financeDay()}.csv`});}
    catch(error){toast(error.message,'error');}
  }
});
let lifeSearchTimer;
function scheduleLifeSearch(search) {
  const view=search.dataset.lifeSearch;
  lifeSearch[view]=search.value;
  if(view==='movies')moviePage=1;
  if(view==='books')bookshelfUI.reset();
  clearTimeout(lifeSearchTimer);
  lifeSearchTimer=setTimeout(()=>{
    if(activeView!==view)return;
    if(view==='travel')return refreshTripList();
    const focused=document.activeElement===search,start=search.selectionStart,end=search.selectionEnd;
    renderActiveView();
    const next=$(`[data-life-search="${view}"]`);
    if(focused&&next){next.focus({preventScroll:true});next.setSelectionRange(start,end);}
  },180);
}
document.addEventListener('compositionend',event=>{
  const search=event.target.closest('[data-life-search]');if(search)scheduleLifeSearch(search);
});
document.addEventListener('input',event=>{
  const search=event.target.closest('[data-life-search]');
  if(search&&!event.isComposing)scheduleLifeSearch(search);
  const reviewForm=event.target.closest('#period-review-form');
  if(reviewForm)trackReviewDraft(reviewForm);
});
$('#review-content').addEventListener('change',event=>{
  if(event.target.matches('[data-review-notes]')&&event.target.value)location.hash=event.target.value;
});
$("#review-year").addEventListener('change',()=>selectReview({period:'year',year:$("#review-year").value}));
$("#review-month").addEventListener('change',()=>selectReview({period:'month',month:$("#review-month").value}));
$("#review-week").addEventListener('change',()=>selectReview({period:'week',week:$("#review-week").value}));
$("#life-form").addEventListener('change',event=>{
  if($("#life-type").value==='networkDevice' && (event.target.name==='location'||event.target.matches('[data-net-cross]'))){
    const cross=event.currentTarget.querySelector('[data-net-cross]');
    if(event.target.name==='location')cross.checked=false;
    const parent=$('#life-parentID');
    parent.innerHTML=networkParentOptions(state,$('#life-id').value,$('#life-location').value.trim(),parent.value,cross.checked);
    return;
  }
  if(event.target.name!=='memberIDs')return;
  const main=$("#life-mainNumberID");
  const option=[...main.options].find(row=>row.value===event.target.value);
  if(option)option.disabled=!event.target.checked;
  if(!event.target.checked&&main.value===event.target.value)main.value='';
});
function revealSavedRecord(input,id){
  // 尽量保留原有筛选和顺序，保存后目标不可见时才切换到对应的范围。
  const view={policy:'insurance',holding:'investments',loan:'loans',healthRecord:'health',medication:'medications',
    donation:'donations',petCost:'pets',vehicleCost:'vehicles',pet:'pets',book:'books',vision:'visions'}[input.recordType];
  if(!view||activeView!==view)return;
  if(view==='books'||view==='visions'){
    if(view==='visions')delete deskFilters.visions.mode;
    const bucket=view==='visions'&&input.status!=='archived'?input.kind:input.status;
    if(input.status==='archived'||lifeFilters[view]!=='all')lifeFilters[view]=bucket||'all';
    lifeSearch[view]='';
    return;
  }
  if(input.recordType==='pet'){
    if(lifeFilters.pets!=='all')lifeFilters.pets=id;
    return;
  }
  if(view==='loans'&&focusedLoanID&&focusedLoanID!==id)focusedLoanID='';
  if(view==='health')healthYear=input.date.slice(0,4);
  if(view==='donations'&&deskFilters.donations.year)deskFilters.donations.year=input.date.slice(0,4);
  if(input.recordType==='petCost'&&lifeFilters.pets!=='all')lifeFilters.pets=input.petID;
  const current=recordSelection(view,state,lifeFilters[view],deskOptions(view));
  if(current.rows.some(row=>(row.item||row).id===id))return;
  const order=deskFilters[view].order;
  clearDesk(view);
  if(order)deskFilters[view].order=order;
  if(!['vehicles','pets'].includes(view))lifeFilters[view]='all';
}
$("#life-form").addEventListener('submit',async event=>{
  event.preventDefault();const form=new FormData(event.currentTarget),input=Object.fromEntries(form);
  const originals=input.recordType==='document'?pendingOriginals(event.currentTarget):[];
  if(input.recordType==='phonePlan'){
    input.memberIDs=form.getAll('memberIDs');
    const stamps=event.currentTarget.phoneLineStamps;
    input.expectedMembers=input.memberIDs.map(id=>stamps?.get(id));
  }
  const {returnToBill,returnToPolicy,receiptScope,newTerm}=event.currentTarget;
  if(receiptScope!==reviewScope()||!appReady||authUser?.sharedRole==='read'){
    $('#life-error').textContent=localText('账本或权限已变化，请刷新后重试','Ledger or permission changed. Reload and try again.');
    return;
  }
  if(input.recordType==='policy'){
    input.expectedPolicy=event.currentTarget.expectedPolicy;
    if(newTerm)Object.assign(input,newTerm);
  }
  if(['phone','phonePlan'].includes(input.recordType))input.expectedPhone=event.currentTarget.expectedPhone;
  if(input.recordType==='trip')input.travelConditionsConfirmed=event.currentTarget.querySelector('[name=travelConditionsConfirmed]')?.checked===true;const submit=$("#save-life");submit.disabled=true;$("#life-error").textContent='';
  if(event.currentTarget.dataset.purchaseGroup)input.purchaseGroupKey=event.currentTarget.dataset.purchaseGroup;
  const id=input.id||newID();
  try{
    await commitRecord({...input,id});
    if(activeView==='network')networkUI.saved(input,id);
    if(input.recordType==='document')documentFiles.saved(id);
    if(input.recordType==='movie'){
      if(lifeFilters.movies!=='all')lifeFilters.movies=input.status;
      moviePage=1;movieTab='library';movieKindFilter='all';movieYearFilter='all';lifeSearch.movies='';
    }
    if(input.recordType==='trip'&&activeView==='travel'){
      // Editing the title or notes should not reset the selected day and station.
      if(travelMapSelection.tripID!==id)Object.assign(travelMapSelection,{tripID:id,stop:0,focusVisit:'',mapRegion:'',day:''});
      travelMapSelection.undo=null;
    }
    if(activeView==='vehicles'){
      if(input.recordType==='vehicle')lifeFilters.vehicles=id;
      if(input.recordType==='vehicleCost'){
        if(lifeFilters.vehicles!=='all')lifeFilters.vehicles=input.vehicleID;
        if(garagePeriod!=='all'&&!input.date.startsWith(financeDay().slice(0,garagePeriod==='month'?7:4)))garagePeriod='all';
      }
    }
    revealSavedRecord(input,id);
    $("#life-dialog").close();renderAfterMutation();
    if(input.recordType==='phone'&&activeView==='phones'){
      [...phoneDirectory.querySelectorAll('[data-life-edit=phone]')].find(button=>button.dataset.lifeId===id)?.focus({preventScroll:true});
    }
    if(returnToPolicy)policyCheck.open(returnToPolicy,'',newTerm?
      localText('后续保单已登记，已关联原保单','New policy saved and linked'):localText('已保存','Saved'));
    if(returnToBill){
      const bill=effectiveBill(billingSources(state),returnToBill);
      if(bill&&canTrackRenewal(bill))renewalCheck.open(bill.id);
    }
    if(originals.length)await documentFiles.upload(id,originals,true);else toast('已保存');
  }catch(e){$("#life-error").textContent=e.message||'保存失败';}finally{submit.disabled=false;}
});
let tripChoices=null;
function currentTripChoices(){
  return tripChoices&&tripChoices.scope===reviewScope()&&tripChoices.generation===bootGeneration;
}
$('#trip-link-dialog').addEventListener('close',()=>{
  if($('#trip-link-dialog').open)return;
  tripChoices=null;
  $('#trip-link-log').replaceChildren();
  $('#trip-link-query').value='';
  visitOptions($('#trip-link-visit'));
});
$('#log-dialog').addEventListener('close',()=>{
  if($('#log-dialog').open)return;
  entryStops=null;
  visitOptions($('#log-visit'));
});
function renderTripLinkChoices(showAll=false){
  if(!currentTripChoices())return;
  const {state,trip}=tripChoices;
  const search=$('#trip-link-query').value.trim().toLowerCase();
  const during=[],others=[];
  for(const row of state.logs){
    if(row.kind!=='expense'||row.tripID)continue;
    const day=financeDay(row.occurredAt);
    if(search && ![row.title,row.memo,row.statementMemo,row.counterparty,day].some(v=>String(v||'').toLowerCase().includes(search)))continue;
    (trip.startDate && day>=trip.startDate && day<=(trip.endDate||trip.startDate)?during:others).push({row,day});
  }
  const total=during.length+others.length,limit=showAll?total:80;
  tripChoices.logs=new Map([...during,...others].slice(0,limit).map(({row})=>[row.id,row]));
  const options=(items,label)=>items.length?`<optgroup label="${label}">${items.map(({row,day})=>{
    const {amount,refunded}=paymentBreakdown(state,row);
    return `<option value="${escapeHTML(row.id)}" translate="no">${escapeHTML(row.title)} · ${day} · ${formatMoney(amount)}${refunded?' · '+localText('已退 ','Refunded ')+formatMoney(refunded):''}</option>`;
  }).join('')}</optgroup>`:'';
  $('#trip-link-log').innerHTML='<option value="">'+localText('选择一笔支出','Choose a payment')+'</option>'+options(during.slice(0,limit),localText('行程日期内','During trip'))+options(others.slice(0,Math.max(0,limit-during.length)),during.length?localText('其他日期','Other dates'):localText('可选流水','Available payments'));
  $('#trip-link-count').textContent=localText(`匹配 ${total} 笔，显示 ${Math.min(limit,total)} 笔`,`Showing ${Math.min(limit,total)} of ${total}`);
  $('#trip-link-more').hidden=limit>=total;
}
$('#trip-link-query').addEventListener('input',()=>renderTripLinkChoices());
$('#trip-link-more').addEventListener('click',()=>renderTripLinkChoices(true));
$("#trip-link-form").addEventListener('submit',async event=>{
  event.preventDefault();const submit=$("#save-trip-link");submit.disabled=true;
  try{
    const log=currentTripChoices()&&tripChoices.logs.get($('#trip-link-log').value);
    if(!log||tripChoices.trip.id!==$('#trip-link-id').value)throw Error(localText('请重新选择支出','Select a payment again.'));
    await commitRecord(visitRequest(tripChoices.state,tripChoices.trip,log,$('#trip-link-visit').value));
    $('#trip-link-dialog').close();renderAfterMutation();toast(localText('已关联，未重复记账','Linked. No new entry.'));
  }catch(e){$('#trip-link-error').textContent=e.message||'关联失败';}finally{submit.disabled=false;}
});
document.addEventListener('submit',async event=>{
  if(!event.target.matches('#period-review-form'))return;
  event.preventDefault();
  if(authUser?.sharedRole==='read')return;
  const p=reviewSelection,key=reviewDraftKey(p),draft=reviewDrafts.get(key);
  const input=Object.fromEntries(new FormData(event.target)),submit=event.target.querySelector('[type="submit"]');
  if(submit.disabled||savingReviews.has(key))return;
  savingReviews.add(key);
  submit.disabled=true;
  try{
    await commitRecord({recordType:'review',period:p.period,year:p.year,month:p.month,week:p.week,...input});
    if(draft===reviewDrafts.get(key))reviewDrafts.delete(key);
  }catch(e){
    toast(e.message||'保存失败','error');
    return;
  }finally{
    savingReviews.delete(key);
    if(reviewDraftKey()===key)$("#period-review-form [type=submit]")?.removeAttribute('disabled');
  }
  renderAfterMutation();
  toast(`${p.title}的手记已保存`);

});

function selectCalendarDate(day, focus = false) {
  const selection=calendarSelection(day.slice(0,7),day);
  calendarMonthValue=selection.month; calendarDay=selection.day;
  renderCalendar(); syncWorkspaceRoute();
  if(focus) $(`[data-calendar-day="${calendarDay}"]`)?.focus({preventScroll:true});
}
const calendarPicker=$("#calendar-month");
installMonthPicker(document);
calendarPicker.addEventListener("click",()=>{
  if(calendarPicker.type==='month' && calendarPicker.showPicker) {
    try { calendarPicker.showPicker(); } catch { /* Native keyboard entry remains available. */ }
  }
});
calendarPicker.addEventListener("change",()=>{
  const selection=calendarSelection($("#calendar-month").value,calendarDay);
  calendarMonthValue=selection.month; calendarDay=selection.day;
  renderCalendar(); syncWorkspaceRoute();
});
// 窄屏放不下两栏：选中日期后切到当天详情。平面格子和立体地形走同一条路。
function openCalendarDay(day){
  selectCalendarDate(day,true);
  if($("#view-calendar").clientWidth>=850)return;
  $(".calendar-workspace").classList.add("day-open");
  syncWorkspaceRoute();
  $("#calendar-agenda").scrollTop=0;
  $(".calendar-return")?.focus({preventScroll:true});
}
$("#workspace").addEventListener("click",event=>{
  if(event.target.closest('[data-vitals-open]')){openVitalsDialog();return;}
  if(activeView!=='calendar')return;
  const day=event.target.closest('[data-calendar-day]');
  if(day){
    openCalendarDay(day.dataset.calendarDay);
    return;
  }
  if(event.target.closest('[data-calendar-return]')){
    $(".calendar-workspace").classList.remove("day-open");
    syncWorkspaceRoute();
    const focusTarget=$('.calendar-sheet').classList.contains('has-terrain')?
      $('[data-calendar-shape][aria-pressed=true]'):$('#calendar-grid [aria-pressed=true]');
    focusTarget?.focus({preventScroll:true});
    return;
  }
  const dayStep=event.target.closest('[data-calendar-day-step]')?.dataset.calendarDayStep;
  if(dayStep){
    selectCalendarDate(shiftCalendarDay(calendarDay,Number(dayStep)));
    const next=$(`[data-calendar-day-step="${dayStep}"]:not(:disabled)`)||$('[data-calendar-day-step]:not(:disabled)');
    next?.focus({preventScroll:true});
    return;
  }
  const step=event.target.closest('[data-calendar-month-step]');
  if(step){const month=shiftCalendarMonth(calendarMonthValue,Number(step.dataset.calendarMonthStep)*($('.calendar-board').dataset.shape==='year'?12:1));selectCalendarDate(`${month}-01`);slideIn($('#calendar-grid'),Number(step.dataset.calendarMonthStep));return;}
  if(event.target.closest('[data-calendar-today]')){
    selectCalendarDate(calendarDate(),true);

    return;
  }
  const shape=event.target.closest('[data-calendar-shape]');
  if(shape){setCalendarShape(shape.dataset.calendarShape);return;}
  const filter=event.target.closest('[data-calendar-filter]');
  if(filter){calendarFilter=filter.dataset.calendarFilter;renderCalendar();return;}
  const add=event.target.closest('[data-calendar-add]');
  if(add){openLogDialog(add.dataset.calendarAdd,{date:calendarDay});return;}
  const target=event.target.closest('[data-calendar-target]');
  if(target?.dataset.billingPeriod)return openAttentionSource({target:target.dataset.calendarTarget,sourceID:target.dataset.calendarRecord,day:target.dataset.billingPeriod});
  if(target?.dataset.calendarTarget==='policyExpiry')return policyCheck.open(target.dataset.calendarRecord,target.dataset.calendarOccurrence);
  if(target?.dataset.calendarTarget==='commitments'&&target.dataset.calendarOccurrence){
    return openAttentionSource({target:'commitments',sourceID:target.dataset.calendarRecord,day:target.dataset.calendarOccurrence});
  }
  if(target)openRelatedRecord(target.dataset.calendarTarget,target.dataset.calendarRecord,{month:target.dataset.calendarOpenMonth||calendarMonthValue,day:target.dataset.tripDay});
});
$("#calendar-agenda").addEventListener('keydown',event=>{
  if(event.key==='Escape'&&$(".calendar-workspace").classList.contains("day-open")){
    event.preventDefault();$("[data-calendar-return]")?.click();
  }
});
installSwipe($("#calendar-terrain"),direction=>{if(calendarShape!=='year')$(`[data-calendar-month-step="${direction}"]`)?.click();});
installSwipe($("#calendar-grid"),direction=>$(`[data-calendar-month-step="${direction}"]`)?.click());
$("#calendar-grid").addEventListener('keydown',event=>{
  const button=event.target.closest('[data-calendar-day]');if(!button)return;
  const offsets={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7};
  if(!Object.hasOwn(offsets,event.key)&&!['Home','End'].includes(event.key))return;
  event.preventDefault();
  const weekDay=(new Date(`${calendarDay}T12:00:00Z`).getUTCDay()+7-(preferences.weekStart===0?0:1))%7;
  selectCalendarDate(shiftCalendarDay(calendarDay,event.key==='Home'?-weekDay:event.key==='End'?6-weekDay:offsets[event.key]),true);
});
$("#dashboard-month").addEventListener("change",()=>{renderDashboardPeriod();syncWorkspaceRoute();});
$('#dashboard-now').onclick=()=>{
  $('#dashboard-month').value=financeDay().slice(0,7);renderDashboardPeriod();syncWorkspaceRoute();
};
for(const step of $$('[data-dashboard-step]'))step.onclick=()=>{
  const input=$('#dashboard-month');
  const [year,month]=input.value.split('-').map(Number);
  input.value=monthValue(new Date(Date.UTC(year,month-1+Number(step.dataset.dashboardStep),1,4)));
  renderDashboardPeriod();syncWorkspaceRoute();
};
$('#insight-flow-toggle').onclick=()=>{insightFlow=!insightFlow;renderInsights();};
$('#dashboard-flow-toggle').onclick=()=>{showFlow=!showFlow;renderDashboardPeriod();};
$('#worth-expand').onclick=()=>{worthExpanded=!worthExpanded;renderWorth(worthDay);};
document.addEventListener("click", async (event) => {
  if (!event.target.closest("[data-backfill-snapshots]")) return;
  if (!apiAvailable) return toast("离线模式无法回填", "error");
  setLoading(true);
  try {
    const response = await fetch("/api/snapshot/backfill", { method: "POST" });
    const payload = await response.json().catch(() => null);
    if (response.status === 401) { handleAuthExpired(); return; }
    if (!response.ok) throw new Error(payload?.error || "回填失败");
    netWorthSnapshots = payload.snapshots || [];
    backupCenter.render();
    renderDashboard();
    toast(`已回填 ${payload.filled} 个月的历史净值`);
  } catch (error) {
    toast(error.message, "error");
  } finally {
    setLoading(false);
  }
});
$("#security-month-filter").addEventListener("change", (event) => { if(!event.target.value||!event.target.validity.valid)return;securityMonth = event.target.value; renderAssets(); renderPrimaryAction(); syncWorkspaceRoute(); });
let logSearchTimer;
$("#log-search").addEventListener("input", (event) => {
  logSearch = event.target.value;
  window.clearTimeout(logSearchTimer);
  logSearchTimer = window.setTimeout(() => { logRenderLimit = preferences.pageSize; renderLogs(); }, 150);
});
$("#log-search").addEventListener("change", () => { window.clearTimeout(logSearchTimer); renderLogs(); });
function applyLogFilters() {
  window.clearTimeout(logSearchTimer);
  logRenderLimit = preferences.pageSize;
  renderLogs();
  syncWorkspaceRoute();
}

$('#log-filter-toggle').addEventListener('click',event => {
  const panel = $('#ledger-more');
  panel.hidden = !panel.hidden;
  event.currentTarget.setAttribute('aria-expanded',String(!panel.hidden));
});
$('#log-account-filter').addEventListener('change',event => { logAccount = event.target.value; applyLogFilters(); });
$('#log-tag-filter').addEventListener('change',event => { logTagFilter = event.target.value; applyLogFilters(); });
$('#log-sort').addEventListener('change',event => { logSort = event.target.value; applyLogFilters(); });
$('#log-month-filter').addEventListener('change',event => {
  if (!event.target.validity.valid) return;
  logMonth = event.target.value;
  logDateScope = null;
  applyLogFilters();
});
$('#clear-log-filters').addEventListener('click',() => { resetLogFilters(); applyLogFilters(); });
$('#view-logs').addEventListener('click',event => {
  const period = event.target.closest('[data-log-period]');
  const chip = event.target.closest('[data-remove-log-filter]');
  if (!period && !chip) return;
  if (period) {
    logMonth = period.dataset.logPeriod === 'current' ? financeDay().slice(0,7) : '';
    logDateScope = null;
  } else {
    if (chip.dataset.removeLogFilter === 'flow') logFlow = logBucket = logCategory = '';
    if (chip.dataset.removeLogFilter === 'bucket') logBucket = '';
    if (chip.dataset.removeLogFilter === 'category') logCategory = '';
    if (chip.dataset.removeLogFilter === 'kind') activeLogFilter = 'all';
    if (chip.dataset.removeLogFilter === 'account') logAccount = '';
    if (chip.dataset.removeLogFilter === 'trip') logTrip=logVisit='';
    if (chip.dataset.removeLogFilter === 'visit') logVisit='';
    if (chip.dataset.removeLogFilter === 'plan') logPlan = '';
    if (chip.dataset.removeLogFilter === 'tag') logTagFilter = 'all';
  }
  applyLogFilters();
});

// Keep secondary row actions available without crowding the primary task.
document.addEventListener("click", (event) => {
  document.querySelectorAll(".row-menu[open]").forEach((menu) => {
    if (!menu.contains(event.target) || event.target.closest(".row-menu-items button")) menu.open = false;
  });
  if (event.target.closest("[data-close-command]")) $("#command-palette").close();
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  document.querySelectorAll(".row-menu[open]").forEach((menu) => { menu.open = false; menu.querySelector("summary")?.focus(); });
});

// 密码显示/隐藏切换（所有密码框通用）
document.addEventListener("click", (event) => {
  const toggle = event.target.closest("[data-toggle-pwd]");
  if (!toggle) return;
  const input = document.getElementById(toggle.dataset.togglePwd);
  if (!input) return;
  const show = input.type === "password";
  input.type = show ? "text" : "password";
  toggle.classList.toggle("is-visible", show);
  toggle.setAttribute("aria-pressed", String(show));
  toggle.setAttribute("aria-label", show ? "隐藏密码" : "显示密码");
});

function syncAccountTheme() {
  const label=document.documentElement.dataset.theme==='dark'?'深色':'浅色';
  const status=preferences.theme==='system'?`跟随系统 · 当前${label}`:`固定${label}`;
  $("#account-menu-theme").textContent=status;
  $("#theme-status").textContent=status+' · 仅此设备';
  for(const button of $$('[data-theme-choice]'))button.setAttribute('aria-pressed',String(preferences.theme===button.dataset.themeChoice));
}
$("#theme-toggle").addEventListener("click",event=>{
  const button=event.target.closest('[data-theme-choice]');
  if(button)setTheme(button.dataset.themeChoice);
});
$$(".auth-tab").forEach((tab) => tab.addEventListener("click", () => { pendingMfaToken = null; setMfaMode(false); setAuthMode(tab.dataset.authTab); }));
$("#mfa-cancel")?.addEventListener("click", () => { pendingMfaToken = null; setMfaMode(false); });
$("#auth-form").addEventListener("submit", submitAuth);
$("#auth-password").addEventListener("input", (event) => {
  if (authMode !== "register") return;
  const score = passwordScore(event.target.value);
  const meter = $("#password-strength");
  meter.dataset.level = String(score);
  $("#strength-label").textContent = ["至少 8 位字符", "偏弱：加数字或加长", "中：混合字母与数字", "强：含大小写、数字且 ≥12 位"][score];
});
$("#profile-display-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!apiAvailable) return toast("离线模式无法修改资料", "error");
  try {
    const response = await fetch("/api/auth/profile", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ displayName: $("#profile-display-name").value }),
    });
    const payload = await response.json().catch(() => null);
    if (response.status === 401) {
      handleAuthExpired();
      return;
    }
    if (!response.ok) throw new Error(payload?.error || "保存失败");
    authUser = { ...authUser, ...payload.user };
    updateUserChip();
    accountCenter.edit(false);
    renderSettings();
    toast("显示名称已更新");
  } catch (error) {
    toast(error.message, "error");
  }
});

$("#revoke-sessions").addEventListener("click", async () => {
  if (!(await confirmAction({ title: "退出其他设备", text: "其他所有已登录设备会被登出，当前设备保持登录。", confirmLabel: "退出其他设备" }))) return;
  try {
    const response = await fetch("/api/auth/sessions/revoke-others", { method: "POST" });
    if (response.status === 401) return handleAuthExpired();
    if (!response.ok) throw new Error("操作失败");
    await accountCenter.sessions();
    toast("其他设备已全部退出");
  } catch (error) {
    toast(error.message, "error");
  }
});

$("#delete-account-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!(await confirmAction({ title: "永久删除账户", text: "账户、会话和全部账本数据都会被清除，无法恢复。", confirmLabel: "永久删除", danger: true }))) return;
  const errorEl = $("#delete-account-error");
  errorEl.textContent = "";
  try {
    const response = await fetch("/api/auth/account", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password: $("#delete-account-password").value }),
    });
    const payload = await response.json().catch(() => null);
    if (response.status === 401 && payload?.error === "请先登录") return handleAuthExpired();
    if (!response.ok) throw new Error(payload?.error || "删除失败");
    const keys = scopedKeys();
    await clearBackupCache(keys,true);
    [keys.state, keys.pending, keys.preImport, keys.notificationsRead, keys.notificationsSent, LAST_USER_KEY, LAST_SCOPE_KEY, PREFERENCES_KEY].forEach((key) => localStorage.removeItem(key));
    window.location.reload();
  } catch (error) {
    errorEl.textContent = error.message;
  }
});

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}

$("#enable-push").addEventListener('click',async()=>{
  if(!isSecureContext||!('serviceWorker' in navigator)||!('PushManager' in window))return toast('浏览器后台推送需 HTTPS 和设备支持；外部通知渠道仍可使用','error');
  try{
    const existingRegistration=await navigator.serviceWorker.getRegistration(),existing=await existingRegistration?.pushManager.getSubscription();
    if(existing){const response=await fetch('/api/push/unsubscribe',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({endpoint:existing.endpoint})});if(!response.ok)throw new Error('关闭失败，请重试');await existing.unsubscribe();$("#enable-push").textContent='开启后台推送';return toast('本设备后台推送已关闭');}
    const permission=await Notification.requestPermission();if(permission!=='granted')return toast('未获得通知权限','error');
    const response=await fetch('/api/push/key');if(!response.ok)throw new Error('无法获取推送配置');const {publicKey}=await response.json();const registration=await navigator.serviceWorker.ready;
    const subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:urlBase64ToUint8Array(publicKey)});
    const saved=await fetch('/api/push/subscribe',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({subscription:subscription.toJSON()})});if(!saved.ok)throw new Error('订阅失败');$("#enable-push").textContent='关闭本设备后台推送';toast('后台推送已开启');
  }catch(error){toast(error.message||'推送设置失败','error');}
});

$("#nav-search-clear").addEventListener("click",()=>{
  const field=$("#nav-visibility-search");
  field.value="";
  filterNavVisibilityRows();
  field.focus();
});

$("#member-term-add").onclick=()=>{$("#member-terms").insertAdjacentHTML("beforeend",termRow());$("#record-membership-renewal").disabled=true;$("#member-terms").lastElementChild.querySelector("input").focus();};
$("#member-terms").onclick=event=>{if(event.target.closest("[data-term-remove]")){event.target.closest("[data-member-term]").remove();$("#record-membership-renewal").disabled=Boolean($("#member-terms").children.length);}};
$("#preference-theme").addEventListener("change", (event) => {
  setTheme(event.target.value);
});

$("#preference-page-size").addEventListener("change", (event) => {
  preferences.pageSize = Number(event.target.value) || 120;
  savePreferences();
  logRenderLimit = preferences.pageSize;
  renderLogs();
});

$("#notification-start-hour").addEventListener('change',async event=>{try{await persistNotificationSettings({digestHour:Number(event.target.value)},true);toast('每日通知开始时间已更新');}catch(error){toast(error.message,'error');}});
$("#preference-days").addEventListener("change", (event) => {
  preferences.daysAhead = Math.min(90, Math.max(1, Number(event.target.value) || 7));
  savePreferences();
  persistNotificationSettings({reminderDays:preferences.daysAhead});
  refreshPrompts();
  toast("提醒窗口已更新");
});

document.getElementById("export-audit-csv")?.addEventListener("click", () => {
  const params = new URLSearchParams({format:"csv",limit:"500",...auditFilter()});
  window.open(`/api/admin/audit?${params}`, "_blank");
});

$("#preference-sidebar").addEventListener("change", (event) => {
  preferences.sidebar = event.target.value;
  savePreferences();
  localStorage.removeItem(SIDEBAR_KEY);
  syncSidebarForWindow();
  const name = { adaptive: "随窗口调整", expanded: "默认展开", collapsed: "默认收起" };
  toast(`侧边栏已设为${name[preferences.sidebar]}`);
});

function changeMoneyStyle(style) {
  preferences.moneyStyle=style==="full"?"full":"compact";
  savePreferences();
  setCompactMoneyEnabled(preferences.moneyStyle==="compact");
  renderActiveView();
  syncPreferencesFields();
  syncMoneyDisplayControls();
}
$("#preference-money").addEventListener("change",event=>changeMoneyStyle(event.target.value));
$("#workspace-money-style").addEventListener("click",()=>changeMoneyStyle(preferences.moneyStyle==="full"?"compact":"full"));

// ── 年度预算 ──────────────────────────────────────────────
function changePlanYear(value){
  if(!Number.isInteger(value)||value<1900||value>9999){
    $('#annual-year').value=annualBudgetYear;
    return toast('预算年份需在 1900 到 9999 之间','error');
  }
  annualBudgetYear=String(value);
  renderAnnualBudget();
  syncWorkspaceRoute();
}
$("#annual-year").addEventListener("change",event=>changePlanYear(Number(event.target.value)));
document.addEventListener("click",event=>{
  const step=event.target.closest("[data-annual-year-step]");
  if(step)return changePlanYear(Number(annualBudgetYear)+Number(step.dataset.annualYearStep));
  if(event.target.closest("[data-annual-edit]"))return annualBudgetEdit(annualBudgetYear);
  if(event.target.closest("[data-annual-export]")&&appReady){
    try{
      clientPlatform.downloadFile({content:annualPlanCSV(annualBudgetSummary(state,annualBudgetYear)),type:'text/csv;charset=utf-8',name:`年度预算-${annualBudgetYear}.csv`});
    }catch{toast('导出失败，请稍后再试','error');}
  }
});

document.addEventListener('toggle',event=>{
  if(event.target.open&&event.target.matches?.('.loan-sim'))event.target.querySelector('[data-loan-extra]')?.dispatchEvent(new Event('input',{bubbles:true}));
},true);
$("#loans-content").addEventListener("click",event=>{
  const compare=event.target.closest('[data-loan-compare]');
  if(!compare)return;
  const details=compare.closest('.lp-card').querySelector('.lp-proof');
  details.open=true;
  details.querySelector('summary').focus({preventScroll:true});
  details.scrollIntoView({block:'center'});
});
// ── 贷款提前还款模拟（等额本息，实时重算） ──────────────────
document.addEventListener("input", (event) => {
  const extraInput = event.target.closest("[data-loan-extra]");
  if (!extraInput) return;
  const box = extraInput.closest(".loan-sim");
  const loan = (state.loans || []).find(row => row.id === box?.dataset.loanId);
  const out = box?.querySelector("[data-loan-sim-result]");
  if (!loan || !out) return;
  const remaining = Math.max(0,currentBalance(state, loan.accountID) || 0);
  const sim = prepaymentSimulation({ remaining, annualRate: Number(box.dataset.rate), monthlyPayment: Number(box.dataset.payment) }, Number(extraInput.value) || 0);
  if (!sim) { out.innerHTML = `<span class="muted">月供不足以覆盖当月利息或信息不全，无法模拟。</span>`; return; }
  if (!sim.fastMonths) { out.innerHTML = `现状：<strong>${sim.baseMonths} 期</strong>还清，总利息 <strong>${formatMoney(sim.baseInterest)}</strong>。`; return; }
  out.innerHTML = `现状 ${sim.baseMonths} 期 · 利息 ${formatMoney(sim.baseInterest)} → 多还后 <strong>${sim.fastMonths} 期</strong> · 利息 <strong>${formatMoney(sim.fastInterest)}</strong><br/><span class="tone-green">少 ${sim.savedMonths} 个月，省利息 ${formatMoney(sim.savedInterest)}</span>`;
});

// ── 免打扰 + PWA 安装 ─────────────────────────────────────
$("#notification-quiet-start")?.addEventListener("change", saveQuietHours);
$("#notification-quiet-end")?.addEventListener("change", saveQuietHours);

let pwaInstallPrompt = null;
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  pwaInstallPrompt = event;
  syncPwaCard();
});
function syncPwaCard() {
  const cap=clientPlatform.capabilities(),view=installationState(cap,{promptAvailable:Boolean(pwaInstallPrompt)});
  $("#pwa-status").textContent=view.status;$("#pwa-hint-title").textContent=view.title;
  $("#pwa-hint-text").textContent=view.hint;$("#pwa-install-btn").hidden=!view.canInstall;$("#pwa-ios-steps").hidden=!view.iosSteps;
  $("#client-runtime-mode").textContent=cap.standalone?"独立应用窗口":"Web 浏览器";
  $("#client-runtime-build").textContent=PRODUCT.build;
  $("#client-runtime-offline").textContent=cap.offlineShell?"支持保存应用外壳":"当前访问地址不支持";
}
window.addEventListener("appinstalled",()=>{pwaInstallPrompt=null;syncPwaCard();});
window.matchMedia("(display-mode: standalone)").addEventListener("change",syncPwaCard);

$("#pwa-install-btn")?.addEventListener("click", async () => {
  if (!pwaInstallPrompt) return;
  try{
  await pwaInstallPrompt.prompt();
  const choice = await pwaInstallPrompt.userChoice;
  if (choice?.outcome === "accepted") toast("安装请求已接受，请查看设备上的应用入口");
  pwaInstallPrompt = null;
  syncPwaCard();
  }catch(error){pwaInstallPrompt=null;syncPwaCard();toast(error.message||"安装未完成，请通过浏览器菜单重试","error");}
});

// ── 外观与工作台行为偏好 ───────────────────────────────────
$("#preference-accent")?.addEventListener("click", (event) => {
  const option = event.target.closest("[data-accent-option]")?.dataset.accentOption;
  if (!option || !ACCENT_OPTIONS.includes(option)) return;
  preferences.accent = option;
  savePreferences();
  changePalette();
  applyAccent();
});

$("#preference-font-scale")?.addEventListener("change", (event) => {
  preferences.fontScale = ["compact", "standard", "large"].includes(event.target.value) ? event.target.value : "standard";
  savePreferences();
  applyFontScale();
});

$("#preference-contrast").addEventListener("change", event => {
  preferences.contrast = event.target.value;
  savePreferences();
  applyTheme();
});
$("#preference-motion")?.addEventListener("click", () => {
  preferences.reduceMotion = !preferences.reduceMotion;
  savePreferences();
  applyReduceMotion();
});

$("#preference-home")?.addEventListener("change", (event) => {
  preferences.defaultHome = ["calendar","dashboard","assistant"].includes(event.target.value) ? event.target.value : "calendar";
  updateDailyEntryDestination();
  savePreferences();
  toast(`下次打开将进入${workspacePage(preferences.defaultHome).title}`);
});

$("#logout-button").addEventListener("click", async () => {
  const count = pendingOperations().length;
  if (count) { toast(`有 ${count} 条记录尚未同步，请恢复连接并同步后再退出`, "error"); return; }
  const button = $("#logout-button");
  button.disabled = true;
  const wasReady = appReady;
  appReady = false;
  bootGeneration += 1;
  snapshotGeneration += 1;
  flushLocalCache();
  setLedgerStatus("loading", "正在安全退出登录…");
  try {
    const response = await fetch("/api/auth/logout", {method:"POST"});
    if (!response.ok) throw new Error("退出未完成，请恢复连接后重试");
    localLedgerCache.cancel();
    const keys = scopedKeys();
    await clearBackupCache(keys);
    [keys.state, keys.pending, keys.preImport, keys.notificationsRead, keys.notificationsSent].forEach(key=>localStorage.removeItem(key));
    connections.clear();
    reminders.clear(); messageEditor.clear(); monthlyUI.close();
    securitySettings.clear();
    clearAdminData();
    authUser = null;
    rememberLastUser();
    notificationReadCache = null;
    window.location.reload();
  } catch (error) {
    appReady = wasReady;
    apiAvailable = false;
    apiStorage = "local";
    setSyncStatus("error", "退出未完成，账本副本已保留");
    setLedgerStatus(wasReady ? "offline" : "unavailable", "退出未完成，账本副本和待同步记录已保留，请恢复连接后重试。");
    toast("退出未完成，连接恢复后请重试；本机记录已保留", "error");
    button.disabled = false;
  }
});
$("#retry-ledger").addEventListener("click", () => boot());

const syncCollapseArrow=()=>{const collapsed=document.body.classList.contains("sidebar-collapsed"),button=$("#sidebar-collapse");button.innerHTML=uiIcon("rail");button.title=button.ariaLabel=collapsed?"展开侧边栏":"收起侧边栏";button.setAttribute("aria-expanded",String(!collapsed));};
function setSidebarCollapsed(collapsed,{remember=true}={}){
  rail.close();
  document.body.classList.toggle('sidebar-collapsed',collapsed);
  if(remember)localStorage.setItem(SIDEBAR_KEY,String(collapsed));
  syncCollapseArrow();
  renderNavigationState(true);
}
$("#sidebar-collapse").addEventListener("click", () => setSidebarCollapsed(!document.body.classList.contains("sidebar-collapsed")));
let lastErrorToastAt = 0;
window.addEventListener("error", (event) => { console.error("页面异常:", event.error || event.message); });
window.addEventListener("unhandledrejection", (event) => {
  console.error("未处理的异步异常:", event.reason);
  const now = Date.now();
  if (now - lastErrorToastAt > 3000) {
    lastErrorToastAt = now;
    toast("页面发生异常，请重试；详情见控制台", "error");
  }
});

window.addEventListener("offline", () => {
  if (appReady) setLedgerStatus("offline", "网络已断开，新记录将保留在此设备；联网后会同步。");
  setSyncStatus("local", "网络已断开，等待恢复连接");
});
window.addEventListener("online", () => {
  if ($("#workspace").dataset.ledgerStatus === "offline") recoverConnection();
  else if ($("#workspace").dataset.ledgerStatus === "unavailable" && !$("#entry-retry").hidden) boot();
});
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") recoverConnection();
});

document.addEventListener("keydown", (event) => {
  // 快捷键统一走 shortcuts.js 的注册表：默认键、用户改键、停用都从这里读。
  // 裸字母/符号只在非输入态生效；光标在输入框、下拉框、可编辑区域或正在
  // 用输入法组字时不抢键，否则中文输入会被吞掉。带修饰键的组合不受此限。
  if (shortcutRecording) return;
  if (event.defaultPrevented || event.isComposing || document.body.matches(".auth-active,.entry-pending")) return;
  const active = document.activeElement;
  const typing = ["INPUT", "SELECT", "TEXTAREA"].includes(active.tagName) || active.isContentEditable;
  const dialogOpen = Boolean(document.querySelector("dialog[open]"));
  const key = normalizeShortcut(event);
  if (!key) return;
  const withModifier = event.metaKey || event.ctrlKey;

  if (shortcutMatches(preferences.shortcuts, "command", key) && (!typing || withModifier)) {
    event.preventDefault();
    openCommandPalette();
    return;
  }
  if (dialogOpen) return;
  if (typing && !withModifier) return;
  if (shortcutMatches(preferences.shortcuts, "new-log", key)) {
    event.preventDefault();
    openLogDialog();
    return;
  }
  if (activeView !== "logs") return;
  if (shortcutMatches(preferences.shortcuts, "search-logs", key)) {
    event.preventDefault();
    activeView = "logs";
    renderViewState();
    renderActiveView();
    $("#log-search").focus();
    return;
  }
  const rows = () => [...document.querySelectorAll("#all-logs [data-log-id]")];
  const nextMatch = shortcutMatches(preferences.shortcuts, "next-row", key);
  const prevMatch = shortcutMatches(preferences.shortcuts, "prev-row", key);
  if (nextMatch || prevMatch) {
    const list = rows();
    if (!list.length) return;
    event.preventDefault();
    const current = list.findIndex((row) => row.classList.contains("kb-active"));
    const next = nextMatch ? Math.min(list.length - 1, current + 1) : Math.max(0, current - 1);
    list.forEach((row) => row.classList.remove("kb-active"));
    list[next].classList.add("kb-active");
    list[next].scrollIntoView({ block: "nearest" });
    return;
  }
  if (shortcutMatches(preferences.shortcuts, "open-row", key)) {
    const selected = document.querySelector("#all-logs .kb-active[data-log-id]");
    if (selected) { event.preventDefault(); openLogDetail(selected.dataset.logId); }
  }
});

initLanguage();
applyTheme();
applyAccent();
applyFontScale();
applyReduceMotion();
setCompactMoneyEnabled(preferences.moneyStyle === "compact");
window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change",applyReduceMotion);
window.matchMedia("(prefers-contrast: more)").addEventListener("change", () => {
  if (preferences.contrast === "system") applyTheme();
});
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  if (preferences.theme === "system") applyTheme();
});
window.addEventListener('storage',event=>{
  if(event.key!==PREFERENCES_KEY&&event.key!==null)return;
  const next=loadPreferences();
  if(next.accent!==preferences.accent){preferences.accent=next.accent;changePalette();applyAccent();}
  if(next.theme!==preferences.theme || next.contrast!==preferences.contrast){
    preferences.theme=next.theme;
    preferences.contrast=next.contrast;
    applyTheme();
  }
});
window.addEventListener('pageshow',event=>{if(event.persisted)applyTheme();});
const tabletRail = window.matchMedia("(min-width: 769px) and (max-width: 1060px)");
function syncSidebarForWindow() {
  const saved = localStorage.getItem(SIDEBAR_KEY);
  const collapsed = saved === null
    ? preferences.sidebar === "collapsed" || preferences.sidebar === "adaptive" && tabletRail.matches
    : saved === "true";
  setSidebarCollapsed(collapsed, { remember: false });
}
syncSidebarForWindow();
tabletRail.addEventListener("change", syncSidebarForWindow);
$("#command-key-hint").textContent = /Mac|iPhone|iPad/i.test(navigator.platform || "") ? "⌘ K" : "Ctrl K";
// 默认首页偏好：仅当地址未指定页面时生效；显式收藏链接（如 #dashboard）不受影响。
const startView=dailyHomeView(preferences.hiddenNav,preferences.defaultHome);
if (!location.hash && startView && startView!=="calendar") {
  history.replaceState(null, "", workspaceHash(startView));
}
applyWorkspaceRoute(locationRoute());
window.addEventListener("popstate", restoreWorkspaceFromLocation);
window.addEventListener("hashchange", restoreWorkspaceFromLocation);
render();
boot();
function refreshVisibleWorkspace(){
  if(document.visibilityState!=="visible")return;
  refreshReviewDay();
  refreshPrompts();
}
window.setInterval(refreshVisibleWorkspace,60*1000);
document.addEventListener("visibilitychange",refreshVisibleWorkspace);
window.addEventListener("pageshow",refreshReviewDay);

// A shell update must never interrupt a record, budget draft or login form.
function showAppUpdate() { $("#app-update-notice").hidden = false; }
window.addEventListener("beforeunload", (event) => { if (hasUnsavedBudgetDrafts()||hasUnsavedReviewDrafts()) { event.preventDefault(); event.returnValue = ""; } });
$("#error-copy").addEventListener("click", () => {
  clientPlatform.copyText(lastErrorDetail || "").then(() => toast("诊断信息已复制")).catch(() => toast("复制失败", "error"));
});

$("#apply-app-update").addEventListener("click", async () => {
  const dirty = hasUnsavedBudgetDrafts()||hasUnsavedReviewDrafts();
  if ((document.querySelector("dialog[open]") || dirty) && !(await confirmAction({ title: "刷新页面？", text: "刷新会清除尚未保存的输入。请先保存需要保留的内容。", confirmLabel: "继续刷新" }))) return;
  window.location.reload();
});

// 运行状态：只读面板 + 两处入口（刷新、去管理登录设备）。
// 管理入口不复用 data-settings-tab/data-account-tab：两个委托监听器同时命中时，
// 顺序取决于注册先后，跳转落点不稳定；这里显式调两次更可控。
if ("serviceWorker" in navigator) {
  let previousController = navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("message", (event) => {
    if (event.data?.type === "SW_UPDATED" && event.data.version !== APP_BUILD) showAppUpdate();
    if (event.data?.type === "OPEN_ROUTE" && /^#[a-z-]+/.test(event.data.hash || "") && !document.querySelector("dialog[open]")) location.hash = event.data.hash;
  });
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (previousController) showAppUpdate();
    previousController = navigator.serviceWorker.controller;
  });
  if (location.protocol.startsWith("http")) window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {});
  });
}

$("#income-year-select").addEventListener("change", () => { renderIncomeAnnual(); renderViewState(); });
$("#income-month").addEventListener("change", () => { if ($("#income-month").validity.valid && $("#income-month").value) openIncomeMonth($("#income-month").value); });
$("#payslip-month").addEventListener("change",()=>populatePayslipLinks());
$('#payslip-form').addEventListener('input',event=>{
  if($('#payslip-form').monthly&&event.target.id==='payslip-net'){
    const fields=['gross','social','fund','tax','other'].map(k=>$('#payslip-'+k).value);
    const diff=roundMoney(Number(event.target.value)-fields.slice(1).reduce((n,v)=>n-Number(v),Number(fields[0])));
    $('#payslip-error').textContent=diff?'实发与扣款测算相差 '+formatMoney(Math.abs(diff))+'，确认后保留填写的实发金额。':'';
    return;
  }
  if(!$('#payslip-form').monthly||!/^payslip-(gross|social|fund|tax|other)$/.test(event.target.id))return;
  const fields=['gross','social','fund','tax','other'].map(k=>$('#payslip-'+k).value);
  $('#payslip-error').textContent='';
  if(fields.every(v=>v!==''))$('#payslip-net').value=roundMoney(fields.slice(1).reduce((n,v)=>n-Number(v),Number(fields[0]))).toFixed(2);
});
$("#payslip-form").addEventListener("submit",async(event)=>{
  event.preventDefault();
  const button=$("#payslip-save"); if(button.disabled) return;
  if (!appReady) { $("#payslip-error").textContent="账本正在加载，请稍后重试"; return; }
  button.disabled=true; $("#payslip-error").textContent="";
  const input={recordType:"payrollStatement",id:$("#payslip-id").value || undefined,month:$("#payslip-month").value,employer:$("#payslip-employer").value,taxStatus:$("#payslip-tax-status").value,netStatus:$("#payslip-net-status").value,linkedLogID:$("#payslip-log").value,note:$("#payslip-note").value};
  for(const [id,key] of [["gross","grossSalary"],["net","netCash"],["social","personalSocial"],["fund","providentFund"],["tax","incomeTax"],["other","otherDeductions"]]) input[key]=$("#payslip-"+id).value;
  try{
    const review=$('#payslip-form').monthly;
    if(review)await writeMonthly({action:'confirm',kind:'salary',month:review.month,token:review.token,values:input});
    else await commitRecord(input);
    $("#income-month").value=input.month;$("#payslip-dialog").close();renderAfterMutation();toast(review?'本月工资已确认':'薪税记录已保存');
  }
  catch(error){$("#payslip-error").textContent=error.message || "保存失败";}
  finally{button.disabled=false;}
});


function openAssetValuation(id) {
  const item = state.possessions.find(row=>row.id===id);
  if (!item || item.purchaseStatus === "planned") return;
  const current = possessionValuation(item);
  if (!current.owned) return toast("该资产尚未到购入日期");
  $("#asset-valuation-form").reset();
  $("#asset-valuation-id").value = id;
  $("#asset-valuation-title").textContent = `更新估值 · ${item.name}`;
  $("#asset-valuation-amount").value = current.value;
  $("#asset-valuation-date").value = localDateValue();
  $("#asset-valuation-date").max = localDateValue();
  $("#asset-valuation-date").min = item.purchaseDate ? localDateValue(new Date(item.purchaseDate)) : "1900-01-01";
  $("#asset-valuation-current").innerHTML = `<span>购入原值<strong>${formatMoney(current.original)}</strong></span><span>当前参考价值<strong>${formatMoney(current.value)}</strong></span>`;
  $("#asset-valuation-error").textContent = "";
  const history = [...(Array.isArray(item.valuations)?item.valuations:[])].sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,5);
  $("#asset-valuation-history").innerHTML = history.length ? `<h3>最近估值记录</h3>${history.map(row=>`<div><span>${escapeHTML(row.date)}<small>${escapeHTML(row.note||"手动估值")}</small></span><strong>${formatMoney(row.value)}</strong></div>`).join("")}<p>同一天再次保存会更新当天估值，其他日期记录保留。</p>` : `<p class="muted">还没有估值记录，当前暂用购入原值。</p>`;
  $("#asset-valuation-dialog").showModal();
  $("#asset-valuation-dialog").scrollTop = 0;
  $("#asset-valuation-amount").focus();
}
["#close-asset-valuation", "#cancel-asset-valuation"].forEach(selector=>$(selector).addEventListener("click",()=>$("#asset-valuation-dialog").close()));
$("#asset-valuation-form").addEventListener("submit", async(event)=>{
  event.preventDefault();
  const submit = $("#save-asset-valuation");
  submit.disabled = true;
  $("#asset-valuation-error").textContent = "";
  try {
    await commitRecord({recordType:"assetValuation",possessionID:$("#asset-valuation-id").value,date:$("#asset-valuation-date").value,value:$("#asset-valuation-amount").value,note:$("#asset-valuation-note").value});
    $("#asset-valuation-dialog").close();
    renderAfterMutation(); toast("资产估值已更新");
  } catch(error) { $("#asset-valuation-error").textContent = error.message; }
  finally { submit.disabled = false; }
});
$('#view-assets').addEventListener('change',event=>{
  if(event.target.matches('[data-plan-date]')){
    if(event.target.value&&event.target.validity.valid)planDesk.month=event.target.value;
    renderAssets();syncWorkspaceRoute();return;
  }
  if(!event.target.matches('[data-benefit-filter]'))return;
  benefitFilter.filter=event.target.value;
  renderAssets();$('[data-benefit-filter]')?.focus({preventScroll:true});
});
$('#view-assets').addEventListener('input',event=>{
  if(event.target.matches('[data-plan-query]')&&!event.isComposing){
    const cursor=event.target.selectionStart;
    planDesk.query=event.target.value;
    renderAssets();
    const field=$('[data-plan-query]');
    field?.focus({preventScroll:true});field?.setSelectionRange(cursor,cursor);return;
  }
  if(!event.target.matches('[data-benefit-search]')||event.isComposing)return;
  const cursor=event.target.selectionStart;
  benefitFilter.query=event.target.value;
  renderAssets();
  const field=$('[data-benefit-search]');
  field?.focus({preventScroll:true});field?.setSelectionRange(cursor,cursor);
});
$('#asset-side').addEventListener('input',event=>{
  if(!event.target.matches('[data-rate-key]'))return;
  event.target.dataset.touched='true';
  const panel=event.target.closest('.asset-rates-details');
  panel.dataset.edited='true';
  const status=panel.querySelector('[data-rates-status]');
  status.hidden=false;status.textContent='有手动编辑的汇率，离开账户页前请保存。';
});
$("#asset-search").addEventListener("input",event=>{ if(assetFilters[activeAssetTab]) { assetFilters[activeAssetTab].query=event.target.value; renderAssets(); } });
$("#asset-kind-filter").addEventListener("change",event=>{ if(assetFilters[activeAssetTab]) { assetFilters[activeAssetTab].kind=event.target.value; renderAssets(); syncWorkspaceRoute(); } });
$("#asset-sort").addEventListener("change",event=>{ if(assetFilters[activeAssetTab]) { assetFilters[activeAssetTab].sort=event.target.value; renderAssets(); } });
$("#asset-nonzero").addEventListener("change",event=>{ if(assetFilters[activeAssetTab]) { assetFilters[activeAssetTab].nonzero=event.target.checked; renderAssets(); } });
$("#asset-category-filter").addEventListener("change",event=>{assetFilters.possessions.category=event.target.value;renderAssets();});

document.addEventListener('change',e=>{if(e.target.id==='record-benefit-scene')$('#benefit-travel-fields').hidden=e.target.value==='none';});

$("#page-help").addEventListener("click",()=>{const show=$("#page-description").hidden;$("#page-description").hidden=!show;$("#page-help").setAttribute("aria-expanded",String(show));});
document.addEventListener("click",event=>{if(!event.target.closest(".page-identity")){$("#page-description").hidden=true;$("#page-help").setAttribute("aria-expanded","false");}});
$("#page-help").addEventListener("keydown",event=>{if(event.key==="Escape"){$("#page-description").hidden=true;$("#page-help").setAttribute("aria-expanded","false");}});

$("#asset-location-filter").addEventListener("change",event=>{
  assetFilters.possessions.location=event.target.value;
  renderAssets();
});
document.addEventListener("click",async event=>{
  const button=event.target.closest("[data-check-possession]");
  if (!button || button.disabled) return;
  button.disabled=true;
  try {
    await commitRecord({recordType:"possessionCheck",possessionID:button.dataset.checkPossession});
    renderAfterMutation();
    toast("盘点日期已记录");
  } catch(error) {
    toast(error.message,"error");
  } finally { button.disabled=false; }
});

import {NAVIGATION_GROUPS,navigationSelection,sidebarNavigationHTML,presetHidden,NAVIGATION_PRESETS} from '../Web/navigation.js';
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { seededState } from "../Web/model.js";
import { searchWorkspace } from "../Web/workspace-search.js";
import { WORKSPACE_VIEWS, WORKSPACE_GROUPS, workspaceRoute, workspaceHash, setupProgress, WorkspaceDrafts } from "../Web/workspace.js";

const root = new URL("../Web/", import.meta.url);

test("workspace URLs restore the correct income, asset, budget and settings context", () => {
  const routes = [
    ["#income?year=2025", "income", {year:"2025"}],
    ["#logs?month=2026-06&account=cmb_debit", "logs", {month:"2026-06",account:"cmb_debit"}],
    ["#logs?plan=mortgage_monthly", "logs", {plan:"mortgage_monthly"}],
    ["#income-monthly?month=2026-06", "income-monthly", {month:"2026-06"}],
    ["#assets?tab=overview", "dashboard", {}],
    ["#assets?tab=money&month=2026-12", "dashboard", {month:"2026-12"}],
    ["#assets?tab=accounts&kind=negative","assets",{tab:"accounts",kind:"negative"}],
    ["#assets?tab=memberships", "digital", {tab:"subscriptions"}],
    ["#digital?tab=purchases", "digital", {tab:"purchases"}],
    ["#assets?month=2026-10&tab=security", "assets", {month:"2026-10",tab:"security"}],
    ["#budget?month=2026-11", "budget", {month:"2026-11"}],
    ["#settings?tab=data", "settings", {tab:"data"}],
    ["#insights?mode=range&from=2026-01-01&to=2026-03-31", "insights", {mode:"range",from:"2026-01-01",to:"2026-03-31"}],
  ];
  for (const [hash, view, context] of routes) {
    assert.deepEqual(workspaceRoute(hash), {view,context});
    assert.deepEqual(workspaceRoute(workspaceHash(view,context)), {view,context});
  }
});

test("workspace search matches older transactions by title, card tail and amount, then paginates", () => {
  const state = seededState();
  const expense = state.logs.find(log => log.kind === "expense");
  for (let i = 0; i < 320; i++) state.logs.push({...expense, id:"new-"+i, title:"日常采购"});
  state.logs.push({...expense, id:"past", title:"历史海岛青旅", occurredAt:"2023-08-01T21:00:00+08:00"});
  const result = searchWorkspace(state, [], "青旅 1268 468", "log", 12);
  assert.equal(result.count, 1);
  assert.equal(result.matches[0].id, "past");
  const page = searchWorkspace(state, [], "日常采购", "log", 12);
  assert.equal(page.matches.length, 12);
  assert.equal(page.count, 320);
});

test("workspace URLs discard impossible dates, unknown views and unrecognized fields", () => {
  assert.equal(workspaceRoute("#__proto__").view,"dashboard");
  assert.equal(workspaceRoute("#missing").view,"dashboard");
  assert.deepEqual(workspaceRoute("#income-monthly?month=2026-13"),{view:"income-monthly",context:{}});
  assert.deepEqual(workspaceRoute("#income?year=1899"),{view:"income",context:{}});
  assert.equal(workspaceHash("settings",{tab:"password-reset",token:"secret"}),"#settings");
  assert.deepEqual(workspaceRoute("#insights?mode=range&from=2026-02-30&to=2026-02-28").context,{mode:"range",to:"2026-02-28"});
  assert.deepEqual(workspaceRoute("#assets?tab=unknown&month=not-a-month").context,{});
});

test("setup progress distinguishes a real zero-balance calibration from untouched accounts", () => {
  const state={accounts:[{openingBalance:0}],logs:[],monthlyBudgets:[]};
  assert.deepEqual(setupProgress(state),{balances:false,records:false,budget:false,completed:0});
  const calibrated={...state,logs:[{kind:"balanceAdjustment"}]};
  assert.deepEqual(setupProgress(calibrated),{balances:true,records:false,budget:false,completed:1});
  const complete={...calibrated,logs:[...calibrated.logs,{kind:"expense"}],monthlyBudgets:[{income:1000}]};
  assert.deepEqual(setupProgress(complete),{balances:true,records:true,budget:true,completed:3});
});

test("budget drafts survive switching months without leaking between household accounts", () => {
  const drafts=new WorkspaceDrafts();
  const october={month:"2026-10",income:12000,savings:3000};
  drafts.remember("user-a","2026-10",october);
  drafts.remember("user-a","2026-11",{month:"2026-11",income:15000});
  october.income=999999;
  assert.equal(drafts.read("user-a","2026-10").income,12000,"editing an input object cannot silently mutate the stored draft");
  assert.equal(drafts.read("user-b","2026-10"),null);
  const restored=drafts.read("user-a","2026-10");restored.savings=5000;
  assert.equal(drafts.read("user-a","2026-10").savings,3000);
  drafts.remove("user-a","2026-10");
  assert.equal(drafts.read("user-a","2026-10"),null);
  assert.equal(drafts.read("user-a","2026-11").income,15000);
});

test("web shell exposes responsive workspaces, direct asset routes and unique element IDs", async () => {
  const html = await readFile(new URL("index.html", root), "utf8");
  for (const view of ["dashboard", "logs", "cards", "assets", "notifications", "hobbies", "insights", "about"]) assert.match(html, new RegExp(`id="view-${view}"`));
  // 通知徽标由 navigation.js 在运行时注入侧栏，静态壳允许缺席。
  const navigationSource = await readFile(new URL("navigation.js", root), "utf8");
  assert.match(navigationSource, /id="notification-count"/, "通知徽标必须存在于运行时侧栏");
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.match(html, /class="mobile-nav"/);
  assert.match(html, /id="account-shell-menu"/);
  assert.equal((html.match(/data-account-menu-toggle/g) || []).length, 2);
  assert.deepEqual(workspaceRoute("#status"), { view: "settings", context: { tab: "data", section: "runtime" } });
  for (const id of ["asset-module-title", "asset-module-description", "asset-period-control", "security-month-filter", "asset-overview", "asset-content", "asset-side"]) assert.match(html, new RegExp(`id="${id}"`));
  assert.doesNotMatch(html, /id="asset-cockpit"/);
  for (const id of ["prompt-card", "record-membership-name", "record-social-month", "hobby-kpis", "hobby-list", "log-hobby", "record-possession-hobby", "record-commitment-hobby", "record-hobby-goal", "record-hobby-target-sessions", "notification-summary", "notification-list", "notification-push-toggle"]) assert.match(html, new RegExp(`id="${id}"`));
  for (const id of ["credit-action-panel", "credit-calendar", "annual-fee-panel"]) assert.match(html, new RegExp(`id="${id}"`));
  assert.doesNotMatch(html, /id="asset-tabs"|data-asset-tab=/);
  assert.match(html, /id="asset-inventory-heading"/);
  assert.match(html, /id="possession-detail-dialog"/);
  assert.equal((html.match(/id="runtime-status"/g) || []).length, 1);
});

test("web UI exposes reconciliation and credit lifecycle actions", async () => {
  const app = await readFile(new URL("app.js", root), "utf8");
  assert.match(app, /balanceAdjustment/);
  assert.match(app, /currentBalanceAt/);
  assert.match(app, /行动提醒/);
  assert.match(app, /可评估提额/);
  const security=await readFile(new URL("security.js",root),"utf8");
  assert.match(security,/security-core-metrics/);
  assert.match(security,/当前月份保持为空/);
  assert.match(app, /openCommandPalette/);
  assert.match(app, /buildDuplicateInput/);
  const html = await readFile(new URL("index.html", root), "utf8");
  assert.match(html, /command-palette/);
  assert.match(html, /confirm-dialog/);
  assert.match(html, /view-admin/);
  // confirmAction 曾在重构中被整体删除，8 处调用点全部运行时崩溃。
  assert.match(app, /function confirmAction\(/);
  assert.match(app, /\$\("#confirm-accept"\)\.addEventListener/);
  assert.match(app, /\$\("#confirm-cancel"\)\.addEventListener/);
});

test("PWA manifest and offline shell are wired to the page", async () => {
  const [html, worker, manifest] = await Promise.all([
    readFile(new URL("index.html", root), "utf8"),
    readFile(new URL("service-worker.js", root), "utf8"),
    readFile(new URL("manifest.webmanifest", root), "utf8"),
  ]);
  assert.match(html, /rel="manifest"/);
  assert.match(worker, /app\.js/);
  assert.equal(JSON.parse(manifest).display, "standalone");
});

test("views are declared consistently across html, renderers, meta, hash routes and nav", async () => {
  const [html, app] = await Promise.all([
    readFile(new URL("index.html", root), "utf8"),
    readFile(new URL("app.js", root), "utf8"),
  ]);
  // 同一份视图清单必须在五处同时出现（历史上漏过 renderer、hash 白名单与 meta）。
  const htmlViews = [...html.matchAll(/id="view-([a-z-]+)"/g)].map((match) => match[1]);
  const rendererBlock = app.match(/const viewRenderers = \{([^;]+)\};/)?.[1] || "";
  const rendererViews = [...rendererBlock.matchAll(/([a-z-]+|"[a-z-]+"):/g)].map((match) => match[1].replaceAll('"', ""));
  const registryViews = Object.keys(WORKSPACE_VIEWS);
  assert.ok(htmlViews.length >= 10, `index.html 应至少有 10 个视图，实际 ${htmlViews.length}`);
  assert.deepEqual(new Set(rendererViews), new Set(htmlViews), "viewRenderers 与 index.html 的 view-* 不一致");
  assert.deepEqual(new Set(registryViews), new Set(htmlViews), "产品视图配置与 index.html 的 view-* 不一致");
  for (const view of htmlViews) assert.equal(workspaceRoute(`#${view}`).view, view, `路由 ${view} 未注册`);
  for (const items of Object.values(WORKSPACE_GROUPS)) for (const [view] of items) assert.ok(registryViews.includes(view), `二级导航指向未注册视图 ${view}`);
  // 每个视图都要有侧边栏或等价入口（admin 走设置页内部入口，允许缺席）。
  const navViews = [...html.matchAll(/data-view="([a-z-]+)"/g)].map((match) => match[1]);
  for(const links of Object.values(WORKSPACE_GROUPS))for(const [view] of links)navViews.push(view);
  for (const view of htmlViews) {
    if (view === "admin") continue;
    assert.ok(navViews.includes(view), `视图 ${view} 没有任何 data-view 入口`);
  }
  // 顶层 addEventListener 只允许绑定静态存在的元素：动态渲染的按钮必须走事件委托。
  const boundIds = [...app.matchAll(/\$\("#([a-zA-Z0-9-]+)"\)\.addEventListener\(/g)].map((match) => match[1]);
  const staticIds = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]));
  const dynamic = boundIds.filter((id) => !staticIds.has(id));
  assert.deepEqual(dynamic, [], `这些 id 不在 index.html 里（动态渲染元素），顶层绑定会在启动时抛 null：${dynamic.join(", ")}`);
});


test("task navigation keeps every asset tab in exactly one category and detailed pages in their module",()=>{
  assert.deepEqual(navigationSelection('assets',{tab:'commitments'}),{group:'finance',item:'recurring'});
  for(const [tab,item] of [['accounts','accounts'],['security','security'],['benefits','benefits']])assert.deepEqual(navigationSelection('assets',{tab}),{group:'wealth',item});
  assert.deepEqual(navigationSelection('assets',{tab:'possessions'}),{group:'inventory',item:'possessions'});
  assert.deepEqual(navigationSelection('assets',{tab:'memberships'}),{group:'inventory',item:'digital'});
  assert.deepEqual(navigationSelection('vehicles'),{group:'inventory',item:'vehicles'});
  assert.deepEqual(navigationSelection('assets'),{group:'wealth',item:'accounts'});
  assert.deepEqual(navigationSelection('income-monthly'),{group:'finance',item:'income'});
  for(const view of ['cards','cards-manage','cards-billing','cards-strategy','payment-debit','payment-virtual'])assert.deepEqual(navigationSelection(view),{group:'wealth',item:'payments'});
  for(const view of ['hobbies','games','books','travel','visions'])assert.equal(navigationSelection(view).group,'life');
  assert.equal(navigationSelection('review').group,'finance');
  assert.equal(navigationSelection('documents').group,'family');
  for(const view of ['settings','about','admin'])assert.equal(navigationSelection(view).group,'system');
  for(const view of ['calendar','dashboard','notifications'])assert.equal(navigationSelection(view).group,'');
  for(const group of NAVIGATION_GROUPS)for(const item of group.items)assert.ok(WORKSPACE_VIEWS[item.view],`Missing route for ${item.id}`);
});

test('sidebar honors hidden workspaces, categories and alert preferences',()=>{
  const minimal=sidebarNavigationHTML({hidden:presetHidden(NAVIGATION_PRESETS.find(p=>p.id==='minimal'))});
  assert.equal((minimal.match(/data-rail-page=/g)||[]).length,3);
  assert.doesNotMatch(minimal,/data-nav-toggle=/);
  const homeHidden=sidebarNavigationHTML({hidden:WORKSPACE_GROUPS.home.map(([view])=>view)});
  assert.doesNotMatch(homeHidden,/notification-count|data-rail-page=|rail-daily/);
  assert.equal((homeHidden.match(/data-nav-toggle=/g)||[]).length,NAVIGATION_GROUPS.length);
  assert.equal((homeHidden.match(/data-nav-item=/g)||[]).length,NAVIGATION_GROUPS.flatMap(group=>group.items).length-2);
  assert.match(homeHidden,/data-rail-aliases="budget annual analysis"/);
  assert.match(sidebarNavigationHTML({hidden:['budget','analysis']}),/data-nav-item="annual"/);
  assert.doesNotMatch(sidebarNavigationHTML(),/data-rail-page="(progress|character|achievements)"/);
});

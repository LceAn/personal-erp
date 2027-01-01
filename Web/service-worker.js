const APP_VERSION = "20270101.12";
const CACHE_NAME = "personal-erp-shell-" + APP_VERSION;
const APP_SHELL = ["./about.css?v=20270101.12","./about.js?v=20270101.12","./account-activity.css?v=20270101.12","./account-activity.js?v=20270101.12","./account-avatar.js?v=20270101.12","./account-center.css?v=20270101.12","./account-center.js?v=20270101.12","./account-shell.css?v=20270101.12","./achievement-ui.js?v=20270101.12","./achievement-view.js?v=20270101.12","./achievements.css?v=20270101.12","./achievements.js?v=20270101.12","./activity-log.js?v=20270101.12","./activity-tools.js?v=20270101.12","./activity.css?v=20270101.12","./admin.css?v=20270101.12","./admin.js?v=20270101.12","./ai-model-settings.js?v=20270101.12","./ai-spending.js?v=20270101.12","./alerts.js?v=20270101.12","./annual-plan.css?v=20270101.12","./annual-plan.js?v=20270101.12","./api-catalog.js?v=20270101.12","./api-settings.js?v=20270101.12","./app-shell.js?v=20270101.12","./app.js?v=20270101.12","./appearance.css?v=20270101.12","./apple-inbox.js?v=20270101.12","./assets.js?v=20270101.12","./assistant-cube.js?v=20270101.12","./assistant-rules.js?v=20270101.12","./assistant.css?v=20270101.12","./atlas-geo.js?v=20270101.12","./atlas-gl.js?v=20270101.12","./atlas-model.js?v=20270101.12","./atlas.css?v=20270101.12","./atlas.js?v=20270101.12","./attention-model.js?v=20270101.12","./attention-rules.js?v=20270101.12","./attention-view.js?v=20270101.12","./attention.css?v=20270101.12","./attention.js?v=20270101.12","./avatar-presets.js?v=20270101.12","./backup.css?v=20270101.12","./backup.js?v=20270101.12","./benefit-desk.js?v=20270101.12","./billing-journal.js?v=20270101.12","./billing-sources.js?v=20270101.12","./bookshelf.js?v=20270101.12","./bot-console.js?v=20270101.12","./bot-list-model.js?v=20270101.12","./bot-list-plugin.js?v=20270101.12","./bot-list.css?v=20270101.12","./bot-list.js?v=20270101.12","./calendar-labels.js?v=20270101.12","./calendar-scene.js?v=20270101.12","./calendar.css?v=20270101.12","./calendar.js?v=20270101.12","./card-art.js?v=20270101.12","./card-faces.js?v=20270101.12","./card-number.js?v=20270101.12","./card-stack.js?v=20270101.12","./changelog.js?v=20270101.12","./character-art.js?v=20270101.12","./character.css?v=20270101.12","./character.js?v=20270101.12","./chat-activity.js?v=20270101.12","./china-holidays.js?v=20270101.12","./cloud.css?v=20270101.12","./cloud.js?v=20270101.12","./collection-art.js?v=20270101.12","./collections.css?v=20270101.12","./companion-model.js?v=20270101.12","./companion.js?v=20270101.12","./connections.css?v=20270101.12","./connections.js?v=20270101.12","./connectivity.js?v=20270101.12","./control-center.css?v=20270101.12","./controls.css?v=20270101.12","./credit-entry.js?v=20270101.12","./credit-limit.js?v=20270101.12","./daily-metrics.js?v=20270101.12","./dashboard.css?v=20270101.12","./dashboard.js?v=20270101.12","./day-ruler.js?v=20270101.12","./digital-center.css?v=20270101.12","./digital-center.js?v=20270101.12","./digital-model.js?v=20270101.12","./digital-receipts.js?v=20270101.12","./document-archive.js?v=20270101.12","./document-art.js?v=20270101.12","./document-catalog.js?v=20270101.12","./document-editor.js?v=20270101.12","./document-files.css?v=20270101.12","./document-files.js?v=20270101.12","./english-patterns.js?v=20270101.12","./english.css?v=20270101.12","./english.js?v=20270101.12","./entry-guide.js?v=20270101.12","./entry-language.js?v=20270101.12","./finance-assistant.js?v=20270101.12","./flow.css?v=20270101.12","./foundation.css?v=20270101.12","./game-import.js?v=20270101.12","./game-model.js?v=20270101.12","./game-payment-view.js?v=20270101.12","./game-payments.js?v=20270101.12","./games.css?v=20270101.12","./games.js?v=20270101.12","./geo-cities.js?v=20270101.12","./geo-places.js?v=20270101.12","./glass.css?v=20270101.12","./hobbies.css?v=20270101.12","./hobby-card.js?v=20270101.12","./hobby-links.js?v=20270101.12","./hobby-pass.js?v=20270101.12","./hobby-profile.js?v=20270101.12","./i18n.js?v=20270101.12","./icons.js?v=20270101.12","./income-desk.css?v=20270101.12","./income-desk.js?v=20270101.12","./inventory-art.js?v=20270101.12","./inventory-icons.js?v=20270101.12","./inventory.css?v=20270101.12","./investment-view.js?v=20270101.12","./ledger-activity.js?v=20270101.12","./ledger-context.js?v=20270101.12","./ledger-updates.js?v=20270101.12","./life-fields.js?v=20270101.12","./life-model.js?v=20270101.12","./life.css?v=20270101.12","./life.js?v=20270101.12","./loan-plan.js?v=20270101.12","./loan-view.js?v=20270101.12","./loans.css?v=20270101.12","./locale.js?v=20270101.12","./log-editor.js?v=20270101.12","./map-topology.css?v=20270101.12","./meal-cards.js?v=20270101.12","./medal-art.js?v=20270101.12","./member-terms.js?v=20270101.12","./message-editor.css?v=20270101.12","./message-editor.js?v=20270101.12","./message-templates.js?v=20270101.12","./model-history.js?v=20270101.12","./model.js?v=20270101.12","./money-view.js?v=20270101.12","./money.css?v=20270101.12","./month-picker.js?v=20270101.12","./monthly-review-ui.js?v=20270101.12","./monthly-review.css?v=20270101.12","./monthly-review.js?v=20270101.12","./motion.js?v=20270101.12","./movie-library.js?v=20270101.12","./navigation.css?v=20270101.12","./navigation.js?v=20270101.12","./network-ui.js?v=20270101.12","./network-view.js?v=20270101.12","./network.css?v=20270101.12","./objects.js?v=20270101.12","./payday.js?v=20270101.12","./payment-review.js?v=20270101.12","./payment-sources.js?v=20270101.12","./payment-views.js?v=20270101.12","./payments.css?v=20270101.12","./phone-carrier.js?v=20270101.12","./phone-payments.js?v=20270101.12","./phone-plans.js?v=20270101.12","./phones.css?v=20270101.12","./phones.js?v=20270101.12","./platform-info.js?v=20270101.12","./platform.js?v=20270101.12","./plugin-center.css?v=20270101.12","./plugin-center.js?v=20270101.12","./plugin-packages.js?v=20270101.12","./plugin-report.js?v=20270101.12","./policy-check.js?v=20270101.12","./policy-terms.js?v=20270101.12","./preferences.css?v=20270101.12","./product-config.js?v=20270101.12","./progress.css?v=20270101.12","./progress.js?v=20270101.12","./purchase-automation.js?v=20270101.12","./purchase-links.js?v=20270101.12","./purchase-views.js?v=20270101.12","./qr-code.js?v=20270101.12","./quick-entry.css?v=20270101.12","./quick-entry.js?v=20270101.12","./quick-task.js?v=20270101.12","./receipt-check.js?v=20270101.12","./receipt-queue.js?v=20270101.12","./record-art.js?v=20270101.12","./record-desk.css?v=20270101.12","./record-editor.js?v=20270101.12","./record-options.js?v=20270101.12","./record-orders.js?v=20270101.12","./record-scenes.js?v=20270101.12","./record-start.js?v=20270101.12","./record-tools.js?v=20270101.12","./records.css?v=20270101.12","./recurrence.js?v=20270101.12","./recurring-desk.css?v=20270101.12","./recurring-desk.js?v=20270101.12","./recurring-match.js?v=20270101.12","./relief.js?v=20270101.12","./reminder-options.js?v=20270101.12","./reminder-settings.js?v=20270101.12","./renewal-check.js?v=20270101.12","./renewal-identity.js?v=20270101.12","./renewal-match.js?v=20270101.12","./review-art.js?v=20270101.12","./review-card.js?v=20270101.12","./review-data.js?v=20270101.12","./review-period.js?v=20270101.12","./review-security.css?v=20270101.12","./review-trips.js?v=20270101.12","./review.css?v=20270101.12","./review.js?v=20270101.12","./river.js?v=20270101.12","./rule-settings.css?v=20270101.12","./rule-settings.js?v=20270101.12","./scene-models.js?v=20270101.12","./scene-tones.js?v=20270101.12","./scenes.js?v=20270101.12","./schedule-check.js?v=20270101.12","./schedule-index.js?v=20270101.12","./schedule-links.js?v=20270101.12","./screenshot-archive.js?v=20270101.12","./section-model.js?v=20270101.12","./security-plan.js?v=20270101.12","./security-settings.js?v=20270101.12","./security.js?v=20270101.12","./session.js?v=20270101.12","./sheet.css?v=20270101.12","./shortcuts.js?v=20270101.12","./showroom.js?v=20270101.12","./sidebar.css?v=20270101.12","./sidebar.js?v=20270101.12","./software-receipts.js?v=20270101.12","./source-review.js?v=20270101.12","./startup.js?v=20270101.12","./statement-center.js?v=20270101.12","./statement-files.js?v=20270101.12","./statement-import.css?v=20270101.12","./statement-import.js?v=20270101.12","./statement-reconcile.js?v=20270101.12","./statement-template.js?v=20270101.12","./status.css?v=20270101.12","./status.js?v=20270101.12","./steam-history.js?v=20270101.12","./steam-receipts.js?v=20270101.12","./storage-settings.css?v=20270101.12","./storage-settings.js?v=20270101.12","./styles.css?v=20270101.12","./tasks.js?v=20270101.12","./terrain-model.js?v=20270101.12","./terrain.js?v=20270101.12","./theme-start.js?v=20270101.12","./theme.css?v=20270101.12","./tickets.js?v=20270101.12","./todo-board.js?v=20270101.12","./tokens.css?v=20270101.12","./travel-actions.js?v=20270101.12","./travel-arrows.js?v=20270101.12","./travel-art.js?v=20270101.12","./travel-board.css?v=20270101.12","./travel-board.js?v=20270101.12","./travel-echarts.js?v=20270101.12","./travel-route-editor.js?v=20270101.12","./travel-route.js?v=20270101.12","./travel-streets.js?v=20270101.12","./travel.css?v=20270101.12","./trip-activity.js?v=20270101.12","./trip-assignment.js?v=20270101.12","./trip-check.js?v=20270101.12","./trip-ledger.js?v=20270101.12","./trip-receipts.js?v=20270101.12","./trip-suggestions.js?v=20270101.12","./ui-copy.js?v=20270101.12","./ui.css?v=20270101.12","./vehicle-plates.js?v=20270101.12","./vehicles.css?v=20270101.12","./vehicles.js?v=20270101.12","./view-settings.css?v=20270101.12","./view-settings.js?v=20270101.12","./water.js?v=20270101.12","./welcome-art.js?v=20270101.12","./welcome.css?v=20270101.12","./wiki-content.js?v=20270101.12","./workflow.css?v=20270101.12","./workspace-frame.css?v=20270101.12","./workspace-polish.css?v=20270101.12","./workspace-search.js?v=20270101.12","./workspace-tools.css?v=20270101.12","./workspace.js?v=20270101.12","./worth-rings.js?v=20270101.12","./character-portrait.webp?v=20270101.12","./character-equipment.webp?v=20270101.12","./","./index.html","./app-icon.svg","./icon-192.png","./icon-512.png","./manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data?.json() || {}; } catch (_) { /* plain text payloads show a generic message */ }
  event.waitUntil(self.registration.showNotification(data.title || "家底册", {
    body: data.body || "有新的财务提醒",
    icon: "./icon-192.png",
    tag: data.tag || "personal-erp",
    data: { hash: data.hash },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  // 已打开的页面只切换到对应分区，不重新加载，避免丢掉没保存的输入。
  const wanted = String(event.notification.data?.hash || "");
  const hash = /^#[a-z-]+(\?[\w=&-]*)?$/.test(wanted) ? wanted : "#notifications";
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
    const open = clients.find((client) => client.url.startsWith(self.registration.scope));
    if (!open) return self.clients.openWindow("./" + hash);
    open.postMessage({ type: "OPEN_ROUTE", hash });
    return open.focus();
  }));
});



// 新 SW 激活后提示页面有更新；由用户选择刷新，保护未保存输入。
// 注意：controllerchange 要在页面侧监听，SW 内部监听不到自己的变更。
self.addEventListener("activate", (event) => {
  event.waitUntil(
    Promise.all([
      caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith("personal-erp-shell-") && key !== CACHE_NAME).map((key) => caches.delete(key)))),
      self.clients.claim(),
    ]).then(() => {
      // claim 完成后通知所有打开的页面显示更新提示
      return self.clients.matchAll({ type: "window", includeUncontrolled: true });
    }).then((clients) => {
      clients.forEach((client) => client.postMessage({ type: "SW_UPDATED", version: APP_VERSION }));
    })
  );
});

// 文件名带构建号，安装时已整包下载。命中后不并发改写同一缓存条目，
// 否则多个标签页或连续刷新时，在途的模块读取可能被下一次写入中断。
const scopeURL = new URL(self.registration.scope);
const precached = new Set(APP_SHELL.map(path => new URL(path, scopeURL).href));

async function staticFile(request) {
  try {
    const cached=await caches.match(request,{cacheName:CACHE_NAME});
    if(cached)return cached;
  } catch { /* 浏览器可能限制本地缓存。 */ }
  return fetch(request);
}

async function shellPage(request) {
  // 在线优先检测新版本。离线保留与当前构建一致的入口，避免旧脚本搭配新页面。
  try {return await fetch(request);}
  catch {
    const cached=await caches.match(new URL('./index.html',scopeURL).href,{cacheName:CACHE_NAME});
    return cached||Response.error();
  }
}

self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||request.headers.has('range'))return;
  const url=new URL(request.url);
  if(url.origin!==scopeURL.origin||!url.pathname.startsWith(scopeURL.pathname))return;
  const path=url.pathname.slice(scopeURL.pathname.length);
  if(!path||path==='index.html'){
    if(request.mode==='navigate')event.respondWith(shellPage(request));
    return;
  }
  // API、账本附件、用户上传和其他站点的资源都不进入外壳缓存。
  if(precached.has(url.href))event.respondWith(staticFile(request));
});

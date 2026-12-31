const APP_VERSION = "20261231.9";
const CACHE_NAME = "personal-erp-shell-" + APP_VERSION;
const APP_SHELL = ["./about.css?v=20261231.9","./about.js?v=20261231.9","./account-activity.css?v=20261231.9","./account-activity.js?v=20261231.9","./account-avatar.js?v=20261231.9","./account-center.css?v=20261231.9","./account-center.js?v=20261231.9","./account-shell.css?v=20261231.9","./achievement-ui.js?v=20261231.9","./achievement-view.js?v=20261231.9","./achievements.css?v=20261231.9","./achievements.js?v=20261231.9","./activity-log.js?v=20261231.9","./activity-tools.js?v=20261231.9","./activity.css?v=20261231.9","./admin.css?v=20261231.9","./admin.js?v=20261231.9","./ai-model-settings.js?v=20261231.9","./ai-spending.js?v=20261231.9","./alerts.js?v=20261231.9","./annual-plan.css?v=20261231.9","./annual-plan.js?v=20261231.9","./api-catalog.js?v=20261231.9","./api-settings.js?v=20261231.9","./app-shell.js?v=20261231.9","./app.js?v=20261231.9","./appearance.css?v=20261231.9","./apple-inbox.js?v=20261231.9","./assets.js?v=20261231.9","./assistant-cube.js?v=20261231.9","./assistant-rules.js?v=20261231.9","./assistant.css?v=20261231.9","./atlas-geo.js?v=20261231.9","./atlas-gl.js?v=20261231.9","./atlas-model.js?v=20261231.9","./atlas.css?v=20261231.9","./atlas.js?v=20261231.9","./attention-model.js?v=20261231.9","./attention-rules.js?v=20261231.9","./attention-view.js?v=20261231.9","./attention.css?v=20261231.9","./attention.js?v=20261231.9","./avatar-presets.js?v=20261231.9","./backup.css?v=20261231.9","./backup.js?v=20261231.9","./benefit-desk.js?v=20261231.9","./bookshelf.js?v=20261231.9","./bot-console.js?v=20261231.9","./bot-list-model.js?v=20261231.9","./bot-list-plugin.js?v=20261231.9","./bot-list.css?v=20261231.9","./bot-list.js?v=20261231.9","./calendar-labels.js?v=20261231.9","./calendar-scene.js?v=20261231.9","./calendar.css?v=20261231.9","./calendar.js?v=20261231.9","./card-art.js?v=20261231.9","./card-faces.js?v=20261231.9","./card-number.js?v=20261231.9","./card-stack.js?v=20261231.9","./changelog.js?v=20261231.9","./character-art.js?v=20261231.9","./character.css?v=20261231.9","./character.js?v=20261231.9","./chat-activity.js?v=20261231.9","./china-holidays.js?v=20261231.9","./cloud.css?v=20261231.9","./cloud.js?v=20261231.9","./collection-art.js?v=20261231.9","./collections.css?v=20261231.9","./companion-model.js?v=20261231.9","./companion.js?v=20261231.9","./connections.css?v=20261231.9","./connections.js?v=20261231.9","./connectivity.js?v=20261231.9","./control-center.css?v=20261231.9","./controls.css?v=20261231.9","./credit-entry.js?v=20261231.9","./credit-limit.js?v=20261231.9","./daily-metrics.js?v=20261231.9","./dashboard.css?v=20261231.9","./dashboard.js?v=20261231.9","./day-ruler.js?v=20261231.9","./digital-center.css?v=20261231.9","./digital-center.js?v=20261231.9","./digital-model.js?v=20261231.9","./digital-receipts.js?v=20261231.9","./document-archive.js?v=20261231.9","./document-art.js?v=20261231.9","./document-catalog.js?v=20261231.9","./document-editor.js?v=20261231.9","./document-files.css?v=20261231.9","./document-files.js?v=20261231.9","./english-patterns.js?v=20261231.9","./english.css?v=20261231.9","./english.js?v=20261231.9","./entry-guide.js?v=20261231.9","./entry-language.js?v=20261231.9","./finance-assistant.js?v=20261231.9","./flow.css?v=20261231.9","./foundation.css?v=20261231.9","./game-import.js?v=20261231.9","./game-model.js?v=20261231.9","./game-payment-view.js?v=20261231.9","./game-payments.js?v=20261231.9","./games.css?v=20261231.9","./games.js?v=20261231.9","./geo-cities.js?v=20261231.9","./geo-places.js?v=20261231.9","./glass.css?v=20261231.9","./hobbies.css?v=20261231.9","./hobby-card.js?v=20261231.9","./hobby-links.js?v=20261231.9","./hobby-pass.js?v=20261231.9","./hobby-profile.js?v=20261231.9","./i18n.js?v=20261231.9","./icons.js?v=20261231.9","./income-desk.css?v=20261231.9","./income-desk.js?v=20261231.9","./inventory-art.js?v=20261231.9","./inventory-icons.js?v=20261231.9","./inventory.css?v=20261231.9","./investment-view.js?v=20261231.9","./ledger-activity.js?v=20261231.9","./ledger-updates.js?v=20261231.9","./life-fields.js?v=20261231.9","./life-model.js?v=20261231.9","./life.css?v=20261231.9","./life.js?v=20261231.9","./loan-plan.js?v=20261231.9","./loan-view.js?v=20261231.9","./loans.css?v=20261231.9","./locale.js?v=20261231.9","./log-editor.js?v=20261231.9","./map-topology.css?v=20261231.9","./meal-cards.js?v=20261231.9","./medal-art.js?v=20261231.9","./member-terms.js?v=20261231.9","./message-editor.css?v=20261231.9","./message-editor.js?v=20261231.9","./message-templates.js?v=20261231.9","./model-history.js?v=20261231.9","./model.js?v=20261231.9","./money-view.js?v=20261231.9","./money.css?v=20261231.9","./month-picker.js?v=20261231.9","./monthly-review-ui.js?v=20261231.9","./monthly-review.css?v=20261231.9","./monthly-review.js?v=20261231.9","./motion.js?v=20261231.9","./movie-library.js?v=20261231.9","./navigation.css?v=20261231.9","./navigation.js?v=20261231.9","./network-ui.js?v=20261231.9","./network-view.js?v=20261231.9","./network.css?v=20261231.9","./objects.js?v=20261231.9","./payday.js?v=20261231.9","./payment-views.js?v=20261231.9","./payments.css?v=20261231.9","./phone-carrier.js?v=20261231.9","./phone-plans.js?v=20261231.9","./phones.css?v=20261231.9","./phones.js?v=20261231.9","./platform-info.js?v=20261231.9","./platform.js?v=20261231.9","./plugin-center.css?v=20261231.9","./plugin-center.js?v=20261231.9","./plugin-packages.js?v=20261231.9","./plugin-report.js?v=20261231.9","./preferences.css?v=20261231.9","./product-config.js?v=20261231.9","./progress.css?v=20261231.9","./progress.js?v=20261231.9","./purchase-automation.js?v=20261231.9","./purchase-links.js?v=20261231.9","./purchase-views.js?v=20261231.9","./qr-code.js?v=20261231.9","./quick-entry.css?v=20261231.9","./quick-entry.js?v=20261231.9","./quick-task.js?v=20261231.9","./record-art.js?v=20261231.9","./record-desk.css?v=20261231.9","./record-editor.js?v=20261231.9","./record-options.js?v=20261231.9","./record-orders.js?v=20261231.9","./record-scenes.js?v=20261231.9","./record-start.js?v=20261231.9","./record-tools.js?v=20261231.9","./records.css?v=20261231.9","./recurrence.js?v=20261231.9","./recurring-desk.css?v=20261231.9","./recurring-desk.js?v=20261231.9","./relief.js?v=20261231.9","./reminder-options.js?v=20261231.9","./reminder-settings.js?v=20261231.9","./review-art.js?v=20261231.9","./review-card.js?v=20261231.9","./review-data.js?v=20261231.9","./review-period.js?v=20261231.9","./review-security.css?v=20261231.9","./review.css?v=20261231.9","./review.js?v=20261231.9","./river.js?v=20261231.9","./rule-settings.css?v=20261231.9","./rule-settings.js?v=20261231.9","./scene-models.js?v=20261231.9","./scene-tones.js?v=20261231.9","./scenes.js?v=20261231.9","./screenshot-archive.js?v=20261231.9","./section-model.js?v=20261231.9","./security-plan.js?v=20261231.9","./security-settings.js?v=20261231.9","./security.js?v=20261231.9","./session.js?v=20261231.9","./sheet.css?v=20261231.9","./shortcuts.js?v=20261231.9","./showroom.js?v=20261231.9","./sidebar.css?v=20261231.9","./sidebar.js?v=20261231.9","./software-receipts.js?v=20261231.9","./startup.js?v=20261231.9","./statement-center.js?v=20261231.9","./statement-files.js?v=20261231.9","./statement-import.css?v=20261231.9","./statement-import.js?v=20261231.9","./statement-template.js?v=20261231.9","./status.css?v=20261231.9","./status.js?v=20261231.9","./steam-history.js?v=20261231.9","./steam-receipts.js?v=20261231.9","./storage-settings.css?v=20261231.9","./storage-settings.js?v=20261231.9","./styles.css?v=20261231.9","./tasks.js?v=20261231.9","./terrain-model.js?v=20261231.9","./terrain.js?v=20261231.9","./theme-start.js?v=20261231.9","./theme.css?v=20261231.9","./tickets.js?v=20261231.9","./todo-board.js?v=20261231.9","./tokens.css?v=20261231.9","./travel-actions.js?v=20261231.9","./travel-arrows.js?v=20261231.9","./travel-art.js?v=20261231.9","./travel-board.css?v=20261231.9","./travel-board.js?v=20261231.9","./travel-echarts.js?v=20261231.9","./travel-route-editor.js?v=20261231.9","./travel-route.js?v=20261231.9","./travel-streets.js?v=20261231.9","./travel.css?v=20261231.9","./ui-copy.js?v=20261231.9","./ui.css?v=20261231.9","./vehicle-plates.js?v=20261231.9","./vehicles.css?v=20261231.9","./vehicles.js?v=20261231.9","./view-settings.css?v=20261231.9","./view-settings.js?v=20261231.9","./water.js?v=20261231.9","./welcome-art.js?v=20261231.9","./welcome.css?v=20261231.9","./wiki-content.js?v=20261231.9","./workflow.css?v=20261231.9","./workspace-frame.css?v=20261231.9","./workspace-polish.css?v=20261231.9","./workspace-search.js?v=20261231.9","./workspace-tools.css?v=20261231.9","./workspace.js?v=20261231.9","./worth-rings.js?v=20261231.9","./character-portrait.webp?v=20261231.9","./character-equipment.webp?v=20261231.9","./","./index.html","./app-icon.svg","./icon-192.png","./icon-512.png","./manifest.webmanifest"];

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

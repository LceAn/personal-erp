const APP_VERSION = "20261231.8";
const CACHE_NAME = "personal-erp-shell-" + APP_VERSION;
const APP_SHELL = ["./about.css?v=20261231.8","./about.js?v=20261231.8","./account-activity.css?v=20261231.8","./account-activity.js?v=20261231.8","./account-avatar.js?v=20261231.8","./account-center.css?v=20261231.8","./account-center.js?v=20261231.8","./account-shell.css?v=20261231.8","./achievement-ui.js?v=20261231.8","./achievement-view.js?v=20261231.8","./achievements.css?v=20261231.8","./achievements.js?v=20261231.8","./activity-log.js?v=20261231.8","./activity-tools.js?v=20261231.8","./activity.css?v=20261231.8","./admin.css?v=20261231.8","./admin.js?v=20261231.8","./ai-model-settings.js?v=20261231.8","./ai-spending.js?v=20261231.8","./alerts.js?v=20261231.8","./annual-plan.css?v=20261231.8","./annual-plan.js?v=20261231.8","./api-catalog.js?v=20261231.8","./api-settings.js?v=20261231.8","./app-shell.js?v=20261231.8","./app.js?v=20261231.8","./appearance.css?v=20261231.8","./apple-inbox.js?v=20261231.8","./assets.js?v=20261231.8","./assistant-cube.js?v=20261231.8","./assistant-rules.js?v=20261231.8","./assistant.css?v=20261231.8","./atlas-geo.js?v=20261231.8","./atlas-gl.js?v=20261231.8","./atlas-model.js?v=20261231.8","./atlas.css?v=20261231.8","./atlas.js?v=20261231.8","./attention-model.js?v=20261231.8","./attention-rules.js?v=20261231.8","./attention-view.js?v=20261231.8","./attention.css?v=20261231.8","./attention.js?v=20261231.8","./avatar-presets.js?v=20261231.8","./backup.css?v=20261231.8","./backup.js?v=20261231.8","./benefit-desk.js?v=20261231.8","./bookshelf.js?v=20261231.8","./bot-console.js?v=20261231.8","./bot-list-model.js?v=20261231.8","./bot-list-plugin.js?v=20261231.8","./bot-list.css?v=20261231.8","./bot-list.js?v=20261231.8","./calendar-labels.js?v=20261231.8","./calendar-scene.js?v=20261231.8","./calendar.css?v=20261231.8","./calendar.js?v=20261231.8","./card-art.js?v=20261231.8","./card-faces.js?v=20261231.8","./card-number.js?v=20261231.8","./card-stack.js?v=20261231.8","./changelog.js?v=20261231.8","./character-art.js?v=20261231.8","./character.css?v=20261231.8","./character.js?v=20261231.8","./chat-activity.js?v=20261231.8","./china-holidays.js?v=20261231.8","./cloud.css?v=20261231.8","./cloud.js?v=20261231.8","./collection-art.js?v=20261231.8","./collections.css?v=20261231.8","./companion-model.js?v=20261231.8","./companion.js?v=20261231.8","./connections.css?v=20261231.8","./connections.js?v=20261231.8","./connectivity.js?v=20261231.8","./control-center.css?v=20261231.8","./controls.css?v=20261231.8","./credit-entry.js?v=20261231.8","./credit-limit.js?v=20261231.8","./daily-metrics.js?v=20261231.8","./dashboard.css?v=20261231.8","./dashboard.js?v=20261231.8","./day-ruler.js?v=20261231.8","./digital-center.css?v=20261231.8","./digital-center.js?v=20261231.8","./digital-model.js?v=20261231.8","./digital-receipts.js?v=20261231.8","./document-archive.js?v=20261231.8","./document-art.js?v=20261231.8","./document-catalog.js?v=20261231.8","./document-editor.js?v=20261231.8","./document-files.css?v=20261231.8","./document-files.js?v=20261231.8","./english-patterns.js?v=20261231.8","./english.css?v=20261231.8","./english.js?v=20261231.8","./entry-guide.js?v=20261231.8","./entry-language.js?v=20261231.8","./finance-assistant.js?v=20261231.8","./flow.css?v=20261231.8","./foundation.css?v=20261231.8","./game-import.js?v=20261231.8","./game-model.js?v=20261231.8","./game-payment-view.js?v=20261231.8","./game-payments.js?v=20261231.8","./games.css?v=20261231.8","./games.js?v=20261231.8","./geo-cities.js?v=20261231.8","./geo-places.js?v=20261231.8","./glass.css?v=20261231.8","./hobbies.css?v=20261231.8","./hobby-card.js?v=20261231.8","./hobby-links.js?v=20261231.8","./hobby-pass.js?v=20261231.8","./hobby-profile.js?v=20261231.8","./i18n.js?v=20261231.8","./icons.js?v=20261231.8","./income-desk.css?v=20261231.8","./income-desk.js?v=20261231.8","./inventory-art.js?v=20261231.8","./inventory-icons.js?v=20261231.8","./inventory.css?v=20261231.8","./investment-view.js?v=20261231.8","./ledger-activity.js?v=20261231.8","./ledger-updates.js?v=20261231.8","./life-fields.js?v=20261231.8","./life-model.js?v=20261231.8","./life.css?v=20261231.8","./life.js?v=20261231.8","./loan-plan.js?v=20261231.8","./loan-view.js?v=20261231.8","./loans.css?v=20261231.8","./locale.js?v=20261231.8","./log-editor.js?v=20261231.8","./map-topology.css?v=20261231.8","./meal-cards.js?v=20261231.8","./medal-art.js?v=20261231.8","./member-terms.js?v=20261231.8","./message-editor.css?v=20261231.8","./message-editor.js?v=20261231.8","./message-templates.js?v=20261231.8","./model-history.js?v=20261231.8","./model.js?v=20261231.8","./money-view.js?v=20261231.8","./money.css?v=20261231.8","./month-picker.js?v=20261231.8","./monthly-review-ui.js?v=20261231.8","./monthly-review.css?v=20261231.8","./monthly-review.js?v=20261231.8","./motion.js?v=20261231.8","./movie-library.js?v=20261231.8","./navigation.css?v=20261231.8","./navigation.js?v=20261231.8","./network-ui.js?v=20261231.8","./network-view.js?v=20261231.8","./network.css?v=20261231.8","./objects.js?v=20261231.8","./payday.js?v=20261231.8","./payment-views.js?v=20261231.8","./payments.css?v=20261231.8","./phone-carrier.js?v=20261231.8","./phone-plans.js?v=20261231.8","./phones.css?v=20261231.8","./phones.js?v=20261231.8","./platform-info.js?v=20261231.8","./platform.js?v=20261231.8","./plugin-center.css?v=20261231.8","./plugin-center.js?v=20261231.8","./plugin-packages.js?v=20261231.8","./plugin-report.js?v=20261231.8","./preferences.css?v=20261231.8","./product-config.js?v=20261231.8","./progress.css?v=20261231.8","./progress.js?v=20261231.8","./purchase-automation.js?v=20261231.8","./purchase-links.js?v=20261231.8","./purchase-views.js?v=20261231.8","./qr-code.js?v=20261231.8","./quick-entry.css?v=20261231.8","./quick-entry.js?v=20261231.8","./quick-task.js?v=20261231.8","./record-art.js?v=20261231.8","./record-desk.css?v=20261231.8","./record-editor.js?v=20261231.8","./record-options.js?v=20261231.8","./record-orders.js?v=20261231.8","./record-scenes.js?v=20261231.8","./record-start.js?v=20261231.8","./record-tools.js?v=20261231.8","./records.css?v=20261231.8","./recurrence.js?v=20261231.8","./recurring-desk.css?v=20261231.8","./recurring-desk.js?v=20261231.8","./relief.js?v=20261231.8","./reminder-options.js?v=20261231.8","./reminder-settings.js?v=20261231.8","./review-art.js?v=20261231.8","./review-card.js?v=20261231.8","./review-data.js?v=20261231.8","./review-period.js?v=20261231.8","./review-security.css?v=20261231.8","./review.css?v=20261231.8","./review.js?v=20261231.8","./river.js?v=20261231.8","./rule-settings.css?v=20261231.8","./rule-settings.js?v=20261231.8","./scene-models.js?v=20261231.8","./scene-tones.js?v=20261231.8","./scenes.js?v=20261231.8","./screenshot-archive.js?v=20261231.8","./section-model.js?v=20261231.8","./security-plan.js?v=20261231.8","./security-settings.js?v=20261231.8","./security.js?v=20261231.8","./session.js?v=20261231.8","./sheet.css?v=20261231.8","./shortcuts.js?v=20261231.8","./showroom.js?v=20261231.8","./sidebar.css?v=20261231.8","./sidebar.js?v=20261231.8","./software-receipts.js?v=20261231.8","./startup.js?v=20261231.8","./statement-center.js?v=20261231.8","./statement-files.js?v=20261231.8","./statement-import.css?v=20261231.8","./statement-import.js?v=20261231.8","./statement-template.js?v=20261231.8","./status.css?v=20261231.8","./status.js?v=20261231.8","./steam-history.js?v=20261231.8","./steam-receipts.js?v=20261231.8","./storage-settings.css?v=20261231.8","./storage-settings.js?v=20261231.8","./styles.css?v=20261231.8","./tasks.js?v=20261231.8","./terrain-model.js?v=20261231.8","./terrain.js?v=20261231.8","./theme-start.js?v=20261231.8","./theme.css?v=20261231.8","./tickets.js?v=20261231.8","./todo-board.js?v=20261231.8","./tokens.css?v=20261231.8","./travel-actions.js?v=20261231.8","./travel-arrows.js?v=20261231.8","./travel-art.js?v=20261231.8","./travel-board.css?v=20261231.8","./travel-board.js?v=20261231.8","./travel-echarts.js?v=20261231.8","./travel-route-editor.js?v=20261231.8","./travel-route.js?v=20261231.8","./travel-streets.js?v=20261231.8","./travel.css?v=20261231.8","./ui-copy.js?v=20261231.8","./ui.css?v=20261231.8","./vehicle-plates.js?v=20261231.8","./vehicles.css?v=20261231.8","./vehicles.js?v=20261231.8","./view-settings.css?v=20261231.8","./view-settings.js?v=20261231.8","./water.js?v=20261231.8","./welcome-art.js?v=20261231.8","./welcome.css?v=20261231.8","./wiki-content.js?v=20261231.8","./workflow.css?v=20261231.8","./workspace-frame.css?v=20261231.8","./workspace-polish.css?v=20261231.8","./workspace-search.js?v=20261231.8","./workspace-tools.css?v=20261231.8","./workspace.js?v=20261231.8","./worth-rings.js?v=20261231.8","./character-portrait.webp?v=20261231.8","./character-equipment.webp?v=20261231.8","./","./index.html","./app-icon.svg","./icon-192.png","./icon-512.png","./manifest.webmanifest"];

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

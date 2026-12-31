const APP_VERSION = "20261231.6";
const CACHE_NAME = "personal-erp-shell-" + APP_VERSION;
const APP_SHELL = ["./about.css?v=20261231.6","./about.js?v=20261231.6","./account-activity.css?v=20261231.6","./account-activity.js?v=20261231.6","./account-avatar.js?v=20261231.6","./account-center.css?v=20261231.6","./account-center.js?v=20261231.6","./account-shell.css?v=20261231.6","./achievement-ui.js?v=20261231.6","./achievement-view.js?v=20261231.6","./achievements.css?v=20261231.6","./achievements.js?v=20261231.6","./activity-log.js?v=20261231.6","./activity-tools.js?v=20261231.6","./activity.css?v=20261231.6","./admin.css?v=20261231.6","./admin.js?v=20261231.6","./ai-model-settings.js?v=20261231.6","./ai-spending.js?v=20261231.6","./alerts.js?v=20261231.6","./annual-plan.css?v=20261231.6","./annual-plan.js?v=20261231.6","./api-catalog.js?v=20261231.6","./api-settings.js?v=20261231.6","./app-shell.js?v=20261231.6","./app.js?v=20261231.6","./appearance.css?v=20261231.6","./apple-inbox.js?v=20261231.6","./assets.js?v=20261231.6","./assistant-cube.js?v=20261231.6","./assistant-rules.js?v=20261231.6","./assistant.css?v=20261231.6","./atlas-geo.js?v=20261231.6","./atlas-gl.js?v=20261231.6","./atlas-model.js?v=20261231.6","./atlas.css?v=20261231.6","./atlas.js?v=20261231.6","./attention-model.js?v=20261231.6","./attention-rules.js?v=20261231.6","./attention-view.js?v=20261231.6","./attention.css?v=20261231.6","./attention.js?v=20261231.6","./avatar-presets.js?v=20261231.6","./backup.css?v=20261231.6","./backup.js?v=20261231.6","./benefit-desk.js?v=20261231.6","./bookshelf.js?v=20261231.6","./bot-console.js?v=20261231.6","./bot-list-model.js?v=20261231.6","./bot-list-plugin.js?v=20261231.6","./bot-list.css?v=20261231.6","./bot-list.js?v=20261231.6","./calendar-labels.js?v=20261231.6","./calendar-scene.js?v=20261231.6","./calendar.css?v=20261231.6","./calendar.js?v=20261231.6","./card-art.js?v=20261231.6","./card-faces.js?v=20261231.6","./card-number.js?v=20261231.6","./card-stack.js?v=20261231.6","./changelog.js?v=20261231.6","./character-art.js?v=20261231.6","./character.css?v=20261231.6","./character.js?v=20261231.6","./chat-activity.js?v=20261231.6","./china-holidays.js?v=20261231.6","./cloud.css?v=20261231.6","./cloud.js?v=20261231.6","./collection-art.js?v=20261231.6","./collections.css?v=20261231.6","./companion-model.js?v=20261231.6","./companion.js?v=20261231.6","./connections.css?v=20261231.6","./connections.js?v=20261231.6","./connectivity.js?v=20261231.6","./control-center.css?v=20261231.6","./controls.css?v=20261231.6","./credit-entry.js?v=20261231.6","./credit-limit.js?v=20261231.6","./daily-metrics.js?v=20261231.6","./dashboard.css?v=20261231.6","./dashboard.js?v=20261231.6","./day-ruler.js?v=20261231.6","./digital-center.css?v=20261231.6","./digital-center.js?v=20261231.6","./digital-model.js?v=20261231.6","./digital-receipts.js?v=20261231.6","./document-files.css?v=20261231.6","./document-files.js?v=20261231.6","./finance-assistant.js?v=20261231.6","./flow.css?v=20261231.6","./foundation.css?v=20261231.6","./game-import.js?v=20261231.6","./game-model.js?v=20261231.6","./game-payment-view.js?v=20261231.6","./game-payments.js?v=20261231.6","./games.css?v=20261231.6","./games.js?v=20261231.6","./geo-cities.js?v=20261231.6","./geo-places.js?v=20261231.6","./glass.css?v=20261231.6","./hobbies.css?v=20261231.6","./hobby-card.js?v=20261231.6","./hobby-links.js?v=20261231.6","./hobby-pass.js?v=20261231.6","./hobby-profile.js?v=20261231.6","./icons.js?v=20261231.6","./income-desk.css?v=20261231.6","./income-desk.js?v=20261231.6","./inventory-art.js?v=20261231.6","./inventory-icons.js?v=20261231.6","./inventory.css?v=20261231.6","./investment-view.js?v=20261231.6","./ledger-activity.js?v=20261231.6","./ledger-updates.js?v=20261231.6","./life-fields.js?v=20261231.6","./life-model.js?v=20261231.6","./life.css?v=20261231.6","./life.js?v=20261231.6","./loan-plan.js?v=20261231.6","./loan-view.js?v=20261231.6","./loans.css?v=20261231.6","./log-editor.js?v=20261231.6","./map-topology.css?v=20261231.6","./meal-cards.js?v=20261231.6","./medal-art.js?v=20261231.6","./member-terms.js?v=20261231.6","./message-editor.css?v=20261231.6","./message-editor.js?v=20261231.6","./message-templates.js?v=20261231.6","./model-history.js?v=20261231.6","./model.js?v=20261231.6","./money-view.js?v=20261231.6","./money.css?v=20261231.6","./month-picker.js?v=20261231.6","./monthly-review-ui.js?v=20261231.6","./monthly-review.css?v=20261231.6","./monthly-review.js?v=20261231.6","./motion.js?v=20261231.6","./movie-library.js?v=20261231.6","./navigation.css?v=20261231.6","./navigation.js?v=20261231.6","./network-ui.js?v=20261231.6","./network-view.js?v=20261231.6","./network.css?v=20261231.6","./objects.js?v=20261231.6","./payday.js?v=20261231.6","./payment-views.js?v=20261231.6","./payments.css?v=20261231.6","./phone-carrier.js?v=20261231.6","./phone-plans.js?v=20261231.6","./phones.css?v=20261231.6","./phones.js?v=20261231.6","./platform-info.js?v=20261231.6","./platform.js?v=20261231.6","./plugin-center.css?v=20261231.6","./plugin-center.js?v=20261231.6","./plugin-packages.js?v=20261231.6","./plugin-report.js?v=20261231.6","./preferences.css?v=20261231.6","./product-config.js?v=20261231.6","./progress.css?v=20261231.6","./progress.js?v=20261231.6","./purchase-automation.js?v=20261231.6","./purchase-links.js?v=20261231.6","./purchase-views.js?v=20261231.6","./qr-code.js?v=20261231.6","./quick-entry.css?v=20261231.6","./quick-entry.js?v=20261231.6","./quick-task.js?v=20261231.6","./record-desk.css?v=20261231.6","./record-editor.js?v=20261231.6","./record-options.js?v=20261231.6","./record-orders.js?v=20261231.6","./record-scenes.js?v=20261231.6","./record-start.js?v=20261231.6","./record-tools.js?v=20261231.6","./records.css?v=20261231.6","./recurrence.js?v=20261231.6","./recurring-desk.css?v=20261231.6","./recurring-desk.js?v=20261231.6","./relief.js?v=20261231.6","./reminder-options.js?v=20261231.6","./reminder-settings.js?v=20261231.6","./review-art.js?v=20261231.6","./review-card.js?v=20261231.6","./review-data.js?v=20261231.6","./review-period.js?v=20261231.6","./review-security.css?v=20261231.6","./review.css?v=20261231.6","./review.js?v=20261231.6","./river.js?v=20261231.6","./rule-settings.css?v=20261231.6","./rule-settings.js?v=20261231.6","./scene-models.js?v=20261231.6","./scene-tones.js?v=20261231.6","./scenes.js?v=20261231.6","./screenshot-archive.js?v=20261231.6","./section-model.js?v=20261231.6","./security-plan.js?v=20261231.6","./security-settings.js?v=20261231.6","./security.js?v=20261231.6","./session.js?v=20261231.6","./sheet.css?v=20261231.6","./shortcuts.js?v=20261231.6","./showroom.js?v=20261231.6","./sidebar.css?v=20261231.6","./sidebar.js?v=20261231.6","./software-receipts.js?v=20261231.6","./startup.js?v=20261231.6","./statement-center.js?v=20261231.6","./statement-files.js?v=20261231.6","./statement-import.css?v=20261231.6","./statement-import.js?v=20261231.6","./status.css?v=20261231.6","./status.js?v=20261231.6","./steam-history.js?v=20261231.6","./steam-receipts.js?v=20261231.6","./storage-settings.css?v=20261231.6","./storage-settings.js?v=20261231.6","./styles.css?v=20261231.6","./tasks.js?v=20261231.6","./terrain-model.js?v=20261231.6","./terrain.js?v=20261231.6","./theme-start.js?v=20261231.6","./theme.css?v=20261231.6","./tickets.js?v=20261231.6","./todo-board.js?v=20261231.6","./tokens.css?v=20261231.6","./travel-actions.js?v=20261231.6","./travel-arrows.js?v=20261231.6","./travel-art.js?v=20261231.6","./travel-board.css?v=20261231.6","./travel-board.js?v=20261231.6","./travel-echarts.js?v=20261231.6","./travel-route-editor.js?v=20261231.6","./travel-route.js?v=20261231.6","./travel-streets.js?v=20261231.6","./travel.css?v=20261231.6","./ui.css?v=20261231.6","./vehicle-plates.js?v=20261231.6","./vehicles.css?v=20261231.6","./vehicles.js?v=20261231.6","./view-settings.css?v=20261231.6","./view-settings.js?v=20261231.6","./water.js?v=20261231.6","./welcome.css?v=20261231.6","./wiki-content.js?v=20261231.6","./workflow.css?v=20261231.6","./workspace-frame.css?v=20261231.6","./workspace-polish.css?v=20261231.6","./workspace-search.js?v=20261231.6","./workspace-tools.css?v=20261231.6","./workspace.js?v=20261231.6","./worth-rings.js?v=20261231.6","./character-portrait.webp?v=20261231.6","./character-equipment.webp?v=20261231.6","./","./index.html","./app-icon.svg","./icon-192.png","./icon-512.png","./manifest.webmanifest"];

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

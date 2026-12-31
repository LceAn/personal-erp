const APP_VERSION = "20261231.7";
const CACHE_NAME = "personal-erp-shell-" + APP_VERSION;
const APP_SHELL = ["./about.css?v=20261231.7","./about.js?v=20261231.7","./account-activity.css?v=20261231.7","./account-activity.js?v=20261231.7","./account-avatar.js?v=20261231.7","./account-center.css?v=20261231.7","./account-center.js?v=20261231.7","./account-shell.css?v=20261231.7","./achievement-ui.js?v=20261231.7","./achievement-view.js?v=20261231.7","./achievements.css?v=20261231.7","./achievements.js?v=20261231.7","./activity-log.js?v=20261231.7","./activity-tools.js?v=20261231.7","./activity.css?v=20261231.7","./admin.css?v=20261231.7","./admin.js?v=20261231.7","./ai-model-settings.js?v=20261231.7","./ai-spending.js?v=20261231.7","./alerts.js?v=20261231.7","./annual-plan.css?v=20261231.7","./annual-plan.js?v=20261231.7","./api-catalog.js?v=20261231.7","./api-settings.js?v=20261231.7","./app-shell.js?v=20261231.7","./app.js?v=20261231.7","./appearance.css?v=20261231.7","./apple-inbox.js?v=20261231.7","./assets.js?v=20261231.7","./assistant-cube.js?v=20261231.7","./assistant-rules.js?v=20261231.7","./assistant.css?v=20261231.7","./atlas-geo.js?v=20261231.7","./atlas-gl.js?v=20261231.7","./atlas-model.js?v=20261231.7","./atlas.css?v=20261231.7","./atlas.js?v=20261231.7","./attention-model.js?v=20261231.7","./attention-rules.js?v=20261231.7","./attention-view.js?v=20261231.7","./attention.css?v=20261231.7","./attention.js?v=20261231.7","./avatar-presets.js?v=20261231.7","./backup.css?v=20261231.7","./backup.js?v=20261231.7","./benefit-desk.js?v=20261231.7","./bookshelf.js?v=20261231.7","./bot-console.js?v=20261231.7","./bot-list-model.js?v=20261231.7","./bot-list-plugin.js?v=20261231.7","./bot-list.css?v=20261231.7","./bot-list.js?v=20261231.7","./calendar-labels.js?v=20261231.7","./calendar-scene.js?v=20261231.7","./calendar.css?v=20261231.7","./calendar.js?v=20261231.7","./card-art.js?v=20261231.7","./card-faces.js?v=20261231.7","./card-number.js?v=20261231.7","./card-stack.js?v=20261231.7","./changelog.js?v=20261231.7","./character-art.js?v=20261231.7","./character.css?v=20261231.7","./character.js?v=20261231.7","./chat-activity.js?v=20261231.7","./china-holidays.js?v=20261231.7","./cloud.css?v=20261231.7","./cloud.js?v=20261231.7","./collection-art.js?v=20261231.7","./collections.css?v=20261231.7","./companion-model.js?v=20261231.7","./companion.js?v=20261231.7","./connections.css?v=20261231.7","./connections.js?v=20261231.7","./connectivity.js?v=20261231.7","./control-center.css?v=20261231.7","./controls.css?v=20261231.7","./credit-entry.js?v=20261231.7","./credit-limit.js?v=20261231.7","./daily-metrics.js?v=20261231.7","./dashboard.css?v=20261231.7","./dashboard.js?v=20261231.7","./day-ruler.js?v=20261231.7","./digital-center.css?v=20261231.7","./digital-center.js?v=20261231.7","./digital-model.js?v=20261231.7","./digital-receipts.js?v=20261231.7","./document-files.css?v=20261231.7","./document-files.js?v=20261231.7","./finance-assistant.js?v=20261231.7","./flow.css?v=20261231.7","./foundation.css?v=20261231.7","./game-import.js?v=20261231.7","./game-model.js?v=20261231.7","./game-payment-view.js?v=20261231.7","./game-payments.js?v=20261231.7","./games.css?v=20261231.7","./games.js?v=20261231.7","./geo-cities.js?v=20261231.7","./geo-places.js?v=20261231.7","./glass.css?v=20261231.7","./hobbies.css?v=20261231.7","./hobby-card.js?v=20261231.7","./hobby-links.js?v=20261231.7","./hobby-pass.js?v=20261231.7","./hobby-profile.js?v=20261231.7","./icons.js?v=20261231.7","./income-desk.css?v=20261231.7","./income-desk.js?v=20261231.7","./inventory-art.js?v=20261231.7","./inventory-icons.js?v=20261231.7","./inventory.css?v=20261231.7","./investment-view.js?v=20261231.7","./ledger-activity.js?v=20261231.7","./ledger-updates.js?v=20261231.7","./life-fields.js?v=20261231.7","./life-model.js?v=20261231.7","./life.css?v=20261231.7","./life.js?v=20261231.7","./loan-plan.js?v=20261231.7","./loan-view.js?v=20261231.7","./loans.css?v=20261231.7","./log-editor.js?v=20261231.7","./map-topology.css?v=20261231.7","./meal-cards.js?v=20261231.7","./medal-art.js?v=20261231.7","./member-terms.js?v=20261231.7","./message-editor.css?v=20261231.7","./message-editor.js?v=20261231.7","./message-templates.js?v=20261231.7","./model-history.js?v=20261231.7","./model.js?v=20261231.7","./money-view.js?v=20261231.7","./money.css?v=20261231.7","./month-picker.js?v=20261231.7","./monthly-review-ui.js?v=20261231.7","./monthly-review.css?v=20261231.7","./monthly-review.js?v=20261231.7","./motion.js?v=20261231.7","./movie-library.js?v=20261231.7","./navigation.css?v=20261231.7","./navigation.js?v=20261231.7","./network-ui.js?v=20261231.7","./network-view.js?v=20261231.7","./network.css?v=20261231.7","./objects.js?v=20261231.7","./payday.js?v=20261231.7","./payment-views.js?v=20261231.7","./payments.css?v=20261231.7","./phone-carrier.js?v=20261231.7","./phone-plans.js?v=20261231.7","./phones.css?v=20261231.7","./phones.js?v=20261231.7","./platform-info.js?v=20261231.7","./platform.js?v=20261231.7","./plugin-center.css?v=20261231.7","./plugin-center.js?v=20261231.7","./plugin-packages.js?v=20261231.7","./plugin-report.js?v=20261231.7","./preferences.css?v=20261231.7","./product-config.js?v=20261231.7","./progress.css?v=20261231.7","./progress.js?v=20261231.7","./purchase-automation.js?v=20261231.7","./purchase-links.js?v=20261231.7","./purchase-views.js?v=20261231.7","./qr-code.js?v=20261231.7","./quick-entry.css?v=20261231.7","./quick-entry.js?v=20261231.7","./quick-task.js?v=20261231.7","./record-desk.css?v=20261231.7","./record-editor.js?v=20261231.7","./record-options.js?v=20261231.7","./record-orders.js?v=20261231.7","./record-scenes.js?v=20261231.7","./record-start.js?v=20261231.7","./record-tools.js?v=20261231.7","./records.css?v=20261231.7","./recurrence.js?v=20261231.7","./recurring-desk.css?v=20261231.7","./recurring-desk.js?v=20261231.7","./relief.js?v=20261231.7","./reminder-options.js?v=20261231.7","./reminder-settings.js?v=20261231.7","./review-art.js?v=20261231.7","./review-card.js?v=20261231.7","./review-data.js?v=20261231.7","./review-period.js?v=20261231.7","./review-security.css?v=20261231.7","./review.css?v=20261231.7","./review.js?v=20261231.7","./river.js?v=20261231.7","./rule-settings.css?v=20261231.7","./rule-settings.js?v=20261231.7","./scene-models.js?v=20261231.7","./scene-tones.js?v=20261231.7","./scenes.js?v=20261231.7","./screenshot-archive.js?v=20261231.7","./section-model.js?v=20261231.7","./security-plan.js?v=20261231.7","./security-settings.js?v=20261231.7","./security.js?v=20261231.7","./session.js?v=20261231.7","./sheet.css?v=20261231.7","./shortcuts.js?v=20261231.7","./showroom.js?v=20261231.7","./sidebar.css?v=20261231.7","./sidebar.js?v=20261231.7","./software-receipts.js?v=20261231.7","./startup.js?v=20261231.7","./statement-center.js?v=20261231.7","./statement-files.js?v=20261231.7","./statement-import.css?v=20261231.7","./statement-import.js?v=20261231.7","./status.css?v=20261231.7","./status.js?v=20261231.7","./steam-history.js?v=20261231.7","./steam-receipts.js?v=20261231.7","./storage-settings.css?v=20261231.7","./storage-settings.js?v=20261231.7","./styles.css?v=20261231.7","./tasks.js?v=20261231.7","./terrain-model.js?v=20261231.7","./terrain.js?v=20261231.7","./theme-start.js?v=20261231.7","./theme.css?v=20261231.7","./tickets.js?v=20261231.7","./todo-board.js?v=20261231.7","./tokens.css?v=20261231.7","./travel-actions.js?v=20261231.7","./travel-arrows.js?v=20261231.7","./travel-art.js?v=20261231.7","./travel-board.css?v=20261231.7","./travel-board.js?v=20261231.7","./travel-echarts.js?v=20261231.7","./travel-route-editor.js?v=20261231.7","./travel-route.js?v=20261231.7","./travel-streets.js?v=20261231.7","./travel.css?v=20261231.7","./ui.css?v=20261231.7","./vehicle-plates.js?v=20261231.7","./vehicles.css?v=20261231.7","./vehicles.js?v=20261231.7","./view-settings.css?v=20261231.7","./view-settings.js?v=20261231.7","./water.js?v=20261231.7","./welcome.css?v=20261231.7","./wiki-content.js?v=20261231.7","./workflow.css?v=20261231.7","./workspace-frame.css?v=20261231.7","./workspace-polish.css?v=20261231.7","./workspace-search.js?v=20261231.7","./workspace-tools.css?v=20261231.7","./workspace.js?v=20261231.7","./worth-rings.js?v=20261231.7","./character-portrait.webp?v=20261231.7","./character-equipment.webp?v=20261231.7","./","./index.html","./app-icon.svg","./icon-192.png","./icon-512.png","./manifest.webmanifest"];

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

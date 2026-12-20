const APP_VERSION = "20261220.6";
const CACHE_NAME = "personal-erp-shell-" + APP_VERSION;
const APP_SHELL = ["./about.css?v=20261220.6","./about.js?v=20261220.6","./account-avatar.js?v=20261220.6","./account-center.css?v=20261220.6","./account-center.js?v=20261220.6","./account-shell.css?v=20261220.6","./achievement-view.js?v=20261220.6","./achievements.css?v=20261220.6","./achievements.js?v=20261220.6","./activity-log.js?v=20261220.6","./ai-model-settings.js?v=20261220.6","./alerts.js?v=20261220.6","./api-catalog.js?v=20261220.6","./api-settings.js?v=20261220.6","./app-shell.js?v=20261220.6","./app.js?v=20261220.6","./apple-inbox.js?v=20261220.6","./assets.js?v=20261220.6","./assistant-rules.js?v=20261220.6","./assistant.css?v=20261220.6","./attention-model.js?v=20261220.6","./attention-rules.js?v=20261220.6","./attention-view.js?v=20261220.6","./attention.css?v=20261220.6","./attention.js?v=20261220.6","./avatar-presets.js?v=20261220.6","./backup.css?v=20261220.6","./backup.js?v=20261220.6","./bot-console.js?v=20261220.6","./calendar-labels.js?v=20261220.6","./calendar-scene.js?v=20261220.6","./calendar.css?v=20261220.6","./calendar.js?v=20261220.6","./card-art.js?v=20261220.6","./card-faces.js?v=20261220.6","./card-number.js?v=20261220.6","./changelog.js?v=20261220.6","./character-art.js?v=20261220.6","./character-model.js?v=20261220.6","./character.css?v=20261220.6","./character.js?v=20261220.6","./chat-activity.js?v=20261220.6","./china-holidays.js?v=20261220.6","./cloud.css?v=20261220.6","./cloud.js?v=20261220.6","./connections.css?v=20261220.6","./connections.js?v=20261220.6","./connectivity.js?v=20261220.6","./control-center.css?v=20261220.6","./credit-limit.js?v=20261220.6","./daily-metrics.js?v=20261220.6","./digital-center.css?v=20261220.6","./digital-center.js?v=20261220.6","./digital-model.js?v=20261220.6","./finance-assistant.js?v=20261220.6","./foundation.css?v=20261220.6","./game-import.js?v=20261220.6","./game-model.js?v=20261220.6","./game-payment-view.js?v=20261220.6","./game-payments.js?v=20261220.6","./games.css?v=20261220.6","./games.js?v=20261220.6","./geo-places.js?v=20261220.6","./glass.css?v=20261220.6","./hobbies.css?v=20261220.6","./hobby-card.js?v=20261220.6","./hobby-links.js?v=20261220.6","./hobby-pass.js?v=20261220.6","./hobby-profile.js?v=20261220.6","./icons.js?v=20261220.6","./inventory-art.js?v=20261220.6","./inventory-icons.js?v=20261220.6","./inventory.css?v=20261220.6","./investment-view.js?v=20261220.6","./ledger-activity.js?v=20261220.6","./ledger-updates.js?v=20261220.6","./life-fields.js?v=20261220.6","./life-model.js?v=20261220.6","./life.css?v=20261220.6","./life.js?v=20261220.6","./loan-plan.js?v=20261220.6","./loan-view.js?v=20261220.6","./loans.css?v=20261220.6","./log-editor.js?v=20261220.6","./map-topology.css?v=20261220.6","./meal-cards.js?v=20261220.6","./member-terms.js?v=20261220.6","./message-editor.css?v=20261220.6","./message-editor.js?v=20261220.6","./message-templates.js?v=20261220.6","./model-history.js?v=20261220.6","./model.js?v=20261220.6","./money-view.js?v=20261220.6","./money.css?v=20261220.6","./monthly-review-ui.js?v=20261220.6","./monthly-review.css?v=20261220.6","./monthly-review.js?v=20261220.6","./navigation.css?v=20261220.6","./navigation.js?v=20261220.6","./network-ui.js?v=20261220.6","./network-view.js?v=20261220.6","./network.css?v=20261220.6","./payday.js?v=20261220.6","./payment-views.js?v=20261220.6","./payments.css?v=20261220.6","./phone-carrier.js?v=20261220.6","./phone-plans.js?v=20261220.6","./phones.css?v=20261220.6","./phones.js?v=20261220.6","./platform-info.js?v=20261220.6","./platform.js?v=20261220.6","./preferences.css?v=20261220.6","./product-config.js?v=20261220.6","./progress.css?v=20261220.6","./progress.js?v=20261220.6","./purchase-automation.js?v=20261220.6","./purchase-links.js?v=20261220.6","./purchase-views.js?v=20261220.6","./qr-code.js?v=20261220.6","./quick-entry.css?v=20261220.6","./quick-entry.js?v=20261220.6","./record-options.js?v=20261220.6","./recurrence.js?v=20261220.6","./reminder-options.js?v=20261220.6","./reminder-settings.js?v=20261220.6","./review-period.js?v=20261220.6","./review-security.css?v=20261220.6","./review.js?v=20261220.6","./rule-settings.css?v=20261220.6","./rule-settings.js?v=20261220.6","./screenshot-archive.js?v=20261220.6","./security-plan.js?v=20261220.6","./security-settings.js?v=20261220.6","./security.js?v=20261220.6","./session.js?v=20261220.6","./shortcuts.js?v=20261220.6","./sidebar.css?v=20261220.6","./sidebar.js?v=20261220.6","./software-receipts.js?v=20261220.6","./statement-center.js?v=20261220.6","./statement-files.js?v=20261220.6","./statement-import.css?v=20261220.6","./statement-import.js?v=20261220.6","./status.css?v=20261220.6","./status.js?v=20261220.6","./steam-history.js?v=20261220.6","./steam-receipts.js?v=20261220.6","./storage-settings.css?v=20261220.6","./storage-settings.js?v=20261220.6","./styles.css?v=20261220.6","./theme.css?v=20261220.6","./tokens.css?v=20261220.6","./travel-arrows.js?v=20261220.6","./travel-art.js?v=20261220.6","./travel-echarts.js?v=20261220.6","./travel-route-editor.js?v=20261220.6","./travel-route.js?v=20261220.6","./travel-streets.js?v=20261220.6","./travel.css?v=20261220.6","./ui.css?v=20261220.6","./vehicle-plates.js?v=20261220.6","./vehicles.css?v=20261220.6","./vehicles.js?v=20261220.6","./view-settings.css?v=20261220.6","./view-settings.js?v=20261220.6","./welcome.css?v=20261220.6","./wiki-content.js?v=20261220.6","./workflow.css?v=20261220.6","./workspace-frame.css?v=20261220.6","./workspace-search.js?v=20261220.6","./workspace-tools.css?v=20261220.6","./workspace.js?v=20261220.6","./character-portrait.webp?v=20261220.6","./character-equipment.webp?v=20261220.6","./achievement-medals.webp?v=20261220.6","./","./index.html","./app-icon.svg","./icon-192.png","./icon-512.png","./manifest.webmanifest"];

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
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow("./"));
});



// 新 SW 激活后提示页面有更新；由用户选择刷新，保护未保存输入。
// 注意：controllerchange 要在页面侧监听，SW 内部监听不到自己的变更。
self.addEventListener("activate", (event) => {
  event.waitUntil(
    Promise.all([
      caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))),
      self.clients.claim(),
    ]).then(() => {
      // claim 完成后通知所有打开的页面显示更新提示
      return self.clients.matchAll({ type: "window", includeUncontrolled: true });
    }).then((clients) => {
      clients.forEach((client) => client.postMessage({ type: "SW_UPDATED", version: APP_VERSION }));
    })
  );
});

const SHELL_ASSET_PATTERN = /\.(js|css|svg|webmanifest|png|webp)$/;

self.addEventListener("fetch", (event) => {
  const requestURL = new URL(event.request.url);
  if (event.request.method !== "GET" || requestURL.pathname.startsWith("/api/")) return;
  // Shell assets use stale-while-revalidate: answer from cache instantly and
  // refresh in the background, so repeat loads stay fast without going stale.
  if (SHELL_ASSET_PATTERN.test(requestURL.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(event.request);
      const refresh = fetch(event.request).then((response) => {
        // 只缓存完整响应，避免把截断/损坏的脚本固化进缓存。
        if (response && response.ok && response.status === 200) cache.put(event.request, response.clone());
        return response;
      }).catch(() => undefined);
      event.waitUntil(refresh);
      return cached || refresh.then((response) => response || Response.error());
    })());
    return;
  }
  event.respondWith(fetch(event.request).then((response) => {
    const copy = response.clone();
    caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
    return response;
  }).catch(async () => {
    const cached = await caches.match(event.request);
    if (cached) return cached;
    return event.request.mode === "navigate" ? caches.match("./index.html") : Response.error();
  }));
});

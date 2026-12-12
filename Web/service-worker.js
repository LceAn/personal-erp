const APP_VERSION = "20261212.1";
const CACHE_NAME = "personal-erp-shell-" + APP_VERSION;
const APP_SHELL = ["./about.css?v=20261212.1","./about.js?v=20261212.1","./account-avatar.js?v=20261212.1","./account-shell.css?v=20261212.1","./achievement-view.js?v=20261212.1","./achievements.css?v=20261212.1","./achievements.js?v=20261212.1","./activity-log.js?v=20261212.1","./ai-model-settings.js?v=20261212.1","./alerts.js?v=20261212.1","./api-catalog.js?v=20261212.1","./api-settings.js?v=20261212.1","./app-shell.js?v=20261212.1","./app.js?v=20261212.1","./apple-inbox.js?v=20261212.1","./assets.js?v=20261212.1","./assistant-rules.js?v=20261212.1","./assistant.css?v=20261212.1","./attention-model.js?v=20261212.1","./attention-rules.js?v=20261212.1","./attention-view.js?v=20261212.1","./attention.css?v=20261212.1","./attention.js?v=20261212.1","./avatar-presets.js?v=20261212.1","./bot-console.js?v=20261212.1","./calendar-labels.js?v=20261212.1","./calendar-scene.js?v=20261212.1","./calendar.css?v=20261212.1","./calendar.js?v=20261212.1","./card-number.js?v=20261212.1","./changelog.js?v=20261212.1","./character-art.js?v=20261212.1","./character-model.js?v=20261212.1","./character.css?v=20261212.1","./character.js?v=20261212.1","./chat-activity.js?v=20261212.1","./china-holidays.js?v=20261212.1","./connections.css?v=20261212.1","./connections.js?v=20261212.1","./connectivity.js?v=20261212.1","./control-center.css?v=20261212.1","./digital-center.css?v=20261212.1","./digital-center.js?v=20261212.1","./digital-model.js?v=20261212.1","./finance-assistant.js?v=20261212.1","./foundation.css?v=20261212.1","./game-import.js?v=20261212.1","./game-model.js?v=20261212.1","./games.css?v=20261212.1","./games.js?v=20261212.1","./geo-places.js?v=20261212.1","./glass.css?v=20261212.1","./hobbies.css?v=20261212.1","./hobby-card.js?v=20261212.1","./hobby-pass.js?v=20261212.1","./hobby-profile.js?v=20261212.1","./icons.js?v=20261212.1","./inventory-art.js?v=20261212.1","./inventory-icons.js?v=20261212.1","./inventory.css?v=20261212.1","./investment-view.js?v=20261212.1","./life-fields.js?v=20261212.1","./life-model.js?v=20261212.1","./life.css?v=20261212.1","./life.js?v=20261212.1","./log-editor.js?v=20261212.1","./map-topology.css?v=20261212.1","./member-terms.js?v=20261212.1","./message-editor.css?v=20261212.1","./message-editor.js?v=20261212.1","./message-templates.js?v=20261212.1","./model-history.js?v=20261212.1","./model.js?v=20261212.1","./money-view.js?v=20261212.1","./money.css?v=20261212.1","./monthly-review-ui.js?v=20261212.1","./monthly-review.css?v=20261212.1","./monthly-review.js?v=20261212.1","./navigation.css?v=20261212.1","./navigation.js?v=20261212.1","./network-ui.js?v=20261212.1","./network-view.js?v=20261212.1","./network.css?v=20261212.1","./payday.js?v=20261212.1","./payment-views.js?v=20261212.1","./phone-carrier.js?v=20261212.1","./phone-plans.js?v=20261212.1","./phones.css?v=20261212.1","./phones.js?v=20261212.1","./platform-info.js?v=20261212.1","./platform.js?v=20261212.1","./preferences.css?v=20261212.1","./product-config.js?v=20261212.1","./progress.css?v=20261212.1","./progress.js?v=20261212.1","./purchase-automation.js?v=20261212.1","./purchase-links.js?v=20261212.1","./purchase-views.js?v=20261212.1","./quick-entry.css?v=20261212.1","./quick-entry.js?v=20261212.1","./record-options.js?v=20261212.1","./recurrence.js?v=20261212.1","./reminder-options.js?v=20261212.1","./reminder-settings.js?v=20261212.1","./review-period.js?v=20261212.1","./review-security.css?v=20261212.1","./review.js?v=20261212.1","./rule-settings.css?v=20261212.1","./rule-settings.js?v=20261212.1","./screenshot-archive.js?v=20261212.1","./security-plan.js?v=20261212.1","./security-settings.js?v=20261212.1","./security.js?v=20261212.1","./session.js?v=20261212.1","./shortcuts.js?v=20261212.1","./sidebar.css?v=20261212.1","./sidebar.js?v=20261212.1","./software-receipts.js?v=20261212.1","./statement-import.css?v=20261212.1","./statement-import.js?v=20261212.1","./status.css?v=20261212.1","./status.js?v=20261212.1","./storage-settings.css?v=20261212.1","./storage-settings.js?v=20261212.1","./styles.css?v=20261212.1","./theme.css?v=20261212.1","./tokens.css?v=20261212.1","./travel-arrows.js?v=20261212.1","./travel-echarts.js?v=20261212.1","./travel-route-editor.js?v=20261212.1","./travel-route.js?v=20261212.1","./travel-streets.js?v=20261212.1","./travel.css?v=20261212.1","./ui.css?v=20261212.1","./vehicle-plates.js?v=20261212.1","./vehicles.css?v=20261212.1","./vehicles.js?v=20261212.1","./view-settings.css?v=20261212.1","./view-settings.js?v=20261212.1","./welcome.css?v=20261212.1","./wiki-content.js?v=20261212.1","./workflow.css?v=20261212.1","./workspace-frame.css?v=20261212.1","./workspace.js?v=20261212.1","./character-portrait.webp?v=20261212.1","./character-equipment.webp?v=20261212.1","./achievement-medals.webp?v=20261212.1","./","./index.html","./app-icon.svg","./icon-192.png","./icon-512.png","./manifest.webmanifest"];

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

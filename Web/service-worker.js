const APP_VERSION = "20261209.8";
const CACHE_NAME = "personal-erp-shell-" + APP_VERSION;
const APP_SHELL = ["./about.css?v=20261209.8","./about.js?v=20261209.8","./account-avatar.js?v=20261209.8","./account-shell.css?v=20261209.8","./achievement-view.js?v=20261209.8","./achievements.css?v=20261209.8","./achievements.js?v=20261209.8","./activity-log.js?v=20261209.8","./ai-model-settings.js?v=20261209.8","./alerts.js?v=20261209.8","./api-catalog.js?v=20261209.8","./api-settings.js?v=20261209.8","./app-shell.js?v=20261209.8","./app.js?v=20261209.8","./assets.js?v=20261209.8","./assistant-rules.js?v=20261209.8","./assistant.css?v=20261209.8","./attention-model.js?v=20261209.8","./attention-rules.js?v=20261209.8","./attention-view.js?v=20261209.8","./attention.css?v=20261209.8","./attention.js?v=20261209.8","./avatar-presets.js?v=20261209.8","./bot-console.js?v=20261209.8","./calendar-labels.js?v=20261209.8","./calendar-scene.js?v=20261209.8","./calendar.css?v=20261209.8","./calendar.js?v=20261209.8","./card-number.js?v=20261209.8","./changelog.js?v=20261209.8","./character-art.js?v=20261209.8","./character-model.js?v=20261209.8","./character.css?v=20261209.8","./character.js?v=20261209.8","./chat-activity.js?v=20261209.8","./china-holidays.js?v=20261209.8","./connections.css?v=20261209.8","./connections.js?v=20261209.8","./connectivity.js?v=20261209.8","./control-center.css?v=20261209.8","./digital-center.css?v=20261209.8","./digital-center.js?v=20261209.8","./digital-model.js?v=20261209.8","./finance-assistant.js?v=20261209.8","./foundation.css?v=20261209.8","./game-import.js?v=20261209.8","./game-model.js?v=20261209.8","./games.css?v=20261209.8","./games.js?v=20261209.8","./geo-places.js?v=20261209.8","./glass.css?v=20261209.8","./hobbies.css?v=20261209.8","./hobby-card.js?v=20261209.8","./hobby-pass.js?v=20261209.8","./hobby-profile.js?v=20261209.8","./icons.js?v=20261209.8","./inventory-art.js?v=20261209.8","./inventory-icons.js?v=20261209.8","./inventory.css?v=20261209.8","./investment-view.js?v=20261209.8","./life-model.js?v=20261209.8","./life.css?v=20261209.8","./life.js?v=20261209.8","./log-editor.js?v=20261209.8","./map-topology.css?v=20261209.8","./message-editor.css?v=20261209.8","./message-editor.js?v=20261209.8","./message-templates.js?v=20261209.8","./model-history.js?v=20261209.8","./model.js?v=20261209.8","./money-view.js?v=20261209.8","./money.css?v=20261209.8","./monthly-review-ui.js?v=20261209.8","./monthly-review.css?v=20261209.8","./monthly-review.js?v=20261209.8","./navigation.css?v=20261209.8","./navigation.js?v=20261209.8","./payday.js?v=20261209.8","./payment-views.js?v=20261209.8","./phone-carrier.js?v=20261209.8","./phone-plans.js?v=20261209.8","./phones.css?v=20261209.8","./phones.js?v=20261209.8","./platform-info.js?v=20261209.8","./platform.js?v=20261209.8","./preferences.css?v=20261209.8","./product-config.js?v=20261209.8","./progress.css?v=20261209.8","./progress.js?v=20261209.8","./purchase-automation.js?v=20261209.8","./purchase-links.js?v=20261209.8","./purchase-views.js?v=20261209.8","./quick-entry.css?v=20261209.8","./quick-entry.js?v=20261209.8","./record-options.js?v=20261209.8","./recurrence.js?v=20261209.8","./reminder-options.js?v=20261209.8","./reminder-settings.js?v=20261209.8","./review-period.js?v=20261209.8","./review-security.css?v=20261209.8","./review.js?v=20261209.8","./rule-settings.css?v=20261209.8","./rule-settings.js?v=20261209.8","./screenshot-archive.js?v=20261209.8","./security-plan.js?v=20261209.8","./security-settings.js?v=20261209.8","./security.js?v=20261209.8","./session.js?v=20261209.8","./shortcuts.js?v=20261209.8","./sidebar.css?v=20261209.8","./sidebar.js?v=20261209.8","./statement-import.css?v=20261209.8","./statement-import.js?v=20261209.8","./status.css?v=20261209.8","./status.js?v=20261209.8","./storage-settings.css?v=20261209.8","./storage-settings.js?v=20261209.8","./styles.css?v=20261209.8","./theme.css?v=20261209.8","./tokens.css?v=20261209.8","./travel-arrows.js?v=20261209.8","./travel-echarts.js?v=20261209.8","./travel-route-editor.js?v=20261209.8","./travel-route.js?v=20261209.8","./travel-streets.js?v=20261209.8","./travel.css?v=20261209.8","./ui.css?v=20261209.8","./vehicle-plates.js?v=20261209.8","./vehicles.css?v=20261209.8","./vehicles.js?v=20261209.8","./view-settings.css?v=20261209.8","./view-settings.js?v=20261209.8","./welcome.css?v=20261209.8","./wiki-content.js?v=20261209.8","./workflow.css?v=20261209.8","./workspace-frame.css?v=20261209.8","./workspace.js?v=20261209.8","./character-portrait.webp?v=20261209.8","./character-equipment.webp?v=20261209.8","./achievement-medals.webp?v=20261209.8","./","./index.html","./app-icon.svg","./icon-192.png","./icon-512.png","./manifest.webmanifest"];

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

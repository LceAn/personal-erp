// Epic 游戏库导入：官方没有公开文档，但启动器用的是「授权码换令牌」流程，
// 开源启动器（Legendary / Heroic）都用同一套。这里只做三步：
//   1) 给一个登录链接（浏览器里登录，服务端不接触密码）
//   2) 用授权码换 access_token
//   3) 拉库 + 用目录服务把 catalogItemId 翻成游戏名
// 注意：libaray 只给 ID 不给名字，必须再查 catalog，否则导进来全是 "App xxx"。
import { request as httpsRequest } from "node:https";

// 官方启动器的公共客户端（社区公开值，不是用户密钥）。
const CLIENT_ID = "34a02cf8f4414e29b15921876da36f9a";
const CLIENT_SECRET = process.env.EPIC_CLIENT_SECRET?.trim();
const OAUTH_HOST = "https://account-public-service-prod03.ol.epicgames.com";
const LIBRARY_HOST = "https://library-service.live.use1a.on.epicgames.com";
const CATALOG_HOST = "https://catalog-public-service-prod06.ol.epicgames.com";

const tokens = new Map(); // { token, expiresAt, accountId, displayName }

function requestJSON(url, { method = "GET", headers = {}, body = "" } = {}) {
  return new Promise((resolve, reject) => {
    const req = httpsRequest(url, { method, headers, timeout: 20000 }, (res) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => {
        const text = Buffer.concat(chunks).toString("utf8");
        let data = null;
        try { data = text ? JSON.parse(text) : null; } catch (_) { data = null; }
        resolve({ status: res.statusCode, data, text });
      });
    });
    req.on("timeout", () => req.destroy(new Error("Epic 请求超时")));
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

/** 登录页地址：登录成功后页面会返回一段含 authorizationCode 的 JSON，复制那个 code 即可。 */
export function loginUrl() {
  if (!CLIENT_SECRET) return "";
  const redirect = `https://www.epicgames.com/id/api/redirect?clientId=${CLIENT_ID}&responseType=code`;
  return `https://www.epicgames.com/id/login?redirectUrl=${encodeURIComponent(redirect)}`;
}

/** 用授权码换 token（code 只有 5 分钟有效期）。 */
export async function exchangeCode(code, owner) {
  if (!CLIENT_SECRET) throw new Error("请管理员先设置 EPIC_CLIENT_SECRET。");
  const auth = Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString("base64");
  const res = await requestJSON(`${OAUTH_HOST}/account/api/oauth/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": "EpicGamesLauncher/15.0.0",
    },
    body: `grant_type=authorization_code&code=${encodeURIComponent(String(code).trim())}&token_type=eg1`,
  });
  if (res.status !== 200 || !res.data?.access_token) {
    const reason = res.data?.errorMessage || res.data?.errorCode || `HTTP ${res.status}`;
    throw new Error(`授权码无效或已过期（${reason}），请重新登录获取`);
  }
  const cachedToken = {
    token: res.data.access_token,
    expiresAt: Date.now() + Math.max(60, Number(res.data.expires_in) || 3600) * 1000 - 60000,
    accountId: res.data.account_id || "",
    displayName: res.data.displayName || "",
  };
  for (const [id, entry] of tokens) if (entry.expiresAt <= Date.now()) tokens.delete(id);
  tokens.set(owner, cachedToken);
  return cachedToken;
}

/** 拉库：返回 [{catalogItemId, namespace, productId, sandboxName, appName}]。 */
async function fetchLibrary(token) {
  const items = [];
  let cursor = "";
  for (let page = 0; page < 20; page += 1) {
    const url = `${LIBRARY_HOST}/library/api/public/items?includeMetadata=true${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`;
    const res = await requestJSON(url, { headers: { Authorization: `Bearer ${token}`, "User-Agent": "EpicGamesLauncher/15.0.0" } });
    if (res.status === 401) throw new Error("Epic 令牌已失效，请重新登录");
    if (res.status !== 200 || !res.data) throw new Error(`Epic 库接口返回 ${res.status}`);
    items.push(...(res.data.records || []));
    cursor = res.data.responseMetadata?.nextCursor || "";
    if (!cursor) break;
  }
  return items;
}

/** 把一批 catalogItemId 翻译成游戏名（同一 namespace 最多 20 个一次）。 */
async function resolveNames(token, entries) {
  const names = new Map();
  const byNamespace = new Map();
  for (const entry of entries) {
    if (!entry.namespace || !entry.catalogItemId) continue;
    if (!byNamespace.has(entry.namespace)) byNamespace.set(entry.namespace, new Set());
    byNamespace.get(entry.namespace).add(entry.catalogItemId);
  }
  for (const [namespace, idSet] of byNamespace) {
    const ids = [...idSet];
    for (let i = 0; i < ids.length; i += 20) {
      const chunk = ids.slice(i, i + 20);
      const query = chunk.map((id) => `id=${encodeURIComponent(id)}`).join("&");
      const url = `${CATALOG_HOST}/catalog/api/shared/namespace/${encodeURIComponent(namespace)}/bulk/items?${query}&country=CN&locale=zh-CN`;
      try {
        const res = await requestJSON(url, { headers: { Authorization: `Bearer ${token}`, "User-Agent": "EpicGamesLauncher/15.0.0" } });
        if (res.status !== 200 || !res.data) continue;
        for (const [id, item] of Object.entries(res.data)) {
          if (item?.title) names.set(id, item.title);
        }
      } catch (_) { /* 单批失败不影响其他 */ }
    }
  }
  return names;
}

export function currentAccount(owner) {
  const cachedToken = tokens.get(owner);
  if (!cachedToken || cachedToken.expiresAt <= Date.now()) return null;
  return { displayName: cachedToken.displayName, accountId: cachedToken.accountId };
}

/** 一站式：拉库 + 翻译名字，产出可直接进 gameImport 的行。 */
export async function libraryRows(token) {
  const items = await fetchLibrary(token);
  const seen = new Set();
  const unique = [];
  for (const item of items) {
    const key = item.catalogItemId || item.appName || item.recordId;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(item);
  }
  const names = await resolveNames(token, unique);
  return unique.map((item) => ({
    title: names.get(item.catalogItemId) || item.appName || `Epic 应用 ${item.catalogItemId?.slice(0, 8) || "未知"}`,
    platform: "epic",
    externalID: String(item.catalogItemId || item.appName || ""),
    hours: 0,
    ownership: "paid",
    status: "backlog",
  })).filter((row) => row.externalID);
}

export function requireToken(owner) {
  const cachedToken = tokens.get(owner);
  if (!cachedToken || cachedToken.expiresAt <= Date.now()) throw new Error("还没有 Epic 登录态，请先获取授权码");
  return cachedToken.token;
}

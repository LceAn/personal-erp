import {archiveFor,openArchive,installFiles,collectFiles,fileStats,receiptName,userCore,sha} from './attachment-backup.js';
import {startFileMirror} from './attachment-sql.js';
import {backupData} from '../Web/backup.js';
import {CloudService,portableBackup} from './cloud.js';
import {DocumentFiles,serveDocumentFiles} from './document-files.js';
import {AppleInbox} from './apple-inbox.js';
import {grantAllows} from '../Web/api-catalog.js';
import {saveMonthlyPlan,confirmMonthly,autoConfirmMonthly,saveReviewedRecord,reviewQueue} from '../Web/monthly-review.js';
import { PurchaseScreenshots, SCREENSHOT_LIMIT, screenshotID } from './purchase-screenshots.js';
import { loadDingTalkNotifications } from './dingtalk-notifications.js';
import { BotActivity } from './bot-activity.js';
import { assistantRulesSnapshot } from '../Web/assistant-rules.js';
import { CHAT_CHANNELS } from '../Web/quick-entry.js';
import { CardVault, cardVaultOrigin, normalizeCardNumber, normalizedVaultOrigin } from './card-vault.js';
import {isBankCard} from '../Web/record-options.js';
import {applyTemplateChanges,formatReminder} from '../Web/message-templates.js';
import {dispatchAttention} from './attention-dispatch.js';
import {Companion} from './companion.js';
import {attentionSnapshot,attentionReminderGroups,normalizeAttentionPolicy} from '../Web/attention-model.js';
import {notificationChannels,validateChannels,reminderEvents,reminderWindowOpen,deliverChannel,dispatchReminders} from './notifications.js';
import {financeDay} from '../Web/recurrence.js';
import {ledgerSignal, logSnapshot} from '../Web/ledger-activity.js';
import { createServer } from "node:http";
import { mkdir, readdir, readFile, stat, writeFile, unlink } from "node:fs/promises";
import { existsSync } from "node:fs";
import { gzip, gzipSync } from "node:zlib";
import { promisify } from "node:util";
import { AssetCache, gzipAccepted, matchesValidator } from "./asset-cache.js";
import { dirname, extname, join, relative, resolve, isAbsolute, sep } from "node:path";
import { fileURLToPath } from "node:url";
import {routeLeg} from './travel-directions.js';
import {receiptRevision} from '../Web/recurring-match.js';
import {ledgerContext, LEDGER_CAPABILITIES} from '../Web/ledger-context.js';
import {undoStatementLinks} from '../Web/statement-reconcile.js';
import { applyAccount, applyLog, applyRecord, advanceOverdueMemberships, dataPrompts, dueCommitmentTriggers, importStatementRows, upgradeState, isValidState, ledgerAuditReport, seededState, totals, updateLogMeta, ValidationError } from "../Web/model.js";
import { sendNotification } from "./push.js";
import { createRuntimeFromEnv, PersistenceError } from "./persistence.js";
import { createStorageManager } from "./storage-migration.js";
import { validateAccountAvatar } from "./account-avatar.js";
import { RateLimiter, sessionCookie, clearedSessionCookie, parseCookies, SESSION_COOKIE, clientKey, hashToken, verifyPassword } from "./auth.js";
import { IntegrationTokens, ingestTransaction } from "./integrations.js";
import { ChatCapture, assertChatActor } from "./chat-capture.js";
import { FinanceAssistant } from "./finance-assistant.js";
import { chatActivity, chatActivityItem, reviewChat } from "./chat-autonomy.js";
import { apiCatalogue, executeBusiness } from './business-api.js';
import { AIModels } from "./ai-models.js";
import { handleMCP, mcpToolManifest } from "./mcp.js";
import { listAccounts, allAccounts, upsertAccount, removeAccount, getAccount, markSynced, isDue } from "./accounts.js";
import { resolveSteamID as steamResolveID, fetchProfile as steamProfile, fetchLibrary as steamLibrary, fetchLevel as steamLevel } from "./steam.js";
import { applyGameRecord, matchingGame, normalizeGameState, refreshSteamHours } from "../Web/game-model.js";
import { validMetricDay, HEALTH_METRIC_KEYS, mergeDailyMetrics } from "../Web/daily-metrics.js";
import { weatherForMonth } from "./weather.js";
import { referenceRates } from "./reference-rates.js";

// AppID → 商店封面地址（含空结果），避免重复请求商店接口。
import {gameArt} from "./game-art.js";
const steamCoverCache = new Map();
// 海报模块按需加载：部署时若这个文件没进镜像，也只让海报不可用，
// 不能让整个服务在 import 阶段直接崩掉（真实踩过一次）。
let epicLoginUrl = () => "";
let epicExchange = async () => { throw new Error("Epic 模块未加载"); };
let epicLibraryRows = async () => { throw new Error("Epic 模块未加载"); };
let epicRequireToken = () => { throw new Error("Epic 模块未加载"); };
try {
  ({ loginUrl: epicLoginUrl, exchangeCode: epicExchange, libraryRows: epicLibraryRows, requireToken: epicRequireToken } = await import("./epic.js"));
} catch (error) {
  console.warn(`[epic] Epic 模块未加载：${error.message}`);
}
let posterFor = async () => null;
let posterById = async () => null;
let posterStats = async () => ({ cached: 0, failed: 0, pending: 0 });
let refreshMany = async () => ({ total: 0, ok: 0, failed: 0 });
let lookupMedia = async () => null;
try {
  ({ posterFor, posterById, lookupMedia, posterStats, refreshMany } = await import("./posters.js"));
} catch (error) {
  console.warn(`[posters] 海报模块未加载：${error.message}`);
}
import { generateTotpSecret, verifyTotp, otpauthURL, generateBackupCodes } from "./totp.js";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { hostname as osHostname, release as osRelease, type as osType, networkInterfaces } from "node:os";
import { removeLog, restoreLog } from "../Web/model.js";
import { PRODUCT } from "../Web/product-config.js";
import { PluginRegistry } from "./plugins.js";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const VERSION = PRODUCT.version;
const WEB_ROOT = join(ROOT, "Web");
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".webmanifest": "application/manifest+json; charset=utf-8", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml" };
const COMPRESSIBLE = /^(text\/|application\/(json|javascript|manifest\+json)|image\/svg)/;
const STATIC_CACHE = new AssetCache();
const gzipAsset = promisify(gzip);

const SECURITY_HEADERS = {
  "content-security-policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
  "referrer-policy": "no-referrer",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
};
const WEB_DOCUMENT_HEADERS = {
  ...SECURITY_HEADERS,
  "content-security-policy": SECURITY_HEADERS["content-security-policy"]
    .replace("connect-src 'self'", "connect-src 'self' https://tiles.openfreemap.org; worker-src 'self' blob:")
    .replace("img-src 'self' data:", "img-src 'self' data: blob:"),
};

function acceptsGzip(request) {
  return gzipAccepted(request?.headers?.["accept-encoding"]);
}

function json(response, status, payload, request, extraHeaders = {}) {
  let body = Buffer.from(JSON.stringify(payload), "utf8");
  const headers = { ...SECURITY_HEADERS, "content-type": "application/json; charset=utf-8", "cache-control": "no-store", vary: "accept-encoding", ...extraHeaders };
  if (body.length > 1024 && acceptsGzip(request)) {
    body = gzipSync(body);
    headers["content-encoding"] = "gzip";
  }
  headers["content-length"] = body.length;
  response.writeHead(status, headers);
  response.end(body);
}

// The store hands back the same validated object between writes, so the
// serialized and compressed /api/state payload is cached by object identity
// and reused until the ledger actually changes.
let statePayloadCache = null;

function statePayload(state) {
  if (!statePayloadCache || statePayloadCache.state !== state) {
    const plain = Buffer.from(JSON.stringify(publicState(state)), "utf8");
    statePayloadCache = { state, plain, gzipped: gzipSync(plain), revision: createHash("sha256").update(plain).digest("hex") };
  }
  return statePayloadCache;
}

const BODY_LIMIT = Math.max(100_000, Number(process.env.ERP_BODY_LIMIT) || 2_000_000);

// Only whole-ledger restores need a larger request budget than everyday mutations.
const RESTORE_LIMIT = Number(process.env.ERP_BODY_LIMIT) > 0 ? BODY_LIMIT : 32 * 1024 * 1024;
function checkLedgerRevision(request, current) {
  const expected = request.headers["x-ledger-revision"];
  if (expected !== undefined && expected !== statePayload(current).revision) {
    throw Object.assign(new ValidationError("预览后账本已更新，请刷新后重新核对。"), {statusCode:409});
  }
}

async function body(request, limit = BODY_LIMIT) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) throw Object.assign(new Error("请求体过大"), { statusCode: 413 });
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch (_) { throw Object.assign(new Error("请求 JSON 无效"), { statusCode: 400 }); }
}

function publicState(state) {
  const {chatCaptures,purchaseScreenshots,...ledger}=state;
  return { ...ledger, version: 1 };
}


/** 只增加游玩时长，不覆盖手动进度和价格。 */
async function applyAccountLibrary(store, account) {
  const rows = await steamLibrary(account.steamKey, account.steamID);
  let added = 0;
  await store.update((current) => {
    const draft = { ...current, games: [...(current.games || [])], gameCosts: [...(current.gameCosts || [])] };
    normalizeGameState(draft);
    for (const row of rows) {
      const prior=matchingGame(draft.games,row);
      if(prior){
        refreshSteamHours(draft.games,prior,row);
        continue;
      }
      applyGameRecord(draft, { ...row, id: `steam:${row.externalID}`, recordType: "game" }, Error, () => 0);
      added += 1;
    }
    return draft;
  });
  const hours = rows.reduce((sum, row) => sum + (Number(row.hours) || 0), 0);
  return { count: rows.length, added, hours };
}

/** 后台定时同步：按账号自己的 intervalHours 判断是否到期。 */
async function autoSyncAccounts(runtime) {
  for (const account of await allAccounts()) {
    if (account.platform !== "steam" || !isDue(account)) continue;
    try {
      const store = await runtime.stateStoreFor({ id: account.owner });
      const outcome = await applyAccountLibrary(store, account);
      await markSynced(account.id, { count: outcome.count, hours: outcome.hours });
    } catch (_) { /* 单账号失败不影响其他 */ }
  }
}

function checkLogSnapshot(state, id, expected) {
  // Old clients do not send a precondition. New ones compare the value they
  // actually displayed, not a later copy fetched while the editor was open.
  if (expected === undefined) return;
  const row = state.logs.find(item=>item.id===id);
  if (!row || expected !== logSnapshot(row)) {
    const message = row ? '这笔流水已在别处修改。本次操作未提交，请刷新后核对。' : '这笔流水已被移除，请刷新账本。';
    throw Object.assign(new ValidationError(message),{statusCode:409});
  }
}

async function routeAPI(request, response, store, sessionUser = null, dingtalk = null) {
  // 账号台账按用户隔离；本机 store 模式没有登录用户，统一落到 local。
  const ownerId = sessionUser?.id || "local";
  const url = new URL(request.url, "http://localhost");
  if (request.method === "GET" && url.pathname === "/api/health") {
    return json(response, 200, { ok: true, storage: store.name, version: VERSION, uptimeSeconds: Math.round(process.uptime()), timestamp: new Date().toISOString() }, request);
  }
  if (request.method === "GET" && url.pathname === "/api/poster") {
    // 海报按「片名+年份」现查现缓存：前端只写 <img src>，不需要改电影档案，
    // 也就不用为了补一张图去跑一遍 PUT /api/state。
    try {
      const idParam = url.searchParams.get("id");
      const typeParam = url.searchParams.get("type") || "movie";
      const found = idParam
        ? await posterById(idParam, typeParam)
        : await posterFor(url.searchParams.get("title") || "", url.searchParams.get("year") || "", typeParam);
      if (!found) return json(response, 404, { error: "未找到海报" }, request);
      response.writeHead(200, { ...SECURITY_HEADERS, "content-type": found.type, "cache-control": "public, max-age=604800", "content-length": found.body.length });
      return response.end(found.body);
    } catch (error) {
      return json(response, 502, { error: error.message || "海报服务不可用" }, request);
    }
  }
  if (request.method === "GET" && url.pathname === "/api/posters/stats") {
    try { return json(response, 200, await posterStats(), request); }
    catch (error) { return json(response, 502, { error: error.message || "海报缓存不可用" }, request); }
  }
  if (request.method === "POST" && url.pathname === "/api/posters/refresh") {
    // 只接受「片名 + 年份 + 类型」这样的最小信息，避免把整个 state 传上来。
    const input = await body(request, 200_000).catch(() => ({}));
    const items = (Array.isArray(input?.items) ? input.items : [])
      .filter((item) => item && (item.id || item.title))
      .slice(0, 300)
      .map((item) => ({ id: item.id ? String(item.id) : undefined, title: String(item.title || ""), year: String(item.year || ""), type: item.type === "book" ? "book" : "movie" }));
    if (!items.length) return json(response, 400, { error: "没有要重拉的海报" }, request);
    try {
      const result = await refreshMany(items);
      return json(response, 200, { ...result, stats: await posterStats() }, request);
    } catch (error) {
      return json(response, 502, { error: error.message || "重拉失败" }, request);
    }
  }
  if (request.method === "GET" && url.pathname === "/api/accounts") {
    return json(response, 200, { accounts: await listAccounts(ownerId) }, request);
  }
  if (request.method === "POST" && url.pathname === "/api/accounts") {
    const input = await body(request, 100_000);
    try {
      const platform = String(input.platform || "steam");
      if (platform !== "steam") throw new Error("目前支持 Steam；Epic 请用「Epic 同步」");
      const key = String(input.steamKey || "").trim();
      if (!input.steamID) throw new Error("请填写 SteamID 或自定义 ID");
      if (!key) throw new Error("请填写 Steam API Key");
      const steamID = await steamResolveID(key, input.steamID);
      const account = await upsertAccount(ownerId, { ...input, platform, steamID, steamKey: key });
      const profile = await steamProfile(key, steamID).catch(() => null);
      const level = await steamLevel(key, steamID).catch(() => 0);
      if (profile?.name) await markSynced(account.id, { profile: { ...profile, steamID }, level });
      return json(response, 200, { account: { ...account, displayName: profile?.name || account.displayName, avatar: profile?.avatar || account.avatar, level } }, request);
    } catch (error) {
      return json(response, 400, { error: error.message || "保存账号失败" }, request);
    }
  }
  if (request.method === "PATCH" && url.pathname === "/api/accounts") {
    const input = await body(request, 20_000);
    try {
      const account = await getAccount(ownerId, String(input?.id || ""));
      if (!account) throw new Error("未找到这个账号");
      const next = await upsertAccount(ownerId, {
        ...account,
        steamKey: account.steamKey,
        autoSync: input.autoSync === undefined ? account.autoSync : Boolean(input.autoSync),
        intervalHours: input.intervalHours === undefined ? account.intervalHours : Number(input.intervalHours),
      });
      return json(response, 200, { account: next }, request);
    } catch (error) {
      return json(response, 400, { error: error.message }, request);
    }
  }
  if (request.method === "DELETE" && url.pathname === "/api/accounts") {
    try {
      await removeAccount(ownerId, url.searchParams.get("id") || "");
      return json(response, 200, { ok: true }, request);
    } catch (error) {
      return json(response, 400, { error: error.message }, request);
    }
  }
  if (request.method === "POST" && url.pathname === "/api/accounts/sync") {
    const input = await body(request, 20_000).catch(() => ({}));
    try {
      const mine = (await allAccounts()).filter((a) => a.owner === ownerId);
      const targets = input?.id ? mine.filter((a) => a.id === input.id) : mine;
      if (!targets.length) throw new Error("还没有可同步的账号");
      const results = [];
      for (const account of targets) {
        if (account.platform !== "steam") continue;
        const outcome = await applyAccountLibrary(store, account);
        await markSynced(account.id, { count: outcome.count, hours: outcome.hours });
        results.push({ id: account.id, count: outcome.count, added: outcome.added, hours: outcome.hours });
      }
      return json(response, 200, { results, accounts: await listAccounts(ownerId) }, request);
    } catch (error) {
      return json(response, 400, { error: error.message || "同步失败" }, request);
    }
  }
  if (request.method === "GET" && url.pathname === "/api/epic/login-url") {
    return json(response, 200, { url: epicLoginUrl() }, request);
  }
  if (request.method === "POST" && url.pathname === "/api/epic/sync") {
    // 授权码换令牌 → 拉库 → 目录服务翻名字。code 只有 5 分钟有效期，必须即取即用。
    const input = await body(request, 200_000);
    try {
      const code = String(input.code || "").trim();
      if (!code) return json(response, 400, { error: "请粘贴登录后拿到的授权码" }, request);
      const session = await epicExchange(code, ownerId);
      const games = await epicLibraryRows(session.token);
      return json(response, 200, { count: games.length, account: session.displayName || "", games }, request);
    } catch (error) {
      return json(response, 400, { error: error.message || "Epic 同步失败" }, request);
    }
  }
  if (request.method === "GET" && url.pathname === "/api/epic/library") {
    try {
      const games = await epicLibraryRows(epicRequireToken(ownerId));
      return json(response, 200, { count: games.length, games }, request);
    } catch (error) {
      return json(response, 400, { error: error.message || "Epic 未登录" }, request);
    }
  }
  if (request.method === "GET" && url.pathname === "/api/steam/art") {
    const appid=url.searchParams.get("appid")||'';
    if(!/^[1-9]\d{0,9}$/.test(appid))return json(response,400,{error:'无效的游戏编号'},request);
    const image=await gameArt(appid);
    if(!image)return json(response,404,{error:'暂无封面'},request);
    response.writeHead(200,{...SECURITY_HEADERS,'content-type':'image/jpeg','cache-control':'private, max-age=86400','content-length':image.length});
    return response.end(image);
  }
  if (request.method === "GET" && url.pathname === "/api/steam/cover") {
    // 新上架游戏的图片走哈希路径，老式 <appid>/header.jpg 会 404。
    // 前端在三级回退都失败后才来问这里，问一次就缓存，避免反复打商店接口。
    const appid = (url.searchParams.get("appid") || "").trim();
    if (!/^\d+$/.test(appid)) return json(response, 400, { error: "请提供有效的 AppID" }, request);
    if (steamCoverCache.has(appid)) {
      const cached = steamCoverCache.get(appid);
      return cached ? json(response, 200, { url: cached }, request) : json(response, 404, { error: "没有可用封面" }, request);
    }
    try {
      const upstream = await fetch(`https://store.steampowered.com/api/appdetails?appids=${appid}&filters=basic&l=schinese`, { signal: AbortSignal.timeout(15000) });
      if (!upstream.ok) return json(response, 502, { error: `Steam 商店返回 ${upstream.status}` }, request);
      const payload = await upstream.json();
      const data = payload?.[appid]?.data;
      const cover = data?.header_image || data?.capsule_image || "";
      if (steamCoverCache.size > 600) steamCoverCache.clear();
      steamCoverCache.set(appid, cover);
      if (!cover) return json(response, 404, { error: "这款游戏没有商店封面" }, request);
      return json(response, 200, { url: cover }, request);
    } catch (error) {
      return json(response, 502, { error: `查询封面失败：${error.message}` }, request);
    }
  }
  if (["GET","POST"].includes(request.method) && url.pathname === "/api/steam/library") {
    // Steam 官方接口：只要 API Key + SteamID64 就能拿到全部已拥有游戏与时长。
    // 只读代理，不落库——客户端拿到后走既有的 gameImport 批量导入，重复的会被跳过。
    const input=request.method==='POST'?await body(request,20000):Object.fromEntries(url.searchParams);
    const steamKey=String(input?.key||'').trim(),rawID=String(input?.steamid||'').trim();
    if (!steamKey || !rawID) return json(response, 400, { error: "请填写 Steam API Key 与 SteamID" }, request);
    try {
      // 允许直接填自定义 ID（aeorz）：先换成 17 位 SteamID64，省得用户自己去翻资料页。
      let steamID = rawID;
      if (!/^\d{17}$/.test(steamID)) {
        const rv = await fetch(`https://api.steampowered.com/ISteamUser/ResolveVanityURL/v1/?key=${encodeURIComponent(steamKey)}&vanityurl=${encodeURIComponent(steamID)}`, { signal: AbortSignal.timeout(12000) });
        if (rv.status === 403 || rv.status === 401) return json(response, 403, { error: "API Key 无效或已失效，请到 steamcommunity.com/dev/apikey 重新申请" }, request);
        const rj = await rv.json();
        if (rj?.response?.success !== 1) return json(response, 404, { error: `找不到自定义 ID「${rawID}」，请确认拼写或直接填 17 位 SteamID64` }, request);
        steamID = rj.response.steamid;
      }
      const api = `https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key=${encodeURIComponent(steamKey)}&steamid=${encodeURIComponent(steamID)}&include_appinfo=1&include_played_free_games=1&format=json`;
      const upstream = await fetch(api, { signal: AbortSignal.timeout(20000) });
      if (!upstream.ok) return json(response, (upstream.status === 403 || upstream.status === 401) ? 403 : 502, { error: (upstream.status === 403 || upstream.status === 401) ? "Steam 拒绝了这组 Key / SteamID（403），请检查后重试" : `Steam 返回 ${upstream.status}` }, request);
      const payload = await upstream.json();
      const list = payload?.response?.games || [];
      const games = list.map((g) => ({
        title: String(g.name || `App ${g.appid}`),
        platform: "steam",
        externalID: String(g.appid),
        hours: Math.round(((g.playtime_forever || 0) / 60) * 10) / 10,
        ownership: "paid",
        status: (g.playtime_forever || 0) > 0 ? "playing" : "backlog",
      }));
      return json(response, 200, { steamID, count: games.length, totalHours: Math.round(games.reduce((sum, g) => sum + g.hours, 0)), games }, request);
    } catch (error) {
      return json(response, 502, { error: `连接 Steam 失败：${error.message}` }, request);
    }
  }
  if (request.method === "GET" && (url.pathname === "/api/lookup" || url.pathname === "/api/movie/lookup")) {
    try {
      const found = await lookupMedia(url.searchParams.get("title") || "", url.searchParams.get("year") || "", url.searchParams.get("type") || "movie");
      if (!found) return json(response, 404, { error: "豆瓣没有匹配到条目" }, request);
      return json(response, 200, found, request);
    } catch (error) {
      return json(response, 502, { error: error.message || "豆瓣查询失败" }, request);
    }
  }
  if (request.method === "GET" && url.pathname === "/api/state") {
    const entry = statePayload(await store.load());
    const headers = { ...SECURITY_HEADERS, "content-type": "application/json; charset=utf-8", "cache-control": "no-store", vary: "accept-encoding" };
    headers["x-ledger-revision"] = entry.revision;
    const body = acceptsGzip(request) ? entry.gzipped : entry.plain;
    if (acceptsGzip(request)) headers["content-encoding"] = "gzip";
    headers["content-length"] = body.length;
    response.writeHead(200, headers);
    response.end(body);
    return;
  }
  if (request.method === "HEAD" && url.pathname === "/api/health") {
    return json(response, 200, { ok: true, storage: store.name, timestamp: new Date().toISOString() }, request);
  }
  if (request.method === "GET" && url.pathname === "/api/prompts") {
    const current = await store.load();
    const reference = url.searchParams.get("date") ? new Date(url.searchParams.get("date")) : new Date();
    if (Number.isNaN(reference.getTime())) return json(response, 422, { error: "提示日期格式无效" }, request);
    const daysAhead = Math.min(90, Math.max(1, Number(url.searchParams.get("days")) || 7));
    const activity = url.searchParams.get('changes')==='1' ? {
      ...ledgerSignal(current.logs), receiptRevision:receiptRevision(current), ...(current.healthSync?.at?{healthAt:current.healthSync.at}:{}), userID:ownerId, shared:Boolean(sessionUser?.sharedLedger),
      role:sessionUser?.sharedLedger ? (sessionUser.sharedRole==='read'?'read':'write') : ''
    } : undefined;
    return json(response, 200, { activity, monthlyRevision:current.monthlyReview?.revision||0, prompts: reminderEvents({...current,notificationSettings:{...current.notificationSettings,reminderDays:daysAhead}},reference), generatedAt: new Date().toISOString(), settings: current.notificationSettings || {} }, request);
  }
  if(request.method==='GET'&&url.pathname==='/api/attention'){
    try{return json(response,200,attentionSnapshot(await store.load(),url.searchParams.get('period')||'week',url.searchParams.get('day')||undefined),request);}catch(e){return json(response,422,{error:e.message},request);}
  }
  if(request.method==='POST'&&url.pathname==='/api/notifications/preview'){
    const input=await body(request,20000),current=await store.load();try{const policy=normalizeAttentionPolicy(input.attention||current.notificationSettings?.attention||{});return json(response,200,{groups:attentionReminderGroups({...current,notificationSettings:{...current.notificationSettings,attention:policy}},new Date(),{preview:true}),sent:false},request);}catch(e){return json(response,422,{error:e.message},request);}
  }
  if (request.method === "PUT" && url.pathname === "/api/notification-settings") {
    const input = await body(request, 20_000);
    const channels=input.channels===undefined?undefined:validateChannels(input.channels);
    if(channels?.some(channel=>channel.type==='dingtalk-direct'&&channel.enabled)){
      if(!dingtalk)throw Object.assign(new Error('服务器尚未绑定钉钉私聊通知。'),{statusCode:503});
      await dingtalk.verify(sessionUser?.id);
    }
    const next = await store.update((current) => {
      const settings = { ...(current.notificationSettings || {}), reminderDays:Math.min(30,Math.max(1,Number(input.reminderDays??current.notificationSettings?.reminderDays)||7)), ...(channels!==undefined?{channels}:{}), pushEnabled: input.pushEnabled===undefined?current.notificationSettings?.pushEnabled===true:input.pushEnabled===true, digestHour: Math.min(23, Math.max(0, Math.floor(Number(input.digestHour ?? current.notificationSettings?.digestHour ?? 9)))),
      quietStart: input.quietStart === undefined ? current.notificationSettings?.quietStart ?? null : input.quietStart === null || input.quietStart === "" ? null : Math.min(23, Math.max(0, Math.floor(Number(input.quietStart)))),
      quietEnd: input.quietEnd === undefined ? current.notificationSettings?.quietEnd ?? null : input.quietEnd === null || input.quietEnd === "" ? null : Math.min(23, Math.max(0, Math.floor(Number(input.quietEnd)))), webhookURL: String(input.webhookURL ?? current.notificationSettings?.webhookURL ?? "").trim().slice(0, 300), lastReadAt: input.lastReadAt || current.notificationSettings?.lastReadAt || null };
      if(input.messageTemplates!==undefined)settings.messageTemplates=applyTemplateChanges(current.notificationSettings?.messageTemplates,input.messageTemplates);
      if(input.attention!==undefined){
        try{const previous=current.notificationSettings?.attention;settings.attention=normalizeAttentionPolicy({...input.attention,enabledAt:previous?.enabled&&input.attention.enabled?previous.enabledAt:new Date().toISOString()});}
        catch(e){throw Object.assign(e,{statusCode:422});}
      }
      return { ...current, notificationSettings: settings };
    });
    return json(response, 200, { settings: next.notificationSettings, generatedAt: new Date().toISOString() }, request);
  }
  if (request.method==='POST' && url.pathname==='/api/travel/directions') {
    const input=await body(request,1024);
    try{return json(response,200,await routeLeg(input),request,{'cache-control':'no-store'});}
    catch(error){return json(response,error.httpStatus||502,{error:error.httpStatus?error.message:'连接道路服务失败，已保留站点示意。'},request);}
  }
  if(request.method==='GET'&&url.pathname==='/api/reference-rates'){
    try{return json(response,200,await referenceRates(),request,{'cache-control':'no-store'});}
    catch{return json(response,502,{error:'暂时无法获取参考汇率，可手动填写。'},request);}
  }
  if (request.method === "GET" && url.pathname === "/api/weather") {
    // 天气代理：CSP 不允许浏览器直连外部接口，这里由服务端向 Open-Meteo 取当月每日最高/最低温。
    const place = String(url.searchParams.get("place") || "").trim().slice(0, 40);
    const month = String(url.searchParams.get("month") || "").slice(0, 7);
    if (!place || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return json(response, 422, { error: "请提供城市与月份" }, request);
    try {
      return json(response, 200, await weatherForMonth(place, month), request);
    } catch (error) {
      return json(response, 502, { error: error.message || "天气服务暂时不可用" }, request);
    }
  }
  if (request.method === "GET" && url.pathname === "/api/daily-metrics") {
    const {dailyMetrics,healthSync,weatherSource}=await store.load();
    return json(response,200,{dailyMetrics,healthSync,weatherSource},request,{'cache-control':'no-store'});
  }
  if (request.method === "POST" && url.pathname === "/api/daily-metrics") {
    // 日历叠加层（天气/健康）按天合并：只改 dailyMetrics，不整本覆盖，避免和正在编辑的账本互相踩。
    const input = await body(request, 500_000);
    const patch = input && typeof input.metrics === "object" && input.metrics && !Array.isArray(input.metrics) ? input.metrics : null;
    if (!patch || Object.keys(patch).length > 4000) return json(response, 422, { error: "每日指标格式无效" }, request);
    const next = await store.update(current => {
      const merged = mergeDailyMetrics(current.dailyMetrics, patch);
      if (!Object.keys(merged).length) return current;
      const changes={dailyMetrics:merged};
      const days=Object.keys(patch).filter(validMetricDay).sort();
      if(days.length&&input.source==='xml')changes.healthSync={day:days.at(-1),source:'xml',at:new Date().toISOString()};
      if(days.length&&typeof input.place==='string'&&input.place.trim()&&days.every(day=>day.slice(0,7)===days[0].slice(0,7))){
        const place=input.place.trim().slice(0,40),month=days[0].slice(0,7);
        const previous=current.weatherSource;
        const months=previous?.months||{};
        for(const day of Object.keys(merged)){
          if(day.startsWith(month)&&months[month]?.place!==place){
            for(const key of ['tempLow','tempHigh','weatherCode'])if(!Object.hasOwn(patch[day]||{},key))delete merged[day][key];
          }
        }
        changes.weatherSource={place,months:{...months,[month]:{place,at:new Date().toISOString()}}};
      }
      return { ...current, ...changes };
    });
    return json(response, 200, publicState(next), request);
  }
  if (request.method === "PUT" && url.pathname === "/api/state") {
    const next = await body(request, RESTORE_LIMIT);
    if (!isValidState(next)) return json(response, 422, { error: "状态数据格式无效" }, request);
    if(next.attachmentArchive)return json(response,422,{error:'含附件的备份请通过备份与恢复页面导入'},request);
    const {chatCaptures,purchaseScreenshots,...ledger}=next;
    return json(response, 200, publicState(await store.update(current => {
      checkLedgerRevision(request,current);
      return {...ledger,chatCaptures:current.chatCaptures,purchaseScreenshots:current.purchaseScreenshots};
    })), request);
  }
  if (request.method === "POST" && url.pathname === "/api/log/restore") {
    const item = await body(request, 100_000);
    return json(response, 200, publicState(await store.update(current => restoreLog(current,item))), request);
  }
  if (request.method === "POST" && url.pathname === "/api/log") {
    const input = await body(request, 100_000);
    return json(response, 200, publicState(await store.update((current) => applyLog(current, input))), request);
  }
  if (request.method === "POST" && url.pathname === "/api/account") {
    const input = await body(request, 100_000);
    return json(response, 200, publicState(await store.update(current => {
      checkLedgerRevision(request,current);
      return applyAccount(current,input);
    })), request);
  }
  if(request.method==='POST'&&url.pathname==='/api/monthly-review'){
    const input=await body(request,30000);
    const next=await store.update(current=>{
      if(input.action==='confirm')return confirmMonthly(current,input);
      if(input.action!=='configure')throw new ValidationError('请选择有效的确认操作');
      const updated=saveMonthlyPlan(current,input);
      const settings=current.notificationSettings||{},attention=settings.attention||{};
      const categories=new Set(attention.categories||normalizeAttentionPolicy({}).categories);
      if(input.notify)categories.add('payday');else categories.delete('payday');
      const enabled=Boolean(input.notify||attention.enabled);
      const policy=normalizeAttentionPolicy({...(settings.attention?attention:{monthly:false,weekly:false,event:false}),enabled,
        enabledAt:attention.enabled?attention.enabledAt:new Date().toISOString(),
        categories:[...categories],payday:{day:input.day,time:input.time}});
      return {...updated,notificationSettings:{...settings,attention:policy}};
    });
    return json(response,200,publicState(next),request);
  }
  if (request.method === "POST" && url.pathname === "/api/record") {
    const input = await body(request, 2_500_000);
    return json(response, 200, publicState(await store.update(current => {
      checkLedgerRevision(request,current);
      return current.monthlyReview&&['payrollStatement','socialSecurity'].includes(input.recordType)
        ? saveReviewedRecord(current,input) : applyRecord(current,input);
    })), request);
  }
  // wx.request cannot reliably send PATCH or a DELETE body. Keep these two
  // POST actions on the same authenticated, snapshot-checked write path.
  const logAction = request.method === "POST" && /^\/api\/log\/([^/]+)\/(edit|remove)$/.exec(url.pathname);
  if (logAction || (["PATCH", "DELETE"].includes(request.method) && url.pathname.startsWith("/api/log/"))) {
    const id = decodeURIComponent(logAction ? logAction[1] : url.pathname.slice("/api/log/".length));
    const {expectedLog,...input} = await body(request, 100_000);
    if (logAction && !expectedLog) return json(response, 422, {error:"请先刷新要修改的流水"}, request);
    const deleting = request.method === "DELETE" || logAction?.[2] === "remove";
    return json(response, 200, publicState(await store.update(current => {
      checkLogSnapshot(current,id,expectedLog);
      return deleting ? removeLog(current,id) : updateLogMeta(current,id,input);
    })), request);
  }
  if (request.method === "POST" && url.pathname === "/api/reset") {
    const next = seededState();
    return json(response, 200, publicState(await store.update(current => {
      checkLedgerRevision(request,current);
      return {...next,chatCaptures:current.chatCaptures,purchaseScreenshots:current.purchaseScreenshots};
    })), request);
  }
  return json(response, 404, { error: "API 路径不存在" }, request);
}

/**
 * Security audit trail: every runtime persists events its own way (JSONL
 * file or erp_audit table); the console copy keeps server logs greppable.
 */
async function writeAudit(runtime, event, fields = {}) {
  const line = JSON.stringify({ at: new Date().toISOString(), event, ...fields });
  console.warn(`[audit] ${line}`);
  if (runtime.audit) await runtime.audit(event, fields);
}

function readSessionToken(request) {
  return parseCookies(request)[SESSION_COOKIE] || null;
}

async function authJSONBody(request, limit) {
  if (!String(request.headers["content-type"] || "").includes("application/json")) {
    throw Object.assign(new Error("请使用 application/json 请求体"), { statusCode: 415 });
  }
  return body(request, limit);
}

async function routeAuth(request, response, runtime, url, limiter, mfa, journal, env) {
  const action = url.pathname.slice("/api/auth/".length);
  function sessionProfile(user) {
    const profile = runtime.publicUser(user);
    if (profile.role === 'admin' && env.ERP_BOTLIST_URL && env.ERP_BOTLIST_URL !== 'off') {
      return {...profile, botListEnabled:true};
    }
    return profile;
  }
  if (action === "avatar") {
    const user = await runtime.verifySession(readSessionToken(request));
    if (!user) return json(response, 401, { error: "请先登录" }, request);
    const headers = { "cache-control": "private, no-store" };
    if (request.method === "GET") return json(response, 200, { avatar: await runtime.getAvatar(user.id) }, request, headers);
    if (request.method !== "PUT") return json(response, 405, { error: "请求方法不支持" }, request, { allow: "GET, PUT" });
    const input = await authJSONBody(request, 122_000);
    const avatar = validateAccountAvatar(input?.avatar);
    await runtime.updateAvatar(user.id, avatar);
    return json(response, 200, { avatar }, request, headers);
  }
  if (request.method === "GET" && action === "me") {
    const user = await runtime.verifySession(readSessionToken(request));
    return json(response, 200, { authenticated: Boolean(user), user: user ? sessionProfile(user) : null, registrationOpen: runtime.registrationEnabled === true, serverVersion: VERSION,
      storage: runtime.name, ...(user?{ledgerCapabilities:LEDGER_CAPABILITIES}:{}) }, request);
  }
  if (request.method === "POST" && (action === "register" || action === "login")) {
    const key = `${action}:${clientKey(request)}`;
    if (!limiter.check(key)) {
      await writeAudit(runtime, "rate_limited", { action, ip: clientKey(request) });
      return json(response, 429, { error: "尝试过于频繁，请稍后再试" }, request, { "retry-after": "900" });
    }
    const input = await authJSONBody(request, 10_000);
    let user;
    let previousLoginAt = null;
    try {
      if (action === "register") {
        user = await runtime.register({ username: input.username, password: input.password, displayName: input.displayName });
      } else {
        const result = await runtime.login({ username: input.username, password: input.password });
        user = result.user;
        previousLoginAt = result.previousLoginAt;
      }
    } catch (error) {
      if (action === "login" && (error.statusCode === 401 || error.statusCode === 403)) await writeAudit(runtime, error.statusCode === 403 ? "login_blocked" : "login_failed", { username: String(input.username || "").slice(0, 64) });
      throw error;
    }
    if (action === "login" && user.totpEnabled === true) {
      const mfaToken = mfa.issue(user.id, clientKey(request));
      await writeAudit(runtime, "mfa_challenge", { username: user.username, ip: clientKey(request) });
      return json(response, 200, { mfaRequired: true, mfaToken }, request);
    }
    limiter.reset(key);
    const token = await runtime.createSession(user.id, { userAgent: request.headers["user-agent"] });
    response.setHeader("set-cookie", sessionCookie(token, request));
    const userStore = await runtime.stateStoreFor(user);
    await writeAudit(runtime, action === "register" ? "registered" : "login", { username: user.username, ip: clientKey(request), ua: String(request.headers["user-agent"] || "").slice(0, 120) });
    return json(response, 200, { user: sessionProfile(user), state: publicState(await userStore.load()), previousLoginAt }, request);
  }
  if (request.method === "POST" && action === "mfa") {
    const input = await authJSONBody(request, 4_000);
    const challenge = mfa.challenges.get(String(input.mfaToken || ""));
    if (!challenge || challenge.expiresAt <= Date.now()) return json(response, 401, { error: "验证已过期，请重新登录" }, request);
    const user = await runtime.getAuthUser(challenge.userID);
    if (!user || user.disabled) { mfa.challenges.delete(String(input.mfaToken)); return json(response, 401, { error: "账户不可用" }, request); }
    const code = String(input.code || "").replace(/\s/g, "");
    const viaTotp = verifyTotp(user.totpSecret, code);
    const viaBackup = !viaTotp && /^[0-9A-F]{5}-[0-9A-F]{5}$/i.test(code) ? await runtime.consumeBackupCode(user.id, code) : false;
    if (!viaTotp && !viaBackup) {
      await writeAudit(runtime, "mfa_failed", { username: user.username, ip: clientKey(request) });
      return json(response, 401, { error: "验证码不正确" }, request);
    }
    mfa.challenges.delete(String(input.mfaToken));
    const token = await runtime.createSession(user.id, { userAgent: request.headers["user-agent"] });
    response.setHeader("set-cookie", sessionCookie(token, request));
    const userStore = await runtime.stateStoreFor(user);
    await writeAudit(runtime, "login", { username: user.username, mfa: viaTotp ? "totp" : "backup", ip: clientKey(request), ua: String(request.headers["user-agent"] || "").slice(0, 120) });
    return json(response, 200, { user: sessionProfile(user), state: publicState(await userStore.load()), previousLoginAt: user.lastLoginAt || null }, request);
  }
  if (request.method === "POST" && action === "totp/setup") {
    const user = await runtime.verifySession(readSessionToken(request));
    if (!user) return json(response, 401, { error: "请先登录" }, request);
    if (user.totpEnabled === true) return json(response, 400, { error: "两步验证已开启" }, request);
    const secret = generateTotpSecret();
    await runtime.updateTotp(user.id, { totpSecret: secret, totpEnabled: false });
    await writeAudit(runtime, "totp_setup", { username: user.username });
    return json(response, 200, { secret, otpauth: otpauthURL({ username: user.username, secret }) }, request);
  }
  if (request.method === "POST" && action === "totp/enable") {
    const user = await runtime.verifySession(readSessionToken(request));
    if (!user) return json(response, 401, { error: "请先登录" }, request);
    const full = await runtime.getAuthUser(user.id);
    if (full.totpEnabled === true) return json(response, 400, { error: "两步验证已开启" }, request);
    if (!full.totpSecret) return json(response, 400, { error: "请先生成密钥" }, request);
    const enableInput = await authJSONBody(request, 4_000);
    if (!verifyTotp(full.totpSecret, String(enableInput.code || ""))) return json(response, 422, { error: "验证码不正确，请确认认证器时间同步" }, request);
    const backupCodes = generateBackupCodes();
    await runtime.updateTotp(user.id, { totpEnabled: true, backupCodes: backupCodes.map(code => createHash("sha256").update(code).digest("hex")) });
    await writeAudit(runtime, "totp_enabled", { username: user.username });
    return json(response, 200, { backupCodes }, request);
  }
  if (request.method === "POST" && ["totp/disable","totp/renew"].includes(action)) {
    const user = await runtime.verifySession(readSessionToken(request));
    if (!user) return json(response, 401, { error: "请先登录" }, request);
    const full = await runtime.getAuthUser(user.id);
    if(!full?.totpEnabled||!full.totpSecret)return json(response,409,{error:"两步验证未开启"},request);
    if(!limiter.check("totp-change:"+user.id))return json(response,429,{error:"尝试次数过多，请稍后再试"},request);
    const input = await authJSONBody(request, 4_000);
    if (!verifyPassword(input.password || "", full.passwordHash)) return json(response, 401, { error: "密码不正确" }, request);
    if (!verifyTotp(full.totpSecret, String(input.code || ""))) return json(response, 422, { error: "验证码不正确" }, request);
    if(action==="totp/renew"){
      const backupCodes=generateBackupCodes();
      await runtime.updateTotp(user.id,{backupCodes:backupCodes.map(code=>createHash("sha256").update(code).digest("hex"))});
      await writeAudit(runtime,"totp_renewed",{username:user.username});
      return json(response,200,{backupCodes},request,{"cache-control":"private, no-store"});
    }
    await runtime.updateTotp(user.id, { totpEnabled: false, totpSecret: null, backupCodes: null });
    await writeAudit(runtime, "totp_disabled", { username: user.username });
    return json(response, 200, { ok: true }, request);
  }
  if (request.method === "GET" && action === "events") {
    const user = await runtime.verifySession(readSessionToken(request));
    if (!user) return json(response, 401, { error: "请先登录" }, request);
    // 分页：pageSize 5-50，默认 30（兼容旧客户端）；page 从 1 起。
    const onlyLogins=url.searchParams.get("scope")==="login";
    const all = (await runtime.readAudit(300)).filter(row => row.username === user.username&&(!onlyLogins||["login","login_failed","login_blocked","mfa_failed","registered"].includes(row.event)));
    const pageSize = Math.min(50, Math.max(5, Math.floor(Number(url.searchParams.get("pageSize"))) || 30));
    const pages = Math.max(1, Math.ceil(all.length / pageSize));
    const page = Math.min(pages, Math.max(1, Math.floor(Number(url.searchParams.get("page"))) || 1));
    const slice = all.slice((page - 1) * pageSize, page * pageSize);
    return json(response, 200, { events: slice.map(({ at, event, ip, ua, mfa }) => ({ at, event, ip, ua, mfa })), page, pages, pageSize, total: all.length }, request);
  }
  if (request.method === "POST" && action === "logout") {
    await runtime.destroySession(readSessionToken(request));
    response.setHeader("set-cookie", clearedSessionCookie());
    return json(response, 200, { ok: true }, request);
  }
  if (request.method === "PATCH" && action === "profile") {
    const user = await runtime.verifySession(readSessionToken(request));
    if (!user) return json(response, 401, { error: "请先登录" }, request);
    const input = await authJSONBody(request, 10_000);
    const updated = await runtime.updateProfile(user.id, input.displayName);
    await writeAudit(runtime, "profile_updated", { username: updated.username });
    return json(response, 200, { user: updated }, request);
  }
  if (request.method === "DELETE" && action === "account") {
    const user = await runtime.verifySession(readSessionToken(request));
    if (!user) return json(response, 401, { error: "请先登录" }, request);
    const input = await authJSONBody(request, 10_000);
    await runtime.deleteAccount(user.id, input.password);
    journal.forget(user.id);runtime.cloudForget?.(user.id);runtime.companion?.store.erase(user.id);
    response.setHeader("set-cookie", clearedSessionCookie());
    await writeAudit(runtime, "account_deleted", { username: user.username });
    return json(response, 200, { ok: true }, request);
  }
  if (request.method === "PUT" && action === "password") {
    const user = await runtime.verifySession(readSessionToken(request));
    if (!user) return json(response, 401, { error: "请先登录" }, request);
    const input = await authJSONBody(request, 10_000);
    await runtime.changePassword(user, input.currentPassword, input.newPassword);
    // A new password must not leave stolen sessions on other devices alive.
    const token = readSessionToken(request);
    await runtime.destroyUserSessions(user.id, token ? hashToken(token) : null);
    await writeAudit(runtime, "password_changed", { username: user.username });
    return json(response, 200, { ok: true }, request);
  }
  return json(response, 404, { error: "API 路径不存在" }, request);
}

async function routeSessions(request, response, runtime, url) {
  const user = await runtime.verifySession(readSessionToken(request));
  if (!user) return json(response, 401, { error: "请先登录" }, request);
  const currentHash = hashToken(readSessionToken(request) || "");
  if (request.method === "POST" && url.pathname === "/api/auth/sessions/revoke-others") {
    await runtime.destroyUserSessions(user.id, currentHash);
    await writeAudit(runtime, "sessions_revoked", { username: user.username });
    return json(response, 200, { ok: true }, request);
  }
  if (request.method === "GET" && url.pathname === "/api/auth/sessions") {
    const [all,full]=await Promise.all([runtime.listSessions(user.id),runtime.getAuthUser(user.id)]);
    const sessions=all.filter(item=>Date.parse(item.expiresAt)>Date.now()).map(item=>({...item,current:currentHash.startsWith(item.id)}));
    return json(response,200,{sessions,totpEnabled:full?.totpEnabled===true,
      backupCodesRemaining:full?.totpEnabled&&Array.isArray(full.backupCodes)?full.backupCodes.length:0},request,{"cache-control":"private, no-store"});
  }
  if (request.method === "DELETE" && url.pathname.startsWith("/api/auth/sessions/")) {
    const sessionID = decodeURIComponent(url.pathname.slice("/api/auth/sessions/".length));
    if(!/^[a-zA-Z0-9+/]{12}$/.test(sessionID)||currentHash.startsWith(sessionID))return json(response,400,{error:"请选择其他有效会话"},request);
    const revoked = await runtime.revokeSession(user.id, sessionID);
    if (!revoked) return json(response, 404, { error: "会话不存在或已失效" }, request);
    await writeAudit(runtime, "session_revoked", { username: user.username });
    return json(response, 200, { ok: true }, request);
  }
  return json(response, 404, { error: "API 路径不存在" }, request);
}

/**
 * 运行状态：给「设置 · 运行状态」用的一次性快照。
 *
 * 为什么要单独一个接口而不是塞进 /api/health：health 是**公开**接口（容器健康检查、
 * 未登录首页都要能用），监听地址与主机名属于网络拓扑细节，不该对匿名访问者可见；
 * 而这个面板要的是「我现在连的是哪台机器、它还连着几台设备」。
 *
 * 监听地址取 request.socket.localAddress/localPort —— 这是内核实际接受的本地端点
 * （HOST=0.0.0.0 时它会是真实网卡 IP），比回读环境变量准确。
 */
async function routeRuntime(request, response, runtime) {
  const user = await runtime.verifySession(readSessionToken(request));
  if (!user) return json(response, 401, { error: "请先登录" }, request);
  if (request.method !== "GET" && request.method !== "HEAD") {
    return json(response, 405, { error: "请求方法不支持" }, request, { allow: "GET, HEAD" });
  }
  const currentHash = hashToken(readSessionToken(request) || "");
  const sessions = await runtime.listSessions(user.id);
  const socket = request.socket || {};
  const uptimeSeconds = Math.round(process.uptime());
  return json(response, 200, {
    listen: {
      address: socket.localAddress || "",
      port: socket.localPort || null,
      family: socket.localFamily || "",
    },
    hostname: osHostname(),
    os: `${osType()} ${osRelease()}`,
    storage: runtime.name,
    version: VERSION,
    node: process.version,
    platform: `${process.platform}/${process.arch}`,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    uptimeSeconds,
    startedAt: new Date(Date.now() - uptimeSeconds * 1000).toISOString(),
    serverTime: new Date().toISOString(),
    sessionCookieName: SESSION_COOKIE,
    sessions: {
      count: sessions.length,
      currentUser: user.username,
      displayName: user.displayName || user.username,
      // 本设备置顶，其余按登录时间倒序：一眼看到「我现在用的是哪个」。
      list: sessions
        .map((item) => ({
          id: item.id,
          createdAt: item.createdAt || null,
          expiresAt: item.expiresAt || null,
          userAgent: item.userAgent || "",
          current: currentHash.startsWith(item.id),
        }))
        .sort((a, b) => Number(b.current) - Number(a.current) || String(b.createdAt || "").localeCompare(String(a.createdAt || ""))),
    },
  }, request);
}

// Undo is a narrow inverse operation on the latest unchanged statement batch.
// Unrelated records are never restored from a browser snapshot.
function statementRevision(state) {
  const {statementUndo, ...ledger} = state;
  const sorted = (_,v) => v && typeof v==='object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])) : v;
  return createHash('sha256').update(JSON.stringify(ledger,sorted)).digest('hex');
}

function applyStatementBatch(current,rows,user,{accountID,batch=true,preserve=false}={}){
  const {state:next,...stats}=importStatementRows(current,rows,accountID,{batch,preserve});
  if(!batch||!stats.applied&&!stats.matched)return {next,stats};
  const existing=new Set((current.games||[]).map(g=>g.id));
  const normalized=upgradeState(next);
  normalized.statementUndo={id:next.statementBatches[0].id,user:user.id,revision:statementRevision(normalized),
    newGames:normalized.games.filter(g=>!existing.has(g.id)).map(g=>g.id)};
  return {next:normalized,stats};
}

function checkLedgerContext(request,user){
  const expected=request.headers['x-ledger-context'];
  if(expected!==undefined&&expected!==ledgerContext(user))
    throw Object.assign(new ValidationError('当前账本已切换，请刷新后重新核对'),{statusCode:409});
}

async function routeImport(request, response, runtime) {
  const user = await runtime.verifySession(readSessionToken(request));
  if (!user) return json(response,401,{error:"请先登录"},request);
  checkLedgerContext(request,user);
  if(user.sharedRole==='read')return json(response,403,{error:'共享账本只读权限'},request);
  if(request.method!=='POST')return json(response,405,{error:'请用 POST 提交账单'},request,{allow:'POST'});
  if(!String(request.headers['content-type']||'').includes('application/json'))return json(response,415,{error:'请使用 JSON 请求体'},request);
  const input=await body(request,12_000_000);
  const userStore=await runtime.stateStoreFor(user);
  if(input?.action==='undo'){
    const next=await userStore.update(current=>{
      const last=current.statementBatches?.[0],undo=current.statementUndo;
      if(!last||last.undoneAt||last.id!==input.batchID||undo?.id!==last.id||undo.user!==user.id||
          undo.revision!==statementRevision(current))throw new ValidationError('账本已变更，或当前账号不是本次操作人，无法安全撤销。请刷新后在账本逐笔核对。');
      const items=current.logs.filter(r=>r.statementBatch===last.id);
      if(items.length!==last.applied+last.adjustments||items.some(r=>!['income','expense','balanceAdjustment'].includes(r.kind)))throw new ValidationError('批次已发生变化，无法撤销');
      const removed=new Set(items.map(r=>r.id)),games=new Set(undo.newGames);
      if(current.logs.filter(r=>r.statementReceipt?.batchID===last.id).length!==(last.matched||0))
        throw new ValidationError('账单关联已变化，无法安全撤销');
      const {statementUndo,...rest}=undoStatementLinks(current,last.id);
      return {...rest,logs:rest.logs.filter(r=>!removed.has(r.id)),
        games:(current.games||[]).filter(g=>!games.has(g.id)),
        gameCosts:(current.gameCosts||[]).filter(c=>!removed.has(c.logID)),
        statementBatches:[{...last,undoneAt:new Date().toISOString()},...current.statementBatches.slice(1)]};
    });
    await writeAudit(runtime,'statement_undone',{username:user.username,detail:'removed '+next.statementBatches[0].applied});
    return json(response,200,{state:publicState(next)},request);
  }
  const rows=Array.isArray(input?.rows)?input.rows:[];
  const batch=input?.batch===true,limit=batch?12000:2000;
  if(!rows.length)return json(response,422,{error:'没有可导入的账单行'},request);
  if(rows.length>limit)return json(response,413,{error:'单次最多导入 '+limit+' 行，请按月份分批处理'},request);
  let stats;
  const nextState=await userStore.update(current=>{
    checkLedgerRevision(request,current);
    const outcome=applyStatementBatch(current,rows,user,{accountID:input.accountID,batch,preserve:input.preserve===true});
    stats=outcome.stats;
    return outcome.next;
  });
  await writeAudit(runtime,'statement_imported',{username:user.username,detail:'applied '+stats.applied+' matched '+stats.matched+' skipped '+stats.skipped+' failed '+stats.failed.length});
  return json(response,200,{state:publicState(nextState),...stats},request);
}

async function requireAdmin(request, runtime) {
  const user = await runtime.verifySession(readSessionToken(request));
  if (!user) return { status: 401, error: "请先登录" };
  if (user.role !== "admin") return { status: 403, error: "需要管理员权限" };
  return { user };
}

async function routeAdmin(request, response, runtime, url, journal, storage, drain, requestRestart) {
  const guard = await requireAdmin(request, runtime);
  if (guard.error) return json(response, guard.status, { error: guard.error }, request);
  const admin = guard.user;
  const segments = url.pathname.slice("/api/admin/".length).split("/").filter(Boolean);

  if(segments[0]==="storage"){
    const headers={"cache-control":"no-store"};
    if(request.method==="GET"&&!segments[1])return json(response,200,await storage.info(),request,headers);
    if(request.method!=="POST"||segments.length!==2)return json(response,404,{error:"存储操作不存在"},request);
    const input=await authJSONBody(request,20000);
    const action=segments[1];
    if(action==="test")return json(response,200,await storage.test(input),request,headers);
    if(action==="prepare")return json(response,200,await storage.prepare(input),request,headers);
    if(action==="preview")return json(response,200,await storage.preview(admin.id,input),request,headers);
    if(['replicate','sync','schedule'].includes(action)){
      const result=action==='replicate'?await storage.replicate(admin.id,input):
        action==='schedule'?await storage.schedule(input):await storage.sync();
      await writeAudit(runtime,"storage_"+action,{by:admin.username});
      return json(response,200,result,request,headers);
    }
    if(action==="switch"){
      const result=await storage.migrate(admin.id,input,drain);
      await writeAudit(runtime,"storage_backend_switched",{from:result.migration.from,to:result.backend,by:admin.username});
      json(response,200,{...result,restarting:Boolean(requestRestart)},request,headers);
      requestRestart?.();
      return;
    }
    return json(response,404,{error:"存储操作不存在"},request);
  }
  if (request.method === "GET" && segments[0] === "users" && !segments[1]) {
    return json(response, 200, { users: await runtime.adminListUsers() }, request);
  }
  if (request.method === "PATCH" && segments[0] === "users" && segments[1] && !segments[2]) {
    const input = await authJSONBody(request, 10_000);
    if (segments[1] === admin.id && (input.disabled === true || input.role === "member")) {
      return json(response, 422, { error: "不能降级或禁用当前登录的管理员" }, request);
    }
    const updated = await runtime.adminUpdateUser(segments[1], input);
    await writeAudit(runtime, "admin_user_updated", { username: updated.username, by: admin.username });
    return json(response, 200, { user: updated }, request);
  }
  // 用户详情：会话、最近事件与账本规模，供管理页抽屉使用。
  if (request.method === "GET" && segments[0] === "users" && segments[2] === "detail") {
    const target = (await runtime.adminListUsers()).find((item) => item.id === segments[1]);
    if (!target) return json(response, 404, { error: "用户不存在" }, request);
    const sessions = await runtime.listSessions(target.id);
    const events = (await runtime.readAudit(500)).filter((item) => item.username === target.username || item.by === target.username || item.userId === target.id).slice(0, 12);
    let ledger = { logs: 0, accounts: 0, items: 0 };
    if (target.ledgerSize) {
      const store = await runtime.stateStoreFor(target);
      const snapshot = await store.load();
      ledger = {
        logs: Array.isArray(snapshot.logs) ? snapshot.logs.length : 0,
        accounts: Array.isArray(snapshot.accounts) ? snapshot.accounts.length : 0,
        items: Array.isArray(snapshot.possessions) ? snapshot.possessions.length : 0,
      };
    }
    return json(response, 200, {
      user: target,
      sessions: sessions.map((item) => ({ id: item.id, createdAt: item.createdAt, expiresAt: item.expiresAt, userAgent: item.userAgent })),
      events,
      ledger,
    }, request);
  }
  // 管理员强制下线：把某个用户的全部会话作废（不改密码）。
  if (request.method === "POST" && segments[0] === "users" && segments[2] === "revoke-sessions") {
    const username = (await runtime.getAuthUser(segments[1]))?.username;
    await runtime.destroyUserSessions(segments[1], null);
    await writeAudit(runtime, "admin_sessions_revoked", { by: admin.username, username, userId: segments[1] });
    return json(response, 200, { ok: true }, request);
  }
  if (request.method === "POST" && segments[0] === "users" && segments[2] === "reset-password") {
    const username = (await runtime.getAuthUser(segments[1]))?.username;
    const result = await runtime.adminResetPassword(segments[1]);
    await writeAudit(runtime, "admin_password_reset", { by: admin.username, username, userId: segments[1] });
    return json(response, 200, result, request);
  }
  if (request.method === "DELETE" && segments[0] === "users" && segments[1] && !segments[2]) {
    if (segments[1] === admin.id) return json(response, 422, { error: "不能删除当前登录的管理员" }, request);
    const username = (await runtime.getAuthUser(segments[1]))?.username;
    await runtime.adminDeleteUser(segments[1]);
    journal.forget(segments[1]);runtime.cloudForget?.(segments[1]);runtime.companion?.store.erase(segments[1]);
    await writeAudit(runtime, "admin_user_deleted", { by: admin.username, username, userId: segments[1] });
    return json(response, 200, { ok: true }, request);
  }
  if (request.method === "POST" && segments[0] === "users" && segments[2] === "copy-ledger") {
    const targetID = segments[1];
    const sourceState = await runtime.stateStoreFor(admin);
    // Source is the admin's own ledger unless ?from=<userID> given.
    const fromID = url.searchParams.get("from") || admin.id;
    const fromStore = await runtime.stateStoreFor({ id: fromID });
    const ledger = await fromStore.load();
    const targetStore = await runtime.stateStoreFor({ id: targetID });
    const copied = await targetStore.update(() => ledger);
    await writeAudit(runtime, "admin_ledger_copied", { by: admin.username, detail: `to user ${targetID.slice(0, 8)} from ${fromID.slice(0, 8)}` });
    return json(response, 200, { state: publicState(copied) }, request);
  }
  if (request.method === "GET" && segments[0] === "audit") {
    const limit = Math.min(500, Math.max(1, Number(url.searchParams.get("limit")) || 100));
    const offset = Math.max(0, Number(url.searchParams.get("offset")) || 0);
    const eventFilter = url.searchParams.get("event") || "";
    const userFilter = (url.searchParams.get("user") || "").toLowerCase();
    // 要分页就得先拿到「筛选后的总数」，所以多读一批再切窗口；个人规模下 5000 条足够。
    let events = await runtime.readAudit(Math.max(5000, offset + limit * 2));
    const exact = url.searchParams.get("exact") === "1";
    if (eventFilter) events = events.filter(item => exact ? item.event === eventFilter : String(item.event || "").includes(eventFilter));
    if (userFilter) events = events.filter(item => [item.username, item.by].some(name => String(name || "").toLowerCase().includes(userFilter)));
    if (url.searchParams.get("format") === "csv") {
      const csv = ["时间,事件,用户,详情", ...events.map((item) => [item.at, item.event, item.username || "", item.detail || item.ip || ""].map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))].join("\n");
      response.writeHead(200, { ...SECURITY_HEADERS, "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="audit.csv"` });
      return response.end(`\uFEFF${csv}`);
    }
    return json(response, 200, { events: events.slice(offset, offset + limit), total: events.length, limit, offset }, request);
  }
  if (request.method === "GET" && segments[0] === "ledger-audit") {
    const report = { users: {}, generatedAt: new Date().toISOString() };
    const seenLedgers = new Set();
    for (const user of await runtime.adminListUsers()) {
      if (user.disabled || user.sharedRole === "read") continue;
      const ledgerID = user.sharedLedger ? "shared" : user.id;
      if (seenLedgers.has(ledgerID)) continue;
      seenLedgers.add(ledgerID);
      const userID = user.id;
      const store = await runtime.stateStoreFor(user);
      const state = await store.load();
      const audit = ledgerAuditReport(state);
      report.users[userID.slice(0, 8)] = { issues: audit.issues.filter((item) => item.id !== "all-clear").length, detail: audit.issues };
    }
    return json(response, 200, report, request);
  }
  if (request.method === "GET" && segments[0] === "stats") {
    const payload = await runtime.stats();
    payload.uptimeSeconds = Math.round(process.uptime());
    payload.automationFailures = runtime.automationFailures || 0;
    payload.lastAutomationAt = runtime.lastAutomationAt || null;
    return json(response, 200, payload, request);
  }
  return json(response, 404, { error: "API 路径不存在" }, request);
}

async function routeSnapshotBackfill(request, response, runtime) {
  const user = await runtime.verifySession(readSessionToken(request));
  if (!user) return json(response, 401, { error: "请先登录" }, request);
  const userStore = await runtime.stateStoreFor(user);
  const state = await userStore.load();
  if (!state.logs.length) return json(response, 422, { error: "账本还没有流水可回填" }, request);
  const dates = state.logs.map((item) => Date.parse(item.occurredAt)).filter((time) => Number.isFinite(time));
  const earliest = new Date(Math.min(...dates));
  const startMonth = new Date(earliest.getFullYear(), earliest.getMonth(), 1);
  const lastMonth = new Date();
  lastMonth.setDate(0); // backfill up to the previous month; today is covered by the daily snapshot
  let filled = 0;
  for (let cursor = new Date(startMonth); cursor <= lastMonth; cursor.setMonth(cursor.getMonth() + 1)) {
    const monthEnd = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0, 23, 59, 59, 999);
    const summary = totals(state, monthEnd);
    await runtime.upsertSnapshot(user.id, {
      day: monthEnd.toISOString().slice(0, 10),
      netWorth: summary.trueNetWorth,
      assets: summary.liquidAssets + summary.restrictedAssets + summary.fixedAssets,
      liabilities: summary.totalLiabilities,
    });
    filled += 1;
  }
  const snapshots = await runtime.readSnapshots(user.id);
  await writeAudit(runtime, "snapshot_backfilled", { username: user.username, detail: `${filled} months` });
  return json(response, 200, { snapshots: snapshots.slice(-365), filled }, request);
}

const ATTACHMENT_LIMIT = 400_000;

const ARCHIVE_LIMIT=256*1024*1024;
async function routeBackup({request,response,user,store,runtime,storage,url,drain}){
  const endpoint=url.pathname.slice('/api/backup/'.length);
  const headers={...SECURITY_HEADERS,'cache-control':'private, no-store','cross-origin-resource-policy':'same-origin'};
  const origin=request.headers.origin;
  if((origin&&origin.split('//')[1]!==request.headers.host)||request.headers['sec-fetch-site']==='cross-site')
    return json(response,403,{error:'请从当前站点操作'},request);
  if(request.method==='GET'){
    const state=await store.load();
    if(endpoint==='status'){
      const stats=fileStats(collectFiles(runtime.directory,userCore(user,state),{statsOnly:true}));
      return json(response,200,{...stats,limit:ARCHIVE_LIMIT},request,headers);
    }
    if(endpoint==='full'||endpoint==='replica'){
      const replica=endpoint==='replica';
      if(replica&&user.role!=='admin')return json(response,403,{error:'仅管理员可读取副本'},request);
      const saved=replica?await storage.replica(user):null;
      const archive=saved?.archive||archiveFor(runtime.directory,user,state);
      const content=portableBackup(saved?.state||state,archive,saved?.at);
      if(Buffer.byteLength(content)>ARCHIVE_LIMIT)throw Object.assign(Error('完整备份超过 256 MB，请使用服务器目录备份或 MySQL 同步'),{statusCode:413});
      response.writeHead(200,{...headers,'content-type':'application/json; charset=utf-8',
        'content-disposition':'attachment; filename="jiadice-'+(replica?'mysql':'full')+'-'+financeDay()+'.json"',
        'x-ledger-revision':statePayload(state).revision,'content-length':Buffer.byteLength(content)});
      return response.end(content);
    }
  }
  if(request.method!=='POST'||endpoint!=='restore')return json(response,404,{error:'备份操作不存在'},request);
  const onlyFiles=url.searchParams.get('mode')==='files';
  if(!request.headers['x-ledger-revision'])return json(response,409,{error:'请先核对当前账本'},request);
  const raw=await body(request,ARCHIVE_LIMIT);
  const {attachmentArchive,...backup}=raw;
  if(!attachmentArchive||attachmentArchive.ledgerHash!==sha(JSON.stringify(backup)))
    return json(response,422,{error:'备份账本校验失败，未更改任何数据'},request);
  let data;
  try{data=backupData(backup);}catch(error){return json(response,422,{error:error.message},request);}
  if(runtime.storageChanging)return json(response,409,{error:'已有恢复操作正在进行'},request);
  runtime.storageChanging=true;
  try{
    await drain();
    const current=await store.load();
    checkLedgerRevision(request,current);
    const target=onlyFiles?current:{...data,chatCaptures:current.chatCaptures,purchaseScreenshots:current.purchaseScreenshots,
      notificationSettings:current.notificationSettings};
    const result=openArchive(attachmentArchive,user,target,onlyFiles);
    let saved=current;
    try{
      const added=await installFiles(runtime.directory,result.rows,async()=>{
        if(!onlyFiles)saved=await store.update(live=>{
          checkLedgerRevision(request,live);
          return result.state;
        });
      });
      response.setHeader('x-files-added',String(added));
      response.setHeader('x-files-skipped',String(result.skipped));
    }catch(error){
      if(saved!==current)await store.update(()=>current);
      throw error;
    }
    await writeAudit(runtime,onlyFiles?'backup_files_restored':'backup_restored',{username:user.username});
    return json(response,200,publicState(saved),request,headers);
  }finally{runtime.storageChanging=false;}
}

async function routeAttachment(request, response, runtime, url) {
  const user = await runtime.verifySession(readSessionToken(request));
  if (!user) return json(response, 401, { error: "请先登录" }, request);
  const logID = decodeURIComponent(url.pathname.slice("/api/attachment/".length).split("/")[0]);
  if(user.sharedRole==='read'&&request.method!=='GET')return json(response,403,{error:'共享账本只读权限'},request);
  if (!receiptName(logID+'.1234567890123.png',logID)) return json(response, 422, { error: "缺少日志 ID" }, request);
  const userStore = await runtime.stateStoreFor(user);
  const state = await userStore.load();
  if (!state.logs.some((item) => item.id === logID)) return json(response, 404, { error: "日志不存在" }, request);
  const dir = runtime.directory ? join(runtime.directory, `attachments-${user.sharedLedger === true ? "shared" : user.id}`) : null;
  if (request.method === "GET" && url.pathname.includes("/view/")) {
    const file = decodeURIComponent(url.pathname.slice(`/api/attachment/${encodeURIComponent(logID)}/view/`.length));
    if (!dir || !receiptName(file,logID)) return json(response, 404, { error: "附件不存在" }, request);
    try {
      const content = await readFile(join(dir, file));
      response.writeHead(200, { ...SECURITY_HEADERS, "content-type": file.endsWith(".png") ? "image/png" : "image/jpeg", "cache-control": "private, max-age=86400" });
      return response.end(content);
    } catch (_) {
      return json(response, 404, { error: "附件不存在" }, request);
    }
  }
  if (request.method === "GET") {
    try {
      const list=(await readdir(dir)).filter(name=>receiptName(name,logID));
      return json(response, 200, { attachments: list.map((name) => ({ name, url: `/api/attachment/${encodeURIComponent(logID)}/view/${encodeURIComponent(name)}` })) }, request);
    } catch (_) {
      return json(response, 200, { attachments: [] }, request);
    }
  }
  if (request.method === "POST") {
    // The JSON envelope carries Base64. Enforce the 400 KB limit on decoded bytes below.
    const input = await body(request, Math.ceil(ATTACHMENT_LIMIT / 3) * 4 + 1024);
    const dataURL = String(input.data || "");
    const match = dataURL.match(/^data:image\/(png|jpeg);base64,(.+)$/);
    if (!match) return json(response, 422, { error: "仅支持 PNG/JPEG 图片（base64 dataURL）" }, request);
    const buffer = Buffer.from(match[2], "base64");
    if (buffer.length > ATTACHMENT_LIMIT) return json(response, 413, { error: "图片超过 400KB，请压缩后再上传" }, request);
    if (!dir) return json(response, 501, { error: "当前存储模式不支持附件" }, request);
    await mkdir(dir, { recursive: true });
    const name = `${logID}.${Date.now()}.${match[1]}`;
    await writeFile(join(dir, name), buffer);
    await writeAudit(runtime, "attachment_added", { username: user.username });
    return json(response, 200, { name, url: `/api/attachment/${encodeURIComponent(logID)}/view/${encodeURIComponent(name)}` }, request);
  }
  if (request.method === "DELETE") {
    const file = decodeURIComponent(url.pathname.slice(`/api/attachment/${encodeURIComponent(logID)}/delete/`.length));
    if(!receiptName(file,logID))return json(response,404,{error:"附件不存在"},request);
    if (dir) { try { await unlink(join(dir, file)); } catch (_) { /* already gone */ } }
    return json(response, 200, { ok: true }, request);
  }
  return json(response, 405, { error: "请求方法不支持" }, request);
}

async function routePush(request, response, runtime, url) {
  const user = await runtime.verifySession(readSessionToken(request));
  if (!user) return json(response, 401, { error: "请先登录" }, request);
  const action = url.pathname.slice("/api/push/".length);
  if (request.method === "GET" && action === "key") {
    const keys = await runtime.getVAPIDKeys();
    return json(response, 200, { publicKey: keys.publicKey }, request);
  }
  if (request.method === "POST" && action === "subscribe") {
    const input = await authJSONBody(request, 20_000);
    const subscription = input.subscription;
    if (!subscription?.endpoint || !subscription.keys?.p256dh || !subscription.keys?.auth) {
      return json(response, 422, { error: "推送订阅数据不完整" }, request);
    }
    await runtime.savePushSubscription(user.id, subscription);
    await writeAudit(runtime, "push_subscribed", { username: user.username });
    return json(response, 200, { ok: true }, request);
  }
  if (request.method === "POST" && action === "unsubscribe") {
    const input = await authJSONBody(request, 20_000);
    if (input.endpoint) await runtime.removePushSubscription(user.id, input.endpoint);
    return json(response, 200, { ok: true }, request);
  }
  return json(response, 404, { error: "API 路径不存在" }, request);
}

async function routeSnapshot(request, response, runtime) {
  const user = await runtime.verifySession(readSessionToken(request));
  if (!user) return json(response, 401, { error: "请先登录" }, request);
  const userStore = await runtime.stateStoreFor(user);
  const state = await userStore.load();
  const reference = new Date();
  const summary = totals(state,reference);
  const day = financeDay(reference);
  const snapshots = await runtime.upsertSnapshot(user.id, {
    day,
    netWorth: summary.trueNetWorth,
    assets: summary.liquidAssets + summary.restrictedAssets + summary.fixedAssets,
    liabilities: summary.totalLiabilities,
  });
  return json(response, 200, { snapshots: snapshots.slice(-365), today: day }, request);
}

/**
 * Server-side automation: daily net-worth snapshots, auto-triggered
 * commitments and fresh red prompts pushed to subscribed browsers.
 */
let lastAutoBackupDay = "";
// 每个账本各自记录「今天导出过没有」：原来是一个全局字符串，多用户实例下
// 只有当天第一个遍历到的账本会被导出，其余用户静默跳过；
// 文件名也不带身份，修掉标志位后还会互相覆盖。
const autoExportDays = new Map();

// 导出给测试直接调用：它只依赖 { directory } 与 store.load()，没有别的副作用。
export async function autoExportOnce(runtime, userStore, ledgerID, day, user={id:ledgerID}) {
  if (typeof runtime.directory !== "string") return;
  const key = String(ledgerID || "default").replace(/[^a-zA-Z0-9_-]/g, "");
  const stamp=runtime.directory+"/"+key;
  if (!key || autoExportDays.get(stamp) === day) return;
  autoExportDays.set(stamp, day);
  try {
    const state = await userStore.load();
    const { mkdir, writeFile,rename } = await import("node:fs/promises");
    const exportDir = join(runtime.directory, "exports");
    await mkdir(exportDir, { recursive: true });
    const filename=join(exportDir,'state-'+key+'-'+day+'.json');
    const content=portableBackup(state,archiveFor(runtime.directory,user,state));
    await writeFile(filename+'.tmp',content,{mode:0o600});
    await rename(filename+'.tmp',filename);
    // 只清理本账本自己的历史文件，keep 7 份
    const names = (await readdir(exportDir)).filter((name) => name.startsWith(`state-${key}-`)).sort().reverse();
    for (const name of names.slice(7)) {
      try { await unlink(join(exportDir, name)); } catch (_) { /* best effort */ }
    }
  } catch (_) {autoExportDays.delete(stamp);console.warn('[backup] 完整备份未完成，稍后重试');}
}

async function autoBackupOnce(runtime, day) {
  // A test worker may exercise a scheduler tick, never archive a workspace.
  if (process.env.NODE_TEST_CONTEXT || lastAutoBackupDay === day || process.platform === "win32" || typeof runtime.directory !== "string") return;
  lastAutoBackupDay = day;
  try {
    const { execFile } = await import("node:child_process");
    const { readdir, unlink } = await import("node:fs/promises");
    const backupsDir = join(ROOT, "backups");
    await mkdir(backupsDir, { recursive: true });
    const archive = join(backupsDir, `erp-auto-${day}.tar.gz`);
    await new Promise((resolve) => {
      execFile("tar", ["-czf", archive, "-C", ".", runtime.directory], async (error) => {
        if (error) console.warn(`[backup] 自动备份失败: ${error.message}`);
        else {
          console.log(`[backup] 自动备份完成: ${archive}`);
          // R202: sidecar checksum so restores can verify integrity.
          try {
            const { createHash } = await import("node:crypto");
            const { readFile: readFileAsync, writeFile: writeFileAsync } = await import("node:fs/promises");
            const digest = createHash("sha256").update(await readFileAsync(archive)).digest("hex");
            await writeFileAsync(`${archive}.sha256`, `${digest}  ${archive.split("/").pop()}\n`, "utf8");
          } catch (_) { /* checksum best effort */ }
        }
        resolve();
      });
    });
    const names = (await readdir(backupsDir)).filter((name) => name.startsWith("erp-auto-")).sort().reverse();
    for (const name of names.slice(14)) {
      try { await unlink(join(backupsDir, name)); } catch (_) { /* best effort */ }
    }
  } catch (_) { /* backup is best effort and must never break automation */ }
}

let lastSessionPurgeDay = "";

export async function runAutomation(runtime,{reference=new Date(),fetchImpl=fetch,dingtalk}={}) {
  if(runtime.automationRunning||runtime.storageChanging)return;runtime.automationRunning=true;
  try {
  runtime.lastAutomationAt = new Date().toISOString();
  // 账号自动同步：复用同一个自动化循环，10 分钟内最多跑一次，具体是否拉到由账号自己的 intervalHours 决定。
  if (Date.now() - (runtime.lastAccountSyncAt || 0) > 10 * 60_000) {
    runtime.lastAccountSyncAt = Date.now();
    try { await autoSyncAccounts(runtime); } catch (_) { /* 账号同步失败不阻塞其他自动化 */ }
  }
  const day = financeDay(reference);
  if (lastSessionPurgeDay !== day && typeof runtime.purgeExpiredSessions === "function") {
    lastSessionPurgeDay = day;
    try { await runtime.purgeExpiredSessions(); } catch (_) { /* best effort */ }
  }
  let users;
  if(Array.isArray(runtime.users))users=runtime.users.filter(u=>!u.disabled&&u.sharedRole!=='read');
  else {const [rows]=await runtime.pool.execute('SELECT id,shared_ledger,shared_role FROM erp_user WHERE disabled=0');users=rows.filter(r=>r.shared_role!=='read').map(r=>({id:r.id,sharedLedger:Boolean(r.shared_ledger)}));}
  const seenLedgers=new Set();
  for(const user of users){
    const ledgerID=user.sharedLedger?'shared':user.id;if(seenLedgers.has(ledgerID))continue;seenLedgers.add(ledgerID);
    const userID=user.id;
    try {
      const userStore = await runtime.stateStoreFor(user);
      // 1) Commitments flagged as auto-trigger fall due.
      const current = await userStore.load();
      for (const trigger of dueCommitmentTriggers(current,reference)) {
        try { await userStore.update(state => {
          const due=dueCommitmentTriggers(state,reference).some(t=>t.commitmentID===trigger.commitmentID&&t.occurredAt===trigger.occurredAt);
          return due?applyLog(state,{kind:"commitmentTrigger",...trigger}):state;
        }); }
        catch (_) { /* duplicate or invalid: skip this round */ }
      }
      // The store serializes manual confirmations and scheduled ones. Re-read
      // inside the transaction so a late click never creates a second entry.
      try{
        if(current.monthlyReview?.enabled&&current.monthlyReview.delayDays&&reviewQueue(current,reference).some(r=>!r.issue&&r.deadline<=reference.toISOString()))
          await userStore.update(live=>autoConfirmMonthly(live,reference));
      }catch{runtime.automationFailures=(runtime.automationFailures||0)+1;}
      // 2) Daily net-worth snapshot (idempotent per day).
      const state = await userStore.load();
      const summary = totals(state,reference);
      await runtime.upsertSnapshot(userID, {
        day,
        netWorth: summary.trueNetWorth,
        assets: summary.liquidAssets + summary.restrictedAssets + summary.fixedAssets,
        liabilities: summary.totalLiabilities,
      });
      // 2b) One automatic ledger backup + plain-JSON export per day (JSON deployments).
      autoBackupOnce(runtime, day);
      // 用 ledgerID 而不是 userID：共享账本只导出一次，文件名也指向同一个账本
      await autoExportOnce(runtime,userStore,ledgerID,day,user);
      // 助手的晨报、晚间回顾和临时提醒。单独兜底，不影响到期提醒的投递。
      try{
        const sent=await runtime.companion?.tick(userID,userStore,{reference,fetchImpl,dingtalk,browser:state.notificationSettings?.pushEnabled===true?async message=>{
          const keys=await runtime.getVAPIDKeys();
          for(const subscription of await runtime.listPushSubscriptions(userID)){
            const status=await sendNotification(subscription.endpoint,JSON.stringify({title:message.title,body:message.body,tag:'companion-'+day,hash:'#assistant'}),{...keys,p256dh:subscription.keys.p256dh,auth:subscription.keys.auth}).catch(()=>0);
            if(status===404||status===410)await runtime.removePushSubscription(userID,subscription.endpoint);
          }
        }:null});
        if(sent?.reports.length)await userStore.update(current=>({...current,notificationSettings:{...current.notificationSettings,deliveryHistory:[...sent.reports,...(current.notificationSettings?.deliveryHistory||[])].slice(0,30)}}));
      }catch{console.warn('[companion] 助手消息没有发送成功');}
      if(state.notificationSettings?.attention!==undefined){
        const reports=await dispatchAttention(runtime,userID,userStore,{reference,fetchImpl,dingtalk,browserDeliver:async(subscription,events,title,body)=>{
          const keys=await runtime.getVAPIDKeys();const status=await sendNotification(subscription.endpoint,JSON.stringify({title,body,tag:'attention-'+createHash('sha256').update(events.map(e=>e.id).join('|')).digest('hex').slice(0,16),hash:'#notifications'}),{...keys,p256dh:subscription.keys.p256dh,auth:subscription.keys.auth});
          if(status===404||status===410)await runtime.removePushSubscription(userID,subscription.endpoint);if(status<200||status>=300)throw Error('浏览器推送返回 '+status);
        }});
        if(reports.length)await userStore.update(current=>({...current,notificationSettings:{...current.notificationSettings,deliveryHistory:[...reports,...(current.notificationSettings?.deliveryHistory||[])].slice(0,30)}}));
        continue;
      }
      const reports=await dispatchReminders(runtime,userID,state,{reference,fetchImpl,dingtalk});
      if(reports.length)await userStore.update(current=>({...current,notificationSettings:{...current.notificationSettings,deliveryHistory:[...reports,...(current.notificationSettings?.deliveryHistory||[])].slice(0,30)}}));
      // 3) Push fresh prompts to subscribed browsers. The daily dedupe resets at
      // midnight, so without this window they would all arrive right after 00:00.
      if(!reminderWindowOpen(state.notificationSettings,reference))continue;
      const subscriptions = await runtime.listPushSubscriptions(userID);
      if (!subscriptions.length) continue;
      const redPrompts = reminderEvents(state,reference,{local:false});
      const fresh = await runtime.filterUnsentPush(userID, redPrompts.map((item) => item.id), day);
      if (!fresh.length) continue;
      const keys = await runtime.getVAPIDKeys();
      const delivered=new Set();
      for (const subscription of subscriptions) {
        for (const prompt of redPrompts.filter((item) => fresh.includes(item.id)).slice(0, 3)) {
          try {
            const status = await sendNotification(subscription.endpoint, JSON.stringify({ title: prompt.title, body: prompt.note, tag: prompt.id, hash: '#notifications' }), { ...keys, p256dh: subscription.keys.p256dh, auth: subscription.keys.auth });
            if(status>=200&&status<300)delivered.add(prompt.id);
            if (status === 404 || status === 410) await runtime.removePushSubscription(userID, subscription.endpoint);
          } catch (_) {
            // A dead endpoint should not block the remaining subscriptions.
          }
        }
      }
      await runtime.markPushSent(userID, [...delivered], day);
    } catch (_) {
      runtime.automationFailures = (runtime.automationFailures || 0) + 1;
      // Per-user automation is best effort; one broken ledger must not stall the rest.
    }
  }
  } finally {runtime.automationRunning=false;}
}

async function serveStatic(request, response) {
  let path;
  try {
    path = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  } catch {
    return json(response, 400, {error: "资源地址格式无效"}, request);
  }
  if (path.includes("\0") || path.includes("\\") || path.includes(":")) {
    return json(response, 400, {error: "资源地址格式无效"}, request);
  }
  const filePath = join(WEB_ROOT, path === "/" ? "index.html" : path);
  const local = relative(WEB_ROOT, filePath);
  if (local === ".." || local.startsWith(".." + sep) || isAbsolute(local)) {
    return json(response, 403, {error: "禁止访问"}, request);
  }
  try {
    const stats = await stat(filePath);
    if (!stats.isFile()) return json(response, 404, {error: "文件不存在"}, request);
    const etag = `W/"${stats.size}-${stats.mtimeMs}"`;
    const contentType = MIME[extname(filePath)] || "application/octet-stream";
    const compressed = COMPRESSIBLE.test(contentType) && stats.size > 1024 && acceptsGzip(request);
    const headers = {
      ...(local === "index.html" ? WEB_DOCUMENT_HEADERS : SECURITY_HEADERS),
      "cache-control": /^(?:icon-|app-icon)/.test(local) ? "public, max-age=604800, immutable" : "no-cache",
      "content-type": contentType,
      ...(compressed ? {"content-encoding": "gzip"} : {}),
      vary: "accept-encoding",
      etag,
    };
    if (matchesValidator(request.headers["if-none-match"], etag)) {
      response.writeHead(304, headers);
      return response.end();
    }
    if (request.method === "HEAD" && !compressed) {
      response.writeHead(200, {...headers, "content-length": stats.size});
      return response.end();
    }
    const plain = () => STATIC_CACHE.get(filePath, etag, () => readFile(filePath));
    const body = compressed
      ? await STATIC_CACHE.get("gzip:" + filePath, etag, async () => gzipAsset(await plain()))
      : await plain();
    response.writeHead(200, {...headers, "content-length": body.length});
    response.end(request.method === "HEAD" ? undefined : body);
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "ENOTDIR") return json(response, 404, {error: "文件不存在"}, request);
    json(response, 500, {error: "无法读取文件"}, request);
  }
}

function handleAPIError(error, request, response) {
  const status = error.statusCode || ((error instanceof ValidationError || error.name==='ValidationError') ? 422 : error instanceof PersistenceError ? 503 : 500);
  json(response, status, { error: error.message || "服务器错误" }, request);
}

/**
 * Embedded single-store mode: `createApp({ store })` keeps the pre-auth
 * behaviour so tests and library consumers stay unchanged.
 * Production mode: `createApp()` builds the env-configured multi-user
 * runtime and requires every data route to carry a valid session cookie.
 */
export async function createApp({ store, env=process.env, notificationFetch=fetch, chatFetch=fetch, cloudFetch=fetch, automation=true,
  requestRestart=env===process.env?()=>setTimeout(()=>process.exit(0),650):undefined } = {}) {
  if (store) {
    const server = createServer(async (request, response) => {
      try {
        const url = new URL(request.url, "http://localhost");
        if (url.pathname.startsWith("/api/")) await routeAPI(request, response, store);
        else if (request.method === "GET" || request.method === "HEAD") await serveStatic(request, response);
        else json(response, 405, { error: "请求方法不支持" }, request, { allow: "GET, HEAD" });
      } catch (error) {
        handleAPIError(error, request, response);
      }
    });
    server.persistence = store;
    return server;
  }

  const runtime = await createRuntimeFromEnv(env);
  await startFileMirror(runtime);
  const integrations = new IntegrationTokens(runtime);
  const aiModels = new AIModels(runtime,env,chatFetch);
  const dingtalk=await loadDingTalkNotifications(env.ERP_DINGTALK_NOTIFICATIONS_FILE||join(dirname(aiModels.directory),'dingtalk-notifications.json'),integrations,notificationFetch)
    .catch(()=>{console.warn('[dingtalk] 无法读取主动通知配置');return null;});
  const plugins=new PluginRegistry({directory:dirname(aiModels.directory),env,vault:aiModels});
  const botActivity=new BotActivity(dirname(aiModels.directory));
  const chatCapture = new ChatCapture(aiModels);
  const screenshots=new PurchaseScreenshots(dirname(aiModels.directory),aiModels,chatCapture);
  const cloud=new CloudService({directory:dirname(aiModels.directory),env,integrations,vault:aiModels,fetcher:cloudFetch,apply:applyStatementBatch});
  const documentFiles=new DocumentFiles(dirname(aiModels.directory));
  const appleInbox=new AppleInbox(dirname(aiModels.directory));
  const cardVault=new CardVault(dirname(aiModels.directory));
  runtime.cloudForget=id=>cloud.forget(id);
  const vaultOrigin=normalizedVaultOrigin(env.ERP_CARD_VAULT_ORIGIN);
  const vaultLimiter=new RateLimiter({max:8,windowMs:60000});
  const financeAssistant = new FinanceAssistant({capture:chatCapture,models:aiModels});
  const companion=new Companion({directory:dirname(aiModels.directory),models:aiModels,finance:financeAssistant});
  runtime.companion=companion;
  // 两步验证挑战：密码通过后发放 5 分钟有效的 mfaToken，验证码通过才建会话。
  const mfaChallenges = new Map();
  const issueMfaChallenge = (userID, ip) => {
    const token = randomBytes(24).toString("base64url");
    mfaChallenges.set(token, { userID, ip, expiresAt: Date.now() + 5 * 60_000 });
    for (const [key, value] of mfaChallenges) if (value.expiresAt <= Date.now()) mfaChallenges.delete(key);
    return token;
  };
  const mfaContext = { challenges: mfaChallenges, issue: issueMfaChallenge };
  const ingestLimiter = new RateLimiter({max:60,windowMs:60000});
  const analysisLimiter = new RateLimiter({max:15,windowMs:60000});
  const authLimiter = new RateLimiter({ max: 10, windowMs: 15 * 60 * 1000 });
  const storage=createStorageManager(runtime,env);
  const pendingAPI=new Set();
  const server = createServer(async (request, response) => {
    let task;
    try {
      const url = new URL(request.url, "http://localhost");
      if(url.pathname.startsWith("/api/")||url.pathname==="/mcp"){
        if(runtime.storageChanging){
          if(request.method==="GET"&&url.pathname==="/api/health")return json(response,200,{ok:true,storage:runtime.name,migrating:true},request,{"cache-control":"no-store"});
          return json(response,409,{error:"存储正在切换，请恢复连接后重试。"},request,{"retry-after":"5"});
        }
        task=Symbol();
        pendingAPI.add(task);
      }
      const drain=async()=>{
        const deadline=Date.now()+15000;
        while([...pendingAPI].some(active=>active!==task)||runtime.automationRunning||cloud.running){
          if(Date.now()>deadline)throw Object.assign(new Error("有请求仍在运行，请稍后重新核对迁移。"),{statusCode:409});
          await new Promise(resolve=>setTimeout(resolve,30));
        }
      };
      if(url.pathname.startsWith('/api/cloud/')){
        const route=url.pathname.slice('/api/cloud/'.length);
        if(route==='device'&&request.method==='POST'){
          if(!ingestLimiter.check('cloud:'+clientKey(request)))return json(response,429,{error:'同步过于频繁'},request);
          const bearer=/^Bearer ([\w-]{43})$/.exec(request.headers.authorization||'')?.[1];
          const input=await authJSONBody(request,bearer?17_000_000:1024);
          return json(response,200,await cloud.device(bearer,input),request);
        }
        const session=readSessionToken(request);
        const user=await runtime.verifySession(session);
        if(!user)return json(response,401,{error:'请先登录'},request);
        if(route==='client'&&request.method==='GET'){
          const content=await readFile(join(ROOT,'server','drive-client.mjs'));
          response.writeHead(200,{...SECURITY_HEADERS,'content-type':'application/octet-stream','cache-control':'no-store','content-disposition':'attachment; filename="jiadice-drive.mjs"'});
          return response.end(content);
        }
        if(route==='callback'&&request.method==='GET'){
          await cloud.manage(user.id,{action:'callback'},hashToken(session),'',url.searchParams);
          response.writeHead(303,{'cache-control':'no-store','referrer-policy':'no-referrer',location:'/#settings?tab=integrations&section=apple'});
          return response.end();
        }
        if(route!=='manage'||request.method!=='POST')return json(response,404,{error:'未找到接口'},request);
        const input=await authJSONBody(request,4096);
        const origin=request.headers.origin||'';
        if(!input||input.action==='callback'||(origin&&(!/^https?:\/\/[^/]+$/.test(origin)||origin.split('//')[1]!==request.headers.host)))return json(response,403,{error:'请从当前站点访问'},request);
        if(['connect','code'].includes(input.action)&&!/^https:\/\/|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))
          return json(response,403,{error:'请通过 HTTPS 域名或本机 localhost 配置授权。'},request);
        const result=await cloud.manage(user.id,input,hashToken(session),origin);
        if(result.entries)result.origin=vaultOrigin;
        if(['schedule','intake','unlink','disconnect','code','backup','dismiss'].includes(input.action))
          await writeAudit(runtime,'cloud_'+input.action,{username:user.username});
        return json(response,200,result,request);
      }
      const screenshotPath='/api/v1/possession-screenshots';
      if(url.pathname===screenshotPath||url.pathname.startsWith(screenshotPath+'/')){
        const user=await runtime.verifySession(readSessionToken(request));
        if(!user)return json(response,401,{error:'请先登录'},request);
        const id=url.pathname.slice(screenshotPath.length+1);
        const store=await runtime.stateStoreFor(user);
        if(!id&&request.method==='GET')return json(response,200,await screenshots.list(store,user.id,url.searchParams.get('offset'),url.searchParams.get('filter')||url.searchParams.get('status')),request,{'cache-control':'no-store'});
        if(!screenshotID.test(id))return json(response,404,{error:'找不到该截图'},request);
        if(request.method==='GET'){
          const {type,bytes}=await screenshots.read(store,user.id,id);
          response.writeHead(200,{...SECURITY_HEADERS,'content-type':type,'cache-control':'private, no-store','content-length':bytes.length});
          return response.end(bytes);
        }
        if(request.method==='POST'){
          if(user.sharedRole==='read')return json(response,403,{error:'当前账本为只读'},request);
          const input=await authJSONBody(request,2000);
          return json(response,200,await screenshots.confirm(store,user.id,id,input),request,{'cache-control':'no-store'});
        }
        if(request.method==='DELETE'&&user.sharedRole!=='read'){
          await screenshots.remove(store,user.id,id);
          return json(response,200,{ok:true},request);
        }
        return json(response,405,{error:'不支持该请求方法'},request);
      }
      if(url.pathname==='/api/document-files'||url.pathname.startsWith('/api/document-files/')){
        const user=await runtime.verifySession(readSessionToken(request));
        return await serveDocumentFiles({request,response,user,runtime,store:documentFiles,url,parse:authJSONBody,
          send:json,audit:writeAudit,headers:SECURITY_HEADERS});
      }
      if(url.pathname==='/api/integrations/apple/health'){
        if(request.method!=='POST')return json(response,405,{error:'请使用 POST'},request);
        const bearer=/^Bearer (.+)$/i.exec(request.headers.authorization||'')?.[1];
        const {row,user}=await integrations.verify(bearer,{scope:'health-write'});
        if(row.channel!=='apple-health'||user.sharedRole==='read')return json(response,403,{error:'请使用健康专用令牌'},request);
        if(!ingestLimiter.check('metrics:'+row.id))return json(response,429,{error:'同步过于频繁'},request);
        const data=await authJSONBody(request,1024);
        const limits={steps:250000,sleepMinutes:1440,exerciseMinutes:1440,energy:50000};
        const today=new Date(Date.now()+8*3600000).toISOString().slice(0,10);
        const fields=Object.keys(data||{}).filter(key=>key!=='date');
        if(!validMetricDay(data?.date)||data.date>today||!fields.length||fields.some(k=>!HEALTH_METRIC_KEYS.includes(k)||
          !/^\d{1,6}(\.\d{1,6})?$/.test(String(data[k]))||!['number','string'].includes(typeof data[k])||Number(data[k])>limits[k]))
          return json(response,422,{error:'请提交有效日期和当天健康汇总'},request);
        const store=await runtime.stateStoreFor(user);
        await store.update(current=>({...current,dailyMetrics:mergeDailyMetrics(current.dailyMetrics,{[data.date]:data}),
          healthSync:{day:data.date,at:new Date().toISOString(),source:'shortcut'}}));
        return json(response,200,{ok:true,date:data.date},request,{'cache-control':'no-store'});
      }
      if(url.pathname==='/api/integrations/apple/bridge'){
        if(request.method!=='POST')return json(response,405,{error:'请使用 POST'},request);
        const bearer=/^Bearer (.+)$/i.exec(request.headers.authorization||'')?.[1];
        const {row,user}=await integrations.verify(bearer);
        if(row.channel!=='dingtalk'||row.scope==='chat-read'||user.sharedRole==='read'||!appleInbox.paired(bearer))return json(response,403,{error:'苹果连接未与此 Mac 配对'},request);
        const input=await authJSONBody(request,17000000);
        if(input.action==='cloudReceipt')return json(response,200,await cloud.relay(user.id,row.id,input.request),request);
        const answer=appleInbox.bridge(user.id,input);
        if(input.action==='pull'&&input.inboxVersion===1)answer.inbox=cloud.relayTask(user,row.id);
        return json(response,200,answer,request);
      }
      if(url.pathname==='/api/integrations/apple'){
        const user=await runtime.verifySession(readSessionToken(request));
        if(!user)return json(response,401,{error:'请先登录'},request);
        if(request.method==='GET')return json(response,200,appleInbox.list(user.id),request);
        if(request.method!=='POST'||user.sharedRole==='read')return json(response,403,{error:'需要可写账户'},request);
        const input=await authJSONBody(request,40000);
        if(input.action==='pause')return json(response,200,appleInbox.setPaused(user.id,input),request);
        return json(response,200,input.action==='retry'?appleInbox.retry(user.id,input.id):appleInbox.enqueue(user.id,input),request);
      }
      if(url.pathname.startsWith('/api/v1/')){
        const header=request.headers.authorization;
        const auth=header!==undefined?await integrations.verify(/^Bearer (.+)$/i.exec(header)?.[1]):null;
        const actor=auth?auth.user:await runtime.verifySession(readSessionToken(request));
        if(!actor)return json(response,401,{error:'请登录或提供业务令牌'},request);
        const scope=auth?auth.row.scope:actor.sharedRole==='read'?'read':'api-manage';
        if(!grantAllows(scope,'read'))return json(response,403,{error:'此令牌没有业务 API 权限'},request);
        if(!ingestLimiter.check('business:'+actor.id))return json(response,429,{error:'操作过于频繁'},request);
        const method=request.method;
        if(method==='GET'&&url.pathname==='/api/v1/catalog')return json(response,200,{...apiCatalogue(scope,url.searchParams.get('resource')),mcpTools:mcpToolManifest(scope)},request);
        const path=/^\/api\/v1\/records\/([a-z-]+)(?:\/([a-zA-Z0-9_.:-]{1,100})(?:\/(archive|restore))?)?$/.exec(url.pathname);
        const cmd=/^\/api\/v1\/commands\/([a-z-]+)$/.exec(url.pathname);
        if(!path&&!cmd)return json(response,404,{error:'业务接口不存在'},request);
        const [,resource,id,transition]=path||cmd;
        const action=cmd ? (method==='POST'?'command':'') : transition ? (method==='POST'?transition:'') :
          method==='GET'?'read':method==='POST'&&!id?'save':method==='PATCH'&&id?'edit':method==='DELETE'&&id?'delete':'';
        if(!action)return json(response,405,{error:'该路径不支持此请求方法'},request);
        const input=action==='read'?{offset:url.searchParams.get('offset'),limit:url.searchParams.get('limit')}:
          ['save','edit','command'].includes(action)?await authJSONBody(request,2500000):{};
        const result=await executeBusiness(await runtime.stateStoreFor(actor),scope,{action,resource,id,input});
        if(action!=='read')await runtime.audit('business_api_write',{username:actor.username,detail:['REST',auth?.row.id||'session',action,resource].join(' ')});
        return json(response,(action==='save'||action==='command')&&!result.duplicate?201:200,result,request);
      }
      if (url.pathname === "/mcp") return await handleMCP({ runtime, integrations, chatCapture, financeAssistant, ingestLimiter }, request, response);
      if (process.env.ERP_ACCESS_LOG === "1") console.log(`[access] ${new Date().toISOString()} ${request.method} ${url.pathname}`);
      if(url.pathname==='/api/integrations/purchase-screenshots'){
        if(request.method!=='POST')return json(response,405,{error:'仅支持 POST'},request);
        if(!ingestLimiter.check('screenshots:'+request.socket.remoteAddress))return json(response,429,{error:'截图发送过于频繁'},request);
        const bearer=/^Bearer (.+)$/.exec(request.headers.authorization||'');
        const {row,user}=await integrations.verify(bearer?.[1]);
        if(row.channel!=='dingtalk'||row.scope==='chat-read')return json(response,403,{error:'此连接没有截图登记权限'},request);
        const input=await authJSONBody(request,Math.ceil(SCREENSHOT_LIMIT/3)*4+4000),started=Date.now();
        assertChatActor(input,row);
        const photoEvent={messageId:input.messageId,text:input.action?'钉钉识图':'购物截图'};
        try{
          const result=await screenshots.capture(input,row,await runtime.stateStoreFor(user),()=>integrations.verify(bearer[1]));
          const status=result.status==='saved'&&!result.duplicate?201:200;
          botActivity.record(row,'screenshot',result.status,status,Date.now()-started,{input:photoEvent,response:result});
          return json(response,status,result,request);
        }catch(error){
          botActivity.record(row,'screenshot','rejected',error.statusCode||500,Date.now()-started,{input:photoEvent,response:{text:error.statusCode?error.message:'截图处理失败。'}});
          throw error;
        }
      }
      if(url.pathname.startsWith('/api/integrations/')) {
        const isChat=url.pathname==='/api/integrations/messages';
        if(isChat||url.pathname==='/api/integrations/transactions'){
          if(request.method!=='POST')return json(response,405,{error:'仅支持 POST'},request,{allow:'POST'});
          if(!ingestLimiter.check(request.socket.remoteAddress||'unknown'))return json(response,429,{error:'请求过于频繁，请稍后重试'},request,{'retry-after':'60'});
          const bearer=/^Bearer (.+)$/.exec(request.headers.authorization||'');
          const {row,user}=await integrations.verify(bearer?.[1]);
          if(!isChat&&row.channel&&row.channel!=='shortcuts')return json(response,403,{error:'消息接入令牌请使用消息接口'},request);
          if(isChat){
            const started=Date.now();
            if(!Object.hasOwn(CHAT_CHANNELS,row.channel))return json(response,403,{error:'请使用机器人渠道令牌'},request);
            let input, verified=false;
            try{
              input=await authJSONBody(request,4000);
              assertChatActor(input,row);
              verified=true;
              if(input?.action==='probe'){
                botActivity.record(row,'probe','probe_ok',200,Date.now()-started);
                return json(response,200,{ok:true,status:'probe_ok',text:'ERP 已收到并验证此单聊身份。'},request);
              }
              const userStore=await runtime.stateStoreFor(user);
              const authorize=()=>integrations.verify(bearer?.[1]);
              const named=input?.action==='chat'&&typeof input.text==='string'&&/^待买\s/u.test(input.text.trim())?
                await screenshots.nameImage({...input,text:input.text.trim()},row,userStore,authorize):null;
              const reply=named||(input?.action==='chat'?await financeAssistant.handle(input,row,userStore,authorize):await chatCapture.handle(input,row,userStore,authorize));
              if(reply.status==='answered')await authorize();
              const status=reply.status==='recorded'&&!reply.duplicate?201:200;
              botActivity.record(row,input?.action,reply.status,status,Date.now()-started,{input,response:reply});
              return json(response,status,reply,request);
            }catch(error){
              botActivity.record(row,input?.action,'rejected',error.statusCode||500,Date.now()-started,
                verified?{input,response:{error:error.statusCode>=400&&error.statusCode<500?error.message:'ERP 处理失败。'}}:null);
              throw error;
            }
          }
          const input=await authJSONBody(request,16000);
          const userStore=await runtime.stateStoreFor(user);
          let receipt;
          await userStore.update(current=>{const outcome=ingestTransaction(current,input,row);receipt=outcome.result;return outcome.state;});
          return json(response,receipt.duplicate?200:201,receipt,request);
        }
        const sessionUser=await runtime.verifySession(readSessionToken(request));
        if(!sessionUser)return json(response,401,{error:'请先登录'},request);
        const user=await integrations.owner(sessionUser.id);
        const analysisScope=JSON.stringify([user.sharedLedger===true,user.sharedRole||'']);
        if(url.pathname==='/api/integrations/assistant/rules'){
          if(request.method!=='GET')return json(response,405,{error:'仅支持 GET'},request,{allow:'GET'});
          return json(response,200,assistantRulesSnapshot(await (await runtime.stateStoreFor(user)).load()),request,{'cache-control':'no-store'});
        }
        if(url.pathname==='/api/integrations/assistant/analysis'){
          if(request.method!=='POST')return json(response,405,{error:'仅支持 POST'},request,{allow:'POST'});
          if(!analysisLimiter.check('web:'+user.id))return json(response,429,{error:'分析请求过于频繁，请稍后再试'},request,{'retry-after':'60'});
          const input=await authJSONBody(request,2000);
          return json(response,200,await financeAssistant.analysis.generate(input,{id:'web:'+user.id,userID:user.id,analysisScope}),request);
        }
        if(url.pathname==='/api/integrations/assistant'&&request.method==='POST'){
          if(!ingestLimiter.check('web:'+user.id))return json(response,429,{error:'发送过于频繁，请稍后再试'},request,{'retry-after':'60'});
          const input=await authJSONBody(request,4000);
          const actor={id:'web:'+user.id,userID:user.id,channel:'web',senderId:user.id,scope:user.sharedRole==='read'?'chat-read':'income-expense',accountMode:'auto',captureMode:input?.captureMode==='confirm'?'confirm':'auto',assistantRead:true,analysisScope};
          const authorize=async()=>{
            const latest=await runtime.verifySession(readSessionToken(request));
            if(!latest||latest.id!==user.id||latest.sharedRole==='read')throw Object.assign(new Error('当前会话没有记账权限'),{statusCode:403});
          };
          const reply=await financeAssistant.handle({text:input?.text,messageId:input?.messageId,conversationId:input?.conversationId,
            messageAt:input?.messageAt,contextView:typeof input?.contextView==='string'?input.contextView:'',
            contextTab:typeof input?.contextTab==='string'?input.contextTab:'',channel:'web',senderId:user.id,chatType:'private'},actor,await runtime.stateStoreFor(user),authorize);
          return json(response,200,reply,request);
        }
        if(url.pathname.startsWith('/api/integrations/companion')){
          const part=url.pathname.slice('/api/integrations/companion'.length),userStore=await runtime.stateStoreFor(user),{store:mind}=companion;
          const noStore={'cache-control':'no-store'};
          if(request.method==='GET'&&part==='')return json(response,200,await companion.overview(user.id,userStore),request,noStore);
          if(request.method!=='POST')return json(response,405,{error:'请求方法不支持'},request,{allow:'GET, POST'});
          const input=await authJSONBody(request,6000);
          if(['/chat','/brief'].includes(part)&&!ingestLimiter.check('web:'+user.id))return json(response,429,{error:'发送过于频繁，请稍后再试'},request,{'retry-after':'60'});
          if(part==='/chat'){
            const actor={id:'web:'+user.id,userID:user.id,channel:'web',senderId:user.id,scope:user.sharedRole==='read'?'chat-read':'income-expense',accountMode:'auto',captureMode:input?.captureMode==='confirm'?'confirm':'auto',assistantRead:true,analysisScope};
            const authorize=async()=>{const latest=await runtime.verifySession(readSessionToken(request));if(!latest||latest.id!==user.id||latest.sharedRole==='read')throw Object.assign(new Error('当前会话没有记账权限'),{statusCode:403});};
            return json(response,200,await companion.chat({text:input?.text,messageId:input?.messageId,conversationId:input?.conversationId,messageAt:input?.messageAt,contextView:typeof input?.contextView==='string'?input.contextView:'',contextTab:'',channel:'web',senderId:user.id,chatType:'private'},actor,userStore,authorize),request,noStore);
          }
          if(part==='/brief')return json(response,200,await companion.refresh(user.id,userStore),request,noStore);
          if(part==='/prefs')return json(response,200,{prefs:mind.savePrefs(user.id,input)},request,noStore);
          if(part==='/notes'){if(input.forget){mind.forget(user.id,String(input.forget));return json(response,200,{ok:true},request);}return json(response,200,{note:mind.remember(user.id,input.text,'me',input.id?String(input.id):'')},request,noStore);}
          if(part==='/feedback'){mind.mark(user.id,input.key,input.action,financeDay());return json(response,200,{ok:true},request);}
          if(part==='/clear'){mind.clearTurns(user.id);return json(response,200,{ok:true},request);}
          if(part==='/acts'){
            if(user.sharedRole==='read')return json(response,403,{error:'当前为只读账本'},request);
            return json(response,200,await companion.decide(user.id,userStore,input),request,noStore);
          }
          return json(response,404,{error:'API 路径不存在'},request);
        }
        // 关键词可能是个人消息，放在请求体中。仅搜索当前账号已经能看到的记录。
        const searchLog=/^\/api\/integrations\/(bots\/activity|message-log|model-history)\/search$/.exec(url.pathname);
        if(searchLog&&request.method==='POST'){
          const noStore={'cache-control':'no-store'};
          const input=await authJSONBody(request,1800);
          if(typeof input?.query!=='string'||input.query.length>96)return json(response,422,{error:'请用 96 字以内的关键词搜索'},request,noStore);
          const query=input.query.trim();
          if(searchLog[1]==='bots/activity')return json(response,200,{items:botActivity.list(user.id,query)},request,noStore);
          if(searchLog[1]==='message-log'){
            const {status='',offset=0}=input;
            if(!['','pending','recorded','cancelled'].includes(status)||!Number.isSafeInteger(offset)||offset<0){
              return json(response,422,{error:'记账日志筛选条件无效'},request,noStore);
            }
            const userStore=await runtime.stateStoreFor(user);
            return json(response,200,chatActivity(await userStore.load(),user.id,{status,offset,query}),request,noStore);
          }
          const params=new URLSearchParams();
          for(const key of ['stage','status','before'])if(input[key]!=null)params.set(key,String(input[key]));
          return json(response,200,aiModels.journal.list(user.id,params,query),request,noStore);
        }
        const journalPath='/api/integrations/model-history';
        if(url.pathname===journalPath){
          const history=aiModels.journal;
          if(request.method==='GET')return json(response,200,history.list(user.id,url.searchParams),request);
          if(request.method==='PUT')return json(response,200,history.settings(user.id,await authJSONBody(request,1000)),request);
          if(request.method==='DELETE'){history.clear(user.id);return json(response,200,{ok:true},request);}
          return json(response,405,{error:'请求方法不支持'},request,{allow:'GET, PUT, DELETE'});
        }
        const historyDetail=/^\/api\/integrations\/model-history\/([a-f0-9-]{36})$/.exec(url.pathname);
        if(historyDetail&&request.method==='GET')return json(response,200,aiModels.journal.detail(user.id,historyDetail[1]),request);
        if(url.pathname==='/api/integrations/message-settings'&&request.method==='GET'){
          const {model,cloud}=await aiModels.get(user.id);
          return json(response,200,{parser:model?(cloud?'cloud':'ollama'):'template',...(model?{model}:{})},request);
        }
        if(url.pathname==='/api/integrations/ai-models/fallback'&&request.method==='PUT'){
          return json(response,200,await aiModels.saveFallback(user.id,await authJSONBody(request,1200)),request);
        }
        if(url.pathname==='/api/integrations/ai-models'){
          if(request.method==='GET')return json(response,200,{...await aiModels.get(user.id),lastCall:aiModels.journal.latestInference(user.id)},request);
          if(request.method==='PUT')return json(response,200,await aiModels.save(user.id,await authJSONBody(request,4000)),request);
        }
        if(request.method==='POST'&&['/api/integrations/ai-models/test','/api/integrations/ai-models/local','/api/integrations/ai-models/catalog'].includes(url.pathname)){
          if(!ingestLimiter.check('model:'+user.id))return json(response,429,{error:'请求过于频繁，请稍后再试'},request);
          const input=await authJSONBody(request,4000),path=url.pathname;
          const result=path.endsWith('/test')?await aiModels.test(user.id,input):path.endsWith('/catalog')?await aiModels.listAvailable(user.id,input):await aiModels.listLocal();
          return json(response,200,result,request);
        }
        if(url.pathname==='/api/integrations/message-log'&&request.method==='GET'){
          const userStore=await runtime.stateStoreFor(user);
          const status=url.searchParams.get('status');
          const offset=Math.max(0,Math.floor(Number(url.searchParams.get('offset'))||0));
          return json(response,200,chatActivity(await userStore.load(),user.id,{status,offset}),request);
        }
        const chatReview=/^\/api\/integrations\/message-log\/(msg-[0-9a-f]{64})$/.exec(url.pathname);
        if(chatReview&&request.method==='GET'){
          const item=chatActivityItem(await (await runtime.stateStoreFor(user)).load(),chatReview[1],user.id);
          return item?json(response,200,{item},request):json(response,404,{error:'找不到这笔记账记录'},request);
        }
        if(chatReview&&request.method==='POST'){
          const input=await authJSONBody(request,4000);
          if(!input||!['confirm','cancel'].includes(input.action))return json(response,422,{error:'请选择确认或取消'},request);
          const reply=await reviewChat(await runtime.stateStoreFor(user),{id:chatReview[1],accountID:input.accountID,edits:input.edits,rememberCard:input.rememberCard,action:input.action,user});
          return json(response,200,reply,request);
        }
        if(url.pathname==='/api/integrations/bots/activity'&&request.method==='GET'){
          return json(response,200,{items:botActivity.list(user.id)},request);
        }
        const botEvent=/^\/api\/integrations\/bots\/activity\/([1-9][0-9]{0,14})$/.exec(url.pathname);
        if(botEvent&&request.method==='GET'){
          const detail=botActivity.detail(user.id,Number(botEvent[1]));
          return detail?json(response,200,detail,request):json(response,404,{error:'找不到这条交互日志'},request);
        }
        const botCommand=/^\/api\/integrations\/bots\/([a-f0-9-]{36})\/(config|test)$/.exec(url.pathname);
        if(botCommand&&request.method==='POST'){
          if(!analysisLimiter.check('bot:'+user.id))return json(response,429,{error:'操作过于频繁，请稍后再试'},request);
          const input=await authJSONBody(request,2000),[,id,command]=botCommand;
          if(command==='config'){
            const result=await integrations.changeChat(user,id,input?.action);
            await writeAudit(runtime,'bot_'+input.action,{username:user.username,detail:id});
            return json(response,200,result,request);
          }
          const actor=await integrations.chatConnection(user,id);
          const text=typeof input?.text==='string'?input.text.trim():'';
          if(!text||text.length>240)return json(response,422,{error:'请填写一条不超过 240 字的测试消息'},request);
          const legitimate=await (await runtime.stateStoreFor(user)).load();
          let sample=structuredClone(legitimate);
          const sandbox={load:async()=>sample,update:async fn=>{sample=await fn(sample);return sample;}};
          const testAssistant=new FinanceAssistant({capture:new ChatCapture(aiModels),models:aiModels});
          const messageId=randomUUID();
          const result=await testAssistant.handle({text,messageId,messageAt:new Date().toISOString(),
            channel:actor.channel,senderId:actor.senderId,chatType:'private',conversationId:'diagnostic-'+messageId},
            {...actor,captureMode:'confirm'},sandbox);
          const {confirmationId,id:recordId,...preview}=result;
          return json(response,200,{...preview,simulated:true},request);
        }
        if(url.pathname==='/api/integrations/tokens'&&request.method==='GET')return json(response,200,{tokens:await integrations.list(user)},request);
        if(url.pathname==='/api/integrations/tokens'&&request.method==='POST'){
          const input=await authJSONBody(request,4000),store=await runtime.stateStoreFor(user);
          const created=await integrations.create(user,input,await store.load());
          await writeAudit(runtime,'integration_token_created',{username:user.username,detail:created.id});
          return json(response,201,created,request);
        }
        if(/^\/api\/integrations\/tokens\/[a-zA-Z0-9-]+$/.test(url.pathname)&&request.method==='DELETE'){
          const id=url.pathname.split('/').at(-1);await integrations.revoke(user.id,id);
          await writeAudit(runtime,'integration_token_revoked',{username:user.username,detail:id});
          return json(response,200,{ok:true},request);
        }
        return json(response,404,{error:'API 路径不存在'},request);
      }
      if(url.pathname==='/api/payment-cards/access'){
        if(request.method==='POST'&&!cardVaultOrigin(request,vaultOrigin))return json(response,403,{error:'请使用安全连接查看或录入完整卡号。'},request);
        const user=await runtime.verifySession(readSessionToken(request));
        if(!user)return json(response,401,{error:'请先登录'},request);
        if(request.method==='GET')return json(response,200,{httpsOrigin:vaultOrigin},request);
        if(request.method!=='POST')return json(response,405,{error:'仅支持 GET 或 POST'},request,{allow:'GET, POST'});
        if(user.sharedRole==='read')return json(response,403,{error:'共享账本只读成员只能查看尾号'},request);
        const input=await authJSONBody(request,2000);
        if(input.action==='status'){
          const store=await runtime.stateStoreFor(user);
          const card=(await store.load()).accounts.find(row=>row.id===input.accountID&&isBankCard(row));
          if(!card)return json(response,404,{error:'银行卡不存在'},request);
          return json(response,200,{stored:await cardVault.has(user.id,card.id)},request);
        }
        if(!vaultLimiter.check(user.id))return json(response,429,{error:'验证请求过于频繁，请稍后再试'},request);
        const auth=await runtime.getAuthUser(user.id);
        if(typeof input.password!=='string'||input.password.length>256||!auth||!verifyPassword(input.password,auth.passwordHash)){
          return json(response,403,{error:'登录密码不正确'},request);
        }
        const store=await runtime.stateStoreFor(user);
        const findCard=state=>state.accounts.find(row=>row.id===input.accountID&&isBankCard(row));
        const card=findCard(await store.load());
        if(!card)return json(response,404,{error:'银行卡不存在'},request);
        if(input.action==='save'){
          const number=normalizeCardNumber(input.number);
          if(!number)return json(response,422,{error:'请填写 13 至 19 位完整卡号'},request);
          await store.update(async current=>{
            const live=findCard(current),tail=number.slice(-4);
            if(!live||live.lastFour&&live.lastFour!==tail)throw Object.assign(new Error('完整卡号和卡片资料中的尾号不一致'),{statusCode:422});
            await cardVault.save(user.id,live.id,number);
            return live.lastFour?current:{...current,accounts:current.accounts.map(row=>row===live?{...row,lastFour:tail}:row)};
          });
          return json(response,200,{saved:true,tail:number.slice(-4)},request);
        }
        if(input.action!=='reveal')return json(response,422,{error:'请选择查看或保存卡号'},request);
        const number=await cardVault.read(user.id,card.id);
        if(number&&card.lastFour&&number.slice(-4)!==card.lastFour){
          return json(response,409,{error:'已保存号码和当前卡片尾号不一致，请核对卡片资料'},request);
        }
        return json(response,200,{number},request);
      }
      if(url.pathname==='/api/notifications/test'){
        const user=await runtime.verifySession(readSessionToken(request));if(!user)return json(response,401,{error:'请先登录'},request);
        if(user.sharedRole==='read')return json(response,403,{error:'共享账本只读权限'},request);
        if(request.method!=='POST')return json(response,405,{error:'仅支持 POST'},request);
        const input=await authJSONBody(request,8000),channel=validateChannels([input.channel])[0];
        try{
          const events=[{id:'test',title:'渠道连接测试',note:'这是一条手动发送的测试消息，未修改账本。',eventType:'profile'}];
          const message=formatReminder(events,{saved:{profile:{title:'渠道连接测试',body:'{说明}'}},keyword:channel.type==='dingtalk'?channel.keyword:''});
          const receipt=await deliverChannel(channel,events,{fetchImpl:notificationFetch,dingtalk,userID:user.id,message:channel.type==='webhook'?undefined:message});
          if(channel.type==='dingtalk-direct'){
            const store=await runtime.stateStoreFor(user);
            await store.update(current=>({...current,notificationSettings:{...current.notificationSettings,deliveryHistory:[
              {channelID:channel.id,channelName:channel.name,at:new Date().toISOString(),count:1,status:'success',schedule:'test',receipt},
              ...(current.notificationSettings?.deliveryHistory||[])].slice(0,30)}}));
          }
        }catch(error){return json(response,error.statusCode||502,{error:error.message},request);}
        return json(response,200,{ok:true},request);
      }
      if (url.pathname === "/api/runtime") return await routeRuntime(request, response, runtime);
      if (url.pathname.startsWith("/api/auth/sessions")) return await routeSessions(request, response, runtime, url);
      if (url.pathname.startsWith("/api/auth/")) return await routeAuth(request, response, runtime, url, authLimiter, mfaContext, aiModels.journal, env);
      if (url.pathname.startsWith("/api/admin/")) return await routeAdmin(request,response,runtime,url,aiModels.journal,storage,drain,requestRestart);
      if (url.pathname === "/api/import/transactions") return await routeImport(request, response, runtime);
      if (url.pathname.startsWith("/api/push/")) return await routePush(request, response, runtime, url);
      if (url.pathname.startsWith("/api/attachment/")) return await routeAttachment(request, response, runtime, url);
      if (url.pathname === "/api/snapshot/daily") return await routeSnapshot(request, response, runtime);
      if (url.pathname === "/api/snapshot/backfill") return await routeSnapshotBackfill(request, response, runtime);
      if (url.pathname.startsWith("/api/")) {
        if (request.method === "GET" && url.pathname === "/api/health") {
          const user = await runtime.verifySession(readSessionToken(request));
          return json(response, 200, { ok: true, storage: runtime.name, version: VERSION, authenticated: Boolean(user), uptimeSeconds: Math.round(process.uptime()), timestamp: new Date().toISOString() }, request);
        }
        const user = await runtime.verifySession(readSessionToken(request));
        if (!user) return json(response, 401, { error: "请先登录" }, request);
        checkLedgerContext(request,user);
        if ((request.method === "POST" || request.method === "PUT") && !String(request.headers["content-type"] || "").includes("application/json")) {
          return json(response, 415, { error: "请使用 application/json 请求体" }, request);
        }
        if ((request.method === "POST" || request.method === "PUT" || request.method === "DELETE" || request.method === "PATCH") && user.sharedRole === "read") {
          return json(response, 403, { error: "共享账本只读权限" }, request);
        }
        if (url.pathname === '/api/plugins' || url.pathname.startsWith('/api/plugins/')) {
          return json(response, 200, await plugins.route(request,user,url.pathname,body), request);
        }
        const userStore = await runtime.stateStoreFor(user);
        if(url.pathname.startsWith('/api/backup/'))return await routeBackup({request,response,user,store:userStore,runtime,storage,url,drain});
        return await routeAPI(request, response, userStore, user, dingtalk);
      }
      if (request.method === "GET" || request.method === "HEAD") return await serveStatic(request, response);
      return json(response, 405, { error: "请求方法不支持" }, request, { allow: "GET, HEAD" });
    } catch (error) {
      handleAPIError(error, request, response);
    } finally {
      if(task&&runtime.flushFiles&&request.method!=='GET'&&request.method!=='HEAD'&&response.statusCode<400&&
        /^\/api\/(?:attachment\/|document-files|cloud\/|backup\/restore|.*screenshot|.*\/image|admin\/users)/.test(request.url)){
        await runtime.flushFiles().catch(()=>console.warn('[storage] 附件更新等待重试'));
      }
      if(task)pendingAPI.delete(task);
    }
  });
  runtime.automationFailures = 0;
  server.runtime = runtime;
  server.cloud=cloud;
  const runCloud=()=>!runtime.storageChanging&&cloud.tick().then(()=>{
    if(runtime.flushFiles&&(runtime.fileError||cloud.database))return runtime.flushFiles();
  }).catch(()=>console.warn('[cloud] 无法检查同步任务'));
  const cloudTimer=automation?setInterval(runCloud,60000):null;
  const cloudStart=automation?setTimeout(runCloud,20000):null;
  cloudTimer?.unref();cloudStart?.unref();
  server.once('close',()=>{clearInterval(cloudTimer);clearTimeout(cloudStart);cloud.database?.close();});
  aiModels.journal.sweep();
  const historyTimer=setInterval(()=>aiModels.journal.sweep(),60*60*1000);historyTimer.unref();
  server.once('close',()=>{clearInterval(historyTimer);aiModels.journal.close();appleInbox.db?.close();documentFiles.db?.close();botActivity.close();companion.store.close();});
  const automationTimer = automation?setInterval(() => { runAutomation(runtime,{fetchImpl:notificationFetch,dingtalk}); }, 5 * 60 * 1000):null;
  automationTimer?.unref?.();
  const startupTimer=automation?setTimeout(() => { runAutomation(runtime,{fetchImpl:notificationFetch,dingtalk}); }, 60_000):null;startupTimer?.unref?.();
  const runMirror=()=>storage.tick().catch(()=>console.warn('[storage] MySQL 同步未完成，请查看存储与同步页面。'));
  const scheduleSync=automation&&runtime.name==='json';
  const mirrorTimer=scheduleSync?setInterval(runMirror,60_000):null;
  const mirrorStartup=scheduleSync?setTimeout(runMirror,10_000):null;
  mirrorTimer?.unref();mirrorStartup?.unref();
  const originalClose = server.close.bind(server);
  server.close = (...args) => { clearInterval(mirrorTimer);clearTimeout(mirrorStartup);clearTimeout(startupTimer);clearInterval(automationTimer); return originalClose(...args); };
  return server;
}

/**
 * 启动时打印「哪些地址能访问到」。
 *
 * 默认监听 0.0.0.0 之后，只打印 0.0.0.0 是没有信息量的——用户要的是
 * 「手机该打开哪个地址」。这里把回环与各网卡 IPv4 都列出来，
 * 顺便说明如何收窄（HOST=127.0.0.1）。
 */
export function reachableEndpoints(port, host) {
  // 虚拟网卡与保留网段对「手机该打开哪个地址」没有帮助，反而让人以为要连 VPN：
  // utun/tun/tap 是系统或代理的隧道，docker/br-/veth 是容器网桥，
  // 169.254 是链路本地，198.18/198.19 是代理常用的保留段。
  const VIRTUAL_IFACE = /^(utun|tun|tap|docker|br-|veth|bridge|llw|awdl|gif|stf)/i;
  const NOISE_ADDRESS = /^(169\.254\.|198\.1[89]\.)/;
  const endpoints = [];
  if (host === "0.0.0.0" || host === "::") {
    endpoints.push({ label: "本机", url: `http://127.0.0.1:${port}` });
    for (const [name, entries] of Object.entries(networkInterfaces())) {
      if (VIRTUAL_IFACE.test(name)) continue;
      for (const entry of entries || []) {
        // 只列 IPv4：IPv6 要么加方括号要么用户认不出，这里不增加噪音。
        if (entry.family !== "IPv4" || entry.internal) continue;
        if (NOISE_ADDRESS.test(entry.address)) continue;
        endpoints.push({ label: `局域网 ${name}`, url: `http://${entry.address}:${port}` });
      }
    }
  } else {
    endpoints.push({ label: "监听", url: `http://${host}:${port}` });
  }
  return endpoints;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 4173);
  // 默认监听所有网卡：这个产品的常见用法是「一台机器跑服务，手机 / 平板 / 另一台电脑访问」。
  // 只想本机访问时显式 HOST=127.0.0.1（Docker 镜像里本来就是 0.0.0.0，否则端口映射进不来）。
  const host = process.env.HOST || "0.0.0.0";
  const server = await createApp();
  server.listen(port, host, () => {
    console.log(`Personal ERP Web listening on http://${host}:${port} (storage: ${server.runtime.name}, auth: on)`);
    // 容器里的网卡是 Docker 内网（172.17.x.x），对「该用哪个地址访问」毫无帮助，
    // 打到日志里只会让人以为服务跑在那上面。容器内改为提示走宿主机 IP。
    const inContainer = existsSync("/.dockerenv");
    for (const endpoint of reachableEndpoints(port, host)) {
      if (inContainer && endpoint.label.startsWith("局域网")) continue;
      console.log(`  ${endpoint.label}: ${endpoint.url}`);
    }
    if (inContainer) {
      console.log("  容器内监听全部网卡：请通过宿主机 IP + 端口映射访问（例如 http://<NAS-IP>:4173）");
    } else if (host === "0.0.0.0" || host === "::") {
      console.log("  同网段的设备都能访问；只想本机使用请用 HOST=127.0.0.1 启动。");
    }
  });
  const shutdown = async () => { console.log("正在关闭服务器…"); await server.runtime.close(); server.close(() => { console.log("已退出"); process.exit(0); }); };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

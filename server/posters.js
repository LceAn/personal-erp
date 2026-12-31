// 豆瓣媒体服务使用移动端接口。
// 桌面站与 subject_suggest 一律 302 到验证页，所以固定用 iPhone UA + m 站 Referer。
// 只做读取：封面按「类型+名称+年份」缓存，渲染时直接 <img src="/api/poster?...">。
import { request as httpsRequest } from "node:https";
import { join, dirname } from "node:path";
import { createPosterStore } from "./poster-store.js";

const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const REFERER = "https://m.douban.com/";
const TIMEOUT = 8000;
const CACHE_LIMIT = 200;

// uuid 前缀：1001 图书、1002 电影。详情接口路径也不同。
const MEDIA = {
  movie: { prefix: "1002", path: "movie" },
  book: { prefix: "1001", path: "book" },
};
const mediaOf = (type) => MEDIA[type] || MEDIA.movie;

/** 豆瓣图床按 Referer 白名单放行：带头取 200，不带头直接 418。 */
function fetchBuffer(url, referer = REFERER) {
  return new Promise((resolve, reject) => {
    const req = httpsRequest(url, {
      headers: {
        "User-Agent": UA,
        Referer: referer,
        Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
        "Accept-Language": "zh-CN,zh;q=0.9",
      },
      timeout: TIMEOUT,
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return fetchBuffer(new URL(res.headers.location, url).href, referer).then(resolve, reject);
      }
      const chunks = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () => resolve({ status: res.statusCode, type: res.headers["content-type"] || "", body: Buffer.concat(chunks) }));
    });
    req.on("timeout", () => req.destroy(new Error("豆瓣请求超时")));
    req.on("error", reject);
    req.end();
  });
}

// 豆瓣对连续请求会返回 403：所有上游调用走串行队列，间隔 900ms，
// 遇到 403/429 退避 5 秒重试一次，避免批量补录时整批失败。
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let gate = Promise.resolve();
// 批量补录时 900ms 太密，豆瓣很快就是一片 403；放宽到 1.8s 并加随机抖动。
const GAP = 1800;
const jitter = () => Math.floor(Math.random() * 700);
function scheduled(task) {
  const run = gate.then(async () => { await sleep(GAP + jitter()); return task(); });
  gate = run.then(() => {}, () => {});
  return run;
}

async function getJSON(path) {
  // 重试必须在任务内部完成：如果把 getJSON 再排一次队，会排在自己后面造成死锁。
  return scheduled(async () => {
    let last = 0;
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await fetchBuffer(`https://m.douban.com${path}`);
      last = res.status;
      if (res.status === 200) return JSON.parse(res.body.toString("utf8"));
      if (res.status !== 403 && res.status !== 429) break;
      await sleep(5000);
    }
    throw new Error(`豆瓣接口 ${last}`);
  });
}

/** 按名称搜条目，返回该类型下的豆瓣 id 列表。 */
export async function searchSubjects(name, type = "movie") {
  const q = String(name || "").trim();
  if (!q) return [];
  const meta = mediaOf(type);
  const data = await getJSON(`/rexxar/api/v2/search/subjects?q=${encodeURIComponent(q)}`);
  const bucket = (data.types || []).find((row) => row.type === type);
  return (bucket?.uuids || [])
    .map((uuid) => String(uuid))
    .filter((uuid) => uuid.startsWith(`${meta.prefix}:`))
    .map((uuid) => uuid.split(":")[1])
    .filter(Boolean)
    .slice(0, 6);
}

/** 条目详情，统一成表单能直接用的字段。 */
export async function subjectDetail(id, type = "movie") {
  const meta = mediaOf(type);
  const data = await getJSON(`/rexxar/api/v2/${meta.path}/${encodeURIComponent(id)}`);
  const minutes = Number(String((data.durations || [])[0] || "").replace(/[^\d]/g, "")) || 0;
  return {
    doubanID: String(data.id || id),
    title: data.title || "",
    aliases: [data.original_title, ...(Array.isArray(data.aka) ? data.aka : [])].filter(v=>typeof v==="string"),
    year: String(data.year || (data.pubdate || "").slice(0, 4) || ""),
    cover: data.cover_url || data.pic?.large || data.pic?.normal || "",
    rating: Number(data.rating?.value) || 0,
    directors: (data.directors || []).map((row) => row.name).filter(Boolean),
    genres: data.genres || [],
    runtime: minutes,
    author: Array.isArray(data.author) ? data.author.join(" / ") : String(data.author || ""),
    pages: Number(data.pages) || 0,
    pubdate: data.pubdate || "",
  };
}

// 磁盘缓存放在数据目录下，重建容器也不会丢。
const DATA_DIR = dirname(process.env.ERP_DATA_FILE || join(process.cwd(), "data/state.json"));
const store = createPosterStore(join(DATA_DIR, "posters"));
const posterCache = new Map();
const inFlight = new Map();

function remember(key, value) {
  if (posterCache.size >= CACHE_LIMIT) posterCache.delete(posterCache.keys().next().value);
  posterCache.set(key, value);
  return value;
}

function dedupe(key, task) {
  if (inFlight.has(key)) return inFlight.get(key);
  const run = Promise.resolve().then(task).finally(() => {
    if (inFlight.get(key) === run) inFlight.delete(key);
  });
  inFlight.set(key, run);
  return run;
}

const mediaName = value => String(value || "").normalize("NFKC").trim()
  .replace(/^《(.+)》$/u, "$1").replace(/\s+/gu, " ").toLowerCase();

// 标题、原名或正式别名要完全匹配。片名前缀、续集和单独年份都不能证明是同一作品。
export function mediaMatches(detail, title, year) {
  const wanted=mediaName(title);
  if (!wanted || !detail) return false;
  const yearKey=String(year || "").trim();
  if (/^\d{4}$/u.test(yearKey) && String(detail.year || "") !== yearKey) return false;
  const names=[detail.title, ...(Array.isArray(detail.aliases) ? detail.aliases : [])];
  return names.some(name => mediaName(name) === wanted);
}

export async function posterFor(title, year, type = "movie") {
  const key = `${type}|${String(title || "").trim()}|${String(year || "").trim()}`;
  if (posterCache.has(key)) return posterCache.get(key);

  const meta = await store.readMeta(key);
  // 旧缓存可能是相关条目甚至不相关的第一条，重用前也校验。
  if (meta && mediaMatches(meta.detail,title,year)) {
    const disk = await store.read(key);
    if (disk && mediaMatches(disk.detail,title,year)) {
      return remember(key, { body: disk.body, type: disk.type, detail: disk.detail });
    }
  }
  if (meta && !meta.ok && !store.shouldTry(meta)) return null;

  return dedupe(key, async () => {
    if (posterCache.has(key)) return posterCache.get(key);
    try {
      const ids = await searchSubjects(title, type);
      if (!ids.length) { await store.markFailure(key, "豆瓣未收录该条目"); return null; }
      let best = null;
      for (const id of ids) {
        try {
          const detail = await subjectDetail(id, type);
          if (!detail.cover || !mediaMatches(detail,title,year)) continue;
          best=detail;
          break;
        } catch (_) { /* 单条失败不影响其他候选 */ }
      }
      if (!best) { await store.markFailure(key, "没有名称和年份匹配的封面"); return null; }
      const image = await fetchBuffer(best.cover);
      if (image.status !== 200 || !image.body.length) { await store.markFailure(key, `封面 HTTP ${image.status}`); return null; }
      await store.write(key, image.body, image.type || "image/jpeg", best);
      return remember(key, { body: image.body, type: image.type || "image/jpeg", detail: best });
    } catch (error) {
      await store.markFailure(key, error.message);
      throw error;
    }
  });
}

/**
 * 录入时自动补全：返回可以直接填进表单的字段。
 * 搜不到返回 null，前端据此提示「豆瓣没收录，请手工填写」。
 */
export async function lookupMedia(title, year, type = "movie") {
  const found = await posterFor(title, year, type);
  if (!found) return null;
  const d = found.detail;
  return {
    doubanID: d.doubanID,
    title: d.title,
    year: d.year,
    rating: d.rating,
    poster: `/api/poster?type=${encodeURIComponent(type)}&title=${encodeURIComponent(title)}&year=${encodeURIComponent(year || "")}`,
    ...(type === "book"
      ? { author: d.author, pages: d.pages, pubdate: d.pubdate }
      : { director: d.directors.join(" / "), genre: d.genres.join(" / "), runtime: d.runtime }),
  };
}

/** 按豆瓣 ID 直取封面：搜索接口被风控时，只要知道 ID 就还能拿到图。 */
export async function posterById(id, type = "movie") {
  const key = `id|${type}|${id}`;
  if (posterCache.has(key)) return posterCache.get(key);
  const meta = await store.readMeta(key);
  if (meta && !store.shouldTry(meta)) {
    const disk = await store.read(key);
    return disk ? remember(key, { body: disk.body, type: disk.type, detail: disk.detail }) : null;
  }
  const cached = await store.read(key);
  if (cached && meta?.ok) return remember(key, { body: cached.body, type: cached.type, detail: cached.detail });
  return dedupe(key, async () => {
    if (posterCache.has(key)) return posterCache.get(key);
    try {
      const detail = await subjectDetail(id, type);
      if (!detail.cover) { await store.markFailure(key, "条目没有封面"); return null; }
      const image = await fetchBuffer(detail.cover);
      if (image.status !== 200 || !image.body.length) { await store.markFailure(key, `封面 HTTP ${image.status}`); return null; }
      await store.write(key, image.body, image.type || "image/jpeg", detail);
      return remember(key, { body: image.body, type: image.type || "image/jpeg", detail });
    } catch (error) {
      await store.markFailure(key, error.message);
      throw error;
    }
  });
}

/** 海报缓存状态：成功多少、失败多少、其中多少到了该重试的时间。 */
export async function posterStats() {
  return store.stats();
}

/** 强制重拉：先删缓存再抓，用于「一直没拉到的」和「想换一张」的。 */
export async function refreshPoster({ title, year, type = "movie", id } = {}) {
  const key = id ? `id|${type}|${id}` : `${type}|${String(title || "").trim()}|${String(year || "").trim()}`;
  await store.forget(key);
  posterCache.delete(key);
  const found = id ? await posterById(id, type) : await posterFor(title, year, type);
  return Boolean(found);
}

/** 批量重拉：串行执行，豆瓣对连续请求会 403，靠 posters 里的队列自动限速。 */
export async function refreshMany(items = [], onProgress) {
  let ok = 0, failed = 0;
  for (const [index, item] of items.entries()) {
    try { (await refreshPoster(item)) ? ok++ : failed++; }
    catch (_) { failed++; }
    if (onProgress) onProgress(index + 1, items.length, ok, failed);
  }
  return { total: items.length, ok, failed };
}

/** 按 ID 补全档案字段。 */
export async function lookupById(id, type = "movie") {
  const found = await posterById(id, type);
  if (!found) return null;
  const d = found.detail;
  return {
    doubanID: d.doubanID, title: d.title, year: d.year, rating: d.rating,
    ...(type === "book"
      ? { author: d.author, pages: d.pages, pubdate: d.pubdate }
      : { director: d.directors.join(" / "), genre: d.genres.join(" / "), runtime: d.runtime }),
  };
}

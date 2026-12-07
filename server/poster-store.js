// 海报磁盘缓存：内存 Map 一重启就没了，而且失败会被永久记住——
// 豆瓣偶尔 403/超时，那张图就再也不出现。这里用「文件 + 元数据」解决：
//   成功 → 落盘，跨重启复用；
//   失败 → 记录尝试次数与时间，按指数退避重试，不会一直空着。
import { mkdir, readFile, writeFile, rename, unlink } from "node:fs/promises";
import { createHash } from "node:crypto";
import { join } from "node:path";

const FRESH_DAYS = 180;      // 超过这个天数视为可刷新（仍在有效期内继续可用）
const BASE_BACKOFF_MS = 60 * 60 * 1000; // 首次失败 1 小时后重试
const MAX_BACKOFF_MS = 7 * 24 * 60 * 60 * 1000;

const hash = (key) => createHash("sha256").update(key).digest("hex").slice(0, 40);
const now = () => Date.now();

export function createPosterStore(dir) {
  const binPath = (key) => join(dir, `${hash(key)}.bin`);
  const metaPath = (key) => join(dir, `${hash(key)}.json`);

  async function readMeta(key) {
    try { return JSON.parse(await readFile(metaPath(key), "utf8")); } catch (_) { return null; }
  }

  /** 有文件且元数据标记 ok 才算命中。 */
  async function read(key) {
    const meta = await readMeta(key);
    if (!meta?.ok) return null;
    try {
      const body = await readFile(binPath(key));
      return { body, type: meta.type || "image/jpeg", detail: meta.detail || null, meta };
    } catch (_) { return null; }
  }

  async function write(key, buffer, type, detail = null) {
    await mkdir(dir, { recursive: true });
    const tmp = `${binPath(key)}.${now()}.tmp`;
    await writeFile(tmp, buffer);
    await rename(tmp, binPath(key));
    const meta = { key, ok: true, type, bytes: buffer.length, detail, fetchedAt: now(), attempts: 0, lastError: "", lastTryAt: now() };
    await writeFile(metaPath(key), JSON.stringify(meta), "utf8");
    return meta;
  }

  async function markFailure(key, error) {
    const prev = await readMeta(key);
    const meta = {
      key, ok: false, type: "", bytes: 0, detail: null,
      fetchedAt: prev?.fetchedAt || 0,
      attempts: (prev?.attempts || 0) + 1,
      lastError: String(error || "抓取失败").slice(0, 200),
      lastTryAt: now(),
    };
    await mkdir(dir, { recursive: true });
    await writeFile(metaPath(key), JSON.stringify(meta), "utf8");
    return meta;
  }

  async function forget(key) {
    await unlink(binPath(key)).catch(() => {});
    await unlink(metaPath(key)).catch(() => {});
  }

  /** 该不该现在就重试：成功过的按新鲜度判断，失败过的按退避。 */
  function shouldTry(meta) {
    if (!meta) return true;
    if (meta.ok) return now() - (meta.fetchedAt || 0) > FRESH_DAYS * 86400000;
    const wait = Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * 2 ** Math.max(0, (meta.attempts || 1) - 1));
    return now() - (meta.lastTryAt || 0) >= wait;
  }

  function retryAfterSeconds(meta) {
    if (!meta || meta.ok) return 0;
    const wait = Math.min(MAX_BACKOFF_MS, BASE_BACKOFF_MS * 2 ** Math.max(0, (meta.attempts || 1) - 1));
    return Math.max(0, Math.ceil((wait - (now() - (meta.lastTryAt || 0))) / 1000));
  }

  async function stats() {
    let cached = 0, failed = 0, pending = 0;
    const { readdir } = await import("node:fs/promises");
    let files = [];
    try { files = await readdir(dir); } catch (_) { return { cached: 0, failed: 0, pending: 0 }; }
    for (const name of files.filter((f) => f.endsWith(".json"))) {
      try {
        const meta = JSON.parse(await readFile(join(dir, name), "utf8"));
        if (meta.ok) cached++; else { failed++; if (shouldTry(meta)) pending++; }
      } catch (_) { /* 读坏的文件忽略 */ }
    }
    return { cached, failed, pending };
  }

  return { read, write, readMeta, markFailure, forget, shouldTry, retryAfterSeconds, stats };
}

import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const SCRYPT_KEYLEN = 64;
const SCRYPT_PARAMS = { N: 16_384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
export const SESSION_TTL_MS = Number(process.env.ERP_SESSION_TTL_DAYS || 7) * 24 * 60 * 60 * 1000;
export const SESSION_COOKIE = "erp_session";

export function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = scryptSync(String(password), salt, SCRYPT_KEYLEN, SCRYPT_PARAMS);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export function verifyPassword(password, stored) {
  try {
    const [scheme, saltText, hashText] = String(stored || "").split("$");
    if (scheme !== "scrypt" || !saltText || !hashText) return false;
    const expected = Buffer.from(hashText, "base64");
    const actual = scryptSync(String(password), Buffer.from(saltText, "base64"), expected.length, SCRYPT_PARAMS);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch (_) {
    return false;
  }
}

export function newSessionToken() {
  return randomBytes(32).toString("base64url");
}

// Only the SHA-256 digest of the session token is stored, so a leaked
// users/sessions snapshot cannot be replayed as a valid login.
export function hashToken(token) {
  return createHash("sha256").update(String(token)).digest("base64");
}

export function validateUsername(value) {
  const username = String(value || "").trim().toLowerCase();
  if (!/^[a-z0-9_.-]{2,32}$/.test(username)) {
    throw Object.assign(new Error("用户名需为 2-32 位小写字母、数字或 . _ -"), { statusCode: 422 });
  }
  return username;
}

export function validatePassword(value) {
  const password = String(value || "");
  if (password.length < 8 || password.length > 128) {
    throw Object.assign(new Error("密码长度需在 8-128 位之间"), { statusCode: 422 });
  }
  return password;
}

/**
 * Fixed-window in-memory limiter for auth endpoints, keyed by client IP and
 * action. Keeps credential stuffing from a single address cheap to reject.
 */
export class RateLimiter {
  constructor({ windowMs = 15 * 60 * 1000, max = 10 } = {}) {
    this.windowMs = windowMs;
    this.max = max;
    this.hits = new Map();
  }

  check(key) {
    const now = Date.now();
    const entry = this.hits.get(key);
    if (!entry || entry.resetAt <= now) {
      this.hits.set(key, { count: 1, resetAt: now + this.windowMs });
      return true;
    }
    entry.count += 1;
    return entry.count <= this.max;
  }

  reset(key) {
    this.hits.delete(key);
  }
}

export function clientKey(request) {
  const forwarded = request.headers["x-forwarded-for"];
  const ip = typeof forwarded === "string" ? forwarded.split(",")[0].trim() : request.socket?.remoteAddress || "unknown";
  return ip;
}

export function parseCookies(request) {
  const header = request.headers.cookie;
  const cookies = {};
  if (typeof header !== "string") return cookies;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index <= 0) continue;
    cookies[part.slice(0, index).trim()] = decodeURIComponent(part.slice(index + 1).trim());
  }
  return cookies;
}

export function sessionCookie(token, request) {
  const secure = request.socket?.encrypted || request.headers["x-forwarded-proto"] === "https";
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}${secure ? "; Secure" : ""}`;
}

export function clearedSessionCookie() {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

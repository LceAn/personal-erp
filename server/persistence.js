import { appendFile, copyFile, mkdir, open, readFile, readdir, rename, rm, stat } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { seededState, isValidState, upgradeState } from "../Web/model.js";
import { hashPassword, hashToken, newSessionToken, validatePassword, validateUsername, verifyPassword, SESSION_TTL_MS } from "./auth.js";
import { generateVAPIDKeys as generatePushKeys } from "./push.js";

export class PersistenceError extends Error {
  constructor(message, cause) {
    super(message, { cause });
    this.name = "PersistenceError";
  }
}

export function validateState(value) {
  if (!isValidState(value)) throw new PersistenceError("状态数据格式无效");
  return upgradeState(value);
}

async function fileFingerprint(filePath) {
  const stats = await stat(filePath);
  return `${stats.size}:${stats.mtimeMs}`;
}

export class JsonFileStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.updateQueue = Promise.resolve();
    this.cache = null;
  }

  async init(initialState = null) {
    await mkdir(dirname(this.filePath), { recursive: true });
    let stored, normalized;
    try {
      stored = JSON.parse(await readFile(this.filePath, "utf8"));
      normalized = validateState(stored);
    } catch (error) {
      // 读不到文件（权限、磁盘错误）不等于内容损坏，原样抛出，绝不能换成空账本。
      if (error?.code && error.code !== "ENOENT") throw new PersistenceError("无法读取本地 ERP 数据", error);
      if (error?.code !== "ENOENT") {
        // Preserve a broken file for recovery, then start from a clean seed.
        const backupPath = `${this.filePath}.invalid-${Date.now()}`;
        try { await rename(this.filePath, backupPath); } catch (_) { /* best effort */ }
      }
      await this.save(initialState || seededState());
      return;
    }
    // 账本本身是好的，只是要补上新版本的字段。这一步失败就让调用方重试，旧文件保持不动。
    if (JSON.stringify(stored) !== JSON.stringify(normalized)) await this.save(normalized);
    else this.cache = { fingerprint: await fileFingerprint(this.filePath), state: normalized };
  }

  async load() {
    try {
      // stat() is an order of magnitude cheaper than read+parse+validate, and
      // keeps the cache correct when the file is edited outside this process.
      const fingerprint = await fileFingerprint(this.filePath);
      if (this.cache && this.cache.fingerprint === fingerprint) return this.cache.state;
      const state = validateState(JSON.parse(await readFile(this.filePath, "utf8")));
      this.cache = { fingerprint, state };
      return state;
    } catch (error) {
      throw new PersistenceError("无法读取本地 ERP 数据", error);
    }
  }

  async save(state) {
    const normalized = validateState(state);
    await mkdir(dirname(this.filePath), { recursive: true });
    const temporaryPath = `${this.filePath}.tmp-${process.pid}-${randomBytes(4).toString('hex')}`;
    try {
      // fsync before rename: a crash right after the rename can then never
      // leave an empty or half-written ledger behind.
      const handle = await open(temporaryPath, "w");
      try {
        await handle.writeFile(`${JSON.stringify(normalized, null, 2)}\n`, "utf8");
        await handle.sync();
      } finally {
        await handle.close();
      }
      // Best-effort snapshot of the previous ledger: one file rollback away
      // if a bad import ever needs to be undone.
      try { await copyFile(this.filePath, `${this.filePath}.prev`); } catch (_) { /* first save has no predecessor */ }
      // rename() keeps the temp file's mtime, so the fingerprint below stays
      // valid for the final file and there is no stat/rename race window.
      const fingerprint = await fileFingerprint(temporaryPath);
      await rename(temporaryPath, this.filePath);
      this.cache = { fingerprint, state: normalized };
    } catch (error) {
      this.cache = null;
      throw new PersistenceError("无法保存本地 ERP 数据", error);
    }
    return normalized;
  }

  async update(mutator) {
    const operation = this.updateQueue.then(async () => {
      const current = await this.load();
      const next = validateState(await mutator(current));
      await this.save(next);
      return next;
    });
    this.updateQueue = operation.catch(() => undefined);
    return operation;
  }

  async close() {}
  get name() { return "json"; }
}

export class MySQLStore {
  constructor({ url, host, port, user, password, database, stateID = "default", pool = null, ownsPool = true, seedState = null }) {
    this.config = url || { host, port, user, password, database };
    this.stateID = stateID;
    // Multi-user mode passes a shared pool in and takes over the DDL itself;
    // standalone stores own their pool and their table bootstrap.
    this.pool = pool;
    this.ownsPool = ownsPool;
    this.seedState = seedState;
  }

  freshState() {
    return this.seedState ? this.seedState() : seededState();
  }

  async init() {
    if (!this.pool) {
      let mysql;
      try {
        mysql = await import("mysql2/promise");
      } catch (error) {
        throw new PersistenceError("MySQL 模式需要先安装 mysql2（npm install mysql2）", error);
      }
      this.pool = mysql.createPool(typeof this.config === "string" ? this.config : { ...this.config, waitForConnections: true, connectionLimit: 5, charset: "utf8mb4" });
    }
    if (!this.ownsPool) return;
    await this.pool.execute(`CREATE TABLE IF NOT EXISTS erp_state (
      state_id VARCHAR(128) NOT NULL PRIMARY KEY,
      state_json JSON NOT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
    const [rows] = await this.pool.execute("SELECT state_json FROM erp_state WHERE state_id = ? LIMIT 1", [this.stateID]);
    if (!rows.length) await this.save(seededState());
    else {
      const stored = typeof rows[0].state_json === "string" ? JSON.parse(rows[0].state_json) : rows[0].state_json;
      const normalized = validateState(stored);
      if (JSON.stringify(stored) !== JSON.stringify(normalized)) await this.save(normalized);
    }
  }

  async load() {
    try {
      const [rows] = await this.pool.execute("SELECT state_json FROM erp_state WHERE state_id = ? LIMIT 1", [this.stateID]);
      if (!rows.length) return this.save(this.freshState());
      return validateState(typeof rows[0].state_json === "string" ? JSON.parse(rows[0].state_json) : rows[0].state_json);
    } catch (error) {
      throw new PersistenceError("无法读取 MySQL ERP 数据", error);
    }
  }

  async save(state) {
    const normalized = validateState(state);
    try {
      await this.pool.execute(
        `INSERT INTO erp_state (state_id, state_json) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE state_json = VALUES(state_json)`,
        [this.stateID, JSON.stringify(normalized)]
      );
      return normalized;
    } catch (error) {
      throw new PersistenceError("无法保存 MySQL ERP 数据", error);
    }
  }

  async update(mutator) {
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.execute("SELECT state_json FROM erp_state WHERE state_id = ? FOR UPDATE", [this.stateID]);
      const current = rows.length
        ? validateState(typeof rows[0].state_json === "string" ? JSON.parse(rows[0].state_json) : rows[0].state_json)
        : this.freshState();
      const next = validateState(await mutator(current));
      await connection.execute(
        `INSERT INTO erp_state (state_id, state_json) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE state_json = VALUES(state_json)`,
        [this.stateID, JSON.stringify(next)]
      );
      await connection.commit();
      return next;
    } catch (error) {
      try { await connection.rollback(); } catch (_) { /* best effort */ }
      if (error instanceof PersistenceError || error?.name === "ValidationError") throw error;
      throw new PersistenceError("无法原子更新 MySQL ERP 数据", error);
    } finally {
      connection.release();
    }
  }

  async close() {
    if (this.pool && this.ownsPool) await this.pool.end();
  }
  get name() { return "mysql"; }
}

async function atomicWriteJSON(filePath, value) {
  const temporaryPath = `${filePath}.tmp-${process.pid}-${Date.now()}`;
  const handle = await open(temporaryPath, "w");
  try {
    await handle.writeFile(`${JSON.stringify(value, null, 2)}\n`, "utf8");
    await handle.sync();
  } finally {
    await handle.close();
  }
  await rename(temporaryPath, filePath);
}

export const STATE_DDL = `CREATE TABLE IF NOT EXISTS erp_state (
  state_id VARCHAR(128) NOT NULL PRIMARY KEY,
  state_json JSON NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`;

const USER_DDL = `CREATE TABLE IF NOT EXISTS erp_user (
  id CHAR(36) NOT NULL PRIMARY KEY,
  username VARCHAR(64) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  display_name VARCHAR(64) NOT NULL DEFAULT '',
  role VARCHAR(16) NOT NULL DEFAULT 'member',
  disabled TINYINT(1) NOT NULL DEFAULT 0,
  last_login_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`;

// Pre-role deployments: add the new columns and promote the oldest account.
const USER_MIGRATIONS = [
  "ALTER TABLE erp_user ADD COLUMN role VARCHAR(16) NOT NULL DEFAULT 'member'",
  "ALTER TABLE erp_user ADD COLUMN disabled TINYINT(1) NOT NULL DEFAULT 0",
  "ALTER TABLE erp_user ADD COLUMN totp_secret VARCHAR(64) NULL",
  "ALTER TABLE erp_user ADD COLUMN totp_enabled TINYINT(1) NOT NULL DEFAULT 0",
  "ALTER TABLE erp_user ADD COLUMN backup_codes TEXT NULL",
  "ALTER TABLE erp_user ADD COLUMN last_login_at TIMESTAMP NULL",
  "ALTER TABLE erp_user ADD COLUMN shared_ledger TINYINT(1) NOT NULL DEFAULT 0",
  "ALTER TABLE erp_user ADD COLUMN shared_role VARCHAR(16) NOT NULL DEFAULT ''",
  "ALTER TABLE erp_user ADD COLUMN profile_avatar MEDIUMTEXT NULL",
];

const SESSION_DDL = `CREATE TABLE IF NOT EXISTS erp_session (
  token_hash CHAR(44) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP NULL,
  user_agent VARCHAR(200) NOT NULL DEFAULT '',
  INDEX idx_erp_session_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`;

const SESSION_MIGRATIONS = [
  "ALTER TABLE erp_session ADD COLUMN created_at TIMESTAMP NULL",
  "ALTER TABLE erp_session ADD COLUMN user_agent VARCHAR(200) NOT NULL DEFAULT ''",
];

const AUDIT_DDL = `CREATE TABLE IF NOT EXISTS erp_audit (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  logged_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  event VARCHAR(48) NOT NULL,
  username VARCHAR(64) NOT NULL DEFAULT '',
  detail VARCHAR(255) NOT NULL DEFAULT ''
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`;

const SNAPSHOT_DDL = `CREATE TABLE IF NOT EXISTS erp_snapshot (
  user_id CHAR(36) NOT NULL,
  day DATE NOT NULL,
  net_worth DOUBLE NOT NULL DEFAULT 0,
  assets DOUBLE NOT NULL DEFAULT 0,
  liabilities DOUBLE NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`;

const PUSH_DDL = `CREATE TABLE IF NOT EXISTS erp_push (
  user_id CHAR(36) NOT NULL,
  endpoint VARCHAR(500) NOT NULL PRIMARY KEY,
  p256dh VARCHAR(255) NOT NULL DEFAULT '',
  auth VARCHAR(64) NOT NULL DEFAULT '',
  INDEX idx_erp_push_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`;

const VAPID_DDL = `CREATE TABLE IF NOT EXISTS erp_vapid (
  id INT NOT NULL PRIMARY KEY,
  public_key VARCHAR(128) NOT NULL,
  private_key VARCHAR(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`;

const PUSH_SENT_DDL = `CREATE TABLE IF NOT EXISTS erp_push_sent (
  user_id CHAR(36) NOT NULL,
  prompt_id VARCHAR(128) NOT NULL,
  day DATE NOT NULL,
  PRIMARY KEY (user_id, prompt_id, day)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`;

/**
 * Brand-new users start from a functional account skeleton (payroll needs
 * its cash/provident/medical accounts) without any demo ledger entries.
 */
export function starterState() {
  const state = seededState();
  state.logs = [];
  state.commitments = [];
  state.benefits = [];
  state.possessions = [];
  state.memberships = [];
  state.socialSecurity = [];
  state.hobbies = [];
  state.monthlyBudgets = [];
  state.payrollYTDTaxableIncome = 0;
  state.payrollYTDTaxPaid = 0;
  // 新用户从零开始：只保留薪资拆分必需的现金/公积金/医保骨架（ID 不变），
  // 去掉示例信用卡和品牌名，期初余额全部清零。
  state.accounts = state.accounts
    .filter((item) => ["cash", "restrictedAsset"].includes(item.kind))
    .map((item) => ({
      ...item,
      openingBalance: 0,
      name: item.id === "cmb_debit" ? "现金账户" : item.id === "alipay" ? "零钱账户" : item.name,
      institution: "",
    }));
  return state;
}

let timingEqualizerHash = null;
function dummyPasswordHash() {
  timingEqualizerHash ||= hashPassword("timing-equalizer");
  return timingEqualizerHash;
}

function toPublicUser(user) {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName || user.username,
    createdAt: user.createdAt || null,
    totpEnabled: user.totpEnabled === true,
    role: user.role === "admin" ? "admin" : "member",
    disabled: user.disabled === true,
    sharedLedger: user.sharedLedger === true,
    sharedRole: user.sharedRole === "read" ? "read" : user.sharedLedger === true ? "write" : undefined,
  };
}

function assertAtLeastOneAdmin(users, targetID, change) {
  const admins = users.filter((item) => item.role === "admin" && item.disabled !== true && item.id !== targetID);
  if (admins.length === 0) {
    throw Object.assign(new Error("至少需要保留一个启用中的管理员"), { statusCode: 422 });
  }
}

export class MultiUserJsonStore {
  constructor({ directory, registrationEnabled = true, sessionTTLMs = SESSION_TTL_MS } = {}) {
    this.directory = directory;
    this.usersFile = join(directory, "users.json");
    this.sessionsFile = join(directory, "sessions.json");
    this.registrationEnabled = registrationEnabled;
    this.sessionTTLMs = sessionTTLMs;
    this.users = [];
    this.sessions = new Map();
    this.stateStores = new Map();
    this.initializedStores = new Set();
    this.authQueue = Promise.resolve();
    this.usersWriteQueue = Promise.resolve();
  }

  async init() {
    await mkdir(this.directory, { recursive: true });
    try {
      const parsed = JSON.parse(await readFile(this.usersFile, "utf8"));
      this.users = Array.isArray(parsed.users) ? parsed.users : [];
    } catch (_) {
      this.users = [];
    }
    try {
      const parsed = JSON.parse(await readFile(this.sessionsFile, "utf8"));
      const now = Date.now();
      for (const [hash, entry] of Object.entries(parsed.sessions || {})) {
        if (entry && entry.userID && entry.expiresAt > now) this.sessions.set(hash, entry);
      }
    } catch (_) {
      // Expired or missing session files simply start empty.
    }
    // Pre-role deployments: promote the oldest account so an admin always exists.
    if (this.users.length > 0 && !this.users.some((item) => item.role === "admin")) {
      const oldest = [...this.users].sort((a, b) => String(a.createdAt || "").localeCompare(String(b.createdAt || "")))[0];
      oldest.role = "admin";
      await this.persistUsers();
    }
    return this;
  }

  persistUsers() {
    const operation = this.usersWriteQueue.then(() => writePrivateStorageJSON(this.usersFile, { users: this.users }));
    this.usersWriteQueue = operation.catch(() => {});
    return operation;
  }

  persistSessions() {
    return atomicWriteJSON(this.sessionsFile, { sessions: Object.fromEntries(this.sessions) });
  }

  register({ username, password, displayName }) {
    const operation = this.authQueue.then(async () => {
      if (!this.registrationEnabled) throw Object.assign(new Error("当前已关闭注册，请联系管理员"), { statusCode: 403 });
      const normalized = validateUsername(username);
      validatePassword(password);
      if (this.users.some((item) => item.username === normalized)) {
        throw Object.assign(new Error("该用户名已被注册"), { statusCode: 409 });
      }
      const now = new Date().toISOString();
      const user = {
        id: randomUUID(),
        username: normalized,
        passwordHash: hashPassword(password),
        displayName: String(displayName || "").trim().slice(0, 64) || normalized,
        createdAt: now,
        lastLoginAt: now, // B-08: 注册即视为一次登录
        role: this.users.length === 0 ? "admin" : "member",
      };
      // The first registered account adopts the legacy single-user ledger so
      // existing data/state.json content is not stranded.
      let initialState = null;
      const legacyPath = join(this.directory, "state.json");
      if (this.users.length === 0) {
        try {
          initialState = validateState(JSON.parse(await readFile(legacyPath, "utf8")));
          await rename(legacyPath, join(this.directory, `state.imported-${Date.now()}.json`));
        } catch (_) {
          initialState = null;
        }
      }
      this.users.push(user);
      await this.persistUsers();
      await this.stateStoreFor(user);
      if (initialState) await this.stateStores.get(user.id).save(initialState);
      return user;
    });
    this.authQueue = operation.catch(() => undefined);
    return operation;
  }

  async login({ username, password }) {
    const normalized = String(username || "").trim().toLowerCase();
    const user = this.users.find((item) => item.username === normalized);
    // A scrypt run happens either way so response timing cannot enumerate users.
    const ok = verifyPassword(password, user ? user.passwordHash : dummyPasswordHash());
    if (!user || !ok) throw Object.assign(new Error("用户名或密码不正确"), { statusCode: 401 });
    if (user.disabled === true) throw Object.assign(new Error("账户已被禁用，请联系管理员"), { statusCode: 403 });
    const previousLoginAt = user.lastLoginAt || null;
    user.lastLoginAt = new Date().toISOString();
    await this.persistUsers();
    return { user, previousLoginAt };
  }

  async createSession(userID, meta = {}) {
    // Cap concurrent sessions per user; evict the oldest beyond the limit.
    const MAX_SESSIONS = 20;
    const own = [...this.sessions.entries()]
      .filter(([, entry]) => entry.userID === userID && entry.expiresAt > Date.now())
      .sort((a, b) => (a[1].createdAt || a[1].expiresAt) - (b[1].createdAt || b[1].expiresAt));
    for (const [hash] of own.slice(0, Math.max(0, own.length + 1 - MAX_SESSIONS))) {
      this.sessions.delete(hash);
    }
    const token = newSessionToken();
    this.sessions.set(hashToken(token), {
      userID,
      expiresAt: Date.now() + this.sessionTTLMs,
      createdAt: new Date().toISOString(),
      userAgent: String(meta.userAgent || "").slice(0, 200),
    });
    await this.persistSessions();
    return token;
  }

  async listSessions(userID) {
    return [...this.sessions.entries()]
      .filter(([, entry]) => entry.userID === userID && entry.expiresAt > Date.now())
      .map(([hash, entry]) => ({ id: hash.slice(0, 12), expiresAt: new Date(entry.expiresAt).toISOString(), createdAt: entry.createdAt || null, userAgent: entry.userAgent || "" }))
      .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  }

  async revokeSession(userID, sessionIDPrefix) {
    let revoked = false;
    for (const [hash, entry] of this.sessions) {
      if (entry.userID === userID && hash.startsWith(sessionIDPrefix)) {
        this.sessions.delete(hash);
        revoked = true;
      }
    }
    if (revoked) await this.persistSessions();
    return revoked;
  }

  async verifySession(token) {
    if (!token) return null;
    const hash = hashToken(token);
    const entry = this.sessions.get(hash);
    if (!entry) return null;
    const now = Date.now();
    if (entry.expiresAt <= now) {
      this.sessions.delete(hash);
      await this.persistSessions();
      return null;
    }
    // Sliding renewal: sessions that pass the halfway point of their TTL are
    // extended, so active users are never logged out mid-work.
    if (entry.expiresAt - now < this.sessionTTLMs / 2) {
      entry.expiresAt = now + this.sessionTTLMs;
      await this.persistSessions();
    }
    return this.users.find((item) => item.id === entry.userID) || null;
  }

  async destroySession(token) {
    if (!token) return;
    this.sessions.delete(hashToken(token));
    await this.persistSessions();
  }

  async destroyUserSessions(userID, keepHash = null) {
    let changed = false;
    for (const [hash, entry] of this.sessions) {
      if (entry.userID === userID && hash !== keepHash) {
        this.sessions.delete(hash);
        changed = true;
      }
    }
    if (changed) await this.persistSessions();
  }

  async changePassword(user, currentPassword, newPassword) {
    if (!verifyPassword(currentPassword, user.passwordHash)) {
      throw Object.assign(new Error("当前密码不正确"), { statusCode: 401 });
    }
    validatePassword(newPassword);
    const stored = this.users.find((item) => item.id === user.id);
    if (!stored) throw Object.assign(new Error("账户不存在"), { statusCode: 404 });
    stored.passwordHash = hashPassword(newPassword);
    await this.persistUsers();
  }

  async updateProfile(userID, displayName) {
    const stored = this.users.find((item) => item.id === userID);
    if (!stored) throw Object.assign(new Error("账户不存在"), { statusCode: 404 });
    stored.displayName = String(displayName || "").trim().slice(0, 64) || stored.username;
    await this.persistUsers();
    return toPublicUser(stored);
  }

  getAvatar(userID) {
    return this.users.find(item => item.id === userID)?.profileAvatar || "";
  }

  updateAvatar(userID, avatar) {
    const operation = this.authQueue.then(async () => {
      const stored = this.users.find(item => item.id === userID);
      if (!stored) throw Object.assign(new Error("账户不存在"), { statusCode: 404 });
      const previous = stored.profileAvatar;
      stored.profileAvatar = avatar || null;
      try { await this.persistUsers(); }
      catch (error) { stored.profileAvatar = previous; throw error; }
    });
    this.authQueue = operation.catch(() => {});
    return operation;
  }

  async deleteAccount(userID, password) {
    const operation = this.authQueue.then(async () => {
      const stored = this.users.find((item) => item.id === userID);
      if (!stored || !verifyPassword(password, stored.passwordHash)) {
        throw Object.assign(new Error("密码不正确"), { statusCode: 401 });
      }
      this.users = this.users.filter((item) => item.id !== userID);
      await this.persistUsers();
      await this.destroyUserSessions(userID);
      for (const suffix of ["", ".prev"]) {
        try { await rm(join(this.directory, `state-${userID}.json${suffix}`), { force: true }); }
        catch (_) { /* best effort */ }
      }
      this.stateStores.delete(userID);
      this.initializedStores.delete(userID);
      return true;
    });
    this.authQueue = operation.catch(() => undefined);
    return operation;
  }

  async stateStoreFor(user) {
    // Users flagged as sharedLedger read/write one shared pool, enabling
    // household bookkeeping without a separate auth system.
    const ledgerID = user.sharedLedger === true ? "shared" : user.id;
    let store = this.stateStores.get(ledgerID);
    if (!store) {
      store = new JsonFileStore(join(this.directory, ledgerID === "shared" ? "state-shared.json" : `state-${ledgerID}.json`));
      this.stateStores.set(ledgerID, store);
    }
    if (!this.initializedStores.has(ledgerID)) {
      // 打开页面时会同时来好几个请求；同一账本只初始化一次，其余等它完成。
      this.initializing ||= new Map();
      let pending = this.initializing.get(ledgerID);
      if (!pending) {
        pending = store.init(starterState()).then(() => { this.initializedStores.add(ledgerID); }).finally(() => this.initializing.delete(ledgerID));
        this.initializing.set(ledgerID, pending);
      }
      await pending;
    }
    return store;
  }

  // 两步验证：getAuthUser 返回内部全量字段（含哈希，仅服务端使用）。
  async getAuthUser(userID) {
    const user = this.users.find((item) => item.id === userID);
    return user ? { ...user } : null;
  }
  async updateTotp(userID, patch = {}) {
    const index = this.users.findIndex((item) => item.id === userID);
    if (index < 0) throw Object.assign(new Error("用户不存在"), { statusCode: 404 });
    this.users[index] = { ...this.users[index], ...patch };
    await this.persistUsers();
    return { ...this.users[index] };
  }
  async consumeBackupCode(userID, code) {
    const user = this.users.find((item) => item.id === userID);
    const codes = Array.isArray(user?.backupCodes) ? user.backupCodes : [];
    const hash = createHash("sha256").update(String(code || "").toUpperCase().trim()).digest("hex");
    const index = codes.indexOf(hash);
    if (index < 0) return false;
    codes.splice(index, 1);
    await this.updateTotp(userID, { backupCodes: codes });
    return true;
  }

  async adminListUsers() {
    const rows = [];
    const sessionCounts = new Map();
    const now = Date.now();
    for (const session of this.sessions.values()) {
      if (session.expiresAt > now) sessionCounts.set(session.userID, (sessionCounts.get(session.userID) || 0) + 1);
    }
    for (const user of this.users) {
      let ledgerSize = 0;
      try { ledgerSize = (await stat(join(this.directory, `state-${user.sharedLedger ? "shared" : user.id}.json`))).size; } catch (_) { /* no ledger yet */ }
      const sessionCount = sessionCounts.get(user.id) || 0;
      rows.push({ ...toPublicUser(user), ledgerSize, sessionCount, lastLoginAt: user.lastLoginAt || null });
    }
    return rows;
  }

  async adminUpdateUser(userID, patch = {}) {
    const stored = this.users.find((item) => item.id === userID);
    if (!stored) throw Object.assign(new Error("用户不存在"), { statusCode: 404 });
    if (patch.disabled !== undefined) {
      if (stored.role === "admin" && patch.disabled === true) assertAtLeastOneAdmin(this.users, stored.id);
      stored.disabled = patch.disabled === true;
      if (stored.disabled) await this.destroyUserSessions(stored.id);
    }
    if (patch.role !== undefined) {
      if (!["admin", "member"].includes(patch.role)) throw Object.assign(new Error("角色无效"), { statusCode: 422 });
      if (stored.role === "admin" && patch.role === "member") assertAtLeastOneAdmin(this.users, stored.id);
      stored.role = patch.role;
    }
    if (patch.displayName !== undefined) {
      stored.displayName = String(patch.displayName || "").trim().slice(0, 64) || stored.username;
    }
    if (patch.sharedLedger !== undefined) {
      stored.sharedLedger = patch.sharedLedger === true;
      stored.sharedRole = undefined;
      this.initializedStores.delete(stored.id);
      this.stateStores.delete(stored.id);
    }
    if (patch.sharedRole !== undefined) {
      if (!["write", "read"].includes(patch.sharedRole)) throw Object.assign(new Error("共享权限无效"), { statusCode: 422 });
      stored.sharedLedger = true;
      stored.sharedRole = patch.sharedRole;
      this.initializedStores.delete(stored.id);
      this.stateStores.delete(stored.id);
    }
    await this.persistUsers();
    return toPublicUser(stored);
  }

  async adminResetPassword(userID) {
    const stored = this.users.find((item) => item.id === userID);
    if (!stored) throw Object.assign(new Error("用户不存在"), { statusCode: 404 });
    const temporaryPassword = `temp-${randomBytes(6).toString("base64url")}`;
    stored.passwordHash = hashPassword(temporaryPassword);
    // An explicit credential reset also restores sign-in: the admin hands the
    // temporary password over on purpose.
    stored.disabled = false;
    await this.persistUsers();
    await this.destroyUserSessions(stored.id);
    return { temporaryPassword };
  }

  async adminDeleteUser(userID) {
    const operation = this.authQueue.then(async () => {
      const stored = this.users.find((item) => item.id === userID);
      if (!stored) throw Object.assign(new Error("用户不存在"), { statusCode: 404 });
      if (stored.role === "admin") assertAtLeastOneAdmin(this.users, stored.id);
      this.users = this.users.filter((item) => item.id !== userID);
      await this.persistUsers();
      await this.destroyUserSessions(userID);
      for (const suffix of ["", ".prev"]) {
        try { await rm(join(this.directory, `state-${userID}.json${suffix}`), { force: true }); }
        catch (_) { /* best effort */ }
      }
      this.stateStores.delete(userID);
      this.initializedStores.delete(userID);
      return true;
    });
    this.authQueue = operation.catch(() => undefined);
    return operation;
  }

  async audit(event, fields = {}) {
    const file = join(this.directory, "auth-events.jsonl");
    try {
      const stats = await stat(file);
      // Rotate before the audit file grows unbounded: keep one generation.
      if (stats.size > 2_000_000) await rename(file, `${file}.1`);
    } catch (_) { /* first event has no file yet */ }
    const line = JSON.stringify({ at: new Date().toISOString(), event, ...fields });
    try { await appendFile(file, `${line}\n`, "utf8"); }
    catch (_) { /* best effort */ }
  }

  async listUserIDs() {
    return this.users.map((item) => item.id);
  }

  async readSnapshots(userID) {
    try {
      const parsed = JSON.parse(await readFile(join(this.directory, `snapshots-${userID}.json`), "utf8"));
      return Array.isArray(parsed.snapshots) ? parsed.snapshots : [];
    } catch (_) {
      return [];
    }
  }

  async upsertSnapshot(userID, entry) {
    const snapshots = await this.readSnapshots(userID);
    const index = snapshots.findIndex((item) => item.day === entry.day);
    if (index >= 0) snapshots[index] = entry;
    else snapshots.push(entry);
    snapshots.sort((a, b) => String(a.day).localeCompare(String(b.day)));
    try { await atomicWriteJSON(join(this.directory, `snapshots-${userID}.json`), { snapshots }); }
    catch (_) { /* best effort */ }
    return snapshots;
  }

  async savePushSubscription(userID, subscription) {
    const list = await this.listPushSubscriptions(userID);
    const index = list.findIndex((item) => item.endpoint === subscription.endpoint);
    if (index >= 0) list[index] = subscription;
    else list.push(subscription);
    try { await atomicWriteJSON(join(this.directory, `push-${userID}.json`), { subscriptions: list }); }
    catch (_) { /* best effort */ }
  }

  async listPushSubscriptions(userID) {
    try {
      const parsed = JSON.parse(await readFile(join(this.directory, `push-${userID}.json`), "utf8"));
      return Array.isArray(parsed.subscriptions) ? parsed.subscriptions : [];
    } catch (_) {
      return [];
    }
  }

  async removePushSubscription(userID, endpoint) {
    const list = (await this.listPushSubscriptions(userID)).filter((item) => item.endpoint !== endpoint);
    try { await atomicWriteJSON(join(this.directory, `push-${userID}.json`), { subscriptions: list }); }
    catch (_) { /* best effort */ }
  }

  async purgeExpiredSessions() {
    const now = Date.now();
    let changed = false;
    for (const [hash, entry] of this.sessions) {
      if (entry.expiresAt <= now) { this.sessions.delete(hash); changed = true; }
    }
    if (changed) await this.persistSessions();
    return true;
  }

  async getVAPIDKeys() {
    if (this.vapidKeys) return this.vapidKeys;
    try { this.vapidKeys = JSON.parse(await readFile(join(this.directory, "vapid.json"), "utf8")); }
    catch (_) { this.vapidKeys = null; }
    if (!this.vapidKeys?.publicKey || !this.vapidKeys?.privateKey) {
      this.vapidKeys = generatePushKeys();
      try { await atomicWriteJSON(join(this.directory, "vapid.json"), this.vapidKeys); }
      catch (_) { /* best effort */ }
    }
    return this.vapidKeys;
  }

  async filterUnsentPush(userID, promptIDs, day) {
    // `day` doubles as the channel namespace (plain day = browser push,
    // "<day>:webhook" = webhook), so channels never swallow each other's marks.
    let store = { days: {} };
    try { store = JSON.parse(await readFile(join(this.directory, `push-sent-${userID}.json`), "utf8")); }
    catch (_) { /* fresh */ }
    const ids = (store.days?.[day] || []).slice(-5000);
    return promptIDs.filter((id) => !ids.includes(id));
  }

  async markPushSent(userID, promptIDs, day) {
    let store = { days: {} };
    try { store = JSON.parse(await readFile(join(this.directory, `push-sent-${userID}.json`), "utf8")); }
    catch (_) { /* fresh */ }
    store.days = store.days || {};
    const existing = store.days[day] || [];
    store.days[day] = [...existing, ...promptIDs].slice(-5000);
    // Drop namespaces older than two days to keep the file small.
    for (const key of Object.keys(store.days)) {
      if (!key.startsWith(day.slice(0, 10))) delete store.days[key];
    }
    try { await atomicWriteJSON(join(this.directory, `push-sent-${userID}.json`), store); }
    catch (_) { /* best effort */ }
  }

  async readAudit(limit = 100) {
    try {
      const text = await readFile(join(this.directory, "auth-events.jsonl"), "utf8");
      return text.trim().split("\n").filter(Boolean).slice(-limit).map((line) => { try { return JSON.parse(line); } catch (_) { return null; } }).filter(Boolean).reverse();
    } catch (_) {
      return [];
    }
  }

  async stats() {
    let storageBytes = 0;
    let auditEvents = 0;
    try {
      const names = await readdir(this.directory);
      for (const name of names) {
        try { storageBytes += (await stat(join(this.directory, name))).size; } catch (_) { /* raced away */ }
      }
      const auditText = await readFile(join(this.directory, "auth-events.jsonl"), "utf8").catch(() => "");
      auditEvents = auditText.trim() ? auditText.trim().split("\n").length : 0;
    } catch (_) { /* directory missing */ }
    return { storage: "json", userCount: this.users.length, sessionCount: [...this.sessions.values()].filter(entry => entry.expiresAt > Date.now()).length, auditEvents, storageBytes };
  }

  async close() {}
  get name() { return "json"; }
  get userCount() { return this.users.length; }
  publicUser(user) { return toPublicUser(user); }
}

// Expose the same role and active ledger at sign-in, session refresh and in the directory.
function mysqlPublicUser(row) {
  return toPublicUser({
    id: row.id, username: row.username, displayName: row.display_name, role: row.role,
    disabled: Boolean(row.disabled), totpEnabled: Boolean(row.totp_enabled),
    sharedLedger: Boolean(row.shared_ledger), sharedRole: row.shared_ledger ? row.shared_role : undefined,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : null
  });
}

export class MultiUserMySQLStore {
  constructor({ url, host, port, user, password, database, registrationEnabled = true, sessionTTLMs = SESSION_TTL_MS }) {
    this.config = url || { host, port, user, password, database };
    this.registrationEnabled = registrationEnabled;
    this.sessionTTLMs = sessionTTLMs;
    this.pool = null;
    this.stateStores = new Map();
  }

  async init() {
    let mysql;
    try {
      mysql = await import("mysql2/promise");
    } catch (error) {
      throw new PersistenceError("MySQL 模式需要先安装 mysql2（npm install mysql2）", error);
    }
    this.pool = mysql.createPool(typeof this.config === "string" ? this.config : { ...this.config, waitForConnections: true, connectionLimit: 5, charset: "utf8mb4" });
    await this.pool.execute(STATE_DDL);
    await this.pool.execute(USER_DDL);
    await this.pool.execute(SESSION_DDL);
    await this.pool.execute(AUDIT_DDL);
    await this.pool.execute(SNAPSHOT_DDL);
    await this.pool.execute(PUSH_DDL);
    await this.pool.execute(VAPID_DDL);
    await this.pool.execute(PUSH_SENT_DDL);
    for (const migration of [...USER_MIGRATIONS, ...SESSION_MIGRATIONS]) {
      try { await this.pool.execute(migration); }
      catch (error) { if (error?.errno !== 1060) throw error; }
    }
    await this.pool.execute("DELETE FROM erp_session WHERE expires_at <= NOW()");
    const [admins] = await this.pool.execute("SELECT COUNT(*) AS total FROM erp_user WHERE role = 'admin'");
    if (Number(admins[0]?.total) === 0) {
      await this.pool.execute("UPDATE erp_user SET role = 'admin' ORDER BY created_at ASC LIMIT 1");
    }
    return this;
  }

  async register({ username, password, displayName }) {
    if (!this.registrationEnabled) throw Object.assign(new Error("当前已关闭注册，请联系管理员"), { statusCode: 403 });
    const normalized = validateUsername(username);
    validatePassword(password);
    const id = randomUUID();
    try {
      const [existing] = await this.pool.execute("SELECT COUNT(*) AS total FROM erp_user");
      const role = Number(existing[0]?.total) === 0 ? "admin" : "member";
      await this.pool.execute(
        "INSERT INTO erp_user (id, username, password_hash, display_name, role, last_login_at) VALUES (?, ?, ?, ?, ?, NOW())",
        [id, normalized, hashPassword(password), String(displayName || "").trim().slice(0, 64) || normalized, role]
      );
    } catch (error) {
      if (error?.code === "ER_DUP_ENTRY") throw Object.assign(new Error("该用户名已被注册"), { statusCode: 409 });
      throw new PersistenceError("无法创建用户", error);
    }
    const user = toPublicUser(await this.getAuthUser(id));
    await this.importLegacyStateOnce(id);
    await this.stateStoreFor(user);
    return user;
  }

  async importLegacyStateOnce(userID) {
    // First account adopts the pre-auth `default` ledger, mirroring the JSON flow.
    try {
      const [userRows] = await this.pool.execute("SELECT COUNT(*) AS total FROM erp_user");
      if (Number(userRows[0]?.total) !== 1) return;
      const [rows] = await this.pool.execute("SELECT state_json FROM erp_state WHERE state_id = 'default' LIMIT 1");
      if (!rows.length) return;
      const stored = typeof rows[0].state_json === "string" ? JSON.parse(rows[0].state_json) : rows[0].state_json;
      if (!isValidState(stored)) return;
      const payload = JSON.stringify(upgradeState(stored));
      await this.pool.execute(
        `INSERT INTO erp_state (state_id, state_json) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE state_json = VALUES(state_json)`,
        [userID, payload]
      );
      await this.pool.execute("DELETE FROM erp_state WHERE state_id = 'default'");
    } catch (_) {
      // Legacy import is best-effort; a fresh seed remains available.
    }
  }

  async getAuthUser(userID) {
    const [rows] = await this.pool.execute("SELECT id, username, password_hash, display_name, role, disabled, shared_ledger, shared_role, totp_secret, totp_enabled, backup_codes, created_at FROM erp_user WHERE id = ? LIMIT 1", [userID]);
    const row = rows[0];
    if (!row) return null;
    return { id: row.id, username: row.username, passwordHash: row.password_hash, displayName: row.display_name || row.username, role: row.role, disabled: Boolean(row.disabled), sharedLedger: Boolean(row.shared_ledger), sharedRole: row.shared_role, totpSecret: row.totp_secret || null, totpEnabled: Boolean(row.totp_enabled), backupCodes: row.backup_codes ? JSON.parse(row.backup_codes) : [], createdAt: new Date(row.created_at).toISOString() };
  }
  async updateTotp(userID, patch = {}) {
    const sets = [];
    const args = [];
    if (patch.totpSecret !== undefined) { sets.push("totp_secret = ?"); args.push(patch.totpSecret || null); }
    if (patch.totpEnabled !== undefined) { sets.push("totp_enabled = ?"); args.push(patch.totpEnabled ? 1 : 0); }
    if (patch.backupCodes !== undefined) { sets.push("backup_codes = ?"); args.push(patch.backupCodes ? JSON.stringify(patch.backupCodes) : null); }
    if (!sets.length) return this.getAuthUser(userID);
    args.push(userID);
    const [result] = await this.pool.execute(`UPDATE erp_user SET ${sets.join(", ")} WHERE id = ?`, args);
    if (!result.affectedRows) throw Object.assign(new Error("用户不存在"), { statusCode: 404 });
    return this.getAuthUser(userID);
  }
  async consumeBackupCode(userID, code) {
    const user = await this.getAuthUser(userID);
    const codes = Array.isArray(user?.backupCodes) ? [...user.backupCodes] : [];
    const hash = createHash("sha256").update(String(code || "").toUpperCase().trim()).digest("hex");
    const index = codes.indexOf(hash);
    if (index < 0) return false;
    codes.splice(index, 1);
    await this.updateTotp(userID, { backupCodes: codes });
    return true;
  }
  async login({ username, password }) {
    try {
      const normalized = String(username || "").trim().toLowerCase();
      const [rows] = await this.pool.execute("SELECT id, username, password_hash, display_name, role, disabled, last_login_at, totp_enabled, shared_ledger, shared_role, created_at FROM erp_user WHERE username = ? LIMIT 1", [normalized]);
      const row = rows[0];
      const ok = verifyPassword(password, row ? row.password_hash : dummyPasswordHash());
      if (!row || !ok) throw Object.assign(new Error("用户名或密码不正确"), { statusCode: 401 });
      if (row.disabled) throw Object.assign(new Error("账户已被禁用，请联系管理员"), { statusCode: 403 });
      const previousLoginAt = row.last_login_at ? new Date(row.last_login_at).toISOString() : null;
      await this.pool.execute("UPDATE erp_user SET last_login_at = NOW() WHERE id = ?", [row.id]);
      return { user: mysqlPublicUser(row), previousLoginAt };
    } catch (error) {
      if (error?.statusCode) throw error;
      throw new PersistenceError("无法读取用户数据", error);
    }
  }

  async createSession(userID, meta = {}) {
    const MAX_SESSIONS = 20;
    const [rows] = await this.pool.execute(
      "SELECT token_hash FROM erp_session WHERE user_id = ? AND expires_at > NOW() ORDER BY COALESCE(created_at, expires_at) ASC",
      [userID]
    );
    const excess = rows.slice(0, Math.max(0, rows.length + 1 - MAX_SESSIONS));
    for (const row of excess) {
      await this.pool.execute("DELETE FROM erp_session WHERE token_hash = ?", [row.token_hash]);
    }
    const token = newSessionToken();
    await this.pool.execute(
      "INSERT INTO erp_session (token_hash, user_id, expires_at, created_at, user_agent) VALUES (?, ?, ?, NOW(), ?)",
      [hashToken(token), userID, new Date(Date.now() + this.sessionTTLMs), String(meta.userAgent || "").slice(0, 200)]
    );
    return token;
  }

  async listSessions(userID) {
    const [rows] = await this.pool.execute(
      "SELECT token_hash, expires_at, created_at, user_agent FROM erp_session WHERE user_id = ? AND expires_at > NOW() ORDER BY COALESCE(created_at, expires_at) DESC",
      [userID]
    );
    return rows.map((row) => ({
      id: String(row.token_hash).slice(0, 12),
      expiresAt: new Date(row.expires_at).toISOString(),
      createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
      userAgent: row.user_agent || "",
    }));
  }

  async revokeSession(userID, sessionIDPrefix) {
    const [rows] = await this.pool.execute(
      "SELECT token_hash FROM erp_session WHERE user_id = ?",
      [userID]
    );
    let revoked = false;
    for (const row of rows) {
      if (String(row.token_hash).startsWith(sessionIDPrefix)) {
        await this.pool.execute("DELETE FROM erp_session WHERE token_hash = ?", [row.token_hash]);
        revoked = true;
      }
    }
    return revoked;
  }

  async verifySession(token) {
    if (!token) return null;
    const digest = hashToken(token);
    const [rows] = await this.pool.execute(
      "SELECT user_id, expires_at FROM erp_session WHERE token_hash = ? LIMIT 1",
      [digest]
    );
    const row = rows[0];
    if (!row) return null;
    const now = Date.now();
    const expiresAt = new Date(row.expires_at).getTime();
    if (expiresAt <= now) {
      await this.pool.execute("DELETE FROM erp_session WHERE token_hash = ?", [digest]);
      return null;
    }
    // Sliding renewal mirrors the JSON store: active sessions past the halfway
    // point of their TTL are extended instead of expiring mid-work.
    if (expiresAt - now < this.sessionTTLMs / 2) {
      await this.pool.execute("UPDATE erp_session SET expires_at = ? WHERE token_hash = ?", [
        new Date(now + this.sessionTTLMs),
        digest,
      ]);
    }
    const [users] = await this.pool.execute("SELECT id, username, display_name, role, disabled, shared_ledger, shared_role, totp_enabled, created_at FROM erp_user WHERE id = ? LIMIT 1", [row.user_id]);
    const user = users[0];
    if (!user || user.disabled) return null;
    return mysqlPublicUser(user);
  }

  async destroySession(token) {
    if (!token) return;
    await this.pool.execute("DELETE FROM erp_session WHERE token_hash = ?", [hashToken(token)]);
  }

  async destroyUserSessions(userID, keepHash = null) {
    if (keepHash) {
      await this.pool.execute("DELETE FROM erp_session WHERE user_id = ? AND token_hash <> ?", [userID, keepHash]);
    } else {
      await this.pool.execute("DELETE FROM erp_session WHERE user_id = ?", [userID]);
    }
  }

  async changePassword(user, currentPassword, newPassword) {
    const [rows] = await this.pool.execute("SELECT password_hash FROM erp_user WHERE id = ? LIMIT 1", [user.id]);
    const row = rows[0];
    if (!row || !verifyPassword(currentPassword, row.password_hash)) {
      throw Object.assign(new Error("当前密码不正确"), { statusCode: 401 });
    }
    validatePassword(newPassword);
    await this.pool.execute("UPDATE erp_user SET password_hash = ? WHERE id = ?", [hashPassword(newPassword), user.id]);
  }

  async updateProfile(userID, displayName) {
    const name = String(displayName || "").trim().slice(0, 64);
    const [result] = await this.pool.execute("UPDATE erp_user SET display_name = ? WHERE id = ?", [name, userID]);
    if (result.affectedRows === 0) throw Object.assign(new Error("账户不存在"), { statusCode: 404 });
    const [rows] = await this.pool.execute("SELECT id, username, display_name FROM erp_user WHERE id = ? LIMIT 1", [userID]);
    const row = rows[0];
    return { id: row.id, username: row.username, displayName: row.display_name || row.username };
  }

  async getAvatar(userID) {
    const [rows] = await this.pool.execute("SELECT profile_avatar FROM erp_user WHERE id = ?", [userID]);
    return rows[0]?.profile_avatar || "";
  }

  async updateAvatar(userID, avatar) {
    const [result] = await this.pool.execute("UPDATE erp_user SET profile_avatar = ? WHERE id = ?", [avatar || null, userID]);
    if (result.affectedRows === 0) throw Object.assign(new Error("账户不存在"), { statusCode: 404 });
  }

  async deleteAccount(userID, password) {
    const [rows] = await this.pool.execute("SELECT password_hash FROM erp_user WHERE id = ? LIMIT 1", [userID]);
    const row = rows[0];
    if (!row || !verifyPassword(password, row.password_hash)) {
      throw Object.assign(new Error("密码不正确"), { statusCode: 401 });
    }
    await this.pool.execute("DELETE FROM erp_session WHERE user_id = ?", [userID]);
    await this.pool.execute("DELETE FROM erp_snapshot WHERE user_id = ?", [userID]);
    await this.pool.execute("DELETE FROM erp_push WHERE user_id = ?", [userID]);
    await this.pool.execute("DELETE FROM erp_state WHERE state_id = ?", [userID]);
    await this.pool.execute("DELETE FROM erp_user WHERE id = ?", [userID]);
    this.stateStores.delete(userID);
    return true;
  }

  async stateStoreFor(user) {
    // sharedLedger users share the "shared" state row.
    const stateID = user.sharedLedger === true ? "shared" : user.id;
    let store = this.stateStores.get(stateID);
    if (!store) {
      store = new MySQLStore({ ...this.config, stateID, pool: this.pool, ownsPool: false, seedState: starterState });
      this.stateStores.set(stateID, store);
    }
    return store;
  }

  async adminListUsers() {
    const [rows] = await this.pool.execute(
      `SELECT u.id, u.username, u.display_name, u.role, u.disabled, u.created_at, u.last_login_at, u.shared_ledger, u.shared_role, u.totp_enabled,
              OCTET_LENGTH(st.state_json) AS ledger_size,
              (SELECT COUNT(*) FROM erp_session s WHERE s.user_id = u.id AND s.expires_at > NOW()) AS session_count
       FROM erp_user u LEFT JOIN erp_state st ON st.state_id = IF(u.shared_ledger = 1, 'shared', u.id)
       ORDER BY COALESCE(u.last_login_at, u.created_at) DESC`
    );
    return rows.map((row) => ({
      ...mysqlPublicUser(row),
      lastLoginAt: row.last_login_at ? new Date(row.last_login_at).toISOString() : null,
      ledgerSize: Number(row.ledger_size || 0),
      sessionCount: Number(row.session_count || 0),
    }));
  }

  async adminUpdateUser(userID, patch = {}) {
    if (patch.disabled !== undefined) {
      if (patch.disabled === true) {
        const [admins] = await this.pool.execute("SELECT COUNT(*) AS total FROM erp_user WHERE role = 'admin' AND disabled = 0 AND id <> ?", [userID]);
        if (Number(admins[0]?.total) === 0) throw Object.assign(new Error("至少需要保留一个启用中的管理员"), { statusCode: 422 });
      }
      await this.pool.execute("UPDATE erp_user SET disabled = ? WHERE id = ?", [patch.disabled === true ? 1 : 0, userID]);
      if (patch.disabled === true) await this.destroyUserSessions(userID);
    }
    if (patch.role !== undefined) {
      if (!["admin", "member"].includes(patch.role)) throw Object.assign(new Error("角色无效"), { statusCode: 422 });
      if (patch.role === "member") {
        const [admins] = await this.pool.execute("SELECT COUNT(*) AS total FROM erp_user WHERE role = 'admin' AND disabled = 0 AND id <> ?", [userID]);
        if (Number(admins[0]?.total) === 0) throw Object.assign(new Error("至少需要保留一个启用中的管理员"), { statusCode: 422 });
      }
      await this.pool.execute("UPDATE erp_user SET role = ? WHERE id = ?", [patch.role, userID]);
    }
    if (patch.displayName !== undefined) {
      await this.pool.execute("UPDATE erp_user SET display_name = ? WHERE id = ?", [String(patch.displayName || "").trim().slice(0, 64), userID]);
    }
    if (patch.sharedLedger !== undefined) {
      await this.pool.execute("UPDATE erp_user SET shared_ledger = ?, shared_role = '' WHERE id = ?", [patch.sharedLedger === true ? 1 : 0, userID]);
      this.stateStores.delete(userID);
    }
    if (patch.sharedRole !== undefined) {
      if (!["write", "read"].includes(patch.sharedRole)) throw Object.assign(new Error("共享权限无效"), { statusCode: 422 });
      await this.pool.execute("UPDATE erp_user SET shared_ledger = 1, shared_role = ? WHERE id = ?", [patch.sharedRole, userID]);
      this.stateStores.delete(userID);
    }
    const [rows] = await this.pool.execute("SELECT id, username, display_name, role, disabled, shared_ledger, shared_role, totp_enabled, created_at FROM erp_user WHERE id = ? LIMIT 1", [userID]);
    if (!rows.length) throw Object.assign(new Error("用户不存在"), { statusCode: 404 });
    return mysqlPublicUser(rows[0]);
  }

  async adminResetPassword(userID) {
    const temporaryPassword = `temp-${randomBytes(6).toString("base64url")}`;
    const [result] = await this.pool.execute(
      "UPDATE erp_user SET password_hash = ?, disabled = 0 WHERE id = ?",
      [hashPassword(temporaryPassword), userID]
    );
    if (result.affectedRows === 0) throw Object.assign(new Error("用户不存在"), { statusCode: 404 });
    await this.destroyUserSessions(userID);
    return { temporaryPassword };
  }

  async adminDeleteUser(userID) {
    const [admins] = await this.pool.execute("SELECT COUNT(*) AS total FROM erp_user WHERE role = 'admin' AND disabled = 0 AND id <> ?", [userID]);
    const [targets] = await this.pool.execute("SELECT role FROM erp_user WHERE id = ? LIMIT 1", [userID]);
    if (!targets.length) throw Object.assign(new Error("用户不存在"), { statusCode: 404 });
    if (targets[0].role === "admin" && Number(admins[0]?.total) === 0) {
      throw Object.assign(new Error("至少需要保留一个启用中的管理员"), { statusCode: 422 });
    }
    await this.pool.execute("DELETE FROM erp_session WHERE user_id = ?", [userID]);
    await this.pool.execute("DELETE FROM erp_state WHERE state_id = ?", [userID]);
    await this.pool.execute("DELETE FROM erp_user WHERE id = ?", [userID]);
    this.stateStores.delete(userID);
    return true;
  }

  async listUserIDs() {
    const [rows] = await this.pool.execute("SELECT id FROM erp_user");
    return rows.map((row) => row.id);
  }

  async readSnapshots(userID) {
    try {
      const [rows] = await this.pool.execute(
        "SELECT day, net_worth, assets, liabilities FROM erp_snapshot WHERE user_id = ? ORDER BY day ASC",
        [userID]
      );
      return rows.map((row) => ({
        day: row.day instanceof Date ? row.day.toISOString().slice(0, 10) : String(row.day).slice(0, 10),
        netWorth: Number(row.net_worth || 0),
        assets: Number(row.assets || 0),
        liabilities: Number(row.liabilities || 0),
      }));
    } catch (_) {
      return [];
    }
  }

  async upsertSnapshot(userID, entry) {
    try {
      await this.pool.execute(
        `INSERT INTO erp_snapshot (user_id, day, net_worth, assets, liabilities) VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE net_worth = VALUES(net_worth), assets = VALUES(assets), liabilities = VALUES(liabilities)`,
        [userID, entry.day, entry.netWorth, entry.assets, entry.liabilities]
      );
    } catch (_) { /* best effort */ }
    return this.readSnapshots(userID);
  }

  async savePushSubscription(userID, subscription) {
    try {
      await this.pool.execute(
        `INSERT INTO erp_push (user_id, endpoint, p256dh, auth) VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE p256dh = VALUES(p256dh), auth = VALUES(auth)`,
        [userID, String(subscription.endpoint).slice(0, 500), String(subscription.keys?.p256dh || ""), String(subscription.keys?.auth || "")]
      );
    } catch (_) { /* best effort */ }
  }

  async listPushSubscriptions(userID) {
    try {
      const [rows] = await this.pool.execute("SELECT endpoint, p256dh, auth FROM erp_push WHERE user_id = ?", [userID]);
      return rows.map((row) => ({ endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } }));
    } catch (_) {
      return [];
    }
  }

  async removePushSubscription(userID, endpoint) {
    try { await this.pool.execute("DELETE FROM erp_push WHERE user_id = ? AND endpoint = ?", [userID, endpoint]); }
    catch (_) { /* best effort */ }
  }

  async purgeExpiredSessions() {
    try { await this.pool.execute("DELETE FROM erp_session WHERE expires_at <= NOW()"); } catch (_) { /* best effort */ }
  }

  async getVAPIDKeys() {
    if (this.vapidKeys) return this.vapidKeys;
    const [rows] = await this.pool.execute("SELECT public_key, private_key FROM erp_vapid WHERE id = 1");
    if (rows.length) {
      this.vapidKeys = { publicKey: rows[0].public_key, privateKey: rows[0].private_key };
      return this.vapidKeys;
    }
    this.vapidKeys = generatePushKeys();
    await this.pool.execute("INSERT INTO erp_vapid (id, public_key, private_key) VALUES (1, ?, ?)", [this.vapidKeys.publicKey, this.vapidKeys.privateKey]);
    return this.vapidKeys;
  }

  async filterUnsentPush(userID, promptIDs, day) {
    if (!promptIDs.length) return [];
    const placeholders = promptIDs.map(() => "?").join(",");
    try {
      const [rows] = await this.pool.execute(
        `SELECT prompt_id FROM erp_push_sent WHERE user_id = ? AND day = ? AND prompt_id IN (${placeholders})`,
        [userID, day, ...promptIDs]
      );
      const sent = new Set(rows.map((row) => row.prompt_id));
      return promptIDs.filter((id) => !sent.has(id));
    } catch (_) {
      return promptIDs;
    }
  }

  async markPushSent(userID, promptIDs, day) {
    for (const id of promptIDs) {
      try { await this.pool.execute("INSERT IGNORE INTO erp_push_sent (user_id, prompt_id, day) VALUES (?, ?, ?)", [userID, id, day]); }
      catch (_) { /* best effort */ }
    }
  }

  async audit(event, fields = {}) {
    try {
      await this.pool.execute(
        "INSERT INTO erp_audit (event, username, detail) VALUES (?, ?, ?)",
        [String(event).slice(0, 48), String(fields.username || fields.by || "").slice(0, 64),
          fields.by && fields.username && event.startsWith("admin_") && !fields.detail
            ? JSON.stringify({ by: fields.by, userId: fields.userId })
            : String(fields.detail || fields.ip || "").slice(0, 255)]
      );
    } catch (_) { /* audit is best-effort and must never block auth flows */ }
  }

  async readAudit(limit = 100) {
    try {
      const [rows] = await this.pool.execute(
        "SELECT logged_at, event, username, detail FROM erp_audit ORDER BY id DESC LIMIT ?",
        [limit]
      );
      return rows.map(row => {
        const entry = { at: new Date(row.logged_at).toISOString(), event: row.event,
          username: row.username || undefined, detail: row.detail || undefined };
        if (row.event.startsWith("admin_") && row.detail?.startsWith("{")) {
          try {
            const meta = JSON.parse(row.detail);
            if (typeof meta.by === "string") {
              entry.by = meta.by;
              if (typeof meta.userId === "string") entry.userId = meta.userId;
              delete entry.detail;
            }
          } catch { /* earlier versions wrote plain text */ }
        }
        return entry;
      });
    } catch (_) {
      return [];
    }
  }

  async stats() {
    const [users] = await this.pool.execute("SELECT COUNT(*) AS total FROM erp_user");
    const [sessions] = await this.pool.execute("SELECT COUNT(*) AS total FROM erp_session WHERE expires_at > NOW()");
    const [stateBytes] = await this.pool.execute("SELECT COALESCE(SUM(OCTET_LENGTH(state_json)), 0) AS total FROM erp_state");
    const [auditRows] = await this.pool.execute("SELECT COUNT(*) AS total FROM erp_audit");
    return {
      storage: "mysql",
      userCount: Number(users[0]?.total || 0),
      sessionCount: Number(sessions[0]?.total || 0),
      auditEvents: Number(auditRows[0]?.total || 0),
      storageBytes: Number(stateBytes[0]?.total || 0),
    };
  }

  async close() {
    if (this.pool) await this.pool.end();
  }
  get name() { return "mysql"; }
  publicUser(user) { return toPublicUser(user); }
}

export async function createRuntimeFromEnv(env = process.env) {
  const registrationEnabled = String(env.ERP_DISABLE_REGISTRATION || "0") !== "1";
  const sessionTTLMs = Number(env.ERP_SESSION_TTL_DAYS || 7) * 24 * 60 * 60 * 1000;
  // 管理界面写入的 data/storage-config.json 是最新的人工决策，优先于环境变量。
  const settings = await readStorageSettings(env);
  if (settings.backend === "mysql") {
    const runtime = new MultiUserMySQLStore({ url: settings.url, host: settings.mysql.host, port: settings.mysql.port, user: settings.mysql.user, password: settings.mysql.password, database: settings.mysql.database, registrationEnabled, sessionTTLMs });
    runtime.directory = dirname(resolve(env.ERP_DATA_FILE || "data/state.json"));
    await runtime.init();
    return runtime;
  }
  const dataFile = resolve(env.ERP_DATA_FILE || "data/state.json");
  const runtime = new MultiUserJsonStore({ directory: dirname(dataFile), registrationEnabled, sessionTTLMs });
  await runtime.init();
  return runtime;
}

// ── 存储后端配置与迁移（设置 → 数据与备份） ─────────────────
// 两种后端任选其一：JSON 零配置适合单机，MySQL 适合长期与多实例。
export function storageConfigPath(env = process.env) {
  return join(dirname(resolve(env.ERP_DATA_FILE || "data/state.json")), "storage-config.json");
}

// Deployment secrets can be mounted read-only outside the ledger and its backups.
// The connection tuple is pinned so editing the host cannot redirect a managed secret.
async function mountedMySQL(env){
  if(!env.ERP_MYSQL_CREDENTIAL_FILE)return null;
  const value=JSON.parse(await readFile(env.ERP_MYSQL_CREDENTIAL_FILE,'utf8'));
  return normalizeMySQLConfig(value);
}
const sameDatabase=(a,b)=>a&&b&&['host','port','database','user'].every(key=>a[key]===b[key]);

export async function readStorageConfig(env = process.env) {
  try {
    const config=JSON.parse(await readFile(storageConfigPath(env), "utf8"));
    if(!config||!["json","mysql"].includes(config.backend))throw new PersistenceError("存储配置无效");
    if(config.mysql?.mounted){
      const mounted=await mountedMySQL(env).catch(()=>null);
      if(sameDatabase(config.mysql,mounted))config.mysql=mounted;
      else if(config.backend==='mysql')throw new PersistenceError('数据库连接凭据不可用');
    }
    return config;
  }catch(error){
    if(error.code==="ENOENT")return null;
    throw new PersistenceError("无法读取存储配置，已停止自动切换。",error);
  }
}

export async function writeStorageConfig(config, env = process.env) {
  const file = storageConfigPath(env);
  await mkdir(dirname(file), { recursive: true });
  const saved={...config,updatedAt:new Date().toISOString()};
  if(config.mysql&&env.ERP_MYSQL_CREDENTIAL_FILE){
    const mounted=await mountedMySQL(env).catch(()=>null);
    if(sameDatabase(config.mysql,mounted)&&config.mysql.password===mounted.password){
      const {password,...address}=mounted;
      saved.mysql={...address,mounted:true};
    }
  }
  await writePrivateStorageJSON(file,saved);
  return file;
}

export async function readStorageSettings(env = process.env) {
  const file = await readStorageConfig(env);
  const backend = ["json", "mysql"].includes(file?.backend) ? file.backend : (String(env.ERP_STORAGE || "json").toLowerCase() === "mysql" ? "mysql" : "json");
  const mysql = {
    host: file?.mysql?.host || env.MYSQL_HOST || "127.0.0.1",
    port: Number(file?.mysql?.port || env.MYSQL_PORT || 3306),
    user: file?.mysql?.user || env.MYSQL_USER || "root",
    password: file?.mysql?.mounted?"":file?.mysql?.password ?? (env.MYSQL_PASSWORD || ""),
    database: file?.mysql?.database || env.MYSQL_DATABASE || "personal_erp",
  };
  return { backend, url: file?.mysql ? file.mysql.url : env.DATABASE_URL, mysql, source: file ? "file" : "env" };
}

export function normalizeMySQLConfig(input = {}) {
  // Accept a pasted machine URL without accepting paths, credentials or query strings.
  const address=String(input.host||'').trim();
  const pasted=address.match(/^https?:\/\/([^\s@/?#:]+)(?::(\d+))?\/?$/i);
  const host=pasted?pasted[1]:address;
  const user = String(input.user || "").trim();
  const database = String(input.database || "").trim();
  const port = Number(pasted?.[2] ?? input.port ?? 3306);
  if (!host || host.length>253 || /[\s/\\@?#]/u.test(host)) throw Object.assign(new Error("请填写有效的数据库主机名或 IP"), { statusCode: 422 });
  if (!user || user.length>64 || /[\p{C}]/u.test(user)) throw Object.assign(new Error("请填写有效的数据库用户名"), { statusCode: 422 });
  if (!database || [...database].length>64 || /[./\\\p{C}]/u.test(database) || ['mysql','information_schema','performance_schema','sys'].includes(database.toLowerCase()))
    throw Object.assign(new Error("请填写家底册专用的数据库名"), { statusCode: 422 });
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Object.assign(new Error("端口必须在 1-65535 之间"), { statusCode: 422 });
  return { host, port, user, password: String(input.password ?? ""), database };
}

export async function writePrivateStorageJSON(path,value){
  const temporary=path+'.tmp-'+randomUUID();
  const handle=await open(temporary,'wx',0o600);
  try{
    try{await handle.writeFile(JSON.stringify(value)+'\n','utf8');await handle.sync();}
    finally{await handle.close();}
    await rename(temporary,path);
  }catch(error){
    await rm(temporary,{force:true}).catch(()=>{});
    throw error;
  }
}

// ── 全量导出 / 导入 / 一致性校验：切换后端的迁移通道 ──────────
function stableStringify(value) {
  if (Array.isArray(value)) return "[" + value.map(stableStringify).join(",") + "]";
  if (value && typeof value === "object") {
    return "{" + Object.keys(value).sort().map(key => JSON.stringify(key) + ":" + stableStringify(value[key])).join(",") + "}";
  }
  return JSON.stringify(value) ?? "null";
}

const isoSecond=value=>{
  const timestamp=typeof value==='number'?value*1000:Date.parse(value||'');
  return Number.isFinite(timestamp)?new Date(Math.floor(timestamp/1000)*1000).toISOString():null;
};
const migrationUser=user=>({
  id:user.id,username:user.username,passwordHash:user.passwordHash,displayName:user.displayName||user.username,
  role:user.role||'member',disabled:Boolean(user.disabled),createdAt:isoSecond(user.createdAt),lastLoginAt:isoSecond(user.lastLoginAt),
  sharedLedger:Boolean(user.sharedLedger),sharedRole:user.sharedLedger?(user.sharedRole==='read'?'read':'write'):'',
  totpSecret:user.totpSecret||null,totpEnabled:Boolean(user.totpEnabled),backupCodes:user.backupCodes||[],
  profileAvatar:user.profileAvatar||null,
});

export async function exportRuntimeData(runtime) {
  if(runtime.name==='mysql'){
    const [users]=await runtime.pool.execute(`SELECT id,username,password_hash,display_name,role,disabled,shared_ledger,shared_role,
      totp_secret,totp_enabled,backup_codes,profile_avatar,UNIX_TIMESTAMP(created_at) AS created_epoch,UNIX_TIMESTAMP(last_login_at) AS login_epoch FROM erp_user ORDER BY id`);
    const [states]=await runtime.pool.execute('SELECT state_id,state_json FROM erp_state');
    return {
      users:users.map(row=>migrationUser({id:row.id,username:row.username,passwordHash:row.password_hash,displayName:row.display_name,
        role:row.role,disabled:row.disabled,createdAt:Number(row.created_epoch),lastLoginAt:row.login_epoch==null?null:Number(row.login_epoch),
        sharedLedger:row.shared_ledger,sharedRole:row.shared_role,totpSecret:row.totp_secret,totpEnabled:row.totp_enabled,
        backupCodes:row.backup_codes?JSON.parse(row.backup_codes):[],profileAvatar:row.profile_avatar})),
      states:Object.fromEntries(states.map(row=>[row.state_id,typeof row.state_json==='string'?JSON.parse(row.state_json):row.state_json])),
    };
  }
  const users=runtime.users.map(migrationUser),states={};
  for(const user of users){
    const ledgerID=user.sharedLedger?'shared':user.id;
    if(Object.hasOwn(states,ledgerID))continue;
    try{states[ledgerID]=JSON.parse(await readFile(join(runtime.directory,`state-${ledgerID}.json`),'utf8'));}
    catch(error){if(error.code!=='ENOENT')throw new PersistenceError('无法读取待迁移账本',error);}
  }
  return {users,states};
}

export async function importRuntimeData(runtime,data,{insertOnly=false}={}){
  if(!Array.isArray(data.users)||!data.states||typeof data.states!=='object')throw new PersistenceError('迁移数据结构无效');
  if(runtime.name==='mysql'){
    const epoch=value=>value?Math.floor(Date.parse(value)/1000):null;
    for(const entry of data.users){
      const user=migrationUser(entry);
      await runtime.pool.execute(
        `INSERT INTO erp_user (id,username,password_hash,display_name,role,disabled,created_at,last_login_at,shared_ledger,shared_role,totp_secret,totp_enabled,backup_codes,profile_avatar)
         VALUES (?,?,?,?,?,?,COALESCE(FROM_UNIXTIME(?),CURRENT_TIMESTAMP),FROM_UNIXTIME(?),?,?,?,?,?,?)`+
        (insertOnly?'':' ON DUPLICATE KEY UPDATE password_hash=VALUES(password_hash),display_name=VALUES(display_name),role=VALUES(role),disabled=VALUES(disabled),last_login_at=VALUES(last_login_at),shared_ledger=VALUES(shared_ledger),shared_role=VALUES(shared_role),totp_secret=VALUES(totp_secret),totp_enabled=VALUES(totp_enabled),backup_codes=VALUES(backup_codes),profile_avatar=VALUES(profile_avatar)'),
        [user.id,user.username,user.passwordHash,user.displayName,user.role,Number(user.disabled),epoch(user.createdAt),epoch(user.lastLoginAt),
          Number(user.sharedLedger),user.sharedRole,user.totpSecret,Number(user.totpEnabled),JSON.stringify(user.backupCodes),user.profileAvatar]
      );
    }
    for(const [id,state] of Object.entries(data.states)){
      await runtime.pool.execute('INSERT INTO erp_state (state_id,state_json) VALUES (?,?)'+(insertOnly?'':' ON DUPLICATE KEY UPDATE state_json=VALUES(state_json)'),[id,JSON.stringify(state)]);
    }
    return;
  }
  runtime.users=data.users.map(migrationUser);
  await writePrivateStorageJSON(runtime.usersFile,{users:runtime.users});
  for(const [id,state] of Object.entries(data.states))await writePrivateStorageJSON(join(runtime.directory,`state-${id}.json`),state);
}

export function verifyRuntimeData(expected,actual){
  const users=data=>data.users.map(migrationUser).sort((a,b)=>String(a.id).localeCompare(String(b.id)));
  const usersMatch=stableStringify(users(expected))===stableStringify(users(actual));
  const expectedKeys=Object.keys(expected.states).sort(),actualKeys=Object.keys(actual.states).sort();
  const mismatchedStates=expectedKeys.filter(key=>stableStringify(expected.states[key])!==stableStringify(actual.states[key]));
  const statesMatch=stableStringify(expectedKeys)===stableStringify(actualKeys)&&!mismatchedStates.length;
  return {ok:usersMatch&&statesMatch,usersMatch,statesMatch,mismatchedStates,userCount:actual.users.length,stateCount:actualKeys.length};
}

export async function createStoreFromEnv(env = process.env) {

  if (String(env.ERP_STORAGE || "json").toLowerCase() === "mysql") {
    const store = new MySQLStore({
      url: env.DATABASE_URL,
      host: env.MYSQL_HOST || "127.0.0.1",
      port: Number(env.MYSQL_PORT || 3306),
      user: env.MYSQL_USER || "root",
      password: env.MYSQL_PASSWORD || "",
      database: env.MYSQL_DATABASE || "personal_erp",
      stateID: env.ERP_STATE_ID || "default",
    });
    await store.init();
    return store;
  }
  const store = new JsonFileStore(env.ERP_DATA_FILE || "data/state.json");
  await store.init();
  return store;
}

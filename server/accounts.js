// 多平台账号台账：存在数据目录下的 accounts.json，不进 state（那里会被 publicState 吐给前端）。
// API 永远不返回明文密钥，只返回 hasSecret 与掩码。
import { readFile, writeFile, chmod, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";

const FILE = join(process.env.ERP_DATA_DIR || dirname(process.env.ERP_DATA_FILE || join(process.cwd(), "data/state.json")), "accounts.json");
const DEFAULTS = { autoSync: true, intervalHours: 6 };

async function readAll() {
  try {
    const raw = await readFile(FILE, "utf8");
    const data = JSON.parse(raw);
    return Array.isArray(data?.accounts) ? data : { accounts: [] };
  } catch (_) {
    return { accounts: [] };
  }
}

async function writeAll(data) {
  await mkdir(dirname(FILE), { recursive: true });
  await writeFile(FILE, JSON.stringify(data, null, 2), "utf8");
  try { await chmod(FILE, 0o600); } catch (_) { /* 部分文件系统不支持 */ }
}

const mask = (secret) => (secret ? `••••${String(secret).slice(-4)}` : "");

function publicView(account) {
  const { steamKey, epicToken, ...rest } = account;
  return { ...rest, hasSecret: Boolean(steamKey || epicToken), secretHint: mask(steamKey || epicToken) };
}

export async function listAccounts(owner) {
  const data = await readAll();
  return data.accounts.filter((a) => a.owner === owner).map(publicView);
}

export async function allAccounts() {
  const data = await readAll();
  return data.accounts;
}

/** 新增或更新：同一个 owner + platform + steamID 视为同一个账号。 */
export async function upsertAccount(owner, input) {
  const data = await readAll();
  const platform = String(input.platform || "steam");
  const externalID = String(input.steamID || "").trim();
  if (!externalID) throw new Error("请填写 SteamID 或自定义 ID");
  const existing = data.accounts.find((a) => a.owner === owner && a.platform === platform && a.externalID === externalID && a.owner !== undefined && a.steamID === externalID);
  const base = existing || {
    id: `acc-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    owner, platform, externalID, steamID: externalID,
    label: "", displayName: "", avatar: "",
    lastSyncAt: "", lastCount: 0,
    createdAt: new Date().toISOString(),
  };
  const next = {
    ...base,
    ...DEFAULTS,
    ...base,
    label: input.label !== undefined ? String(input.label).slice(0, 40) : base.label,
    autoSync: input.autoSync === undefined ? (base.autoSync ?? DEFAULTS.autoSync) : Boolean(input.autoSync),
    intervalHours: Math.max(1, Math.min(168, Number(input.intervalHours) || base.intervalHours || DEFAULTS.intervalHours)),
    updatedAt: new Date().toISOString(),
  };
  if (input.steamKey) { next.steamKey = String(input.steamKey).trim(); next.steamID = externalID; }
  if (!next.steamKey) throw new Error("首次添加需要提供 API Key");
  const index = data.accounts.findIndex((a) => a.id === base.id);
  if (index >= 0) data.accounts[index] = next; else data.accounts.push(next);
  await writeAll(data);
  return publicView(next);
}

export async function removeAccount(owner, id) {
  const data = await readAll();
  const before = data.accounts.length;
  data.accounts = data.accounts.filter((a) => !(a.id === id && a.owner === owner));
  if (data.accounts.length === before) throw new Error("未找到这个账号");
  await writeAll(data);
  return true;
}

export async function getAccount(owner, id) {
  const data = await readAll();
  return data.accounts.find((a) => a.id === id && a.owner === owner) || null;
}

export async function markSynced(id, patch) {
  const data = await readAll();
  const account = data.accounts.find((a) => a.id === id);
  if (!account) return;
  account.lastSyncAt = new Date().toISOString();
  if (patch?.count !== undefined) account.lastCount = patch.count;
  if (patch?.profile?.name) account.displayName = patch.profile.name;
  if (patch?.profile?.avatar) account.avatar = patch.profile.avatar;
  if (patch?.level !== undefined) account.level = Number(patch.level) || 0;
  if (patch?.hours !== undefined) account.lastHours = Math.round(Number(patch.hours) || 0);
  if (patch?.profile?.steamID) account.steamID = patch.profile.steamID;
  await writeAll(data);
}

/** 到了该同步的时间吗（默认 6 小时一次）。 */
export function isDue(account, now = Date.now()) {
  if (!account.autoSync) return false;
  const interval = Math.max(1, Number(account.intervalHours) || DEFAULTS.intervalHours) * 3600_000;
  const last = account.lastSyncAt ? Date.parse(account.lastSyncAt) : 0;
  return !last || now - last >= interval;
}

import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHmac } from "node:crypto";
import { createApp } from "../server/index.js";
import { verifyTotp, generateTotpSecret, otpauthURL, generateBackupCodes } from "../server/totp.js";

// RFC 6238 附录 B 的 SHA1 测试向量：密钥 ASCII "12345678901234567890"。
const RFC_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
function rfcCode(seconds) {
  const counter = Math.floor(seconds / 30);
  const buffer = Buffer.alloc(8);
  buffer.writeUInt32BE(counter % 2 ** 32, 4);
  const digest = createHmac("sha1", Buffer.from("12345678901234567890")).update(buffer).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const code = ((digest[offset] & 0x7f) << 24) | (digest[offset + 1] << 16) | (digest[offset + 2] << 8) | digest[offset + 3];
  return String(code % 10 ** 6).padStart(6, "0");
}

test("totp verifies rfc vectors and tolerates one window of drift", () => {
  const now = 59_000;
  assert.equal(verifyTotp(RFC_SECRET, rfcCode(29), { now }), true);   // -1 窗口
  assert.equal(verifyTotp(RFC_SECRET, rfcCode(59), { now }), true);
  assert.equal(verifyTotp(RFC_SECRET, rfcCode(89), { now }), true);    // +1 窗口
  assert.equal(verifyTotp(RFC_SECRET, rfcCode(119), { now }), false);  // +2 窗口拒绝
  assert.equal(verifyTotp(RFC_SECRET, "abcdef"), false);
  assert.equal(verifyTotp(RFC_SECRET, ""), false);
  const secret = generateTotpSecret();
  assert.match(secret, /^[A-Z2-7]{32}$/);
  assert.ok(otpauthURL({ username: "demo", secret }).startsWith("otpauth://totp/Personal%20ERP%3Ademo?"));
  assert.equal(new Set(generateBackupCodes()).size, 8);
});

async function runningServer() {
  const directory = await mkdtemp(join(tmpdir(), "personal-erp-totp-"));
  const server = await createApp({ env: { ERP_DATA_FILE: join(directory, "state.json"), HOST: "127.0.0.1", PORT: "0" } });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { server, directory, baseURL: `http://127.0.0.1:${server.address().port}` };
}
const currentCode = secret => {
  const counter = Math.floor(Date.now() / 1000 / 30);
  const buffer = Buffer.alloc(8);
  buffer.writeUInt32BE(counter % 2 ** 32, 4);
  const map = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0, value = 0, bytes = [];
  for (const ch of secret) { value = (value << 5) | map.indexOf(ch); bits += 5; if (bits >= 8) { bytes.push((value >>> (bits - 8)) & 255); bits -= 8; } }
  const digest = createHmac("sha1", Buffer.from(bytes)).update(buffer).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const code = ((digest[offset] & 0x7f) << 24) | (digest[offset + 1] << 16) | (digest[offset + 2] << 8) | digest[offset + 3];
  return String(code % 10 ** 6).padStart(6, "0");
};

test("full 2fa lifecycle: setup, enable, mfa login, backup codes, disable, events", async (t) => {
  const context = await runningServer();
  t.after(async () => { await context.server.runtime.close(); await new Promise(r => context.server.close(r)); await rm(context.directory, { recursive: true, force: true }); });
  const register = await fetch(`${context.baseURL}/api/auth/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: "totp_user", password: "pass-word-1", displayName: "双因素用户" }) });
  const cookie = `erp_session=${register.headers.get("set-cookie").match(/erp_session=([^;]+)/)[1]}`;

  const setup = await fetch(`${context.baseURL}/api/auth/totp/setup`, { method: "POST", headers: { cookie } }).then(r => r.json());
  assert.match(setup.secret, /^[A-Z2-7]{32}$/);

  const wrong = await fetch(`${context.baseURL}/api/auth/totp/enable`, { method: "POST", headers: { "content-type": "application/json", cookie }, body: JSON.stringify({ code: "000000" }) });
  assert.equal(wrong.status, 422);
  const enabled = await fetch(`${context.baseURL}/api/auth/totp/enable`, { method: "POST", headers: { "content-type": "application/json", cookie }, body: JSON.stringify({ code: currentCode(setup.secret) }) }).then(r => r.json());
  assert.equal(enabled.backupCodes.length, 8);

  // 登录现在要求验证码
  const login = await fetch(`${context.baseURL}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: "totp_user", password: "pass-word-1" }) }).then(r => r.json());
  assert.equal(login.mfaRequired, true);
  const badMfa = await fetch(`${context.baseURL}/api/auth/mfa`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mfaToken: login.mfaToken, code: "123456" }) });
  assert.equal(badMfa.status, 401);
  const goodMfa = await fetch(`${context.baseURL}/api/auth/mfa`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mfaToken: login.mfaToken, code: currentCode(setup.secret) }) });
  assert.equal(goodMfa.status, 200);

  // 备份码登录一次后即失效
  const login2 = await fetch(`${context.baseURL}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: "totp_user", password: "pass-word-1" }) }).then(r => r.json());
  const backupCode = enabled.backupCodes[0];
  const backupLogin = await fetch(`${context.baseURL}/api/auth/mfa`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mfaToken: login2.mfaToken, code: backupCode }) });
  assert.equal(backupLogin.status, 200);
  const login3 = await fetch(`${context.baseURL}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: "totp_user", password: "pass-word-1" }) }).then(r => r.json());
  const backupReuse = await fetch(`${context.baseURL}/api/auth/mfa`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mfaToken: login3.mfaToken, code: backupCode }) });
  assert.equal(backupReuse.status, 401);

  // 安全活动包含自己的登录与验证码事件
  const events = await fetch(`${context.baseURL}/api/auth/events`, { headers: { cookie } }).then(r => r.json());
  const kinds = new Set(events.events.map(row => row.event));
  assert.ok(kinds.has("login"));
  assert.ok(kinds.has("mfa_failed"));
  assert.ok(kinds.has("totp_enabled"));

  const status = await fetch(`${context.baseURL}/api/auth/sessions`,{headers:{cookie}}).then(r=>r.json());
  assert.equal(status.backupCodesRemaining,7);
  assert.equal(status.totpEnabled,true);
  assert.ok(!Object.hasOwn(status,'backupCodes')&&!Object.hasOwn(status,'totpSecret'));
  const renew=password=>fetch(`${context.baseURL}/api/auth/totp/renew`,{method:'POST',headers:{'content-type':'application/json',cookie},body:JSON.stringify({password,code:currentCode(setup.secret)})});
  assert.equal((await renew('wrong-password')).status,401);
  const replaced=await renew('pass-word-1');
  assert.equal(replaced.status,200);
  const refreshed=(await replaced.json()).backupCodes;
  assert.equal(refreshed.length,8);
  assert.equal(refreshed.some(code=>enabled.backupCodes.includes(code)),false);
  const session=status.sessions.find(s=>s.current);
  const revoke=id=>fetch(`${context.baseURL}/api/auth/sessions/${encodeURIComponent(id)}`,{method:'DELETE',headers:{cookie}});
  assert.equal((await revoke(session.id)).status,400);
  assert.equal((await revoke(session.id.slice(0,3))).status,400);
  const recent=await fetch(`${context.baseURL}/api/auth/events?scope=login`,{headers:{cookie}}).then(r=>r.json());
  assert.ok(recent.events.some(row=>row.event==='login'));
  assert.ok(recent.events.every(row=>!row.event.startsWith('totp_')));
  // 关闭：密码 + 验证码
  const disableBad = await fetch(`${context.baseURL}/api/auth/totp/disable`, { method: "POST", headers: { "content-type": "application/json", cookie }, body: JSON.stringify({ password: "pass-word-1", code: "000000" }) });
  assert.equal(disableBad.status, 422);
  const disable = await fetch(`${context.baseURL}/api/auth/totp/disable`, { method: "POST", headers: { "content-type": "application/json", cookie }, body: JSON.stringify({ password: "pass-word-1", code: currentCode(setup.secret) }) });
  assert.equal(disable.status, 200);
  const plain = await fetch(`${context.baseURL}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: "totp_user", password: "pass-word-1" }) }).then(r => r.json());
  assert.equal(plain.mfaRequired, undefined);
  assert.equal(plain.user.totpEnabled, false);
});

// 安全活动接口分页：page/pageSize 边界与形状
test('security events endpoint paginates with clamped bounds', async (t) => {
  const { createApp } = await import("../server/index.js");
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const directory = await mkdtemp(join(tmpdir(), "personal-erp-page-"));
  const server = await createApp({ env: { ERP_DATA_FILE: join(directory, "state.json"), HOST: "127.0.0.1", PORT: "0" } });
  t.after(async () => { await server.runtime.close(); await new Promise(r => server.close(r)); await rm(directory, { recursive: true, force: true }); });
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const register = await fetch(`${base}/api/auth/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: "pager_user", password: "pass-word-1", displayName: "翻页" }) });
  const cookie = `erp_session=${register.headers.get("set-cookie").match(/erp_session=([^;]+)/)[1]}`;
  const resp = await fetch(`${base}/api/auth/events?page=2&pageSize=5`, { headers: { cookie } });
  const payload = await resp.json();
  assert.equal(resp.status, 200);
  assert.deepEqual(Object.keys(payload).sort(), ["events", "page", "pageSize", "pages", "total"]);
  assert.equal(payload.pageSize, 5);
  assert.equal(payload.total, 1);
  assert.equal(payload.pages, 1);
  assert.equal(payload.page, 1, "超出范围的页码回落到最后一页");
  const oversized = await fetch(`${base}/api/auth/events?pageSize=999`, { headers: { cookie } }).then(r => r.json());
  assert.equal(oversized.pageSize, 50, "pageSize 上限 50");
});

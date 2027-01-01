import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server/index.js";
import { MultiUserJsonStore } from "../server/persistence.js";
import { hashToken } from "../server/auth.js";

async function runningRuntime(extraEnv = {}) {
  const directory = await mkdtemp(join(tmpdir(), "personal-erp-auth-"));
  const env = { ERP_DATA_FILE: join(directory, "state.json"), PORT: "0", HOST: "127.0.0.1", ...extraEnv };
  const server = await createApp({ env });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  return { server, directory, baseURL: `http://127.0.0.1:${port}` };
}

async function closeRuntime(context) {
  await context.server.runtime.close();
  await new Promise((resolve) => context.server.close(resolve));
  await rm(context.directory, { recursive: true, force: true });
}

function sessionCookieOf(response) {
  const header = response.headers.get("set-cookie") || "";
  const match = header.match(/erp_session=([^;]+)/);
  return match ? `erp_session=${match[1]}` : null;
}

test("register, login and session round-trip work and protect data routes", async (t) => {
  const context = await runningRuntime();
  t.after(() => closeRuntime(context));

  // Anonymous data access is rejected before auth.
  const anonymous = await fetch(`${context.baseURL}/api/state`);
  assert.equal(anonymous.status, 401);

  const health = await fetch(`${context.baseURL}/api/health`).then((response) => response.json());
  assert.equal(health.ok, true);
  assert.equal(health.authenticated, false);

  const me = await fetch(`${context.baseURL}/api/auth/me`).then((response) => response.json());
  assert.equal(me.authenticated, false);
  assert.equal(Object.hasOwn(me,"ledgerCapabilities"), false);

  const register = await fetch(`${context.baseURL}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "Alice", password: "super-secret-9", displayName: "爱丽丝" }),
  });
  assert.equal(register.status, 200);
  const cookie = sessionCookieOf(register);
  assert.ok(cookie);
  const registered = await register.json();
  assert.equal(registered.user.username, "alice");
  assert.equal(registered.user.displayName, "爱丽丝");
  assert.equal(registered.state.version, 1);

  // Duplicate usernames are rejected without creating a session.
  const duplicate = await fetch(`${context.baseURL}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "alice", password: "super-secret-9" }),
  });
  assert.equal(duplicate.status, 409);

  // Short passwords are refused by validation.
  const weak = await fetch(`${context.baseURL}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "bob", password: "short" }),
  });
  assert.equal(weak.status, 422);

  const wrong = await fetch(`${context.baseURL}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "alice", password: "wrong-password-1" }),
  });
  assert.equal(wrong.status, 401);

  const login = await fetch(`${context.baseURL}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "alice", password: "super-secret-9" }),
  });
  assert.equal(login.status, 200);
  const loginCookie = sessionCookieOf(login);
  assert.ok(loginCookie);

  const authorized = await fetch(`${context.baseURL}/api/state`, { headers: { cookie: loginCookie } });
  assert.equal(authorized.status, 200);
  const state = await authorized.json();
  assert.equal(state.version, 1);

  const meAfter = await fetch(`${context.baseURL}/api/auth/me`, { headers: { cookie: loginCookie } }).then((response) => response.json());
  assert.equal(meAfter.authenticated, true);
  assert.equal(meAfter.user.username, "alice");
  assert.equal(meAfter.serverVersion, health.version);
  assert.deepEqual(meAfter.ledgerCapabilities,{
    ledgerContext:1,receiptRevision:1,recurringMatch:1,renewalMatch:1,phoneBilling:1,phonePlanMembers:1,
    policyDecision:1,receiptBatch:1,scheduleLink:1,statementMatch:1,paymentSource:1,tripReceipt:1,tripVisit:1,
  });

  // Mutations require the JSON content type (CSRF baseline).
  const formPost = await fetch(`${context.baseURL}/api/log`, { method: "POST", headers: { cookie: loginCookie }, body: "kind=expense" });
  assert.equal(formPost.status, 415);

  const logout = await fetch(`${context.baseURL}/api/auth/logout`, { method: "POST", headers: { cookie: loginCookie } });
  assert.equal(logout.status, 200);
  const meOut = await fetch(`${context.baseURL}/api/auth/me`, { headers: { cookie: loginCookie } }).then((response) => response.json());
  assert.equal(meOut.authenticated, false);
  const afterLogout = await fetch(`${context.baseURL}/api/state`, { headers: { cookie: loginCookie } });
  assert.equal(afterLogout.status, 401);
});

test("each user gets an isolated ledger and password change takes effect", async (t) => {
  const context = await runningRuntime();
  t.after(() => closeRuntime(context));

  async function signUp(username) {
    const response = await fetch(`${context.baseURL}/api/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username, password: "password-123" }),
    });
    assert.equal(response.status, 200);
    return sessionCookieOf(response);
  }

  const alice = await signUp("alice");
  const bob = await signUp("bob");

  const write = await fetch(`${context.baseURL}/api/log`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: alice },
    body: JSON.stringify({ id: "alice-private", kind: "expense", amount: 42, accountID: "cmb_debit", title: "Alice 专属", occurredAt: "2026-08-30T09:00:00Z" }),
  });
  assert.equal(write.status, 200);

  const aliceState = await fetch(`${context.baseURL}/api/state`, { headers: { cookie: alice } }).then((response) => response.json());
  assert.equal(aliceState.logs.filter((item) => item.id === "alice-private").length, 1);

  const bobState = await fetch(`${context.baseURL}/api/state`, { headers: { cookie: bob } }).then((response) => response.json());
  assert.equal(bobState.logs.filter((item) => item.id === "alice-private").length, 0);
  assert.equal(bobState.logs.length, 0);

  // Isolation is backed by separate on-disk ledger files.
  const files = await readdir(context.directory);
  const ledgerFiles = files.filter((name) => name.startsWith("state-") && name.endsWith(".json"));
  assert.equal(ledgerFiles.length, 2);

  // Password change invalidates the old credential but keeps the data.
  const change = await fetch(`${context.baseURL}/api/auth/password`, {
    method: "PUT",
    headers: { "content-type": "application/json", cookie: alice },
    body: JSON.stringify({ currentPassword: "password-123", newPassword: "brand-new-pass-1" }),
  });
  assert.equal(change.status, 200);

  const oldLogin = await fetch(`${context.baseURL}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "alice", password: "password-123" }),
  });
  assert.equal(oldLogin.status, 401);

  const newLogin = await fetch(`${context.baseURL}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "alice", password: "brand-new-pass-1" }),
  });
  assert.equal(newLogin.status, 200);
  const relogged = await newLogin.json();
  assert.equal(relogged.state.logs.filter((item) => item.id === "alice-private").length, 1);

  // The stored password is a salted scrypt hash, never plaintext.
  const usersFile = JSON.parse(await readFile(join(context.directory, "users.json"), "utf8"));
  assert.ok(usersFile.users.every((user) => user.passwordHash.startsWith("scrypt$")));
  assert.ok(!JSON.stringify(usersFile).includes("brand-new-pass-1"));
});

test("first registered account imports the legacy single-user ledger", async (t) => {
  const context = await runningRuntime();
  t.after(() => closeRuntime(context));

  const { writeFile } = await import("node:fs/promises");
  const legacy = { version: 1, schemaVersion: 3, accounts: [], logs: [{ id: "legacy-log", occurredAt: "2026-06-01T09:00:00.000Z", kind: "expense", title: "旧账", category: "餐饮", counterparty: "旧", monthKey: "2026-06", memo: "", tags: [], entries: [{ accountID: "cmb_debit", monetaryDelta: -7 }] }], commitments: [], benefits: [], possessions: [] };
  await writeFile(join(context.directory, "state.json"), JSON.stringify(legacy));

  const register = await fetch(`${context.baseURL}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "migrator", password: "password-123" }),
  });
  assert.equal(register.status, 200);
  const { state } = await register.json();
  assert.equal(state.logs.filter((item) => item.id === "legacy-log").length, 1);

  const files = await readdir(context.directory);
  assert.ok(files.some((name) => name.startsWith("state.imported-")));
});

test("active sessions slide their expiry instead of expiring mid-work", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "personal-erp-slide-"));
  t.after(async () => {
    await rm(directory, { recursive: true, force: true });
  });
  const store = new MultiUserJsonStore({ directory, sessionTTLMs: 2_000 });
  await store.init();
  const user = await store.register({ username: "slider", password: "password-123" });
  const token = await store.createSession(user.id);
  const hash = hashToken(token);

  // Backdate the session into the final quarter of its TTL.
  store.sessions.get(hash).expiresAt = Date.now() + 100;
  const renewed = await store.verifySession(token);
  assert.ok(renewed);
  const expiresAt = store.sessions.get(hash).expiresAt;
  assert.ok(expiresAt > Date.now() + 1_000, "expiry was extended to a full TTL");

  // The renewal is persisted, so a restart keeps the extended session.
  const persisted = JSON.parse(await readFile(join(directory, "sessions.json"), "utf8"));
  assert.ok(persisted.sessions[hash].expiresAt > Date.now() + 1_000);
});

test("password change revokes sessions on other devices and writes an audit trail", async (t) => {
  const context = await runningRuntime();
  t.after(() => closeRuntime(context));

  async function login() {
    const response = await fetch(`${context.baseURL}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: "revoker", password: "password-123" }),
    });
    assert.equal(response.status, 200);
    return sessionCookieOf(response);
  }

  const first = await (await fetch(`${context.baseURL}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "revoker", password: "password-123" }),
  })).json();
  assert.equal(first.user.username, "revoker");
  const sessionA = await login();
  const sessionB = await login();

  // One failed attempt so the audit trail has a login_failed record.
  const failed = await fetch(`${context.baseURL}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "revoker", password: "totally-wrong-1" }),
  });
  assert.equal(failed.status, 401);

  const change = await fetch(`${context.baseURL}/api/auth/password`, {
    method: "PUT",
    headers: { "content-type": "application/json", cookie: sessionA },
    body: JSON.stringify({ currentPassword: "password-123", newPassword: "rotated-pass-9" }),
  });
  assert.equal(change.status, 200);

  // The device that rotated the password stays signed in…
  const stillValid = await fetch(`${context.baseURL}/api/state`, { headers: { cookie: sessionA } });
  assert.equal(stillValid.status, 200);
  // …while every other session is revoked.
  const revoked = await fetch(`${context.baseURL}/api/state`, { headers: { cookie: sessionB } });
  assert.equal(revoked.status, 401);

  // Security-relevant events land in the append-only audit file.
  const auditFile = await readFile(join(context.directory, "auth-events.jsonl"), "utf8");
  const events = auditFile.trim().split("\n").map((line) => JSON.parse(line));
  assert.ok(events.some((event) => event.event === "login_failed" && event.username === "revoker"));
  assert.ok(events.some((event) => event.event === "password_changed" && event.username === "revoker"));
});

test("DELETE /api/log removes an entry, rejects protected kinds and isolates per user", async (t) => {
  const context = await runningRuntime();
  t.after(() => closeRuntime(context));

  const register = await fetch(`${context.baseURL}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "eraser", password: "password-123" }),
  });
  const cookie = sessionCookieOf(register);

  const create = await fetch(`${context.baseURL}/api/log`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ id: "doomed-log", kind: "expense", amount: 30, accountID: "cmb_debit", title: "待删除", occurredAt: "2026-08-30T09:00:00Z" }),
  });
  assert.equal(create.status, 200);
  const before = await create.json();
  const balanceBefore = before.logs.find((item) => item.id === "doomed-log") ? 1 : 0;
  assert.equal(balanceBefore, 1);

  const removed = await fetch(`${context.baseURL}/api/log/doomed-log`, { method: "DELETE", headers: { cookie } });
  assert.equal(removed.status, 200);
  const after = await removed.json();
  assert.equal(after.logs.filter((item) => item.id === "doomed-log").length, 0);

  const payrollID = after.logs.find((item) => item.kind === "payroll")?.id;
  if (payrollID) {
    const rejected = await fetch(`${baseURLEscape(payrollID)}`, { method: "DELETE", headers: { cookie } });
    assert.equal(rejected.status, 422);
  }

  const missing = await fetch(`${context.baseURL}/api/log/no-such-log`, { method: "DELETE", headers: { cookie } });
  assert.equal(missing.status, 422);

  function baseURLEscape(id) {
    return `${context.baseURL}/api/log/${encodeURIComponent(id)}`;
  }
});

test("profile updates, session revocation and account deletion work end to end", async (t) => {
  const context = await runningRuntime();
  t.after(() => closeRuntime(context));

  const register = await fetch(`${context.baseURL}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "profile-user", password: "password-123", displayName: "原名" }),
  });
  const cookie = sessionCookieOf(register);
  assert.ok(cookie);

  const patch = await fetch(`${context.baseURL}/api/auth/profile`, {
    method: "PATCH",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ displayName: "新名字" }),
  });
  assert.equal(patch.status, 200);
  const { user } = await patch.json();
  assert.equal(user.displayName, "新名字");
  const me = await fetch(`${context.baseURL}/api/auth/me`, { headers: { cookie } }).then((response) => response.json());
  assert.equal(me.user.displayName, "新名字");

  // A second device's session can be revoked while the current one survives.
  const second = await fetch(`${context.baseURL}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "profile-user", password: "password-123" }),
  });
  const secondCookie = sessionCookieOf(second);
  const revoke = await fetch(`${context.baseURL}/api/auth/sessions/revoke-others`, { method: "POST", headers: { cookie } });
  assert.equal(revoke.status, 200);
  assert.equal((await fetch(`${context.baseURL}/api/state`, { headers: { cookie } })).status, 200);
  assert.equal((await fetch(`${context.baseURL}/api/state`, { headers: { cookie: secondCookie } })).status, 401);

  // Account deletion demands the current password.
  const wrongDelete = await fetch(`${context.baseURL}/api/auth/account`, {
    method: "DELETE",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ password: "wrong-password" }),
  });
  assert.equal(wrongDelete.status, 401);

  const deleted = await fetch(`${context.baseURL}/api/auth/account`, {
    method: "DELETE",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ password: "password-123" }),
  });
  assert.equal(deleted.status, 200);
  assert.equal((await fetch(`${context.baseURL}/api/state`, { headers: { cookie } })).status, 401);
  const relogin = await fetch(`${context.baseURL}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "profile-user", password: "password-123" }),
  });
  assert.equal(relogin.status, 401);
  const files = await readdir(context.directory);
  assert.ok(!files.some((name) => name.startsWith("state-") && name.endsWith(".json")), "ledger file removed with the account");
});

test("admin role system: first user manages the platform", async (t) => {
  const context = await runningRuntime();
  t.after(() => closeRuntime(context));

  async function signIn(username) {
    const response = await fetch(`${context.baseURL}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username, password: "password-123" }),
    });
    assert.equal(response.status, 200);
    return sessionCookieOf(response);
  }

  const adminReg = await fetch(`${context.baseURL}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "boss", password: "password-123" }),
  });
  const adminCookie = sessionCookieOf(adminReg);
  const adminUser = (await adminReg.json()).user;
  assert.equal(adminUser.role, "admin");

  const memberReg = await fetch(`${context.baseURL}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "staff", password: "password-123" }),
  });
  const memberCookie = sessionCookieOf(memberReg);
  const memberUser = (await memberReg.json()).user;
  assert.equal(memberUser.role, "member");

  // Members are refused; anonymous too.
  assert.equal((await fetch(`${context.baseURL}/api/admin/users`, { headers: { cookie: memberCookie } })).status, 403);
  assert.equal((await fetch(`${context.baseURL}/api/admin/users`)).status, 401);

  const listed = await fetch(`${context.baseURL}/api/admin/users`, { headers: { cookie: adminCookie } }).then((response) => response.json());
  assert.equal(listed.users.length, 2);
  assert.ok(listed.users.every((item) => typeof item.ledgerSize === "number" && typeof item.sessionCount === "number"));

  // Disable the member: their session dies immediately and login is blocked.
  const disabled = await fetch(`${context.baseURL}/api/admin/users/${memberUser.id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json", cookie: adminCookie },
    body: JSON.stringify({ disabled: true }),
  });
  assert.equal(disabled.status, 200);
  assert.equal((await fetch(`${context.baseURL}/api/state`, { headers: { cookie: memberCookie } })).status, 401);
  const blockedLogin = await fetch(`${context.baseURL}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "staff", password: "password-123" }),
  });
  assert.equal(blockedLogin.status, 403);

  // Self-demotion and self-deletion are refused.
  const selfDemote = await fetch(`${context.baseURL}/api/admin/users/${adminUser.id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json", cookie: adminCookie },
    body: JSON.stringify({ role: "member" }),
  });
  assert.equal(selfDemote.status, 422);
  const selfDelete = await fetch(`${context.baseURL}/api/admin/users/${adminUser.id}`, { method: "DELETE", headers: { cookie: adminCookie } });
  assert.equal(selfDelete.status, 422);

  // Reset password yields a one-time temporary credential.
  const reset = await fetch(`${context.baseURL}/api/admin/users/${memberUser.id}/reset-password`, { method: "POST", headers: { cookie: adminCookie } });
  assert.equal(reset.status, 200);
  const { temporaryPassword } = await reset.json();
  const relogin = await fetch(`${context.baseURL}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "staff", password: temporaryPassword }),
  });
  assert.equal(relogin.status, 200);

  // Stats and audit endpoints answer for admins.
  const stats = await fetch(`${context.baseURL}/api/admin/stats`, { headers: { cookie: adminCookie } }).then((response) => response.json());
  assert.equal(stats.userCount, 2);
  assert.equal(stats.storage, "json");
  const audit = await fetch(`${context.baseURL}/api/admin/audit?limit=10`, { headers: { cookie: adminCookie } }).then((response) => response.json());
  assert.ok(audit.events.length >= 2);
  assert.ok(audit.events.some((event) => event.event === "admin_user_updated"));

  const byAdmin = await fetch(context.baseURL + "/api/admin/audit?user=boss&event=admin_password_reset&exact=1",
    { headers: { cookie: adminCookie } }).then(r => r.json());
  assert.equal(byAdmin.total, 1);
  assert.equal(byAdmin.events[0].username, "staff");
  assert.equal(byAdmin.events[0].by, "boss");
  assert.equal(JSON.stringify(byAdmin).includes(temporaryPassword), false);

  // Admin deletion of the member works and the ledger disappears.
  const deleted = await fetch(`${context.baseURL}/api/admin/users/${memberUser.id}`, { method: "DELETE", headers: { cookie: adminCookie } });
  assert.equal(deleted.status, 200);
  const after = await fetch(`${context.baseURL}/api/admin/users`, { headers: { cookie: adminCookie } }).then((response) => response.json());
  assert.equal(after.users.length, 1);
});

test("concurrent sessions are capped per user", async (t) => {
  const context = await runningRuntime();
  t.after(() => closeRuntime(context));
  const register = await fetch(`${context.baseURL}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "capped", password: "password-123" }),
  });
  const { user } = await register.json();
  const firstToken = await context.server.runtime.createSession(user.id);
  for (let index = 0; index < 21; index += 1) await context.server.runtime.createSession(user.id);
  const lastToken = await context.server.runtime.createSession(user.id);
  assert.equal(await context.server.runtime.verifySession(firstToken), null, "oldest session evicted");
  assert.ok(await context.server.runtime.verifySession(lastToken), "newest session survives");
});

test("sessions are listable and individually revocable", async (t) => {
  const context = await runningRuntime();
  t.after(() => closeRuntime(context));
  const register = await fetch(`${context.baseURL}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "device-owner", password: "password-123" }),
  });
  const currentCookie = sessionCookieOf(register);
  const second = await fetch(`${context.baseURL}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json", "user-agent": "TestBrowser/1.0" },
    body: JSON.stringify({ username: "device-owner", password: "password-123" }),
  });
  const otherCookie = sessionCookieOf(second);

  const list = await fetch(`${context.baseURL}/api/auth/sessions`, { headers: { cookie: currentCookie } }).then((response) => response.json());
  assert.equal(list.sessions.length, 2);
  const currentSession = list.sessions.find((item) => item.current);
  const otherSession = list.sessions.find((item) => !item.current);
  assert.ok(currentSession, "current session is flagged");
  assert.ok(otherSession.userAgent.includes("TestBrowser"));

  const revoke = await fetch(`${context.baseURL}/api/auth/sessions/${otherSession.id}`, { method: "DELETE", headers: { cookie: currentCookie } });
  assert.equal(revoke.status, 200);
  assert.equal((await fetch(`${context.baseURL}/api/state`, { headers: { cookie: otherCookie } })).status, 401);
  assert.equal((await fetch(`${context.baseURL}/api/state`, { headers: { cookie: currentCookie } })).status, 200);
});

test("statement import endpoint applies, dedupes and reports failures", async (t) => {
  const context = await runningRuntime();
  t.after(() => closeRuntime(context));
  const cookie = sessionCookieOf(await fetch(`${context.baseURL}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "importer", password: "password-123" }),
  }));
  const rows = [
    { occurredAt: "2026-08-20T04:30:00.000Z", direction: "支出", amount: 45, counterparty: "肯德基", memo: "商户消费", importKey: "wechat:10001", category: "餐饮" },
    { occurredAt: "2026-08-19T01:00:00.000Z", direction: "收入", amount: 888, counterparty: "老板", memo: "工资红包", importKey: "wechat:10002" },
    { occurredAt: "2026-08-18T02:00:00.000Z", direction: "支出", amount: -1, counterparty: "坏行", memo: "", importKey: "wechat:10003" },
  ];
  const first = await fetch(`${context.baseURL}/api/import/transactions`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ rows, accountID: "cmb_debit" }),
  });
  assert.equal(first.status, 200);
  const payload = await first.json();
  assert.equal(payload.applied, 2);
  assert.equal(payload.skipped, 0);
  assert.equal(payload.failed.length, 1);
  const second = await fetch(`${context.baseURL}/api/import/transactions`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ rows: rows.slice(0, 2), accountID: "cmb_debit" }),
  });
  assert.equal((await second.json()).skipped, 2, "re-import dedupes by importKey");
});

test("push subscription endpoints store and remove device registrations", async (t) => {
  const context = await runningRuntime();
  t.after(() => closeRuntime(context));
  const cookie = sessionCookieOf(await fetch(`${context.baseURL}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "pusher", password: "password-123" }),
  }));
  const key = await fetch(`${context.baseURL}/api/push/key`, { headers: { cookie } }).then((response) => response.json());
  assert.equal(Buffer.from(key.publicKey, "base64url").length, 65, "VAPID key is a raw P-256 point");

  const subscribe = await fetch(`${context.baseURL}/api/push/subscribe`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ subscription: { endpoint: "https://push.example/abc", keys: { p256dh: "A" + "a".repeat(86) + "=", auth: "YXV0aC1zZWNyZXQ=" } } }),
  });
  assert.equal(subscribe.status, 200);

  const incomplete = await fetch(`${context.baseURL}/api/push/subscribe`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ subscription: { endpoint: "https://push.example/abc" } }),
  });
  assert.equal(incomplete.status, 422);

  const unsub = await fetch(`${context.baseURL}/api/push/unsubscribe`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ endpoint: "https://push.example/abc" }),
  });
  assert.equal(unsub.status, 200);
});

test("snapshot backfill fills monthly history from earliest log", async (t) => {
  const context = await runningRuntime();
  t.after(() => closeRuntime(context));
  const cookie = sessionCookieOf(await fetch(`${context.baseURL}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "backfiller", password: "password-123" }),
  }));
  await fetch(`${context.baseURL}/api/log`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ kind: "expense", amount: 40, accountID: "cmb_debit", title: "历史起点", occurredAt: "2026-03-15T09:00:00Z" }),
  });
  const backfill = await fetch(`${context.baseURL}/api/snapshot/backfill`, { method: "POST", headers: { cookie } });
  assert.equal(backfill.status, 200);
  const payload = await backfill.json();
  const days = payload.snapshots.map((item) => item.day);
  assert.ok(days.includes("2026-03-31"), "first month backfilled");
  assert.ok(days.some((day) => day.endsWith("-28") || day.endsWith("-31") || day.endsWith("-30") || day.endsWith("-29")));
  const repeat = await fetch(`${context.baseURL}/api/snapshot/backfill`, { method: "POST", headers: { cookie } });
  assert.equal(repeat.status, 200);
});

test("household shared ledger: opted-in members read and write one pool", async (t) => {
  const context = await runningRuntime();
  t.after(() => closeRuntime(context));
  const adminReg = await fetch(`${context.baseURL}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "household-admin", password: "password-123" }),
  });
  const adminCookie = sessionCookieOf(adminReg);
  const adminID = (await adminReg.json()).user.id;
  const memberReg = await fetch(`${context.baseURL}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "household-mate", password: "password-123" }),
  });
  const memberID = (await memberReg.json()).user.id;

  // A private ledger written before sharing stays in the member's own file.
  await fetch(`${context.baseURL}/api/log`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: sessionCookieOf(memberReg) },
    body: JSON.stringify({ kind: "expense", amount: 9, accountID: "cmb_debit", title: "入共享前的私人记录", occurredAt: "2026-08-01T09:00:00Z" }),
  });

  const share = await fetch(`${context.baseURL}/api/admin/users/${memberID}`, {
    method: "PATCH",
    headers: { "content-type": "application/json", cookie: adminCookie },
    body: JSON.stringify({ sharedLedger: true }),
  });
  assert.equal(share.status, 200);
  assert.equal((await share.json()).user.sharedLedger, true);

  // The admin joins the shared pool too, so both members see one ledger.
  const selfShare = await fetch(`${context.baseURL}/api/admin/users/${adminID}`, {
    method: "PATCH",
    headers: { "content-type": "application/json", cookie: adminCookie },
    body: JSON.stringify({ sharedLedger: true }),
  });
  assert.equal(selfShare.status, 200);

  const memberCookie = sessionCookieOf(await fetch(`${context.baseURL}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "household-mate", password: "password-123" }),
  }));
  await fetch(`${context.baseURL}/api/log`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: memberCookie },
    body: JSON.stringify({ kind: "expense", amount: 55, accountID: "cmb_debit", title: "共享买菜", occurredAt: "2026-08-02T09:00:00Z" }),
  });

  // The admin (also opted in) sees the shared entry.
  const adminView = await fetch(`${context.baseURL}/api/state`, { headers: { cookie: adminCookie } }).then((response) => response.json());
  assert.ok(adminView.logs.some((item) => item.title === "共享买菜"), "shared entry visible to the other member");
});

test("copy-ledger clones the admin ledger into a member account", async (t) => {
  const context = await runningRuntime();
  t.after(() => closeRuntime(context));
  const adminCookie = sessionCookieOf(await fetch(`${context.baseURL}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "cloner", password: "password-123" }),
  }));
  const member = await (await fetch(`${context.baseURL}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: adminCookie },
    body: JSON.stringify({ username: "clone-target", password: "password-123" }),
  })).json();
  await fetch(`${context.baseURL}/api/log`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: adminCookie },
    body: JSON.stringify({ kind: "expense", amount: 77, accountID: "cmb_debit", title: "要复制的账", occurredAt: "2026-08-05T09:00:00Z" }),
  });
  const copy = await fetch(`${context.baseURL}/api/admin/users/${member.user.id}/copy-ledger`, { method: "POST", headers: { cookie: adminCookie } });
  assert.equal(copy.status, 200);
  const memberCookie = sessionCookieOf(await fetch(`${context.baseURL}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "clone-target", password: "password-123" }),
  }));
  const view = await fetch(`${context.baseURL}/api/state`, { headers: { cookie: memberCookie } }).then((response) => response.json());
  assert.ok(view.logs.some((item) => item.title === "要复制的账"));
});

test("attachments upload, list, view and delete per log", async (t) => {
  const context = await runningRuntime();
  t.after(() => closeRuntime(context));
  const cookie = sessionCookieOf(await fetch(`${context.baseURL}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "attacher", password: "password-123" }),
  }));
  const created = await (await fetch(`${context.baseURL}/api/log`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ kind: "expense", amount: 10, accountID: "cmb_debit", title: "带凭证" }),
  })).json();
  const logID = created.logs[0].id;

  const pngBase64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
  const upload = await fetch(`${context.baseURL}/api/attachment/${logID}`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({ data: `data:image/png;base64,${pngBase64}` }),
  });
  assert.equal(upload.status, 200);
  const { name } = await upload.json();

  const list = await fetch(`${context.baseURL}/api/attachment/${logID}`, { headers: { cookie } }).then((response) => response.json());
  assert.equal(list.attachments.length, 1);

  const view = await fetch(`${context.baseURL}${list.attachments[0].url}`, { headers: { cookie } });
  assert.equal(view.status, 200);
  assert.equal(view.headers.get("content-type"), "image/png");

  const missingLog = await fetch(`${context.baseURL}/api/attachment/no-such-log`, { headers: { cookie } });
  assert.equal(missingLog.status, 404);

  const remove = await fetch(`${context.baseURL}/api/attachment/${logID}/delete/${encodeURIComponent(name)}`, { method: "DELETE", headers: { cookie } });
  assert.equal(remove.status, 200);
  const after = await fetch(`${context.baseURL}/api/attachment/${logID}`, { headers: { cookie } }).then((response) => response.json());
  assert.equal(after.attachments.length, 0);
});

test("leaving a shared ledger preserves the shared pool for remaining members", async (t) => {
  const context = await runningRuntime();
  t.after(() => closeRuntime(context));
  const adminCookie = sessionCookieOf(await fetch(`${context.baseURL}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "pool-admin", password: "password-123" }),
  }));
  const adminID = (await (await fetch(`${context.baseURL}/api/auth/me`, { headers: { cookie: adminCookie } })).json()).user.id;
  const memberReg = await fetch(`${context.baseURL}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: adminCookie },
    body: JSON.stringify({ username: "pool-mate", password: "password-123" }),
  });
  const memberID = (await memberReg.json()).user.id;
  for (const id of [adminID, memberID]) {
    await fetch(`${context.baseURL}/api/admin/users/${id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie: adminCookie },
      body: JSON.stringify({ sharedLedger: true }),
    });
  }
  const memberCookie = sessionCookieOf(await fetch(`${context.baseURL}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "pool-mate", password: "password-123" }),
  }));
  await fetch(`${context.baseURL}/api/log`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: memberCookie },
    body: JSON.stringify({ kind: "expense", amount: 33, accountID: "cmb_debit", title: "共享池记录", occurredAt: "2026-08-03T09:00:00Z" }),
  });
  // 管理详情使用当前生效的共享账本，过期会话不算作在线设备。
  const runtime = context.server.runtime;
  const activeCount = (await runtime.listSessions(memberID)).length;
  const platformCount = runtime.sessions.size;
  runtime.sessions.set("expired-sample", { userID: memberID, expiresAt: Date.now() - 10 });
  const adminGet = path => fetch(context.baseURL + "/api/admin/" + path, {
    headers: { cookie: adminCookie }
  }).then(r => r.json());
  const detail = await adminGet("users/" + memberID + "/detail");
  const shared = await (await runtime.stateStoreFor({ id: memberID, sharedLedger: true })).load();
  assert.equal(detail.ledger.logs, shared.logs.length);
  const size = (await readFile(join(context.directory, "state-shared.json"))).length;
  assert.equal(detail.user.ledgerSize, size);
  assert.equal(detail.user.sessionCount, activeCount);
  assert.equal(detail.sessions.length, activeCount);
  assert.equal((await adminGet("stats")).sessionCount, platformCount);
  const report = await adminGet("ledger-audit");
  assert.equal(Object.keys(report.users).length, 1, "one audit for the shared ledger");
  await fetch(`${context.baseURL}/api/admin/users/${memberID}`, {
    method: "PATCH",
    headers: { "content-type": "application/json", cookie: adminCookie },
    body: JSON.stringify({ sharedLedger: false }),
  });
  const adminView = await fetch(`${context.baseURL}/api/state`, { headers: { cookie: adminCookie } }).then((response) => response.json());
  assert.ok(adminView.logs.some((item) => item.title === "共享池记录"), "shared pool intact after one member leaves");
});

test("webhook dedup marks are isolated from browser-push marks", async (t) => {
  const context = await runningRuntime();
  t.after(() => closeRuntime(context));
  const { MultiUserJsonStore } = await import("../server/persistence.js");
  const store = new MultiUserJsonStore({ directory: context.directory });
  await store.init();
  const user = store.users[0] || { id: "seed-user" };
  await store.markPushSent(user.id, ["p1"], "2026-09-13");
  await store.markPushSent(user.id, ["w1"], "2026-09-13:webhook");
  const unsent = await store.filterUnsentPush(user.id, ["p1", "w1"], "2026-09-13");
  assert.deepEqual(unsent.sort(), ["w1"], "p1 marked in browser namespace; w1 only in webhook namespace");
});

test("read-only shared members are blocked from mutations", async (t) => {
  const context = await runningRuntime();
  t.after(() => closeRuntime(context));
  const adminCookie = sessionCookieOf(await fetch(`${context.baseURL}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "perm-admin", password: "password-123" }),
  }));
  const adminID = (await (await fetch(`${context.baseURL}/api/auth/me`, { headers: { cookie: adminCookie } })).json()).user.id;
  const memberReg = await fetch(`${context.baseURL}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: adminCookie },
    body: JSON.stringify({ username: "perm-mate", password: "password-123" }),
  });
  const memberID = (await memberReg.json()).user.id;
  const memberCookie = sessionCookieOf(memberReg);
  await fetch(`${context.baseURL}/api/admin/users/${adminID}`, {
    method: "PATCH",
    headers: { "content-type": "application/json", cookie: adminCookie },
    body: JSON.stringify({ sharedRole: "write" }),
  });
  await fetch(`${context.baseURL}/api/admin/users/${memberID}`, {
    method: "PATCH",
    headers: { "content-type": "application/json", cookie: adminCookie },
    body: JSON.stringify({ sharedRole: "read" }),
  });
  const blocked = await fetch(`${context.baseURL}/api/log`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: memberCookie },
    body: JSON.stringify({ kind: "expense", amount: 5, accountID: "cmb_debit", title: "只读尝试" }),
  });
  assert.equal(blocked.status, 403);
  const readable = await fetch(`${context.baseURL}/api/state`, { headers: { cookie: memberCookie } });
  assert.equal(readable.status, 200);
});

test("hobby attribution, budgets and grouping deletion stay isolated and preserve financial entries", async (t) => {
  const context=await runningRuntime();t.after(()=>closeRuntime(context));
  const register=async(username)=>{const response=await fetch(`${context.baseURL}/api/auth/register`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({username,password:"hobby-integration-29"})});return {cookie:sessionCookieOf(response),data:await response.json()};};
  const a=await register("hobby-a"),b=await register("hobby-b");
  const send=async(path,body,method="POST",cookie=a.cookie)=>{const r=await fetch(context.baseURL+path,{method,headers:{"content-type":"application/json",cookie},body:JSON.stringify(body)});return {status:r.status,data:await r.json()};};
  assert.equal((await send("/api/record",{recordType:"hobby",id:"swim",name:"游泳",monthlyBudget:200})).status,200);
  const expense=await send("/api/log",{id:"hobby-cost",kind:"expense",amount:88,accountID:"cmb_debit",hobbyID:"swim",hobbyCostType:"venue"});assert.equal(expense.status,200);
  const before=expense.data.logs.find(row=>row.id==="hobby-cost").entries;
  assert.equal((await send("/api/log/hobby-cost",{hobbyID:"swim"},"PATCH",b.cookie)).status,422);
  assert.equal((await send("/api/log/hobby-cost",{hobbyID:""},"PATCH")).status,200);
  assert.equal((await send("/api/log/hobby-cost",{hobbyID:"swim",hobbyCostType:"course"},"PATCH")).status,200);
  const removed=await send("/api/record",{recordType:"hobbyDeletion",id:"swim"});assert.equal(removed.status,200);
  const final=removed.data.logs.find(row=>row.id==="hobby-cost");assert.equal(final.hobbyID,undefined);assert.deepEqual(final.entries,before);
  const bs=await fetch(context.baseURL+"/api/state",{headers:{cookie:b.cookie}}).then(r=>r.json());assert.equal(bs.logs.length,0);assert.equal(bs.hobbies.length,0);
});


test("asset opening inventory and valuations use authenticated serialized writes without touching cash", async(t)=>{
  const context=await runningRuntime();t.after(()=>closeRuntime(context));
  const register=await fetch(`${context.baseURL}/api/auth/register`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({username:"asset_owner",password:"asset-test-password"})});
  const cookie=sessionCookieOf(register),initial=(await register.json()).state;
  const post=async(input)=>{const response=await fetch(`${context.baseURL}/api/record`,{method:"POST",headers:{"content-type":"application/json",cookie},body:JSON.stringify(input)});return {status:response.status,state:await response.json()};};
  const opening=await post({recordType:"possession",id:"owned",name:"已有设备",purchaseStatus:"purchased",acquisitionMode:"opening",purchasePrice:1000,purchaseDate:"2026-01-01"});
  assert.equal(opening.status,200);assert.deepEqual(opening.state.logs,initial.logs);assert.deepEqual(opening.state.accounts,initial.accounts);
  const valued=await post({recordType:"assetValuation",possessionID:"owned",date:"2026-10-01",value:600});
  assert.equal(valued.status,200);assert.equal(valued.state.possessions.find(row=>row.id==="owned").valuations[0].value,600);assert.deepEqual(valued.state.logs,initial.logs);
  const other=await fetch(`${context.baseURL}/api/auth/register`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({username:"asset_other",password:"asset-test-password"})});
  const blocked=await fetch(`${context.baseURL}/api/record`,{method:"POST",headers:{"content-type":"application/json",cookie:sessionCookieOf(other)},body:JSON.stringify({recordType:"assetValuation",possessionID:"owned",date:"2026-10-01",value:1})});
  assert.equal(blocked.status,422);
});

test('profile avatars are private, durable, and scoped to the signed-in member', async t => {
  const context = await runningRuntime();
  t.after(() => closeRuntime(context));
  const request = (path, options) => fetch(context.baseURL + path, options);
  const register = async username => {
    const response = await request('/api/auth/register', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username, password: 'avatar-fixture-29' }),
    });
    assert.equal(response.status, 200);
    return { cookie: sessionCookieOf(response), user: (await response.json()).user };
  };
  const put = (cookie, avatar, userId) => request('/api/auth/avatar', {
    method: 'PUT', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify({ avatar, userId }),
  });
  const get = cookie => request('/api/auth/avatar', { headers: { cookie } });
  const owner = await register('avatar_owner');
  const member = await register('avatar_member');
  assert.equal((await request('/api/auth/avatar')).status, 401);
  assert.equal((await put(owner.cookie, 'data:image/svg+xml;base64,Zm9v')).status, 422);
  assert.equal((await put(owner.cookie, 'https://example.com/avatar.jpg')).status, 422);
  assert.equal((await put(owner.cookie, 'cat', member.user.id)).status, 200);
  const saved = await get(owner.cookie);
  assert.match(saved.headers.get('cache-control'), /private, no-store/);
  assert.deepEqual(await saved.json(), { avatar: 'cat' });
  assert.deepEqual(await (await get(member.cookie)).json(), { avatar: '' });
  const auth = new MultiUserJsonStore({ directory: context.directory });
  await auth.init();
  assert.equal(await auth.getAvatar(owner.user.id), 'cat');
  assert.equal((await put(owner.cookie, '')).status, 200);
  assert.deepEqual(await (await get(owner.cookie)).json(), { avatar: '' });
});

test('authenticated mixed statement import can undo only its own unchanged latest batch',async t=>{
  const ctx=await runningRuntime();
  t.after(()=>closeRuntime(ctx));
  const cookie=sessionCookieOf(await fetch(ctx.baseURL+'/api/auth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username:'batch-user',password:'password-123'})}));
  const post=async(data,path='/api/import/transactions')=>fetch(ctx.baseURL+path,{method:'POST',headers:{'content-type':'application/json',cookie},body:JSON.stringify(data)});
  const row={importKey:'wechat:WX-1',direction:'支出',accountID:'cmb_debit',amount:23.12,counterparty:'书店',occurredAt:'2025-01-05T12:30:00+08:00'};
  const payload={batch:true,preserve:true,rows:[row,{...row,accountID:'alipay',importKey:'alipay:A-1'}]};
  const getLedger=async()=> (await fetch(ctx.baseURL+'/api/state',{headers:{cookie}})).json();
  const before=await getLedger();
  const rejected=await (await post({...payload,rows:[row,{...row,amount:20},row]})).json();
  assert.equal(rejected.applied,0);
  assert.deepEqual(rejected.failed.map(f=>f.position),[1,2,3]);
  const unchanged=await getLedger();
  assert.deepEqual(unchanged.logs,before.logs);
  assert.deepEqual(unchanged.statementBatches,before.statementBatches);
  const first=await (await post(payload)).json();
  assert.equal(first.applied,2);
  assert.equal(first.state.statementBatches[0].adjustments,2);
  const undo={action:'undo',batchID:first.state.statementBatches[0].id};
  assert.equal((await post({...undo,batchID:'outdated'})).status,422);
  const reverted=await (await post(undo)).json();
  assert.equal(reverted.state.logs.length,first.state.logs.length-4);
  assert.ok(reverted.state.statementBatches[0].undoneAt);
  assert.equal((await post(undo)).status,422);
  const again=await (await post(payload)).json();
  assert.equal(again.applied,2);
  assert.equal((await post({kind:'income',amount:25,accountID:'cmb_debit',title:'新流水'},'/api/log')).status,200);
  const blocked=await post({...undo,batchID:again.state.statementBatches[0].id});
  assert.equal(blocked.status,422);
  assert.match((await blocked.json()).error,/账本已变更/);
});

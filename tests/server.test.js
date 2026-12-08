import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp, autoExportOnce, reachableEndpoints } from "../server/index.js";
import { JsonFileStore } from "../server/persistence.js";
import { currentBalance, isValidState } from "../Web/model.js";

async function runningServer() {
  const directory = await mkdtemp(join(tmpdir(), "personal-erp-"));
  const store = new JsonFileStore(join(directory, "state.json"));
  await store.init();
  const server = await createApp({ store });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  return { server, store, directory, baseURL: `http://127.0.0.1:${port}` };
}

async function postLog(baseURL, input) {
  const response = await fetch(`${baseURL}/api/log`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  return { response, payload: await response.json() };
}

test("JSON-backed API exposes state and persists validated mutations", async (t) => {
  const context = await runningServer();
  t.after(async () => {
    await context.store.close();
    await new Promise((resolve) => context.server.close(resolve));
    await rm(context.directory, { recursive: true, force: true });
  });

  const health = await fetch(`${context.baseURL}/api/health`).then((response) => response.json());
  assert.equal(health.ok, true);
  assert.equal(health.storage, "json");

  const prompts = await fetch(`${context.baseURL}/api/prompts?date=2026-09-01T09:00:00Z`).then((response) => response.json());
  assert.ok(Array.isArray(prompts.prompts));
  const notificationSettings = await fetch(`${context.baseURL}/api/notification-settings`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ pushEnabled: true, digestHour: 8, lastReadAt: "2026-09-01T09:00:00Z" }),
  }).then((response) => response.json());
  assert.equal(notificationSettings.settings.pushEnabled, true);
  assert.equal(notificationSettings.settings.digestHour, 8);

  const initial = await fetch(`${context.baseURL}/api/state`).then((response) => response.json());
  assert.equal(isValidState(initial), true);
  const before = currentBalance(initial, "cmb_debit");

  const { response, payload } = await postLog(context.baseURL, { id: "api-log-1", kind: "expense", amount: 88.5, accountID: "cmb_debit", title: "API 测试", occurredAt: "2026-08-30T09:00:00Z", transactionCategory: "餐饮" });
  assert.equal(response.status, 200);
  assert.equal(currentBalance(payload, "cmb_debit"), before - 88.5);

  const invalid = await postLog(context.baseURL, { kind: "expense", amount: -1, accountID: "cmb_debit" });
  assert.equal(invalid.response.status, 422);

  const manifest = await fetch(`${context.baseURL}/manifest.webmanifest`);
  assert.equal(manifest.status, 200);
  assert.match(manifest.headers.get("content-type"), /application\/manifest\+json/);
  assert.equal(manifest.headers.get("x-content-type-options"), "nosniff");
});

test("concurrent writes are serialized and idempotent", async (t) => {
  const context = await runningServer();
  t.after(async () => {
    await context.store.close();
    await new Promise((resolve) => context.server.close(resolve));
    await rm(context.directory, { recursive: true, force: true });
  });

  const inputs = Array.from({ length: 12 }, (_, index) => ({ id: `parallel-${index}`, kind: "expense", amount: 1, accountID: "cmb_debit", title: `并发 ${index}`, occurredAt: "2026-08-31T09:00:00Z", transactionCategory: "其他" }));
  const responses = await Promise.all(inputs.map((input) => postLog(context.baseURL, input)));
  assert.ok(responses.every(({ response }) => response.status === 200));

  await postLog(context.baseURL, inputs[0]);
  const finalState = await fetch(`${context.baseURL}/api/state`).then((response) => response.json());
  assert.equal(finalState.logs.filter((item) => item.id.startsWith("parallel-")).length, 12);
  assert.equal(finalState.logs.filter((item) => item.id === "parallel-0").length, 1);
});

test("static files negotiate gzip, revalidate via ETag and reject other methods", async (t) => {
  const context = await runningServer();
  t.after(async () => {
    await context.store.close();
    await new Promise((resolve) => context.server.close(resolve));
    await rm(context.directory, { recursive: true, force: true });
  });

  const compressed = await fetch(`${context.baseURL}/app.js`, { headers: { "accept-encoding": "gzip" } });
  assert.equal(compressed.status, 200);
  assert.equal(compressed.headers.get("content-encoding"), "gzip");
  assert.equal(compressed.headers.get("vary"), "accept-encoding");

  const first = await fetch(`${context.baseURL}/styles.css`);
  const etag = first.headers.get("etag");
  assert.ok(etag);
  const revalidated = await fetch(`${context.baseURL}/styles.css`, { headers: { "if-none-match": etag } });
  assert.equal(revalidated.status, 304);

  const rejected = await fetch(`${context.baseURL}/index.html`, { method: "POST" });
  assert.equal(rejected.status, 405);
  assert.equal(rejected.headers.get("allow"), "GET, HEAD");

  const healthHead = await fetch(`${context.baseURL}/api/health`, { method: "HEAD" });
  assert.equal(healthHead.status, 200);
  const healthBody = await healthHead.text();
  assert.equal(healthBody, "");
});

test("payslip records persist through the API and reload without creating duplicate income",async(t)=>{
  const context=await runningServer();
  t.after(async()=>{await context.store.close();await new Promise(resolve=>context.server.close(resolve));await rm(context.directory,{recursive:true,force:true});});
  const before=await fetch(`${context.baseURL}/api/state`).then(r=>r.json());
  const response=await fetch(`${context.baseURL}/api/record`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({recordType:"payrollStatement",id:"api-payslip",month:"2026-10",employer:"合成测试单位",grossSalary:10000,personalSocial:1000,providentFund:1000,incomeTax:300,netCash:7700,otherDeductions:0,taxStatus:"withheld"})});
  assert.equal(response.status,200);
  const saved=await response.json();assert.equal(saved.payrollStatements[0].incomeTax,300);
  assert.equal(saved.logs.length,before.logs.length);
  assert.equal(currentBalance(saved,"cmb_debit"),currentBalance(before,"cmb_debit"));
  const reload=await fetch(`${context.baseURL}/api/state`).then(r=>r.json());assert.equal(reload.payrollStatements[0].netCash,7700);
  const persisted=new JsonFileStore(join(context.directory,"state.json"));await persisted.init();assert.equal((await persisted.load()).payrollStatements[0].taxStatus,"withheld");await persisted.close();
  const invalid=await fetch(`${context.baseURL}/api/record`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({recordType:"payrollStatement",month:"2026-13",incomeTax:50})});assert.equal(invalid.status,422);
});

test('books, trips, visions and annual reviews persist through the API without ledger changes',async t=>{
 const c=await runningServer();t.after(async()=>{await c.store.close();await new Promise(r=>c.server.close(r));await rm(c.directory,{recursive:true,force:true});});
 const initial=await fetch(c.baseURL+'/api/state').then(r=>r.json());
 for(const input of [{recordType:'book',id:'api-book',title:'一本书',status:'completed',finishedAt:'2026-11-01'},{recordType:'trip',id:'api-trip',title:'一次旅行',status:'planned',budget:1000},{recordType:'vision',id:'api-vision',title:'一个愿景',status:'active',kind:'goal'},{recordType:'annualReview',year:2026,wins:'年度收获'}]){
  const r=await fetch(c.baseURL+'/api/record',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(input)});assert.equal(r.status,200,await r.text());
 }
 const after=await fetch(c.baseURL+'/api/state').then(r=>r.json());assert.equal(after.books[0].id,'api-book');assert.equal(after.trips[0].budget,1000);assert.equal(after.visions[0].title,'一个愿景');assert.equal(after.annualReviews[0].wins,'年度收获');assert.deepEqual(after.logs,initial.logs);assert.deepEqual(after.accounts,initial.accounts);
 const invalid=await fetch(c.baseURL+'/api/record',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({recordType:'book',title:'进度错误',status:'reading',totalPages:5,currentPage:9})});assert.equal(invalid.status,422);
});

// ── 存储后端：配置优先级 / 迁移校验 / 管理接口 ──────────────
test("storage settings let the admin config file override env vars", async () => {
  const { readStorageSettings, writeStorageConfig } = await import("../server/persistence.js");
  const directory = await mkdtemp(join(tmpdir(), "personal-erp-cfg-"));
  try {
    const env = { ERP_DATA_FILE: join(directory, "state.json"), ERP_STORAGE: "mysql", MYSQL_HOST: "db.local", MYSQL_PASSWORD: "env-secret" };
    let settings = await readStorageSettings(env);
    assert.equal(settings.backend, "mysql");
    assert.equal(settings.source, "env");
    await writeStorageConfig({ backend: "json" }, env);
    settings = await readStorageSettings(env);
    assert.equal(settings.backend, "json");
    assert.equal(settings.source, "file");
    await writeStorageConfig({ backend: "mysql", mysql: { host: "file-db", port: 3307, user: "erp", password: "file-secret", database: "erp2" } }, env);
    settings = await readStorageSettings(env);
    assert.equal(settings.backend, "mysql");
    assert.equal(settings.mysql.host, "file-db");
    assert.equal(settings.mysql.port, 3307);
    assert.equal(settings.source, "file");
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test("runtime data round-trips across stores with byte-level verification", async (t) => {
  const { MultiUserJsonStore, exportRuntimeData, importRuntimeData, verifyRuntimeData } = await import("../server/persistence.js");
  const { seededState } = await import("../Web/model.js");
  const dirA = await mkdtemp(join(tmpdir(), "personal-erp-exp-"));
  const dirB = await mkdtemp(join(tmpdir(), "personal-erp-imp-"));
  t.after(async () => { await rm(dirA, { recursive: true, force: true }); await rm(dirB, { recursive: true, force: true }); });
  const source = new MultiUserJsonStore({ directory: dirA });
  await source.init();
  const admin = await source.register({ username: "migrate_admin", password: "pass-word-1", displayName: "迁移管理员" });
  await source.updateTotp(admin.id,{totpEnabled:true,totpSecret:"JBSWY3DPEHPK3PXP",backupCodes:["fixture-code-hash"]});
  await source.updateAvatar(admin.id, "fox");
  const { writeFile: writeState } = await import("node:fs/promises");
  await writeState(join(dirA, `state-${admin.id}.json`), JSON.stringify({ ...seededState(), schemaVersion: 4, logs: [{ id: "log-1", kind: "expense", amount: 12.5, title: "迁移测试" }] }));
  const target = new MultiUserJsonStore({ directory: dirB });
  await target.init();
  const data = await exportRuntimeData(source);
  await importRuntimeData(target, data);
  const verify = verifyRuntimeData(data, await exportRuntimeData(target));
  assert.equal(verify.ok, true);
  assert.equal(verify.userCount, 1);
  assert.equal(verify.stateCount, 1);
  assert.equal((await target.getAuthUser(admin.id)).totpEnabled,true);
  assert.deepEqual((await target.getAuthUser(admin.id)).backupCodes,["fixture-code-hash"]);
  assert.equal(await target.getAvatar(admin.id), "fox");
  // 目标端被篡改后必须校验失败，切换才会被拦截。
  target.users[0].role = "member";
  await target.persistUsers();
  const tampered = verifyRuntimeData(data, await exportRuntimeData(target));
  assert.equal(tampered.ok, false);
  assert.equal(tampered.usersMatch, false);
});

test("storage admin API reports backend, guards members and refuses switching to itself", async (t) => {
  const { createApp } = await import("../server/index.js");
  const directory = await mkdtemp(join(tmpdir(), "personal-erp-api-"));
  const server = await createApp({ env: { ERP_DATA_FILE: join(directory, "state.json"), HOST: "127.0.0.1", PORT: "0" } });
  t.after(async () => { await server.runtime.close(); await new Promise((resolve) => server.close(resolve)); await rm(directory, { recursive: true, force: true }); });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const baseURL = `http://127.0.0.1:${server.address().port}`;
  const register = await fetch(`${baseURL}/api/auth/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: "storage_admin", password: "pass-word-1", displayName: "存储管理员" }) });
  const cookie = `erp_session=${register.headers.get("set-cookie").match(/erp_session=([^;]+)/)[1]}`;
  const member = await fetch(`${baseURL}/api/auth/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: "storage_member", password: "pass-word-1", displayName: "成员" }) });
  const memberCookie = `erp_session=${member.headers.get("set-cookie").match(/erp_session=([^;]+)/)[1]}`;

  const info = await fetch(`${baseURL}/api/admin/storage`, { headers: { cookie } }).then((response) => response.json());
  assert.equal(info.backend, "json");
  assert.equal(info.counts.users, 2);
  assert.equal(info.counts.states.length, 2);

  const forbidden = await fetch(`${baseURL}/api/admin/storage`, { headers: { cookie: memberCookie } });
  assert.equal(forbidden.status, 403);
  const forbiddenPrepare=await fetch(`${baseURL}/api/admin/storage/prepare`,{method:"POST",headers:{"content-type":"application/json",cookie:memberCookie},body:"{}"});
  assert.equal(forbiddenPrepare.status,403);

  const same = await fetch(`${baseURL}/api/admin/storage/switch`, { method: "POST", headers: { "content-type": "application/json", cookie }, body: JSON.stringify({ backend: "json" }) });
  assert.equal(same.status, 400);

  const unreachable = await fetch(`${baseURL}/api/admin/storage/switch`, { method: "POST", headers: { "content-type": "application/json", cookie }, body: JSON.stringify({ backend: "mysql", mysql: { host: "127.0.0.1", port: 3399, user: "root", password: "x", database: "erp" } }) });
  assert.ok(unreachable.status >= 400);
  const health = await fetch(`${baseURL}/api/health`).then((response) => response.json());
  assert.equal(health.storage, "json");
});

// 每日自动导出：多用户实例下每个账本都要有自己的一份。
// 回归背景：原来用一个全局 lastAutoExportDay，循环到第一个用户就置位，
// 后面的用户全被静默跳过；文件名也不带身份，即使修好标志位也会互相覆盖。
test("daily ledger export covers every ledger with its own file and retention", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "personal-erp-export-"));
  t.after(async () => { await rm(directory, { recursive: true, force: true }); });
  const runtime = { directory };
  const store = { load: async () => ({ accounts: [], logs: [], schemaVersion: 4 }) };

  await autoExportOnce(runtime, store, "ledger-a", "2026-11-13");
  await autoExportOnce(runtime, store, "ledger-b", "2026-11-13");

  const files = (await readdir(join(directory, "exports"))).filter((name) => name.startsWith("state-")).sort();
  assert.deepEqual(files, ["state-ledger-a-2026-11-13.json", "state-ledger-b-2026-11-13.json"]);

  // 同一天重复调用不应重复写，也不应影响另一个账本
  await autoExportOnce(runtime, store, "ledger-a", "2026-11-13");
  assert.equal((await readdir(join(directory, "exports"))).filter((name) => name.startsWith("state-")).length, 2);

  // 保留策略按账本各留 7 份：写满 9 天后 ledger-a 只剩 7 份，ledger-b 的 1 份不受影响
  for (let day = 1; day <= 9; day += 1) {
    await autoExportOnce(runtime, store, "ledger-a", `2026-10-0${day}`);
  }
  const names = (await readdir(join(directory, "exports"))).filter((name) => name.startsWith("state-"));
  assert.equal(names.filter((name) => name.startsWith("state-ledger-a-")).length, 7);
  assert.equal(names.filter((name) => name.startsWith("state-ledger-b-")).length, 1);
});

test("default listen host is all interfaces and the startup log hides virtual adapters", () => {
  // 默认监听所有网卡（一台机器跑、多台设备访问）；只想本机时显式 HOST=127.0.0.1。
  const all = reachableEndpoints(4173, "0.0.0.0");
  assert.ok(all.some((endpoint) => endpoint.url === "http://127.0.0.1:4173"), "应列出本机回环地址");
  assert.ok(all.every((endpoint) => !/utun|tun\d|198\.1[89]\.|169\.254\./.test(`${endpoint.label} ${endpoint.url}`)),
    "VPN 隧道与保留网段不应出现在启动日志里");
  assert.deepEqual(reachableEndpoints(4173, "127.0.0.1"), [{ label: "监听", url: "http://127.0.0.1:4173" }]);
});

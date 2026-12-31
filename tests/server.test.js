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

test('reminder polls signal ledger changes and conditional log writes only reject conflicting records', async t=>{
  const {ledgerSignal,logSnapshot,changedLogs}=await import('../Web/ledger-activity.js');
  const {baseURL,store,server,directory}=await runningServer();
  t.after(async()=>{await store.close();await new Promise(resolve=>server.close(resolve));await rm(directory,{recursive:true,force:true});});
  const get=async path=>(await fetch(baseURL+path)).json();
  const edit=(method,snapshot,title)=>fetch(baseURL+'/api/log/device-a',{
    method,headers:{'content-type':'application/json'},body:JSON.stringify({expectedLog:snapshot,title})
  });
  const entry={kind:'expense',accountID:'cmb_debit',amount:8,title:'采购',occurredAt:'2026-12-10T08:00:00+08:00'};
  const {payload}=await postLog(baseURL,{...entry,id:'device-a'});
  const snapshot=logSnapshot(payload.logs.find(log=>log.id==='device-a'));
  const before=await get('/api/prompts?changes=1');
  assert.equal(before.activity.stamp,ledgerSignal(payload.logs).stamp);
  assert.equal((await get('/api/prompts')).activity,undefined);
  await postLog(baseURL,{...entry,id:'device-b'});
  const edited=await edit('PATCH',snapshot,'先修改');
  assert.equal(edited.status,200);
  const latest=await edited.json();
  const changes=changedLogs(payload.logs,latest.logs);
  assert.deepEqual(changes.map(row=>row.type).sort(),['added','edited']);
  const currentStamp=(await get('/api/prompts?changes=1')).activity;
  assert.equal(currentStamp.count,before.activity.count+1);
  assert.notEqual(currentStamp.stamp,before.activity.stamp);
  for (const method of ['PATCH','DELETE']) {
    const stale=await edit(method,snapshot,'过期修改');
    assert.equal(stale.status,409);
    assert.match((await stale.json()).error,/别处修改/);
  }
  const current=await get('/api/state');
  const item=current.logs.find(log=>log.id==='device-a');
  assert.equal(item.title,'先修改');
  assert.equal((await edit('PATCH',logSnapshot(item),'再次修改')).status,200);
  const next=await get('/api/prompts?changes=1');
  assert.equal(next.activity.count,currentStamp.count);
  assert.notEqual(next.activity.stamp,currentStamp.stamp);
  const final=await get('/api/state');
  const removed=await edit('DELETE',logSnapshot(final.logs.find(log=>log.id==='device-a')));
  assert.equal(removed.status,200);
  assert.deepEqual(changedLogs(final.logs,(await removed.json()).logs).map(row=>row.type),['removed']);
  assert.equal((await edit('PATCH',snapshot,'已删除')).status,409);
});

test("daily metrics endpoint merges weather and health per day without touching the ledger", async (t) => {
  const context = await runningServer();
  t.after(async () => {
    await context.store.close();
    await new Promise((resolve) => context.server.close(resolve));
    await rm(context.directory, { recursive: true, force: true });
  });
  const before = await fetch(`${context.baseURL}/api/state`).then((response) => response.json());
  const postMetrics = (metrics) => fetch(`${context.baseURL}/api/daily-metrics`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ metrics }),
  });

  let response = await postMetrics({ "2026-12-12": { tempHigh: 14.2, tempLow: 4.1 } });
  assert.equal(response.status, 200);
  let payload = await response.json();
  assert.deepEqual(payload.dailyMetrics["2026-12-12"], { tempHigh: 14.2, tempLow: 4.1 });

  // 第二次只写健康字段：温度不能被覆盖
  response = await postMetrics({ "2026-12-12": { steps: 6100, sleepMinutes: 330 } });
  payload = await response.json();
  assert.deepEqual(payload.dailyMetrics["2026-12-12"], { tempHigh: 14.2, tempLow: 4.1, steps: 6100, sleepMinutes: 330 });
  // 账本本身不受影响
  assert.equal(payload.logs.length, before.logs.length);
  assert.equal(payload.accounts.length, before.accounts.length);

  // 非法载荷（metrics 不是对象）被拒绝
  response = await postMetrics([]);
  assert.equal(response.status, 422);
});

test("mirror schedule runs in Shanghai time and catches up after downtime without replaying each missed day",async()=>{
  const {nextSyncAt,recordSync,syncDue,publicSync,scheduleTime}=await import('../server/storage-schedule.js');
  const before=Date.parse('2026-12-31T18:59:59Z');
  const due=nextSyncAt('03:00',before);
  assert.equal(due,'2026-12-31T19:00:00.000Z');
  assert.equal(nextSyncAt('03:00',Date.parse(due)),'2027-01-01T19:00:00.000Z');
  for(const invalid of ['3:00','25:00','23:60',null,'01:02:03'])assert.throws(()=>scheduleTime(invalid),/北京时间/);
  const sync={enabled:true,time:'03:00',nextAt:due,fingerprint:'internal',target:'internal'};
  assert.equal(syncDue(sync,before),false);
  assert.equal(syncDue(sync,before+1000),true);
  const later=Date.parse('2027-01-03T21:01:00Z');
  assert.equal(syncDue(sync,later),true);
  assert.equal(syncDue({...sync,enabled:false},later),false);
  const ok=recordSync(sync,{ok:true,kind:'scheduled'},later);
  assert.equal(ok.nextAt,'2027-01-04T19:00:00.000Z');
  assert.equal(syncDue(ok,later+30000),false);
  assert(!JSON.stringify(publicSync(ok)).includes('internal'));
});

test("mirror failure preserves the latest success, retries with backoff and limits history",async()=>{
  const {recordSync}=await import('../server/storage-schedule.js');
  let now=Date.parse('2026-12-31T19:00:00Z');
  let sync=recordSync({enabled:true,time:'03:00'},{ok:true,kind:'manual'},now);
  const last=sync.lastSuccessAt;
  for(let i=0;i<16;i++){
    sync=recordSync(sync,{ok:false,message:'未连接'},now);
    assert.equal(sync.lastSuccessAt,last);
    assert.equal(Date.parse(sync.nextAt)-now,[15,30,60][Math.min(i,2)]*60000);
    now=Date.parse(sync.nextAt);
  }
  assert.equal(sync.history.length,12);
  const retry=recordSync(sync,{ok:true},now);
  assert.equal(retry.failures,0);
  assert.equal(retry.lastError,null);
  assert.equal(recordSync({...sync,enabled:false},{ok:true},now).nextAt,null);
});

test("storage targets accept pasted server URLs but never embedded credentials or database paths",async()=>{
  const {normalizeMySQLConfig}=await import('../server/persistence.js');
  const values={host:'http://db.example.net:3307/',database:'erp',user:'tester'};
  const result=normalizeMySQLConfig(values);
  assert.equal(result.host,'db.example.net');
  assert.equal(result.port,3307);
  for(const host of ['http://name:password@db.example.net','https://example.net/erp','http://example.net:70000'])
    assert.throws(()=>normalizeMySQLConfig({...values,host}));
});

test("only an administrator can sync and a missing replica cannot be activated accidentally",async t=>{
  const dir=await mkdtemp(join(tmpdir(),'erp-storage-role-'));
  const app=await createApp({env:{ERP_DATA_FILE:join(dir,'state.json')},automation:false});
  t.after(async()=>{await new Promise(r=>app.close(r));await app.runtime.close();await rm(dir,{recursive:true,force:true});});
  await new Promise(r=>app.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+app.address().port+'/api/';
  const post=(path,body,cookie='')=>fetch(base+path,{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify(body)});
  const cookie=async username=>(await post('auth/register',{username,password:'only-for-tests-27'})).headers.get('set-cookie').split(';')[0];
  const admin=await cookie('admin_qa'),member=await cookie('member_qa');
  for(const endpoint of ['replicate','sync','schedule']){
    const path='admin/storage/'+endpoint;
    assert.equal((await post(path,{enabled:true},member)).status,403);
    assert.equal((await post(path,{enabled:true},admin)).ok,false);
  }
  assert.equal((await readdir(dir)).includes('storage-config.json'),false);
});

test('queued initial copy waits for credentials without exposing a password in the ledger or losing the daily plan',async t=>{
  const {createRuntimeFromEnv,readStorageSettings}=await import('../server/persistence.js');
  const {createStorageManager}=await import('../server/storage-migration.js');
  const {readFile,writeFile}=await import('node:fs/promises');
  const directory=await mkdtemp(join(tmpdir(),'erp-pending-'));
  const env={ERP_DATA_FILE:join(directory,'state.json'),ERP_MYSQL_CREDENTIAL_FILE:join(directory,'connection')};
  const mysql={host:'db.example.net',database:'erp',port:3306,user:'service',password:'private-test-key'};
  const runtime=await createRuntimeFromEnv(env);
  t.after(async()=>{await runtime.close();await rm(directory,{recursive:true,force:true});});
  await writeFile(env.ERP_MYSQL_CREDENTIAL_FILE,JSON.stringify(mysql));
  const storage=createStorageManager(runtime,env);
  const plan=await storage.queueInitial(mysql);
  assert.equal(plan.pending,true);
  assert.equal(plan.time,'03:00');
  assert.equal((await readStorageSettings(env)).mysql.password,mysql.password);
  await assert.rejects(storage.queueInitial(mysql),/已经有/);
  await writeFile(env.ERP_MYSQL_CREDENTIAL_FILE,JSON.stringify({...mysql,host:'other.invalid'}));
  await assert.rejects(storage.tick(),/凭据/);
  assert.equal(await storage.tick(),undefined);
  const info=await storage.info();
  assert.equal(info.backend,'json');
  assert.equal(info.sync.lastSuccessAt,null);
  assert.equal(info.sync.history[0].ok,false);
  assert.equal(info.mysql.hasPassword,false);
  assert(!JSON.stringify(info).includes(mysql.password));
  assert(!(await readFile(join(directory,'storage-config.json'),'utf8')).includes(mysql.password));
  await storage.schedule({enabled:false});
  assert.equal((await storage.info()).sync.nextAt,null);
});

test("ledger replacements accept large backups and reject concurrent changes, including resets",async t=>{
  const {baseURL,server,store,directory}=await runningServer();
  t.after(async()=>{await new Promise(resolve=>server.close(resolve));await store.close();await rm(directory,{recursive:true,force:true});});
  const current=await fetch(baseURL+'/api/state');
  const revision=current.headers.get('x-ledger-revision');
  assert.ok(revision);
  const headers={'content-type':'application/json','x-ledger-revision':revision};
  const state=await current.json();
  state.logs[0].memo='x'.repeat(2_200_000);
  const update=await fetch(baseURL+'/api/state',{method:'PUT',headers,body:JSON.stringify(state)});
  assert.equal(update.status,200);
  assert.equal((await update.json()).logs[0].memo.length,2_200_000);
  for (const [path,method] of [['state','PUT'],['reset','POST']]){
    const stale=await fetch(baseURL+'/api/'+path,{method,headers,body:method==='PUT'?JSON.stringify(state):undefined});
    assert.equal(stale.status,409);
  }
  const fresh=await fetch(baseURL+'/api/state');
  assert.notEqual(fresh.headers.get('x-ledger-revision'),revision);
  assert.equal((await fresh.json()).logs[0].memo.length,2_200_000);
});

test("recycle restores stored journal lines atomically with original IDs and refuses double credit",async t=>{
  const {baseURL,server,store,directory}=await runningServer();
  t.after(async()=>{await new Promise(resolve=>server.close(resolve));await store.close();await rm(directory,{recursive:true,force:true});});
  const {payload}=await postLog(baseURL,{id:'recycled',kind:'expense',accountID:'cmb_debit',title:'早饭',amount:12.56,transactionCategory:'餐饮',importKey:'fixture-restore'});
  const original=payload.logs.find(row=>row.id==='recycled');
  assert.equal((await fetch(baseURL+'/api/log/recycled',{method:'DELETE'})).status,200);
  const send=item=>fetch(baseURL+'/api/log/restore',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(item)});
  const restored=await send(original);
  assert.equal(restored.status,200);
  const body=await restored.json();
  assert.deepEqual(body.logs.find(row=>row.id==='recycled'),original);
  assert.equal(currentBalance(body,'cmb_debit'),currentBalance(payload,'cmb_debit'));
  for(const row of [original,{...original,id:'different'},{...original,id:'bad',importKey:'different',entries:[{accountID:'missing',monetaryDelta:-1}]}]) {
    assert.equal((await send(row)).status,422);
  }
});

test("static response honors gzip exclusions and conditional GET lists",async t=>{
  const c=await runningServer();
  t.after(async()=>{
    await c.store.close();
    await new Promise(resolve=>c.server.close(resolve));
    await rm(c.directory,{recursive:true,force:true});
  });
  const get=(path,headers={},method='GET')=>fetch(c.baseURL+path,{headers,method});
  const r=await get('/app.js?v=1',{'accept-encoding':'gzip;q=0, *;q=1'});
  assert.equal(r.status,200);
  assert.equal(r.headers.get('content-encoding'),null);
  const body=await r.arrayBuffer(), tag=r.headers.get('etag');
  const cached=await get('/app.js',{'if-none-match':'"older", '+tag.replace(/^W\//,'')});
  assert.equal(cached.status,304);
  assert.equal((await cached.arrayBuffer()).byteLength,0);
  assert.equal((await get('/app.js',{'if-none-match':'*'})).status,304);
  const head=await get('/app.js',{'accept-encoding':'identity'},'HEAD');
  assert.equal(Number(head.headers.get('content-length')),body.byteLength);
  assert.equal((await head.text()).length,0);
  assert.equal((await get('/unavailable-name.css')).status,404);
  assert.equal((await get('/bad%xx')).status,400);
  const home=await get('/');
  assert.equal(home.status,200);
  assert.match(home.headers.get('content-security-policy'),/worker-src/);
});

test('static cache coalesces misses, bounds bytes and never revives stale reads',async()=>{
  const {AssetCache}=await import('../server/asset-cache.js');
  const cache=new AssetCache({maxBytes:8,maxEntries:3});
  let calls=0;
  const load=async()=>{calls++;return Buffer.from('abc')};
  const requests=await Promise.all(Array.from({length:16},()=>cache.get('one','v1',load)));
  assert.equal(calls,1);
  assert(requests.every(r=>r.toString()==='abc'));
  await cache.get('two','v1',load);
  await cache.get('one','v1',load);
  await cache.get('three','v1',load);
  assert.equal(cache.bytes,6);
  await cache.get('one','v1',load);
  assert.equal(calls,3);
  await cache.get('two','v1',load);
  assert.equal(calls,4);
  await cache.get('big','v1',async()=>Buffer.alloc(20));
  assert.equal(cache.bytes,6);
  await assert.rejects(cache.get('retry','v1',async()=>{throw Error('missing')}),/missing/);
  assert.equal((await cache.get('retry','v1',load)).toString(),'abc');
  let release;
  const wait=new Promise(resolve=>{release=resolve});
  const old=cache.get('file','v1',()=>wait);
  await cache.get('file','v2',async()=>Buffer.from('new'));
  release(Buffer.from('old'));
  await old;
  assert.equal((await cache.get('file','v2',load)).toString(),'new');
  assert(cache.bytes<=8);
});

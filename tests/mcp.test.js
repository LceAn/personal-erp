import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server/index.js";

// MCP 是给 AI 助手的只读账本入口：全链路走 HTTP，和真实客户端一致。
async function runningServer() {
  const directory = await mkdtemp(join(tmpdir(), "personal-erp-mcp-"));
  const server = await createApp({ env: { ERP_DATA_FILE: join(directory, "state.json"), HOST: "127.0.0.1", PORT: "0" } });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { server, directory, baseURL: `http://127.0.0.1:${server.address().port}` };
}

async function closeServer(context) {
  await context.server.runtime.close();
  await new Promise((resolve) => context.server.close(resolve));
  await rm(context.directory, { recursive: true, force: true });
}

async function createUser(baseURL, username) {
  const register = await fetch(`${baseURL}/api/auth/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username, password: "pass-word-1", displayName: username }) });
  assert.equal(register.status, 200);
  return `erp_session=${register.headers.get("set-cookie").match(/erp_session=([^;]+)/)[1]}`;
}

async function createReadToken(baseURL, cookie) {
  const resp = await fetch(`${baseURL}/api/integrations/tokens`, { method: "POST", headers: { "content-type": "application/json", cookie }, body: JSON.stringify({ name: "MCP 测试令牌", scope: "read", days: 30 }) });
  assert.equal(resp.status, 201);
  const payload = await resp.json();
  assert.match(payload.token, /^erp_ingest_/);
  return payload.token;
}

async function mcpCall(baseURL, body, token) {
  const resp = await fetch(`${baseURL}/mcp`, { method: "POST", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
  return { status: resp.status, payload: await resp.json().catch(() => null) };
}

test("mcp endpoint speaks streamable http json-rpc with read-only token auth", async (t) => {
  const context = await runningServer();
  t.after(() => closeServer(context));
  const cookie = await createUser(context.baseURL, "mcp_admin");
  const token = await createReadToken(context.baseURL, cookie);

  // 未带令牌 / 错令牌 → 401
  const anonymous = await mcpCall(context.baseURL, { jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
  assert.equal(anonymous.status, 401);

  // initialize → 协议信息
  const init = await mcpCall(context.baseURL, { jsonrpc: "2.0", id: 1, method: "initialize", params: {} }, token);
  assert.equal(init.status, 200);
  assert.equal(init.payload.result.serverInfo.name, "personal-erp");
  assert.ok(init.payload.result.capabilities.tools);

  // 通知无需应答
  const notified = await fetch(`${context.baseURL}/mcp`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) });
  assert.equal(notified.status, 202);

  // tools/list → 全部只读工具
  const list = await mcpCall(context.baseURL, { jsonrpc: "2.0", id: 2, method: "tools/list" }, token);
  const names = list.payload.result.tools.map(tool => tool.name);
  assert.deepEqual(names.sort(), ["ask_ledger", "calendar_plans", "get_assistant_rules", "get_business_catalog", "get_business_record", "get_overview", "list_accounts", "list_business_records", "month_summary", "recent_logs", "search_logs"]);
  const rules=await mcpCall(context.baseURL,{jsonrpc:"2.0",id:13,method:"tools/call",params:{name:"get_assistant_rules",arguments:{}}},token);
  const ruleBook=JSON.parse(rules.payload.result.content[0].text);
  assert.equal(ruleBook.expenseClassification.mode,"first_match");
  assert.ok(ruleBook.builtIn.some(rule=>rule.id==="installment"));

  const ask=async text=>JSON.parse((await mcpCall(context.baseURL,{jsonrpc:"2.0",id:11,method:"tools/call",params:{name:"ask_ledger",arguments:{text,conversationId:"trip-check"}}},token)).payload.result.content[0].text);
  const trip=await ask("2026年11月21号和22号出去玩了，帮我算一下这趟开销");
  assert.equal(trip.status,"answered");
  assert.equal(trip.metrics[0].value,"¥0.00");
  assert.deepEqual(trip.source.days,["2026-11-21","2026-11-22"]);
  assert.equal((await ask("那22号呢")).source.from,"2026-11-22");
  assert.equal((await ask("午饭花了 100 元")).status,"permission_required");

  // tools/call → 总览返回数值
  const overview = await mcpCall(context.baseURL, { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "get_overview", arguments: {} } }, token);
  assert.equal(overview.payload.result.isError, undefined);
  const data = JSON.parse(overview.payload.result.content[0].text);
  assert.equal(typeof data.netWorth, "number");
  assert.equal(typeof data.accounts, "number");

  // tools/call → 未知工具报 -32602
  const unknown = await mcpCall(context.baseURL, { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "steal_money", arguments: {} } }, token);
  assert.equal(unknown.payload.error.code, -32602);
});

test("write tokens cannot query via mcp and read tokens cannot write", async (t) => {
  const context = await runningServer();
  t.after(() => closeServer(context));
  const cookie = await createUser(context.baseURL, "mcp_scope_admin");
  const read = await createReadToken(context.baseURL, cookie);
  // 建账户 + 写入令牌（绑卡）
  await fetch(`${context.baseURL}/api/record`, { method: "POST", headers: { "content-type": "application/json", cookie }, body: JSON.stringify({ recordType: "account", kind: "cash", name: "现金账户", openingBalance: 1000 }) });
  const state = await fetch(`${context.baseURL}/api/state`, { headers: { cookie } }).then(r => r.json());
  const accountID = state.accounts.find(a => a.name === "现金账户").id;
  const writeResp = await fetch(`${context.baseURL}/api/integrations/tokens`, { method: "POST", headers: { "content-type": "application/json", cookie }, body: JSON.stringify({ name: "写入令牌", scope: "expense", accountID, days: 30 }) });
  const write = (await writeResp.json()).token;

  // 写入令牌访问 MCP → 403（不是只读令牌）
  const wrongScope = await mcpCall(context.baseURL, { jsonrpc: "2.0", id: 1, method: "tools/list" }, write);
  assert.equal(wrongScope.status, 403);

  // 只读令牌写入交易 → 服务端按 scope 拒绝
  const ingest = await fetch(`${context.baseURL}/api/integrations/transactions`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${read}` }, body: JSON.stringify({ kind: "expense", amount: 1, accountID }) });
  assert.ok(ingest.status >= 400);
});

test("MCP capture has a separate scope and shares draft review with the web", async t=>{
  const context=await runningServer();
  t.after(()=>closeServer(context));
  const {baseURL,server}=context;
  const cookie=await createUser(baseURL,"mcp_capture_member");
  const headers={"content-type":"application/json",cookie};
  const user=server.runtime.users.find(row=>row.username==="mcp_capture_member");
  const store=await server.runtime.stateStoreFor(user);
  await store.update(state=>({...state,accounts:[...state.accounts,{id:"huabei",name:"花呗",kind:"creditCard",creditLimit:1000}]}));
  const auth=await fetch(baseURL+"/api/integrations/tokens",{method:"POST",headers,body:JSON.stringify({channel:"mcp",scope:"mcp-capture"})});
  assert.equal(auth.status,201);
  const {token,captureMode}=await auth.json();
  assert.equal(captureMode,"confirm");
  const call=(method,params,secret=token)=>mcpCall(baseURL,{jsonrpc:"2.0",id:1,method,params},secret);
  const {payload:{result:list}}=await call("tools/list",{});
  assert.deepEqual(list.tools.map(tool=>tool.name),["submit_transaction_message"]);
  assert.equal((await call("tools/call",{name:"list_accounts"})).payload.error.code,-32602);
  const input={name:"submit_transaction_message",arguments:{text:"支付宝花呗支付119会员买入uu远程vip",messageId:"mcp-purchase",messageAt:"2026-11-30T13:00:00+08:00"}};
  const read=await createReadToken(baseURL,cookie);
  assert.equal((await call("tools/call",input,read)).payload.error.code,-32602);
  const submit=async()=>JSON.parse((await call("tools/call",input)).payload.result.content[0].text);
  const draft=await submit();
  assert.equal(draft.status,"pending_confirmation");
  assert.equal(draft.preview.account,"花呗");
  assert.equal(draft.confirmationId,(await submit()).confirmationId);
  const confirm=await fetch(baseURL+"/api/integrations/message-log/"+draft.confirmationId,{method:"POST",headers,body:JSON.stringify({action:"confirm"})});
  assert.equal(confirm.status,200);
  const recorded=await confirm.json();
  assert.equal(recorded.status,"recorded");
  assert.equal((await submit()).id,recorded.id);
  const audit=await fetch(baseURL+"/api/integrations/message-log",{headers}).then(response=>response.json());
  assert.equal(audit.items[0].channel,"mcp");
});

test("mcp month summary and search reflect real ledger data", async (t) => {
  const context = await runningServer();
  t.after(() => closeServer(context));
  const cookie = await createUser(context.baseURL, "mcp_data_admin");
  const token = await createReadToken(context.baseURL, cookie);
  await fetch(`${context.baseURL}/api/record`, { method: "POST", headers: { "content-type": "application/json", cookie }, body: JSON.stringify({ recordType: "account", kind: "cash", name: "工资卡", openingBalance: 5000 }) });
  const state = await fetch(`${context.baseURL}/api/state`, { headers: { cookie } }).then(r => r.json());
  const accountID = state.accounts.find(a => a.name === "工资卡").id;
  await fetch(`${context.baseURL}/api/log`, { method: "POST", headers: { "content-type": "application/json", cookie }, body: JSON.stringify({ kind: "expense", amount: 66, accountID, title: "MCP 测试午餐", occurredAt: "2026-11-05T03:00:00Z", transactionCategory: "餐饮" }) });

  const summary = await mcpCall(context.baseURL, { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "month_summary", arguments: { month: "2026-11" } } }, token);
  const summaryData = JSON.parse(summary.payload.result.content[0].text);
  assert.equal(summaryData.month, "2026-11");
  assert.equal(summaryData.expense, 66);

  const search = await mcpCall(context.baseURL, { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "search_logs", arguments: { query: "午餐" } } }, token);
  const searchData = JSON.parse(search.payload.result.content[0].text);
  assert.equal(searchData.count, 1);
  assert.equal(searchData.logs[0].title, "MCP 测试午餐");
});

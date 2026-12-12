// MCP 与 REST 共用业务授权和账本动作，另支持专用的自然语言记账令牌。
// 传输采用 Streamable HTTP 的无状态形态：客户端 POST JSON-RPC，服务端直接回 JSON。
// 认证复用集成令牌体系，每个令牌只发现和执行该授权范围的工具。
import { totals, currentBalance, summarizeLogs, logDisplayAmount } from "../Web/model.js";
import { calendarMonth, calendarDate } from "../Web/calendar.js";
import { apiCatalogue, businessRecords, executeBusiness } from './business-api.js';
import { API_COMMANDS, API_RESOURCES, grantAllows } from '../Web/api-catalog.js';
import { assistantRulesSnapshot } from "../Web/assistant-rules.js";

const PROTOCOL_VERSION = "2025-06-18";
const jsonrpcError = (id, code, message) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });
const textContent = (value) => ({ content: [{ type: "text", text: JSON.stringify(value, null, 2) }] });

function ledgerTable(state) {
  return (state.accounts || []).map(account => ({
    name: account.name,
    kind: account.kind,
    currency: account.currency || "人民币",
    balance: Math.round((currentBalance(state, account.id) || 0) * 100) / 100,
    institution: account.institution || account.bankName || "",
  }));
}

function logRow(state, log) {
  const amount = logDisplayAmount(state, log);
  return {
    date: calendarDate(log.occurredAt),
    title: log.title || "",
    kind: log.kind,
    amount: amount === null ? null : Math.round(amount * 100) / 100,
    currency: state.accounts.find(a => a.id === log.accountID)?.currency || "人民币",
    category: log.transactionCategory || log.category || "",
    memo: log.memo || "",
  };
}

// 工具清单：全部只读；描述写给 AI 看，口径与页面一致。
export const MCP_TOOLS = [
  {
    name:'list_business_records',
    description:'按资源分页读取业务档案。支持兴趣及次卡、旅行、实物、虚拟资产、车辆、游戏和其他已登记视图。',
    inputSchema:{type:'object',required:['resource'],additionalProperties:false,properties:{
      resource:{type:'string',enum:[...API_RESOURCES.keys()]},limit:{type:'integer',minimum:1,maximum:100},offset:{type:'integer',minimum:0},
    }},
    run:businessRecords,
  },
  {
    name:"get_assistant_rules",
    description:"读取工作台使用的记账、查询口径和当前账本的支出分类关键词。按 priority 从小到大检查，命中第一条即使用。",
    inputSchema:{type:"object",properties:{},additionalProperties:false},
    run:assistantRulesSnapshot,
  },
  {
    name: "get_overview",
    description: "获取账本总览：净资产、总资产、总负债、可动用资金与账户数量（人民币口径）。",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    run: (state) => {
      const summary = totals(state);
      return {
        netWorth: Math.round(summary.trueNetWorth * 100) / 100,
        totalAssets: Math.round((summary.liquidAssets + summary.restrictedAssets + summary.fixedAssets) * 100) / 100,
        totalLiabilities: Math.round(summary.totalLiabilities * 100) / 100,
        liquidAssets: Math.round(summary.liquidAssets * 100) / 100,
        restrictedAssets: Math.round(summary.restrictedAssets * 100) / 100,
        fixedAssets: Math.round(summary.fixedAssets * 100) / 100,
        accounts: (state.accounts || []).length,
        logs: (state.logs || []).length,
      };
    },
  },
  {
    name: "list_accounts",
    description: "列出全部账户与当前余额（含现金、受限资产、负债与信用卡）。",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    run: ledgerTable,
  },
  {
    name: "recent_logs",
    description: "获取最近的收支日志（默认 20 条，最新优先）。可按类型过滤：expense / income / transfer 等。",
    inputSchema: { type: "object", properties: { limit: { type: "integer", minimum: 1, maximum: 100, description: "返回条数，默认 20" }, kind: { type: "string", description: "日志类型过滤" } }, additionalProperties: false },
    run: (state, args) => {
      const limit = Math.min(100, Math.max(1, Number(args?.limit) || 20));
      const rows = (state.logs || []).filter(log => !args?.kind || log.kind === args.kind).slice(0, limit);
      return { count: rows.length, logs: rows.map(log => logRow(state, log)) };
    },
  },
  {
    name: "month_summary",
    description: "按月汇总收支：收入、支出、结余与流水笔数（北京时间口径，转账还款不计入消费）。",
    inputSchema: { type: "object", properties: { month: { type: "string", pattern: "^\\d{4}-(0[1-9]|1[0-2])$", description: "月份 YYYY-MM，默认本月" } }, additionalProperties: false },
    run: (state, args, reference) => {
      const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(String(args?.month || "")) ? args.month : calendarDate(reference).slice(0, 7);
      const logs = (state.logs || []).filter(log => calendarDate(log.occurredAt).startsWith(month));
      const summary = summarizeLogs(state, logs);
      const budget = (state.monthlyBudgets || []).find(row => row.month === month) || null;
      return { month, income: summary.income, expense: summary.expense, net: summary.net, logCount: summary.logCount, budget: budget ? { totalBudget: budget.totalBudget ?? null, savingsGoal: budget.savingsGoal ?? null } : null };
    },
  },
  {
    name: "search_logs",
    description: "按关键词搜索日志（标题 / 备注 / 分类），返回最新优先的匹配结果。",
    inputSchema: { type: "object", properties: { query: { type: "string", description: "关键词" }, limit: { type: "integer", minimum: 1, maximum: 50, description: "返回条数，默认 20" } }, required: ["query"], additionalProperties: false },
    run: (state, args) => {
      const keyword = String(args?.query || "").trim().toLowerCase();
      if (!keyword) throw Object.assign(new Error("关键词不能为空"), { statusCode: 400 });
      const limit = Math.min(50, Math.max(1, Number(args?.limit) || 20));
      const rows = (state.logs || []).filter(log => [log.title, log.memo, log.transactionCategory, log.category, log.counterparty].join(" ").toLowerCase().includes(keyword)).slice(0, limit);
      return { query: keyword, count: rows.length, logs: rows.map(log => logRow(state, log)) };
    },
  },
  {
    name: "calendar_plans",
    description: "获取某个月的日历待办与预计：周期收支、信用卡还款、会员续费、保险续保与证件到期（只读计划，不代表已记账）。",
    inputSchema: { type: "object", properties: { month: { type: "string", pattern: "^\\d{4}-(0[1-9]|1[0-2])$", description: "月份 YYYY-MM，默认本月" } }, additionalProperties: false },
    run: (state, args, reference) => {
      const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(String(args?.month || "")) ? args.month : calendarDate(reference).slice(0, 7);
      const report = calendarMonth(state, month, reference);
      return { month, plans: report.plans.map(plan => ({ day: plan.day, title: plan.title, label: plan.label, amount: plan.amount ?? null, direction: plan.direction ?? null, overdue: Boolean(plan.overdue), note: plan.note })) };
    },
  },
];

const recordID={type:'string',minLength:1,maxLength:80};
const fields={type:'object',description:'业务表单字段。保存时包含稳定的 id；使用 get_business_catalog 获取示例。'};
const choices=(action)=>({type:'string',enum:[...API_RESOURCES.values()].filter(row=>row.actions.includes(action)).map(row=>row.id)});
function businessTool(name,description,permission,properties,run,required=Object.keys(properties)) {
  return {name,description,permission,run,inputSchema:{type:'object',additionalProperties:false,properties,required},
    annotations:{readOnlyHint:permission==='read',destructiveHint:permission==='manage',openWorldHint:false}};
}
const businessTools=[
  businessTool('get_business_catalog','查看资源、授权动作、业务命令和请求示例。可传 resource 仅查看指定资源。','read',{resource:choices('read')},(store,scope,args)=>apiCatalogue(scope,args.resource),[]),
  businessTool('get_business_record','按资源名和记录 id 读取一条档案。','read',{resource:choices('read'),id:recordID},
    (store,scope,{resource,id})=>executeBusiness(store,scope,{action:'read',resource,id})),
  businessTool('save_business_record','新增流水，或按固定 id 保存业务档案。沿用账本的校验与关联规则。','write',{resource:choices('save'),data:fields},
    (store,scope,{resource,data})=>executeBusiness(store,scope,{action:'save',resource,input:data})),
  businessTool('edit_transaction','修改流水的标题、日期、分类、标签及关联兴趣等描述字段。','write',{id:recordID,changes:{type:'object'}},
    (store,scope,{id,changes})=>executeBusiness(store,scope,{action:'edit',resource:'transactions',id,input:changes})),
  businessTool('run_business_command','执行目录中的业务动作，例如次卡核销、实物估值或旅行费用关联。','write',{command:{type:'string',enum:API_COMMANDS.map(row=>row.id)},data:fields},
    (store,scope,{command,data})=>executeBusiness(store,scope,{action:'command',resource:command,input:data})),
  businessTool('manage_business_record','按目录归档、恢复或删除记录。删除可能不可撤销。','manage',{
    resource:{type:'string',enum:[...API_RESOURCES.values()].filter(row=>row.actions.some(a=>['delete','archive','restore'].includes(a))).map(row=>row.id)},
    id:recordID,action:{type:'string',enum:['archive','restore','delete']}},
    (store,scope,{resource,id,action})=>executeBusiness(store,scope,{resource,id,action})),
];
const assistantTool={
  name:"ask_ledger",
  description:"用自然语言查已有账本，包括指定日期的出行开销、支出分类、流水、余额、预算和待办。提供同一个 conversationId 可继续追问。仅查询。",
  inputSchema:{type:"object",additionalProperties:false,required:["text"],properties:{
    text:{type:"string",minLength:1,maxLength:360},
    conversationId:{type:"string",minLength:1,maxLength:180},
  }},
  annotations:{readOnlyHint:true,openWorldHint:true},
};
const captureTool = {
  name: "submit_transaction_message",
  description: "提交用户明确报告的一笔已发生人民币收入或支出。复用财务助手解析、账户匹配、重复检查和审计。返回已入账、待用户确认或需要补充。重试必须保留相同的 messageId 和 messageAt。",
  inputSchema: {type:"object",additionalProperties:false,required:["text","messageId","messageAt"],properties:{
    text:{type:"string",minLength:1,maxLength:240,description:"用户报告交易的原话"},
    messageId:{type:"string",minLength:1,maxLength:180,description:"同一事件固定的唯一标识"},
    messageAt:{type:"string",format:"date-time",description:"带时区的原始消息时间"},
  }},
  annotations:{readOnlyHint:false,destructiveHint:false,idempotentHint:true,openWorldHint:true},
};

function enabledTools(scope) {
  if(scope==='mcp-capture')return [captureTool];
  if(!grantAllows(scope,'read'))return [];
  return [assistantTool,...MCP_TOOLS,...businessTools.filter(tool=>grantAllows(scope,tool.permission)),
    ...(grantAllows(scope,'write')?[captureTool]:[])];
}
export function mcpToolManifest(scope) {
  return enabledTools(scope).map(({name,description,inputSchema,annotations})=>({name,description,inputSchema,
    annotations:annotations||{readOnlyHint:true,openWorldHint:false}}));
}

async function readBody(request, limit = 256 * 1024) {
  let size = 0;
  const chunks = [];
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) throw Object.assign(new Error("请求体过大"), { statusCode: 413 });
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}

export async function handleMCP({ runtime, integrations, chatCapture, financeAssistant, ingestLimiter }, request, response) {
  const reply = (payload, status = 200) => {
    const body = JSON.stringify(payload);
    response.writeHead(status, {
      "content-type": "application/json",
      "cache-control": "no-store",
      "access-control-allow-origin": "*",
    });
    response.end(body);
  };
  // MCP 客户端（网页形态）可能先发预检。
  if (request.method === "OPTIONS") {
    response.writeHead(204, {
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "POST, OPTIONS",
      "access-control-allow-headers": "content-type, authorization, mcp-session-id",
      "access-control-max-age": "86400",
    });
    response.end();
    return;
  }
  if (request.method !== "POST") return reply(jsonrpcError(null, -32601, "仅支持 POST（Streamable HTTP）"), 405);

  let user,token;
  const bearer = /^Bearer (.+)$/.exec(request.headers.authorization || "");
  const authorize = () => integrations.verify(bearer?.[1]);
  try {
    ({row:token,user}=await authorize());
    if(!grantAllows(token.scope,'read')&&!(token.scope==="mcp-capture"&&token.channel==="mcp"))return reply(jsonrpcError(null,-32000,"此令牌未获 MCP 授权"),403);
  } catch (error) {
    return reply(jsonrpcError(null, -32000, error.message || "认证失败"), error.statusCode || 401);
  }

  let message;
  try { message = await readBody(request); }
  catch (error) { return reply(jsonrpcError(null, -32700, "请求体不是有效 JSON"), 400); }

  // 通知类消息无需应答（例如 initialized）。
  if (message && message.method && message.id === undefined && message.method.startsWith("notifications/")) {
    response.writeHead(202, { "access-control-allow-origin": "*" });
    response.end();
    return;
  }

  const { method, id, params } = message || {};
  const enabled=enabledTools(token.scope);
  try {
    if (method === "initialize") {
      return reply({ jsonrpc: "2.0", id, result: { protocolVersion: PROTOCOL_VERSION, capabilities: { tools: { listChanged: false } }, serverInfo: { name: "personal-erp", version: "1.2.0", title:"家底册 · 业务工作台" } } });
    }
    if (method === "ping") return reply({ jsonrpc: "2.0", id, result: {} });
    if (method === "tools/list") {
      return reply({ jsonrpc: "2.0", id, result: { tools:mcpToolManifest(token.scope) } });
    }
    if (method === "tools/call") {
      const name = String(params?.name || "");
      const tool=enabled.find(entry=>entry.name===name);
      if (!tool) return reply(jsonrpcError(id, -32602, `未知工具：${name}`));
      const store = await runtime.stateStoreFor(user);
      let result;
      try {
        const args=params?.arguments||{};
        if(!ingestLimiter.check('mcp-tools:'+user.id))throw Error('请求过于频繁，请稍后再试');
        if(tool.permission){
          const schema=tool.inputSchema;
          if(typeof args!=='object'||Array.isArray(args)||Object.keys(args).some(k=>!Object.hasOwn(schema.properties,k)) ||
             schema.required.some(k=>!Object.hasOwn(args,k)) || Object.keys(args).some(k=>typeof args[k]!==schema.properties[k].type || args[k]===null ||
               Array.isArray(args[k]) || (schema.properties[k].enum && !schema.properties[k].enum.includes(args[k])) ||
               (schema.properties[k]===recordID && (!args[k].trim() || args[k].length>recordID.maxLength))))throw Error('请按工具描述提供有效的参数');
          result=await tool.run(store,token.scope,args);
          if(tool.permission!=='read')await runtime.audit('business_api_write',{username:user.username,detail:['MCP',token.id,tool.name,args.resource||args.command||'transactions',args.action||''].join(' ').trim()});
        }else if(tool===captureTool){
          if(!ingestLimiter.check("mcp:"+user.id))throw Error("请求过于频繁，请稍后再试");
          const {text,messageId,messageAt}=params?.arguments||{};
          if(typeof text!=="string"||!text.trim()||text.length>240)throw Error("请提交一条 1 至 240 字的消息");
          const actor={...token,channel:"mcp",scope:"income-expense",accountMode:"auto",captureMode:token.captureMode||"confirm",senderId:token.id};
          result=await chatCapture.handle({text:text.trim(),messageId,messageAt,action:"capture",channel:"mcp",conversationId:token.id,senderId:token.id,chatType:"private"},actor,store,authorize);
        }else if(tool===assistantTool){
          if(!ingestLimiter.check("mcp-read:"+token.id))throw Error("请求过于频繁，请稍后再试");
          const {text,conversationId='default'}=params?.arguments||{};
          const actor={...token,channel:"mcp",scope:"chat-read",senderId:token.id,assistantRead:true};
          result=await financeAssistant.handle({text,conversationId,messageAt:new Date().toISOString(),channel:"mcp",senderId:token.id,chatType:"private"},actor,store,authorize);
        }else result=tool.run(await store.load(),params?.arguments||{},new Date());
      }
      catch (error) { return reply({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text: `工具执行失败：${error.message}` }], isError: true } }); }
      return reply({ jsonrpc: "2.0", id, result: textContent(result) });
    }
    return reply(jsonrpcError(id, -32601, `不支持的方法：${method || "(缺失)"}`));
  } catch (error) {
    return reply(jsonrpcError(id, -32603, error.message || "服务端内部错误"), 500);
  }
}

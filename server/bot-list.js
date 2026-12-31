import {pluginJSON, trustedOrigins} from './plugin-http.js';
import {randomUUID} from 'node:crypto';
import {bomStatuses, minimumStock, partKey, planPurchases} from '../Web/bot-list-model.js';

function fail(statusCode, message) {
  throw Object.assign(new Error(message), {statusCode});
}
const conflict = () => fail(409, '库存已在其他设备更新，请刷新后再核对。');
const uid = prefix => prefix + '_' + randomUUID();
const field = (value, required = false) => {
  if (typeof value !== 'string' && value != null) fail(422, '请填写文本');
  const text = (value || '').trim();
  if (required && !text) fail(422, '请填写必填项');
  if (text.length > 500) fail(422, '文本不能超过 500 个字');
  return text;
};
function quantity(value) {
  if (!Number.isSafeInteger(value) || value < 1) fail(422, '数量必须是正整数');
  return value;
}
function find(rows, id) {
  const row = rows.find(item => item.id === id);
  if (!row) fail(422, '找不到对应的库存或项目，请刷新后核对');
  return row;
}

function move(data, item, delta, type, note, extra = {}) {
  const previousQty = item.quantity;
  const newQty = previousQty + delta;
  if (newQty < 0 || !Number.isSafeInteger(newQty)) fail(422, '可用库存不足或数量超出范围');
  item.quantity = newQty;
  if (item.fromPack) item.consumed = item.origQty - newQty;
  const id = uid('m');
  data.movements.push({
    id, itemId:item.id, itemName:item.name, unit:item.unit || '个', type,
    quantity:Math.abs(delta), previousQty, newQty, note, createdAt:new Date().toISOString(), ...extra,
  });
  return id;
}

// The client sends a single command. Never accept a replacement inventory,
// movement history, target URL or force flag from a browser.
export function applyBotCommand(current, input) {
  if (!input || input.revision !== current.revision) conflict();
  if (current.degraded || current.source !== 'main') fail(409, 'BOT_list 正在使用回退数据，已暂停写入。');
  const data = structuredClone(current);
  const {action, itemId, projectId, bomId} = input;
  const spec = () => {
    const name = field(input.name, true);
    return {name, model:field(input.model) || name, category:field(input.category) || '其他',
      package:field(input.package), note:field(input.note)};
  };
  if (action === 'restock' || action === 'consume') {
    const count = quantity(input.quantity);
    move(data, find(data.inventory, itemId), action === 'consume' ? -count : count, action, field(input.note));
  } else if (action === 'addItem' || action === 'editItem') {
    const item = action === 'addItem' ? {id:uid('i'), unit:field(input.unit) || '个', quantity:0, tags:['在用']}
      : find(data.inventory, itemId);
    Object.assign(item, spec(), {location:field(input.location)});
    if (!item.fromPack) {
      if (!Number.isFinite(input.unitPrice) || input.unitPrice < 0) fail(422, '请输入非负单价');
      item.unitPrice = input.unitPrice;
    }
    for (const name of ['minStock','targetStock']) {
      if (input[name] == null) delete item[name];
      else if (!Number.isSafeInteger(input[name]) || input[name] < 0) fail(422, '库存设置须为非负整数');
      else item[name] = input[name];
    }
    if (item.targetStock != null && item.targetStock <= minimumStock(item)) fail(422, '目标库存必须高于补货线');
    if (action === 'addItem') {
      data.inventory.push(item);
      if (input.quantity !== 0) move(data, item, quantity(input.quantity), 'restock', '初次入库');
    }
  } else if (action === 'reverse') {
    const row = find(data.movements, input.movementId);
    if (!['consume','restock'].includes(row.type) || row.allocationId || row.sourceBomId || row.orphaned ||
      data.movements.some(m => m.reversalOf === row.id)) fail(422, '无法撤销此记录，请检查是否已冲销或属于项目领用');
    const amount = quantity(row.quantity);
    move(data, find(data.inventory, row.itemId), row.type === 'consume' ? amount : -amount,
      'reversal', row.type === 'consume' ? '撤销领用' : '撤销入库', {reversalOf:row.id});
  } else if (action === 'addProject') {
    data.projects.push({id:uid('p'), name:field(input.name, true), description:field(input.description), spent:0, estimated:'', bom:[]});
  } else if (action === 'addPart') {
    const project = find(data.projects, projectId);
    const refDes = field(input.refDes, true);
    if (project.bom.some(row => partKey(row.refDes) === partKey(refDes))) fail(422, '项目中已有这个位号');
    project.bom.push({...spec(), id:uid('b'), refDes, quantity:quantity(input.quantity), status:'待购'});
  } else if (['allocate', 'return', 'status'].includes(action)) {
    const project = find(data.projects, projectId);
    const part = find(project.bom, bomId);
    const source = {sourceProjectId:project.id, sourceProjectName:project.name, sourceBomId:part.id, sourceBomRef:part.refDes};
    if (action === 'return') {
      const allocation = part.allocation;
      if (!allocation?.lines?.length || allocation.lines.reduce((sum, line) => sum + quantity(line.quantity), 0) !== part.quantity)
        fail(422, '无法核对原领用记录');
      for (const line of allocation.lines) {
        const original = find(data.movements, line.movementId);
        if (original.itemId !== line.itemId || original.type !== 'consume' || original.quantity !== line.quantity ||
          original.allocationId !== allocation.id || data.movements.some(row => row.reversalOf === line.movementId))
          fail(422, '领用记录不一致或已退回');
        move(data, find(data.inventory, line.itemId), line.quantity, 'reversal', '退回 BOM ' + part.refDes,
          {...source, allocationId:allocation.id, reversalOf:line.movementId});
      }
      part.status = allocation.statusBefore || '待购';
      delete part.allocation;
    } else if (part.allocation) {
      fail(422, '请先退回领用的库存');
    } else if (action === 'status') {
      if (!bomStatuses.includes(input.status)) fail(422, '未知的 BOM 状态');
      if (input.status !== '排除') quantity(part.quantity);
      part.status = input.status;
    } else {
      const match = planPurchases(data).find(row => row.part === part);
      if (!match || match.missing || !match.lines.length) fail(422, '无法从库存完整领用');
      const id = uid('a');
      const lines = match.lines.map(({itemId, itemName, quantity}) => ({
        itemId, itemName, quantity, movementId:move(data, find(data.inventory, itemId), -quantity, 'consume',
          'BOM ' + part.refDes, {...source, allocationId:id, sourceStatusBefore:part.status}),
      }));
      part.allocation = {id, lines, createdAt:new Date().toISOString(), statusBefore:part.status};
      part.status = '已有';
    }
  } else fail(422, '不支持的库存操作');
  return data;
}

function botOrigin(request, env) {
  if (env.ERP_BOTLIST_URL === 'off') fail(403, '服务器已停用 BOT_list。');
  if (!env.ERP_BOTLIST_URL) {
    // The convenience default is restricted to an admin using the local app.
    const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(request.socket.remoteAddress);
    if (!local || !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(request.headers.host) ||
      request.headers.forwarded || request.headers['x-forwarded-for'] || request.headers['x-forwarded-host'])
      fail(403, '远程使用时，请先在家底册服务器设置 ERP_BOTLIST_URL。');
    return 'http://127.0.0.1:8000';
  }
  const target = URL.parse(env.ERP_BOTLIST_URL);
  if (!target || !['http:', 'https:'].includes(target.protocol) || target.username || target.password ||
    target.pathname !== '/' || target.search || target.hash) fail(503, '请检查 ERP_BOTLIST_URL，只填写服务根地址。');
  return target.origin;
}

function validateRows(rows, check) {
  const ids = new Set();
  if (!Array.isArray(rows)) return false;
  for (const row of rows) {
    if (!row || typeof row.id !== 'string' || !row.id || ids.has(row.id) || !check(row)) return false;
    ids.add(row.id);
  }
  return true;
}

export async function botListRequest(request, user, env, parse, config = {}) {
  if (user.role !== 'admin') fail(403, '仅管理员可以连接 BOT_list。');
  if (!['GET', 'POST'].includes(request.method)) fail(405, '不支持该请求方法');
  if (env.ERP_BOTLIST_URL === 'off' || config.enabled === false) fail(403,'BOT_list 已停用。');
  const origin = config.url || botOrigin(request, env);
  const token = config.url ? config.token : env.ERP_BOTLIST_TOKEN;
  const trusted = trustedOrigins(env);
  if (!config.url) trusted.push(origin);
  else if (!env.ERP_BOTLIST_URL && origin === 'http://127.0.0.1:8000') trusted.push(botOrigin(request,env));
  const exchange = data => pluginJSON(origin + '/api/data',{trusted, token, data, method:data ? 'POST' : 'GET'});
  const write = request.method === 'POST';
  if (write && (user.sharedRole === 'read' || config.readOnly)) fail(403, '当前库存只读');
  const command = write ? await parse(request, 16 * 1024) : null;
  if (write && (command?.connection || '') !== (config.connection || '')) fail(409,'库存连接已更换，请刷新后重新核对。');
  const current = await exchange();
  const {revision, inventory, projects, movements, schema_version, source, degraded} = current || {};
  if (schema_version !== 1 || !Number.isSafeInteger(revision) || revision < 1 ||
    !validateRows(inventory, i => Number.isSafeInteger(i.quantity) && i.quantity >= 0 && (!i.tags || Array.isArray(i.tags))) ||
    !validateRows(projects, p => validateRows(p.bom, b => Number.isSafeInteger(b.quantity) && b.quantity >= (b.status === '排除' ? 0 : 1))) ||
    !Array.isArray(movements) || movements.some(m => !m || typeof m !== 'object'))
    fail(502, 'BOT_list 数据格式不兼容，请检查库存和项目明细。');
  const data = {inventory, projects, movements, revision, schema_version, source, degraded:!!degraded || source !== 'main'};
  if (config.connection) data.connection = config.connection;
  if (config.readOnly) data.readOnly = true;
  if (!write) return data;

  const next = applyBotCommand(data, command);
  const result = await exchange({
    base_revision:revision, inventory:next.inventory, projects:next.projects, movements:next.movements,
  });
  if (result?.ok !== true || result.revision !== revision + 1) fail(502, '无法确认保存结果，请刷新库存再核对。');
  return {...next, revision:result.revision};
}

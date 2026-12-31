// BOT_list schema v1. A pending BOM line reserves available batches only once,
// in project / line order. These are suggestions until the user confirms.
export const bomStatuses = ['待购', '已有', '已购', '排除'];
export const partKey = value => String(value ?? '').normalize('NFKC').trim().toLowerCase();
const modelKey = item => partKey(item.model || item.name);
const packageKey = item => partKey(item.package).replace(/^-$/, '');

export function planPurchases({inventory, projects}) {
  const batches = new Map();
  for (const item of inventory) {
    if (!item.quantity || item.tags?.includes('停产')) continue;
    const key = modelKey(item);
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push({item, left:item.quantity});
  }
  const plan = [];
  for (const project of projects) for (const part of project.bom) {
    if (part.status !== '待购' || part.allocation) continue;
    let missing = part.quantity;
    const lines = [];
    for (const batch of batches.get(modelKey(part)) || []) {
      const {item, left} = batch;
      if (!left || packageKey(item) !== packageKey(part)) continue;
      const quantity = Math.min(missing, left);
      lines.push({itemId:item.id, itemName:item.name, location:item.location, quantity});
      batch.left -= quantity;
      missing -= quantity;
      if (!missing) break;
    }
    plan.push({project, part, lines, missing});
  }
  return plan;
}

export const minimumStock = item => item.minStock ?? (item.fromPack || item.tags?.includes('低库存') ? 5 : 0);

export function restockNeeded(item) {
  if (item.tags?.some(tag => ['停产', '闲置'].includes(tag))) return 0;
  const min = minimumStock(item);
  if (item.quantity > min) return 0;
  return Math.max(min + 1, item.targetStock ?? 0) - item.quantity;
}

export function stockValue(item) {
  const total = item.origQty * item.packSpecCount;
  const price = item.fromPack && total > 0 ? item.packPrice / total : item.unitPrice;
  return item.quantity * (Number(price) || 0);
}

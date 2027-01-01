// Only compare fields that describe the transaction. Projection order must be
// stable across JSON and MySQL, which may store object keys in a different order.
export function logSnapshot(row) {
  if (!row) return '';
  return JSON.stringify([
    row.id,row.kind,row.occurredAt,row.title,row.category,row.memo,row.counterparty,row.tags,
    row.hobbyID,row.hobbyCostType,row.tripID,row.commitmentID,row.recurrencePeriod,row.refundOfID,
    row.mealCardID,row.mealDepositDelta,row.mealPending,row.purchaseAutomation?.profileID,row.purchaseAutomation?.kind,row.cardInstallmentTerms ?? row.installmentTerms,
    ...(row.paymentSourceRevision?[[row.paymentSourceRevision,row.importKey,row.statementReceipt?.batchID]]:[]),
    ...(row.renewalReceipt?[[row.renewalReceipt.memberID??[row.renewalReceipt.sourceType,row.renewalReceipt.sourceID],row.renewalReceipt.day,row.renewalReceipt.mode,row.renewalReceipt.refund,row.renewalReceipt.basis]]:[]),
    row.entries.map(line=>[line.id,line.accountID,line.benefitID,line.monetaryDelta,line.quantityDelta,line.note])
  ]);
}

// This lightweight checksum is only a hint for the reminder poll. Concurrency
// checks use the exact snapshot under the store's write lock, never this hint.
const signals = new WeakMap();
export function ledgerSignal(logs) {
  if (signals.has(logs)) return signals.get(logs);
  let hash = 2166136261;
  for (const row of logs) {
    const text = logSnapshot(row);
    for (let i=0; i<text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i),16777619);
  }
  const signal = {count:logs.length, stamp:(hash>>>0).toString(36)};
  signals.set(logs,signal);
  return signal;
}

export function changedLogs(previous, current) {
  const old = new Map(previous.map(row=>[row.id,row]));
  const changes = [];
  for (const row of current) {
    const before = old.get(row.id);
    if (!before) changes.push({type:'added',row});
    else if (logSnapshot(row)!==logSnapshot(before)) changes.push({type:'edited',row});
    old.delete(row.id);
  }
  for (const row of old.values()) changes.push({type:'removed',row});
  return changes;
}

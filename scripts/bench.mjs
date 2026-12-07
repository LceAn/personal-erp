#!/usr/bin/env node
// 性能基准：大账本下核心投影与写入耗时。运行：node scripts/bench.mjs
import { seededState, applyLog, totals, cashFlowSeries, monthlyStats, creditCardSnapshots } from "../Web/model.js";
const state = seededState();
for (let i = 0; i < 20000; i++) {
  const month = String((i % 12) + 1).padStart(2, "0");
  state.logs.push({ id: `bench-${i}`, kind: i % 3 === 2 ? "transfer" : "expense", title: `b${i}`, memo: "", tags: [], category: "餐饮", counterparty: "x", monthKey: `2026-${month}`, occurredAt: `2026-${month}-${String((i % 27) + 1).padStart(2, "0")}T09:00:00.000Z`, entries: i % 3 === 2 ? [{ id: `t${i}`, accountID: "cmb_debit", monetaryDelta: -50 }, { id: `t${i}b`, accountID: "alipay", monetaryDelta: 50 }] : [{ id: `e${i}`, accountID: "cmb_credit_main", monetaryDelta: 25 }] });
}
const t0 = performance.now();
totals(state); cashFlowSeries(state, new Date(), 6); creditCardSnapshots(state);
const t1 = performance.now();
monthlyStats(state, new Date(2026, 5, 15));
const t2 = performance.now();
console.log(`全套投影首次: ${(t1 - t0).toFixed(1)} ms | 单月统计: ${(t2 - t1).toFixed(2)} ms`);

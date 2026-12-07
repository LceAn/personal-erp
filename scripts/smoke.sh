#!/usr/bin/env bash
# 冒烟测试：对运行中的服务器跑注册→记账→快照→管理流程（默认 127.0.0.1:4173）。
# 用法：bash scripts/smoke.sh [baseURL]
set -euo pipefail
BASE="${1:-http://127.0.0.1:4173}"
JAR="$(mktemp)"
trap 'rm -f "$JAR"' EXIT

RAND="$(date +%s)"
USER="smoke-$RAND"

REG_CODE=$(curl -s -o /dev/null -w "%{http_code}" -c "$JAR" -X POST "$BASE/api/auth/register" \
  -H "content-type: application/json" \
  -d "{\"username\":\"$USER\",\"password\":\"smoke-pass-123\"}")
echo "注册: $REG_CODE"
[ "$REG_CODE" = "200" ] || exit 1

LOG_CODE=$(curl -s -o /dev/null -w "%{http_code}" -b "$JAR" -X POST "$BASE/api/log" \
  -H "content-type: application/json" \
  -d "{\"kind\":\"expense\",\"amount\":12.5,\"accountID\":\"cmb_debit\",\"title\":\"冒烟测试\"}")
echo "记账: $LOG_CODE"
[ "$LOG_CODE" = "200" ] || exit 1

SNAP_CODE=$(curl -s -o /dev/null -w "%{http_code}" -b "$JAR" "$BASE/api/snapshot/daily")
echo "快照: $SNAP_CODE"
[ "$SNAP_CODE" = "200" ] || exit 1

ANON_CODE=$(curl -s -o /dev/null -w "%{http_code}" "$BASE/api/state")
echo "匿名访问（应 401）: $ANON_CODE"
[ "$ANON_CODE" = "401" ] || exit 1

echo "冒烟通过 ✅"

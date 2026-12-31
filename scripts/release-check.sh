#!/usr/bin/env bash
# 发布前一键体检：Web/Server 测试 + 冒烟 + 浏览器探针。
# 用法：bash scripts/release-check.sh [--quick 跳过探针]
#   npm run release:check
set -euo pipefail
cd "$(dirname "$0")/.."
QUICK="${1:-}"

echo "== 1/3 Web + Server 测试 =="
npm run test:all
npm run test:ui

echo "== 2/3 冒烟 =="
node scripts/run-probes.mjs --smoke-only

echo "== 3/3 探针 =="
if [ "$QUICK" != "--quick" ]; then
  npm run probe
else
  echo "  （--quick 跳过）"
fi

echo "发布体检通过 ✅"

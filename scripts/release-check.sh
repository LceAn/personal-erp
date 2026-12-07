#!/usr/bin/env bash
# 发布前一键体检：Web/Server 测试 + 冒烟 + 浏览器探针。
# 用法：bash scripts/release-check.sh [--quick 跳过探针]
#   npm run release:check
set -euo pipefail
cd "$(dirname "$0")/.."
QUICK="${1:-}"

# 单一 EXIT trap：中途多处 trap 会互相覆盖，导致临时目录和服务进程漏清理。
SERVER_PID=""
STATIC_PID=""
SMOKE_DIR=""
cleanup() {
  [ -n "$SERVER_PID" ] && { kill "$SERVER_PID" 2>/dev/null || true; wait "$SERVER_PID" 2>/dev/null || true; }
  [ -n "$STATIC_PID" ] && { kill "$STATIC_PID" 2>/dev/null || true; wait "$STATIC_PID" 2>/dev/null || true; }
  [ -n "$SMOKE_DIR" ] && rm -rf "$SMOKE_DIR" || true
}
trap cleanup EXIT

echo "== 1/3 Web + Server 测试 =="
npm run test:all 2>&1 | grep -E '^# (tests|pass|fail)'

echo "== 2/3 冒烟 =="
# 冒烟会注册账户，必须用独立数据目录 + 独立端口（4178）：
# 否则每次体检都会往真实 data/ 里留一个 smoke-* 垃圾账户，后台管理里越攒越多。
SMOKE_DIR="$(mktemp -d)"
ERP_DATA_FILE="$SMOKE_DIR/state.json" PORT=4178 node server/index.js >/dev/null 2>&1 &
SERVER_PID=$!
sleep 2
bash scripts/smoke.sh http://127.0.0.1:4178
kill "$SERVER_PID" 2>/dev/null || true
SERVER_PID=""

echo "== 3/3 探针 =="
if [ "$QUICK" != "--quick" ]; then
  python3 -m http.server 4179 --directory Web >/dev/null 2>&1 &
  STATIC_PID=$!
  sleep 1
  export PREVIEW_BASE=http://127.0.0.1:4179
  FAILED=0
  for probe in scripts/probe-*.mjs; do
    name=$(basename "$probe" .mjs)
    if node "$probe" >/dev/null 2>&1; then echo "  ✓ $name"; else echo "  ✗ $name（node $probe 查看详情）"; FAILED=1; fi
  done
  [ "$FAILED" = "0" ] || exit 1
else
  echo "  （--quick 跳过）"
fi

echo "发布体检通过 ✅"

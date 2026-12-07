#!/usr/bin/env bash
set -euo pipefail

script="$(dirname "$0")/../scripts/build-ios.sh"

if DEVELOPMENT_TEAM='<bad>' "$script" >/dev/null 2>&1; then
  echo "非法 Team ID 应在调用 Xcode 前被拒绝" >&2
  exit 1
fi

if EXPORT_METHOD='<bad>' "$script" >/dev/null 2>&1; then
  echo "非法导出方式应在调用 Xcode 前被拒绝" >&2
  exit 1
fi

printf '%s\n' "打包参数边界测试通过"

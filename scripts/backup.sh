#!/usr/bin/env bash
# 备份 Personal ERP 数据目录（JSON 模式）到 backups/，保留最近 N 份。
# 用法：bash scripts/backup.sh [数据目录] [输出目录] [保留份数]
set -euo pipefail

SOURCE_DIR="${1:-data}"
DEST_DIR="${2:-backups}"
KEEP="${3:-10}"

if [ ! -d "$SOURCE_DIR" ]; then
  echo "数据目录不存在：$SOURCE_DIR" >&2
  exit 1
fi

[[ "$KEEP" =~ ^[1-9][0-9]*$ ]] || { echo "保留份数必须是正整数" >&2; exit 1; }
umask 077
mkdir -p "$DEST_DIR"
STAMP="$(date +%Y%m%d-%H%M%S)"
ARCHIVE="$DEST_DIR/erp-data-$STAMP.tar.gz"
tar -czf "$ARCHIVE" "$SOURCE_DIR"

# 只保留最近 KEEP 份，避免备份盘被无声填满。
ls -1t "$DEST_DIR"/erp-data-*.tar.gz 2>/dev/null | tail -n +"$((KEEP + 1))" | while IFS= read -r old; do rm -- "$old"; done
echo "已备份到 ${ARCHIVE}（保留最近 ${KEEP} 份）"

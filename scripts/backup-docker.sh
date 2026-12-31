#!/usr/bin/env bash
set -euo pipefail
umask 077
mkdir -p backups
container="${ERP_CONTAINER:-personal-erp}"
image=$(docker inspect -f '{{.Image}}' "$container")
test "$(docker inspect -f '{{.State.Running}}' "$container")" = true
test "$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/app/data"}}mounted{{end}}{{end}}' "$container")" = mounted
archive="backups/erp-volume-$(date +%Y%m%d-%H%M%S).tar.gz"
test ! -e "$archive"
tmp=$(mktemp "$archive.partial.XXXXXX")
trap 'docker start "$container" >/dev/null' EXIT
docker stop "$container" >/dev/null
docker run --rm --network none --volumes-from "$container":ro \
  --entrypoint tar "$image" -C /app -czf - data > "$tmp"
tar -tzf "$tmp" >/dev/null
mv "$tmp" "$archive"
echo "$archive"

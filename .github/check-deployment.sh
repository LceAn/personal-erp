#!/usr/bin/env bash
# Runs only on the disposable Linux runner, before registry login.
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true && "${RUNNER_ENVIRONMENT:-}" == github-hosted ]] || exit 1
umask 077
work=$(mktemp -d "$RUNNER_TEMP/deploy.XXXXXX")
project="erpcheck$GITHUB_RUN_ID"
restore="${project}-restore"
version=$(cat VERSION)
image="ghcr.io/lcean/personal-erp:$version"
base=http://127.0.0.1:4173
unset ERP_VERSION ERP_DISABLE_REGISTRATION ERP_CONTAINER
compose() { docker compose -f docker-compose.yml --env-file "$work/deploy.env" -p "$project" "$@"; }
wait_for_server() {
  for _ in {1..30}; do
    if curl -fs --max-time 3 "$base/api/health" > "$work/health.json"; then
      jq -e --arg v "$version" '.ok and .version == $v and .storage == "json"' "$work/health.json" >/dev/null
      return
    fi
    sleep 1
  done
  echo "Health check timed out on $base" >&2
  return 1
}
sign_in() {
  curl -fsS -c "$work/cookies" -H 'Content-Type: application/json' \
    --data-binary "@$work/user.json" "$base/api/auth/$1" | jq -e '.user.role == "admin"' >/dev/null
}
verify_ledger() {
  wait_for_server
  curl -fsS "$base/api/auth/me" | jq -e '.registrationOpen == false' >/dev/null
  sign_in login
  curl -fsS -b "$work/cookies" "$base/api/state" | jq -e \
    '(.logs | length) == 1 and .logs[0].id == "ci-lunch" and .logs[0].entries[0].monetaryDelta == -28 and .logs[0].entries[0].accountID == "cmb_debit"' >/dev/null
  curl -fsS -b "$work/cookies" "$base/api/document-files/$file_id/download" | cmp - "$work/course.pdf"
}

docker tag personal-erp:check "$image"
printf 'ERP_VERSION=%s\nERP_DISABLE_REGISTRATION=0\n' "$version" > "$work/deploy.env"
test "$(compose config --images)" = "$image"
compose up -d --pull never
trap 'docker rm -f "$restore" >/dev/null 2>&1 || true; compose down' EXIT
wait_for_server
curl -fsS "$base/api/auth/me" | jq -e '.registrationOpen == true' >/dev/null
jq -n --arg password "$(openssl rand -hex 20)Z7!" '{username:"demo_ci", password:$password}' > "$work/user.json"
sign_in register
curl -fsS -b "$work/cookies" -H 'Content-Type: application/json' \
  -d '{"id":"ci-lunch","kind":"expense","amount":28,"accountID":"cmb_debit","title":"Lunch","occurredAt":"2026-12-01T04:00:00Z"}' \
  "$base/api/log" >/dev/null
curl -fsS -b "$work/cookies" -H 'Content-Type: application/json' \
  -d '{"id":"course","recordType":"document","docType":"qualification","title":"Demo course","eventYear":"2026"}' \
  "$base/api/record" >/dev/null
printf '%%PDF-1.6\n1 0 obj\nendobj\n%%%%EOF\n' > "$work/course.pdf"
file_id=$(jq -n --arg data "$(base64 -w0 "$work/course.pdf")" '{documentID:"course",name:"course.pdf",data:$data}' |
  curl -fsS -b "$work/cookies" -H 'Content-Type: application/json' --data-binary @- "$base/api/document-files" |
  jq -er '.file.id')

# The guide includes this script verbatim. Back up the actual mount, even with a custom project name.
archive=$(cd "$work" && bash "$GITHUB_WORKSPACE/scripts/backup-docker.sh")
wait_for_server
sed -i 's/ERP_DISABLE_REGISTRATION=0/ERP_DISABLE_REGISTRATION=1/' "$work/deploy.env"
compose up -d --pull never
verify_ledger
echo 'Compose preserved the administrator, transaction and original file with registration closed.'

mkdir "$work/restored"
tar -xzf "$work/$archive" -C "$work/restored"
docker run -d --name "$restore" -p 127.0.0.1:4174:4173 -e ERP_DISABLE_REGISTRATION=1 \
  --mount "type=bind,src=$work/restored/data,dst=/app/data" personal-erp:check
base=http://127.0.0.1:4174
verify_ledger
echo 'The independent restore passed the same checks.'

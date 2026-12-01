#!/usr/bin/env bash
set -euo pipefail
cd -- "${1:?Set deployment directory}"
next=release-images.next.env
active=release-images.env
test -f "$next"
# Release files are data, never shell code. Only a matching immutable pair is accepted.
web=0 api=0
while IFS= read -r line || [[ -n "$line" ]]; do
  line="${line%$'\r'}"
  if [[ "$line" =~ ^AF_WEB_IMAGE=[a-z0-9./:_-]+@sha256:[a-f0-9]{64}$ ]]; then
    web=$((web + 1))
  elif [[ "$line" =~ ^AF_API_IMAGE=[a-z0-9./:_-]+@sha256:[a-f0-9]{64}$ ]]; then
    api=$((api + 1))
  else
    echo 'Invalid release image manifest' >&2; exit 1
  fi
done < "$next"
[[ "$web" == 1 && "$api" == 1 ]] || { echo 'Expected exactly one web and one API image' >&2; exit 1; }
docker compose --env-file .env --env-file "$next" pull web api
rollback() {
  status=$?
  trap - EXIT INT TERM
  if [[ "$status" != 0 ]]; then
    if test -f "$active"; then
      echo 'Deployment failed; restoring the previous image pair' >&2
      if ! docker compose --env-file .env --env-file "$active" up -d --no-build --wait --wait-timeout 120 web api; then
        echo 'Rollback failed; active manifest preserved for operator recovery' >&2
      fi
    else
      echo 'First deployment failed; no previous image pair exists' >&2
    fi
  fi
  exit "$status"
}
trap rollback EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
docker compose --env-file .env --env-file "$next" up -d --no-build --wait --wait-timeout 120 web api
if test -f "$active"; then cp -- "$active" release-images.previous.env; fi
mv -- "$next" "$active"
trap - EXIT INT TERM

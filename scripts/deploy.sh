#!/usr/bin/env bash
set -euo pipefail
: "${CONSTRUCTOR_SSH_HOST:?Set SSH host}"
: "${CONSTRUCTOR_DEPLOY_DIR:?Set existing deployment directory}"
images="${1:?Usage: deploy.sh release-images.env}"
test -f "$images"
[[ "$CONSTRUCTOR_DEPLOY_DIR" =~ ^/[a-zA-Z0-9_./-]+$ ]] || { echo 'Invalid deployment directory' >&2; exit 1; }
scp -- "$images" "$CONSTRUCTOR_SSH_HOST:$CONSTRUCTOR_DEPLOY_DIR/release-images.next.env"
ssh -- "$CONSTRUCTOR_SSH_HOST" bash -s -- "$CONSTRUCTOR_DEPLOY_DIR" < "$(dirname -- "$0")/deploy-remote.sh"

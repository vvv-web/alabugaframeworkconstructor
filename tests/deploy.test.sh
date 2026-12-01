#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "$0")/.." && pwd)"
work="$(mktemp -d)"
trap 'rm -rf -- "$work"' EXIT
mkdir "$work/bin"
export PATH="$work/bin:$PATH"
cat > "$work/bin/docker" <<'MOCK'
#!/usr/bin/env bash
echo "$*" >> "$DEPLOY_TEST_LOG"
if [[ "$*" == *' pull '* && "${DEPLOY_FAIL_PULL:-0}" == 1 ]]; then exit 17; fi
if [[ "$*" == *'release-images.next.env up '* && "${DEPLOY_FAIL_UP:-0}" == 1 ]]; then exit 18; fi
if [[ "$*" == *'release-images.env up '* && "${DEPLOY_FAIL_ROLLBACK:-0}" == 1 ]]; then exit 19; fi
MOCK
chmod +x "$work/bin/docker"
manifest() { printf 'AF_WEB_IMAGE=registry.test/web@sha256:%064d\nAF_API_IMAGE=registry.test/api@sha256:%064d\n' "$1" "$1"; }
run_case() {
  local name="$1" expected="$2" actual=0
  export DEPLOY_TEST_LOG="$work/$name/docker.log"
  mkdir -p "$work/$name"
  : > "$work/$name/.env"
  manifest 1 > "$work/$name/release-images.env"
  manifest 2 > "$work/$name/release-images.next.env"
  if [[ "$name" == first-failure ]]; then rm "$work/$name/release-images.env"; fi
  if [[ "$name" == invalid ]]; then echo 'EXTRA=unexpected' >> "$work/$name/release-images.next.env"; fi
  if [[ "$name" == duplicate ]]; then manifest 2 >> "$work/$name/release-images.next.env"; fi
  bash "$root/scripts/deploy-remote.sh" "$work/$name" > "$work/$name/output.log" 2>&1 || actual=$?
  [[ "$actual" == "$expected" ]] || { cat "$work/$name/output.log"; echo "$name: expected $expected, got $actual"; exit 1; }
  if [[ "$name" == success ]]; then
    cmp <(manifest 2) "$work/$name/release-images.env"
    cmp <(manifest 1) "$work/$name/release-images.previous.env"
    test ! -f "$work/$name/release-images.next.env"
  elif [[ "$name" != first-failure ]]; then
    cmp <(manifest 1) "$work/$name/release-images.env"
    test -f "$work/$name/release-images.next.env"
  fi
  case "$name" in
    invalid|duplicate) test ! -f "$DEPLOY_TEST_LOG" ;;
    pull-failure) [[ "$(wc -l < "$DEPLOY_TEST_LOG")" == 1 ]] ;;
    up-failure|rollback-failure) grep -q 'release-images.env up ' "$DEPLOY_TEST_LOG" ;;
    first-failure) ! grep -q 'release-images.env up ' "$DEPLOY_TEST_LOG"; test ! -f "$work/$name/release-images.env" ;;
  esac
  echo "PASS $name"
}
run_case success 0
run_case invalid 1
run_case duplicate 1
DEPLOY_FAIL_PULL=1 run_case pull-failure 17
DEPLOY_FAIL_UP=1 run_case up-failure 18
DEPLOY_FAIL_UP=1 DEPLOY_FAIL_ROLLBACK=1 run_case rollback-failure 18
DEPLOY_FAIL_UP=1 run_case first-failure 18

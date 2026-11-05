#!/bin/sh
# Runs inside the Playwright image with the checked-out repository at /w, already built.
# Starts the mock API and the app (production build), then takes the screenshots.
# Settings come from the environment set by the workflow:
#   APP_DIR   directory of the Next app inside the repo (default .)
#   APP_CMD   command that starts the production build, run inside APP_DIR (default: node scripts/preview.mjs)
#   APP_PORT  port of the app (default 3900)      MOCK_PORT  port of the mock API (default 8000)
set -eu
cd /w
APP_DIR=${APP_DIR:-.}
APP_CMD=${APP_CMD:-node scripts/preview.mjs}
APP_PORT=${APP_PORT:-3900}
export MOCK_PORT=${MOCK_PORT:-8000}

(cd .github/screenshots && PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install --no-audit --no-fund --no-package-lock)

pids=""
cleanup() { for p in $pids; do kill "$p" 2>/dev/null || true; done; }
trap cleanup EXIT

node .github/screenshots/mock-api.mjs >/w/mock.log 2>&1 &
pids="$pids $!"
(cd "$APP_DIR" && PORT=$APP_PORT HOSTNAME=127.0.0.1 sh -c "$APP_CMD") >/w/app.log 2>&1 &
pids="$pids $!"

wait_for() {
  i=0
  # Any HTTP answer counts, a 404 or 500 as well: the shot shows what the page does.
  until node -e "fetch('$1').then(()=>process.exit(0)).catch(()=>process.exit(1))"; do
    i=$((i + 1))
    if [ "$i" -gt 90 ]; then
      echo "::error::$1 did not come up." >&2
      tail -40 /w/app.log /w/mock.log >&2 || true
      exit 2
    fi
    sleep 2
  done
}
wait_for "http://127.0.0.1:$MOCK_PORT/"
wait_for "http://127.0.0.1:$APP_PORT/"

SHOT_BASE="http://127.0.0.1:$APP_PORT" SHOT_OUT=/w/shots-out node .github/screenshots/shoot.mjs

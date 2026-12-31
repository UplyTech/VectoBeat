#!/usr/bin/env bash
#
# Builds the website, fills an empty database with invented data (e2e/seed.ts) and starts it on port 3060.
# For tests on a fresh machine only. Expects DATABASE_URL, whose database has "e2e" in its name.
set -euo pipefail

cd frontend
npm ci --ignore-scripts --no-audit --no-fund
npx prisma generate
npm run build
node scripts/migrate.mjs
node -r ./tests/register-ts.js ../e2e/seed.ts
nohup npx next start -p 3060 -H 127.0.0.1 > ../website.log 2>&1 &

for _ in $(seq 1 60); do
  if curl -fsS -o /dev/null -m 10 http://127.0.0.1:3060/; then exit 0; fi
  sleep 2
done
echo "::error::the website does not answer"
tail -n 80 ../website.log
exit 1

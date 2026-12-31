#!/usr/bin/env bash
#
# The migrations against a real, empty server (root password `ci`, port 3306 on this machine) and a Redis on
# port 6379. Run inside frontend/ after `npm ci` and `prisma generate`. Everything here is thrown away.
set -euo pipefail

server="mysql://root:ci@127.0.0.1:3306"
sql() { node -e '
  const [url, statement] = process.argv.slice(1)
  require("mariadb").createConnection({ ...JSON.parse(url), allowPublicKeyRetrieval: true }).then(async (c) => {
    const rows = await c.query(statement); if (Array.isArray(rows)) console.log(rows.map((row) => Object.values(row).join(" ")).join("\n")); await c.end()
  }).catch((error) => { console.error(error.message); process.exit(1) })' "{\"host\":\"127.0.0.1\",\"user\":\"root\",\"password\":\"ci\",\"database\":\"$1\"}" "$2"; }
# MariaDB stores JSON as text, which the comparison may report. MySQL is what production uses.
same_as_schema() { case "$(sql mysql "SELECT VERSION()")" in *MariaDB*) echo "comparison skipped on MariaDB" ;; *) npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code ;; esac; }

echo "::group::New database"
export DATABASE_URL="$server/vectobeat"
node scripts/migrate.mjs
same_as_schema
# A second start finds nothing to do.
[[ "$(node scripts/migrate.mjs 2>&1)" == *"No pending migrations"* ]]
echo "::endgroup::"

echo "::group::Database that was made by prisma db push"
sql vectobeat "CREATE DATABASE pushed CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
export DATABASE_URL="$server/pushed"
npx prisma db push
# As an earlier version left it: a table is missing, a column is shorter, and there are data.
sql pushed "DROP TABLE bot_records"
sql pushed "ALTER TABLE user_sessions MODIFY user_agent VARCHAR(191) NULL"
sql pushed "INSERT INTO user_sessions (id, discord_id, session_hash, ip_address, created_at) VALUES ('old', '1', 'a', '203.0.113.9', '2026-10-01'), ('new', '1', 'b', '2001:db8:abcd:1::5', '2026-12-31')"
[[ "$(node scripts/migrate.mjs --check)" == *"db push"* ]]
node scripts/migrate.mjs
same_as_schema
[ "$(sql pushed "SELECT CONCAT(id, '=', ip_address, '=', revoked_at IS NOT NULL) FROM user_sessions ORDER BY id")" = $'new=2001:db8:abcd::/48=0\nold=203.0.113.0=1' ]
[ "$(node scripts/migrate.mjs --check)" = "prisma migrate deploy" ]
echo "::endgroup::"

echo "::group::Tests with database and Redis"
TEST_DATABASE_URL="$server/vectobeat" TEST_REDIS_URL="redis://127.0.0.1:6379/1" \
  node --test -r ./tests/register-ts.js tests/database.test.ts tests/redis.test.ts
echo "::endgroup::"

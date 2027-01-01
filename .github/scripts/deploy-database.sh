#!/usr/bin/env bash
#
# Before a deploy, while the old version is still running: a backup of the database, and a rehearsal of the
# migration with that backup in a database that is thrown away afterwards. If either fails, nothing has changed.
#
#   deploy-database.sh WEBSITE_IMAGE
#
# WEBSITE_RUN        runs a command in the website's container, with the real settings (default: through Compose)
# DATABASE_NETWORK   Docker network in which the database answers (default: db)
# BACKUPS            Docker volume for the backups (default: vectobeat-backups). Nothing is deleted from it.
set -euo pipefail

image="${1:?usage: deploy-database.sh WEBSITE_IMAGE}"
read -ra run <<< "${WEBSITE_RUN:-docker compose run --rm --no-deps -T frontend}"
network="${DATABASE_NETWORK:-db}"
volume="${BACKUPS:-vectobeat-backups}"
rehearsal="vectobeat-rehearsal-$$"
password="$(head -c 16 /dev/urandom | od -An -tx1 | tr -d ' \n')"

cleanup() {
  status=$?
  docker rm -f "$rehearsal" >/dev/null 2>&1 || true
  docker network rm "$rehearsal" >/dev/null 2>&1 || true
  exit "$status"
}
trap cleanup EXIT

# The website reads DATABASE_URL itself, so there is only one place that knows its form. The password goes
# through pipes and never into the arguments of a program or into the log.
settings="$("${run[@]}" node --input-type=module -e '
  import { databaseOptions } from "./lib/database-url.mjs"
  const { host, port, user, password, database } = databaseOptions(process.env.DATABASE_URL)
  const quoted = (value) => `"${String(value).replace(/\\/g, "\\\\").replace(/"/g, "\\\"")}"`
  if (!/^[\w$-]+$/.test(database)) throw new Error("the name of the database has unusual characters")
  console.log(`[client]\nhost=${quoted(host)}\nport=${port}\nuser=${quoted(user)}\npassword=${quoted(password)}\n#name=${database}`)
')"
database="$(sed -n 's/^#name=//p' <<< "$settings")"
[ -n "$database" ] || { echo "::error::DATABASE_URL could not be read"; exit 1; }

# The password of a mysql:8.4 client also fits MariaDB; only backup and rehearsal need the matching program.
ask() { docker run --rm -i --network "$network" --entrypoint bash mysql:8.4 -c "umask 077; cat > /tmp/my.cnf; mysql --defaults-extra-file=/tmp/my.cnf -NBe \"$1\"" <<< "$settings"; }
server="$(ask 'SELECT VERSION()')" || { echo "::error::the database does not answer in the network '$network'"; exit 1; }
case "$server" in
  *MariaDB*) engine=mariadb:11.8 dump=mariadb-dump more="" client=mariadb admin=mariadb-admin ;;
  *) engine=mysql:8.4 dump=mysqldump more="--no-tablespaces --set-gtid-purged=OFF" client=mysql admin=mysqladmin ;;
esac
echo "database server $server, $(ask "SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA='$database'") tables"

file="vectobeat-$(date -u +%Y%m%d-%H%M%S).sql.gz"
docker run --rm -i --network "$network" -v "$volume:/backups" --entrypoint bash "$engine" -c "
  set -euo pipefail; umask 077; cat > /tmp/my.cnf
  $dump --defaults-extra-file=/tmp/my.cnf $more --single-transaction --routines $database | gzip > /backups/$file.part
  gzip -t /backups/$file.part && mv -n /backups/$file.part /backups/$file && ls -l /backups/$file | awk '{print \"backup \" \$NF \", \" \$5 \" bytes\"}'
" <<< "$settings"

docker network create "$rehearsal" >/dev/null
docker run -d --name "$rehearsal" --network "$rehearsal" --network-alias rehearsal -v "$volume:/backups:ro" \
  -e MYSQL_ROOT_PASSWORD="$password" -e MARIADB_ROOT_PASSWORD="$password" -e MYSQL_DATABASE=rehearsal "$engine" >/dev/null
for try in $(seq 1 90); do
  # Over the network: the server of the first start listens on its socket only.
  if docker exec -e MYSQL_PWD="$password" "$rehearsal" "$admin" ping -h 127.0.0.1 -u root --silent >/dev/null 2>&1; then break; fi
  [ "$try" -lt 90 ] || { echo "::error::the database for the rehearsal does not start"; exit 1; }
  sleep 2
done
docker exec -e MYSQL_PWD="$password" "$rehearsal" bash -c "set -o pipefail; gzip -dc /backups/$file | $client -u root rehearsal"
if ! docker run --rm --network "$rehearsal" -e DATABASE_URL="mysql://root:$password@rehearsal:3306/rehearsal" "$image" node scripts/migrate.mjs; then
  echo "::error::the migration does not work with the data of this database. Nothing was changed, the old version is still running."
  exit 1
fi
echo "ok backup $file in the volume $volume, and the migration works with it"

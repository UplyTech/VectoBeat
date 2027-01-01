#!/usr/bin/env bash
#
# Starts the built images the way production does, with a database and a Redis of their own, and asks the
# website for a few things. Usage: smoke.sh WEBSITE_IMAGE
set -euo pipefail

image="${1:?usage: smoke.sh WEBSITE_IMAGE}"
key="ci-only-$(head -c 16 /dev/urandom | od -An -tx1 | tr -d ' \n')"
net=vectobeat-smoke
cleanup() {
  status=$?
  if [ "$status" -ne 0 ]; then docker logs --tail 80 smoke-web || echo "the website never started"; fi
  docker rm -f smoke-web smoke-db smoke-redis >/dev/null
  docker network rm "$net" >/dev/null
  docker volume rm -f vectobeat-smoke-backups >/dev/null
  exit "$status"
}
docker network create "$net" >/dev/null
trap cleanup EXIT

docker run -d --name smoke-db --network "$net" --network-alias mysql -e MYSQL_ROOT_PASSWORD=ci -e MYSQL_DATABASE=vectobeat mysql:8.4 >/dev/null
# As on the server: the user `default` is off, and ours may only touch vectobeat:*.
docker run -d --name smoke-redis --network "$net" --network-alias redis redis:8-alpine redis-server \
  --user default off --user vectobeat on ">ci" "~vectobeat:*" "&vectobeat:*" +@all -@admin -@dangerous +info >/dev/null
docker run -d --name smoke-web --network "$net" -p 127.0.0.1:3060:3060 --restart unless-stopped \
  -e DATABASE_URL=mysql://root:ci@mysql:3306/vectobeat \
  -e REDIS_HOST=redis -e REDIS_USERNAME=vectobeat -e REDIS_PASSWORD=ci \
  -e DATA_ENCRYPTION_KEY=ci_placeholder_key_with_32_characters -e CONTROL_PANEL_API_KEY="$key" \
  -e NEXT_PUBLIC_URL=http://127.0.0.1:3060 "$image" >/dev/null

wait_for_website() {
  for _ in $(seq 1 90); do
    if curl -fsS -o /dev/null -m 10 http://127.0.0.1:3060/ 2>/dev/null; then return 0; fi
    sleep 2
  done
  echo "::error::the website does not answer"
  return 1
}
records() { curl -fsS -m 10 -H "authorization: Bearer $key" -H "content-type: application/json" "$@" http://127.0.0.1:3060/api/bot/records; }

wait_for_website
for path in /pricing /commands /login /robots.txt /sitemap.xml; do
  curl -fsS -o /dev/null -m 20 "http://127.0.0.1:3060$path"
  echo "ok $path"
done

# Written through the bot interface, kept in the database, still there after a restart.
records --data '{"write":[{"key":"playlist:1:Abend","kind":"hash","value":"{\"a\":\"b\"}"}]}' >/dev/null
[ "$(curl -s -o /dev/null -w '%{http_code}' -m 10 http://127.0.0.1:3060/api/bot/records)" = 401 ]
docker restart smoke-web >/dev/null
wait_for_website
[[ "$(records --data '{"read":["playlist:1:Abend"]}')" == *playlist:1:Abend* ]]
[[ "$(docker logs smoke-web 2>&1)" == *"No pending migrations"* ]]

# The same backup and rehearsal as before a deploy, here with the database from above.
WEBSITE_RUN="docker exec smoke-web" DATABASE_NETWORK="$net" BACKUPS=vectobeat-smoke-backups \
  bash .github/scripts/deploy-database.sh "$image"
echo "ok database, Redis with a limited user, restart"

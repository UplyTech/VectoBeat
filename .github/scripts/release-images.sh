#!/usr/bin/env bash
# Builds both images, pushes them to GHCR and writes their digests to release/ and to the outputs of the step.
set -euo pipefail

rm -rf release && mkdir release
echo "$GH_TOKEN" | docker login ghcr.io -u "$ACTOR" --password-stdin
REG="ghcr.io/$(echo "$GITHUB_REPOSITORY_OWNER" | tr '[:upper:]' '[:lower:]')/vectobeat"
docker build -f frontend/Dockerfile \
  --build-arg NEXT_PUBLIC_URL --build-arg NEXT_PUBLIC_DISCORD_CLIENT_ID --build-arg NEXT_PUBLIC_DISCORD_SERVER_ID \
  --build-arg NEXT_PUBLIC_INVITE_TO_WELCOME --build-arg NEXT_PUBLIC_PRICING_CURRENCY --build-arg CSP_IMG_SOURCES \
  -t "$REG/frontend:$VERSION" -t "$REG/frontend:latest" .
docker push "$REG/frontend:$VERSION"
docker push "$REG/frontend:latest"
docker inspect --format '{{index .RepoDigests 0}}' "$REG/frontend:$VERSION" > release/frontend.digest
docker build -f bot/Dockerfile -t "$REG/bot:$VERSION" -t "$REG/bot:latest" .
docker push "$REG/bot:$VERSION"
docker push "$REG/bot:latest"
docker inspect --format '{{index .RepoDigests 0}}' "$REG/bot:$VERSION" > release/bot.digest
docker logout ghcr.io
echo "frontend=$(cat release/frontend.digest)" >> "$GITHUB_OUTPUT"
echo "bot=$(cat release/bot.digest)" >> "$GITHUB_OUTPUT"

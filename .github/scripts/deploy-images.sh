#!/usr/bin/env bash
# The images of the version before this one: keep | back | tidy. Called by deploy.yml with DOCKER_HOST set.
set -euo pipefail

case "${1:-}" in
  # What runs right now, and not whatever an earlier deploy left behind that never started.
  keep)
    for service in frontend bot; do
      old="$(docker image inspect -f '{{.Id}}' "vectobeat-$service:rollback" 2>/dev/null || true)"
      container="$(docker compose ps -q "$service")"
      if [ -n "$container" ]; then
        docker tag "$(docker inspect -f '{{.Image}}' "$container")" "vectobeat-$service:rollback"
        echo "$service: rollback image kept"
        echo "$service=$old" >> "$GITHUB_OUTPUT"
      else
        echo "$service: does not run yet"
      fi
    done
    ;;
  # Starts the version that ran before.
  back)
    if docker image inspect vectobeat-frontend:rollback >/dev/null 2>&1 && docker image inspect vectobeat-bot:rollback >/dev/null 2>&1; then
      docker compose up -d --no-build
      echo "rolled back to the previous images"
    else
      echo "::warning::no previous images to roll back to"
    fi
    ;;
  # Only the two images that were the rollback until now ($OLD). One that has a name or is in use stays.
  tidy)
    for image in $OLD; do
      if [ "$(docker image inspect -f '{{len .RepoTags}}' "$image" 2>/dev/null)" = 0 ] && docker image rm "$image" >/dev/null 2>&1; then
        echo "removed"
      else
        echo "still in use, kept"
      fi
    done
    ;;
  *) echo "usage: deploy-images.sh keep | back | tidy" >&2; exit 2 ;;
esac

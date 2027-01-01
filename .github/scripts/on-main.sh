#!/usr/bin/env bash
# Production and releases only take what is on main: a branch, or a tag whose commit is not in main, is refused.
set -euo pipefail

if ! git merge-base --is-ancestor HEAD origin/main; then
  echo "::error::$(git rev-parse --short HEAD) is not on main; only main and tags from main are used"
  exit 1
fi

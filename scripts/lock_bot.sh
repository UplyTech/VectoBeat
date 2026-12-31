#!/usr/bin/env bash
# Writes the exact versions and checksums of the bot (requirements*.txt) from requirements*.in.
# Needs uv: pip install uv. With --upgrade: the newest allowed versions.
set -euo pipefail
cd "$(dirname "$0")/../bot"
for name in requirements requirements-dev; do
  uv pip compile "$name.in" -o "$name.txt" --universal --python-version 3.14 --generate-hashes \
    --custom-compile-command "bash scripts/lock_bot.sh" --quiet "$@"
done

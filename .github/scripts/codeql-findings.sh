#!/usr/bin/env bash
# Prints what CodeQL has found and stops if there is anything that nobody has explained in the code.
# An explanation is a comment one line above: codeql[rule] and the reason.
# usage: codeql-findings.sh FOLDER
set -euo pipefail

list="$(jq -r '.runs[].results[] | select((.suppressions // []) | length == 0)
  | "\(.locations[0].physicalLocation.artifactLocation.uri):\(.locations[0].physicalLocation.region.startLine) \(.ruleId) \(.message.text | split("\n")[0])"' "${1:?folder}"/*.sarif | sort -u)"

if [ -z "$list" ]; then
  echo "CodeQL has found nothing."
  exit 0
fi
echo "$list"
echo "::error::$(wc -l <<<"$list") findings of CodeQL"
exit 1

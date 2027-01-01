#!/usr/bin/env bash
# Signs every file in release/ with the key of UplyTech and checks the result against release-signing.pub.
set -euo pipefail

umask 077
key="${RUNNER_TEMP}/release-signing.key"
trap 'rm -f "$key"' EXIT
printf '%s\n' "$RELEASE_SIGNING_KEY" > "$key"
for f in release/*; do
  case "$f" in *.sig) continue ;; esac
  openssl dgst -sha256 -sign "$key" -out "$f.sig.der" "$f"
  base64 -w0 "$f.sig.der" > "$f.sig"
  rm -f "$f.sig.der"
done
openssl dgst -sha256 -verify release-signing.pub -signature <(base64 -d release/SHA256SUMS.sig) release/SHA256SUMS

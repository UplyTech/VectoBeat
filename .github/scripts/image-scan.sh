#!/usr/bin/env bash
# Scans the image vectobeat-$PART:scan. The scanner reads files, it gets neither the Docker socket nor a token.
set -euo pipefail

mkdir -p scan && docker save "vectobeat-$PART:scan" -o scan/image.tar
trivy() { docker run --rm -v "$PWD/scan:/scan" -v "$PWD/$PART/Dockerfile:/src/Dockerfile:ro" "$TRIVY" "$@"; }
trivy image --input /scan/image.tar --format cyclonedx --output "/scan/sbom-$PART.cdx.json"
trivy config --severity CRITICAL,HIGH --exit-code 1 /src
trivy image --input /scan/image.tar --scanners vuln --ignore-unfixed --severity CRITICAL,HIGH --exit-code 1

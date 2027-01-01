#!/usr/bin/env bash
# Writes the list of parts (SBOM) and the provenance of $IMAGE to scan/.
set -euo pipefail

case "$IMAGE" in ghcr.io/*@sha256:*) ;; *) echo "::error::no image digest from the release job"; exit 1 ;; esac
echo "$GH_TOKEN" | docker login ghcr.io -u "$ACTOR" --password-stdin
docker pull "$IMAGE"
mkdir -p scan && docker save "$IMAGE" -o scan/image.tar
docker run --rm -v "$PWD/scan:/scan" "$TRIVY" image --input /scan/image.tar --format cyclonedx --output /scan/sbom.cdx.json
python3 .github/scripts/image-provenance.py > scan/provenance.json

#!/usr/bin/env bash
# Signs $IMAGE without a stored key, attaches provenance and the list of parts, and checks all three against this workflow.
set -euo pipefail

cosign sign --yes "$IMAGE"
cosign attest --yes --type slsaprovenance1 --predicate scan/provenance.json "$IMAGE"
cosign attest --yes --type cyclonedx --predicate scan/sbom.cdx.json "$IMAGE"

for type in slsaprovenance1 cyclonedx; do
  cosign verify-attestation --type "$type" --certificate-identity "$IDENTITY" \
    --certificate-oidc-issuer https://token.actions.githubusercontent.com "$IMAGE" > /dev/null
done
cosign verify --certificate-identity "$IDENTITY" \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com "$IMAGE" > /dev/null
echo "\`$IMAGE\` signed by \`$IDENTITY\`" >> "$GITHUB_STEP_SUMMARY"

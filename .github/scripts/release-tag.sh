#!/usr/bin/env bash
# Reads the tag that is released and hands it on as outputs of the step.
set -euo pipefail

tag="${INPUT_TAG:-${GITHUB_REF#refs/tags/}}"
case "$tag" in v[0-9]*) ;; *) echo "::error::'$tag' is not a v* tag"; exit 1 ;; esac
echo "tag=$tag" >> "$GITHUB_OUTPUT"
echo "version=${tag#v}" >> "$GITHUB_OUTPUT"
case "$tag" in *-*) echo "prerelease=--prerelease" >> "$GITHUB_OUTPUT" ;; *) echo "prerelease=" >> "$GITHUB_OUTPUT" ;; esac

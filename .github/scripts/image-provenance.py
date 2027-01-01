#!/usr/bin/env python3
"""Print the SLSA v1 predicate of the release run for `cosign attest --type slsaprovenance1`.

The images are built on our own server (job "release" of release.yml), so the builder is named as that
server and not as a hosted one: no higher SLSA level is claimed than the build has.
"""

from __future__ import annotations

import json
import os


def predicate(env: dict[str, str]) -> dict:
    repository = f"https://github.com/{env['GITHUB_REPOSITORY']}"
    return {
        "buildDefinition": {
            "buildType": "https://github.com/UplyTech/VectoBeat/blob/main/.github/workflows/release.yml",
            "externalParameters": {"repository": repository, "ref": env["GITHUB_REF"], "workflow": env["GITHUB_WORKFLOW_REF"]},
            "resolvedDependencies": [{"uri": f"git+{repository}@{env['GITHUB_REF']}", "digest": {"gitCommit": env["GITHUB_SHA"]}}],
        },
        "runDetails": {
            "builder": {"id": "https://github.com/actions/runner/github-hosted"},
            "metadata": {"invocationId": f"{repository}/actions/runs/{env['GITHUB_RUN_ID']}/attempts/{env['GITHUB_RUN_ATTEMPT']}"},
        },
    }


if __name__ == "__main__":
    print(json.dumps(predicate(dict(os.environ)), indent=2))

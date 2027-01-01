# OpenSSF: where we stand

As of 31 December 2026, from the files of this repository. The measured numbers are in the artifact `scorecard` of the last run of `scorecard.yml`; where they say something else, they are right and this page is corrected.

## Scorecard, check by check

| Check | State | Why, and what is left |
| --- | --- | --- |
| Binary-Artifacts | done | No executables in the repository. |
| Branch-Protection | owner | A setting of GitHub, see below. Full points need a second person who approves. |
| CI-Tests | done | `pr-ci.yml` and `e2e.yml` run on pull requests. Counts the last merged ones, so it grows with time. |
| CII-Best-Practices | not reachable | The badge needs an open source licence, and the Elastic License 2.0 is none. |
| Code-Review | not reachable | Needs approval by somebody else. One person writes this code. |
| Contributors | not reachable | Counts contributors from several companies. |
| Dangerous-Workflow | done | No `pull_request_target`, inputs go through `env`, never straight into a script. |
| Dependency-Update-Tool | done | Dependabot for npm, pip, Docker and Actions. |
| Fuzzing | open | There is none. The smallest real step would be property tests with `fast-check` for the parsers of links and times. It is a new package, so the owner decides. |
| License | partly | Elastic-2.0 in `LICENSE`. Full points need a licence of the FSF or OSI, which this is not (`LICENSING.md`). |
| Maintained | done | Commits and answers within the last 90 days. |
| Packaging | done | `release.yml` publishes images, visible after the first release. |
| Pinned-Dependencies | mostly | Actions by commit, npm and pip with checksums. Open: the images of tools and databases in the workflows and the base images in the Dockerfiles have a version, not a digest, and some tools are installed by version only. |
| SAST | open for Scorecard | Semgrep runs in `security.yml` on `main` and weekly. Scorecard mostly recognises CodeQL, which is free for public repositories. Switching on its default setup is one click (below). |
| SBOM | done | Attached to the images by `release.yml`, counts after the first release. |
| Security-Policy | done | `SECURITY.md` with a private way to report. |
| Signed-Releases | after the first release | `release.yml` attaches signatures and provenance. |
| Token-Permissions | done | Every workflow starts with `contents: read`, more only in the job that needs it. |
| Vulnerabilities | done | OSV-Scanner, npm audit and pip-audit stop at a finding. Exceptions with a reason and an end date in `osv-scanner.toml`. |
| Webhooks | done | None without a secret. The owner can look under Settings, Webhooks. |

A badge for the README needs published results (`publish_results` of the official action). The workflow runs the image instead and keeps the result as an artifact. We link to that.

## What the owner sets in GitHub

1. Settings, Rules, Rulesets, New branch ruleset, target `main`: no deletion, no force push, pull request required (approvals 0 as long as there is one person), required checks `Control panel`, `Bot`, `Browser`, branches up to date.
2. The same for tags `v*`: no deletion, no change.
3. Settings, Code security: Dependabot alerts, secret scanning with push protection, private vulnerability reporting, CodeQL default setup.
4. Actions, Scorecard, Run workflow. Compare the result with the table.

## Best Practices badge, level Passing

The badge itself cannot be reached with the Elastic License 2.0. The list is still useful to see where the project stands. "Owner" means that only a person can confirm it.

| Criterion | Answer | Evidence |
| --- | --- | --- |
| description_good, interact, contribution, contribution_requirements | Met | `README.md`, `CONTRIBUTING.md` |
| license_location | Met | `LICENSE`, `LICENSING.md` |
| floss_license, floss_license_osi | Unmet | Elastic-2.0 is no open source licence. `floss_license` is required, so the badge cannot be reached with it |
| documentation_basics, documentation_interface | Met | `README.md`, `docs/`, `/developer`, `docs/command_reference.md` |
| sites_https | Met | GitHub, website with HSTS (`frontend/next.config.mjs`) |
| discussion | Met | Issues, and Discussions once they are switched on |
| english | Met | Documentation and reports in English |
| maintained | Met | History of commits |
| repo_public, repo_track, repo_interim, repo_distributed | Met | Git on GitHub |
| version_unique, version_semver, version_tags | Met after the first tag | `docs/releasing.md` |
| release_notes | Met after the first release | `CHANGELOG.md` |
| release_notes_vulns | Owner | Name corrected holes with a CVE in the notes. None is known for our own code. |
| report_process, report_tracker, report_archive | Met | GitHub Issues with templates |
| report_responses, enhancement_responses | Owner | Were most reports of the last 2 to 12 months answered? |
| vulnerability_report_process, vulnerability_report_private | Met | `SECURITY.md` |
| vulnerability_report_response | Owner | Was every report of the last 6 months answered within 14 days? Without any: N/A |
| build, build_common_tools, build_floss_tools | Met | npm, pip, Docker |
| test, test_invocation, test_most | Met | `docs/testing.md`. There is no measured coverage for the website, so "most" is a judgement of the owner. |
| test_continuous_integration | Met | `.github/workflows` |
| test_policy, tests_are_added, tests_documented_added | Met | `CONTRIBUTING.md`, "Tests" |
| warnings, warnings_fixed, warnings_strict | Met | ESLint, TypeScript strict, pyright |
| know_secure_design, know_common_errors | Owner | About the knowledge of a person. `docs/security/threat-model.md` helps. |
| crypto_published, crypto_floss, crypto_call, crypto_working, crypto_weaknesses | Met | AES-256-GCM, SHA-256, HMAC from Node.js and Python, TLS |
| crypto_keylength | Met | 256 bit |
| crypto_pfs | Owner | TLS ends at Traefik on the server. Its standard has it. |
| crypto_password_storage | N/A | No passwords, people sign in with Discord. Sessions and spare codes are only kept as hashes. |
| crypto_random | Met | `crypto.randomBytes`, `secrets` |
| delivery_mitm, delivery_unsigned | Met | HTTPS, signed images |
| vulnerabilities_fixed_60_days, vulnerabilities_critical_fixed | Met | `security.yml` stops at a finding |
| no_leaked_credentials | Met | gitleaks over the whole history |
| static_analysis, static_analysis_common_vulnerabilities, static_analysis_fixed, static_analysis_often | Met | Semgrep, ESLint. Its list is read by a person. |
| dynamic_analysis | Met | ZAP by hand against the test copy, browser tests |
| dynamic_analysis_unsafe | N/A | No C or C++ |
| dynamic_analysis_enable_assertions, dynamic_analysis_fixed | Met | Tests check conditions; findings become issues |

## Silver and Gold

Missing for **Silver**: a second person who could carry on (`access_continuity`), a written way of deciding (`governance`, `roles_responsibilities`), a sign-off or CLA for contributions (`dco`), 80 % of statements covered by tests (`test_statement_coverage80`, not measured for the website), an assurance case.

Missing for **Gold**, and not reachable with one person: two unassociated significant contributors (`contributors_unassociated`), a bus factor of two (`bus_factor`), review by somebody else for half of all changes (`two_person_review`). Also a security review within the last five years by somebody from outside or by us in writing (`security_review`), and 90 % coverage.

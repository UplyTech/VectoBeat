<div align="center">
  <img src="assets/images/logo.png" alt="VectoBeat Logo" width="200" />
  <h1>Contributing Guide</h1>
  <p>Thank you for your interest in improving VectoBeat! Our goal is to maintain a professional, observability-driven music bot that delights operators and listeners alike.</p>
</div>

<hr />

<h2>🌟 Contribution Principles</h2>
<ul>
  <li><strong>User Safety First:</strong> Never degrade playback quality, permissions, or diagnostics.</li>
  <li><strong>One Shared Env:</strong> Bot and control panel both read the root <code>.env</code>; avoid per-service env files.</li>
  <li><strong>Observability-Driven:</strong> New flows should emit logs or metrics so operators can see what changed.</li>
  <li><strong>Plan-Aware:</strong> Respect plan gates (queue caps, AI recommendations, concierge/success pod scopes).</li>
</ul>

<hr />

<h2>🧱 Project Architecture Overview</h2>
<table>
  <tr>
    <td width="50%">
      <h3>Core Directories</h3>
      <ul>
        <li><code>bot/src/main.py</code> – AutoShardedBot bootstrap.</li>
        <li><code>bot/src/commands/</code> – Slash suites (playback, queue, diagnostics, concierge, compliance, settings).</li>
        <li><code>bot/src/events/</code> – Lavalink listeners, queue sync, telemetry emitters.</li>
        <li><code>bot/src/services/</code> – Server settings, queue sync/telemetry, analytics export, concierge/success pod bridges.</li>
        <li><code>frontend/</code> – Next.js control panel (App Router), Prisma schema, API routes, and tests.</li>
        <li><code>scripts/</code> – Scenario harness, env validation, profiling helpers.</li>
      </ul>
    </td>
    <td width="50%">
      <h3>Design Tenets</h3>
      <ul>
        <li>Branded embeds and precise error messaging.</li>
        <li>Typed configuration (Pydantic) with <code>.env</code> overrides.</li>
        <li>Slash commands grouped by capability; help/command reference stays in sync.</li>
        <li>Control panel bridges authenticated via bearer tokens.</li>
      </ul>
    </td>
  </tr>
</table>

<hr />

<h2>🚀 Getting Started</h2>
<ol>
  <li><strong>Clone</strong>
    <pre><code>git clone https://github.com/UplyTech/VectoBeat.git
cd VectoBeat</code></pre>
  </li>
  <li><strong>Environment</strong>
    <pre><code>cp .env.example .env
python3 scripts/validate_env.py  # catches missing keys</code></pre>
  </li>
  <li><strong>Bot dev (Python 3.14)</strong>
    <pre><code>cd bot
python3 -m venv .venv && source .venv/bin/activate
pip install --require-hashes -r requirements-dev.txt
set -a && source ../.env && set +a
python -m src.main</code></pre>
  </li>
  <li><strong>Frontend dev (Node 26, port 3050)</strong>
    <pre><code>cd frontend
npm install
set -a && source ../.env && set +a
npm run dev</code></pre>
  </li>
  <li><strong>Dependencies</strong> — MySQL, Redis and a Lavalink node are not part of <code>docker-compose.yml</code> (that file describes production behind the host Traefik). Run them locally yourself and point <code>DATABASE_URL</code>, <code>REDIS_*</code> and <code>LAVALINK_NODES</code> at them (see <code>docs/development.md</code>).</li>
</ol>

<hr />

<h2>✅ Development Checklist</h2>
<table>
  <tr>
    <td width="50%">
      <h3>Before Coding</h3>
      <ul>
        <li>Confirm scope and acceptance criteria in an issue.</li>
        <li>Ensure Discord intents are enabled for your dev bot.</li>
        <li>Have Lavalink credentials and Redis/MySQL reachable (<code>docs/development.md</code>).</li>
      </ul>
    </td>
    <td width="50%">
      <h3>While Coding</h3>
      <ul>
        <li>Use the ready messages (Components V2) and reuse existing services/helpers.</li>
        <li>Keep plan gates intact (queue caps, AI recs, concierge/success pod scopes).</li>
        <li>Add docstrings/comments where behaviour is non-obvious.</li>
        <li>Keep files small: 150 lines for code, 250 kB for texts and data. <code>python3 scripts/check_file_sizes.py</code> says which one is too large. Split by topic, not by length.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <h3>Before Committing</h3>
      <ul>
        <li><code>python -m compileall src</code> and <code>pytest -q</code> from <code>bot/</code>.</li>
        <li><code>npm run lint</code>, <code>npm run type-check</code>, <code>npm test</code> and <code>npm run build</code> from <code>frontend/</code>.</li>
        <li><strong>Tests:</strong> every new function and every corrected bug comes with a test that fails without the change. How all tests work: <a href="docs/testing.md"><code>docs/testing.md</code></a>.</li>
        <li>Run the scenario harness if playback logic changed: <code>python scripts/run_scenarios.py bot/tests/scenarios/basic_queue.yaml</code>.</li>
        <li>Regenerate docs when applicable: <code>python scripts/generate_command_reference.py</code>.</li>
      </ul>
    </td>
    <td width="50%">
      <h3>Pull Request Expectations</h3>
      <ul>
        <li>Document user-facing changes (commands, control panel flows, settings) in README/docs.</li>
        <li>Provide testing evidence and screenshots for UI or embed changes.</li>
        <li>Mention code owners for impacted paths and keep commits logical.</li>
      </ul>
    </td>
  </tr>
</table>

<hr />

<h2>📄 Commit &amp; PR Standards</h2>
<ul>
  <li>Use conventional commit prefixes (<code>feat:</code>, <code>fix:</code>, <code>docs:</code>, <code>refactor:</code>, etc.).</li>
  <li>Keep PRs scoped; split large refactors or feature flags.</li>
  <li>Include before/after behaviour for playback, control-panel APIs, or runbooks.</li>
</ul>

<hr />

<h2>🏷️ Labels &amp; Priorities</h2>
<table>
  <tr>
    <td><code>priority:critical</code></td>
    <td>Playback, security, or data loss issues.</td>
  </tr>
  <tr>
    <td><code>priority:high</code></td>
    <td>User-facing regressions or infra instability.</td>
  </tr>
  <tr>
    <td><code>priority:normal</code></td>
    <td>Feature improvements, docs, UX enhancements.</td>
  </tr>
  <tr>
    <td><code>priority:low</code></td>
    <td>Refactors, tooling, internal clean-up.</td>
  </tr>
</table>

<hr />

<h2>⚖️ Licence of your contribution</h2>
<p>What you contribute is under the <a href="LICENSES/Apache-2.0.txt">Apache License 2.0</a>, and you keep your copyright. VectoBeat as a whole is under the <a href="LICENSE">Elastic License 2.0</a>. What that means for you and for your contribution is in <a href="LICENSING.md">LICENSING.md</a>.</p>

<hr />

<h2>🛡️ Code of Conduct</h2>
<p>VectoBeat follows the <a href=".github/CODE_OF_CONDUCT.md">Contributor Covenant</a>. Respectful collaboration is non-negotiable. Report unacceptable behaviour to the maintainers immediately.</p>

<hr />

<h2>🧪 Continuous Integration</h2>
<ul>
  <li><code>ci.yml</code> runs lint, type check, tests and build of the control panel, compile check and tests of the bot, and builds both images. <code>security.yml</code> (gitleaks, npm audit, pip-audit), <code>quality.yml</code> (yamllint, actionlint, links and spelling of the documentation) and <code>scorecard.yml</code> run next to it. <code>release.yml</code> publishes signed releases from <code>v*</code> tags, <code>deploy.yml</code> deploys by hand.</li>
  <li><code>pr-ci.yml</code> runs types, lint, tests and a build for every pull request on GitHub-hosted runners. Run the checks above locally before you open a PR, that saves you waiting.</li>
</ul>

<hr />

<h2>🙌 Thank You</h2>
<p align="center">Every contribution—bug fix, diagnostic improvement, or documentation enhancement—helps VectoBeat remain the best music bot for professional operators. Thank you for investing your time and expertise!</p>

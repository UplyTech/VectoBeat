#!/usr/bin/env node
// Checks every badge in the README: the image loads and is not an error badge,
// the link behind it answers, relative links point to existing files, and a
// license badge matches the LICENSE file. Exits 1 on the first failed class of
// problems, after listing all of them.
//
// usage: node check-badges.mjs [README.md] [LICENSE]
import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";

const readmePath = process.argv[2] ?? "README.md";
const licensePath = process.argv[3] ?? "LICENSE";
const base = dirname(resolve(readmePath));
const text = readFileSync(readmePath, "utf8");

const BADGE_HOSTS = /^https:\/\/(img\.shields\.io|api\.securityscorecards\.dev|bestpractices\.coreinfrastructure\.org|www\.bestpractices\.dev|badge\.fury\.io|codecov\.io|sonarcloud\.io|snyk\.io|github\.com\/[^/]+\/[^/]+\/(actions|workflows))/;
const ERROR_SVG = /(invalid|inaccessible|not found|repo not found|no releases|resource not found|unknown|rate limit|no status|pending)/i;
const LICENSES = { "Apache": /Apache License/i, "AGPL": /GNU AFFERO GENERAL PUBLIC LICENSE/i, "MIT": /^MIT License/im };

// <a href="X"><img src="Y"></a> and [![alt](Y)](X) and bare ![alt](Y) / <img src="Y">
const badges = [];
for (const m of text.matchAll(/<a\s[^>]*href="([^"]+)"[^>]*>\s*<img\s[^>]*src="([^"]+)"/gi)) badges.push({ src: m[2], href: m[1] });
for (const m of text.matchAll(/\[!\[[^\]]*\]\(([^)\s]+)\)\]\(([^)\s]+)\)/g)) badges.push({ src: m[1], href: m[2] });
for (const m of text.matchAll(/(?<!\[)!\[[^\]]*\]\(([^)\s]+)\)(?!\])/g)) badges.push({ src: m[1], href: null });
for (const m of text.matchAll(/<img\s[^>]*src="([^"]+)"/gi)) badges.push({ src: m[1], href: null });

const withLink = new Set(badges.filter((b) => b.href).map((b) => b.src));
const seen = new Set();
const unique = badges.filter((b) => {
  if (!b.href && withLink.has(b.src)) return false;
  const k = `${b.src}|${b.href}`;
  if (seen.has(k)) return false;
  seen.add(k);
  return BADGE_HOSTS.test(b.src);
});

const problems = [];
const get = (url) => fetch(url, { redirect: "follow", signal: AbortSignal.timeout(20000), headers: { "user-agent": "badge-check" } });

for (const b of unique) {
  try {
    const r = await get(b.src);
    const body = await r.text();
    if (r.status !== 200) problems.push(`image ${r.status}: ${b.src}`);
    else if (/svg/.test(r.headers.get("content-type") ?? "") && ERROR_SVG.test(body.replace(/<[^>]+>/g, " ")))
      problems.push(`image shows an error state: ${b.src}`);
  } catch (e) {
    problems.push(`image unreachable (${e.message}): ${b.src}`);
  }
  if (!b.href) continue;
  if (!/^https?:/.test(b.href)) {
    if (!b.href.startsWith("#") && !existsSync(resolve(base, b.href.split("#")[0]))) problems.push(`link target missing: ${b.href}`);
    continue;
  }
  // Private GitHub pages answer 404 to anonymous requests; those links are not checked here.
  if (/^https:\/\/github\.com\//.test(b.href)) continue;
  try {
    const r = await get(b.href);
    if (r.status >= 400) problems.push(`link ${r.status}: ${b.href}`);
  } catch (e) {
    problems.push(`link unreachable (${e.message}): ${b.href}`);
  }
}

for (const b of unique) {
  const m = decodeURIComponent(b.src).match(/badge\/(?:License|Lizenz)-([^-?]+)/i);
  if (!m || !existsSync(licensePath)) continue;
  const key = Object.keys(LICENSES).find((k) => m[1].toLowerCase().includes(k.toLowerCase()));
  if (!key) problems.push(`license badge "${m[1]}" is not known to this check`);
  else if (!LICENSES[key].test(readFileSync(licensePath, "utf8"))) problems.push(`license badge "${m[1]}" does not match ${licensePath}`);
}

console.log(`${unique.length} badges checked`);
if (problems.length) {
  for (const p of problems) console.error(`FAIL ${p}`);
  process.exit(1);
}

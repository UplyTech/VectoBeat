#!/usr/bin/env node
/**
 * Schreibt die Release-Notizen dieses Repos als statische Datei
 * frontend/lib/data/changelog-releases.json. Die öffentliche Changelog-Seite
 * liest diese Datei und braucht dadurch weder Token noch Zugriff auf das
 * private Repository.
 *
 * Aufruf (lokal oder in CI, `gh` muss angemeldet sein):
 *   node scripts/sync-changelog.mjs [owner/repo]
 */
import { execFileSync } from "node:child_process"
import { readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const repo = process.argv[2] || process.env.GITHUB_REPOSITORY || "UplyTech/VectoBeat"
const out = join(dirname(fileURLToPath(import.meta.url)), "..", "frontend", "lib", "data", "changelog-releases.json")

const raw = execFileSync("gh", ["api", `repos/${repo}/releases`, "--paginate", "--jq", ".[]"], {
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
})
// --jq ".[]" liefert ein Release pro Zeile, unabhängig von der Seitenzahl.
const releases = raw
  .split(/\r?\n/)
  .filter(Boolean)
  .map((line) => JSON.parse(line))
  .filter((release) => !release.draft)
  .map(({ id, tag_name, name, published_at, prerelease, draft, body }) => ({
    id,
    tag_name,
    name,
    published_at,
    prerelease,
    draft,
    body,
  }))

// Bereits erfasste Releases behalten ihr ursprüngliches Datum (die 14 Releases
// stammen aus dem früheren Repo und wurden hier neu angelegt).
let known = []
try {
  known = JSON.parse(readFileSync(out, "utf8"))
} catch {
  known = []
}
const knownDates = new Map(known.map((release) => [release.tag_name, release.published_at]))
for (const release of releases) {
  if (knownDates.has(release.tag_name)) release.published_at = knownDates.get(release.tag_name)
}

writeFileSync(out,`${JSON.stringify(releases, null, 2)}\n`)
console.log(`${releases.length} Releases aus ${repo} nach ${out} geschrieben.`)

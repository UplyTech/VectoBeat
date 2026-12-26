/**
 * Data minimisation (#55): sessions store only the shortened IP, the staff
 * overview shows no IP or place of sessions, and the server security log
 * shows only time and token name for API token use. The database is an
 * in-memory stand-in; the network is blocked.
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { truncateIp } from "@/lib/ip-truncate"
import { truncateIp as reExported } from "@/lib/login-events"

globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch

const root = path.join(__dirname, "..")
const read = (...parts: string[]) => fs.readFileSync(path.join(root, ...parts), "utf8")
const db = read("lib", "db.ts")
const between = (source: string, from: string, to: string) => {
  const start = source.indexOf(from)
  assert.ok(start >= 0, `missing: ${from}`)
  return source.slice(start, source.indexOf(to, start + from.length))
}

test("one shortening rule for sign-in events and sessions", () => {
  assert.equal(reExported, truncateIp)
  assert.equal(truncateIp("203.0.113.77"), "203.0.113.0")
  assert.equal(truncateIp("::ffff:198.51.100.9"), "198.51.100.0")
  assert.equal(truncateIp("2001:db8:abcd:12::1"), "2001:db8:abcd::/48")
  assert.equal(truncateIp("unknown"), null)
})

test("every session write stores the shortened IP", () => {
  const record = between(db, "export const recordLoginSession", "export const ")
  assert.match(record, /const params = \{ \.\.\.rawParams, ipAddress: truncateIp\(rawParams\.ipAddress\) \}/)
  assert.doesNotMatch(record, /rawParams\.ipAddress \|\|/)
  const activity = between(db, "export const updateSessionActivity", "export const ")
  assert.match(activity, /ipAddress: truncateIp\(details\.ipAddress\)/)
  const state = between(db, "export const resolveSessionState", "export const ")
  assert.match(state, /truncateIp\(metadata\.ipAddress\) !== session\.ipAddress/)
  const seen = between(db, "export const hasSeenLoginIp", "export const ")
  assert.match(seen, /const ipAddress = truncateIp\(rawIpAddress\)/)
})

test("the migration shortens existing session IPs and strips the token log", () => {
  const sql = read("prisma", "migrations", "20261119210000_minimise-session-ip-and-token-log", "migration.sql")
  assert.match(sql, /UPDATE `user_sessions`[\s\S]*SUBSTRING_INDEX\(`ip_address`, '\.', 3\), '\.0'/)
  assert.match(sql, /INET6_ATON\(`ip_address`\), 5, 2[\s\S]*'::\/48'/)
  assert.match(sql, /SET `ip_address` = NULL/)
  assert.match(sql, /JSON_REMOVE\(`metadata`, '\$\.ipAddress', '\$\.location', '\$\.userAgent'\)/)
  // ::ffff: must be handled before the plain IPv6 rule.
  assert.ok(sql.indexOf("::ffff:") < sql.indexOf("INET6_ATON"))
})

test("the staff overview gets no IP or place of sessions", () => {
  const admin = between(db, "db.userSession.findMany({\n        where: { discordId: { in: ids } }", "}),")
  assert.doesNotMatch(admin, /ipAddress: true|location: true/)
  const info = between(db, "sessionInfo: (() => {", "})(),")
  assert.doesNotMatch(info, /lastIp|lastLocation|ipAddress|location/)
  const page = read("app", "control-panel", "admin", "page.tsx")
  assert.doesNotMatch(page, /Last IP|Last location|lastIp|lastLocation/)
})

test("an API token use is logged and shown with time and token name only", () => {
  const queue = read("app", "api", "external", "queue", "route.ts")
  const call = between(queue, "await recordApiTokenEvent({", "})")
  assert.doesNotMatch(call, /ipAddress|location|userAgent/)
  assert.match(call, /tokenLabel: match\.label/)
  const events = between(db, "const apiEvents: SecurityAccessLogRecord[]", "const matchesActor")
  assert.match(events, /ipAddress: null,\s*location: null,\s*userAgent: null,/)
  assert.match(events, /actorName: tokenLabel/)
  assert.match(events, /createdAt: row\.createdAt\.toISOString\(\)/)
  assert.doesNotMatch(events, /metadata\??\.(ipAddress|location|userAgent|endpoint)/)
})

test("the privacy policy says so (DE/EN)", async () => {
  const { privacy } = await import("@/lib/legal/privacy")
  const { documentText } = await import("@/lib/legal/types")
  assert.match(documentText(privacy.de), /Zeitpunkt, gekürzte IP-Adresse/)
  assert.match(documentText(privacy.de), /Wird ein API-Schlüssel benutzt, speichern wir nur Zeitpunkt und Namen des Schlüssels/)
  assert.match(documentText(privacy.en), /the time, a shortened IP address/)
  assert.match(documentText(privacy.en), /When an API key is used, we store only the time and the name of the key/)
})

test("security review F9: the REGEXP patterns survive MySQL string unescaping", () => {
  const sql = read("prisma", "migrations", "20261119210000_minimise-session-ip-and-token-log", "migration.sql")
  const patterns = [...sql.matchAll(/REGEXP '([^']*)'/g)].map((match) => match[1])
  assert.equal(patterns.length, 3)
  for (const literal of patterns) {
    // MySQL drops the backslash of an unknown escape in a string literal.
    const pattern = new RegExp(literal.replace(/\\(.)/g, "$1"))
    assert.doesNotMatch(literal, /\\/, literal)
    assert.doesNotMatch("1a2b3c4", pattern, literal)
    assert.doesNotMatch("::ffff:1a2b3c4", pattern, literal)
  }
  assert.match("203.0.113.9", new RegExp(patterns[1]))
  assert.match("::ffff:203.0.113.9", new RegExp(patterns[0]))
  assert.match("203.0.113.0", new RegExp(patterns[2]))
})

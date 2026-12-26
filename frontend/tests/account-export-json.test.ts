/**
 * Review M3: the data export is also available as JSON (Art. 20 GDPR).
 * Database and auth are stubbed; the network is blocked.
 */
import test from "node:test"
import assert from "node:assert/strict"
import https from "node:https"
import http from "node:http"
import { NextRequest } from "next/server"
import { buildJsonExport, redactSecrets } from "@/lib/account-export-json"
import { privacy } from "@/lib/legal/privacy"
import { documentText } from "@/lib/legal/types"

const blocked = () => {
  throw new Error("network access is disabled in this test")
}
;(https as unknown as Record<string, unknown>).request = blocked
;(http as unknown as Record<string, unknown>).request = blocked

/* eslint-disable @typescript-eslint/no-require-imports */
const db = require("@/lib/db") as Record<string, unknown>
const auth = require("@/lib/auth") as Record<string, unknown>
const { GET } = require("@/app/api/account/export/route")
/* eslint-enable @typescript-eslint/no-require-imports */

const USER = "123456789012345678"
const userData = {
  profile: { discordId: USER, username: "tester", lastSeen: new Date("2026-11-01T10:00:00Z") },
  security: { twoFactorEnabled: true, twoFactorSecret: "enc:abc", lastPasswordChange: null },
  sessions: [{ id: "s1", sessionHash: "deadbeef", ipAddress: "192.0.2.1", lastActive: new Date("2026-11-02T10:00:00Z") }],
  linkedAccounts: [{ provider: "github", handle: "tester", accessToken: "gho_x", refreshToken: "r" }],
  passwordHistory: [{ hash: "x" }],
  subscriptions: [],
}

test("secrets, hashes and tokens are removed at every depth; dates become ISO strings", () => {
  const out = redactSecrets(userData) as Record<string, any>
  assert.equal(out.security.twoFactorEnabled, true)
  assert.equal(out.security.twoFactorSecret, undefined)
  assert.ok("lastPasswordChange" in out.security)
  assert.equal(out.sessions[0].sessionHash, undefined)
  assert.equal(out.sessions[0].ipAddress, "192.0.2.1")
  assert.equal(out.sessions[0].lastActive, "2026-11-02T10:00:00.000Z")
  assert.equal(out.linkedAccounts[0].accessToken, undefined)
  assert.equal(out.linkedAccounts[0].refreshToken, undefined)
  assert.equal(out.passwordHistory, undefined)
  const json = JSON.stringify(buildJsonExport(USER, userData, null, new Date("2026-11-19T00:00:00Z")))
  assert.doesNotMatch(json, /enc:abc|deadbeef|gho_x/)
  assert.match(json, /"format":"vectobeat-data-export"/)
})

test("GET ?format=json returns the JSON file for the signed-in user and logs the export", async () => {
  const originals: Array<[Record<string, unknown>, string, unknown]> = []
  const patch = (target: Record<string, unknown>, name: string, value: unknown) => {
    originals.push([target, name, target[name]])
    target[name] = value
  }
  const logged: unknown[] = []
  try {
    patch(auth, "verifyRequestForUser", async (_req: unknown, id: string) => ({ valid: id === USER }))
    patch(db, "getFullUserData", async () => userData)
    patch(db, "getStoredUserProfile", async () => ({ avatarUrl: null, guilds: [] }))
    patch(db, "getPool", () => ({ dataExportRequest: { create: async (args: unknown) => logged.push(args) } }))

    const res = await GET(new NextRequest(`https://vectobeat.test/api/account/export?discordId=${USER}&format=json`))
    assert.equal(res.status, 200)
    assert.match(res.headers.get("content-type") ?? "", /application\/json/)
    assert.match(res.headers.get("content-disposition") ?? "", /vectobeat-data-123456789012345678\.json/)
    const body = await res.json()
    assert.equal(body.discordId, USER)
    assert.equal(body.account.profile.username, "tester")
    assert.equal(body.account.security.twoFactorSecret, undefined)
    assert.equal(logged.length, 1)

    const other = await GET(new NextRequest("https://vectobeat.test/api/account/export?discordId=999&format=json"))
    assert.equal(other.status, 401)
  } finally {
    while (originals.length) {
      const [target, name, value] = originals.pop()!
      target[name] = value
    }
  }
})

test("privacy policy and account page offer the JSON export", async () => {
  assert.match(documentText(privacy.de), /als PDF und in maschinenlesbarer Form als JSON/)
  assert.match(documentText(privacy.en), /as a PDF and in machine-readable form as JSON/)
  const fs = await import("node:fs")
  const path = await import("node:path")
  const page = fs.readFileSync(path.join(__dirname, "..", "app", "account", "page.tsx"), "utf8")
  assert.match(page, /handleDownloadData\("json"\)/)
})

test("security S11: every column of the exported models is either allowlisted or withheld", async () => {
  const fs = await import("node:fs")
  const path = await import("node:path")
  const { EXPORT_FIELDS, EXPORT_SECTIONS, WITHHELD_FIELDS } = await import("@/lib/account-export-json")
  const schema = fs.readFileSync(path.join(__dirname, "..", "prisma", "schema.prisma"), "utf8")
  const modelNames = new Set([...schema.matchAll(/^model (\w+) \{/gm)].map((match) => match[1]))
  for (const model of new Set(Object.values(EXPORT_SECTIONS))) {
    const body = schema.match(new RegExp(String.raw`^model ${model} \{([\s\S]*?)^\}`, "m"))?.[1]
    assert.ok(body, `model ${model} exists`)
    const columns = body
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("//") && !line.startsWith("@@"))
      .map((line) => line.split(/\s+/))
      .filter(([, type]) => type && !modelNames.has(type.replace(/[?[\]]/g, "")))
      .map(([name]) => name)
    const known = new Set([...EXPORT_FIELDS[model], ...WITHHELD_FIELDS[model]])
    for (const column of columns) assert.ok(known.has(column), `${model}.${column} is neither exported nor withheld`)
    for (const field of EXPORT_FIELDS[model]) assert.ok(columns.includes(field), `${model}.${field} is not a column`)
    for (const field of WITHHELD_FIELDS[model]) assert.ok(!EXPORT_FIELDS[model].includes(field), `${model}.${field} both ways`)
  }
})

test("security S11: unknown fields and the payload apiKey are not exported", () => {
  const out = buildJsonExport(
    USER,
    {
      profile: { discordId: USER, username: "tester", newColumn: "x", encryptedPayload: "enc" },
      security: { twoFactorEnabled: true, twoFactorLastStep: 42 },
      serverSettings: [{ guildId: "g1", settings: { webhookSecret: "whsec_1", theme: "dark" } }],
      somethingNew: { a: 1 },
    },
    { id: USER, username: "tester", email: "me@example.test", apiKey: "vb_key_1", guilds: [{ id: "g1", name: "G", icon: "i" }] },
    new Date("2026-11-19T00:00:00Z"),
  )
  const json = JSON.stringify(out)
  assert.doesNotMatch(json, /newColumn|encryptedPayload|twoFactorLastStep|whsec_1|vb_key_1|somethingNew|"icon"/)
  assert.match(json, /"theme":"dark"/)
  assert.match(json, /"email":"me@example.test"/)
})

/** Who of the team may see and change what (lib/team/roles.ts), and that routes ask it. */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { NextRequest } from "next/server"
import * as db from "@/lib/db"
import { AREAS, areasFor, isTeamRole, may, mayMerge, mayGiveRoles, mayReport, TEAM_ROLES } from "@/lib/team/roles"
import { requireTeam } from "@/lib/route-guards"
import { normalizeRole } from "@/lib/utils/normalization"

test("customers see nothing of the team area", () => {
  for (const role of ["member", "partner", "supporter", "", null, undefined, "ADMIN2", "constructor", "__proto__"]) {
    assert.equal(isTeamRole(role), false, String(role))
    assert.deepEqual(areasFor(role), [])
    for (const area of AREAS) {
      assert.equal(may(role, area), false)
      assert.equal(may(role, area, "change"), false)
    }
    assert.equal(mayMerge(role), false)
    assert.equal(mayGiveRoles(role), false)
    assert.equal(mayReport(role), false)
  }
})

test("whoever may change an area may see it, and every team role sees today's page", () => {
  for (const role of TEAM_ROLES) {
    assert.ok(may(role, "today"), role)
    for (const area of AREAS) if (may(role, area, "change")) assert.ok(may(role, area, "see"), `${role} ${area}`)
  }
})

test("the owner may do everything, and only the owner merges and gives roles", () => {
  for (const area of AREAS) assert.ok(may("admin", area, "change") || area === "today" || area === "logs", area)
  for (const role of TEAM_ROLES) {
    assert.equal(mayMerge(role), role === "admin", role)
    assert.equal(mayGiveRoles(role), role === "admin", role)
  }
})

test("each role gets its own areas", () => {
  assert.ok(may("support", "tickets", "change") && may("support", "mail", "change") && may("support", "people"))
  assert.ok(!may("support", "keys") && !may("support", "bot") && !may("support", "github", "change"))
  assert.ok(mayReport("support"), "support turns a ticket into an issue")
  assert.ok(may("developer", "github", "change") && may("developer", "errors", "change") && may("developer", "bot", "change"))
  assert.ok(!may("developer", "tickets") && !may("developer", "mail") && !may("developer", "people") && !may("developer", "keys"), "no customer data and no passwords")
  assert.ok(may("moderator", "forum", "change") && may("moderator", "appeals", "change") && !may("moderator", "tickets"))
  assert.deepEqual(areasFor("translator"), ["today", "translations"])
  assert.ok(may("translator", "translations", "change"))
})

test("the database keeps the new roles and turns unknown ones into members", () => {
  for (const role of TEAM_ROLES) assert.equal(normalizeRole(role), role)
  assert.equal(normalizeRole(" Developer "), "developer")
  assert.equal(normalizeRole("owner"), "member")
})

const dbx = db as unknown as Record<string, unknown>
const withRole = async (role: string, run: () => Promise<void>) => {
  const before = { verifyUserApiKey: dbx.verifyUserApiKey, getStoredUserProfile: dbx.getStoredUserProfile, getUserRole: dbx.getUserRole }
  dbx.verifyUserApiKey = (key: string) => key === "good"
  dbx.getStoredUserProfile = async (id: string) => ({ id, displayName: "Kim", username: "kim", guilds: [] })
  dbx.getUserRole = async () => role
  try {
    await run()
  } finally {
    Object.assign(dbx, before)
  }
}
const ask = (headers: Record<string, string> = {}, method = "GET") =>
  new NextRequest(new Request("https://vectobeat.test/api/team/x?discordId=111111111111111111", { method, headers }))

test("requireTeam: 401 without session, 403 for the wrong role or a foreign page, otherwise role and name", async () => {
  await withRole("support", async () => {
    const nobody = await requireTeam(ask(), "tickets", "see")
    assert.equal(!nobody.ok && nobody.response.status, 401)
    const wrong = await requireTeam(ask({ authorization: "Bearer good" }), "github", "change")
    assert.equal(!wrong.ok && wrong.response.status, 403)
    const foreign = await requireTeam(ask({ authorization: "Bearer good", origin: "https://evil.test" }, "POST"), "tickets", "change")
    assert.equal(!foreign.ok && foreign.response.status, 403)
    const good = await requireTeam(ask({ authorization: "Bearer good" }), "tickets", "change")
    assert.ok(good.ok)
    assert.equal(good.role, "support")
    assert.equal(good.name, "Kim")
  })
})

const ROOT = path.join(process.cwd(), "app", "api")
const TEAM_ROUTES = (fs.readdirSync(ROOT, { recursive: true }) as string[])
  .map((file) => file.split(path.sep).join("/"))
  .filter((file) => /^(admin|team)\/(.*\/)?route\.ts$/.test(file))

test("no admin route keeps its own list of roles", () => {
  assert.ok(TEAM_ROUTES.length >= 25, `found ${TEAM_ROUTES.length}`)
  for (const file of TEAM_ROUTES) {
    const source = fs.readFileSync(path.join(ROOT, file), "utf8")
    assert.doesNotMatch(source, /=== "operator"|"admin", "operator"/, file)
    assert.match(source, /require(?:Team|Settings)\(/, file)
  }
})

// Routes that write without a person of the team behind it, or keep their own log.
const LOGGED_ELSEWHERE: Record<string, string> = {
  "admin/logs/route.ts POST": "takes log lines from the bot",
  // lib/settings/service.ts, checked in tests/settings-access.test.ts.
  "team/settings/route.ts PATCH": "keepDraft",
  "team/settings/route.ts DELETE": "forgetDraft",
  "team/settings/[action]/route.ts POST": "each action writes its own entry",
  "admin/users/two-factor-unlock/route.ts POST": "recordAccountSecurityAudit writes the entry of the account",
}

test("every change of the team is written down before it happens", () => {
  for (const file of TEAM_ROUTES) {
    const handlers = fs.readFileSync(path.join(ROOT, file), "utf8").split(/(?=^export (?:async function|const) )/m)
    for (const handler of handlers) {
      const method = /^export (?:async function|const) (POST|PUT|PATCH|DELETE)\b/.exec(handler)?.[1]
      if (!method || `${file} ${method}` in LOGGED_ELSEWHERE) continue
      assert.match(handler, /auditTeam\(|audited\(|(?:change|answer|ask|create|save|review|decide|assign|set|comment|merge|import|add)\w*\(\{ actor/, `${file} ${method}`)
    }
  }
})

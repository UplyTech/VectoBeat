import test from "node:test"
import assert from "node:assert/strict"
import { handlerReachesCheck, type GuardSpec } from "./route-handler-auth"
import { sourceOf } from "./sources"
import { patch, db, GUILD, tables, OTHER, accessRoute, get, ME } from "./support/login-events"

test("a server admin's security log shows no sign-ins of other people", async () => {
  // OTHER holds the guild's paid plan; ME is a server admin with panel access.
  patch(db, "getUserSubscriptions", async (id: string) => [
    { id: "sub", discordId: id, discordServerId: GUILD, name: "Guild", tier: "enterprise", status: "active" },
  ])
  tables.subscription = [{ id: "sub", discordId: OTHER, guildId: GUILD, status: "active", tier: "enterprise" }]
  const res = await accessRoute.GET(get(`/api/control-panel/security/access?guildId=${GUILD}&discordId=${ME}`, ME))
  assert.equal(res.status, 200)
  const { logs } = await res.json()
  const logins = logs.filter((log: { type: string }) => log.type === "panel_login")
  assert.deepEqual(logins.map((log: { actorId: string }) => log.actorId), [ME])
  assert.doesNotMatch(JSON.stringify(logs), /198\.51\.100|Hamburg/)
})

test("the staff overview of users carries only the time of the last sign-in", async () => {
  tables.userProfile = [{ discordId: OTHER, username: "other", displayName: null, avatarUrl: null, guildCount: 0, lastSeen: new Date(), welcomeSentAt: null, profileSettings: null }]
  const users = await db.listAdminUsers()
  const other = users.find((user) => user.id === OTHER)
  assert.ok(other?.lastLogin, "lastLogin missing")
  assert.equal(other.lastLogin.ipAddress, null)
  assert.equal(other.lastLogin.location, null)
  assert.equal(other.lastLogin.userAgent, null)
})

test("route inventory: the own route needs the user guard, the staff route the staff guard", () => {
  const userGuard: GuardSpec[] = [{ module: "@/lib/route-guards", name: "requireUser" }]
  const staffGuard: GuardSpec[] = [{ module: "@/lib/route-guards", name: "requireTeam" }]
  assert.ok(handlerReachesCheck("app/api/account/security/login-events/route.ts", "GET", userGuard))
  assert.ok(handlerReachesCheck("app/api/admin/users/login-events/route.ts", "GET", staffGuard))
  // The own route must not be a staff-only route and vice versa.
  assert.ok(!handlerReachesCheck("app/api/account/security/login-events/route.ts", "GET", staffGuard))
  const staffSource = sourceOf("app/api/admin/users/login-events/route.ts")
  assert.ok(staffSource.indexOf("recordAccountSecurityAudit(") < staffSource.indexOf("loginEventsFor(targetId)"), "audit first")
})

test("sign-in rows are deleted after 90 days", async () => {
  const { RETENTION } = await import("@/lib/retention")
  assert.equal(RETENTION.loginEventDays, 90)
})

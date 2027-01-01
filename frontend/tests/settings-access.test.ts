/** Who gets to the settings: role, own pages, session, 2FA for ten minutes. And what bot, log and alarm hear. */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { authenticator } from "./authenticator"
import { hashSessionToken } from "@/lib/session"
import { setting, takeSnapshot } from "@/lib/settings"
import { CONFIRMED_MS, requireSettings } from "@/lib/settings/access"
import { applySettings, backUpSettings, keepDraft, restoreSettings, settingsPage } from "@/lib/settings/service"
import { readPage, takeOver } from "@/lib/settings/store"
import { TEAM_ROLES } from "@/lib/team/roles"
import { inside, answerOf, ask, free, confirm, SECRET, KIM, GUARD, code } from "./support/settings-access"

test("only owner and operations get in, and not before a code", async () => {
  for (const role of [...TEAM_ROLES, "member"]) {
    await inside(role, true, async ({ db }) => {
      const wanted = role === "admin" || role === "operator" ? "403 two_factor_code" : "403 forbidden"
      assert.equal(await answerOf(await requireSettings(ask(), "see", { ...free, db })), wanted, role)
      assert.equal(await answerOf(await requireSettings(ask("PATCH"), "change", { ...free, db })), wanted, role)
      if (wanted.endsWith("forbidden")) assert.equal((await confirm(db, authenticator.generate(SECRET))).status, 403)
    })
  }
})

test("without 2FA there is no way in, only the hint to set it up", async () => {
  await inside("admin", false, async ({ db }) => {
    assert.equal(await answerOf(await requireSettings(ask(), "see", { ...free, db })), "403 two_factor_setup")
    assert.deepEqual((await confirm(db, "123456")).body, { error: "two_factor_setup" })
  })
})

test("a code opens the settings for ten minutes and for this session only", async () => {
  await inside("admin", true, async ({ db, tables }) => {
    assert.equal((await confirm(db, authenticator.generate(SECRET))).status, 200)
    assert.equal(tables.teamAudit[0].action, "settings_open")
    assert.equal(await answerOf(await requireSettings(ask(), "see", { ...free, db })), "in")
    const later = (ms: number) => () => new Date(Date.now() + ms)
    assert.equal(await answerOf(await requireSettings(ask(), "see", { ...free, db, now: later(CONFIRMED_MS - 5000) })), "in")
    assert.equal(await answerOf(await requireSettings(ask(), "see", { ...free, db, now: later(CONFIRMED_MS + 1000) })), "403 two_factor_code")
    tables.userSession.push({ discordId: KIM, sessionHash: hashSessionToken("other"), revokedAt: null })
    assert.equal(await answerOf(await requireSettings(ask("GET", {}, "other"), "see", { ...free, db })), "403 two_factor_code")
    tables.userSecurity[0].twoFactorEnabled = false
    assert.equal(await answerOf(await requireSettings(ask(), "see", { ...free, db })), "403 two_factor_setup", "switched off in between")
  })
})

test("wrong codes count like at the sign-in and end the session", async () => {
  await inside("admin", true, async ({ db, tables }) => {
    const wrong = authenticator.generate(SECRET) === "000000" ? "111111" : "000000"
    for (let round = 0; round < 4; round += 1) assert.deepEqual(await confirm(db, wrong), { status: 400, body: { error: "code_wrong" } })
    assert.equal((await confirm(db, wrong)).status, 401)
    assert.ok(tables.userSession[0].revokedAt)
    assert.equal(tables.settingAccess?.length ?? 0, 0)
  })
})

test("a code works once, a key of an account not at all, and foreign pages neither", async () => {
  await inside("admin", true, async ({ db }) => {
    const now = authenticator.generate(SECRET)
    assert.equal((await confirm(db, now)).status, 200)
    assert.equal((await confirm(db, now)).status, 400)
    assert.equal(await answerOf(await requireSettings(ask("GET", {}, "account-key"), "see", { ...free, db })), "403 session_needed")
    assert.equal(await answerOf(await requireSettings(ask("PATCH", { origin: "https://evil.test" }), "change", { ...free, db })), "403 forbidden")
    assert.equal(await answerOf(await requireSettings(ask("PATCH", { "content-type": "text/plain" }), "change", { ...free, db })), "403 forbidden")
    assert.equal(await answerOf(await requireSettings(ask(), "see", { db, limit: async () => false })), "429 too_many_requests")
  })
})

test("every route of the settings asks for access first, and the old way past it is gone", () => {
  const root = path.join(__dirname, "..", "app/api")
  const page = fs.readFileSync(path.join(root, "team/settings/route.ts"), "utf8")
  assert.equal(page.match(/export async function/g)?.length, page.match(/await requireSettings\(/g)?.length)
  assert.match(fs.readFileSync(path.join(root, "team/settings/[action]/route.ts"), "utf8"), /requireSettings\(request, "change"/)
  assert.ok(!fs.existsSync(path.join(root, "admin/env/route.ts")))
})

test("applying is logged and reported without values, reaches this process at once and tells the bot", async () => {
  await inside("admin", true, async ({ db, tables }) => {
    await takeOver(db, { TEAM_ALERT_EMAIL: "old@test.de" })
    takeSnapshot({ mode: "ready", version: 1, values: { TEAM_ALERT_EMAIL: "old@test.de" } })
    await keepDraft(GUARD, [{ key: "TEAM_ALERT_EMAIL", value: "new@test.de" }, { key: "STRIPE_SECRET_KEY", value: "sk_test_topsecret" }, { key: "YOUTUBE_ENABLED", value: "true" }], { db })
    const heard: Array<{ kind: string; to?: string }> = []
    const events: string[] = []
    const stamp = (await readPage(1, db))!.stamp
    assert.deepEqual(await applySettings(GUARD, stamp, {
      db,
      alarm: async (kind, _what, deps) => { heard.push({ kind, to: deps?.env?.TEAM_ALERT_EMAIL }); return true },
      announce: async (version) => void events.push(`redis ${version}`),
      tellBot: async () => events.push("bot"),
      repaint: () => void events.push("pages"),
    }), { version: 2, count: 3 })
    assert.equal(setting("STRIPE_SECRET_KEY"), "sk_test_topsecret")
    assert.deepEqual(heard, [{ kind: "settings", to: "old@test.de" }, { kind: "settings", to: "new@test.de" }])
    assert.deepEqual(events, ["redis 2", "pages", "bot"])
    assert.deepEqual(tables.teamAudit.map((row) => [row.action, row.ok]), [["settings_draft", true], ["settings_apply", true]])
    assert.match(String(tables.teamAudit[1].target), /STRIPE_SECRET_KEY/)
    assert.doesNotMatch(JSON.stringify(tables.teamAudit), /topsecret|test\.de/)
  })
})

test("without a log entry nothing changes", async () => {
  await inside("admin", true, async ({ db, tables }) => {
    await takeOver(db, {})
    const broken = new Proxy(db, { get: (target, name) => (name === "teamAudit" ? { create: async () => { throw new Error("full") } } : target[name as string]) })
    const quiet = console.error
    console.error = () => undefined
    await assert.rejects(keepDraft(GUARD, [{ key: "SMTP_USER", value: "kim" }], { db: broken }), code("log_unavailable"))
    console.error = quiet
    assert.equal(tables.settingDraft?.length ?? 0, 0)
  })
})

test("only the owner downloads a backup, and loading one only prepares", async () => {
  await inside("admin", true, async ({ db, tables }) => {
    await takeOver(db, { SMTP_HOST: "mail.test", SMTP_PASS: "very-secret-password" })
    const quiet = { alarm: async () => true }
    await assert.rejects(backUpSettings({ ...GUARD, role: "operator" }, "a long password", { db, ...quiet }), code("owner_only"))
    const { file } = await backUpSettings(GUARD, "a long password", { db, ...quiet })
    tables.settingValue = []
    assert.deepEqual(await restoreSettings(GUARD, file, "a long password", { db }), { count: 2, left: [] })
    assert.equal(tables.settingValue.length, 0)
    assert.equal(tables.settingDraft.length, 2)
  })
})

test("the page warns when an open door stands in the .env, and shows fixed values only as set or missing", async () => {
  await inside("admin", true, async ({ db }) => {
    await takeOver(db, {})
    const env = { SKIP_API_AUTH: "1", DATABASE_URL: "mysql://user:topsecret@db/x" }
    const page = await settingsPage({ role: "operator" }, "2027-01-01T00:00:00Z", db, env)
    assert.ok("version" in page && page.openDoor && !page.mayBackUp)
    assert.deepEqual("fixed" in page && page.fixed.find((entry) => entry.key === "DATABASE_URL"), { key: "DATABASE_URL", set: true })
    assert.doesNotMatch(JSON.stringify(page), /topsecret/)
  })
})

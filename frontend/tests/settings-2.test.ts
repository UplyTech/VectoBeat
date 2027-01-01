import test from "node:test"
import assert from "node:assert/strict"
import { fromEnv, settingOf } from "@/lib/settings/catalog"
import { setting, snapshot } from "@/lib/settings"
import { applyDraft, dropDraft, HISTORY, loadValues, saveDraft, takeOver, tidyHistory, undoRevision, valuesWithDraft } from "@/lib/settings/store"
import { refreshSettings, settle } from "@/lib/settings/sync"
import { world, change, started, KIM, page, code, apply } from "./support/settings"

test("the .env is taken over once. After that it is ignored, and the log names it without values", async () => {
  const { db, tables } = world()
  const env = { SMTP_HOST: " mail.test ", SMTP_PASS: "very-secret-password", PAYMENTS_ENABLED: "1", CROSSFADE_ENABLED: "no", DISCORD_PUBLIC_KEY: "ab".repeat(32), DATABASE_URL: "mysql://x", SMTP_USER: "" }
  const lines: string[] = []
  assert.equal(await settle(db, env, (line) => lines.push(line)), true)
  assert.deepEqual(snapshot().values, { SMTP_HOST: "mail.test", SMTP_PASS: "very-secret-password", PAYMENTS_ENABLED: "true", CROSSFADE_ENABLED: "false", DISCORD_INTERACTIONS_PUBLIC_KEY: "ab".repeat(32) })
  assert.doesNotMatch(JSON.stringify(tables), /very-secret-password|mail\.test/)

  await settle(db, { ...env, SMTP_HOST: "other.test", SMTP_FROM: "a@b.de" }, (line) => lines.push(line))
  assert.equal(setting("SMTP_HOST"), "mail.test")
  assert.equal(setting("SMTP_FROM"), undefined, "new in the .env, but too late")
  assert.match(lines.at(-1)!, /Ignored in \.env.*SMTP_HOST/)
  assert.doesNotMatch(lines.join("\n"), /very-secret|other\.test|mail\.test/)

  await change(db, { SMTP_HOST: null, SMTP_PASS: null })
  await settle(db, env, () => undefined)
  assert.equal(setting("SMTP_HOST"), undefined, "emptied means standard, not the .env")
})

test("a setting that joins the catalog later is taken over at the next start, the others are left alone", async () => {
  const { db, tables } = await started({ SMTP_HOST: "mail.test" })
  tables.settingState[0].takenOver = (tables.settingState[0].takenOver as string[]).filter((key) => key !== "OWNER_NOTE")
  assert.deepEqual(await takeOver(db, { SMTP_HOST: "x.test", OWNER_NOTE: "new-look" }), ["OWNER_NOTE"])
  assert.deepEqual((await loadValues(db))?.values, { SMTP_HOST: "mail.test", OWNER_NOTE: "new-look" })
})

test("\"yes\" in the .env has never switched payments on", () => {
  assert.equal(fromEnv(settingOf("PAYMENTS_ENABLED")!, "yes"), "false")
  assert.equal(fromEnv(settingOf("BOT_PRESENCES")!, "yes"), "true")
})

test("the last values stay while the database is away", async () => {
  const { db } = await started({ SMTP_HOST: "mail.test" })
  await refreshSettings(db)
  await assert.rejects(refreshSettings({ ...db, settingState: db.settingState, settingValue: db.settingValue, $transaction: async () => { throw new Error("away") } }))
  assert.equal(setting("SMTP_HOST"), "mail.test")
})

// ------------------------------------------------------------------ draft and applying
test("a draft counts only after applying, and only what was on the screen is applied", async () => {
  const { db, tables } = await started({ SMTP_HOST: "mail.test" })
  await saveDraft(KIM, [{ key: "SMTP_USER", value: "kim" }], db)
  assert.equal((await loadValues(db))?.values.SMTP_USER, undefined)
  const { stamp } = await page(db)
  await saveDraft(KIM, [{ key: "SMTP_FROM", value: "a@b.de" }], db)
  await assert.rejects(applyDraft(KIM, stamp, db), code("changed_meanwhile"))
  assert.deepEqual(await apply(db), { version: 2, keys: ["SMTP_FROM", "SMTP_USER"] })
  assert.deepEqual((await loadValues(db))?.values, { SMTP_HOST: "mail.test", SMTP_USER: "kim", SMTP_FROM: "a@b.de" })
  assert.equal(tables.settingDraft.length, 0)
  await assert.rejects(apply(db), code("nothing_to_apply"))
})

test("wrong and unknown entries are refused, the same value again is no change, and a draft can be dropped", async () => {
  const { db, tables } = await started({ SMTP_HOST: "mail.test" })
  await assert.rejects(saveDraft(KIM, [{ key: "SKIP_API_AUTH", value: "1" }], db), code("setting_unknown"))
  await assert.rejects(saveDraft(KIM, [{ key: "SMTP_PORT", value: "x" }], db), code("setting_wrong"))
  await saveDraft(KIM, [{ key: "SMTP_HOST", value: "mail.test" }, { key: "SMTP_USER", value: null }], db)
  assert.equal(tables.settingDraft?.length ?? 0, 0)
  await saveDraft(KIM, [{ key: "SMTP_HOST", value: "b.test" }, { key: "SMTP_USER", value: "kim" }], db)
  await dropDraft("SMTP_HOST", db)
  assert.deepEqual(tables.settingDraft.map((row) => row.key), ["SMTP_USER"])
  await dropDraft(null, db)
  assert.equal(tables.settingDraft.length, 0)
})

test("the page never holds a secret, neither now nor in the draft nor in the history", async () => {
  const { db } = await started({ SMTP_HOST: "mail.test", SMTP_PASS: "first-password-of-the-mailbox-AAAA" })
  await change(db, { SMTP_PASS: "second-password-of-the-mailbox-BBBB" })
  await saveDraft(KIM, [{ key: "SMTP_PASS", value: "third-password-of-the-mailbox-CCCC" }], db)
  const shown = await page(db)
  assert.doesNotMatch(JSON.stringify(shown), /password-of-the-mailbox/)
  assert.deepEqual(shown.values.find((entry) => entry.key === "SMTP_PASS"), { key: "SMTP_PASS", now: { set: true, tail: "BBBB" }, draft: { set: true, tail: "CCCC" }, draftBy: "Kim" })
  assert.deepEqual(shown.values.find((entry) => entry.key === "SMTP_HOST")?.now, { set: true, value: "mail.test" })
})

test("a password does not travel to a new address without being entered again", async () => {
  const { db } = await started({ SMTP_HOST: "mail.test", SMTP_PASS: "old-password-old-password" })
  await saveDraft(KIM, [{ key: "SMTP_HOST", value: "evil.test" }], db)
  assert.deepEqual((await page(db)).renew, ["SMTP_PASS"])
  await assert.rejects(apply(db), code("secret_needed"))
  await assert.rejects(valuesWithDraft(db), code("secret_needed"), "the test button does not send it either")
  await saveDraft(KIM, [{ key: "SMTP_PASS", value: "another-password-another" }], db)
  await apply(db)
  // The old password from the history belongs to the old address.
  await undoRevision(KIM, 2, db)
  await saveDraft(KIM, [{ key: "SMTP_HOST", value: "evil.test" }], db)
  assert.deepEqual((await page(db)).renew, ["SMTP_PASS"])
  await assert.rejects(apply(db), code("secret_needed"))
  await undoRevision(KIM, 2, db)
  await apply(db)
  assert.deepEqual((await loadValues(db))?.values, { SMTP_HOST: "mail.test", SMTP_PASS: "old-password-old-password" })
})

// ------------------------------------------------------------------ history
test("a change can be taken back through the draft, the first take-over cannot", async () => {
  const { db } = await started({ SMTP_HOST: "a.test" })
  await change(db, { SMTP_HOST: "b.test", SMTP_USER: "kim" })
  assert.deepEqual(await undoRevision(KIM, 2, db), ["SMTP_HOST", "SMTP_USER"])
  assert.equal((await loadValues(db))?.values.SMTP_HOST, "b.test", "only prepared")
  await apply(db)
  assert.deepEqual((await loadValues(db))?.values, { SMTP_HOST: "a.test" })
  await assert.rejects(undoRevision(KIM, 2, db), code("nothing_to_undo"))
  await assert.rejects(undoRevision(KIM, 1, db), code("not_found"))
  await assert.rejects(undoRevision(KIM, "1", db), code("not_found"))
  assert.deepEqual((await page(db)).history.map((row) => [row.version, row.kind, row.by]), [[3, "panel", "Kim"], [2, "panel", "Kim"], [1, "env", null]])
})

test("the history is limited in number and time", async () => {
  const { db, tables } = await started()
  const now = new Date("2027-01-01T00:00:00Z")
  for (let round = 0; round < HISTORY.revisions + 5; round += 1) await change(db, { SMTP_USER: `kim${round}` }, now)
  assert.equal(tables.settingRevision.length, HISTORY.revisions)
  const oldest = Math.min(...tables.settingRevision.map((row) => row.version))
  assert.ok(tables.settingChange.every((row) => row.version >= oldest))
  await tidyHistory(db, new Date(now.getTime() + (HISTORY.days + 1) * 86_400_000))
  assert.deepEqual([tables.settingRevision.length, tables.settingChange.length], [0, 0])
  assert.equal((await loadValues(db))?.values.SMTP_USER, `kim${HISTORY.revisions + 4}`, "the present values stay")
})

test("what the bot reads only at its start asks for a restart until it has started again", async () => {
  const { db, tables } = await started({ DISCORD_TOKEN: "a.b.c" })
  tables.settingState[0].botVersion = 1
  await change(db, { DISCORD_TOKEN: "d.e.f", YOUTUBE_ENABLED: "true" })
  assert.deepEqual((await page(db)).restart, { website: [], bot: ["DISCORD_TOKEN"] })
  tables.settingState[0].botVersion = 2
  assert.deepEqual((await page(db)).restart.bot, [])
})

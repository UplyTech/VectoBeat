/** Settings in the Control Panel: catalog, encryption, taking over the .env, draft, applying, history, backup and the test buttons. */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { AREA_WORDS, BOT_KEYS, FIXED, fromEnv, problemOf, settingOf, SETTINGS, tailOf } from "@/lib/settings/catalog"
import { forgetSnapshot, setting, settingsEnv, snapshot, takeSnapshot } from "@/lib/settings"
import { seal, unseal } from "@/lib/settings/seal"
import { checkAddress } from "@/lib/settings/addresses"
import { makeBackup, readBackup } from "@/lib/settings/backup"
import { probe, type ProbeDeps } from "@/lib/settings/probes"
import { applyDraft, dropDraft, HISTORY, loadValues, readPage, saveDraft, takeOver, tidyHistory, undoRevision, valuesWithDraft } from "@/lib/settings/store"
import { refreshSettings, settle } from "@/lib/settings/sync"
import { TeamError } from "@/lib/team/errors"
import { createFakePrisma, type Row } from "./fake-prisma"

const KIM = { discordId: "111111111111111111", name: "Kim" }
const code = (wanted: string) => (error: unknown) => error instanceof TeamError && error.code === wanted
const world = () => {
  const tables: Record<string, Row[]> = {}
  return { tables, db: createFakePrisma(tables, { settingRevision: { createdAt: new Date() } }) as Record<string, any> }
}
const started = async (env: Record<string, string> = {}) => {
  const at = world()
  await takeOver(at.db, env)
  return at
}
const page = async (db: Record<string, any>) => (await readPage(null, db))!
const apply = async (db: Record<string, any>, now?: Date) => applyDraft(KIM, (await page(db)).stamp, db, now)
const change = async (db: Record<string, any>, values: Record<string, string | null>, now?: Date) => {
  await saveDraft(KIM, Object.entries(values).map(([key, value]) => ({ key, value })), db)
  return apply(db, now)
}
test.afterEach(() => forgetSnapshot())

// ------------------------------------------------------------------ catalog
test("every variable the code reads is in the catalog, either managed or fixed, and none twice", () => {
  const all = [...SETTINGS.flatMap((entry) => [entry.key, ...(entry.aliases ?? [])]), ...FIXED.map((entry) => entry.key)]
  assert.equal(new Set(all).size, all.length)
  const known = new Set([...all, "NEXT_PHASE", "NEXT_RUNTIME", "VECTOBEAT_TOKEN"])
  const root = path.join(__dirname, "..")
  const files = (folder: string): string[] => fs.readdirSync(path.join(root, folder), { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? files(`${folder}/${entry.name}`) : /\.(ts|tsx|mjs)$/.test(entry.name) ? [`${folder}/${entry.name}`] : []))
  const managed = new Set(SETTINGS.map((entry) => entry.key))
  for (const file of [...files("app"), ...files("lib"), ...files("components"), "proxy.ts", "instrumentation.ts"]) {
    for (const [, name] of fs.readFileSync(path.join(root, file), "utf8").matchAll(/process\.env\.([A-Z][A-Z0-9_]+)/g)) {
      assert.ok(known.has(name), `${file} reads ${name}, which is not in lib/settings/catalog.ts`)
      assert.ok(!managed.has(name), `${file} reads ${name} past the settings`)
    }
  }
  const bot = ["src/configs/settings.py", "config.yml"].map((file) => fs.readFileSync(path.join(root, "../bot", file), "utf8")).join("\n")
  for (const [, first, second] of bot.matchAll(/(?:getenv|_from_env)\("([A-Z_0-9]+)"|\$\{([A-Z_0-9]+)[:}]/g)) {
    const name = first ?? second
    if (name === "VAR") continue
    assert.ok(known.has(name), `the bot reads ${name}, which is not in the catalog`)
    if (managed.has(name)) assert.ok(BOT_KEYS.includes(name), `${name} has to reach the bot`)
  }
})

test("what opens a door or holds the keys stays in the .env", () => {
  const fixed = new Set(FIXED.map((entry) => entry.key))
  for (const key of ["DATABASE_URL", "REDIS_PASSWORD", "DATA_ENCRYPTION_KEY", "TWO_FACTOR_ENCRYPTION_KEY", "NEXTAUTH_SECRET", "SECRET_KEY", "PAGEVIEW_IP_HMAC_SECRET", "CONTROL_PANEL_API_KEY", "STATUS_API_KEY", "STATUS_CONTROL_STOP_CMD", "SKIP_API_AUTH", "TRUST_CLOUDFLARE", "TRUSTED_PROXY_HOPS", "RATE_LIMIT_IP_HEADER", "NODE_ENV", "NEXT_PUBLIC_URL", "DISCORD_CLIENT_SECRET", "UPLYTECH_JWKS_URL", "MAINTENANCE_MODE"]) {
    assert.ok(fixed.has(key), key)
    assert.equal(settingOf(key), null, key)
  }
  assert.ok(SETTINGS.every((entry) => !entry.key.startsWith("NEXT_PUBLIC_")))
})

test("names and explanations are there in both languages and in plain words", () => {
  for (const entry of SETTINGS) {
    for (const words of [entry.name, entry.help, ...(entry.ask ? [entry.ask] : [])]) {
      assert.ok(words.en && words.de, entry.key)
      assert.doesNotMatch(words.de + words.en, /[–—]|!(?!play)|\bSong\b/, entry.key)
    }
    if (entry.standard !== undefined) assert.equal(problemOf(entry, entry.standard), null, `${entry.key}: its own standard`)
    assert.ok(entry.area in AREA_WORDS)
  }
  assert.ok(settingOf("PAYMENTS_ENABLED")?.ask && settingOf("YOUTUBE_ENABLED")?.ask)
  assert.deepEqual([settingOf("PAYMENTS_ENABLED")?.standard, settingOf("YOUTUBE_ENABLED")?.standard], ["false", "false"])
})

test("values are checked, and a line break never gets through", () => {
  const wrong = (key: string, value: string) => problemOf(settingOf(key)!, value)
  assert.equal(wrong("SMTP_USER", "a\nSKIP_API_AUTH=1"), "characters")
  assert.equal(wrong("SMTP_PORT", "70000"), "number")
  assert.equal(wrong("SMTP_PORT", "465"), null)
  assert.equal(wrong("SENTRY_BASE_URL", "http://sentry.io"), "url")
  assert.equal(wrong("SENTRY_BASE_URL", "https://me:pass@sentry.io"), "url")
  assert.equal(wrong("SENTRY_DSN", "https://abc@o1.ingest.de.sentry.io/2"), null)
  assert.equal(wrong("UPLYTECH_API_URL", "http://uplytech:8000"), null)
  assert.equal(wrong("UPLYTECH_API_URL", "http://uplytech.example"), "url")
  assert.equal(wrong("TEAM_ALERT_WEBHOOK", "https://evil.test/api/webhooks/1/x"), "form")
  assert.equal(wrong("STRIPE_SECRET_KEY", "pk_test_1"), "form")
  assert.equal(wrong("LAVALINK_NODES", '[{"name":"a","host":"b"}]'), "json")
  assert.equal(wrong("LAVALINK_NODES", '[{"name":"a","host":"b","password":"c"}]'), null)
  assert.equal(wrong("SMTP_FROM", "VectoBeat <support@uplytech.de>"), null)
  assert.equal(wrong("LAUNCH_AT", "soon"), "date")
})

test("a secret shows its end at most, and less when it is short", () => {
  const entry = settingOf("SMTP_PASS")!
  assert.equal(tailOf(entry, "short"), "")
  assert.equal(tailOf(entry, "elevenchars"), "")
  assert.equal(tailOf(entry, "fourteen-chars"), "rs")
  assert.equal(tailOf(entry, "a-long-password-of-many-characters-9XyZ"), "9XyZ")
  assert.equal(tailOf(settingOf("LAVALINK_NODES")!, `[{"host":"a","password":"${"x".repeat(40)}"}]`), "")
})

// ------------------------------------------------------------------ encryption
test("values are encrypted, tied to their name, and unreadable with another key", () => {
  const sealed = seal("SMTP_PASS", "hunter2-hunter2")
  assert.doesNotMatch(JSON.stringify(sealed), /hunter2/)
  assert.equal(unseal("SMTP_PASS", sealed), "hunter2-hunter2")
  assert.equal(unseal("SMTP_USER", sealed), null, "moved to another setting")
  assert.equal(unseal("SMTP_PASS", { ...sealed, payload: Buffer.from("x").toString("base64") }), null)
  assert.notEqual(seal("SMTP_PASS", "a").iv, seal("SMTP_PASS", "a").iv)
  const before = process.env.DATA_ENCRYPTION_KEY
  process.env.DATA_ENCRYPTION_KEY = "another_key_another_key_another_key"
  try {
    assert.equal(unseal("SMTP_PASS", sealed), null)
  } finally {
    process.env.DATA_ENCRYPTION_KEY = before
  }
})

// ------------------------------------------------------------------ reading
test("without a start process.env counts, with one it is ignored, and before the database answers the standard counts", () => {
  process.env.SMTP_HOST = "from.env"
  process.env.NEXT_PUBLIC_DISCORD_PUBLIC_KEY = "ab"
  try {
    assert.equal(setting("SMTP_HOST"), "from.env")
    assert.equal(setting("DISCORD_INTERACTIONS_PUBLIC_KEY"), "ab", "older names")
    assert.equal(settingsEnv(), process.env)
    takeSnapshot({ mode: "waiting" })
    assert.equal(setting("SMTP_HOST"), undefined)
    takeSnapshot({ mode: "ready", version: 3, values: { SMTP_USER: "kim" } })
    assert.equal(setting("SMTP_HOST"), undefined)
    assert.equal(setting("DISCORD_INTERACTIONS_PUBLIC_KEY"), undefined)
    assert.equal(settingsEnv().SMTP_HOST, undefined)
    assert.equal(settingsEnv().SMTP_USER, "kim")
    assert.equal(settingsEnv().DATABASE_URL, process.env.DATABASE_URL, "what stays in the .env is still there")
    assert.throws(() => setting("DATABASE_URL"), /not in the settings catalog/)
  } finally {
    delete process.env.SMTP_HOST
    delete process.env.NEXT_PUBLIC_DISCORD_PUBLIC_KEY
  }
})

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

test("with another DATA_ENCRYPTION_KEY values are marked as unreadable, and the .env stays ignored", async () => {
  const { db } = await started({ SMTP_HOST: "mail.test" })
  const before = process.env.DATA_ENCRYPTION_KEY
  process.env.DATA_ENCRYPTION_KEY = "another_key_another_key_another_key"
  const quiet = console.error
  console.error = () => undefined
  try {
    await settle(db, { SMTP_HOST: "env.test" }, () => undefined)
    assert.equal(setting("SMTP_HOST"), undefined)
    assert.deepEqual((await page(db)).values.find((entry) => entry.key === "SMTP_HOST")?.now, { set: true, unreadable: true })
  } finally {
    console.error = quiet
    process.env.DATA_ENCRYPTION_KEY = before
  }
})

// ------------------------------------------------------------------ backup
test("a backup opens only with its password and leads back to the old values", async () => {
  const values = { SMTP_HOST: "mail.test", SMTP_PASS: "very-secret-password" }
  await assert.rejects(makeBackup(values, "short"), code("password_length"))
  const file = JSON.parse(JSON.stringify(await makeBackup(values, "a long password")))
  assert.doesNotMatch(JSON.stringify(file), /secret|mail\.test|SMTP/)
  await assert.rejects(readBackup(file, "another password", {}), code("backup_locked"))
  await assert.rejects(readBackup({ ...file, data: Buffer.from("changed").toString("base64") }, "a long password", {}), code("backup_locked"))
  await assert.rejects(readBackup({ hello: 1 }, "a long password", {}), code("backup_unknown"))
  await assert.rejects(readBackup(null, "a long password", {}), code("backup_unknown"))
  const { wishes, left } = await readBackup(file, "a long password", { SMTP_HOST: "mail.test", SMTP_USER: "new" })
  assert.deepEqual(wishes, [{ key: "SMTP_PASS", value: "very-secret-password" }, { key: "SMTP_USER", value: null }])
  assert.deepEqual(left, [])
  const odd = await makeBackup({ SKIP_API_AUTH: "1", SMTP_PORT: "x" }, "a long password")
  assert.deepEqual(await readBackup(odd, "a long password", {}), { wishes: [], left: ["SKIP_API_AUTH", "SMTP_PORT"] })
})

// ------------------------------------------------------------------ addresses and test buttons
test("addresses must not lead into our own network", async () => {
  const resolve = async (host: string) => ({ "inside.test": ["10.0.0.5"], "meta.test": ["169.254.169.254"], "fine.test": ["93.184.216.34"], lavalink: ["172.18.0.4"] })[host] ?? []
  const check = (key: string, value: string) => checkAddress(settingOf(key)!, value, resolve, true)
  await check("SECURITY_ALERT_WEBHOOK_URL", "https://fine.test/x")
  await check("LAVALINK_HOST", "lavalink")
  await assert.rejects(check("SECURITY_ALERT_WEBHOOK_URL", "https://inside.test/x"), code("setting_own_network"))
  await assert.rejects(check("SECURITY_ALERT_WEBHOOK_URL", "https://127.0.0.1/x"), code("setting_own_network"))
  await assert.rejects(check("EXCHANGE_RATES_URL", "https://[::1]/x"), code("setting_own_network"))
  await assert.rejects(check("LAVALINK_HOST", "localhost"), code("setting_own_network"))
  await assert.rejects(check("LAVALINK_HOST", "meta.test"), code("setting_own_network"))
  await assert.rejects(check("LAVALINK_NODES", '[{"host":"meta.test","password":"x"}]'), code("setting_own_network"))
})

test("the test buttons say only how it went, and Stripe is only read", async () => {
  const asked: Array<{ url: string; method: string }> = []
  const deps = (env: Record<string, string>, status = 200, more: Partial<ProbeDeps> = {}): ProbeDeps => ({
    env, ownEmail: "kim@test.de", language: "de", mayReach: async () => true,
    fetcher: (async (url: URL | string, init?: RequestInit) => {
      asked.push({ url: String(url), method: init?.method ?? "GET" })
      return new Response("secret answer", { status })
    }) as typeof fetch,
    ...more,
  })
  const stripe = { STRIPE_SECRET_KEY: "sk_test_abc", STRIPE_PRICE_PRO_MONTHLY: "price_1" }
  assert.deepEqual(await probe("payments", deps(stripe)), [{ what: "stripe", result: "ok" }, { what: "stripe_price", which: "pro monthly", result: "ok" }])
  assert.ok(asked.every((entry) => entry.method === "GET" && entry.url.startsWith("https://api.stripe.com/v1/prices")))
  assert.deepEqual(await probe("payments", deps(stripe, 401)), [{ what: "stripe", result: "refused" }])
  assert.deepEqual(await probe("music", deps({ LAVALINK_NODES: '[{"name":"eu","host":"l","port":1,"password":"p"}]' })), [{ what: "lavalink", which: "eu", result: "ok" }])
  assert.deepEqual(await probe("music", deps({ LAVALINK_PASSWORD: "x" }, 200, { mayReach: async () => false })), [{ what: "lavalink", which: "main", result: "wrong" }])
  const sent: string[] = []
  const smtp = { SMTP_HOST: "mail.test", SMTP_USER: "u", SMTP_PASS: "p" }
  assert.deepEqual((await probe("mail", deps(smtp, 200, { mail: async (_env, mail) => void sent.push(mail.to) })))[0], { what: "smtp", result: "ok" })
  assert.deepEqual(sent, ["kim@test.de"], "only to the own address")
  assert.deepEqual((await probe("mail", deps(smtp, 200, { mail: async () => { throw Object.assign(new Error("535 p"), { code: "EAUTH" }) } })))[0], { what: "smtp", result: "refused" })
  assert.deepEqual((await probe("mail", deps(smtp, 200, { ownEmail: null })))[0], { what: "smtp", result: "no_address" })
})

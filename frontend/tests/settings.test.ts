/** Settings in the Control Panel: catalog, encryption, taking over the .env, draft, applying, history, backup and the test buttons. */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { AREA_WORDS, BOT_KEYS, FIXED, problemOf, settingOf, SETTINGS, tailOf } from "@/lib/settings/catalog"
import { setting, settingsEnv, takeSnapshot } from "@/lib/settings"
import { seal, unseal } from "@/lib/settings/seal"
import "./support/settings"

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

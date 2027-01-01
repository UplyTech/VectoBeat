import test from "node:test"
import assert from "node:assert/strict"
import { settingOf } from "@/lib/settings/catalog"
import { setting } from "@/lib/settings"
import { checkAddress } from "@/lib/settings/addresses"
import { makeBackup, readBackup } from "@/lib/settings/backup"
import { probe, type ProbeDeps } from "@/lib/settings/probes"
import { settle } from "@/lib/settings/sync"
import { started, page, code } from "./support/settings"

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
  await check("SENTRY_BASE_URL", "https://fine.test/x")
  await check("LAVALINK_HOST", "lavalink")
  await assert.rejects(check("SENTRY_BASE_URL", "https://inside.test/x"), code("setting_own_network"))
  await assert.rejects(check("SENTRY_BASE_URL", "https://127.0.0.1/x"), code("setting_own_network"))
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

/** The pass of the UplyTech API for /api/central/v1: what is accepted and every way we know to cheat. */
import test from "node:test"
import assert from "node:assert/strict"
import { createHmac, generateKeyPairSync, sign, type KeyObject } from "node:crypto"
import { AssertionRefused, checkAssertion, createKeySource } from "@/lib/uplytech/assertion"
import { memoryStore, type Store } from "@/lib/uplytech/store"

const NOW = 1_800_000_000_000
const CONFIG = { issuer: "https://api.test", audience: "svc:vectobeat", jwksUrl: "https://api.test/.well-known/jwks.json" }
const PATH = "/api/central/v1/guilds/123456789012345678/settings"
const good = generateKeyPairSync("ec", { namedCurve: "P-256" })
const other = generateKeyPairSync("ec", { namedCurve: "P-256" })
const jwk = { ...good.publicKey.export({ format: "jwk" }), kid: "k1", alg: "ES256", use: "sig" }

const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url")
let counter = 0
const claims = (more: Record<string, unknown> = {}) => ({ iss: CONFIG.issuer, aud: CONFIG.audience, sub: "usr_123", scopes: ["vectobeat:settings:read"], htm: "GET", htu: PATH, iat: NOW / 1000, exp: NOW / 1000 + 60, jti: `pass-${++counter}-abcdef`, ...more })
const pass = (body: Record<string, unknown> = claims(), head: Record<string, unknown> = {}, key: KeyObject = good.privateKey) => {
  const text = `${encode({ alg: "ES256", kid: "k1", typ: "JWT", ...head })}.${encode(body)}`
  return `${text}.${sign("sha256", Buffer.from(text), { key, dsaEncoding: "ieee-p1363" }).toString("base64url")}`
}
const answering = (keys: unknown[]) => (async () => Response.json({ keys })) as unknown as typeof fetch
const keys = createKeySource(CONFIG.jwksUrl, { fetcher: answering([jwk]), now: () => NOW })
const check = (token: string | null, { store = memoryStore(() => NOW), method = "GET", path = PATH, now = NOW }: { store?: Store; method?: string; path?: string; now?: number } = {}) =>
  checkAssertion({ authorization: token === null ? null : `Bearer ${token}`, method, path }, { config: CONFIG, keys, store, now: () => now })
const refused = (work: Promise<unknown>, reason: string, status = 401) => assert.rejects(work, (error: AssertionRefused) => error instanceof AssertionRefused && error.reason === reason && error.status === status, reason)

test("a good pass opens the door and says who comes", async () => {
  const caller = await check(pass(claims({ guild: "123456789012345678" })))
  assert.equal(caller.sub, "usr_123")
  assert.equal(caller.guild, "123456789012345678")
  assert.deepEqual([...caller.scopes], ["vectobeat:settings:read"])
})

test("no pass, no JWT, too long", async () => {
  await refused(check(null), "no_token")
  await refused(check("abc"), "no_token")
  await refused(check(`${"a".repeat(5000)}.a.a`), "too_long")
  await refused(check("YQ.YQ.YQ"), "not_json")
})

test("the algorithm is fixed: none, HS256 with the public key and others are refused", async () => {
  const body = encode(claims())
  await refused(check(`${encode({ alg: "none", kid: "k1" })}.${body}.AA`), "alg")
  const head = encode({ alg: "HS256", kid: "k1" })
  const secret = good.publicKey.export({ type: "spki", format: "pem" })
  await refused(check(`${head}.${body}.${createHmac("sha256", secret).update(`${head}.${body}`).digest("base64url")}`), "alg")
  for (const alg of ["ES384", "RS256", "es256", undefined, ["ES256"]]) await refused(check(pass(claims(), { alg })), "alg")
})

test("keys come only from our address: a foreign key, jwk, jku and crit change nothing", async () => {
  await refused(check(pass(claims(), {}, other.privateKey)), "signature")
  await refused(check(pass(claims(), { jwk: other.publicKey.export({ format: "jwk" }), jku: "https://evil.test/keys" }, other.privateKey)), "signature")
  await refused(check(pass(claims(), { kid: "k2" })), "unknown_key")
  await refused(check(pass(claims(), { kid: undefined })), "kid")
  await refused(check(pass(claims(), { crit: ["x"] })), "header")
})

test("a changed body or signature is refused, also a signature in DER form or of zeros", async () => {
  const [head, , signature] = pass().split(".")
  await refused(check(`${head}.${encode(claims({ sub: "boss" }))}.${signature}`), "signature")
  const body = encode(claims())
  await refused(check(`${head}.${body}.${sign("sha256", Buffer.from(`${head}.${body}`), good.privateKey).toString("base64url")}`), "signature")
  await refused(check(`${head}.${body}.${Buffer.alloc(64).toString("base64url")}`), "signature")
})

test("sender, receiver and request have to fit", async () => {
  await refused(check(pass(claims({ iss: "https://evil.test" }))), "iss")
  await refused(check(pass(claims({ aud: "svc:other" }))), "aud")
  await refused(check(pass(claims({ aud: ["svc:vectobeat", "svc:other"] }))), "aud")
  await refused(check(pass(), { method: "PATCH" }), "other_request")
  await refused(check(pass(), { path: "/api/central/v1/accounts" }), "other_request")
})

test("a pass lives for a minute at most, with five seconds for clocks that differ", async () => {
  await refused(check(pass(claims({ exp: NOW / 1000 + 61 }))), "too_long_valid")
  await refused(check(pass(claims({ exp: NOW / 1000 - 1, iat: NOW / 1000 }))), "too_long_valid")
  await refused(check(pass(claims({ exp: "never" }))), "times")
  await refused(check(pass(claims({ iat: undefined }))), "times")
  await check(pass(), { now: NOW + 64_000 })
  await refused(check(pass(), { now: NOW + 65_000 }), "expired")
  await check(pass(), { now: NOW - 5_000 })
  await refused(check(pass(), { now: NOW - 6_000 }), "too_early")
  await refused(check(pass(claims({ nbf: NOW / 1000 + 30 }))), "too_early")
})

test("each pass works once, a broken one uses nothing up, and without a memory nobody gets in", async () => {
  const store = memoryStore(() => NOW)
  const token = pass()
  await refused(check(token, { store, method: "PATCH" }), "other_request")
  await check(token, { store })
  await refused(check(token, { store }), "used_before")
  // As long as the pass could still be used, it is remembered.
  let kept = 0
  await check(pass(), { store: { ...store, once: async (_key, seconds) => { kept = seconds; return true } } })
  assert.ok(kept >= 65)
  await refused(check(pass(), { store: { ...store, once: async () => { throw new Error("redis is away") } } }), "no_memory", 503)
  await refused(check(pass(claims({ jti: undefined }))), "jti")
  await refused(check(pass(claims({ jti: "short" }))), "jti")
})

test("person, rights and server have to be readable", async () => {
  for (const sub of [undefined, "", "a b", "x".repeat(24), 5]) await refused(check(pass(claims({ sub }))), "sub")
  for (const scopes of [undefined, "vectobeat:read", [1]]) await refused(check(pass(claims({ scopes }))), "scopes")
  await refused(check(pass(claims({ guild: "../1" }))), "guild")
})

test("keys are kept for an hour, asked for again at most once a minute and count for a day without an answer", async () => {
  let now = NOW
  let asked = 0
  let list: unknown[] | null = [jwk]
  const source = createKeySource("https://api.test/keys", { now: () => now, fetcher: (async () => { asked += 1; if (!list) throw new Error("away"); return Response.json({ keys: list }) }) as unknown as typeof fetch })
  assert.ok(await source("k1"))
  assert.ok(await source("k1"))
  assert.equal(await source("nope"), null)
  assert.equal(asked, 1)
  now += 61_000
  list = [jwk, { ...jwk, kid: "k2" }]
  assert.ok(await source("k2"), "a new key is found")
  assert.equal(asked, 2)
  list = null
  now += 23 * 3_600_000
  assert.ok(await source("k1"), "the old keys still count")
  now += 2 * 3_600_000
  assert.equal(await source("k1"), null)
})

test("only keys for signing with P-256 are taken", async () => {
  const rsa = { ...generateKeyPairSync("rsa", { modulusLength: 2048 }).publicKey.export({ format: "jwk" }), kid: "k1" }
  for (const wrong of [rsa, { ...jwk, use: "enc" }, { ...jwk, alg: "ES384" }, { ...jwk, x: "AA" }, null]) {
    assert.equal(await createKeySource("https://api.test/keys", { fetcher: answering([wrong]), now: () => NOW })("k1"), null)
  }
})

import test from "node:test"
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { NextRequest } from "next/server"
import { createApiV1 } from "@/lib/api-v1"
import { sanitizeSettingsForTier } from "@/app/api/bot/server-settings/route"
import { defaultServerFeatureSettings } from "@/lib/server-settings"

const TOKEN = `vb_${"a1".repeat(24)}`
const GUILD = "900000000000000001"
const CREATOR = "800000000000000001"
const hash = (value: string) => createHash("sha256").update(value).digest("hex")
const none = { params: Promise.resolve({}) }

const record = (extra: Record<string, unknown> = {}) => ({
  id: "token-1",
  label: "Stream deck",
  hash: hash(TOKEN),
  lastFour: "a1a1",
  createdAt: "2026-01-01T00:00:00.000Z",
  scopes: ["queue.read", "queue.write", "integrations.manage"],
  createdBy: CREATOR,
  status: "active" as const,
  ...extra,
})

const STATE = {
  connected: true,
  channelId: "11",
  channels: [{ id: "11", name: "Secret meeting", listeners: 2 }],
  paused: false,
  volume: 70,
  loop: "off",
  position: 1200,
  nowPlaying: { title: "One", author: "A", duration: 1000, uri: null, requester: "7" },
  queue: [{ title: "Two", author: "B", duration: 2000, uri: null, requester: "7" }],
  queueLength: 1,
}

type Options = {
  token?: Record<string, unknown>
  tier?: string
  wait?: number
  bot?: { status: number; body: Record<string, unknown> }
  webhook?: { delivered: boolean; status?: number; reason?: string }
  broken?: boolean
}

const setup = (options: Options = {}) => {
  const calls: unknown[][] = []
  const audit: any[] = []
  const asked: string[] = []
  const api = createApiV1({
    findOwner: async (hashed) => {
      asked.push(hashed)
      if (options.broken) throw new Error("database is down")
      return hashed === hash(TOKEN) ? { guildId: GUILD, tokens: [record({ id: "other", hash: hash("x") }), record(options.token)] } : null
    },
    fetchTier: (async () => options.tier ?? "pro") as any,
    limit: async () => options.wait ?? 0,
    call: async (...args) => {
      calls.push(args)
      return options.bot ?? { status: 200, body: { ok: true, result: args[1] === "state" ? STATE : args[1] === "history" ? [{ title: "Old", playedAt: "t" }] : args[1] === "play" ? { added: 1, title: "Found" } : null } }
    },
    deliver: async (params) => {
      calls.push(["webhook", params.guildId, params.event])
      return options.webhook ?? { delivered: true, status: 204 }
    },
    audit: async (event) => {
      audit.push(event)
    },
  })
  return { api, calls, audit, asked }
}

const request = (method = "GET", body?: unknown, authorization: string | null = `Bearer ${TOKEN}`, url = "https://vectobeat.example/api/v1/x") =>
  new NextRequest(url, {
    method,
    headers: authorization ? { authorization } : {},
    ...(body === undefined ? {} : { body: typeof body === "string" ? body : JSON.stringify(body) }),
  })

const read = async (response: Response) => ({ status: response.status, body: await response.json() })
const code = async (response: Response) => {
  const { status, body } = await read(response)
  assert.equal(typeof body.error.message, "string")
  return [status, body.error.code]
}

test("the queue comes back without anything else about the server", async () => {
  const { api, calls } = setup()
  const { status, body } = await read(await api.queue(request(), none))
  assert.equal(status, 200)
  assert.deepEqual(calls, [[GUILD, "state", { actorId: CREATOR }]])
  assert.equal(body.guildId, GUILD)
  assert.equal(body.nowPlaying.title, "One")
  assert.deepEqual(body.queue.map((track: any) => [track.position, track.title]), [[1, "Two"]])
  assert.equal(JSON.stringify(body).includes("Secret meeting"), false)
})

test("a missing, malformed or unknown token gets 401 and never reaches the bot", async () => {
  for (const authorization of [null, "Bearer nope", TOKEN, `Bearer vb_${"b2".repeat(24)}`]) {
    const { api, calls } = setup()
    const response = await api.queue(request("GET", undefined, authorization), none)
    assert.equal(response.headers.get("www-authenticate"), "Bearer")
    assert.deepEqual(await code(response), [401, "invalid_token"])
    assert.equal(calls.length, 0)
  }
})

test("malformed tokens are refused without a database lookup", async () => {
  const { api, asked } = setup()
  await api.queue(request("GET", undefined, "Bearer ' OR 1=1"), none)
  assert.equal(asked.length, 0)
})

test("a token in the address does not count", async () => {
  const { api } = setup()
  assert.equal((await api.queue(request("GET", undefined, null, `https://vectobeat.example/api/v1/queue?token=${TOKEN}`), none)).status, 401)
})

test("disabled, leaked and expired tokens stop working", async () => {
  for (const [token, expected] of [
    [{ status: "disabled" }, "token_disabled"],
    [{ leakDetected: true }, "token_disabled"],
    [{ expiresAt: "2020-01-01T00:00:00.000Z" }, "token_expired"],
    [{ expiresAt: "no date" }, "token_expired"],
  ] as const) {
    assert.deepEqual(await code(await setup({ token }).api.queue(request(), none)), [401, expected])
  }
  assert.equal((await setup({ token: { expiresAt: "2999-01-01T00:00:00.000Z" } }).api.queue(request(), none)).status, 200)
})

test("saving settings keeps the expiry of a token", () => {
  const token = record({ expiresAt: "2030-01-01T00:00:00.000Z", leakDetected: true })
  const saved = sanitizeSettingsForTier({ ...defaultServerFeatureSettings, apiTokens: [token], apiTokenTtlDays: 30 }, "pro")
  assert.equal(saved.apiTokens[0].expiresAt, "2030-01-01T00:00:00.000Z")
  assert.equal(saved.apiTokens[0].leakDetected, true)
  assert.equal(saved.apiTokenTtlDays, 30)
})

test("the API needs Pro", async () => {
  for (const tier of ["free", "starter"]) assert.deepEqual(await code(await setup({ tier }).api.queue(request(), none)), [403, "plan_required"])
  assert.equal((await setup({ tier: "enterprise" }).api.queue(request(), none)).status, 200)
})

test("each call needs its scope", async () => {
  const readOnly = { token: { scopes: ["queue.read"] } }
  assert.equal((await setup(readOnly).api.history(request(), none)).status, 200)
  assert.deepEqual(await code(await setup(readOnly).api.addTrack(request("POST", { query: "x" }), none)), [403, "missing_scope"])
  assert.deepEqual(await code(await setup(readOnly).api.testWebhook(request("POST"), none)), [403, "missing_scope"])
  assert.deepEqual(await code(await setup({ token: { scopes: ["queue.write"] } }).api.queue(request(), none)), [403, "missing_scope"])
  assert.equal((await setup({ token: { scopes: [] } }).api.queue(request(), none)).status, 200)
})

test("too many requests get 429 with the time to wait", async () => {
  const response = await setup({ wait: 12 }).api.queue(request(), none)
  assert.equal(response.headers.get("retry-after"), "12")
  assert.deepEqual(await code(response), [429, "rate_limited"])
})

test("adding a song passes the query on in the name of the token's creator", async () => {
  const { api, calls } = setup()
  const { status, body } = await read(await api.addTrack(request("POST", { query: "  low tide  ", actorId: "1" }), none))
  assert.equal(status, 201)
  assert.deepEqual(body, { added: 1, title: "Found" })
  assert.deepEqual(calls, [[GUILD, "play", { query: "low tide", actorId: CREATOR }]])
})

test("broken bodies are refused before the bot is asked", async () => {
  for (const body of ["{", "[]", "{}", { query: "" }, { query: 5 }, { query: "x".repeat(501) }]) {
    const { api, calls } = setup()
    assert.equal((await api.addTrack(request("POST", body), none)).status, 400)
    assert.equal(calls.length, 0)
  }
  assert.deepEqual(await code(await setup().api.addTrack(request("POST", { query: "x", pad: "y".repeat(20_000) }), none)), [413, "body_too_large"])
})

test("position 1 is the next song", async () => {
  const { api, calls } = setup()
  const at = (position: string) => ({ params: Promise.resolve({ position }) })
  assert.deepEqual(await read(await api.removeTrack(request("DELETE"), at("1"))), { status: 200, body: { removed: 1 } })
  await api.removeTrack(request("DELETE", undefined, undefined, "https://vectobeat.example/x?title=Two"), at("2"))
  assert.deepEqual(calls, [[GUILD, "remove", { index: 0, actorId: CREATOR }], [GUILD, "remove", { index: 1, title: "Two", actorId: CREATOR }]])
  for (const position of ["0", "-1", "1.5", "one", "1e3"]) assert.deepEqual(await code(await api.removeTrack(request("DELETE"), at(position))), [400, "invalid_position"])
})

test("only the documented player actions exist", async () => {
  const { api, calls } = setup()
  const on = (action: string) => ({ params: Promise.resolve({ action }) })
  for (const action of ["pause", "resume", "skip"]) assert.equal((await api.player(request("POST"), on(action))).status, 200)
  assert.equal((await api.player(request("POST", { volume: 40 }), on("volume"))).status, 200)
  assert.deepEqual(calls.at(-1), [GUILD, "volume", { value: 40, actorId: CREATOR }])
  const before = calls.length
  for (const action of ["stop", "dj-set", "constructor"]) assert.deepEqual(await code(await api.player(request("POST"), on(action))), [404, "unknown_action"])
  for (const volume of [-1, 201, 1.5, "40", null]) assert.deepEqual(await code(await api.player(request("POST", { volume }), on("volume"))), [400, "invalid_volume"])
  assert.equal(calls.length, before)
})

test("answers of the bot keep their meaning", async () => {
  const from = async (status: number, error: string) => code(await setup({ bot: { status, body: { error } } }).api.addTrack(request("POST", { query: "x" }), none))
  assert.deepEqual(await from(404, "nothing_found"), [404, "nothing_found"])
  assert.deepEqual(await from(409, "queue_full"), [409, "queue_full"])
  assert.deepEqual(await from(503, "bot_unreachable"), [503, "bot_unreachable"])
  assert.deepEqual(await from(500, "Traceback: secret"), [502, "bot_error"])
})

test("a broken database is not reported as a wrong token", async () => {
  assert.deepEqual(await code(await setup({ broken: true }).api.queue(request(), none)), [503, "temporarily_unavailable"])
})

test("the test event reports what your address answered", async () => {
  const { api, calls } = setup()
  assert.deepEqual(await read(await api.testWebhook(request("POST"), none)), { status: 200, body: { delivered: true, status: 204 } })
  assert.deepEqual(calls, [["webhook", GUILD, "test"]])
  const failing = async (webhook: Options["webhook"]) => code(await setup({ webhook }).api.testWebhook(request("POST"), none))
  assert.deepEqual(await failing({ delivered: false, reason: "webhooks_disabled" }), [409, "webhooks_disabled"])
  assert.deepEqual(await failing({ delivered: false, reason: "missing_endpoint" }), [409, "missing_endpoint"])
  assert.deepEqual(await failing({ delivered: false, reason: "bad_status", status: 500 }), [502, "webhook_failed"])
})

test("use is recorded without the token, reads only now and then", async () => {
  const { api, audit } = setup()
  await api.queue(request(), none)
  await api.queue(request(), none)
  await api.addTrack(request("POST", { query: "x" }), none)
  await api.addTrack(request("POST", { query: "x" }), none)
  assert.deepEqual(audit.map((event) => event.metadata.endpoint), ["GET /api/v1/queue", "POST /api/v1/queue/tracks", "POST /api/v1/queue/tracks"])
  assert.equal(JSON.stringify(audit).includes(TOKEN), false)
})

import test from "node:test"
import assert from "node:assert/strict"
import { sanitizeSettingsForTier } from "@/app/api/bot/server-settings/route"
import { defaultServerFeatureSettings } from "@/lib/server-settings"
import { setup, read, request, none, GUILD, CREATOR, TOKEN, code, record } from "./support/api-v1"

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

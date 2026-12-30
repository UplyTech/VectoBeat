/** Last.fm, ListenBrainz, Twitch and the overlay. In-memory database, no network. */
process.env.DATA_ENCRYPTION_KEY = "a-key-for-the-tests"
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import test from "node:test"
import { createFakePrisma, type Row } from "./fake-prisma"

const ME = "111111111111111111"
const OTHER = "222222222222222222"
const GUILD = "900000000000000001"
const env = { LASTFM_API_KEY: "key", LASTFM_API_SECRET: "secret", TWITCH_CLIENT_ID: "client", TWITCH_CLIENT_SECRET: "hidden" }

const dates = { userConnection: { createdAt: new Date(0) }, serverConnection: { createdAt: new Date(0) } }

type Call = { url: string; body: string; headers: Record<string, string> }
/** Answers by the end of the address and remembers what was asked. */
const network = (answers: Record<string, Array<[number, unknown]>>) => {
  const calls: Call[] = []
  const fetcher = (async (url: string, init: RequestInit = {}) => {
    calls.push({ url: String(url), body: String(init.body ?? ""), headers: (init.headers ?? {}) as Record<string, string> })
    const list = answers[Object.keys(answers).find((end) => String(url).endsWith(end)) ?? ""]
    const [status, body] = (list?.length ?? 0) > 1 ? list!.shift()! : (list?.[0] ?? [500, null])
    return new Response(JSON.stringify(body), { status })
  }) as unknown as typeof fetch
  return { calls, fetcher }
}
const load = async () => ({ ...(await import("../lib/connections/store")), ...(await import("../lib/connections/from-bot")), ...(await import("../lib/connections/services")), ...(await import("../lib/connections/names")) })

test("artist and song are read from what a video is called", async () => {
  const { songNames } = await load()
  const names = (title: string, author: string, source: string | null = "youtube") => Object.values(songNames({ title, author, source }))
  assert.deepEqual(names("Halden - Second Sunrise (Official Video) [4K]", "HaldenVEVO"), ["Halden", "Second Sunrise"])
  assert.deepEqual(names("Second Sunrise", "Halden - Topic"), ["Halden", "Second Sunrise"])
  assert.deepEqual(names("Late - Moon", "Velvet Exit", "spotify"), ["Velvet Exit", "Late - Moon"])
  assert.deepEqual(names("Low Tide (Night Remix)", "Ana Quell"), ["Ana Quell", "Low Tide (Night Remix)"])
  assert.deepEqual(names("(Official Video)", ""), ["Unknown", "(Official Video)"])
})

test("the signature is the one from the Last.fm documentation", async () => {
  const { lastfmSignature } = await load()
  const expected = createHash("md5").update("api_keyxxxmethodauth.getSessiontokenyyymysecret").digest("hex")
  assert.equal(lastfmSignature({ token: "yyy", method: "auth.getSession", api_key: "xxx" }, "mysecret"), expected)
})

const heardSong = { kind: "heard", title: "Halden - Second Sunrise", author: "Halden", source: "youtube", duration: 224_000, startedAt: 1_767_000_000, requester: ME, listeners: [ME, OTHER, "333333333333333333"] }

test("only people with a connection of their own get a song, and keys are stored encrypted", async () => {
  const { savePerson, fromBot, listPerson } = await load()
  const tables: Record<string, Row[]> = {}
  const db = createFakePrisma(tables, dates)
  await savePerson(ME, "lastfm", "mila", "session-key", db)
  await savePerson(OTHER, "listenbrainz", "jonas", "user-token", db)
  assert.doesNotMatch(JSON.stringify(tables), /session-key|user-token/)
  const { calls, fetcher } = network({ "/2.0/": [[200, {}]], "/submit-listens": [[200, { status: "ok" }]] })
  assert.deepEqual(await fromBot({ events: [heardSong] }, { db, fetcher, env }), { sent: 2 })
  const lastfm = new URLSearchParams(calls.find((call) => call.url.endsWith("/2.0/"))!.body)
  assert.deepEqual([lastfm.get("sk"), lastfm.get("artist"), lastfm.get("track"), lastfm.get("timestamp"), lastfm.get("chosenByUser")], ["session-key", "Halden", "Second Sunrise", "1767000000", "1"])
  const brainz = calls.find((call) => call.url.endsWith("/submit-listens"))!
  assert.equal(brainz.headers.Authorization, "Token user-token")
  assert.equal(JSON.parse(brainz.body).payload[0].track_metadata.track_name, "Second Sunrise")
  assert.deepEqual((await listPerson(ME, db)).map((entry) => [entry.service, entry.username, entry.broken]), [["lastfm", "mila", false]])
})

test("a key that is refused is not used again until the person connects anew", async () => {
  const { savePerson, fromBot, wanted, listPerson } = await load()
  const db = createFakePrisma({ serverConnection: [], pushDevice: [] }, dates)
  await savePerson(ME, "lastfm", "mila", "old", db)
  const { calls, fetcher } = network({ "/2.0/": [[403, { error: 9, message: "Invalid session key" }]] })
  await fromBot({ events: [heardSong] }, { db, fetcher, env })
  await fromBot({ events: [heardSong] }, { db, fetcher, env })
  assert.equal(calls.length, 1)
  assert.deepEqual((await wanted(db)).listeners, [])
  assert.equal((await listPerson(ME, db))[0].broken, true)
  await savePerson(ME, "lastfm", "mila", "new", db)
  assert.deepEqual((await wanted(db)).listeners, [ME])
})

test("a service that is away breaks nothing, and short or strange songs are left out", async () => {
  const { savePerson, fromBot, wanted } = await load()
  const db = createFakePrisma({ serverConnection: [], pushDevice: [] }, dates)
  await savePerson(ME, "listenbrainz", "mila", "token", db)
  const { calls, fetcher } = network({ "/submit-listens": [[503, null]] })
  assert.deepEqual(await fromBot({ events: [heardSong] }, { db, fetcher, env }), { sent: 0 })
  assert.deepEqual((await wanted(db)).listeners, [ME])
  const strange = [{ ...heardSong, duration: 20_000 }, { ...heardSong, startedAt: 9_999_999_999 }, { ...heardSong, listeners: "all" }, { kind: "delete" }, null]
  assert.deepEqual(await fromBot({ events: strange }, { db, fetcher, env }), { sent: 0 })
  assert.equal(calls.length, 1)
  await assert.rejects(fromBot({ events: new Array(101).fill({}) }, { db }), { code: "invalid_events" })
})

const twitchKeys = { access: "a1", refresh: "r1", userId: "77", checkedAt: Date.now(), on: true }
const nowPlaying = { kind: "playing", guildId: GUILD, title: "Second Sunrise", author: "Halden", source: "spotify" }

test("the song goes into the Twitch chat, and an old key is renewed once", async () => {
  const { saveServer, findServer, open, fromBot } = await load()
  const db = createFakePrisma({}, dates)
  await saveServer(GUILD, "twitch", ME, twitchKeys, { username: "mila" }, db)
  const { calls, fetcher } = network({ "/chat/messages": [[401, {}], [200, {}]], "/token": [[200, { access_token: "a2", refresh_token: "r2" }]] })
  assert.deepEqual(await fromBot({ events: [nowPlaying] }, { db, fetcher, env }), { sent: 1 })
  assert.deepEqual(JSON.parse(calls.at(-1)!.body), { broadcaster_id: "77", sender_id: "77", message: "♪ Halden – Second Sunrise" })
  assert.equal(calls.at(-1)!.headers.Authorization, "Bearer a2")
  const stored = open<typeof twitchKeys>((await findServer(GUILD, "twitch", db)) as never)
  assert.deepEqual([stored?.access, stored?.refresh, stored?.on], ["a2", "r2", true])
})

test("a paused Twitch connection stays silent and is not asked for", async () => {
  const { saveServer, wanted, fromBot } = await load()
  const db = createFakePrisma({ userConnection: [], pushDevice: [] }, dates)
  await saveServer(GUILD, "twitch", ME, twitchKeys, {}, db)
  assert.deepEqual((await wanted(db)).twitch, [GUILD])
  await saveServer(GUILD, "twitch", ME, { ...twitchKeys, on: false }, {}, db)
  assert.deepEqual((await wanted(db)).twitch, [])
  const { calls, fetcher } = network({})
  await fromBot({ events: [nowPlaying] }, { db, fetcher, env })
  assert.equal(calls.length, 0)
})

test("the address of the overlay shows the song and nobody's name, and a new one replaces it", async () => {
  const { newOverlay, guildOfOverlay } = await load()
  const { createOverlayReader } = await import("../lib/connections/overlay")
  const tables: Record<string, Row[]> = {}
  const db = createFakePrisma(tables, dates)
  const first = await newOverlay(GUILD, ME, db)
  assert.doesNotMatch(JSON.stringify(tables), new RegExp(first))
  let asked = 0
  const call = async () => {
    asked += 1
    return { status: 200, body: { result: { nowPlaying: { title: "Low Tide", author: "Ana", duration: 1000, requester: ME, requesterName: "Mila", artworkUrl: "http://plain.test/a.jpg" }, position: 5, paused: false, listeners: [{ id: ME }] } } }
  }
  const read = createOverlayReader({ guildOf: (secret) => guildOfOverlay(secret, db), call })
  const [answer] = await Promise.all([read(first), read(first)])
  assert.deepEqual(answer, { status: 200, body: { song: { title: "Low Tide", author: "Ana", cover: null, position: 5, duration: 1000, paused: false } } })
  assert.equal(asked, 1)
  const second = await newOverlay(GUILD, ME, db)
  assert.equal((await read(first)).status, 404)
  assert.equal((await read(second)).status, 200)
  assert.equal((await read("../../etc")).status, 404)
})

test("coming back from another service needs the cookie from the way out", async () => {
  const { NextRequest } = await import("next/server")
  const { comeBack, leave } = await import("../lib/connections/sign-in")
  const out = leave((state) => `https://id.twitch.tv/?state=${state}`, { guildId: GUILD })
  const state = new URL(out.headers.get("location")!).searchParams.get("state")!
  const cookie = `vb_connect=${encodeURIComponent(out.cookies.get("vb_connect")!.value)}`
  assert.match(out.headers.get("set-cookie") ?? "", /HttpOnly/i)
  const back = (query: string, headers: Record<string, string>) => comeBack(new NextRequest(`http://localhost/cb?${query}`, { headers }))
  assert.equal(back(`state=${state}`, { cookie })?.guildId, GUILD)
  assert.equal(back("state=somebody-else", { cookie }), null)
  assert.equal(back(`state=${state}`, {}), null)
})

/** Push messages: who gets what, what is stored, and when the bot counts as away. */
process.env.DATA_ENCRYPTION_KEY = "a-key-for-the-tests"
import assert from "node:assert/strict"
import test from "node:test"
import { createFakePrisma, type Row } from "./fake-prisma"
import { MISSES, lookOnce } from "../lib/push/bot-watch"
import { saveDevice, listDevices, removeDevice } from "../lib/push/devices"
import { botAway, evenings, nextSong, supportAnswered, wantedByDevices } from "../lib/push/messages"

const ME = "111111111111111111"
const OTHER = "222222222222222222"
const GUILD = "900000000000000001"
const env = { PUSH_VAPID_PUBLIC_KEY: "public", PUSH_VAPID_PRIVATE_KEY: "private", PUSH_VAPID_SUBJECT: "mailto:info@example.test" }
const subscription = (name: string, host = "fcm.googleapis.com") => ({ endpoint: `https://${host}/send/${name}`, keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) } })

const world = () => {
  const tables: Record<string, Row[]> = { pushDevice: [] }
  const sent: Array<{ to: string; title: string; body: string; url: string }> = []
  const post = async (to: { endpoint: string }, payload: string) => {
    if (to.endpoint.endsWith("gone")) throw Object.assign(new Error("gone"), { statusCode: 410 })
    if (to.endpoint.endsWith("busy")) throw Object.assign(new Error("busy"), { statusCode: 503 })
    sent.push({ to: to.endpoint.split("/").at(-1)!, ...JSON.parse(payload) })
  }
  const db = createFakePrisma(tables, { pushDevice: { createdAt: new Date(0) } })
  return { tables, sent, db, deps: { db, env, post } }
}

test("nothing is stored until something is wanted, and nothing readable even then", async () => {
  const { tables, db } = world()
  await saveDevice(ME, { subscription: subscription("phone"), wants: {} }, db)
  assert.equal(tables.pushDevice.length, 0)
  await saveDevice(ME, { subscription: subscription("phone"), wants: { next: true, bot: "yes" }, label: "Firefox, Android", language: "de" }, db)
  assert.doesNotMatch(JSON.stringify(tables), /googleapis|BBBB/)
  const [device] = await listDevices(ME, db)
  assert.deepEqual([device.label, device.wants], ["Firefox, Android", { next: true, bot: false, support: false, evening: false }])
  await saveDevice(ME, { subscription: subscription("phone"), wants: { next: false } }, db)
  assert.equal(tables.pushDevice.length, 0)
})

test("only the push services of the browsers are taken", async () => {
  const { db } = world()
  const wants = { next: true }
  for (const bad of [subscription("x", "169.254.169.254"), subscription("x", "fcm.googleapis.com.evil.test"), subscription("x", "localhost"), { ...subscription("x"), keys: { p256dh: "short", auth: "a" } }, null]) {
    await assert.rejects(saveDevice(ME, { subscription: bad, wants }, db), { code: "invalid_subscription" })
  }
  for (const host of ["updates.push.services.mozilla.com", "web.push.apple.com", "wns2-par02p.notify.windows.com"]) await saveDevice(ME, { subscription: subscription("x", host), wants }, db)
  assert.equal((await listDevices(ME, db)).length, 3)
})

test("the own song reaches only the person, in the language of the device", async () => {
  const { sent, db, deps } = world()
  await saveDevice(ME, { subscription: subscription("mine"), wants: { next: true }, language: "de" }, db)
  await saveDevice(OTHER, { subscription: subscription("theirs"), wants: { next: true } }, db)
  await saveDevice(ME, { subscription: subscription("silent"), wants: { bot: true } }, db)
  await nextSong({ userId: ME, guildId: GUILD, title: "Late Moon", server: "Friday Lounge" }, deps)
  assert.deepEqual(sent, [{ to: "mine", title: "Dein Lied ist als Nächstes dran", body: "„Late Moon“ auf Friday Lounge", url: `/s/${GUILD}`, tag: `next-${GUILD}` }])
})

test("evenings are only told for the chosen servers", async () => {
  const { sent, db, deps } = world()
  await saveDevice(ME, { subscription: subscription("a"), wants: { evening: true }, guildIds: [GUILD, "x"] }, db)
  await saveDevice(OTHER, { subscription: subscription("b"), wants: { evening: true }, guildIds: ["900000000000000002"] }, db)
  assert.deepEqual((await wantedByDevices(db, env)).evenings.sort(), [GUILD, "900000000000000002"])
  await evenings({ guildId: GUILD, playlist: "friday", channel: "Lounge", server: "Friday Lounge" }, deps)
  assert.deepEqual(sent.map((entry) => [entry.to, entry.title]), [["a", "It begins on Friday Lounge"]])
})

test("a device that is gone is deleted, one that is busy stays", async () => {
  const { tables, db, deps } = world()
  for (const name of ["gone", "busy", "fine"]) await saveDevice(ME, { subscription: subscription(name), wants: { bot: true } }, db)
  assert.equal(await botAway(deps), 1)
  assert.equal(tables.pushDevice.length, 2)
  assert.ok(tables.pushDevice.some((row) => row.lastUsedAt))
})

test("an answer from support tells its owner that it is there, not what it says", async () => {
  const { sent, tables, db, deps } = world()
  tables.contactMessageThread = [{ ticketId: "t1", authorId: OTHER, role: "support", body: "secret" }, { ticketId: "t1", authorId: ME, role: "member", body: "help" }]
  await saveDevice(ME, { subscription: subscription("mine"), wants: { support: true } }, db)
  await saveDevice(OTHER, { subscription: subscription("theirs"), wants: { support: true } }, db)
  await supportAnswered("t1", deps)
  assert.deepEqual(sent.map((entry) => [entry.to, entry.url]), [["mine", "/support-desk"]])
  assert.doesNotMatch(JSON.stringify(sent), /secret/)
})

test("without keys nothing is sent and the bot is not asked to report anything", async () => {
  const { sent, db, deps } = world()
  await saveDevice(ME, { subscription: subscription("mine"), wants: { bot: true, next: true } }, db)
  assert.equal(await botAway({ ...deps, env: {} }), 0)
  assert.deepEqual(await wantedByDevices(db, {}), { next: [], evenings: [] })
  assert.equal(sent.length, 0)
})

test("nobody can remove the device of somebody else", async () => {
  const { tables, db } = world()
  await saveDevice(ME, { subscription: subscription("mine"), wants: { bot: true } }, db)
  await removeDevice(OTHER, tables.pushDevice[0].endpointHash, db)
  assert.equal(tables.pushDevice.length, 1)
  await removeDevice(ME, tables.pushDevice[0].endpointHash, db)
  assert.equal(tables.pushDevice.length, 0)
})

test("a short restart wakes nobody, a real outage is told once and so is its end", async () => {
  const kept = new Map<string, string>()
  const told: string[] = []
  let answers = true
  let locked = false
  const store = { get: async (key: string) => kept.get(key) ?? null, set: async (key: string, value: string, _seconds: number, onlyNew?: boolean) => (onlyNew ? !locked : Boolean(kept.set(key, value))) }
  const look = () => lookOnce({ answers: async () => answers, store, away: async () => told.push("away"), back: async () => told.push("back") })
  answers = false
  for (let minute = 1; minute < MISSES; minute += 1) await look()
  answers = true
  await look()
  assert.deepEqual(told, [])
  answers = false
  for (let minute = 0; minute < MISSES + 4; minute += 1) await look()
  locked = true // another instance is looking
  answers = true
  await look()
  assert.deepEqual(told, ["away"])
  locked = false
  await look()
  await look()
  assert.deepEqual(told, ["away", "back"])
})

test("the library builds a real, encrypted request from our keys", async () => {
  const { default: webPush } = await import("web-push")
  const { createECDH, randomBytes } = await import("node:crypto")
  const browser = createECDH("prime256v1")
  const keys = { p256dh: browser.generateKeys("base64url"), auth: randomBytes(16).toString("base64url") }
  const { publicKey, privateKey } = webPush.generateVAPIDKeys()
  const request = webPush.generateRequestDetails({ endpoint: "https://fcm.googleapis.com/send/x", keys }, "hello", { TTL: 60, vapidDetails: { subject: "mailto:info@example.test", publicKey, privateKey } })
  assert.match(String(request.headers.Authorization), /^vapid t=/)
  assert.equal(request.headers["Content-Encoding"], "aes128gcm")
  assert.doesNotMatch(request.body.toString("latin1"), /hello/)
})

/** Achievements, points, ideas, playlist of the week and the things that need consent. */
import test from "node:test"
import assert from "node:assert/strict"
import { createFakePrisma, type Row } from "./fake-prisma"
import { forgetMusic, progress, unlock } from "../lib/community/achievement-store"
import { ACHIEVEMENTS, levelOf, metalOf, recordsFor, RECORDS } from "../lib/community/achievements"
import { friendBoard, loadWorldBoard } from "../lib/community/boards"
import { CommunityError } from "../lib/community/core"
import { closeWeek, playlistUrl, votePlaylist, weekOf } from "../lib/community/events"
import { befriend } from "../lib/community/friends"
import { decide, listIdeas, loadIdeas, suggest, vote } from "../lib/community/ideas"
import { buildCommunityMail, mailReply, stopMails } from "../lib/community/mails"
import { redeem, redeeming } from "../lib/community/pro-days"
import { chooseProfile, tidyDesign } from "../lib/community/profile"
import { parseReview, reviewPlaces } from "../lib/reviews"

const A = "1000000001"
const B = "1000000002"
const GUILD = "2000000001"
const code = (wanted: string) => (error: unknown) => error instanceof CommunityError && error.code === wanted
const allowed = async () => ({ member: {}, staff: false, helper: false, role: "member" }) as never
const world = (all: Record<string, Row[]> = {}) => ({ all, db: createFakePrisma(all, { idea: { status: "open", visibility: "public", votes: 0, createdAt: new Date() }, weeklyPlaylist: { visibility: "public", votes: 0 } }) })

test("the register is sound", () => {
  assert.equal(new Set(ACHIEVEMENTS.map((entry) => entry.id)).size, ACHIEVEMENTS.length)
  for (const entry of ACHIEVEMENTS) {
    assert.ok([1, 4].includes(entry.steps.length), entry.id)
    assert.ok(entry.steps.every((step, index) => index === 0 || step > entry.steps[index - 1]), entry.id)
    assert.ok(entry.title.de && entry.how.de && (entry.how.en.includes("{}") || entry.steps[0] === 1), entry.id)
    if (entry.steps[0] === 1 && entry.steps.length > 1) assert.ok(entry.one, `${entry.id} needs a text for one`)
    if (entry.reward?.record) assert.ok(entry.reward.record[0] in RECORDS)
  }
  const songs = ACHIEVEMENTS[0]
  assert.deepEqual([levelOf(songs, 9), levelOf(songs, 10), metalOf(songs, 4)], [0, 1, "platinum"])
  assert.deepEqual(recordsFor([{ id: "songs", level: 1 }, { id: "server-hours", level: 2 }]), ["black", "bronze"])
})

test("every level is stored and paid once", async () => {
  const { db, all } = world()
  assert.deepEqual(await unlock("person", A, { songs: 120 }, db), [{ id: "songs", level: 2 }])
  assert.deepEqual(await unlock("person", A, { songs: 130 }, db), [])
  assert.deepEqual(all.pointBooking.map((row) => [row.ref, row.amount]), [["songs:1", 5], ["songs:2", 10]])
  await forgetMusic(A, db)
  assert.deepEqual([all.achievementUnlock.length, all.pointBooking.length], [0, 0])
})

test("the bot learns what is new, and sums never shrink", async () => {
  const { db, all } = world({ communityMember: [{ discordId: B, achievementMessages: false }] })
  const { news } = await progress({ guildId: GUILD, server: { songs: 150, hours: 3 }, people: [{ id: A, songs: 12 }, { id: B, songs: 12 }] }, db)
  assert.deepEqual(news.map((entry) => [entry.subject, entry.userId, entry.id, entry.how.de]), [["server", undefined, "server-songs", "100 Lieder auf eurem Server"], ["person", A, "songs", "10 Lieder hinzufügen"]])
  await progress({ guildId: GUILD, server: { songs: 20 }, people: [] }, db)
  assert.equal(all.serverProgress[0].counts.songs, 150)
})

test("one vote per person, a reason for a no, and a message when it is done", async () => {
  const { db, all } = world()
  const { id } = await suggest({ id: A, name: "Mila" }, { title: "Sort the queue by hand", body: "Drag songs up and down." }, db, allowed)
  await vote(B, id, true, db)
  assert.deepEqual(await vote(B, id, true, db), { votes: 2, voted: true })
  assert.deepEqual(await vote(B, id, undefined, db), { votes: 1, voted: false })
  await assert.rejects(decide(id, "declined", "", db), code("reason_needed"))
  await decide(id, "done", "Since today", db)
  await decide(id, "done", "Since today", db)
  assert.deepEqual(all.communityOutbox.map((row) => row.kind), ["idea", "idea-done"])
  assert.deepEqual(all.pointBooking.filter((row) => row.reason === "idea").map((row) => row.discordId), [A])
  await assert.rejects(vote(B, id, true, db), code("idea_closed"))
  // What is kept for everybody holds neither votes nor IDs of the viewer.
  const seen = await listIdeas(A, () => loadIdeas(db), () => db)
  assert.deepEqual([seen[0].mine, seen[0].voted, "authorId" in seen[0]], [true, true, false])
})

test("weeks begin on Monday in Germany and belong to the year of their Thursday", () => {
  assert.equal(weekOf(new Date("2026-12-31T12:00:00Z")), "2026-W53")
  assert.equal(weekOf(new Date("2027-01-03T22:30:00Z")), "2026-W53")
  assert.equal(weekOf(new Date("2027-01-03T23:30:00Z")), "2027-W01")
})

test("only links to playlists of known services", () => {
  assert.ok(playlistUrl("https://open.spotify.com/playlist/abc"))
  for (const bad of ["http://open.spotify.com/x", "https://spotify.example.com/x", "javascript:alert(1)", "https://a@youtube.com/"]) assert.equal(playlistUrl(bad), null, bad)
})

test("a vote can move but not double, and the winner is paid once", async () => {
  const now = new Date("2026-12-23T12:00:00Z")
  const week = weekOf(now)
  const { db, all } = world({ weeklyPlaylist: [{ id: "p1", week, authorId: A, visibility: "public", votes: 0 }, { id: "p2", week, authorId: B, visibility: "public", votes: 0 }] })
  await assert.rejects(votePlaylist(A, "p1", now, db), code("not_the_own_one"))
  await votePlaylist("1000000003", "p1", now, db)
  await votePlaylist("1000000003", "p2", now, db)
  assert.deepEqual(all.weeklyPlaylist.map((row) => row.votes), [0, 1])
  const later = new Date("2026-12-28T12:00:00Z")
  await closeWeek(later, db)
  await closeWeek(later, db)
  assert.deepEqual(all.pointBooking.filter((row) => row.reason === "playlist").map((row) => [row.discordId, row.ref]), [[B, week]])
})

test("points turn into Pro days only when it is switched on, and never twice", async () => {
  assert.deepEqual([redeeming({}), redeeming({ COMMUNITY_TRIAL_DAYS: "1" }), redeeming({ PAYMENTS_ENABLED: "true" })], [null, "trial", "plan"])
  const { db, all } = world({ pointBooking: [{ discordId: A, amount: 60, reason: "idea", ref: "x" }] })
  const guild = { id: GUILD, name: "Friday Lounge" }
  await assert.rejects(redeem(A, guild, 1, db, {}), code("not_yet"))
  await redeem(A, guild, 1, db, { COMMUNITY_TRIAL_DAYS: "1" })
  await assert.rejects(redeem(A, guild, 1, db, { COMMUNITY_TRIAL_DAYS: "1" }), code("not_enough_points"))
  assert.equal(all.proDay.length, 1)
})

test("friends need both sides, and hidden profiles cannot be found", async () => {
  const { db, all } = world({ userProfileSetting: [{ discordId: A, handle: "mila" }, { discordId: B, handle: "kaya" }], userPrivacy: [{ discordId: B, profilePublic: true }] })
  await assert.rejects(befriend(B, "mila", db), code("person_missing"))
  await befriend(A, "kaya", db)
  await befriend(A, "kaya", db)
  assert.equal(all.friendship[0].acceptedAt, undefined)
  await befriend(B, "mila", db)
  assert.ok(all.friendship[0].acceptedAt)
})

test("rankings ask the bot only for people who agreed", async () => {
  const asked: unknown[] = []
  const call = async (_guild: string, _action: string, data: Record<string, unknown>) => {
    asked.push(data.ids)
    return { status: 200, body: { result: { [A]: 3, [B]: 9 } } }
  }
  const { db } = world({ communityMember: [{ discordId: B, worldRanking: true }, { discordId: A, worldRanking: false }], userProfile: [{ discordId: A, displayName: "Mila" }, { discordId: B, displayName: "Kaya" }], friendship: [{ personA: A, personB: B, askedBy: A, acceptedAt: null }] })
  assert.deepEqual((await loadWorldBoard(db, call)).map((row) => row.name), ["Kaya"])
  await friendBoard(A, db, call)
  assert.deepEqual(asked, [[B], [A]])
})

test("mails go only to people who wanted them, and the link ends them", async () => {
  const sent: Row[] = []
  const deps = { send: async (mail: Row) => (sent.push(mail), { delivered: true }), address: async () => "mila@example.org", language: async () => "de" as const }
  const { db, all } = world({ communityMember: [{ discordId: A, mailReplies: null, mailToken: null }] })
  const reply = { title: "No sound", path: "/forum/playbooks/t1", name: "Kaya", body: "Try [this](https://evil.example)" }
  assert.equal(await mailReply(A, reply, db, deps as never), false)
  Object.assign(all.communityMember[0], { mailReplies: new Date(), mailToken: "t".repeat(32) })
  assert.equal(await mailReply(A, reply, db, deps as never), true)
  assert.match(sent[0].subject, /^Neue Antwort: No sound/)
  assert.doesNotMatch(sent[0].html, /href="https:\/\/evil/)
  assert.match(sent[0].headers["List-Unsubscribe"], /kind=replies&token=t+/)
  assert.equal(await stopMails("t".repeat(32), "replies", db), true)
  assert.equal(all.communityMember[0].mailReplies, null)
  assert.match(buildCommunityMail("ideas", "x".repeat(20), "en", { subject: { en: "a" }, title: { en: "b" }, markdown: { en: "c" }, button: { en: "d" }, path: "/ideas" }).html, /Switch it off/)
})

test("a design keeps only what exists and what was won", () => {
  const design = tidyDesign({ cover: "x", colour: "blue", record: "gold", sections: ["about", "about", "hack"], shelf: [{ title: " One ", artist: "A" }, { title: "" }, ...Array(20).fill({ title: "Two", artist: "B" })] }, ["black"])
  assert.deepEqual([design.cover, design.colour, design.record, design.sections, design.shelf.length, design.shelf[0].title], ["grooves", "blue", "black", ["about"], 12, "One"])
})

test("the profile question is only over once the choice is stored", async () => {
  const { db, all } = world()
  await assert.rejects(chooseProfile(A, true, async () => Promise.reject(new Error("away")), db))
  assert.equal((all.communityMember ?? []).length, 0)
  await chooseProfile(A, false, async () => undefined, db)
  assert.ok(all.communityMember[0].profileChoiceAt)
})

test("reviews need words, stars and consent, and other places need an address", () => {
  const good = { name: "Mila", rating: 2, message: "Works most of the time.", consent: true }
  assert.equal(parseReview(good)?.rating, 2)
  for (const bad of [{ ...good, consent: false }, { ...good, rating: 6 }, { ...good, message: "ok" }, null]) assert.equal(parseReview(bad), null)
  assert.deepEqual(reviewPlaces({ TRUSTPILOT_URL: "http://x", TOPGG_URL: "https://top.gg/bot/1" }).map((place) => place.name), ["top.gg"])
})

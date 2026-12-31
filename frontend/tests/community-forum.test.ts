/** Forum rules: who may write, what is held back, whose answer counts, and what Discord may do. */
import test from "node:test"
import assert from "node:assert/strict"
import { createFakePrisma, type Row } from "./fake-prisma"
import { CommunityError } from "../lib/community/core"
import { fromBot } from "../lib/community/discord-bridge"
import { createPost, createThread, deletePost, fromDiscord, markSolution } from "../lib/community/forum"
import { checkMembership, mayWrite } from "../lib/community/members"
import { report, settle } from "../lib/community/moderation"
import { RULES_VERSION } from "../lib/community/rules"
import { findWord } from "../lib/community/word-filter"

const ASKS = "1000000001"
const HELPS = "1000000002"
const code = (wanted: string) => (error: unknown) => error instanceof CommunityError && error.code === wanted

const world = (tables: Record<string, Row[]> = {}) => {
  const all: Record<string, Row[]> = { forumCategory: [{ id: "c1", slug: "playbooks", title: "First steps" }], filterWord: [{ word: "free nitro" }], ...tables }
  const db = createFakePrisma(all, { forumThread: { status: "open", replies: 0, createdAt: new Date() }, forumPost: { visibility: "public", source: "site", isSolution: false, createdAt: new Date() }, communityReport: { status: "open" }, communityOutbox: { tries: 0 } })
  return { db, all }
}
const writes = async (_id: string) => ({ member: {}, staff: false, helper: false, role: "member" }) as never
const nobody = async () => ({ helper: false, staff: false }) as never
const thread = (more: Row = {}) => ({ id: "t1", title: "No sound at all", categoryId: "c1", category: { slug: "playbooks" }, authorId: ASKS, status: "open", visibility: "public", replies: 1, discordThreadId: "900", createdAt: new Date(0), ...more })

test("words are found on their own and with tricks, but not inside other words", () => {
  assert.equal(findWord("get FREE  n1tro here", ["free nitro"]), "free nitro")
  assert.equal(findWord("see bit.ly/abc", ["bit.ly/"]), "bit.ly/")
  assert.equal(findWord("Kysely is a library", ["kys"]), null)
})

test("only people on our Discord server who know the rules may write", async () => {
  const { db, all } = world()
  const bot = (member: boolean) => ({ home: "77", readRole: async () => "member" as const, call: async () => ({ status: 200, body: { result: { member, roles: ["Translator"] } } }) })
  await assert.rejects(mayWrite(ASKS, db, bot(false)), code("not_on_our_server"))
  await assert.rejects(mayWrite(ASKS, db, bot(true)), code("rules_first"))
  Object.assign(all.communityMember[0], { rulesVersion: RULES_VERSION })
  assert.deepEqual((await mayWrite(ASKS, db, bot(true))).member.roles, ["Translator"])
  await assert.rejects(mayWrite(HELPS, db, { home: "", readRole: async () => "member", loadProfile: async () => null }), code("writing_not_ready"))
})

test("while the bot is away the last answer counts", async () => {
  const { db } = world({ communityMember: [{ discordId: ASKS, onServer: true, checkedAt: new Date(0) }] })
  const away = { home: "77", call: async () => ({ status: 503, body: {} }) }
  assert.equal((await checkMembership(ASKS, db, away)).onServer, true)
  assert.equal((await checkMembership(HELPS, db, { ...away, loadProfile: async () => ({ guilds: [{ id: "77" }] }) })).onServer, true)
})

test("a text with a word from the list waits, everything else goes to Discord at once", async () => {
  const { db, all } = world()
  const good = await createThread({ id: ASKS, name: "Mila" }, { category: "playbooks", title: "How do I set it up?", body: "I invited the bot, what now?" }, db, writes)
  assert.equal(good.waiting, false)
  const bad = await createThread({ id: ASKS, name: "Mila" }, { category: "playbooks", title: "Free nitro for all", body: "Click my link right now" }, db, writes)
  assert.equal(bad.waiting, true)
  assert.deepEqual(all.communityOutbox.map((row) => row.kind), ["thread"])
  await assert.rejects(createThread({ id: ASKS, name: "" }, { category: "playbooks", title: "Hi", body: "I invited the bot" }, db, writes), code("title_too_short"))
})

test("the best answer: one per thread, marked by who asked, and points only for others", async () => {
  const posts = [{ id: "q", threadId: "t1", authorId: ASKS }, { id: "a1", threadId: "t1", authorId: HELPS }, { id: "a2", threadId: "t1", authorId: ASKS }].map((row) => ({ visibility: "public", isSolution: false, createdAt: new Date(), ...row }))
  const { db, all } = world({ forumThread: [thread()], forumPost: posts })
  await assert.rejects(markSolution(HELPS, { threadId: "t1", postId: "a1" }, db, nobody), code("not_allowed"))
  await markSolution(ASKS, { threadId: "t1", postId: "a1" }, db, nobody)
  assert.deepEqual([all.forumThread[0].status, all.pointBooking.map((row) => [row.discordId, row.amount])], ["resolved", [[HELPS, 10]]])
  await markSolution(ASKS, { threadId: "t1", postId: "a2" }, db, nobody)
  assert.deepEqual(all.forumPost.filter((row) => row.isSolution).map((row) => row.id), ["a2"])
  assert.equal(all.pointBooking.filter((row) => row.reason === "solution").length, 0)
  await markSolution(ASKS, { threadId: "t1" }, db, nobody)
  assert.equal(all.forumThread[0].status, "open")
})

test("nobody answers in a closed thread or in one that is taken down", async () => {
  const { db } = world({ forumThread: [thread({ status: "locked" }), thread({ id: "t2", visibility: "hidden" })] })
  await assert.rejects(createPost({ id: HELPS, name: "" }, { threadId: "t1", body: "Try this" }, db, writes), code("thread_closed"))
  await assert.rejects(createPost({ id: HELPS, name: "" }, { threadId: "t2", body: "Try this" }, db, writes), code("thread_missing"))
})

test("answers from Discord come without a name unless the person agreed", async () => {
  const { db, all } = world({ forumThread: [thread()], forumPost: [], communityMember: [{ discordId: HELPS, discordReplies: "name" }, { discordId: "1000000003", discordReplies: "none" }] })
  const reply = (userId: string, messageId: string, text = "Check the volume") => fromDiscord({ threadId: "900", messageId, userId, name: "Kaya", text }, db)
  assert.deepEqual(await reply("1000000009", "1"), { state: "taken" })
  assert.deepEqual([all.forumPost[0].authorId, all.forumPost[0].authorName], [null, null])
  await reply(HELPS, "2")
  assert.deepEqual([all.forumPost[1].authorId, all.forumPost[1].authorName], [HELPS, "Kaya"])
  assert.deepEqual(await reply("1000000003", "3"), { state: "ignored" })
  assert.deepEqual(await reply("1000000009", "1", "Check the volume, then free nitro"), { state: "changed" })
  assert.equal(all.forumPost[0].visibility, "held")
  assert.deepEqual(await fromDiscord({ threadId: "1", messageId: "4", userId: HELPS, name: "", text: "Hello" }, db), { state: "unknown" })
  // Taking the consent back removes the name from what is already there.
  await fromBot({ action: "choice", userId: HELPS, replies: "anonymous" }, db)
  assert.equal(all.forumPost[1].authorId, null)
  await fromBot({ action: "reply-deleted", messageId: "2" }, db)
  assert.equal(all.forumPost.length, 1)
})

test("three reports take a text down until somebody has looked, and the author learns why it is gone", async () => {
  const { db, all } = world({ forumThread: [thread()], forumPost: [{ id: "q", threadId: "t1", authorId: ASKS, visibility: "public", createdAt: new Date(0), body: "Question" }, { id: "a1", threadId: "t1", authorId: HELPS, visibility: "public", createdAt: new Date(), body: "Bad words" }] })
  for (const person of ["1000000004", "1000000005", "1000000006"]) await report(person, { kind: "post", id: "a1", reason: "insult" }, db)
  assert.equal(all.forumPost[1].visibility, "held")
  const actor = { id: "1", name: "Team", role: "moderator" }
  await assert.rejects(settle(actor, { kind: "post", id: "a1", remove: true }, db), code("reason_needed"))
  await settle(actor, { kind: "post", id: "a1", remove: true, reason: "Insults somebody" }, db)
  assert.equal(all.forumPost[1].visibility, "hidden")
  assert.deepEqual(all.communityOutbox.map((row) => [row.kind, row.payload.userId]), [["removed", HELPS]])
  assert.ok(all.communityReport.every((row) => row.status === "removed"))
})

test("a thread with answers stays without the deleted question and without a name", async () => {
  const { db, all } = world({ forumThread: [thread()], forumPost: [{ id: "q", threadId: "t1", authorId: ASKS, body: "Question", visibility: "public", createdAt: new Date(0) }, { id: "a1", threadId: "t1", authorId: HELPS, body: "Answer", visibility: "public", createdAt: new Date() }] })
  await assert.rejects(deletePost(HELPS, "q", db, nobody), code("not_allowed"))
  assert.deepEqual(await deletePost(ASKS, "q", db, nobody), { threadGone: false })
  assert.deepEqual([all.forumPost.map((row) => row.id), all.forumThread[0].authorId, all.forumThread[0].replies], [["a1"], null, 2])
})

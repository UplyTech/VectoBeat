/** The first posts of the team: once, signed as the team, in both languages, without invented votes. */
import test from "node:test"
import assert from "node:assert/strict"
import { addStarters, startersLeft } from "@/lib/community/starters"
import { spoken, STARTER_IDEAS, STARTER_THREADS, TEAM_NAME } from "@/lib/community/starter-words"
import { FORUM_TOPICS } from "@/lib/forum-topics"
import { createFakePrisma, type Row } from "./fake-prisma"

const actor = { discordId: "1", name: "Kim" }

test("they come once, and a deleted one can be put back", async () => {
  const tables: Record<string, Row[]> = { teamAudit: [], forumThread: [], forumPost: [], idea: [], forumCategory: [...new Set(STARTER_THREADS.map((entry) => entry.topic))].map((slug) => ({ id: slug, slug })) }
  const db = createFakePrisma(tables) as Record<string, any>
  const all = STARTER_THREADS.length + STARTER_IDEAS.length
  assert.equal(await startersLeft(db), all)
  assert.deepEqual(await addStarters({ actor }, db), { added: all })
  assert.deepEqual(await addStarters({ actor }, db), { added: 0 })
  assert.ok([...tables.forumThread, ...tables.idea].every((row) => row.authorName === TEAM_NAME && row.authorId === null && !row.votes))
  tables.idea.pop()
  assert.equal(await startersLeft(db), 1)
  assert.equal(tables.teamAudit.length, 1)
})

test("every topic exists, and nothing is missing in one language", () => {
  for (const { topic } of STARTER_THREADS) assert.ok(FORUM_TOPICS.some((entry) => entry.slug === topic), topic)
  for (const { title, body } of [...STARTER_THREADS, ...STARTER_IDEAS]) for (const words of [title, body]) assert.ok(words.en.length > 10 && (words.de ?? "").length > 10 && words.en !== words.de)
  assert.equal(spoken({ id: "x", title: "Hallo" }).title.en, "Hallo")
})

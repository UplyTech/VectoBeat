/** The plan of the blog: start, every two days, pauses, order, own articles, Discord and the weekly mail. */
import assert from "node:assert/strict"
import test from "node:test"
import { createFakePrisma, type Row } from "./fake-prisma"
import type { Article } from "../lib/blog/articles"

/* eslint-disable @typescript-eslint/no-require-imports */
const files = require("@/lib/blog/articles") as Record<string, unknown>
const plan = require("@/lib/blog/plan") as typeof import("../lib/blog/plan")
const open = require("@/lib/blog/public") as typeof import("../lib/blog/public")
const weekly = require("@/lib/blog/weekly") as typeof import("../lib/blog/weekly")
const { fromBot } = require("@/lib/community/discord-bridge") as typeof import("../lib/community/discord-bridge")
const { addComment } = require("@/lib/community/comments") as typeof import("../lib/community/comments")
const { CommunityError } = require("@/lib/community/core") as typeof import("../lib/community/core")
/* eslint-enable @typescript-eslint/no-require-imports */

const article = (slug: string, order: number): Article => {
  const text = (language: string) => ({ title: `${slug} ${language}`, excerpt: `About ${slug}`, content: "Text" })
  return { slug, order, category: "music", author: "team", long: false, picture: "radio", music: null, needs: null, texts: { de: text("de"), en: text("en") } }
}
files.allArticles = () => ["one", "two", "three", "four"].map((slug, index) => article(slug, index + 1))

// Friday, 1 January 2027, 10:00 in Berlin.
const START = new Date("2027-01-01T09:00:00Z")
const at = (iso: string) => new Date(iso)
const world = () => {
  const all: Record<string, Row[]> = { blogPlan: [], blogPost: [], communityOutbox: [], newsletterCampaign: [], filterWord: [] }
  const fake = createFakePrisma(all, { blogPlan: { edited: null, views: 0, publishedAt: null }, communityOutbox: { tries: 0, nextAt: new Date(0), createdAt: new Date(0) } })
  // Like Prisma, a record that was read does not change when somebody writes afterwards.
  const settings = { ...fake.blogPlanSettings, findUnique: async (query: Row) => structuredClone(await fake.blogPlanSettings.findUnique(query)) }
  return { all, db: new Proxy(fake, { get: (target, name: string) => (name === "blogPlanSettings" ? settings : target[name]) }) }
}
const out = (all: Record<string, Row[]>) => all.blogPlan.filter((row) => row.state === "out").map((row) => row.slug)
const code = (wanted: string) => (error: unknown) => error instanceof CommunityError && error.code === wanted

test("the clock in Berlin counts, in winter, in summer and on the days in between", () => {
  const slot = (day: string, hour = 17) => plan.slotOn(day, hour, "Europe/Berlin").toISOString()
  assert.equal(slot("2027-01-03"), "2027-01-03T16:00:00.000Z")
  assert.equal(slot("2027-07-03"), "2027-07-03T15:00:00.000Z")
  assert.equal(slot("2027-03-27"), "2027-03-27T16:00:00.000Z")
  assert.equal(slot("2027-03-28"), "2027-03-28T15:00:00.000Z")
  assert.equal(slot("2027-03-28", 0), "2027-03-27T23:00:00.000Z")
  assert.equal(slot("2027-10-31"), "2027-10-31T16:00:00.000Z")
  assert.equal(slot("2027-10-31", 0), "2027-10-30T22:00:00.000Z")
})

test("nothing comes out before the first one is published, then one every two days until none is left", async () => {
  const { all, db } = world()
  assert.equal(await plan.publishDue(db, START), null)
  assert.equal((await plan.planForTeam(db, START)).state, "new")
  await assert.rejects(plan.showNow("two", db, START), code("changed_meanwhile"))
  assert.equal(await plan.startPlan(db, START), "one")
  await assert.rejects(plan.startPlan(db, START), code("changed_meanwhile"))
  const { state, articles } = await plan.planForTeam(db, START)
  assert.equal(state, "running")
  assert.deepEqual(articles.map((entry) => entry.at), ["2027-01-01T09:00:00.000Z", "2027-01-03T16:00:00.000Z", "2027-01-05T16:00:00.000Z", "2027-01-07T16:00:00.000Z"])
  assert.equal(await plan.publishDue(db, at("2027-01-03T15:59:59Z")), null)
  assert.equal(await plan.publishDue(db, at("2027-01-03T16:00:20Z")), "two")
  assert.equal(await plan.publishDue(db, at("2027-01-03T16:01:20Z")), null)
  assert.equal(await plan.publishDue(db, at("2027-01-05T16:00:20Z")), "three")
  assert.equal(await plan.publishDue(db, at("2027-01-07T16:00:20Z")), "four")
  assert.equal((await plan.planForTeam(db, START)).state, "done")
  assert.equal(await plan.publishDue(db, at("2027-01-09T16:00:20Z")), null)
  assert.deepEqual(all.communityOutbox.map((row) => [row.kind, row.payload.slug]), [["article", "one"], ["article", "two"], ["article", "three"], ["article", "four"]])
})

test("a server that was away for ten days makes up for one article and keeps the distance", async () => {
  const { all, db } = world()
  await plan.startPlan(db, START)
  const back = at("2027-01-13T15:50:00Z")
  assert.equal(await plan.publishDue(db, back), "two")
  assert.equal(await plan.publishDue(db, at("2027-01-13T16:00:10Z")), null)
  assert.equal(all.blogPlanSettings[0].nextAt.toISOString(), "2027-01-15T16:00:00.000Z")
})

test("two instances at the same moment publish one article", async () => {
  const { all, db } = world()
  await plan.startPlan(db, START)
  const due = at("2027-01-03T16:00:05Z")
  const results = await Promise.all([plan.publishDue(db, due), plan.publishDue(db, due), plan.publishDue(db, due)])
  assert.deepEqual(results.filter(Boolean), ["two"])
  assert.deepEqual(out(all), ["one", "two"])
})

test("pausing holds everything back, going on makes up for nothing", async () => {
  const { all, db } = world()
  await plan.startPlan(db, START)
  await plan.pausePlan(db)
  assert.equal(await plan.publishDue(db, at("2027-01-04T10:00:00Z")), null)
  assert.deepEqual(await open.loadUpcoming("de", 3, db, START), [])
  await plan.resumePlan(db, at("2027-01-04T17:00:00Z"))
  assert.equal(all.blogPlanSettings[0].nextAt.toISOString(), "2027-01-05T16:00:00.000Z", "17:00 is over on that day")
  assert.deepEqual(out(all), ["one"])
})

test("another hour moves the next article, never into the past", async () => {
  const { all, db } = world()
  await plan.startPlan(db, START)
  await plan.setHour(8, db, at("2027-01-03T06:00:00Z"))
  assert.equal(all.blogPlanSettings[0].nextAt.toISOString(), "2027-01-03T07:00:00.000Z")
  await plan.setHour(6, db, at("2027-01-03T06:30:00Z"))
  assert.equal(all.blogPlanSettings[0].nextAt.toISOString(), "2027-01-04T05:00:00.000Z")
  for (const wrong of [24, -1, 7.5, "7", null]) await assert.rejects(plan.setHour(wrong, db), code("not_accepted"))
})

test("order, skipping, bringing back, showing at once and taking off", async () => {
  const { all, db } = world()
  await plan.moveArticle("four", "one", db)
  await plan.skipArticle("one", db)
  assert.equal(await plan.startPlan(db, START), "four")
  assert.deepEqual((await open.loadUpcoming("en", 5, db, START)).map(({ title, at: when }) => [title, when]), [["two en", "2027-01-03T16:00:00.000Z"], ["three en", "2027-01-05T16:00:00.000Z"]])
  await plan.moveArticle("two", undefined, db)
  await plan.bringBack("one", db)
  assert.deepEqual((await open.loadUpcoming("de", 5, db, START)).map((entry) => entry.slug), ["one", "three", "two"])
  await plan.showNow("two", db, at("2027-01-02T09:00:00Z"))
  assert.equal(all.blogPlanSettings[0].nextAt.toISOString(), "2027-01-03T16:00:00.000Z", "the plan keeps its time")
  await assert.rejects(plan.skipArticle("two", db), code("changed_meanwhile"))
  await plan.takeDown("two", db)
  assert.equal(await open.loadArticle("two", "de", db, START), null)
  await assert.rejects(plan.moveArticle("two", "one", db), code("changed_meanwhile"))
})

test("a changed text counts for its language, and can be dropped again", async () => {
  const { db } = world()
  await plan.startPlan(db, START)
  await plan.editArticle("one", "de", { title: "Neu", excerpt: "Kurz", content: "a\tb" }, db)
  const now = at("2027-01-01T10:00:00Z")
  assert.deepEqual([(await open.loadArticle("one", "de", db, now))?.content, (await open.loadArticle("one", "en", db, now))?.title], ["a\tb", "one en"])
  await assert.rejects(plan.editArticle("one", "de", { title: "Neu", excerpt: "x".repeat(161), content: "a" }, db), code("too_long"))
  await assert.rejects(plan.editArticle("one", "de", { title: " ", excerpt: "x", content: "a" }, db), code("empty"))
  await assert.rejects(plan.editArticle("one", "fr", null, db), code("not_found"))
  await plan.editArticle("one", "de", null, db)
  assert.equal((await open.loadArticle("one", "de", db, now))?.title, "one de")
})

const own = (slug: string, publishedAt: string): Row => ({ id: `id-${slug}`, slug, title: slug, excerpt: null, content: "Text", author: "Tim", category: null, image: "/uploads/a.png", views: 3, publishedAt: at(publishedAt), announcedAt: null })

test("own articles and those of the plan are one list, with views and comments", async () => {
  const { all, db } = world()
  all.blogPost.push(own("older", "2026-12-01T10:00:00Z"), own("later", "2027-01-02T10:00:00Z"))
  await plan.startPlan(db, START)
  assert.deepEqual((await open.loadArticles("de", db, at("2027-01-01T12:00:00Z"))).map(({ slug, source }) => [slug, source]), [["one", "plan"], ["older", "own"]])
  assert.equal((await open.loadArticle("id-older", "de", db, START))?.image, "/uploads/a.png")
  assert.equal(await open.loadArticle("two", "de", db, START), null, "what waits stays unseen")
  assert.deepEqual([await open.countView("one", db), await open.countView("two", db), await open.countView("older", db)], [true, false, false])
  assert.equal(all.blogPlan.find((row) => row.slug === "one")?.views, 1)
  assert.equal((await addComment("one", { id: "1000000001", name: "Mila" }, "Danke dir", db)).comment?.author, "Mila")
  await assert.rejects(addComment("two", { id: "1000000001", name: "Mila" }, "Danke dir", db), code("text_missing"))
})

test("an own article is announced once, when its time has come, and old ones never", async () => {
  const { all, db } = world()
  all.blogPost.push(own("older", "2026-12-01T10:00:00Z"), own("later", "2027-01-02T10:00:00Z"))
  await plan.announceOwn(db, START)
  assert.equal(all.communityOutbox.length, 0)
  await plan.announceOwn(db, at("2027-01-02T10:00:30Z"))
  await plan.announceOwn(db, at("2027-01-02T10:01:30Z"))
  assert.deepEqual(all.communityOutbox.map((row) => row.payload.slug), ["id-later"])
})

test("the bot gets title, short text, picture and address in both languages", async () => {
  const { db } = world()
  await plan.startPlan(db, START)
  const { errands } = (await fromBot({ action: "poll" }, db)) as { errands: Array<{ kind: string; data: Record<string, any> }> }
  assert.equal(errands[0].kind, "article")
  assert.equal(errands[0].data.path, "/blog/one")
  assert.deepEqual([errands[0].data.texts.de.title, errands[0].data.texts.en.excerpt], ["one de", "About one"])
  assert.match(errands[0].data.texts.de.picture, /^https:\/\/\S+\/api\/share-picture\?/)
})

test("one mail on Friday at 17:00 with the news of the week, and none without news", async () => {
  const { all, db } = world()
  const mails: string[][] = []
  const send = async ({ de }: { de: Array<{ title: string }> }) => (mails.push(de.map((entry) => entry.title)), { subject: "Neu im Blog", targeted: 2, delivered: 1 })
  assert.equal(weekly.lastMailTime(START, "Europe/Berlin").toISOString(), "2026-12-25T16:00:00.000Z")
  all.blogPost.push(own("before", "2026-12-30T10:00:00Z"))
  await weekly.sendWeekly(db, at("2027-01-01T08:59:00Z"), send)
  await plan.startPlan(db, START)
  await weekly.sendWeekly(db, at("2027-01-01T15:59:00Z"), send)
  assert.equal(mails.length, 0)
  await Promise.all([weekly.sendWeekly(db, at("2027-01-01T16:00:10Z"), send), weekly.sendWeekly(db, at("2027-01-01T16:00:10Z"), send)])
  assert.deepEqual(mails, [["one de"]], "what was there before the plan is not told again")
  await plan.publishDue(db, at("2027-01-03T16:00:10Z"))
  await plan.publishDue(db, at("2027-01-05T16:00:10Z"))
  await plan.pausePlan(db)
  await weekly.sendWeekly(db, at("2027-01-07T16:00:10Z"), send)
  assert.equal(mails.length, 1)
  // The server was away on Friday evening: the mail comes on Saturday.
  await weekly.sendWeekly(db, at("2027-01-09T08:00:00Z"), send)
  assert.deepEqual(mails[1], ["two de", "three de"])
  await weekly.sendWeekly(db, at("2027-01-15T16:00:10Z"), send)
  assert.equal(mails.length, 2)
  assert.deepEqual(all.newsletterCampaign.map((row) => row.recipientCount), [2, 2])
})

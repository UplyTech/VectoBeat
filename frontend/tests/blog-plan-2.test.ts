import assert from "node:assert/strict"
import test from "node:test"
import { world, plan, START, fromBot, weekly, own, at } from "./support/blog-plan"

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

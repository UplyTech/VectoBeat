/** Against a real MySQL or MariaDB with all migrations, when TEST_DATABASE_URL names one that may be written to. In CI: .github/scripts/database-check.sh */
import test from "node:test"
import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"

const address = process.env.TEST_DATABASE_URL
if (address) process.env.DATABASE_URL = address
const skip = address ? false : "TEST_DATABASE_URL is not set"
const open = async () => (await import("@/lib/prisma")).getPrismaClient()!
const all = <T>(count: number, work: (index: number) => Promise<T>) => Promise.all(Array.from({ length: count }, (_, index) => work(index)))

test.after(async () => {
  if (address) await (await open()).$disconnect()
})

test("only one of many simultaneous requests gets through", { skip }, async () => {
  const db = await open()
  const discordId = randomUUID()
  await db.userSecurity.create({ data: { discordId, twoFactorEnabled: true } })
  // A code counts once: the step may only move forward.
  const step = await all(20, () => db.userSecurity.updateMany({ where: { discordId, OR: [{ twoFactorLastStep: null }, { twoFactorLastStep: { lt: 5 } }] }, data: { twoFactorLastStep: 5 } }))
  assert.equal(step.reduce((sum, { count }) => sum + count, 0), 1)
  // Counting up loses nothing.
  await all(20, () => db.userSecurity.updateMany({ where: { discordId }, data: { twoFactorFailedAttempts: { increment: 1 } } }))
  assert.equal((await db.userSecurity.findUnique({ where: { discordId } }))?.twoFactorFailedAttempts, 20)
  // A contract confirmation is claimed once.
  const subscriptionId = randomUUID()
  const claims = await all(10, () => db.contractConfirmation.create({ data: { subscriptionId } as never }).then(() => "claimed", (error) => error.code))
  assert.deepEqual([...new Set(claims)].sort(), ["P2002", "claimed"])
  assert.equal(claims.filter((claim) => claim === "claimed").length, 1)
  await db.contractConfirmation.deleteMany({ where: { subscriptionId } })
  await db.userSecurity.delete({ where: { discordId } })
})

test("long texts, emoji, amounts and times come back as they went in", { skip }, async () => {
  const db = await open()
  const id = randomUUID()
  const at = new Date("2026-03-29T01:30:00.123Z")
  const agent = `Mozilla ${"x".repeat(1500)}`
  await db.userSession.create({ data: { id, discordId: id, sessionHash: id, userAgent: agent, createdAt: at } })
  const session = await db.userSession.findUnique({ where: { id } })
  assert.equal(session?.userAgent, agent)
  assert.equal(session?.createdAt.toISOString(), at.toISOString())
  await db.blogComment.create({ data: { id, postIdentifier: id, authorId: id, author: "Zoë 🎧", body: "ä".repeat(2000) } })
  assert.deepEqual(await db.blogComment.findUnique({ where: { id }, select: { author: true, body: true } }), { author: "Zoë 🎧", body: "ä".repeat(2000) })
  await db.subscription.create({ data: { id, discordId: id, guildId: id, tier: "pro", monthlyPrice: "12.34", currentPeriodStart: at, currentPeriodEnd: at } })
  assert.equal((await db.subscription.findUnique({ where: { id } }))?.monthlyPrice.toString(), "12.34")
  for (const remove of [db.userSession, db.blogComment, db.subscription]) await (remove as any).delete({ where: { id } })
})

test("a change that fails half way leaves nothing behind", { skip }, async () => {
  const db = await open()
  const word = randomUUID()
  await assert.rejects(db.$transaction(async (tx) => {
    await tx.filterWord.create({ data: { word } })
    throw new Error("stop")
  }))
  assert.equal(await db.filterWord.count({ where: { word } }), 0)
})

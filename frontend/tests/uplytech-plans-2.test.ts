import test from "node:test"
import assert from "node:assert/strict"
import { centralPlans } from "@/lib/uplytech/plans"
import { createFakePrisma, type Row } from "./fake-prisma"
import { prisma, db, GUILD, ENV } from "./support/uplytech-plans"

test("VectoBeat comes first: a bought plan, an unpaid one and Pro days win, only an empty server gets the licence", async () => {
  const saved = { ...process.env }
  const plan = centralPlans.tier
  const client = prisma.getPrismaClient
  const tables: Record<string, Row[]> = { subscription: [], proDay: [] }
  prisma.getPrismaClient = () => createFakePrisma(tables)
  let asked = 0
  centralPlans.tier = async () => {
    asked += 1
    return "enterprise"
  }
  try {
    assert.equal(await db.getGuildSubscriptionTier(GUILD), "free", "off")
    assert.deepEqual(await db.getServerTiers([GUILD]), {}, "off")
    assert.equal(asked, 0)
    Object.assign(process.env, ENV)
    assert.equal(await db.getGuildSubscriptionTier(GUILD), "enterprise")
    assert.deepEqual(await db.getServerTiers([GUILD]), { [GUILD]: "enterprise" })
    for (const [status, tier, expected] of [["active", "starter", "starter"], ["active", "free", "free"], ["past_due", "pro", "pro"], ["unpaid", "pro", "free"], ["canceled", "pro", "enterprise"]] as const) {
      tables.subscription = [{ id: "sub_1", guildId: GUILD, status, tier, updatedAt: new Date() }]
      assert.equal(await db.getGuildSubscriptionTier(GUILD), expected, status)
    }
    tables.subscription = []
    tables.proDay = [{ guildId: GUILD, startsAt: new Date(0), endsAt: new Date(Date.now() + 1e9) }]
    assert.equal(await db.getGuildSubscriptionTier(GUILD), "pro")
  } finally {
    centralPlans.tier = plan
    prisma.getPrismaClient = client
    for (const key of Object.keys(ENV)) if (!(key in saved)) delete process.env[key]
    Object.assign(process.env, saved)
  }
})

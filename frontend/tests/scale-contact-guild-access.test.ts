/**
 * The Scale account contact (manager name, email, escalation channel, notes)
 * belongs to a guild. A valid session for the caller's own discordId must not
 * reveal the contact of a guild the caller does not hold.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import { createScaleContactHandlers } from "@/app/api/scale/contact/route"
import { verifyControlPanelGuildAccess } from "@/lib/control-panel-auth"
import type { SubscriptionSummary } from "@/lib/db"

const USER = "111111111111111111"
const OWN_GUILD = "222222222222222222"
const FOREIGN_GUILD = "333333333333333333"

const ownSubscription = {
  id: "sub-own",
  discordId: USER,
  discordServerId: OWN_GUILD,
  name: "Own guild",
  tier: "enterprise",
  status: "active",
} as unknown as SubscriptionSummary

let lookups = 0
const { GET } = createScaleContactHandlers({
  verifyAccess: (request, discordId, guildId) =>
    verifyControlPanelGuildAccess(request, discordId, guildId, {
      verifyUser: async (_req, id) => ({ valid: id === USER, token: "t", sessionHash: "h", user: null }),
      fetchSubscriptions: async () => [ownSubscription],
    }),
  // Both guilds have the plan; only membership must stop the caller.
  fetchTier: async () => "enterprise",
  fetchContact: async (guildId) => {
    lookups += 1
    return { guildId, managerName: "Manager" } as never
  },
})

const get = (guildId: string) =>
  new NextRequest(new Request(`https://vectobeat.example/api/scale/contact?guildId=${guildId}&discordId=${USER}`))

test("scale contact refuses a guild the caller does not hold", async () => {
  lookups = 0
  const res = await GET(get(FOREIGN_GUILD))
  assert.equal(res.status, 403)
  assert.equal(lookups, 0)
})

test("scale contact still serves the caller's own guild", async () => {
  lookups = 0
  const res = await GET(get(OWN_GUILD))
  assert.equal(res.status, 200)
  assert.equal(lookups, 1)
})

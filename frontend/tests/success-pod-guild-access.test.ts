/**
 * Success Pod requests belong to a guild. A valid session or user key for the
 * caller's own discordId is not enough: the caller must hold the guild (own
 * active subscription or Discord admin), otherwise GET and POST refuse.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import { createSuccessPodHandlers } from "@/app/api/success-pod/route"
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

const access: typeof verifyControlPanelGuildAccess = (request, discordId, guildId) =>
  verifyControlPanelGuildAccess(request, discordId, guildId, {
    verifyUser: async (_req, id) => ({ valid: id === USER, token: "t", sessionHash: "h", user: null }),
    fetchSubscriptions: async () => [ownSubscription],
  })

const calls = { fetch: 0, save: 0, mail: 0 }
const handlers = () => {
  calls.fetch = 0
  calls.save = 0
  calls.mail = 0
  return createSuccessPodHandlers({
    verifyAccess: access,
    // The victim guild has the right plan; only membership must stop the caller.
    fetchTier: async () => "enterprise",
    fetchRequests: async () => {
      calls.fetch += 1
      return []
    },
    saveRequest: async (payload) => {
      calls.save += 1
      return { id: "req", createdAt: new Date().toISOString(), status: "open", ...payload } as never
    },
    mail: async () => {
      calls.mail += 1
      return { delivered: true }
    },
  })
}

const get = (guildId: string) =>
  new NextRequest(new Request(`https://vectobeat.example/api/success-pod?guildId=${guildId}&discordId=${USER}`))
const post = (guildId: string) =>
  new NextRequest(
    new Request("https://vectobeat.example/api/success-pod", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ guildId, discordId: USER, summary: "help", contact: "me", guildName: "G" }),
    }),
  )

test("success pod GET refuses a guild the caller does not hold", async () => {
  const { GET } = handlers()
  const res = await GET(get(FOREIGN_GUILD))
  assert.equal(res.status, 403)
  assert.equal(calls.fetch, 0)
})

test("success pod POST refuses a guild the caller does not hold and sends no mail", async () => {
  const { POST } = handlers()
  const res = await POST(post(FOREIGN_GUILD))
  assert.equal(res.status, 403)
  assert.equal(calls.save, 0)
  assert.equal(calls.mail, 0)
})

test("success pod still serves the caller's own guild", async () => {
  const { GET, POST } = handlers()
  assert.equal((await GET(get(OWN_GUILD))).status, 200)
  assert.equal((await POST(post(OWN_GUILD))).status, 200)
  assert.equal(calls.save, 1)
})

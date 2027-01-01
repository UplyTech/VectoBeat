import test from "node:test"
import assert from "node:assert/strict"
import { createApiTokenHandlers } from "@/app/api/control-panel/api-tokens/route"
import { defaultServerFeatureSettings } from "@/lib/server-settings"
import { buildRequest } from "./support/load-failover-simulations"

test("rapid API token churn keeps actor metadata", async () => {
  const events: any[] = []
  let tokens: any[] = [
    {
      id: "t1",
      label: "prod",
      hash: "hash",
      lastFour: "1234",
      createdAt: new Date().toISOString(),
      scopes: [],
      status: "active",
      leakDetected: false,
    },
  ]
  const handlers = createApiTokenHandlers({
    verifyAccess: async () => ({
      ok: true,
      tier: "pro",
      subscription: { id: "s1", discordServerId: "g1", tier: "pro", status: "active" } as any,
      user: {
        id: "u1",
        username: "tester",
        email: "u@test",
        displayName: "Tester",
        avatarUrl: "",
        createdAt: new Date().toISOString(),
        lastSeen: new Date().toISOString(),
        phone: null,
        guilds: [],
      },
    }),
    fetchSettings: async () => ({ ...defaultServerFeatureSettings, apiTokens: tokens }),
    saveSettings: async (_guildId, _discordId, payload) => {
      tokens = payload.apiTokens || []
      return payload as any
    },
    recordEvent: async (payload) => {
      events.push(payload)
    },
    email: async () => ({ delivered: true }),
  })

  await Promise.all([
    handlers.PATCH(
      buildRequest("https://vectobeat.test/api/control-panel/api-tokens", {
        method: "PATCH",
        body: JSON.stringify({ guildId: "g1", discordId: "u1", tokenId: "t1", action: "rotate" }),
      }),
    ),
    handlers.PATCH(
      buildRequest("https://vectobeat.test/api/control-panel/api-tokens", {
        method: "PATCH",
        body: JSON.stringify({ guildId: "g1", discordId: "u1", tokenId: "t1", action: "mark_leak" }),
      }),
    ),
  ])

  assert(events.length >= 2)
  assert(events.every((e: any) => e.actorName === "tester"))
})

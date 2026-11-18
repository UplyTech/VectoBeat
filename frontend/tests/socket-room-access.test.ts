import test from "node:test"
import assert from "node:assert/strict"
import type { NextRequest } from "next/server"
import { authorizeGuildRoomJoin, registerGuildRoomHandlers, type SocketHandshakeLike } from "@/lib/socket-server"
import { verifyControlPanelGuildAccess } from "@/lib/control-panel-auth"
import { extractBearerToken } from "@/lib/auth"
import type { SubscriptionSummary } from "@/lib/db"

const VALID_TOKEN = "session-token-u1"

const subscription = (guildId: string): SubscriptionSummary => ({
  id: `sub-${guildId}`,
  discordId: "u1",
  discordServerId: guildId,
  name: "Guild",
  tier: "pro",
  status: "active",
  stripeCustomerId: null,
  pricePerMonth: 10,
  currentPeriodStart: new Date().toISOString(),
  currentPeriodEnd: new Date().toISOString(),
})

// Runs the real guild check; only the session store and subscription lookup are faked.
const verifyAccess = (request: NextRequest, discordId: string, guildId: string) =>
  verifyControlPanelGuildAccess(request, discordId, guildId, {
    verifyUser: async (req, id) =>
      extractBearerToken(req) === VALID_TOKEN && id === "u1"
        ? { valid: true, token: VALID_TOKEN, sessionHash: "h", user: null }
        : { valid: false, token: null, sessionHash: null, user: null },
    fetchSubscriptions: async (id) => (id === "u1" ? [subscription("guild-own")] : []),
  })

const createClient = (handshake: SocketHandshakeLike) => {
  const listeners = new Map<string, (...args: any[]) => unknown>()
  const emitted: Array<{ event: string; payload: any }> = []
  const rooms = new Set<string>()
  const client = {
    handshake,
    on: (event: string, listener: (...args: any[]) => unknown) => listeners.set(event, listener),
    emit: (event: string, payload?: any) => emitted.push({ event, payload }),
    join: (room: string) => rooms.add(room),
    leave: (room: string) => rooms.delete(room),
  }
  registerGuildRoomHandlers(client, { verifyAccess })
  const trigger = async (event: string, arg: unknown) => {
    await listeners.get(event)?.(arg)
  }
  return { trigger, emitted, rooms }
}

test("anonymous socket cannot join queue or settings rooms", async () => {
  const { trigger, emitted, rooms } = createClient({ headers: {} })
  await trigger("queue:join", "guild-own")
  await trigger("settings:join", "guild-own")
  assert.equal(rooms.size, 0)
  assert.deepEqual(
    emitted.map((entry) => entry.event),
    ["queue:join_denied", "settings:join_denied"],
  )
  assert.equal(emitted[0].payload.code, "unauthorized")
})

test("socket with a forged token is rejected", async () => {
  const { trigger, rooms, emitted } = createClient({ headers: {}, auth: { token: "forged", discordId: "u1" } })
  await trigger("settings:join", "guild-own")
  assert.equal(rooms.size, 0)
  assert.equal(emitted[0].payload.code, "unauthorized")
})

test("signed-in socket cannot join a guild it has no access to", async () => {
  const { trigger, rooms, emitted } = createClient({ headers: {}, auth: { token: VALID_TOKEN, discordId: "u1" } })
  await trigger("queue:join", "guild-foreign")
  await trigger("settings:join", "guild-foreign")
  assert.equal(rooms.size, 0)
  assert.equal(emitted[0].event, "queue:join_denied")
  assert.equal(emitted[0].payload.code, "guild_not_accessible")
})

test("signed-in socket joins its own guild rooms via handshake auth", async () => {
  const { trigger, rooms, emitted } = createClient({ headers: {}, auth: { token: VALID_TOKEN, discordId: "u1" } })
  await trigger("queue:join", "guild-own")
  await trigger("settings:join", "guild-own")
  assert.deepEqual([...rooms].sort(), ["queue:guild-own", "settings:guild-own"])
  assert.deepEqual(
    emitted.map((entry) => entry.event),
    ["queue:joined", "settings:joined"],
  )
})

test("session cookies from the handshake are accepted", async () => {
  const result = await authorizeGuildRoomJoin(
    { headers: { cookie: `discord_token=${VALID_TOKEN}; discord_user_id=u1` } },
    "guild-own",
    { verifyAccess },
  )
  assert.equal(result.ok, true)
})

test("leaving a room needs no check and empty guild ids are ignored", async () => {
  const { trigger, rooms, emitted } = createClient({ headers: {}, auth: { token: VALID_TOKEN, discordId: "u1" } })
  await trigger("queue:join", "  ")
  assert.equal(emitted.length, 0)
  await trigger("queue:join", "guild-own")
  await trigger("queue:leave", "guild-own")
  assert.equal(rooms.size, 0)
})

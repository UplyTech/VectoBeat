import test from "node:test"
import assert from "node:assert/strict"
import type { NextRequest } from "next/server"
import {
  ROOM_ACCESS_TTL_MS,
  authorizeGuildRoomJoin,
  deliverToGuildRoom,
  registerGuildRoomHandlers,
  type SocketHandshakeLike,
} from "@/lib/socket-server"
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

// ─── Re-checking access before delivery ────────────────────────────────────────

const createRoomServer = (options: { revoked: Set<string>; clock: { now: number } }) => {
  const sockets: Array<any> = []
  const verify = (request: NextRequest, discordId: string, guildId: string) => {
    if (options.revoked.has(extractBearerToken(request) ?? "")) {
      return Promise.resolve({ ok: false as const, status: 401, code: "unauthorized" as const })
    }
    return verifyAccess(request, discordId, guildId)
  }
  const roomDeps = { verifyAccess: verify, now: () => options.clock.now }
  const addSocket = async (token: string, guildId: string) => {
    const listeners = new Map<string, (...args: any[]) => unknown>()
    const socket = {
      handshake: { headers: {}, auth: { token, discordId: "u1" } },
      data: {} as any,
      rooms: new Set<string>(),
      received: [] as Array<{ event: string; payload: any }>,
      on: (event: string, listener: (...args: any[]) => unknown) => listeners.set(event, listener),
      emit: (event: string, payload?: any) => socket.received.push({ event, payload }),
      join: (room: string) => socket.rooms.add(room),
      leave: (room: string) => socket.rooms.delete(room),
    }
    registerGuildRoomHandlers(socket, roomDeps)
    await listeners.get("settings:join")?.(guildId)
    sockets.push(socket)
    return socket
  }
  const io = {
    in: (room: string) => ({ fetchSockets: async () => sockets.filter((s) => s.rooms.has(room)) }),
  }
  const deliver = () =>
    deliverToGuildRoom(io, "settings", "guild-own", "server-settings:update", { guildId: "guild-own" }, roomDeps)
  return { addSocket, deliver }
}

const updatesFor = (socket: { received: Array<{ event: string }> }) =>
  socket.received.filter((entry) => entry.event === "server-settings:update").length

test("delivery within the access window does not query the check again", async () => {
  const clock = { now: 1_000 }
  let checks = 0
  const io = {
    in: () => ({
      fetchSockets: async () => [
        {
          handshake: { headers: {} },
          data: { roomAccess: { "settings:guild-own": clock.now + ROOM_ACCESS_TTL_MS } },
          emit: () => undefined,
          leave: () => undefined,
        },
      ],
    }),
  }
  const delivered = await deliverToGuildRoom(io, "settings", "guild-own", "evt", {}, {
    now: () => clock.now,
    verifyAccess: async () => {
      checks += 1
      return { ok: false, status: 401, code: "unauthorized" }
    },
  })
  assert.equal(delivered, 1)
  assert.equal(checks, 0)
})

test("socket loses the room once its session is revoked and the window has expired", async () => {
  const clock = { now: 1_000 }
  const revoked = new Set<string>()
  const server = createRoomServer({ revoked, clock })
  const socket = await server.addSocket(VALID_TOKEN, "guild-own")
  assert.ok(socket.rooms.has("settings:guild-own"))

  revoked.add(VALID_TOKEN)
  clock.now += ROOM_ACCESS_TTL_MS + 1
  await server.deliver()

  assert.equal(socket.rooms.has("settings:guild-own"), false)
  assert.equal(updatesFor(socket), 0)
  assert.ok(socket.received.some((entry) => entry.event === "settings:access_revoked"))
})

test("an authorized socket stays in the room after the window expires", async () => {
  const clock = { now: 1_000 }
  const server = createRoomServer({ revoked: new Set(), clock })
  const socket = await server.addSocket(VALID_TOKEN, "guild-own")
  clock.now += ROOM_ACCESS_TTL_MS + 1
  await server.deliver()
  await server.deliver()
  assert.ok(socket.rooms.has("settings:guild-own"))
  assert.equal(updatesFor(socket), 2)
})

test("a failing re-check removes the socket instead of delivering", async () => {
  const socket = {
    handshake: { headers: {}, auth: { token: VALID_TOKEN, discordId: "u1" } },
    data: { roomAccess: { "settings:guild-own": 0 } },
    left: [] as string[],
    received: [] as string[],
    emit: (event: string) => socket.received.push(event),
    leave: (room: string) => socket.left.push(room),
  }
  const io = { in: () => ({ fetchSockets: async () => [socket] }) }
  const delivered = await deliverToGuildRoom(io, "settings", "guild-own", "server-settings:update", {}, {
    now: () => 1_000,
    verifyAccess: async () => {
      throw new Error("database down")
    },
  })
  assert.equal(delivered, 0)
  assert.deepEqual(socket.left, ["settings:guild-own"])
  assert.ok(!socket.received.includes("server-settings:update"))
})

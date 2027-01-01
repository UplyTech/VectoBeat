import test from "node:test"
import assert from "node:assert/strict"
import { ROOM_ACCESS_TTL_MS, authorizeGuildRoomJoin, deliverToGuildRoom } from "@/lib/socket-server"
import { createClient, VALID_TOKEN, verifyAccess, createRoomServer, updatesFor } from "./support/socket-room-access"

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

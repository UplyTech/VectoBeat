import test from "node:test"
import assert from "node:assert/strict"
import { deliverToGuildRoom } from "@/lib/socket-server"
import { VALID_TOKEN } from "./support/socket-room-access"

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

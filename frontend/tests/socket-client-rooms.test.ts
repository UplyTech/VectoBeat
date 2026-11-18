import test from "node:test"
import assert from "node:assert/strict"
import { bindGuildRoom } from "@/lib/socket-client-auth"

const createSocket = (connected = false) => {
  const listeners = new Map<string, Set<(...args: any[]) => void>>()
  const emitted: Array<{ event: string; arg: unknown }> = []
  const socket = {
    connected,
    on: (event: string, listener: (...args: any[]) => void) => {
      if (!listeners.has(event)) listeners.set(event, new Set())
      listeners.get(event)!.add(listener)
    },
    off: (event: string, listener: (...args: any[]) => void) => {
      listeners.get(event)?.delete(listener)
    },
    emit: (event: string, arg?: unknown) => {
      emitted.push({ event, arg })
    },
    // Simulates an event coming from the server.
    receive: (event: string, payload?: unknown) => {
      for (const listener of listeners.get(event) ?? []) listener(payload)
    },
    listenerCount: () => Array.from(listeners.values()).reduce((sum, set) => sum + set.size, 0),
  }
  return { socket, emitted }
}

test("joins on connect and again after every reconnect", () => {
  const { socket, emitted } = createSocket(false)
  bindGuildRoom(socket, "queue", "g1")
  assert.equal(emitted.length, 0)
  socket.receive("connect")
  socket.receive("connect")
  assert.deepEqual(emitted, [
    { event: "queue:join", arg: "g1" },
    { event: "queue:join", arg: "g1" },
  ])
})

test("joins right away when the socket is already connected", () => {
  const { socket, emitted } = createSocket(true)
  bindGuildRoom(socket, "settings", "g1")
  assert.deepEqual(emitted, [{ event: "settings:join", arg: "g1" }])
})

test("reports joined, denied and revoked for its own guild only", () => {
  const { socket } = createSocket(true)
  const seen: string[] = []
  bindGuildRoom(socket, "settings", "g1", {
    onJoined: () => seen.push("joined"),
    onNoAccess: (code) => seen.push(`no-access:${code ?? ""}`),
  })
  socket.receive("settings:joined", { guildId: "other" })
  socket.receive("settings:joined", { guildId: "g1" })
  socket.receive("settings:join_denied", { guildId: "g1", code: "guild_not_accessible" })
  socket.receive("settings:access_revoked", { guildId: "g1" })
  assert.deepEqual(seen, ["joined", "no-access:guild_not_accessible", "no-access:"])
})

test("cleanup leaves the room and removes its listeners", () => {
  const { socket, emitted } = createSocket(true)
  const unbind = bindGuildRoom(socket, "queue", "g1")
  unbind()
  assert.deepEqual(emitted.at(-1), { event: "queue:leave", arg: "g1" })
  assert.equal(socket.listenerCount(), 0)
})

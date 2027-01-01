/** What the tests "socket-room-access" share. */
import type { NextRequest } from "next/server"
import { deliverToGuildRoom, registerGuildRoomHandlers, type SocketHandshakeLike } from "@/lib/socket-server"
import { verifyControlPanelGuildAccess } from "@/lib/control-panel-auth"
import { extractBearerToken } from "@/lib/auth"
import type { SubscriptionSummary } from "@/lib/db"

export const VALID_TOKEN = "session-token-u1"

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
export const verifyAccess = (request: NextRequest, discordId: string, guildId: string) =>
  verifyControlPanelGuildAccess(request, discordId, guildId, {
    verifyUser: async (req, id) =>
      extractBearerToken(req) === VALID_TOKEN && id === "u1"
        ? { valid: true, token: VALID_TOKEN, sessionHash: "h", user: null }
        : { valid: false, token: null, sessionHash: null, user: null },
    fetchSubscriptions: async (id) => (id === "u1" ? [subscription("guild-own")] : []),
  })

export const createClient = (handshake: SocketHandshakeLike) => {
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

// ─── Re-checking access before delivery ────────────────────────────────────────

export const createRoomServer = (options: { revoked: Set<string>; clock: { now: number } }) => {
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

export const updatesFor = (socket: { received: Array<{ event: string }> }) =>
  socket.received.filter((entry) => entry.event === "server-settings:update").length

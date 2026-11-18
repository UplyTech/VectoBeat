import type { NextApiResponse } from "next"
import { NextRequest } from "next/server"
import { Server as IOServer } from "socket.io"
import { getAllMetrics } from "@/lib/metrics"
import { verifyControlPanelGuildAccess, type GuildAccessResult } from "@/lib/control-panel-auth"
import { logError } from "./utils/error-handling"

type SocketMeta = {
  metricsInterval?: NodeJS.Timeout | null
}

type WithServer = {
  io?: IOServer
  meta?: SocketMeta
}

const SOCKET_PATH = "/api/socket"

// The parts of a Socket.IO handshake the room check reads.
export type SocketHandshakeLike = {
  headers: Record<string, string | string[] | undefined>
  auth?: Record<string, unknown> | null
}

// The parts of a Socket.IO client the room handlers use.
export type RoomClientLike = {
  handshake: SocketHandshakeLike
  on: (event: string, listener: (...args: any[]) => void) => unknown
  emit: (event: string, ...args: any[]) => unknown
  join: (room: string) => unknown
  leave: (room: string) => unknown
}

type RoomAccessDeps = {
  verifyAccess?: typeof verifyControlPanelGuildAccess
}

const DISCORD_ID_COOKIES = ["discord_user_id", "discord_id", "discordId"]

const readString = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null)

/**
 * Rebuilds the handshake as a request so the room check runs through the same
 * session and guild checks as the control-panel API routes: the bearer token
 * comes from `auth.token` or the `discord_token` cookie, the user from
 * `auth.discordId` or the `discord_user_id` cookie.
 */
export const handshakeToRequest = (handshake: SocketHandshakeLike) => {
  const headers = new Headers()
  for (const [name, value] of Object.entries(handshake.headers || {})) {
    if (typeof value === "string") headers.set(name, value)
    else if (Array.isArray(value)) headers.set(name, value.join(", "))
  }
  const authToken = readString(handshake.auth?.token)
  if (authToken) {
    headers.set("authorization", `Bearer ${authToken}`)
  }
  const request = new NextRequest(new Request(`http://localhost${SOCKET_PATH}`, { headers }))
  const discordId =
    readString(handshake.auth?.discordId) ||
    DISCORD_ID_COOKIES.map((name) => readString(request.cookies.get(name)?.value)).find(Boolean) ||
    null
  return { request, discordId }
}

export const authorizeGuildRoomJoin = async (
  handshake: SocketHandshakeLike,
  guildId: string,
  deps: RoomAccessDeps = {},
): Promise<GuildAccessResult> => {
  const { request, discordId } = handshakeToRequest(handshake)
  if (!discordId) {
    return { ok: false, status: 401, code: "unauthorized" }
  }
  const verifyAccess = deps.verifyAccess ?? verifyControlPanelGuildAccess
  return verifyAccess(request, discordId, guildId)
}

type RoomKind = "queue" | "settings"

export const registerGuildRoomHandlers = (client: RoomClientLike, deps: RoomAccessDeps = {}) => {
  const join = async (kind: RoomKind, guildId: unknown) => {
    const id = readString(guildId)
    if (!id) return
    let access: GuildAccessResult
    try {
      access = await authorizeGuildRoomJoin(client.handshake, id, deps)
    } catch (error) {
      logError(`Socket ${kind} room check failed`, error)
      access = { ok: false, status: 500, code: "unauthorized" }
    }
    if (!access.ok) {
      client.emit(`${kind}:join_denied`, { guildId: id, code: access.code })
      return
    }
    client.join(`${kind}:${id}`)
    client.emit(`${kind}:joined`, { guildId: id })
  }

  const leave = (kind: RoomKind, guildId: unknown) => {
    const id = readString(guildId)
    if (id) client.leave(`${kind}:${id}`)
  }

  client.on("queue:join", (guildId: unknown) => join("queue", guildId))
  client.on("queue:leave", (guildId: unknown) => leave("queue", guildId))
  client.on("settings:join", (guildId: unknown) => join("settings", guildId))
  client.on("settings:leave", (guildId: unknown) => leave("settings", guildId))
}

const ensureMeta = (server: WithServer) => {
  if (!server.meta) {
    server.meta = {}
  }
  return server.meta
}

export const ensureSocketServer = async (
  res: NextApiResponse,
  options: { withMetrics?: boolean } = {},
): Promise<IOServer> => {
  const socket = res.socket as any
  if (!socket || !socket.server) {
    throw new Error("Socket server unavailable")
  }

  if (!socket.server.io) {
    const io = new IOServer(socket.server, {
      path: SOCKET_PATH,
      addTrailingSlash: false,
    })

    io.on("connection", (client) => {
      client.emit("stats:connected", { ok: true })
      registerGuildRoomHandlers(client)
    })

    socket.server.io = io
    socket.server.meta = { metricsInterval: null }
  }

  const io: IOServer = socket.server.io
  const meta = ensureMeta(socket.server)

  if (options.withMetrics && !meta.metricsInterval) {
    const broadcastMetrics = async () => {
      try {
        const payload = await getAllMetrics()
        io.emit("stats:update", payload)
      } catch (error) {
        logError("Failed to broadcast analytics", error)
      }
    }

    void broadcastMetrics()
    meta.metricsInterval = setInterval(broadcastMetrics, 30_000)
  }

  return io
}

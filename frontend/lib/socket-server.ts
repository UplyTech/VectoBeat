import type { NextApiResponse } from "next"
import { NextRequest } from "next/server"
import { Server as IOServer } from "socket.io"
import { getAllMetrics, toPublicCombined } from "@/lib/metrics"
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
  data?: any
  on: (event: string, listener: (...args: any[]) => void) => unknown
  emit: (event: string, ...args: any[]) => unknown
  join: (room: string) => unknown
  leave: (room: string) => unknown
}

// The parts of a socket in a room that guarded delivery uses.
export type GuildRoomSocketLike = {
  handshake: SocketHandshakeLike
  data?: any
  emit: (event: string, ...args: any[]) => unknown
  leave: (room: string) => unknown
}

export type GuildRoomServerLike = {
  in: (room: string) => { fetchSockets: () => Promise<GuildRoomSocketLike[]> }
}

type RoomAccessDeps = {
  verifyAccess?: typeof verifyControlPanelGuildAccess
  now?: () => number
}

// How long a successful guild check counts for a socket in a room. After that the
// next delivery to the room checks session and guild access again. This bounds
// how long a revoked session or lost guild access keeps receiving updates and
// keeps the check to at most one per socket and room per interval.
export const ROOM_ACCESS_TTL_MS = 60_000

type RoomAccessState = Record<string, number>

const roomAccessState = (client: { data?: any }): RoomAccessState => {
  if (!client.data || typeof client.data !== "object") client.data = {}
  if (!client.data.roomAccess || typeof client.data.roomAccess !== "object") client.data.roomAccess = {}
  return client.data.roomAccess as RoomAccessState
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
  const now = deps.now ?? Date.now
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
    roomAccessState(client)[`${kind}:${id}`] = now() + ROOM_ACCESS_TTL_MS
    client.join(`${kind}:${id}`)
    client.emit(`${kind}:joined`, { guildId: id })
  }

  const leave = (kind: RoomKind, guildId: unknown) => {
    const id = readString(guildId)
    if (!id) return
    delete roomAccessState(client)[`${kind}:${id}`]
    client.leave(`${kind}:${id}`)
  }

  client.on("queue:join", (guildId: unknown) => join("queue", guildId))
  client.on("queue:leave", (guildId: unknown) => leave("queue", guildId))
  client.on("settings:join", (guildId: unknown) => join("settings", guildId))
  client.on("settings:leave", (guildId: unknown) => leave("settings", guildId))
}

/**
 * Checks that a socket in a guild room may still receive updates. Within
 * ROOM_ACCESS_TTL_MS of the last successful check nothing is queried; after
 * that the session and guild check from the join runs again. A failed or
 * erroring check removes the socket from the room.
 */
export const revalidateRoomAccess = async (
  socket: GuildRoomSocketLike,
  kind: RoomKind,
  guildId: string,
  deps: RoomAccessDeps = {},
): Promise<boolean> => {
  const now = deps.now ?? Date.now
  const room = `${kind}:${guildId}`
  const state = roomAccessState(socket)
  const expiresAt = state[room]
  if (typeof expiresAt === "number" && expiresAt > now()) {
    return true
  }
  let allowed = false
  try {
    const access = await authorizeGuildRoomJoin(socket.handshake, guildId, deps)
    allowed = access.ok
  } catch (error) {
    logError(`Socket ${kind} room recheck failed`, error)
  }
  if (allowed) {
    state[room] = now() + ROOM_ACCESS_TTL_MS
    return true
  }
  delete state[room]
  socket.leave(room)
  socket.emit(`${kind}:access_revoked`, { guildId })
  return false
}

/**
 * Sends an event to a guild room, but only to sockets whose access still holds.
 * Use this instead of io.to(room).emit for queue and settings rooms.
 */
export const deliverToGuildRoom = async (
  io: GuildRoomServerLike,
  kind: RoomKind,
  guildId: string,
  event: string,
  payload: unknown,
  deps: RoomAccessDeps = {},
) => {
  const sockets = await io.in(`${kind}:${guildId}`).fetchSockets()
  let delivered = 0
  await Promise.all(
    sockets.map(async (socket) => {
      if (await revalidateRoomAccess(socket, kind, guildId, deps)) {
        socket.emit(event, payload)
        delivered += 1
      }
    }),
  )
  return delivered
}

const ensureMeta = (server: WithServer) => {
  if (!server.meta) {
    server.meta = {}
  }
  return server.meta
}

const originOf = (value: string | null | undefined) => {
  if (!value) return null
  try {
    return new URL(value.includes("://") ? value : `https://${value}`).origin.toLowerCase()
  } catch {
    return null
  }
}

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]"])

/**
 * Origins that may open a socket: the site's own addresses from
 * NEXT_PUBLIC_URL, VERCEL_URL and SOCKET_ALLOWED_ORIGINS (comma-separated),
 * plus localhost in development.
 */
export const allowedSocketOrigins = (env: Record<string, string | undefined> = process.env) => {
  const configured = [env.NEXT_PUBLIC_URL, env.VERCEL_URL, ...(env.SOCKET_ALLOWED_ORIGINS ?? "").split(",")]
  return new Set(configured.map((value) => originOf(value?.trim())).filter((value): value is string => Boolean(value)))
}

/**
 * Cross-site check for the Socket.IO handshake. Browsers always send Origin on
 * WebSocket and cross-origin requests and the page cannot change it, so a
 * foreign page is refused. Allowed: an origin from the allowlist, an origin
 * equal to the requested host (same site, e.g. direct IP access), localhost in
 * development, and requests without Origin (same-origin polling GETs and
 * non-browser clients; they still need a session for guild rooms).
 */
export const isAllowedSocketOrigin = (
  origin: string | undefined,
  host: string | undefined,
  env: Record<string, string | undefined> = process.env,
) => {
  if (!origin) return true
  let parsed: URL
  try {
    parsed = new URL(origin)
  } catch {
    return false
  }
  const normalized = parsed.origin.toLowerCase()
  if (allowedSocketOrigins(env).has(normalized)) return true
  if (host && parsed.host.toLowerCase() === host.toLowerCase()) return true
  if (env.NODE_ENV !== "production" && LOCAL_HOSTNAMES.has(parsed.hostname.toLowerCase())) return true
  return false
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
      allowRequest: (req, callback) => {
        const allowed = isAllowedSocketOrigin(req.headers.origin, req.headers.host)
        callback(allowed ? null : "origin_not_allowed", allowed)
      },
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
        // Every socket gets this, signed in or not: public view only.
        const payload = toPublicCombined(await getAllMetrics())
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

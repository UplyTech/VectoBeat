/** Who may listen to the queue of a server. */
import { NextRequest } from "next/server"
import { verifyControlPanelGuildAccess, type GuildAccessResult } from "@/lib/control-panel-auth"
import { SOCKET_PATH } from "./shared"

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

export type RoomAccessDeps = {
  verifyAccess?: typeof verifyControlPanelGuildAccess
  now?: () => number
}

// How long a successful guild check counts for a socket in a room. After that the
// next delivery to the room checks session and guild access again. This bounds
// how long a revoked session or lost guild access keeps receiving updates and
// keeps the check to at most one per socket and room per interval.
export const ROOM_ACCESS_TTL_MS = 60_000

type RoomAccessState = Record<string, number>

export const roomAccessState = (client: { data?: any }): RoomAccessState => {
  if (!client.data || typeof client.data !== "object") client.data = {}
  if (!client.data.roomAccess || typeof client.data.roomAccess !== "object") client.data.roomAccess = {}
  return client.data.roomAccess as RoomAccessState
}

const DISCORD_ID_COOKIES = ["discord_user_id", "discord_id", "discordId"]

export const readString = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null)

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

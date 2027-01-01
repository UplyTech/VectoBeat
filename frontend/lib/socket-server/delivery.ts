/** Lets people into the room of a server and brings them its queue. */
import type { GuildAccessResult } from "@/lib/control-panel-auth"
import { logError } from "../utils/error-handling"
import {
  readString,
  authorizeGuildRoomJoin,
  roomAccessState,
  ROOM_ACCESS_TTL_MS,
  type RoomClientLike,
  type RoomAccessDeps,
  type GuildRoomSocketLike,
  type GuildRoomServerLike,
} from "./rooms"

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

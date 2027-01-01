import type { NextApiResponse } from "next"
import { Server as IOServer } from "socket.io"
import { SOCKET_PATH } from "./socket-server/shared"
import { isAllowedSocketOrigin } from "./socket-server/origins"
import { registerGuildRoomHandlers } from "./socket-server/delivery"

export { ROOM_ACCESS_TTL_MS, handshakeToRequest, authorizeGuildRoomJoin } from "./socket-server/rooms"
export type { SocketHandshakeLike, RoomClientLike, GuildRoomSocketLike, GuildRoomServerLike } from "./socket-server/rooms"
export { registerGuildRoomHandlers, revalidateRoomAccess, deliverToGuildRoom } from "./socket-server/delivery"
export { allowedSocketOrigins, isAllowedSocketOrigin } from "./socket-server/origins"

export const ensureSocketServer = async (
  res: NextApiResponse,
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
    socket.server.meta = {}
  }

  const io: IOServer = socket.server.io
  return io
}

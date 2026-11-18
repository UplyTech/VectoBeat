// Credentials for the Socket.IO handshake. The server checks them in
// queue:join / settings:join with the same guild check as the control-panel
// API. The httpOnly session cookies are sent as well; this covers sessions that
// only live in localStorage.
export type SocketClientAuth = { token?: string; discordId?: string }

export const readSocketClientAuth = (): SocketClientAuth => {
  if (typeof window === "undefined") return {}
  try {
    const token = window.localStorage.getItem("discord_token") || undefined
    const discordId = window.localStorage.getItem("discord_user_id") || undefined
    return { token, discordId }
  } catch {
    return {}
  }
}

// Socket.IO calls this on every (re)connect, so a later sign-in is picked up.
export const socketAuthCallback = (cb: (data: object) => void) => cb(readSocketClientAuth())

type GuildRoomSocket = {
  connected: boolean
  on: (event: string, listener: (...args: any[]) => void) => unknown
  off: (event: string, listener: (...args: any[]) => void) => unknown
  emit: (event: string, ...args: any[]) => unknown
}

/**
 * Keeps a socket in a guild room: joins now (if connected) and again after every
 * reconnect, since the server drops rooms with the connection. Reports the
 * server's answer for this guild. Returns a cleanup that leaves the room.
 */
export const bindGuildRoom = (
  socket: GuildRoomSocket,
  kind: "queue" | "settings",
  guildId: string,
  handlers: { onJoined?: () => void; onNoAccess?: (code?: string) => void } = {},
) => {
  const join = () => {
    socket.emit(`${kind}:join`, guildId)
  }
  const handleJoined = (payload: { guildId?: string }) => {
    if (payload?.guildId === guildId) handlers.onJoined?.()
  }
  const handleNoAccess = (payload: { guildId?: string; code?: string }) => {
    if (payload?.guildId === guildId) handlers.onNoAccess?.(payload.code)
  }

  socket.on("connect", join)
  socket.on(`${kind}:joined`, handleJoined)
  socket.on(`${kind}:join_denied`, handleNoAccess)
  socket.on(`${kind}:access_revoked`, handleNoAccess)
  if (socket.connected) join()

  return () => {
    socket.off("connect", join)
    socket.off(`${kind}:joined`, handleJoined)
    socket.off(`${kind}:join_denied`, handleNoAccess)
    socket.off(`${kind}:access_revoked`, handleNoAccess)
    socket.emit(`${kind}:leave`, guildId)
  }
}

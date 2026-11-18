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

/** Asks the website about the new server. */
import { readSocketClientAuth } from "@/lib/socket-client-auth"

export type Server = { id: string; name: string; icon?: string | null; hasBot: boolean; isAdmin: boolean }
export type Session = { authenticated?: boolean; requiresTwoFactor?: boolean; id?: string; username?: string | null; guilds?: Server[] }
export type User = { id: string; servers: Server[] }

export const POLL_MS = 3_000
export const POLL_ROUNDS = 20
export const ENDPOINT = "/api/control-panel/welcome"

export const pathFor = (guildId: string | null) => (guildId ? `/welcome?guild=${guildId}` : "/welcome")

export const headers = () => {
  const { token } = readSocketClientAuth()
  return { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }
}

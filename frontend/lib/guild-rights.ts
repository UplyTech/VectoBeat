import { apiClient, ApiError } from "./api-client"
import type { StoredUserProfile } from "./db"
import { logError } from "./utils/error-handling"

/**
 * Who may manage a server is decided by Discord, and it changes: somebody is no longer an admin, or has just
 * founded a server. The profile only remembers the answer, so it is asked for again while somebody works here.
 */
export type DiscordGuild = { id: string; name: string; icon?: string | null; owner?: boolean; permissions?: string; isAdmin: boolean; hasBot: boolean }

/** Older than this, Discord is asked again. */
const FRESH_MS = 5 * 60_000
/** When Discord does not answer, the last known rights count this long. */
const TRUSTED_MS = 24 * 3_600_000
/** Pause after a failed question. */
const PAUSE_MS = 30_000

/** "Administrator" or "Manage Server". The rights are a number too long for `number`, so Discord sends text. */
export const maySetUp = (permissions: unknown) => typeof permissions === "string" && /^\d+$/.test(permissions) && (BigInt(permissions) & BigInt(0x28)) !== BigInt(0)

export const readGuilds = (raw: unknown): DiscordGuild[] =>
  Array.isArray(raw)
    ? raw
        .filter((guild) => typeof guild?.id === "string" && typeof guild.name === "string")
        .map(({ id, name, icon, owner, permissions }) => ({ id, name, icon, owner, permissions: typeof permissions === "string" ? permissions : undefined, isAdmin: owner === true || maySetUp(permissions), hasBot: false }))
    : []

const running = new Map<string, Promise<DiscordGuild[] | "refused" | null>>()
const failed = new Map<string, number>()

const askDiscord = async (token: string) => {
  try {
    const raw = await apiClient<unknown>("https://discord.com/api/users/@me/guilds", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(5_000) })
    return Array.isArray(raw) ? readGuilds(raw) : null
  } catch (error) {
    return error instanceof ApiError && error.status === 401 ? ("refused" as const) : null
  }
}

type Deps = { ask?: typeof askDiscord; save: (_discordId: string, _guilds: DiscordGuild[]) => Promise<void>; now?: () => number }

/** The profile with rights of today. Null when Discord no longer accepts the sign-in behind this session. */
export const withCurrentGuilds = async (profile: StoredUserProfile, token: string, deps: Deps, maxAge = FRESH_MS): Promise<StoredUserProfile | null> => {
  const now = (deps.now ?? Date.now)()
  const age = now - (profile.guildsAt ? Date.parse(profile.guildsAt) : 0)
  if (age < maxAge) return profile
  const fallback = () => (age < TRUSTED_MS ? profile : { ...profile, guilds: profile.guilds.map((guild) => ({ ...guild, isAdmin: false })) })
  if (now - (failed.get(profile.id) ?? -PAUSE_MS) < PAUSE_MS) return fallback()

  let question = running.get(profile.id)
  if (!question) {
    question = (deps.ask ?? askDiscord)(token).finally(() => running.delete(profile.id))
    running.set(profile.id, question)
  }
  const answer = await question
  if (answer === "refused") return null
  if (!answer) {
    if (failed.size > 5_000) failed.clear()
    failed.set(profile.id, now)
    return fallback()
  }
  failed.delete(profile.id)
  const known = new Map(profile.guilds.map((guild) => [guild.id, guild.hasBot]))
  const guilds = answer.map((guild) => ({ ...guild, hasBot: Boolean(known.get(guild.id)) }))
  await deps.save(profile.id, guilds).catch((error) => logError("[VectoBeat] Failed to keep the servers of a profile:", error))
  return { ...profile, guilds, guildsAt: new Date(now).toISOString() }
}

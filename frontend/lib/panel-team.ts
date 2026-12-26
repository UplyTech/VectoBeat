import { Prisma } from "@prisma/client"
import { getGuildSubscriptionTier, getPool } from "./db"

/**
 * People who may use the music part of the Control Panel without managing the
 * server on Discord. Stored with the server settings under `panelTeam`.
 */
export type TeamMember = { discordId: string; name: string; addedAt: string }

export const TEAM_LIMIT = 25
const DISCORD_ID = /^\d{17,20}$/

export const isDiscordId = (value: unknown): value is string => typeof value === "string" && DISCORD_ID.test(value)

export const parseTeam = (settings: unknown): TeamMember[] => {
  const list = settings && typeof settings === "object" ? (settings as Record<string, unknown>).panelTeam : null
  if (!Array.isArray(list)) return []
  return list.filter((entry): entry is TeamMember => Boolean(entry) && isDiscordId(entry.discordId)).map(({ discordId, name, addedAt }) => ({ discordId, name: String(name ?? ""), addedAt: String(addedAt ?? "") }))
}

const readSettings = async (guildId: string) => {
  const record = await getPool()?.serverSetting.findUnique({ where: { guildId } })
  const raw = record?.settings
  const settings = typeof raw === "string" ? JSON.parse(raw) : raw
  return (settings && typeof settings === "object" ? settings : {}) as Record<string, unknown>
}

export const getTeam = async (guildId: string) => parseTeam(await readSettings(guildId))

const mergeSettings = async (guildId: string, savedBy: string, updates: Record<string, unknown>) => {
  const db = getPool()
  if (!db) throw new Error("Database unavailable")
  const settings = { ...(await readSettings(guildId)), ...updates } as unknown as Prisma.JsonObject
  // The settings of a server name who saved them. Someone who joins by link is not that person.
  await db.serverSetting.upsert({ where: { guildId }, update: { settings }, create: { guildId, discordId: savedBy, settings } })
}

export const saveTeam = (guildId: string, savedBy: string, team: TeamMember[]) => mergeSettings(guildId, savedBy, { panelTeam: team })

/** Link into the team. Only the hash of its code is stored. */
export type TeamInvite = { hash: string; expiresAt: string }

export const saveTeamInvite = (guildId: string, savedBy: string, invite: TeamInvite) => mergeSettings(guildId, savedBy, { panelTeamInvite: invite })

export const getTeamInvite = async (guildId: string): Promise<TeamInvite | null> => {
  const invite = (await readSettings(guildId)).panelTeamInvite as Partial<TeamInvite> | null | undefined
  return invite && typeof invite.hash === "string" && typeof invite.expiresAt === "string" ? { hash: invite.hash, expiresAt: invite.expiresAt } : null
}

export const isTeamMember = async (guildId: string, discordId: string) => (await getTeam(guildId)).some((entry) => entry.discordId === discordId)

/** Servers on which this person is in the team. */
export const listTeamGuilds = async (discordId: string) => {
  const db = getPool()
  if (!db || !isDiscordId(discordId)) return []
  const rows = await db.$queryRaw<Array<{ guild_id: string; settings: unknown }>>`
    SELECT guild_id, settings FROM server_settings WHERE settings LIKE ${`%"panelTeam"%${discordId}%`}`
  const guilds = rows.filter((row) => parseTeam(typeof row.settings === "string" ? JSON.parse(row.settings) : row.settings).some((entry) => entry.discordId === discordId))
  return Promise.all(guilds.map(async (row) => ({ id: row.guild_id, tier: await getGuildSubscriptionTier(row.guild_id) })))
}

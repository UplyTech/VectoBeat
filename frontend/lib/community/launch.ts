import { changed, remembered } from "../site-cache"
import { unlock } from "./achievement-store"
import { community, CommunityError, type Db } from "./core"
import { settingsEnv } from "../settings"

type Env = Record<string, string | undefined>

/** The first servers after the start get a month of Pro. */
export const LAUNCH_SERVERS = 100
export const LAUNCH_DAYS = 30
const SOURCE = "launch"
const DAY_MS = 86_400_000

/** The start has a date in LAUNCH_AT. Without one nothing about it appears anywhere. */
export const launchedAt = (env: Env = settingsEnv(), now = new Date()): Date | null => {
  const at = new Date(env.LAUNCH_AT?.trim() || NaN)
  return !Number.isNaN(at.getTime()) && at <= now ? at : null
}

const count = (db: Db): Promise<number> => db.proDay.count({ where: { source: SOURCE } })
const leftOver = remembered("community", "launch", async () => Math.max(0, LAUNCH_SERVERS - (await count(community()))))

/** Places that are still free, or null if there is nothing to get. */
export const launchPlaces = async (): Promise<number | null> => (launchedAt() ? (await leftOver()) || null : null)
export const hasLaunchMonth = async (guildId: string, db: Db = community()) => (await db.proDay.count({ where: { source: SOURCE, guildId } })) > 0

export const takeLaunchMonth = async (discordId: string, guild: { id: string; name: string }, db: Db = community(), env: Env = settingsEnv(), now = new Date()) => {
  if (!launchedAt(env, now)) throw new CommunityError("not_yet", 409)
  // Serializable: the hundredth place must not be given away twice.
  const endsAt: Date = await db.$transaction(async (tx: Db) => {
    if (await hasLaunchMonth(guild.id, tx)) throw new CommunityError("launch_taken", 409)
    if ((await count(tx)) >= LAUNCH_SERVERS) throw new CommunityError("launch_full", 409)
    const last = await tx.proDay.findMany({ where: { guildId: guild.id, endsAt: { gt: now } }, orderBy: { endsAt: "desc" }, take: 1 })
    const startsAt: Date = last[0]?.endsAt ?? now
    const until = new Date(startsAt.getTime() + LAUNCH_DAYS * DAY_MS)
    await tx.proDay.create({ data: { guildId: guild.id, guildName: guild.name.slice(0, 120), discordId, source: SOURCE, days: LAUNCH_DAYS, startsAt, endsAt: until } })
    return until
  }, { isolationLevel: "Serializable" })
  await unlock("server", guild.id, { launch: 1 }, db)
  changed("community")
  return { until: endsAt.toISOString() }
}

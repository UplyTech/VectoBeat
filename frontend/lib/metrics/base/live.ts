/** What the bot says about itself right now. */
import type { BotMetricHistoryEntry } from "@/lib/db"
import { getBotStatus } from "@/lib/bot-status"
import { normalizeNumber } from "../format"

type BotStatus = Awaited<ReturnType<typeof getBotStatus>>

export const resolveArrayCount = (payload: { guilds?: unknown[]; servers?: unknown[] }) => {
  if (Array.isArray(payload.guilds)) return payload.guilds.length
  if (Array.isArray(payload.servers)) return payload.servers.length
  return undefined
}

/** People who listen right now, in total and per voice channel. */
export const listenersOf = (botStatus: BotStatus, fallbackSnapshot: BotMetricHistoryEntry | null) => {
  const playersDetail =
    botStatus && Array.isArray((botStatus as { playersDetail?: Array<{ isPlaying?: boolean }> }).playersDetail)
      ? ((botStatus as { playersDetail?: Array<{ isPlaying?: boolean }> }).playersDetail ?? [])
      : []
  const listenerDetail =
    botStatus &&
      Array.isArray(
        (
          botStatus as {
            listenerDetail?: Array<{ guildId: string; channelId: string; listeners: number; guildName?: string; channelName?: string }>
          }
        ).listenerDetail,
      )
      ? (
        botStatus as {
          listenerDetail?: Array<{ guildId: string; channelId: string; listeners: number; guildName?: string; channelName?: string }>
        }
      ).listenerDetail!.map((entry) => {
        const listeners = normalizeNumber(entry.listeners)
        // Fallback: If individual channel reports 0 but we have total listeners, 
        // and we only have ONE connection, it's likely that connection has all listeners.
        return {
          guildId: typeof entry.guildId === "string" ? entry.guildId : "",
          guildName: typeof entry.guildName === "string" ? entry.guildName : undefined,
          channelId: typeof entry.channelId === "string" ? entry.channelId : "",
          channelName: typeof entry.channelName === "string" ? entry.channelName : undefined,
          listeners: listeners || 0,
        }
      })
      : []
  const rawCurrentListeners = normalizeNumber(
    botStatus?.activePlayers ??
    botStatus?.players ??
    botStatus?.currentListeners ??
    botStatus?.listeners ??
    (playersDetail.length ? playersDetail.filter((player) => player?.isPlaying).length : undefined) ??
    fallbackSnapshot?.activeListeners,
  )
  const activeUsers = normalizeNumber(rawCurrentListeners)

  // If we have total listeners but individual counts are 0, and we only have one connection, 
  // assign total listeners to that connection.
  if (activeUsers > 0 && listenerDetail.length === 1 && listenerDetail[0].listeners === 0) {
    listenerDetail[0].listeners = activeUsers
  } else if (activeUsers > 0 && listenerDetail.length > 1 && listenerDetail.every(d => d.listeners === 0)) {
    // If multiple connections but all 0, distribute them roughly (best effort)
    const perConnection = Math.floor(activeUsers / listenerDetail.length)
    listenerDetail.forEach((d, i) => {
      d.listeners = i === 0 ? perConnection + (activeUsers % listenerDetail.length) : perConnection
    })
  }
  return { listenerDetail, rawCurrentListeners, activeUsers }
}

/** What the bot counted in the last 24 hours, and its shards. */
export const dayOfBot = (botStatus: NonNullable<BotStatus>) => ({
  incidents24h: normalizeNumber((botStatus as { incidents24h?: number; incidents?: number }).incidents24h ?? (botStatus as { incidents?: number }).incidents ?? 0),
  commands24h: normalizeNumber((botStatus as { commands24h?: number; commands?: number }).commands24h ?? (botStatus as { commands?: number }).commands ?? 0),
  shardsOnline: normalizeNumber(
    (botStatus as { shardsOnline?: number }).shardsOnline ??
    (Array.isArray((botStatus as { shards?: Array<{ online?: boolean }> }).shards)
      ? (botStatus as { shards?: Array<{ online?: boolean }> }).shards!.filter((shard) => shard && shard.online !== false).length
      : 0),
  ),
  shardsTotal: normalizeNumber(
    (botStatus as { shardsTotal?: number }).shardsTotal ??
    (Array.isArray((botStatus as { shards?: Array<unknown> }).shards)
      ? (botStatus as { shards?: Array<unknown> }).shards!.length
      : (botStatus as { shardCount?: number }).shardCount ?? 0),
  ),
})

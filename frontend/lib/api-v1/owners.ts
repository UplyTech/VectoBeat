/** Whose key it is, and how often it may be used. */
import { callGuildAction } from "../bot-status"
import { getGuildSubscriptionTier, getPool, getServerSettings, recordApiTokenEvent } from "../db"
import type { ServerApiToken } from "../server-settings"
import { deliverTelemetryWebhook } from "../telemetry-webhooks"

export type Scope = "queue.read" | "queue.write" | "integrations.manage"
type Owner = { guildId: string; tokens: ServerApiToken[] }
export type Caller = { guildId: string; actor: { actorId?: string } }

export type Deps = {
  findOwner?: (_hash: string) => Promise<Owner | null>
  fetchTier?: typeof getGuildSubscriptionTier
  /** Counts one request and returns the seconds to wait, 0 when there is room. */
  limit?: (_tokenId: string) => Promise<number>
  call?: typeof callGuildAction
  deliver?: typeof deliverTelemetryWebhook
  audit?: typeof recordApiTokenEvent
}

export const TOKEN_FORMAT = /^vb_[0-9a-f]{48}$/
export const AUDIT_PAUSE_MS = 10 * 60_000

export const defaultFindOwner = async (hash: string): Promise<Owner | null> => {
  const db = getPool()
  if (!db) throw new Error("No database configured")
  const rows = await db.$queryRaw<Array<{ guildId: string }>>`
    SELECT guild_id AS guildId FROM server_settings
    WHERE JSON_CONTAINS(settings, JSON_OBJECT('hash', CONVERT(${hash} USING utf8mb4)), '$.apiTokens') LIMIT 1`
  if (!rows.length) return null
  const { guildId } = rows[0]
  return { guildId, tokens: (await getServerSettings(guildId)).apiTokens }
}

export const defaultLimit = async (tokenId: string) => {
  // Loaded late, because the module connects to Redis at once.
  const { apiRateLimiter } = await import("../rate-limit")
  try {
    await apiRateLimiter.consume(`v1:${tokenId}`)
    return 0
  } catch (rejected) {
    if (rejected instanceof Error) throw rejected
    return Math.max(1, Math.ceil((rejected as { msBeforeNext: number }).msBeforeNext / 1000))
  }
}

export type TelemetryEvent = {
  event: string
  guildId: string
  shardId: number | null
  source: string
  payload: Record<string, any>
}

/** The bot writes Discord ids as numbers, which are too long for JavaScript. They become strings, digit by digit. */
export const parseBotJson = (raw: string): unknown => {
  try {
    return JSON.parse(raw, (_key: string, value: unknown, context?: { source?: string }) =>
      typeof value === "number" && Number.isInteger(value) && !Number.isSafeInteger(value) ? (context?.source ?? String(value)) : value,
    )
  } catch {
    return null
  }
}

/** Reads the envelope of the bot (guild_id, data) and the older one (guildId, payload). */
export const readTelemetryEvent = (input: unknown): TelemetryEvent | null => {
  if (!input || typeof input !== "object") return null
  const body = input as Record<string, any>
  const guild = body.guildId ?? body.guild_id
  const guildId = typeof guild === "string" || typeof guild === "number" ? String(guild) : ""
  if (typeof body.event !== "string" || !body.event || !guildId) return null
  const shard = body.shardId ?? body.shard_id
  const shardId = shard === null || shard === undefined || shard === "" ? Number.NaN : Number(shard)
  const payload = body.payload && typeof body.payload === "object" ? body.payload : body.data
  return {
    event: body.event,
    guildId,
    shardId: Number.isNaN(shardId) ? null : shardId,
    source: typeof body.source === "string" && body.source ? body.source : "bot",
    payload: payload && typeof payload === "object" ? payload : {},
  }
}

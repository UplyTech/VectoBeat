/**
 * Community Discord counts for the home page, fetched by our server (issue
 * #55): the visitor's browser no longer calls discord.com, so Discord gets no
 * visitor IP addresses without consent. Results are cached briefly.
 */
export type DiscordWidgetSummary = {
  name: string
  inviteUrl: string
  onlineMembers: number
  totalMembers: number
}

const FALLBACK_INVITE = "https://discord.gg/DtHPAEHxZk"
const CACHE_MS = 5 * 60 * 1000

type FetchLike = (url: string, init?: { signal?: AbortSignal; headers?: Record<string, string> }) => Promise<{
  ok: boolean
  json: () => Promise<unknown>
}>

export const discordServerId = () => process.env.NEXT_PUBLIC_DISCORD_SERVER_ID || "879435075710746684"

const toCount = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.floor(value) : null)

/** Only discord.gg / discord.com invite links leave the server. */
const safeInvite = (value: unknown) => {
  if (typeof value !== "string") return FALLBACK_INVITE
  try {
    const url = new URL(value)
    const host = url.hostname.toLowerCase()
    if (url.protocol === "https:" && (host === "discord.gg" || host === "discord.com" || host.endsWith(".discord.com"))) return url.toString()
  } catch {
    // fall through
  }
  return FALLBACK_INVITE
}

export const fetchDiscordWidgetSummary = async (fetchImpl: FetchLike, serverId = discordServerId()): Promise<DiscordWidgetSummary | null> => {
  if (!/^\d{5,25}$/.test(serverId)) return null
  const widgetRes = await fetchImpl(`https://discord.com/api/guilds/${serverId}/widget.json`, { signal: AbortSignal.timeout(5000) })
  if (!widgetRes.ok) return null
  const data = (await widgetRes.json()) as { name?: unknown; instant_invite?: unknown; presence_count?: unknown; members?: unknown }
  const members = Array.isArray(data.members) ? data.members : []
  let onlineMembers = toCount(data.presence_count) ?? members.length
  let totalMembers = Math.max(onlineMembers, members.length)
  const inviteUrl = safeInvite(data.instant_invite)

  const inviteCode = inviteUrl.split("/").filter(Boolean).pop()?.split("?")[0]
  if (inviteCode && /^[A-Za-z0-9-]{2,32}$/.test(inviteCode)) {
    try {
      const inviteRes = await fetchImpl(`https://discord.com/api/v10/invites/${inviteCode}?with_counts=true`, {
        signal: AbortSignal.timeout(5000),
      })
      if (inviteRes.ok) {
        const invite = (await inviteRes.json()) as { approximate_presence_count?: unknown; approximate_member_count?: unknown }
        onlineMembers = toCount(invite.approximate_presence_count) ?? onlineMembers
        totalMembers = toCount(invite.approximate_member_count) ?? totalMembers
      }
    } catch {
      // Counts from the widget are good enough.
    }
  }

  return {
    name: typeof data.name === "string" && data.name.trim() ? data.name.trim().slice(0, 100) : "Discord",
    inviteUrl,
    onlineMembers,
    totalMembers: Math.max(totalMembers, onlineMembers),
  }
}

let cached: { at: number; value: DiscordWidgetSummary | null } | null = null

export const getCachedDiscordWidgetSummary = async (fetchImpl: FetchLike = fetch as unknown as FetchLike, now = Date.now()) => {
  if (cached && now - cached.at < CACHE_MS) return cached.value
  let value: DiscordWidgetSummary | null = null
  try {
    value = await fetchDiscordWidgetSummary(fetchImpl)
  } catch {
    value = null
  }
  cached = { at: now, value }
  return value
}

export const resetDiscordWidgetCache = () => {
  cached = null
}

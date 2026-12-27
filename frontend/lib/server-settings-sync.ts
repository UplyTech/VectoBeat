import type { MembershipTier } from "./memberships"
import type { ServerFeatureSettings } from "./server-settings"
import { getApiKeySecret } from "./api-keys"
import { apiClient } from "./api-client"
import type { QueueSnapshot } from "@/types/queue-sync"
import { logError } from "./utils/error-handling"

const getInternalBaseUrl = () =>
  process.env.NEXT_PUBLIC_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")

const resolveBroadcastToken = async () => {
  // Same lookup as the receiving routes: database first, then the environment.
  const serverSettingsKey = await getApiKeySecret("server_settings", { includeEnv: true })
  if (serverSettingsKey) return serverSettingsKey
  const statusPushKey = await getApiKeySecret("status_events", { includeEnv: true })
  return statusPushKey ?? ""
}

/** Every key the bot may use for its queue. One of them exists wherever the queue arrives. */
export const QUEUE_KEY_TYPES = ["queue_sync", "control_panel", "status_api", "status_events"]

const resolveQueueToken = async () => {
  for (const type of QUEUE_KEY_TYPES) {
    const key = await getApiKeySecret(type, { includeEnv: true })
    if (key) return key
  }
  return ""
}

const postWithAuth = async (path: string, body: Record<string, unknown>, resolveToken = resolveBroadcastToken): Promise<boolean> => {
  const token = await resolveToken()
  const endpoint = `${getInternalBaseUrl()}${path}`
  try {
    await apiClient<any>(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    })
    return true
  } catch (error) {
    logError("Broadcast request failed", error)
    return false
  }
}

export const emitServerSettingsUpdate = async (
  guildId: string,
  settings: ServerFeatureSettings,
  tier: MembershipTier,
): Promise<boolean> => {
  return postWithAuth("/api/server-settings-broadcast", { guildId, settings, tier })
}

export const emitBotDefaultsUpdate = async (discordId: string, settings: Record<string, unknown>): Promise<boolean> =>
  postWithAuth("/api/bot-defaults-broadcast", { discordId, settings })

export const emitQueueUpdate = async (snapshot: QueueSnapshot): Promise<boolean> => postWithAuth("/api/queue-broadcast", { snapshot }, resolveQueueToken)

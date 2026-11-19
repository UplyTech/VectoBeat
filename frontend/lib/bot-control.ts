import { withStatusApiAuth } from "./bot-auth"
import { apiClient } from "./api-client"
import { logError } from "./utils/error-handling"

const STATUS_API_URL =
  process.env.BOT_STATUS_API_URL || process.env.STATUS_API_URL || process.env.STATUS_API_EVENT_URL || ""

export const emitBotControl = async (path: string, body: Record<string, unknown>): Promise<boolean> => {
  if (!STATUS_API_URL) {
    logError("STATUS_API_URL is not configured; bot control skipped", null)
    return false
  }
  const base = STATUS_API_URL.replace(/\/status$/, "")
  const target = `${base}${path.startsWith("/") ? path : `/${path}`}`
  try {
    // The bot expects STATUS_API_KEY (see lib/bot-auth.ts), also when it is only set in the env.
    await withStatusApiAuth((authHeaders) =>
      apiClient<any>(target, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(5000),
      }),
    )
    return true
  } catch (error) {
    logError("Bot control emit failed", error)
    return false
  }
}

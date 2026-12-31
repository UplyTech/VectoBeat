import { setting } from "./settings"
import { postToCustomer } from "./telemetry-webhooks"
import { logError } from "./utils/error-handling"

interface SecurityAlertPayload {
  discordId: string
  message: string
  meta?: Record<string, string | number | null | undefined>
}

const isDiscordWebhook = (url?: string | null) =>
  !!url && /discord(app)?\.com\/api\/webhooks/i.test(url)

export const sendSecurityAlert = async ({ discordId, message, meta }: SecurityAlertPayload) => {
  try {
    const address = setting("SECURITY_ALERT_WEBHOOK_URL")
    if (!address) {
      logError("Security alert (Webhook not configured)", { discordId, message, meta })
      return
    }

    const entries = meta && Object.keys(meta).length ? Object.entries(meta) : null
    const discordPayload = {
      embeds: [
        {
          title: `New login for ${discordId}`,
          description: message,
          color: 0xff4c6a,
          fields: entries
            ? entries.map(([key, value]) => ({
              name: key,
              value: String(value ?? "Unknown"),
              inline: true,
            }))
            : undefined,
          timestamp: new Date().toISOString(),
        },
      ],
    }

    const fallbackContent = [
      `🔐 **New login for ${discordId}**`,
      message,
      entries
        ? entries
          .map(([key, value]) => `• ${key}: ${value ?? "Unknown"}`)
          .join("\n")
        : null,
    ]
      .filter(Boolean)
      .join("\n")

    const body = isDiscordWebhook(address) ? discordPayload : { content: fallbackContent }

    const status = await postToCustomer(address, JSON.stringify(body), { "Content-Type": "application/json" })
    if (status >= 400) throw new Error(`status ${status}`)
  } catch (error) {
    // The address can hold a token, so only the kind of error is logged.
    logError("Failed to deliver security alert", new Error((error as { code?: string } | null)?.code ?? (error as Error)?.name ?? "unknown"))
  }
}

/** What the handlers need. Tests hand in their own. */
import { verifyRequestForUser } from "@/lib/auth"
import { getGuildSubscriptionTier, recordConciergeRequest, getConciergeUsage, getServerSettings, getUserSubscriptions } from "@/lib/db"
import { sendNotificationEmail } from "@/lib/mailer"
import { setting } from "@/lib/settings"

export const receiver = () => setting("SUCCESS_POD_EMAIL") || setting("SMTP_FROM") || "support@uplytech.de"

export const sanitize = (value?: string, max = 500) => {
  if (typeof value !== "string") return ""
  const trimmed = value.trim()
  if (!trimmed) return ""
  return trimmed.slice(0, max)
}

export type RouteDeps = {
  verifyUser?: typeof verifyRequestForUser
  fetchUserSubscriptions?: typeof getUserSubscriptions
  fetchGuildTier?: typeof getGuildSubscriptionTier
  fetchUsage?: typeof getConciergeUsage
  saveRequest?: typeof recordConciergeRequest
  fetchSettings?: typeof getServerSettings
  notify?: typeof sendNotificationEmail
}

export type Tools = Required<RouteDeps>

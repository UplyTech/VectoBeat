/** What a key is and how it is shown. */
import { createHash } from "crypto"
import type { NextRequest } from "next/server"
import { authorizeRequest } from "@/lib/api-auth"
import type { MembershipTier } from "@/lib/memberships"
import { getPlanCapabilities } from "@/lib/plan-capabilities"
import { DEFAULT_API_SCOPES } from "@/lib/api-scopes"
import { recipientLanguage } from "@/lib/email-language"
import { apiTokenMail, type ApiTokenMailEvent } from "@/lib/email-notifications"
import { sendNotificationEmail } from "@/lib/mailer"
import { getApiKeySecrets } from "@/lib/api-keys"

const AUTH_TOKEN_TYPES = ["control_panel", "server_settings", "status_api", "status_events"]

export const isAuthorizedByToken = async (request: NextRequest) => {
  const secrets = await getApiKeySecrets(AUTH_TOKEN_TYPES, { includeEnv: true })
  return secrets.length > 0
    ? authorizeRequest(request, secrets, {
        allowLocalhost: true,
        headerKeys: ["authorization", "x-api-key", "x-server-settings-key", "x-status-key", "x-analytics-key"],
      })
    : false
}

export type StoredToken = {
  id: string
  label: string
  hash: string
  lastFour: string
  createdAt: string
  rotatedAt?: string | null
  lastUsedAt?: string | null
  scopes: string[]
  createdBy?: string | null
  status: "active" | "disabled"
  expiresAt?: string | null
  leakDetected?: boolean
}

export const sanitizeLabel = (value: unknown) => {
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  if (!trimmed) return null
  return trimmed.slice(0, 48)
}

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex")

const normalizeScopes = (token: StoredToken) =>
  Array.isArray(token.scopes) && token.scopes.length ? token.scopes : [...DEFAULT_API_SCOPES]

export const toMaskedToken = (token: StoredToken) => ({
  id: token.id,
  label: token.label,
  lastFour: token.lastFour,
  createdAt: token.createdAt,
  rotatedAt: token.rotatedAt ?? null,
  lastUsedAt: token.lastUsedAt ?? null,
  scopes: normalizeScopes(token),
  status: token.status === "disabled" ? "disabled" : ("active" as const),
  expiresAt: token.expiresAt ?? null,
  leakDetected: Boolean(token.leakDetected),
})

export const ensureApiAccess = (tier: MembershipTier) => getPlanCapabilities(tier).features.apiTokens

export const notify = async (email: string | undefined | null, event: ApiTokenMailEvent, label: unknown) => {
  if (!email) return
  const language = await recipientLanguage({ email })
  await sendNotificationEmail({ about: event === "expired" || event === "revoked" || event === "mark_leak" ? "needed" : "securityNotifications", to: email, ...apiTokenMail({ event, label: String(label ?? ""), language }) })
}

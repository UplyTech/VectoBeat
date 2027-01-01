/** What an account is made of. */
import type { ComponentType } from "react"
import { NOTIFICATION_DEFAULTS, PRIVACY_DEFAULTS, SECURITY_DEFAULTS } from "./defaults"

export type LinkedProviderDefinition = {
  value: string
  label: string
  icon: ComponentType<{ className?: string }>
  placeholder: string
  helper?: string
  urlBased?: boolean
}

export type NotificationState = typeof NOTIFICATION_DEFAULTS
export type PrivacyState = typeof PRIVACY_DEFAULTS
export type SecurityState = typeof SECURITY_DEFAULTS

export type ActiveSessionState = {
  id: string
  ipAddress: string | null
  userAgent: string | null
  location: string | null
  createdAt: string
  lastActive: string
  revoked: boolean
}

export type AccountSubscription = {
  id: string
  name: string
  tier: string
  status: string
  currentPeriodStart: string
  currentPeriodEnd: string
  pricePerMonth: number
  discordServerId: string
  stripeCustomerId?: string | null
}

/** What a plan of a person is. */

export interface Subscription {
  id: string
  name: string
  tier: "free" | "starter" | "pro" | "enterprise"
  status: "active" | "canceled" | "pending"
  currentPeriodStart: string
  currentPeriodEnd: string
  pricePerMonth: number
  discordServerId: string
}

export const MAIN_CONTENT_ID = "control-panel-main"
export const OLD_TABS: Record<string, string> = { overview: "start", settings: "sound", marketplace: "plugins" }

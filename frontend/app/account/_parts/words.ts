/** Names and dates. */
import type { AccountSubscription, NotificationState } from "./types"

const RENEWAL_NOTICE_WINDOW_MS = 3 * 24 * 60 * 60 * 1000

export const shouldShowRenewalPrompt = (subscription: AccountSubscription) => {
  if (!subscription) return false
  if (subscription.status === "canceled") return false
  if (subscription.status === "past_due") return true
  const endTimestamp = new Date(subscription.currentPeriodEnd).getTime()
  if (Number.isNaN(endTimestamp)) {
    return false
  }
  return endTimestamp - Date.now() <= RENEWAL_NOTICE_WINDOW_MS
}

export const NOTIFICATIONS: Array<{ key: keyof NotificationState; title: { en: string; de: string }; hint: { en: string; de: string } }> = [
  { key: "releaseNotes", title: { en: "New features", de: "Neue Funktionen" }, hint: { en: "What VectoBeat can do that it could not do before.", de: "Was VectoBeat kann, was vorher nicht ging." } },
  { key: "maintenanceAlerts", title: { en: "Planned maintenance", de: "Geplante Wartung" }, hint: { en: "When the bot has to stop for a while.", de: "Wenn der Bot eine Weile pausieren muss." } },
  { key: "downtimeAlerts", title: { en: "Outages", de: "Ausfälle" }, hint: { en: "When something is broken, and when it works again.", de: "Wenn etwas kaputt ist und wenn es wieder läuft." } },
  { key: "securityNotifications", title: { en: "Safety", de: "Sicherheit" }, hint: { en: "Gaps we have closed and what you should do.", de: "Lücken, die wir geschlossen haben, und was du tun solltest." } },
  { key: "betaProgram", title: { en: "Trying things early", de: "Früh ausprobieren" }, hint: { en: "Invitations to test new things before everybody else.", de: "Einladungen, Neues vor allen anderen zu testen." } },
  { key: "communityEvents", title: { en: "Events", de: "Veranstaltungen" }, hint: { en: "When we meet with the community.", de: "Wenn wir uns mit der Community treffen." } },
]

/** "Firefox, Windows" from the line a browser sends about itself. */
export const deviceName = (agent: string | null) => {
  if (!agent) return ""
  const browser = /Firefox/.test(agent) ? "Firefox" : /Edg/.test(agent) ? "Edge" : /Chrome/.test(agent) ? "Chrome" : /Safari/.test(agent) ? "Safari" : ""
  const system = /iPhone|iPad/.test(agent) ? "iOS" : /Android/.test(agent) ? "Android" : /Windows/.test(agent) ? "Windows" : /Mac/.test(agent) ? "macOS" : /Linux/.test(agent) ? "Linux" : ""
  return [browser, system].filter(Boolean).join(", ")
}

/** Finds the rows of a person by the Discord ID. */
import type { AdminUserRows } from "./admin-user-rows"

export const indexAdminUserRows = ({ contacts, roles, security, settings, privacy, preferences, notifications, botSettings, sessions, loginEvents, linkedAccounts }: AdminUserRows) => {
  const contactMap = new Map(contacts.map((contact) => [contact.discordId, contact]))
  const roleMap = new Map(roles.map((role) => [role.discordId, role]))
  const securityMap = new Map(security.map((record) => [record.discordId, record]))
  const settingsMap = new Map(settings.map((row) => [row.discordId, row]))
  const privacyMap = new Map(privacy.map((row) => [row.discordId, row]))
  const preferenceMap = new Map(preferences.map((row) => [row.discordId, row]))
  const notificationMap = new Map(notifications.map((row) => [row.discordId, row]))
  const botSettingsMap = new Map(botSettings.map((row) => [row.discordId, row]))
  const sessionMap = new Map<string, { count: number; last?: (typeof sessions)[number] }>()
  sessions.forEach((session) => {
    const existing = sessionMap.get(session.discordId)
    if (!existing) {
      sessionMap.set(session.discordId, { count: 1, last: session })
    } else {
      sessionMap.set(session.discordId, { count: existing.count + 1, last: existing.last ?? session })
    }
  })
  const loginEventMap = new Map<string, (typeof loginEvents)[number] | undefined>()
  loginEvents.forEach((event) => {
    if (!loginEventMap.has(event.discordId)) {
      loginEventMap.set(event.discordId, event)
    }
  })
  const linkedAccountMap = new Map<string, Array<{ provider: string; handle: string; createdAt: Date }>>()
  linkedAccounts.forEach((row) => {
    const current = linkedAccountMap.get(row.discordId) ?? []
    current.push({ provider: row.provider, handle: row.handle, createdAt: row.createdAt })
    linkedAccountMap.set(row.discordId, current)
  })
  return { contactMap, roleMap, securityMap, settingsMap, privacyMap, preferenceMap, notificationMap, botSettingsMap, sessionMap, loginEventMap, linkedAccountMap }
}

export type AdminUserIndex = ReturnType<typeof indexAdminUserRows>

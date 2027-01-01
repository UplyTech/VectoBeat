/** What the handlers need. Tests hand in their own. */
import { getServerSettings, updateServerSettings, recordApiTokenEvent } from "@/lib/db"
import { sendNotificationEmail } from "@/lib/mailer"
import { verifyControlPanelGuildAccess } from "@/lib/control-panel-auth"

export type RouteDeps = {
  verifyAccess?: typeof verifyControlPanelGuildAccess
  fetchSettings?: typeof getServerSettings
  saveSettings?: typeof updateServerSettings
  recordEvent?: typeof recordApiTokenEvent
  email?: typeof sendNotificationEmail
}

export type Tools = Omit<Required<RouteDeps>, "email">

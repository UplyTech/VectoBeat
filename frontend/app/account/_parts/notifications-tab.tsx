"use client"

/** Page: messages. */
import { useText } from "@/lib/ui-language"
import { PushSettings } from "@/components/account/push-settings"
import { SettingRow, SettingsLoading } from "@/components/panel/feature-settings"
import { Block, Switch } from "@/components/panel/ui"
import { T } from "@/components/site/t"
import type { NotificationState } from "./types"
import { deviceName, NOTIFICATIONS } from "./words"

export const NotificationsTab = ({ notificationsError, notificationsLoading, notifications, handleNotificationToggle }: {
  notificationsError: string | null
  notificationsLoading: boolean
  notifications: { maintenanceAlerts: boolean; downtimeAlerts: boolean; releaseNotes: boolean; securityNotifications: boolean; betaProgram: boolean; communityEvents: boolean }
  handleNotificationToggle: (key: keyof NotificationState, value: boolean, undoable?: boolean) => Promise<void>
}) => {
  const text = useText()

  return (
    <>
      <PushSettings deviceName={deviceName(navigator.userAgent)} />
      {notificationsError && <p role="alert" className="text-amber-300"><T>{notificationsError}</T></p>}
      {notificationsLoading ? (
        <SettingsLoading />
      ) : (
        <Block title={text({ en: "What may we write to you about?", de: "Worüber dürfen wir dir schreiben?" })} note={text({ en: "Mails about tickets, invoices and the safety of your account come in any case.", de: "Mails zu Tickets, Rechnungen und zur Sicherheit deines Kontos kommen in jedem Fall." })}>
          {NOTIFICATIONS.map((item) => (
            <SettingRow key={item.key} id={item.key} label={text(item.title)} description={text(item.hint)}>
              <Switch id={item.key} describedBy={`${item.key}-hint`} checked={notifications[item.key]} onChange={(value) => void handleNotificationToggle(item.key, value)} label={text(item.title)} />
            </SettingRow>
          ))}
        </Block>
      )}
    </>
  )
}

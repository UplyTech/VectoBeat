/** What we may write about. */
import { useState, useCallback } from "react"
import { logError } from "@/lib/utils/error-handling"
import type { NotificationState } from "./types"
import { NOTIFICATION_DEFAULTS } from "./defaults"

export const useNotifications = ({ formData, saved }: {
  formData: { email: string; username: string; phone: string; discordId: string; }
  saved: (back?: () => unknown) => void
}) => {
  const [notifications, setNotifications] = useState<NotificationState>(() => ({ ...NOTIFICATION_DEFAULTS }))
  const [notificationsLoading, setNotificationsLoading] = useState(true)
  const [notificationsError, setNotificationsError] = useState<string | null>(null)

  const fetchNotifications = useCallback(async (discordId: string) => {
    setNotificationsLoading(true)
    setNotificationsError(null)
    try {
      const response = await fetch(`/api/account/notifications?discordId=${discordId}`, {
        cache: "no-store",
      })
      if (!response.ok) throw new Error("Failed to load notifications")
      const data = await response.json()
      setNotifications({
        ...NOTIFICATION_DEFAULTS,
        ...data,
      })
    } catch (error) {
      logError("Failed to load notifications", error)
      setNotificationsError("Unable to load notifications")
    } finally {
      setNotificationsLoading(false)
    }
  }, [])

  const handleNotificationToggle = async (key: keyof NotificationState, value: boolean, undoable = true) => {
      if (!formData.discordId) return
      setNotifications((prev) => ({ ...prev, [key]: value }))
      setNotificationsError(null)
      try {
        const response = await fetch("/api/account/notifications", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            discordId: formData.discordId,
            [key]: value,
          }),
        })
        if (!response.ok) {
          const payload = await response.json()
          throw new Error(payload.error || "Failed to update notifications")
        }
        saved(undoable ? () => handleNotificationToggle(key, !value, false) : undefined)
      } catch (error) {
        logError("Failed to update notifications", error)
        // Not stored: show the value that is actually saved again.
        setNotifications((prev) => ({ ...prev, [key]: !value }))
        setNotificationsError("Failed to save notification settings")
      }
    }

  return { fetchNotifications, notificationsError, notificationsLoading, notifications, handleNotificationToggle }
}

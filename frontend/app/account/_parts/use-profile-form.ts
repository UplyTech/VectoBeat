/** What the public profile shows. */
import { useText } from "@/lib/ui-language"
import { useState, useCallback, type Dispatch, type SetStateAction } from "react"
import { logError } from "@/lib/utils/error-handling"
import { PROFILE_FORM_DEFAULTS } from "./defaults"

export const useProfileForm = ({ setProfileMeta, formData, say }: {
  setProfileMeta: Dispatch<SetStateAction<{ username: string; displayName: string; avatarUrl: string | null; }>>
  formData: { email: string; username: string; phone: string; discordId: string; }
  say: (message: string, undo?: () => unknown) => void
}) => {
  const text = useText()

  const [profileSettings, setProfileSettings] = useState({ ...PROFILE_FORM_DEFAULTS })
  const [profileSettingsLoading, setProfileSettingsLoading] = useState(false)
  const [profileSettingsSaving, setProfileSettingsSaving] = useState(false)
  const [profileSettingsError, setProfileSettingsError] = useState<string | null>(null)

  const fetchProfileSettings = useCallback(async (discordId: string) => {
    setProfileSettingsLoading(true)
    setProfileSettingsError(null)
    try {
      const response = await fetch(`/api/account/profile?discordId=${discordId}`, {
        cache: "no-store",
      })
      if (!response.ok) {
        throw new Error("Failed to load profile settings")
      }
      const data = await response.json()
      setProfileSettings({
        displayName: data.displayName ?? "",
        headline: data.headline ?? "",
        bio: data.bio ?? "",
        location: data.location ?? "",
        website: data.website ?? "",
        handle: data.handle ?? "",
      })
      setProfileMeta((prev) => ({
        ...prev,
        displayName: data.displayName || prev.displayName,
        username: data.username || prev.username,
        avatarUrl: data.avatarUrl ?? prev.avatarUrl,
      }))
    } catch (error) {
      logError("Failed to load profile settings", error)
      setProfileSettingsError("Unable to load profile settings")
    } finally {
      setProfileSettingsLoading(false)
    }
  }, [])

  const handleSaveProfileSettings = useCallback(async () => {
    if (!formData.discordId) return
    setProfileSettingsSaving(true)
    setProfileSettingsError(null)
    try {
      const response = await fetch("/api/account/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          discordId: formData.discordId,
          ...profileSettings,
        }),
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok) {
        throw new Error(payload?.error || "Failed to update profile")
      }
      setProfileSettings({
        displayName: payload.displayName ?? "",
        headline: payload.headline ?? "",
        bio: payload.bio ?? "",
        location: payload.location ?? "",
        website: payload.website ?? "",
        handle: payload.handle ?? "",
      })
      setProfileMeta((prev) => ({
        ...prev,
        displayName: payload.displayName || prev.displayName,
        username: payload.username || prev.username,
        avatarUrl: payload.avatarUrl ?? prev.avatarUrl,
      }))
      say(text({ en: "Saved.", de: "Gespeichert." }))
    } catch (error) {
      logError("Failed to update profile settings", error)
      setProfileSettingsError(error instanceof Error ? error.message : "Unable to update profile settings.")
    } finally {
      setProfileSettingsSaving(false)
    }
  }, [formData.discordId, profileSettings, say, text])

  return {
    fetchProfileSettings, profileSettings, profileSettingsLoading, profileSettingsSaving,
    setProfileSettings, handleSaveProfileSettings, profileSettingsError,
  }
}

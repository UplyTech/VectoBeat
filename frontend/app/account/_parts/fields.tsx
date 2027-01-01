/** Rows and fields that several pages of the account use. */
import type { useText } from "@/lib/ui-language"
import { SettingRow } from "@/components/panel/feature-settings"
import { Switch } from "@/components/panel/ui"
import { cn } from "@/lib/utils"
import type { usePreferences } from "./use-preferences"
import type { usePrivacy } from "./use-privacy"
import type { useProfileForm } from "./use-profile-form"

type Given = ReturnType<typeof usePrivacy> & ReturnType<typeof useProfileForm> & ReturnType<typeof usePreferences> & { text: ReturnType<typeof useText> }

export const accountFields = ({ text, privacy, privacyLoading, handlePrivacyToggle, profileSettings, profileSettingsLoading, profileSettingsSaving, setProfileSettings, preferences, setPreferences }: Given) => {
  const publicRow = (id: string) => (
    <SettingRow id={id} label={text({ en: "Public page", de: "Öffentliche Seite" })} description={text({ en: "Shows your name, what you write about yourself and your linked accounts.", de: "Zeigt deinen Namen, was du über dich schreibst und deine verknüpften Konten." })}>
      <Switch id={id} describedBy={`${id}-hint`} checked={privacy.profilePublic} disabled={privacyLoading} onChange={(value) => void handlePrivacyToggle("profilePublic", value)} label={text({ en: "Public page", de: "Öffentliche Seite" })} />
    </SettingRow>
  )
  const profileField = (key: "displayName" | "headline" | "location" | "website", label: string, placeholder?: string) => (
    <label className="grid gap-1.5 font-medium">
      {label}
      <input value={profileSettings[key] ?? ""} placeholder={placeholder} disabled={profileSettingsLoading || profileSettingsSaving} onChange={(event) => setProfileSettings((prev) => ({ ...prev, [key]: event.target.value }))} className="field disabled:opacity-60" />
    </label>
  )
  const addressField = (key: "fullName" | "addressStreet" | "addressHouseNumber" | "addressCity" | "addressPostalCode" | "addressState" | "addressCountry", label: string, autoComplete = "off", className?: string) => (
    <label className={cn("grid gap-1.5 font-medium", className)}>
      {label}
      <input value={preferences[key] ?? ""} autoComplete={autoComplete} onChange={(event) => setPreferences((prev) => ({ ...prev, [key]: event.target.value }))} className="field" />
    </label>
  )

  return { publicRow, profileField, addressField }
}

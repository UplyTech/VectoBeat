"use client"

/** The fields of the profile. */
import { useText } from "@/lib/ui-language"
import type { Dispatch, SetStateAction, JSX } from "react"
import Link from "next/link"
import { Block } from "@/components/panel/ui"
import { T } from "@/components/site/t"

export const ProfileForm = ({
  privacy, publicRow, handleSaveProfileSettings, profileField, profileSettings, profileSettingsLoading,
  profileSettingsSaving, setProfileSettings, profileMeta, profileSettingsError,
}: {
  privacy: { profilePublic: boolean; searchVisibility: boolean; analyticsOptIn: boolean }
  publicRow: (id: string) => JSX.Element
  handleSaveProfileSettings: () => Promise<void>
  profileField: (key: "displayName" | "headline" | "location" | "website", label: string, placeholder?: string) => JSX.Element
  profileSettings: { displayName: string; headline: string; bio: string; location: string; website: string; handle: string }
  profileSettingsLoading: boolean
  profileSettingsSaving: boolean
  setProfileSettings: Dispatch<SetStateAction<{ displayName: string; headline: string; bio: string; location: string; website: string; handle: string; }>>
  profileMeta: { username: string; displayName: string; avatarUrl: string | null }
  profileSettingsError: string | null
}) => {
  const text = useText()

  return (
    <Block title={text({ en: "Your public page", de: "Deine öffentliche Seite" })} note={privacy.profilePublic ? text({ en: "Everyone who has the link can see it.", de: "Alle, die den Link haben, können sie sehen." }) : text({ en: "It is switched off. Only you know what stands here.", de: "Sie ist ausgeschaltet. Nur du weißt, was hier steht." })}>
      {publicRow("profile-public")}
      <Link href="/profile/edit" className="btn btn-line mt-4">{text({ en: "Cover, colour and record shelf", de: "Titelbild, Farbe und Plattenregal" })}</Link>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void handleSaveProfileSettings()
        } }
        className="mt-5 grid gap-4 md:grid-cols-2"
      >
        {profileField("displayName", text({ en: "Name", de: "Name" }))}
        {profileField("headline", text({ en: "One line about you", de: "Eine Zeile über dich" }), text({ en: "For example: runs Friday Lounge", de: "Zum Beispiel: Admin von Friday Lounge" }))}
        <label className="grid gap-1.5 font-medium md:col-span-2">
          {text({ en: "About you", de: "Über dich" })}
          <textarea rows={5} value={profileSettings.bio ?? ""} disabled={profileSettingsLoading || profileSettingsSaving} onChange={(event) => setProfileSettings((prev) => ({ ...prev, bio: event.target.value }))} className="field disabled:opacity-60" />
        </label>
        {profileField("location", text({ en: "Place", de: "Ort" }))}
        {profileField("website", text({ en: "Website", de: "Website" }), "https://")}
        <label className="grid gap-1.5 font-medium md:col-span-2">
          {text({ en: "Address of the page", de: "Adresse der Seite" })}
          <span className="flex items-center gap-2">
            <span className="font-normal text-foreground/60">/profile/</span>
            <input value={profileSettings.handle ?? ""} disabled={profileSettingsLoading || profileSettingsSaving} placeholder={profileMeta.username} onChange={(event) => setProfileSettings((prev) => ({ ...prev, handle: event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 32) }))} className="field max-w-xs disabled:opacity-60" />
          </span>
          <span className="text-sm font-normal text-foreground/60">{text({ en: "Small letters, numbers and hyphens.", de: "Kleine Buchstaben, Zahlen und Bindestriche." })}</span>
        </label>
        <div className="flex flex-wrap items-center gap-4 md:col-span-2">
          <button type="submit" disabled={profileSettingsSaving || profileSettingsLoading} className="btn btn-flow disabled:opacity-60">{text({ en: "Save", de: "Speichern" })}</button>
          {profileSettingsError && <p role="alert" className="text-amber-300"><T>{profileSettingsError}</T></p>}
        </div>
      </form>
    </Block>
  )
}

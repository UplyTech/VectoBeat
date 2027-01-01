"use client"

/** Page: profile. */
import { useText } from "@/lib/ui-language"
import type { Dispatch, SetStateAction, JSX } from "react"
import Link from "next/link"
import { CopyLink } from "@/components/panel/copy-link"
import { Block } from "@/components/panel/ui"
import { ProfileForm } from "./profile-form"

export const ProfileTab = ({
  profileMeta, formData, privacy, profileShareUrl, publicRow, handleSaveProfileSettings,
  profileField, profileSettings, profileSettingsLoading, profileSettingsSaving, setProfileSettings,
  profileSettingsError, guildMetrics,
}: {
  profileMeta: { username: string; displayName: string; avatarUrl: string | null }
  formData: { email: string; username: string; phone: string; discordId: string }
  privacy: { profilePublic: boolean; searchVisibility: boolean; analyticsOptIn: boolean }
  profileShareUrl: string
  publicRow: (id: string) => JSX.Element
  handleSaveProfileSettings: () => Promise<void>
  profileField: (key: "displayName" | "headline" | "location" | "website", label: string, placeholder?: string) => JSX.Element
  profileSettings: { displayName: string; headline: string; bio: string; location: string; website: string; handle: string }
  profileSettingsLoading: boolean
  profileSettingsSaving: boolean
  setProfileSettings: Dispatch<SetStateAction<{ displayName: string; headline: string; bio: string; location: string; website: string; handle: string; }>>
  profileSettingsError: string | null
  guildMetrics: { membershipCount: number; adminGuildCount: number; botGuildCount: number }
}) => {
  const text = useText()

  return (
    <>
      <section className="flex flex-wrap items-center gap-x-5 gap-y-4">
        {profileMeta.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- Discord picture
          <img src={profileMeta.avatarUrl} alt="" className="size-20 rounded-full object-cover" />
        ) : (
          <span aria-hidden className="flex size-20 items-center justify-center rounded-full bg-secondary font-display text-2xl font-extrabold text-white">{(profileMeta.displayName || profileMeta.username || "VB").slice(0, 2).toUpperCase()}</span>
        )}
        <div className="min-w-0 flex-1 basis-56">
          <p className="truncate text-2xl font-bold">{profileMeta.displayName || profileMeta.username}</p>
          <p className="truncate text-foreground/65">{formData.email || text({ en: "No email address", de: "Keine E-Mail-Adresse" })}</p>
        </div>
        {privacy.profilePublic && profileShareUrl && <CopyLink content={profileShareUrl} label={text({ en: "Copy link to your page", de: "Link zu deiner Seite kopieren" })} />}
      </section>
      <ProfileForm
        {...{
          privacy, publicRow, handleSaveProfileSettings, profileField, profileSettings,
          profileSettingsLoading, profileSettingsSaving, setProfileSettings, profileMeta,
          profileSettingsError,
        }} />
      <Block title={text({ en: "Your servers", de: "Deine Server" })} actions={<Link href="/control-panel" className="btn btn-sm btn-line">{text({ en: "Open the Control Panel", de: "Control Panel öffnen" })}</Link>}>
        <p className="max-w-[60ch] text-foreground/75">
          {text({
            en: `You are on ${guildMetrics.membershipCount} Discord servers and manage ${guildMetrics.adminGuildCount} of them. VectoBeat is on ${guildMetrics.botGuildCount}.`,
            de: `Du bist auf ${guildMetrics.membershipCount} Discord-Servern und verwaltest davon ${guildMetrics.adminGuildCount}. VectoBeat ist auf ${guildMetrics.botGuildCount}.`,
          })}
        </p>
      </Block>
    </>
  )
}

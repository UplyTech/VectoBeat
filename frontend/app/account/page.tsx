"use client"

import { useLocale, useSetUiLanguage, useText, useTr, useUiLanguage } from "@/lib/ui-language"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { PanelShell } from "@/components/panel/shell"
import { useTranslatorLink } from "@/components/translate/use-translator-link"
import { ViewHeader } from "@/components/panel/ui"
import { Waiting } from "@/components/trouble/waiting"
import { UndoProvider, useUndo } from "@/components/panel/undo"
import { LayoutDashboard } from "lucide-react"
import { buildDiscordLoginUrl } from "@/lib/config"
import { RoleBadge } from "@/components/role-badge"
import { accountFields } from "./_parts/fields"
import { ACCOUNT_INTRO, ACCOUNT_VIEWS } from "./_parts/views"
import { usePerson } from "./_parts/use-person"
import { useSessions } from "./_parts/use-sessions"
import { useContact } from "./_parts/use-contact"
import { usePreferences } from "./_parts/use-preferences"
import { useProfileForm } from "./_parts/use-profile-form"
import { useLinkedAccounts } from "./_parts/use-linked-accounts"
import { useSubscriptions } from "./_parts/use-subscriptions"
import { useNotifications } from "./_parts/use-notifications"
import { usePrivacy } from "./_parts/use-privacy"
import { useDeletion } from "./_parts/use-deletion"
import { useSecurity } from "./_parts/use-security"
import { useBackupCodes } from "./_parts/use-backup-codes"
import { useSignIn } from "./_parts/use-sign-in"
import { shareUrlOf } from "./_parts/share-url-of"
import { SignInFirst } from "./_parts/sign-in-first"
import { ProfileTab } from "./_parts/profile-tab"
import { SettingsTab } from "./_parts/settings-tab"
import { PlansTab } from "./_parts/plans-tab"
import { SecurityTab } from "./_parts/security-tab"
import { NotificationsTab } from "./_parts/notifications-tab"
import { PrivacyTab } from "./_parts/privacy-tab"
import { LinkedTab } from "./_parts/linked-tab"

export default function AccountPage() {
  return (
    <UndoProvider>
      <Account />
    </UndoProvider>
  )
}

function Account() {
  const { say } = useUndo()
  const tr = useTr()
  const text = useText()
  const uiLanguage = useUiLanguage()
  const setUiLanguage = useSetUiLanguage()
  const appRouter = useRouter()
  const locale = useLocale()
  const translatorLink = useTranslatorLink(true)
  const [activeTab, setActiveTab] = useState("profile")
  // Links from other pages and services lead to one of the sections.
  useEffect(() => {
    const tab = new URLSearchParams(window.location.search).get("tab")
    if (tab && Object.hasOwn(ACCOUNT_INTRO, tab)) setActiveTab(tab)
  }, [])

  const person = usePerson(say)
  const sessions = useSessions({ ...person, appRouter })
  const contact = useContact(person)
  const prefs = usePreferences({ ...person, setUiLanguage, say })
  const profile = useProfileForm({ ...person, say })
  const linked = useLinkedAccounts(person)
  const plans = useSubscriptions(person)
  const notes = useNotifications(person)
  const secret = usePrivacy(person)
  const deletion = useDeletion(person)
  const safety = useSecurity({ ...person, say })
  const codes = useBackupCodes({ ...person, ...safety })
  const { loading, authError, userRole, guildMetrics } = useSignIn({
    ...person, ...sessions, ...contact, ...prefs, ...profile, ...plans, ...notes, ...secret, ...safety, appRouter,
  })
  const { formData, authToken, profileMeta } = person
  const { privacy } = secret
  const profileShareUrl = shareUrlOf({ ...person, ...profile })

  const formatDate = (value?: string | null) => (value ? new Date(value).toLocaleDateString(locale) : "—")
  const formatEuros = (amount: number) =>
    new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" }).format(amount)
  const loginHref =
    typeof window !== "undefined"
      ? buildDiscordLoginUrl(`${window.location.origin}/api/auth/discord/callback`)
      : buildDiscordLoginUrl()

  if (loading) {
    return <Waiting label={text({ en: "Loading your account", de: "Dein Konto wird geladen" })} className="min-h-dvh" />
  }

  if (!sessions.isAuthorized) {
    return <SignInFirst authError={authError} loginHref={loginHref} />
  }

  const current = ACCOUNT_VIEWS.flatMap((group) => group.items).find((item) => item.id === activeTab)

  const { publicRow, profileField, addressField } = accountFields({ ...secret, ...profile, ...prefs, text })

  return (
    <PanelShell
      place={text({ en: "Your account", de: "Dein Konto" })}
      contentId="account-main"
      groups={ACCOUNT_VIEWS}
      active={activeTab}
      onSelect={setActiveTab}
      user={{ name: profileMeta.displayName || profileMeta.username, avatarUrl: profileMeta.avatarUrl }}
      onLogout={sessions.handleLogout}
      links={[...translatorLink, { href: "/control-panel", label: "Control Panel", Icon: LayoutDashboard }]}
    >
      <ViewHeader title={tr(current?.label ?? "Account")} intro={ACCOUNT_INTRO[activeTab]} actions={userRole !== "member" && <RoleBadge role={userRole} />} />
      <div className="space-y-5">
        {activeTab === "profile" && (
          <ProfileTab {...profile} {...{ profileMeta, formData, privacy, profileShareUrl, publicRow, profileField, guildMetrics }} />
        )}

        {activeTab === "settings" && (
          <SettingsTab {...prefs} {...contact} {...{ uiLanguage, formData, addressField }} />
        )}

        {activeTab === "subscriptions" && (
          <PlansTab {...plans} {...{ formatEuros, formatDate }} />
        )}

        {activeTab === "security" && (
          <SecurityTab {...safety} {...codes} {...sessions} {...{ appRouter, formData, authToken }} />
        )}

        {activeTab === "notifications" && (
          <NotificationsTab {...notes} />
        )}

        {activeTab === "privacy" && (
          <PrivacyTab {...secret} {...deletion} publicRow={publicRow} />
        )}

        {activeTab === "linked" && (
          <LinkedTab {...linked} formData={formData} />
        )}
      </div>
    </PanelShell>
  )
}

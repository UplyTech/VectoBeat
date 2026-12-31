"use client"

import { useLocale, useSetUiLanguage, useText, useTr, useUiLanguage } from "@/lib/ui-language"
import { LANGUAGES, LANGUAGE_CODES, isUiLanguage } from "@/lib/i18n/languages"
import { adoptLoginFromUrl } from "@/lib/login-handoff"
import { useState, useEffect, useCallback, type ComponentType } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { PanelShell, type PanelGroup } from "@/components/panel/shell"
import { MyStats } from "@/components/panel/my-stats"
import { useTranslatorLink } from "@/components/translate/use-translator-link"
import { MusicServices } from "@/components/account/music-services"
import { UplytechAccount } from "@/components/account/uplytech-account"
import { hasNoEnd, isGrant } from "@/lib/uplytech/grant-id"
import { MyGreeting } from "@/components/account/my-greeting"
import { PushSettings } from "@/components/account/push-settings"
import { CopyLink } from "@/components/panel/copy-link"
import { SettingRow, SettingsLoading, TextSetting } from "@/components/panel/feature-settings"
import { Block, Empty, Switch, ViewHeader } from "@/components/panel/ui"
import { Waiting } from "@/components/trouble/waiting"
import { UndoProvider, useUndo } from "@/components/panel/undo"
import { SmartLink } from "@/components/site/smart-link"
import { PageHeader } from "@/components/site/page-header"
import { T } from "@/components/site/t"
import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import {
  User,
  Lock,
  Shield,
  Bell,
  CreditCard,
  Link2 as LinkIcon,
  SlidersHorizontal,
  Monitor,
  Smartphone,
  LayoutDashboard,
} from "lucide-react"
import {
  SiDiscord,
  SiFaceit,
  SiGithub,
  SiGitlab,
  SiInstagram,
  SiSteam,
  SiTiktok,
  SiTwitch,
  SiX,
  SiYoutube,
} from "react-icons/si"
import { FaMicrosoft, FaSlack } from "react-icons/fa"
import { buildDiscordLoginUrl } from "@/lib/config"
import { RoleBadge } from "@/components/role-badge"
import { AccountLoginEvents } from "@/components/account-login-events"
import { logError } from "@/lib/utils/error-handling"
import { MEMBERSHIP_TIERS, isMembershipTier } from "@/lib/memberships"
import { LINKS } from "@/lib/site-links"
import { cn } from "@/lib/utils"
import { PRIVACY_EMAIL } from "@/lib/legal/company"

const PREFERENCE_DEFAULTS = {
  preferredLanguage: "",
  fullName: "",
  birthDate: "",
  addressCountry: "",
  addressState: "",
  addressCity: "",
  addressStreet: "",
  addressHouseNumber: "",
  addressPostalCode: "",
}

const NOTIFICATION_DEFAULTS = {
  maintenanceAlerts: true,
  downtimeAlerts: true,
  releaseNotes: true,
  securityNotifications: true,
  betaProgram: false,
  communityEvents: false,
}

const PRIVACY_DEFAULTS = {
  profilePublic: false,
  searchVisibility: true,
  analyticsOptIn: false,
}

const PROFILE_FORM_DEFAULTS = {
  displayName: "",
  headline: "",
  bio: "",
  location: "",
  website: "",
  handle: "",
}

const SECURITY_DEFAULTS = {
  twoFactorEnabled: false,
  twoFactorSetupRequired: false,
  loginAlerts: true,
  backupCodesRemaining: 5,
  activeSessions: 1,
  lastPasswordChange: null as string | null,
}

type LinkedProviderDefinition = {
  value: string
  label: string
  icon: ComponentType<{ className?: string }>
  placeholder: string
  helper?: string
  urlBased?: boolean
}

const buildGuildManageHref = (guildId?: string | null) => {
  if (typeof guildId !== "string" || !guildId.trim()) {
    return "/control-panel"
  }
  return `/control-panel?guild=${encodeURIComponent(guildId)}`
}

const LINKED_ACCOUNT_PROVIDERS: LinkedProviderDefinition[] = [
  {
    value: "youtube",
    label: "YouTube channel",
    icon: SiYoutube,
    placeholder: "youtube.com/@vectobeat",
    helper: "Paste the channel URL or handle that should appear on your profile.",
    urlBased: true,
  },
  {
    value: "instagram",
    label: "Instagram",
    icon: SiInstagram,
    placeholder: "instagram.com/your-handle",
    urlBased: true,
  },
  {
    value: "x",
    label: "X (Twitter)",
    icon: SiX,
    placeholder: "x.com/your-handle",
    urlBased: true,
  },
  {
    value: "tiktok",
    label: "TikTok",
    icon: SiTiktok,
    placeholder: "tiktok.com/@your-handle",
    urlBased: true,
  },
  {
    value: "twitch",
    label: "Twitch",
    icon: SiTwitch,
    placeholder: "twitch.tv/channel",
    urlBased: true,
  },
  {
    value: "faceit",
    label: "FACEIT",
    icon: SiFaceit,
    placeholder: "faceit.com/en/players/handle",
    urlBased: true,
  },
  {
    value: "steam",
    label: "Steam",
    icon: SiSteam,
    placeholder: "steamcommunity.com/id/handle",
    urlBased: true,
  },
  {
    value: "github",
    label: "GitHub",
    icon: SiGithub,
    placeholder: "github.com/username",
    urlBased: true,
  },
  {
    value: "gitlab",
    label: "GitLab",
    icon: SiGitlab,
    placeholder: "gitlab.com/username",
    urlBased: true,
  },
  {
    value: "slack",
    label: "Slack workspace",
    icon: FaSlack,
    placeholder: "workspace.slack.com",
    helper: "Use the workspace URL so we can deep-link teammates directly.",
    urlBased: true,
  },
  {
    value: "microsoft",
    label: "Microsoft (Teams/Azure)",
    icon: FaMicrosoft,
    placeholder: "tenant.onmicrosoft.com",
    urlBased: true,
  },
  {
    value: "discord_alt",
    label: "Secondary Discord ID",
    icon: SiDiscord,
    placeholder: "Discord user ID (snowflake)",
    helper: "Perfect for co-admins who help manage billing or automation.",
    urlBased: false,
  },
]

const DEFAULT_LINKED_PROVIDER = LINKED_ACCOUNT_PROVIDERS[0]?.value ?? "discord_alt"

const formatProviderLabel = (value: string) =>
  value
    .split(/[_-]/)
    .filter(Boolean)
    .map((chunk) => chunk.charAt(0).toUpperCase() + chunk.slice(1))
    .join(" ")

type NotificationState = typeof NOTIFICATION_DEFAULTS
type PrivacyState = typeof PRIVACY_DEFAULTS
type SecurityState = typeof SECURITY_DEFAULTS
type ActiveSessionState = {
  id: string
  ipAddress: string | null
  userAgent: string | null
  location: string | null
  createdAt: string
  lastActive: string
  revoked: boolean
}

type AccountSubscription = {
  id: string
  name: string
  tier: string
  status: string
  currentPeriodStart: string
  currentPeriodEnd: string
  pricePerMonth: number
  discordServerId: string
  stripeCustomerId?: string | null
}

const RENEWAL_NOTICE_WINDOW_MS = 3 * 24 * 60 * 60 * 1000

const shouldShowRenewalPrompt = (subscription: AccountSubscription) => {
  if (!subscription) return false
  if (subscription.status === "canceled") return false
  if (subscription.status === "past_due") return true
  const endTimestamp = new Date(subscription.currentPeriodEnd).getTime()
  if (Number.isNaN(endTimestamp)) {
    return false
  }
  return endTimestamp - Date.now() <= RENEWAL_NOTICE_WINDOW_MS
}

const NOTIFICATIONS: Array<{ key: keyof NotificationState; title: { en: string; de: string }; hint: { en: string; de: string } }> = [
  { key: "releaseNotes", title: { en: "New features", de: "Neue Funktionen" }, hint: { en: "What VectoBeat can do that it could not do before.", de: "Was VectoBeat kann, was vorher nicht ging." } },
  { key: "maintenanceAlerts", title: { en: "Planned maintenance", de: "Geplante Wartung" }, hint: { en: "When the bot has to stop for a while.", de: "Wenn der Bot eine Weile pausieren muss." } },
  { key: "downtimeAlerts", title: { en: "Outages", de: "Ausfälle" }, hint: { en: "When something is broken, and when it works again.", de: "Wenn etwas kaputt ist und wenn es wieder läuft." } },
  { key: "securityNotifications", title: { en: "Safety", de: "Sicherheit" }, hint: { en: "Gaps we have closed and what you should do.", de: "Lücken, die wir geschlossen haben, und was du tun solltest." } },
  { key: "betaProgram", title: { en: "Trying things early", de: "Früh ausprobieren" }, hint: { en: "Invitations to test new things before everybody else.", de: "Einladungen, Neues vor allen anderen zu testen." } },
  { key: "communityEvents", title: { en: "Events", de: "Veranstaltungen" }, hint: { en: "When we meet with the community.", de: "Wenn wir uns mit der Community treffen." } },
]

/** "Firefox, Windows" from the line a browser sends about itself. */
const deviceName = (agent: string | null) => {
  if (!agent) return ""
  const browser = /Firefox/.test(agent) ? "Firefox" : /Edg/.test(agent) ? "Edge" : /Chrome/.test(agent) ? "Chrome" : /Safari/.test(agent) ? "Safari" : ""
  const system = /iPhone|iPad/.test(agent) ? "iOS" : /Android/.test(agent) ? "Android" : /Windows/.test(agent) ? "Windows" : /Mac/.test(agent) ? "macOS" : /Linux/.test(agent) ? "Linux" : ""
  return [browser, system].filter(Boolean).join(", ")
}

const ACCOUNT_VIEWS: PanelGroup[] = [
  {
    label: "You",
    items: [
      { id: "profile", label: "Profile", Icon: User },
      { id: "settings", label: "Settings", Icon: SlidersHorizontal },
      { id: "linked", label: "Other accounts", Icon: LinkIcon },
      { id: "notifications", label: "Messages", Icon: Bell },
    ],
  },
  { label: "Plan", items: [{ id: "subscriptions", label: "Billing", Icon: CreditCard }] },
  {
    label: "Safety",
    items: [
      { id: "security", label: "Security", Icon: Lock },
      { id: "privacy", label: "Privacy", Icon: Shield },
    ],
  },
]
const ACCOUNT_INTRO: Record<string, string> = {
  profile: "Name, contact and your public page.",
  settings: "Language, contact and your address for invoices.",
  linked: "Services that know what you listen to, and accounts for your public page.",
  notifications: "You decide what we may tell you, on your phone and by mail.",
  subscriptions: "Plans of your servers and their invoices.",
  security: "Second step at sign-in, spare codes and your devices.",
  privacy: "What others see, and your data to take away or delete.",
}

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
  const translatorLink = useTranslatorLink(true)
  const setUiLanguage = useSetUiLanguage()
  const appRouter = useRouter()
  const locale = useLocale()
  const [activeTab, setActiveTab] = useState("profile")
  // Links from other pages and services lead to one of the sections.
  useEffect(() => {
    const tab = new URLSearchParams(window.location.search).get("tab")
    if (tab && Object.hasOwn(ACCOUNT_INTRO, tab)) setActiveTab(tab)
  }, [])
  const [loading, setLoading] = useState(true)
  const [isAuthorized, setIsAuthorized] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)
  const [authToken, setAuthToken] = useState<string | null>(null)
  const [userRole, setUserRole] = useState<string>("member")
  const [formData, setFormData] = useState({
    email: "",
    username: "",
    phone: "",
    discordId: "",
  })
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null)
  const [contactLoading, setContactLoading] = useState(false)
  const [contactSaving, setContactSaving] = useState(false)
  const [contactError, setContactError] = useState<string | null>(null)
  const [preferences, setPreferences] = useState(() => ({ ...PREFERENCE_DEFAULTS }))
  const [languageSaving, setLanguageSaving] = useState(false)
  const [languageError, setLanguageError] = useState<string | null>(null)
  const [billingSaving, setBillingSaving] = useState(false)
  const [billingError, setBillingError] = useState<string | null>(null)
  const [notifications, setNotifications] = useState<NotificationState>(() => ({ ...NOTIFICATION_DEFAULTS }))
  const [notificationsLoading, setNotificationsLoading] = useState(true)
  const [notificationsError, setNotificationsError] = useState<string | null>(null)
  const [privacy, setPrivacy] = useState<PrivacyState>(() => ({ ...PRIVACY_DEFAULTS }))
  const [privacyLoading, setPrivacyLoading] = useState(true)
  const [privacyError, setPrivacyError] = useState<string | null>(null)
  const [security, setSecurity] = useState<SecurityState>(() => ({ ...SECURITY_DEFAULTS }))
  const [securityLoading, setSecurityLoading] = useState(true)
  const [turningOff, setTurningOff] = useState(false)
  const [offCode, setOffCode] = useState("")
  const [securitySaving, setSecuritySaving] = useState(false)
  const [securityError, setSecurityError] = useState<string | null>(null)
  const [sessions, setSessions] = useState<ActiveSessionState[]>([])
  const [sessionsLoading, setSessionsLoading] = useState(false)
  const [sessionsError, setSessionsError] = useState<string | null>(null)
  const [backupCodes, setBackupCodes] = useState<string[]>([])
  const [backupCodesLoading, setBackupCodesLoading] = useState(false)
  const [backupCodesError, setBackupCodesError] = useState<string | null>(null)
  const [downloadingData, setDownloadingData] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteConfirmText, setDeleteConfirmText] = useState("")
  const [deletingAccount, setDeletingAccount] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [linkedAccounts, setLinkedAccounts] = useState<
    Array<{ id: string; provider: string; handle: string; createdAt: string }>
  >([])
  const [linkedAccountsLoading, setLinkedAccountsLoading] = useState(true)
  const [linkedAccountsError, setLinkedAccountsError] = useState<string | null>(null)
const [linkedAccountForm, setLinkedAccountForm] = useState({
  provider: DEFAULT_LINKED_PROVIDER,
  handle: "",
})
const [linkedAccountSaving, setLinkedAccountSaving] = useState(false)
  const [profileMeta, setProfileMeta] = useState<{ username: string; displayName: string; avatarUrl: string | null }>({
    username: "",
    displayName: "",
    avatarUrl: null,
  })
  const [guildMetrics, setGuildMetrics] = useState({
    membershipCount: 0,
    adminGuildCount: 0,
    botGuildCount: 0,
  })
  const [profileSettings, setProfileSettings] = useState({ ...PROFILE_FORM_DEFAULTS })
  const [profileSettingsLoading, setProfileSettingsLoading] = useState(false)
  const [profileSettingsSaving, setProfileSettingsSaving] = useState(false)
  const [profileSettingsError, setProfileSettingsError] = useState<string | null>(null)
const [subscriptions, setSubscriptions] = useState<AccountSubscription[]>([])
  const [subscriptionsLoading, setSubscriptionsLoading] = useState(true)
  const [subscriptionsError, setSubscriptionsError] = useState<string | null>(null)
  const [renewingSubscriptionId, setRenewingSubscriptionId] = useState<string | null>(null)
  const formatDate = (value?: string | null) => (value ? new Date(value).toLocaleDateString(locale) : "—")
  const formatEuros = (amount: number) =>
    new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" }).format(amount)
  const handleSubscriptionPayment = useCallback(
    async (subscription: AccountSubscription) => {
      if (!formData.discordId) return
      setRenewingSubscriptionId(subscription.id)
      setSubscriptionsError(null)
      try {
        const response = await fetch("/api/billing/portal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ discordId: formData.discordId }),
        })
        if (!response.ok) {
          const payload = await response.json().catch(() => ({}))
          throw new Error(payload.error || "Unable to open billing portal.")
        }
        const data = await response.json()
        if (!data?.url) {
          throw new Error("Billing portal unavailable.")
        }
        window.location.href = data.url
      } catch (error) {
        logError("Failed to open billing portal", error)
        setSubscriptionsError(error instanceof Error ? error.message : "Unable to open billing portal.")
      } finally {
        setRenewingSubscriptionId(null)
      }
    },
    [formData.discordId],
  )
  const loginHref =
    typeof window !== "undefined"
      ? buildDiscordLoginUrl(`${window.location.origin}/api/auth/discord/callback`)
      : buildDiscordLoginUrl()
  const profileShareSlug = (profileSettings.handle || profileMeta.username || formData.discordId || "").trim()
  const profileShareBase =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")
const profileShareUrl = profileShareSlug
    ? `${profileShareBase.replace(/\/$/, "")}/profile/${profileShareSlug}`
    : ""
  const activeLinkedProvider =
    LINKED_ACCOUNT_PROVIDERS.find((provider) => provider.value === linkedAccountForm.provider) ??
    LINKED_ACCOUNT_PROVIDERS[0]


  const fetchContactInfo = useCallback(async (discordId: string) => {
    setContactLoading(true)
    setContactError(null)
    try {
      const response = await fetch(`/api/account/contact?discordId=${discordId}`, {
        cache: "no-store",
      })
      if (!response.ok) {
        throw new Error("Failed to load contact info")
      }
      const data = await response.json()
      setFormData((prev) => ({
        ...prev,
        email: data.email || prev.email,
        phone: data.phone || prev.phone,
      }))
    } catch (error) {
      logError("Failed to load contact info", error)
      setContactError("Unable to load contact information")
    } finally {
      setContactLoading(false)
    }
  }, [])

  /** "Saved", with a way back unless this already was the way back. */
  const saved = (back?: () => unknown) => say(back ? text({ en: "Saved.", de: "Gespeichert." }) : text({ en: "Back to how it was.", de: "Wieder wie vorher." }), back)

  const handleSaveContact = async (phone: string, undoable = true) => {
    if (!formData.discordId) return
    const before = formData.phone ?? ""
    setContactSaving(true)
    setContactError(null)
    try {
      const response = await fetch("/api/account/contact", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ discordId: formData.discordId, phone }),
      })
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || "Failed to save contact info")
      setFormData((prev) => ({ ...prev, phone }))
      saved(undoable ? () => handleSaveContact(before, false) : undefined)
    } catch (error) {
      logError("Failed to save contact info", error)
      setContactError("That was not saved. Please try again.")
    } finally {
      setContactSaving(false)
    }
  }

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

  const fetchLinkedAccounts = useCallback(async (discordId: string) => {
    setLinkedAccountsLoading(true)
    setLinkedAccountsError(null)
    try {
      const response = await fetch(`/api/account/linked-accounts?discordId=${discordId}`, {
        cache: "no-store",
      })
      if (!response.ok) {
        throw new Error("Failed to load linked accounts")
      }
      const data = await response.json()
      setLinkedAccounts(Array.isArray(data.accounts) ? data.accounts : [])
    } catch (error) {
      logError("Failed to load linked accounts", error)
      setLinkedAccountsError("Unable to load linked accounts")
    } finally {
      setLinkedAccountsLoading(false)
    }
  }, [])

  const handleAddLinkedAccount = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      if (!formData.discordId || !linkedAccountForm.handle.trim()) {
        return
      }
      setLinkedAccountSaving(true)
      setLinkedAccountsError(null)
      try {
        const providerConfig =
          LINKED_ACCOUNT_PROVIDERS.find((provider) => provider.value === linkedAccountForm.provider) ??
          LINKED_ACCOUNT_PROVIDERS[0]
        let normalizedHandle = linkedAccountForm.handle.trim()
        if (providerConfig?.urlBased && normalizedHandle && !/^https?:\/\//i.test(normalizedHandle)) {
          normalizedHandle = `https://${normalizedHandle}`
        }
        const response = await fetch("/api/account/linked-accounts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            discordId: formData.discordId,
            provider: linkedAccountForm.provider,
            handle: normalizedHandle,
            metadata: {
              urlBased: providerConfig?.urlBased ?? false,
              label: providerConfig?.label,
            },
          }),
        })
        if (!response.ok) {
          const payload = await response.json().catch(() => null)
          throw new Error(payload?.error || "Failed to add linked account")
        }
        const data = await response.json()
        setLinkedAccounts(Array.isArray(data.accounts) ? data.accounts : [])
        setLinkedAccountForm((prev) => ({ ...prev, handle: "" }))
      } catch (error) {
        logError("Failed to add linked account", error)
        setLinkedAccountsError(error instanceof Error ? error.message : "Unable to add linked account")
      } finally {
        setLinkedAccountSaving(false)
      }
    },
    [formData.discordId, linkedAccountForm.handle, linkedAccountForm.provider],
  )

  const handleRemoveLinkedAccount = useCallback(
    async (accountId: string) => {
      if (!formData.discordId) return
      setLinkedAccountSaving(true)
      setLinkedAccountsError(null)
      try {
        const response = await fetch("/api/account/linked-accounts", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ discordId: formData.discordId, accountId }),
        })
        if (!response.ok) {
          const payload = await response.json().catch(() => null)
          throw new Error(payload?.error || "Failed to remove linked account")
        }
        const data = await response.json()
        setLinkedAccounts(Array.isArray(data.accounts) ? data.accounts : [])
      } catch (error) {
        logError("Failed to remove linked account", error)
        setLinkedAccountsError(error instanceof Error ? error.message : "Unable to remove linked account")
      } finally {
        setLinkedAccountSaving(false)
      }
    },
    [formData.discordId],
  )

  const fetchSubscriptions = useCallback(async (discordId: string) => {
    setSubscriptionsLoading(true)
    setSubscriptionsError(null)
    try {
      const response = await fetch(`/api/subscriptions?userId=${discordId}`, {
        cache: "no-store",
      })
      if (!response.ok) {
        throw new Error("Failed to load subscriptions")
      }
      const payload = await response.json()
      setSubscriptions(
        (payload?.subscriptions || []).map((sub: any) => ({
          id: sub.id,
          name: sub.name || "Unknown Server",
          tier: sub.tier,
          status: sub.status,
          currentPeriodStart: (sub.currentPeriodStart || sub.current_period_start)?.toString(),
          currentPeriodEnd: (sub.currentPeriodEnd || sub.current_period_end)?.toString(),
          pricePerMonth: Number(sub.pricePerMonth ?? sub.monthly_price ?? 0),
          discordServerId: sub.discordServerId || sub.guild_id,
          stripeCustomerId: sub.stripeCustomerId ?? sub.stripe_customer_id ?? null,
        })),
      )
    } catch (error) {
      logError("Failed to load subscriptions", error)
      setSubscriptions([])
      setSubscriptionsError("Unable to load subscriptions right now.")
    } finally {
      setSubscriptionsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!formData.discordId) return
    fetchLinkedAccounts(formData.discordId)
  }, [fetchLinkedAccounts, formData.discordId])

  const fetchPreferences = useCallback(async (discordId: string) => {
    try {
      const response = await fetch(`/api/preferences?discordId=${discordId}`, {
        cache: "no-store",
      })
      if (!response.ok) {
        throw new Error("Failed to load preferences")
      }
      const data = await response.json()
      setPreferences({
        ...PREFERENCE_DEFAULTS,
        ...data,
      })
    } catch (error) {
      logError("Failed to load preferences", error)
    }
  }, [])

  const handleLanguageChange = useCallback(
    async (value: string) => {
      if (!formData.discordId) return
      setLanguageSaving(true)
      setLanguageError(null)
      try {
        const response = await fetch("/api/preferences", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            discordId: formData.discordId,
            preferredLanguage: value,
          }),
        })
        if (!response.ok) {
          const payload = await response.json()
          throw new Error(payload.error || "Failed to update language preference")
        }
        setPreferences((prev) => ({ ...prev, preferredLanguage: value }))
        if (isUiLanguage(value)) setUiLanguage(value)
      } catch (error) {
        logError("Failed to update language preference", error)
        setLanguageError("Failed to update language")
      } finally {
        setLanguageSaving(false)
      }
    },
    [formData.discordId, setUiLanguage],
  )

  const handleBillingPreferenceSave = useCallback(async () => {
    if (!formData.discordId) return
    setBillingSaving(true)
    setBillingError(null)
    try {
      const response = await fetch("/api/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          discordId: formData.discordId,
          fullName: preferences.fullName || "",
          birthDate: preferences.birthDate || "",
          addressCountry: preferences.addressCountry || "",
          addressState: preferences.addressState || "",
          addressCity: preferences.addressCity || "",
          addressStreet: preferences.addressStreet || "",
          addressHouseNumber: preferences.addressHouseNumber || "",
          addressPostalCode: preferences.addressPostalCode || "",
        }),
      })
      if (!response.ok) {
        const payload = await response.json()
        throw new Error(payload.error || "Failed to save billing details")
      }
      say(text({ en: "Saved.", de: "Gespeichert." }))
    } catch (error) {
      logError("Failed to save billing details", error)
      setBillingError("Could not save billing details.")
    } finally {
      setBillingSaving(false)
    }
  }, [formData.discordId, preferences, say, text])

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

  const fetchPrivacy = useCallback(async (discordId: string) => {
    setPrivacyLoading(true)
    setPrivacyError(null)
    try {
      const response = await fetch(`/api/account/privacy?discordId=${discordId}`, {
        cache: "no-store",
      })
      if (!response.ok) throw new Error("Failed to load privacy settings")
      const data = await response.json()
      setPrivacy({
        ...PRIVACY_DEFAULTS,
        ...data,
      })
    } catch (error) {
      logError("Failed to load privacy settings", error)
      setPrivacyError("Unable to load privacy settings")
    } finally {
      setPrivacyLoading(false)
    }
  }, [])

  const handlePrivacyToggle = async (key: keyof PrivacyState, value: boolean, undoable = true) => {
      if (!formData.discordId) return
      setPrivacy((prev) => ({ ...prev, [key]: value }))
      setPrivacyError(null)
      try {
        const response = await fetch("/api/account/privacy", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            discordId: formData.discordId,
            [key]: value,
          }),
        })
        if (!response.ok) {
          const payload = await response.json().catch(() => ({}))
          throw new Error(payload.error || "Failed to update privacy settings")
        }
        saved(undoable ? () => handlePrivacyToggle(key, !value, false) : undefined)
      } catch (error) {
        logError("Failed to update privacy settings", error)
        // Not stored: show the value that is actually saved again.
        setPrivacy((prev) => ({ ...prev, [key]: !value }))
        setPrivacyError("Failed to save privacy settings")
      }
    }

  const fetchSecurity = useCallback(async (discordId: string) => {
    setSecurityLoading(true)
    setSecurityError(null)
    try {
      const response = await fetch(`/api/account/security?discordId=${discordId}`, {
        cache: "no-store",
      })
      if (!response.ok) throw new Error("Failed to load security settings")
      const data = await response.json()
      setSecurity({
        ...SECURITY_DEFAULTS,
        ...data,
      })
    } catch (error) {
      logError("Failed to load security settings", error)
      setSecurityError("Unable to load security settings")
    } finally {
      setSecurityLoading(false)
    }
  }, [])

  const fetchSessions = useCallback(async (discordId: string, token?: string | null) => {
    setSessionsLoading(true)
    setSessionsError(null)
    try {
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {}
      const response = await fetch(`/api/account/security/sessions?discordId=${discordId}`, {
        headers,
        cache: "no-store",
        credentials: "include",
      })
      if (!response.ok) {
        throw new Error("Failed to load sessions")
      }
      const data = await response.json()
      const fetched: ActiveSessionState[] = Array.isArray(data.sessions)
        ? data.sessions.map((session: ActiveSessionState & { id: string }) => ({
            ...session,
            id: session.id,
          }))
        : []
      setSessions(fetched)
      setCurrentSessionId((prev) => {
        if (prev && fetched.some((session) => session.id === prev)) {
          return prev
        }
        return fetched[0]?.id ?? prev
      })
    } catch (error) {
      logError("Failed to load sessions", error)
      setSessionsError("Unable to load active sessions")
    } finally {
      setSessionsLoading(false)
    }
  }, [])

  const ensureTwoFactor = useCallback(
    (sessionData: { id: string; requiresTwoFactor?: boolean; username?: string }) => {
      // The server decides: requiresTwoFactor is true while this session's challenge is open.
      if (!sessionData.requiresTwoFactor) {
        return true
      }
      appRouter.push(`/two-factor?context=login&username=${encodeURIComponent(sessionData.username || "VectoBeat")}`)
      return false
    },
    [appRouter],
  )

  const handleSecurityUpdate = async (updates: { loginAlerts: boolean }, undoable = true) => {
    if (!formData.discordId) return
    setSecurity((prev) => ({ ...prev, ...updates }))
    setSecurityError(null)
    try {
      const response = await fetch("/api/account/security", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ discordId: formData.discordId, ...updates, lastPasswordChange: SECURITY_DEFAULTS.lastPasswordChange }),
      })
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || "Failed to update security settings")
      saved(undoable ? () => handleSecurityUpdate({ loginAlerts: !updates.loginAlerts }, false) : undefined)
    } catch (error) {
      logError("Failed to update security settings", error)
      setSecurity((prev) => ({ ...prev, loginAlerts: !updates.loginAlerts }))
      setSecurityError("That was not saved. Please try again.")
    }
  }

  // Switching off needs a current code, checked on the server.
  const handleTwoFactorOff = async (code: string) => {
    if (!formData.discordId) return
    setSecuritySaving(true)
    setSecurityError(null)
    try {
      const response = await fetch("/api/account/security", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ discordId: formData.discordId, twoFactorEnabled: false, code: code.trim() }),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error || "Failed to turn off 2FA")
      setSecurity((prev) => ({ ...prev, twoFactorEnabled: false }))
      setTurningOff(false)
      say(text({ en: "The second step is switched off.", de: "Der zweite Schritt ist ausgeschaltet." }))
    } catch (error) {
      logError("Failed to turn off 2FA", error)
      setSecurityError(error instanceof Error ? error.message : "Failed to turn off 2FA")
    } finally {
      setOffCode("")
      setSecuritySaving(false)
    }
  }

  const handleDownloadData = useCallback(async (format: "pdf" | "json" = "pdf") => {
    if (!formData.discordId) {
      setPrivacyError("You must be signed in to download your data.")
      return
    }
    setDownloadingData(true)
    setPrivacyError(null)
    try {
      const headers: Record<string, string> = {}
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`
      }
      const formatQuery = format === "json" ? "&format=json" : ""
      const response = await fetch(`/api/account/export?discordId=${formData.discordId}${formatQuery}`, {
        headers: Object.keys(headers).length ? headers : undefined,
        credentials: "include",
      })
      if (!response.ok) {
        throw new Error("Failed to generate export")
      }
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = `vectobeat-data-${formData.discordId}.${format}`
      anchor.click()
      window.URL.revokeObjectURL(url)
    } catch (error) {
      logError("Failed to download export", error)
      setPrivacyError("Unable to download your data export")
    } finally {
      setDownloadingData(false)
    }
  }, [formData.discordId, authToken])

  // Account deletion (review M4): typed confirmation, server refuses while a paid plan runs.
  const handleDeleteAccount = useCallback(async () => {
    if (!formData.discordId || deleteConfirmText !== "DELETE") return
    setDeletingAccount(true)
    setDeleteError(null)
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" }
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`
      }
      const response = await fetch("/api/account/delete", {
        method: "POST",
        headers,
        credentials: "include",
        body: JSON.stringify({ discordId: formData.discordId, confirmation: deleteConfirmText }),
      })
      if (response.status === 409) {
        setDeleteError("You still have a running paid plan. Cancel it first (Billing tab), then delete your account.")
        return
      }
      if (!response.ok) {
        throw new Error("delete_failed")
      }
      try {
        ;["discord_token", "discord_user_id"].forEach((key) => window.localStorage.removeItem(key))
      } catch {
        // storage blocked: the cookies are already cleared by the server
      }
      window.location.assign("/")
    } catch (error) {
      logError("Failed to delete account", error)
      setDeleteError(`Your account could not be deleted. Please try again or write to ${PRIVACY_EMAIL}.`)
    } finally {
      setDeletingAccount(false)
    }
  }, [formData.discordId, deleteConfirmText, authToken])

  const handleRegenerateBackupCodes = useCallback(async () => {
    if (!formData.discordId) {
      setBackupCodesError("Unable to regenerate backup codes right now.")
      return
    }
    if (!window.confirm(tr("Generate new backup codes? Existing codes will immediately stop working."))) {
      return
    }
    const code = window.prompt("Enter the current 6-digit code from your authenticator app to generate new backup codes.")
    if (!code || !code.trim()) {
      return
    }
    setBackupCodesLoading(true)
    setBackupCodesError(null)
    try {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        }
        if (authToken) {
          headers.Authorization = `Bearer ${authToken}`
        }
        const response = await fetch("/api/account/security/backup-codes", {
          method: "POST",
          headers,
          credentials: "include",
          body: JSON.stringify({ discordId: formData.discordId, code: code.trim() }),
        })
      if (!response.ok) {
        const payload = await response.json()
        throw new Error(payload.error || "Failed to regenerate backup codes")
      }
      const data = await response.json()
      setBackupCodes(Array.isArray(data.codes) ? data.codes : [])
      fetchSecurity(formData.discordId)
    } catch (error) {
      logError("Failed to regenerate backup codes", error)
      setBackupCodesError(error instanceof Error ? error.message : "Failed to regenerate backup codes")
    } finally {
      setBackupCodesLoading(false)
    }
  }, [formData.discordId, authToken, fetchSecurity])

  const handleDownloadBackupCodes = useCallback(() => {
    if (!backupCodes.length) return
    const blob = new Blob([backupCodes.join("\n")], { type: "text/plain" })
    const url = window.URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = "vectobeat-backup-codes.txt"
    anchor.click()
    window.URL.revokeObjectURL(url)
  }, [backupCodes])

  useEffect(() => {
    let cancelled = false

    const checkAuth = async () => {
      try {
        // A fresh login brings only user_id; the session is the HttpOnly cookie (R6-3).
        const { userId: userIdFromUrl } = adoptLoginFromUrl()

        const storedToken = localStorage.getItem("discord_token") || undefined
        const storedUserId = localStorage.getItem("discord_user_id") || undefined
        const token = storedToken
        const userId = userIdFromUrl || storedUserId

        const response = await fetch("/api/verify-session", {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          credentials: "include",
        })

        if (!response.ok) {
          throw new Error("Session verification request failed")
        }

        const sessionData = await response.json()

        if (!ensureTwoFactor(sessionData) || cancelled) {
          return
        }

        if (!sessionData?.authenticated) {
          throw new Error("unauthenticated")
        }

        const resolvedUserId = sessionData.id || userId || ""
        if (!resolvedUserId) {
          throw new Error("Missing user identifier")
        }

        setIsAuthorized(true)
        setUserRole(sessionData.role || "member")
        setAuthError(null)
        if (token) {
          localStorage.setItem("discord_token", token)
        }
        localStorage.setItem("discord_user_id", resolvedUserId)
        setAuthToken(token ?? null)
        setCurrentSessionId(sessionData.currentSessionId ?? null)
        setFormData({
          email: sessionData.email ?? "",
          username: sessionData.username ?? "",
          phone: sessionData.phone ?? "",
          discordId: resolvedUserId,
        })
        setProfileMeta({
          username: sessionData.username ?? "",
          displayName: sessionData.displayName || sessionData.username || "",
          avatarUrl: sessionData.avatarUrl || null,
        })
        const membershipList = Array.isArray(sessionData.membershipGuilds)
          ? sessionData.membershipGuilds
          : Array.isArray(sessionData.guilds)
          ? sessionData.guilds
          : []
        const adminList = Array.isArray(sessionData.adminGuilds)
          ? sessionData.adminGuilds
          : membershipList.filter((guild: any) => guild.isAdmin)
        setGuildMetrics({
          membershipCount: sessionData.membershipCount ?? membershipList.length,
          adminGuildCount: sessionData.adminGuildCount ?? adminList.length,
          botGuildCount: sessionData.botGuildCount ?? adminList.filter((guild: any) => guild.hasBot).length,
        })

        void fetchContactInfo(resolvedUserId)
        void fetchPreferences(resolvedUserId)
        void fetchNotifications(resolvedUserId)
        void fetchPrivacy(resolvedUserId)
        void fetchSecurity(resolvedUserId)
        void fetchSubscriptions(resolvedUserId)
        void fetchProfileSettings(resolvedUserId)
      } catch (error) {
        logError("Auth check failed", error)
        localStorage.removeItem("discord_token")
        localStorage.removeItem("discord_user_id")
        if (!cancelled) {
          setIsAuthorized(false)
          setAuthError("Please sign in with Discord again to load your account.")
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void checkAuth()

    return () => {
      cancelled = true
    }
  }, [
    ensureTwoFactor,
    fetchContactInfo,
    fetchPreferences,
    fetchNotifications,
    fetchPrivacy,
    fetchSecurity,
    fetchSubscriptions,
    fetchProfileSettings,
  ])

  useEffect(() => {
    if (formData.discordId) {
      fetchSessions(formData.discordId, authToken)
    }
  }, [formData.discordId, authToken, fetchSessions])

  const handleLogout = useCallback(() => {
    localStorage.removeItem("discord_token")
    localStorage.removeItem("discord_user_id")
    setAuthToken(null)
    setIsAuthorized(false)
    appRouter.push("/")
  }, [appRouter])

  const handleSessionRevoke = useCallback(
    async (sessionId: string) => {
      if (!formData.discordId) {
        setSessionsError("Missing session context.")
        return
      }
      setSessionsError(null)
      try {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        }
        if (authToken) {
          headers.Authorization = `Bearer ${authToken}`
        }
        const response = await fetch("/api/account/security/sessions", {
          method: "DELETE",
          headers,
          credentials: "include",
          body: JSON.stringify({ discordId: formData.discordId, sessionId }),
        })
        if (!response.ok) {
          const payload = await response.json()
          throw new Error(payload.error || "Failed to revoke session")
        }
        if (sessionId === currentSessionId) {
          handleLogout()
          return
        }
        fetchSessions(formData.discordId, authToken)
      } catch (error) {
        logError("Failed to revoke session", error)
        setSessionsError(error instanceof Error ? error.message : "Unable to revoke session")
      }
    },
    [formData.discordId, authToken, currentSessionId, handleLogout, fetchSessions],
  )

  if (loading) {
    return <Waiting label={text({ en: "Loading your account", de: "Dein Konto wird geladen" })} className="min-h-dvh" />
  }

  if (!isAuthorized) {
    return (
      <div>
        <Navigation />
        <main>
          <PageHeader
            object="lock"
            title={<T>Your account</T>}
            intro={<T>{authError || "Sign in with Discord to open your account settings."}</T>}
            actions={
              <a href={loginHref} className="btn btn-lg btn-flow">
                <T>Sign in with Discord</T>
              </a>
            }
          />
        </main>
        <Footer />
      </div>
    )
  }

  const current = ACCOUNT_VIEWS.flatMap((group) => group.items).find((item) => item.id === activeTab)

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

  return (
    <>
      <PanelShell
        contentId="account-main"
        groups={ACCOUNT_VIEWS}
        active={activeTab}
        onSelect={setActiveTab}
        user={{ name: profileMeta.displayName || profileMeta.username, avatarUrl: profileMeta.avatarUrl }}
        onLogout={handleLogout}
        links={[...translatorLink, { href: "/control-panel", label: "Control Panel", Icon: LayoutDashboard }]}
      >
        <ViewHeader title={tr(current?.label ?? "Account")} intro={ACCOUNT_INTRO[activeTab]} actions={userRole !== "member" && <RoleBadge role={userRole} />} />
        <div className="space-y-5">
          {activeTab === "profile" && (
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
              <Block title={text({ en: "Your public page", de: "Deine öffentliche Seite" })} note={privacy.profilePublic ? text({ en: "Everyone who has the link can see it.", de: "Alle, die den Link haben, können sie sehen." }) : text({ en: "It is switched off. Only you know what stands here.", de: "Sie ist ausgeschaltet. Nur du weißt, was hier steht." })}>
                {publicRow("profile-public")}
                <Link href="/profile/edit" className="btn btn-line mt-4">{text({ en: "Cover, colour and record shelf", de: "Titelbild, Farbe und Plattenregal" })}</Link>
                <form
                  onSubmit={(event) => {
                    event.preventDefault()
                    void handleSaveProfileSettings()
                  }}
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
              <Block title={text({ en: "Your servers", de: "Deine Server" })} actions={<Link href="/control-panel" className="btn btn-sm btn-line">{text({ en: "Open the Control Panel", de: "Control Panel öffnen" })}</Link>}>
                <p className="max-w-[60ch] text-foreground/75">
                  {text({
                    en: `You are on ${guildMetrics.membershipCount} Discord servers and manage ${guildMetrics.adminGuildCount} of them. VectoBeat is on ${guildMetrics.botGuildCount}.`,
                    de: `Du bist auf ${guildMetrics.membershipCount} Discord-Servern und verwaltest davon ${guildMetrics.adminGuildCount}. VectoBeat ist auf ${guildMetrics.botGuildCount}.`,
                  })}
                </p>
              </Block>
            </>
          )}

          {activeTab === "settings" && (
            <>
              <Block title={text({ en: "Language and contact", de: "Sprache und Kontakt" })}>
                <SettingRow id="account-language" label={text({ en: "Language", de: "Sprache" })} description={text({ en: "For this website and our mails.", de: "Für diese Website und unsere Mails." })} wide>
                  <select id="account-language" aria-describedby="account-language-hint" value={preferences.preferredLanguage || uiLanguage} disabled={languageSaving} onChange={(event) => void handleLanguageChange(event.target.value)} className="field">
                    {LANGUAGE_CODES.map((code) => (
                      <option key={code} value={code}>
                        {LANGUAGES[code].name}
                      </option>
                    ))}
                  </select>
                </SettingRow>
                <SettingRow id="account-email" label={text({ en: "Email", de: "E-Mail" })} description={text({ en: "Comes from Discord. Change it there and sign in again.", de: "Kommt von Discord. Ändere sie dort und melde dich neu an." })} wide>
                  <p id="account-email" className="break-all">{formData.email || text({ en: "None", de: "Keine" })}</p>
                </SettingRow>
                <SettingRow id="account-phone" label={text({ en: "Phone", de: "Telefon" })} description={text({ en: "Optional, for questions from our support.", de: "Freiwillig, für Rückfragen vom Support." })} wide>
                  <TextSetting id="account-phone" value={formData.phone ?? ""} maxLength={32} disabled={contactSaving || contactLoading} onCommit={(phone) => void handleSaveContact(phone)} />
                </SettingRow>
                {(languageError || contactError) && <p role="alert" className="mt-4 text-amber-300"><T>{languageError ?? contactError}</T></p>}
              </Block>
              <Block title={text({ en: "Name and address for invoices", de: "Name und Adresse für Rechnungen" })} note={text({ en: "Only needed when you buy a plan.", de: "Nur nötig, wenn du einen Plan kaufst." })}>
                <form
                  onSubmit={(event) => {
                    event.preventDefault()
                    void handleBillingPreferenceSave()
                  }}
                  className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"
                >
                  {addressField("fullName", text({ en: "Name", de: "Name" }), "name", "sm:col-span-2")}
                  {addressField("addressStreet", text({ en: "Street", de: "Straße" }), "address-line1")}
                  {addressField("addressHouseNumber", text({ en: "House number", de: "Hausnummer" }))}
                  {addressField("addressCity", text({ en: "City", de: "Ort" }), "address-level2")}
                  {addressField("addressPostalCode", text({ en: "Postal code", de: "Postleitzahl" }), "postal-code")}
                  {addressField("addressState", text({ en: "State", de: "Bundesland" }), "address-level1")}
                  {addressField("addressCountry", text({ en: "Country", de: "Land" }), "country-name")}
                  <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
                    <button type="submit" disabled={billingSaving} className="btn btn-flow disabled:opacity-60">{text({ en: "Save", de: "Speichern" })}</button>
                    {billingError && <p role="alert" className="text-amber-300"><T>{billingError}</T></p>}
                  </div>
                </form>
              </Block>
            </>
          )}

          {activeTab === "subscriptions" && (
            <Block
              title={text({ en: "Plans of your servers", de: "Pläne deiner Server" })}
              actions={
                subscriptions.some((sub) => !isGrant(sub.id)) && (
                  <>
                    <button type="button" onClick={() => void handleSubscriptionPayment(subscriptions.find((sub) => !isGrant(sub.id)) ?? subscriptions[0])} disabled={renewingSubscriptionId !== null} className="btn btn-sm btn-line disabled:opacity-60">{text({ en: "Payment method and invoices", de: "Zahlungsart und Rechnungen" })}</button>
                    <SmartLink link={LINKS.cancelContracts} className="btn btn-sm btn-line" />
                  </>
                )
              }
            >
              {subscriptionsError && <p role="alert" className="mb-4 text-amber-300"><T>{subscriptionsError}</T></p>}
              {subscriptionsLoading ? (
                <p role="status" className="text-foreground/60">{text({ en: "Loading plans …", de: "Pläne werden geladen …" })}</p>
              ) : subscriptions.length === 0 ? (
                <Empty title={text({ en: "No paid plan", de: "Kein bezahlter Plan" })} action={<Link href="/pricing" className="btn btn-line">{text({ en: "See the plans", de: "Pläne ansehen" })}</Link>}>
                  {text({ en: "Your servers use the free plan.", de: "Deine Server nutzen den kostenlosen Plan." })}
                </Empty>
              ) : (
                <ul>
                  {subscriptions.map((sub) => (
                    <li key={sub.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-border/70 py-4 first:pt-0 last:border-0 last:pb-0">
                      <div className="min-w-0 flex-1 basis-64">
                        <p className="truncate text-lg font-semibold">{sub.name}</p>
                        <p className="text-foreground/70">
                          {isMembershipTier(sub.tier) ? MEMBERSHIP_TIERS[sub.tier].name : sub.tier}, {isGrant(sub.id) ? text({ en: "a gift from UplyTech", de: "von UplyTech geschenkt" }) : text({ en: `${formatEuros(sub.pricePerMonth)} a month`, de: `${formatEuros(sub.pricePerMonth)} im Monat` })}
                        </p>
                        <p className={shouldShowRenewalPrompt(sub) && sub.status === "past_due" ? "text-amber-300" : "text-foreground/60"}>
                          {isGrant(sub.id)
                            ? sub.status === "active" ? hasNoEnd(sub.currentPeriodEnd) ? text({ en: "It costs nothing and does not end.", de: "Kostet nichts und läuft nicht ab." }) : text({ en: `Runs until ${formatDate(sub.currentPeriodEnd)} and costs nothing.`, de: `Läuft bis ${formatDate(sub.currentPeriodEnd)} und kostet nichts.` }) : text({ en: "It has ended.", de: "Ist zu Ende." })
                            : sub.status === "past_due"
                            ? text({ en: "The last payment did not work. Please check your payment method.", de: "Die letzte Zahlung hat nicht geklappt. Bitte prüfe deine Zahlungsart." })
                            : sub.status === "canceled"
                              ? text({ en: `Cancelled, runs until ${formatDate(sub.currentPeriodEnd)}.`, de: `Gekündigt, läuft bis ${formatDate(sub.currentPeriodEnd)}.` })
                              : text({ en: `Paid until ${formatDate(sub.currentPeriodEnd)}.`, de: `Bezahlt bis ${formatDate(sub.currentPeriodEnd)}.` })}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2.5">
                        {!isGrant(sub.id) && <a href={`/api/billing/invoice?subscriptionId=${encodeURIComponent(sub.id)}`} className="btn btn-sm btn-line">{text({ en: "Invoice (PDF)", de: "Rechnung (PDF)" })}</a>}
                        <Link href={buildGuildManageHref(sub.discordServerId)} className="btn btn-sm btn-line">{text({ en: "To the server", de: "Zum Server" })}</Link>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Block>
          )}

          {activeTab === "security" && (
            <>
              {securityError && <p role="alert" className="text-amber-300"><T>{securityError}</T></p>}
              {securityLoading ? (
                <SettingsLoading />
              ) : (
                <>
                  <Block title={text({ en: "Sign-in with a second step", de: "Anmeldung mit zweitem Schritt" })}>
                    <SettingRow
                      id="two-factor"
                      label={security.twoFactorEnabled ? text({ en: "It is on", de: "Ist eingeschaltet" }) : text({ en: "It is off", de: "Ist ausgeschaltet" })}
                      description={text({ en: "After signing in with Discord we ask for a 6-digit code from an app on your phone.", de: "Nach der Anmeldung mit Discord fragen wir nach einem 6-stelligen Code aus einer App auf deinem Handy." })}
                    >
                      {security.twoFactorEnabled ? (
                        <button id="two-factor" type="button" onClick={() => setTurningOff((open) => !open)} aria-expanded={turningOff} className="btn btn-line">{text({ en: "Switch off", de: "Ausschalten" })}</button>
                      ) : (
                        <button id="two-factor" type="button" onClick={() => appRouter.push(`/two-factor?mode=setup&username=${encodeURIComponent(formData.username || "VectoBeat")}`)} className="btn btn-flow">{text({ en: "Set it up", de: "Einrichten" })}</button>
                      )}
                    </SettingRow>
                    {security.twoFactorSetupRequired && !security.twoFactorEnabled && <p className="text-amber-300">{text({ en: "It was switched off because the setup was not finished. Please set it up again.", de: "Er wurde ausgeschaltet, weil die Einrichtung nicht fertig war. Bitte richte ihn noch einmal ein." })}</p>}
                    {security.twoFactorEnabled && turningOff && (
                      <form
                        onSubmit={(event) => {
                          event.preventDefault()
                          void handleTwoFactorOff(offCode)
                        }}
                        className="flex flex-wrap items-end gap-3 border-b border-border/70 pb-4"
                      >
                        <label className="grid gap-1.5 font-medium">
                          {text({ en: "Current code from your app", de: "Aktueller Code aus deiner App" })}
                          <input value={offCode} onChange={(event) => setOffCode(event.target.value)} inputMode="numeric" autoComplete="one-time-code" required className="field w-44" />
                        </label>
                        <button type="submit" disabled={securitySaving} className="btn btn-line disabled:opacity-60">{text({ en: "Switch off now", de: "Jetzt ausschalten" })}</button>
                      </form>
                    )}
                    <SettingRow id="backup-codes" label={text({ en: "Spare codes", de: "Ersatzcodes" })} description={text({ en: `${security.backupCodesRemaining} left. They help when you do not have your phone.`, de: `Noch ${security.backupCodesRemaining} übrig. Sie helfen, wenn du dein Handy nicht hast.` })}>
                      <span className="flex flex-wrap gap-2">
                        {backupCodes.length > 0 && <button type="button" onClick={handleDownloadBackupCodes} className="btn btn-sm btn-line">{text({ en: "Save as a file", de: "Als Datei sichern" })}</button>}
                        <button id="backup-codes" type="button" onClick={() => void handleRegenerateBackupCodes()} disabled={backupCodesLoading} className="btn btn-sm btn-line disabled:opacity-60">{text({ en: "Create new ones", de: "Neue erstellen" })}</button>
                      </span>
                    </SettingRow>
                    {backupCodesError && <p role="alert" className="mt-3 text-amber-300"><T>{backupCodesError}</T></p>}
                    {backupCodes.length > 0 && (
                      <div role="status" className="mt-4">
                        <p className="text-foreground/75">{text({ en: "These codes are shown only now. Every code works once, older ones no longer work.", de: "Diese Codes siehst du nur jetzt. Jeder gilt einmal, ältere gelten nicht mehr." })}</p>
                        <ul className="mt-3 grid gap-x-8 gap-y-1 font-mono sm:grid-cols-2">
                          {backupCodes.map((code) => (
                            <li key={code}>{code}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <SettingRow id="login-alerts" label={text({ en: "Mail after wrong codes", de: "Mail nach falschen Codes" })} description={text({ en: "When someone enters several wrong codes in a row for your account.", de: "Wenn jemand für dein Konto mehrmals hintereinander falsche Codes eingibt." })}>
                      <Switch id="login-alerts" describedBy="login-alerts-hint" checked={security.loginAlerts} onChange={(loginAlerts) => void handleSecurityUpdate({ loginAlerts })} label={text({ en: "Mail after wrong codes", de: "Mail nach falschen Codes" })} />
                    </SettingRow>
                  </Block>
                  <Block title={text({ en: "Where you are signed in", de: "Wo du angemeldet bist" })}>
                    {sessionsError && <p role="alert" className="mb-3 text-amber-300"><T>{sessionsError}</T></p>}
                    {sessionsLoading && <p role="status" className="text-foreground/60">{text({ en: "Loading …", de: "Wird geladen …" })}</p>}
                    {!sessionsLoading && sessions.length === 0 && <p className="text-foreground/65">{text({ en: "Only here.", de: "Nur hier." })}</p>}
                    <ul>
                      {sessions.map((session) => {
                        const here = session.id === currentSessionId
                        const phone = /Mobi|Android|iPhone/.test(session.userAgent ?? "")
                        return (
                          <li key={session.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-border/70 py-3.5 first:pt-0 last:border-0 last:pb-0">
                            {phone ? <Smartphone aria-hidden size={22} className="shrink-0 text-foreground/60" /> : <Monitor aria-hidden size={22} className="shrink-0 text-foreground/60" />}
                            <div className="min-w-0 flex-1 basis-56">
                              <p className="font-semibold">
                                {deviceName(session.userAgent) || text({ en: "Unknown device", de: "Unbekanntes Gerät" })}
                                {here && <span className="ml-3 font-medium text-primary">{text({ en: "This device", de: "Dieses Gerät" })}</span>}
                              </p>
                              <p className="text-base text-foreground/60">
                                {[session.location, text({ en: "last active ", de: "zuletzt aktiv " }) + new Date(session.lastActive).toLocaleString(locale, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })].filter(Boolean).join(", ")}
                              </p>
                            </div>
                            <button type="button" onClick={() => void handleSessionRevoke(session.id)} className="btn btn-sm btn-line">{here ? text({ en: "Sign out", de: "Abmelden" }) : text({ en: "Sign out there", de: "Dort abmelden" })}</button>
                          </li>
                        )
                      })}
                    </ul>
                  </Block>
                  <AccountLoginEvents discordId={formData.discordId} authToken={authToken} />
                </>
              )}
            </>
          )}

          {activeTab === "notifications" && (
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
          )}

          {activeTab === "privacy" && (
            <>
              <Block title={text({ en: "Music statistics", de: "Musik-Statistik" })}>
                <MyStats />
              </Block>
              <MyGreeting />
              {privacyError && <p role="alert" className="text-amber-300"><T>{privacyError}</T></p>}
              {privacyLoading ? (
                <SettingsLoading />
              ) : (
                <Block title={text({ en: "What others see and what we count", de: "Was andere sehen und was wir zählen" })}>
                  {publicRow("privacy-public")}
                  <SettingRow id="audience" label={text({ en: "Count page views", de: "Seitenaufrufe zählen" })} description={text({ en: "On our own server. Instead of your IP address we store a pseudonymous value. Nobody else gets it.", de: "Auf unserem eigenen Server. Statt deiner IP-Adresse speichern wir einen pseudonymen Wert. Niemand sonst bekommt ihn." })}>
                    <Switch id="audience" describedBy="audience-hint" checked={privacy.analyticsOptIn} onChange={(value) => void handlePrivacyToggle("analyticsOptIn", value)} label={text({ en: "Count page views", de: "Seitenaufrufe zählen" })} />
                  </SettingRow>
                </Block>
              )}
              <Block title={text({ en: "Take your data with you", de: "Deine Daten mitnehmen" })} note={text({ en: "Everything we have stored about you.", de: "Alles, was wir über dich gespeichert haben." })}>
                <div className="flex flex-wrap gap-2.5">
                  <button type="button" onClick={() => void handleDownloadData("pdf")} disabled={downloadingData} className="btn btn-line disabled:opacity-60">{text({ en: "To read (PDF)", de: "Zum Lesen (PDF)" })}</button>
                  <button type="button" onClick={() => void handleDownloadData("json")} disabled={downloadingData} className="btn btn-line disabled:opacity-60">{text({ en: "For programs (JSON)", de: "Für Programme (JSON)" })}</button>
                </div>
              </Block>
              <Block
                title={text({ en: "Delete the account", de: "Konto löschen" })}
                actions={
                  <button type="button" onClick={() => (setDeleteOpen((open) => !open), setDeleteError(null))} aria-expanded={deleteOpen} aria-controls="account-delete-panel" className="btn btn-sm btn-line hover:border-red-400 hover:text-red-400">
                    <T>Delete my account</T>
                  </button>
                }
              >
                {deleteOpen && (
                  <div id="account-delete-panel" className="grid max-w-[70ch] gap-4">
                    <p className="text-foreground/80">
                      <T>This deletes your profile, settings, sessions, linked accounts, blog comments, forum posts and newsletter sign-ups under your contact or Discord email. Forum threads that others replied to stay without your name.</T>
                    </p>
                    <p className="text-foreground/80">
                      <T>Contract data and invoices are kept for the legal retention periods, support tickets and moderation records until their deletion periods (see the privacy policy). Cancel a running paid plan first.</T>
                    </p>
                    <label htmlFor="account-delete-confirm" className="grid gap-1.5 font-medium">
                      <T>Type DELETE to confirm</T>
                      <input id="account-delete-confirm" type="text" autoComplete="off" value={deleteConfirmText} onChange={(event) => setDeleteConfirmText(event.target.value)} className="field max-w-xs" />
                    </label>
                    {deleteError && (
                      <p className="font-medium text-red-400" role="alert">
                        <T>{deleteError}</T>
                      </p>
                    )}
                    <button type="button" onClick={() => void handleDeleteAccount()} disabled={deleteConfirmText !== "DELETE" || deletingAccount} className="btn justify-self-start bg-red-600 text-white hover:bg-red-700 disabled:opacity-50">
                      <T>{deletingAccount ? "Deleting..." : "Delete my account permanently"}</T>
                    </button>
                  </div>
                )}
              </Block>
            </>
          )}

          {activeTab === "linked" && (
            <>
              <MusicServices />
              <UplytechAccount />
              <Block title={text({ en: "Your Discord account", de: "Dein Discord-Konto" })}>
                <SettingRow id="discord-id" label={text({ en: "User ID", de: "Nutzer-ID" })} description={text({ en: "Our support asks for it sometimes.", de: "Danach fragt manchmal unser Support." })}>
                  <CopyLink content={formData.discordId ?? ""} label={text({ en: "Copy ID", de: "ID kopieren" })} />
                </SettingRow>
              </Block>
              <Block title={text({ en: "Your accounts elsewhere", de: "Deine Konten anderswo" })} note={text({ en: "They appear on your public page, if it is switched on.", de: "Sie stehen auf deiner öffentlichen Seite, wenn sie eingeschaltet ist." })}>
                {linkedAccountsError && <p role="alert" className="mb-3 text-amber-300"><T>{linkedAccountsError}</T></p>}
                {linkedAccountsLoading ? <p role="status" className="text-foreground/60">{text({ en: "Loading …", de: "Wird geladen …" })}</p> : linkedAccounts.length === 0 && <p className="text-foreground/65">{text({ en: "None yet.", de: "Noch keine." })}</p>}
                <ul>
                  {linkedAccounts.map((account) => {
                    const provider = LINKED_ACCOUNT_PROVIDERS.find((entry) => entry.value === account.provider)
                    const ProviderIcon = provider?.icon ?? LinkIcon
                    const name = provider?.label ?? formatProviderLabel(account.provider)
                    return (
                      <li key={account.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border/70 py-3.5 first:pt-0">
                        <ProviderIcon className="size-5 shrink-0 text-foreground/70" />
                        <span className="min-w-0 flex-1 basis-48">
                          <span className="block font-semibold"><T>{name}</T></span>
                          {/^https?:\/\//i.test(account.handle) ? (
                            <a href={account.handle} target="_blank" rel="noreferrer" className="break-all text-primary underline underline-offset-4">{account.handle}</a>
                          ) : (
                            <span className="break-all text-foreground/65">@{account.handle}</span>
                          )}
                        </span>
                        <button type="button" onClick={() => void handleRemoveLinkedAccount(account.id)} aria-label={text({ en: `Remove ${name}`, de: `${name} entfernen` })} className="btn btn-sm btn-line hover:border-red-400 hover:text-red-400">{text({ en: "Remove", de: "Entfernen" })}</button>
                      </li>
                    )
                  })}
                </ul>
                <form onSubmit={handleAddLinkedAccount} className="mt-5 grid items-end gap-3 md:grid-cols-[minmax(0,200px)_minmax(0,1fr)_auto]">
                  <label className="grid gap-1.5 font-medium">
                    {text({ en: "Service", de: "Dienst" })}
                    <select value={linkedAccountForm.provider} onChange={(event) => setLinkedAccountForm((prev) => ({ ...prev, provider: event.target.value }))} className="field">
                      {LINKED_ACCOUNT_PROVIDERS.map((provider) => (
                        <option key={provider.value} value={provider.value}>
                          {tr(provider.label)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="grid gap-1.5 font-medium">
                    {text({ en: "Name or address of your page there", de: "Name oder Adresse deiner Seite dort" })}
                    <input value={linkedAccountForm.handle} onChange={(event) => setLinkedAccountForm((prev) => ({ ...prev, handle: event.target.value }))} placeholder={tr(activeLinkedProvider?.placeholder ?? "Profile URL or handle")} className="field" />
                  </label>
                  <button type="submit" disabled={linkedAccountSaving || !linkedAccountForm.handle.trim()} className="btn btn-flow disabled:opacity-60">{text({ en: "Add", de: "Hinzufügen" })}</button>
                </form>
              </Block>
            </>
          )}
        </div>
      </PanelShell>

    </>
  )
}

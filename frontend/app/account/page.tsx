"use client"

import { ModalBox } from "@/components/ui/modal-box"
import { useLocale, useSetUiLanguage, useText, useTr, useUiLanguage } from "@/lib/ui-language"
import { LANGUAGES, LANGUAGE_CODES, isUiLanguage } from "@/lib/i18n/languages"
import { adoptLoginFromUrl } from "@/lib/login-handoff"
import { useState, useEffect, useCallback, type ComponentType } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import { PanelShell, type PanelGroup } from "@/components/panel/shell"
import { ViewHeader } from "@/components/panel/ui"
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
  Globe,
  MapPin,
  Clock, LayoutDashboard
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

const maskDiscordId = (value: string) => {
  if (!value) return ""
  if (value.length <= 4) {
    return "*".repeat(Math.max(value.length, 1))
  }
  return `${"*".repeat(value.length - 4)}${value.slice(-4)}`
}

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

const getTierBadgeColor = (tier: string) => {
  switch (tier) {
    case "starter":
      return "bg-sky-500/10 text-sky-400 border-sky-500/30"
    case "pro":
      return "bg-primary/20 text-primary border-primary/30"
    case "enterprise":
      return "bg-violet-500/10 text-violet-400 border-violet-500/30"
    default:
      return "bg-gray-500/20 text-gray-400 border-gray-500/30"
  }
}

const getStatusBadgeColor = (status: string) => {
  switch (status) {
    case "active":
      return "bg-green-500/10 text-green-400"
    case "canceled":
      return "bg-red-500/10 text-destructive"
    case "pending":
      return "bg-amber-500/10 text-amber-400"
    case "past_due":
      return "bg-amber-500/10 text-amber-400"
    default:
      return "bg-gray-500/20 text-gray-400"
  }
}

const ACCOUNT_VIEWS: PanelGroup[] = [
  {
    label: "You",
    items: [
      { id: "profile", label: "Profile", Icon: User },
      { id: "settings", label: "Preferences", Icon: SlidersHorizontal },
      { id: "linked", label: "Integrations", Icon: LinkIcon },
      { id: "notifications", label: "Alerts", Icon: Bell },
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
  settings: "Language and how the Control Panel behaves.",
  linked: "Accounts on other sites that appear on your public page.",
  notifications: "What we write to you about, and where.",
  subscriptions: "Plans of your servers and their invoices.",
  security: "Two-factor sign-in, backup codes and open sessions.",
  privacy: "What others see, and your data to take away or delete.",
}

export default function AccountPage() {
  const tr = useTr()
  const text = useText()
  const uiLanguage = useUiLanguage()
  const setUiLanguage = useSetUiLanguage()
  const appRouter = useRouter()
  const locale = useLocale()
  const [activeTab, setActiveTab] = useState("profile")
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
  const [contactMessage, setContactMessage] = useState<string | null>(null)
  const [contactError, setContactError] = useState<string | null>(null)
  const [preferences, setPreferences] = useState(() => ({ ...PREFERENCE_DEFAULTS }))
  const [languageSaving, setLanguageSaving] = useState(false)
  const [languageError, setLanguageError] = useState<string | null>(null)
  const [billingSaving, setBillingSaving] = useState(false)
  const [billingError, setBillingError] = useState<string | null>(null)
  const [billingMessage, setBillingMessage] = useState<string | null>(null)
  const [notifications, setNotifications] = useState<NotificationState>(() => ({ ...NOTIFICATION_DEFAULTS }))
  const [notificationsLoading, setNotificationsLoading] = useState(true)
  const [notificationsSaving, setNotificationsSaving] = useState(false)
  const [notificationsError, setNotificationsError] = useState<string | null>(null)
  const [privacy, setPrivacy] = useState<PrivacyState>(() => ({ ...PRIVACY_DEFAULTS }))
  const [privacyLoading, setPrivacyLoading] = useState(true)
  const [privacySaving, setPrivacySaving] = useState(false)
  const [privacyError, setPrivacyError] = useState<string | null>(null)
  const [security, setSecurity] = useState<SecurityState>(() => ({ ...SECURITY_DEFAULTS }))
  const [securityLoading, setSecurityLoading] = useState(true)
  const [securitySaving, setSecuritySaving] = useState(false)
  const [securityError, setSecurityError] = useState<string | null>(null)
  const [sessions, setSessions] = useState<ActiveSessionState[]>([])
  const [sessionsLoading, setSessionsLoading] = useState(false)
  const [sessionsError, setSessionsError] = useState<string | null>(null)
  const [backupCodes, setBackupCodes] = useState<string[]>([])
  const [backupCodesVisible, setBackupCodesVisible] = useState(false)
  const [backupCodesLoading, setBackupCodesLoading] = useState(false)
  const [backupCodesFetched, setBackupCodesFetched] = useState(false)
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
const [showPrimaryDiscordId, setShowPrimaryDiscordId] = useState(false)
const [profileMessage, setProfileMessage] = useState<string | null>(null)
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
const [subscriptionPreview, setSubscriptionPreview] = useState<AccountSubscription | null>(null)
  const subscriptionOwnerName = profileMeta.displayName || profileMeta.username || formData.username || "You"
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
  const otherDeviceCount = currentSessionId
    ? sessions.filter((session) => session.id !== currentSessionId).length
    : Math.max(sessions.length - (sessions.length ? 1 : 0), 0)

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

  const handleSaveContact = useCallback(async () => {
    if (!formData.discordId) return
    setContactSaving(true)
    setContactMessage(null)
    setContactError(null)
    try {
      const response = await fetch("/api/account/contact", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          discordId: formData.discordId,
          phone: formData.phone,
        }),
      })
      if (!response.ok) {
        const payload = await response.json()
        throw new Error(payload.error || "Failed to save contact info")
      }
      setContactMessage("Contact information updated")
    } catch (error) {
      logError("Failed to save contact info", error)
      setContactError(error instanceof Error ? error.message : "Failed to save contact information")
    } finally {
      setContactSaving(false)
    }
  }, [formData.discordId, formData.phone])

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
    setProfileMessage(null)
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
      setProfileMessage("Profile updated successfully.")
    } catch (error) {
      logError("Failed to update profile settings", error)
      setProfileSettingsError(error instanceof Error ? error.message : "Unable to update profile settings.")
    } finally {
      setProfileSettingsSaving(false)
    }
  }, [formData.discordId, profileSettings])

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

  const handleTogglePrimaryDiscordId = useCallback(() => {
    if (!formData.discordId) return
    setShowPrimaryDiscordId((prev) => !prev)
  }, [formData.discordId])

  const handleCopyProfileLink = useCallback(() => {
    if (!profileShareUrl) return
    navigator.clipboard
      ?.writeText(profileShareUrl)
      .then(() => setProfileMessage("Profile link copied to clipboard"))
      .catch(() => setProfileMessage("Unable to copy profile link at the moment."))
  }, [profileShareUrl])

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
    setBillingMessage(null)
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
      setBillingMessage("Billing details saved.")
    } catch (error) {
      logError("Failed to save billing details", error)
      setBillingError("Could not save billing details.")
    } finally {
      setBillingSaving(false)
    }
  }, [formData.discordId, preferences])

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

  const handleNotificationToggle = useCallback(
    async (key: keyof NotificationState, value: boolean) => {
      if (!formData.discordId) return
      setNotifications((prev) => ({ ...prev, [key]: value }))
      setNotificationsSaving(true)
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
      } catch (error) {
        logError("Failed to update notifications", error)
        setNotificationsError("Failed to save notification settings")
      } finally {
        setNotificationsSaving(false)
      }
    },
    [formData.discordId],
  )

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

  const handlePrivacyToggle = useCallback(
    async (key: keyof PrivacyState, value: boolean) => {
      if (!formData.discordId) return
      setPrivacy((prev) => ({ ...prev, [key]: value }))
      setPrivacySaving(true)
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
      } catch (error) {
        logError("Failed to update privacy settings", error)
        // Not stored: show the value that is actually saved again.
        setPrivacy((prev) => ({ ...prev, [key]: !value }))
        setPrivacyError("Failed to save privacy settings")
      } finally {
        setPrivacySaving(false)
      }
    },
    [formData.discordId],
  )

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

  const fetchBackupCodes = useCallback(
    async (discordId: string, token?: string | null) => {
      setBackupCodesLoading(true)
      setBackupCodesError(null)
      try {
        const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {}
        const response = await fetch(`/api/account/security/backup-codes?discordId=${discordId}`, {
          headers,
          cache: "no-store",
          credentials: "include",
        })
        if (!response.ok) {
          const payload = await response.json()
          throw new Error(payload.error || "Failed to load backup codes")
        }
        const data = await response.json()
        setBackupCodes(Array.isArray(data.codes) ? data.codes : [])
        setBackupCodesFetched(true)
      } catch (error) {
        logError("Failed to load backup codes", error)
        setBackupCodesError("Unable to fetch backup codes")
      } finally {
        setBackupCodesLoading(false)
      }
    },
    [],
  )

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

  const handleSecurityUpdate = useCallback(
    async (updates: Partial<typeof SECURITY_DEFAULTS>) => {
      if (!formData.discordId) return
      setSecurity((prev) => ({ ...prev, ...updates }))
      setSecuritySaving(true)
      setSecurityError(null)
      try {
        const response = await fetch("/api/account/security", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            discordId: formData.discordId,
            ...updates,
            lastPasswordChange: updates.lastPasswordChange ?? SECURITY_DEFAULTS.lastPasswordChange,
          }),
        })
        if (!response.ok) {
          const payload = await response.json()
          throw new Error(payload.error || "Failed to update security settings")
        }
      } catch (error) {
        logError("Failed to update security settings", error)
        setSecurityError("Failed to save security settings")
      } finally {
        setSecuritySaving(false)
      }
    },
    [formData.discordId],
  )

  // 2FA on: through setup and a first code. 2FA off: only with a current code (checked on the server).
  const handleTwoFactorToggle = useCallback(
    async (enable: boolean) => {
      if (!formData.discordId) return
      if (enable) {
        appRouter.push(`/two-factor?mode=setup&username=${encodeURIComponent(formData.username || "VectoBeat")}`)
        return
      }
      const code = window.prompt("Enter the current 6-digit code from your authenticator app to turn off 2FA.")
      if (!code) return
      setSecuritySaving(true)
      setSecurityError(null)
      try {
        const response = await fetch("/api/account/security", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ discordId: formData.discordId, twoFactorEnabled: false, code: code.trim() }),
        })
        const payload = await response.json().catch(() => ({}))
        if (!response.ok) {
          throw new Error(payload.error || "Failed to turn off 2FA")
        }
        setSecurity((prev) => ({ ...prev, twoFactorEnabled: false }))
      } catch (error) {
        logError("Failed to turn off 2FA", error)
        setSecurityError(error instanceof Error ? error.message : "Failed to turn off 2FA")
      } finally {
        setSecuritySaving(false)
      }
    },
    [appRouter, formData.discordId, formData.username],
  )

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
      window.location.href = "/"
    } catch (error) {
      logError("Failed to delete account", error)
      setDeleteError(`Your account could not be deleted. Please try again or write to ${PRIVACY_EMAIL}.`)
    } finally {
      setDeletingAccount(false)
    }
  }, [formData.discordId, deleteConfirmText, authToken])

  const handleRevealBackupCodes = useCallback(() => {
    if (!formData.discordId) {
      setBackupCodesError("Unable to reveal backup codes without a valid session.")
      return
    }
    setBackupCodesVisible((prev) => {
      const next = !prev
      if (next && !backupCodesFetched) {
        fetchBackupCodes(formData.discordId, authToken)
      }
      return next
    })
  }, [formData.discordId, authToken, backupCodesFetched, fetchBackupCodes])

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
      setBackupCodesFetched(true)
      setBackupCodesVisible(true)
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
    return (
      <div className="flex min-h-dvh items-center justify-center" role="status">
        <Image src="/3d/record-04.webp" alt="" width={120} height={120} className="backdrop-turn" style={{ animationDuration: "3s" }} priority />
        <span className="sr-only">
          <T>Loading your account...</T>
        </span>
      </div>
    )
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

  return (
    <>
      <PanelShell
        contentId="account-main"
        groups={ACCOUNT_VIEWS}
        active={activeTab}
        onSelect={setActiveTab}
        user={{ name: profileMeta.displayName || profileMeta.username, avatarUrl: profileMeta.avatarUrl }}
        onLogout={handleLogout}
        links={[{ href: "/control-panel", label: "Control Panel", Icon: LayoutDashboard }]}
      >
        <ViewHeader title={tr(current?.label ?? "Account")} intro={ACCOUNT_INTRO[activeTab]} actions={userRole !== "member" && <RoleBadge role={userRole} />} />
        <div className="account-views">
              {/* Profile Tab */}
              {activeTab === "profile" && (
                <div className="space-y-6">
                  <div className="rounded-lg border border-border/50 bg-card p-6 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                    <div className="flex items-center gap-4">
                      <div className="w-20 h-20 rounded-full bg-primary/10 overflow-hidden flex items-center justify-center text-2xl font-semibold text-primary">
                        {profileMeta.avatarUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={profileMeta.avatarUrl}
                            alt={profileMeta.displayName || profileMeta.username}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          (profileMeta.displayName || profileMeta.username || "VB")
                            .slice(0, 2)
                            .toUpperCase()
                        )}
                      </div>
                      <div>
                        <p className="text-sm text-foreground/60"><T>Display name</T></p>
                        <p className="text-2xl font-bold text-foreground">
                          <T>{profileMeta.displayName || profileMeta.username || "Community Member"}</T>
                        </p>
                        <p className="text-sm text-foreground/60"><T>{formData.email || "No email attached"}</T></p>
                      </div>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
                      <button
                        onClick={handleCopyProfileLink}
                        disabled={!profileShareUrl}
                        className="btn btn-sm btn-line flex-1 disabled:opacity-60"
                      >
                        <LinkIcon size={16} />
                        <T>Copy profile link</T>
                      </button>
                      <Link
                        href="/support-desk"
                        className="btn btn-sm btn-flow flex-1"
                      >
                        <T>Contact support</T>
                      </Link>
                    </div>
                  </div>

                  {profileMessage && (
                    <div className="rounded-lg border border-green-500/30 bg-green-500/10 px-4 py-2 text-sm text-green-400">
                      <T>{profileMessage}</T>
                    </div>
                  )}

                  <div className="rounded-lg border border-border/50 bg-card p-6 space-y-4">
                    <div>
                      <h2 className="font-sans tracking-normal text-lg font-semibold"><T>Profile details</T></h2>
                      <p className="text-sm text-foreground/60">
                        <T>Customize the information shown on your public profile at /profile/{profileSettings.handle || profileMeta.username || formData.discordId}</T>
                      </p>
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <label htmlFor="profile-settings-display-name" className="block text-sm font-semibold"><T>Display name</T></label>
                        <input id="profile-settings-display-name"
                          type="text"
                          value={profileSettings.displayName ?? ""}
                          onChange={(e) =>
                            setProfileSettings((prev) => ({ ...prev, displayName: e.target.value }))
                          }
                          disabled={profileSettingsLoading || profileSettingsSaving}
                          className="field disabled:opacity-60"
                          placeholder={tr(profileMeta.displayName || "Community Member")}
                        />
                      </div>
                      <div className="space-y-2">
                        <label htmlFor="profile-settings-headline" className="block text-sm font-semibold"><T>Headline</T></label>
                        <input id="profile-settings-headline"
                          type="text"
                          value={profileSettings.headline ?? ""}
                          onChange={(e) =>
                            setProfileSettings((prev) => ({ ...prev, headline: e.target.value }))
                          }
                          disabled={profileSettingsLoading || profileSettingsSaving}
                          className="field disabled:opacity-60"
                          placeholder={tr("Automation lead @ OrbitLab")}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="profile-settings-bio" className="block text-sm font-semibold"><T>Bio</T></label>
                      <textarea id="profile-settings-bio"
                        value={profileSettings.bio ?? ""}
                        onChange={(e) =>
                          setProfileSettings((prev) => ({ ...prev, bio: e.target.value }))
                        }
                        disabled={profileSettingsLoading || profileSettingsSaving}
                        className="field disabled:opacity-60 min-h-[140px]"
                        placeholder={tr("Share what you build with VectoBeat.")}
                      />
                    </div>
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-2">
                        <label htmlFor="profile-settings-location" className="block text-sm font-semibold"><T>Location</T></label>
                        <input id="profile-settings-location"
                          type="text"
                          value={profileSettings.location ?? ""}
                          onChange={(e) =>
                            setProfileSettings((prev) => ({ ...prev, location: e.target.value }))
                          }
                          disabled={profileSettingsLoading || profileSettingsSaving}
                          className="field disabled:opacity-60"
                          placeholder={tr("Berlin, Germany")}
                        />
                      </div>
                      <div className="space-y-2">
                        <label htmlFor="profile-settings-website" className="block text-sm font-semibold"><T>Website</T></label>
                        <input id="profile-settings-website"
                          type="text"
                          value={profileSettings.website ?? ""}
                          onChange={(e) =>
                            setProfileSettings((prev) => ({ ...prev, website: e.target.value }))
                          }
                          disabled={profileSettingsLoading || profileSettingsSaving}
                          className="field disabled:opacity-60"
                          placeholder="https://vectobeat.uplytech.de"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="profile-settings-handle" className="block text-sm font-semibold"><T>Profile handle</T></label>
                      <div className="flex items-center gap-3">
                        <span className="text-sm text-foreground/60"><T>/profile/</T></span>
                        <input id="profile-settings-handle"
                          type="text"
                          value={profileSettings.handle ?? ""}
                          onChange={(e) => {
                            const sanitized = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 32)
                            setProfileSettings((prev) => ({
                              ...prev,
                              handle: sanitized,
                            }))
                          }}
                          disabled={profileSettingsLoading || profileSettingsSaving}
                          className="field flex-1 disabled:opacity-60"
                          placeholder={profileMeta.username || formData.discordId}
                        />
                      </div>
                      <p className="text-sm text-foreground/60"><T>Only lowercase letters, numbers, and hyphens are allowed.</T></p>
                    </div>
                    {profileSettingsError && (
                      <p role="alert" className="text-sm text-destructive"><T>{profileSettingsError}</T></p>
                    )}
                    <button
                      onClick={handleSaveProfileSettings}
                      disabled={profileSettingsSaving || profileSettingsLoading}
                      className="btn btn-sm btn-flow disabled:opacity-60"
                    >
                      <T>{profileSettingsSaving ? "Saving…" : "Save profile"}</T>
                    </button>
                  </div>

                  <div className="rounded-lg border border-border/50 bg-card p-6 space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <h2 className="font-sans tracking-normal text-lg font-semibold"><T>Server overview</T></h2>
                        <p className="text-sm text-foreground/60">
                          <T>Live counts sourced directly from your Discord session and billing records.</T>
                        </p>
                      </div>
                      <Link
                        href="/control-panel"
                        className="btn btn-sm btn-line"
                      >
                        <T>Open Control Panel</T>
                      </Link>
                    </div>
                    <div className="grid gap-4 md:grid-cols-3">
                      {[
                        { label: "Total servers", value: guildMetrics.membershipCount },
                        { label: "Admin servers", value: guildMetrics.adminGuildCount },
                        { label: "Bot installations", value: guildMetrics.botGuildCount },
                      ].map((stat) => (
                        <div key={stat.label} className="rounded-lg border border-border/50 bg-card p-4 text-center">
                          <p className="text-sm text-foreground/60 font-medium"><T>{stat.label}</T></p>
                          <p className="text-3xl font-bold text-foreground mt-2">{stat.value}</p>
                        </div>
                      ))}
                    </div>
                    <p className="text-sm text-foreground/60">
                      <T>Data refreshes whenever you sign in or reload this page. Invite the bot to additional servers from the control
                      panel for immediate tracking.</T>
                    </p>
                  </div>

                  <div className="rounded-lg border border-border/50 bg-card p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="font-sans tracking-normal text-lg font-semibold"><T>Visibility</T></h2>
                        <p className="text-sm text-foreground/60">
                          <T>Control how other community members can discover your VectoBeat profile.</T>
                        </p>
                      </div>
                    </div>
                    <label className="flex items-start gap-3 p-3 rounded-lg bg-background border border-border/40 hover:bg-card transition-colors">
                      <input
                        type="checkbox"
                        className="mt-1 w-5 h-5 rounded cursor-pointer"
                        checked={privacy.profilePublic}
                        onChange={(e) => handlePrivacyToggle("profilePublic", e.target.checked)}
                      />
                      <div>
                        <p className="font-semibold"><T>Public profile</T></p>
                        <p className="text-sm text-foreground/70">
                          <T>Allow others to view your VectoBeat profile via shareable link.</T>
                        </p>
                      </div>
                    </label>
                    <label className="flex items-start gap-3 p-3 rounded-lg bg-background border border-border/40 hover:bg-card transition-colors">
                      <input
                        type="checkbox"
                        className="mt-1 w-5 h-5 rounded cursor-pointer"
                        checked={privacy.searchVisibility}
                        onChange={(e) => handlePrivacyToggle("searchVisibility", e.target.checked)}
                      />
                      <div>
                        <p className="font-semibold"><T>Search visibility</T></p>
                        <p className="text-sm text-foreground/70"><T>Show up in community search and leaderboards.</T></p>
                      </div>
                    </label>
                  </div>

                </div>
              )}

              {/* Settings Tab */}
              {activeTab === "settings" && (
                <div className="space-y-6">
                  <div className="rounded-lg border border-border/50 bg-card p-6 space-y-6">
                    <div>
                      <h2 className="text-2xl font-bold mb-2"><T>Preferences</T></h2>
                      <p className="text-sm text-foreground/60">
                        <T>Update the information VectoBeat uses to reach you outside of Discord.</T>
                      </p>
                    </div>
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <label htmlFor="form-data-email" className="block text-sm font-semibold mb-1"><T>Email address</T></label>
                        <input id="form-data-email"
                          type="email"
                          value={formData.email ?? ""}
                          disabled
                          className="w-full px-4 py-2 rounded-lg bg-background border border-border/50 opacity-60 cursor-not-allowed text-sm"
                        />
                        <p className="text-sm text-foreground/60"><T>Synced automatically from Discord OAuth.</T></p>
                      </div>
                      <div className="space-y-2">
                        <label htmlFor="form-data-phone" className="block text-sm font-semibold mb-1"><T>Phone number</T></label>
                        <input id="form-data-phone"
                          type="tel"
                          value={formData.phone ?? ""}
                          onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                          className="field"
                          placeholder="+49 160 00000000"
                        />
                        <p className="text-sm text-foreground/60">
                          <T>Optional. Helps us send SMS alerts if you enable them.</T>
                        </p>
                        {contactError && <p role="alert" className="text-sm text-destructive"><T>{contactError}</T></p>}
                        {contactMessage && <p role="status" className="text-sm text-green-400"><T>{contactMessage}</T></p>}
                        <button
                          onClick={handleSaveContact}
                          disabled={contactSaving || contactLoading}
                          className="btn btn-sm btn-flow disabled:opacity-60"
                        >
                          <T>{contactSaving ? "Saving…" : "Save phone"}</T>
                        </button>
                      </div>

                      <div className="grid md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label htmlFor="preferences-full-name" className="block text-sm font-semibold mb-1"><T>Full name</T></label>
                          <input id="preferences-full-name"
                            type="text"
                            value={preferences.fullName ?? ""}
                            onChange={(e) => setPreferences((prev) => ({ ...prev, fullName: e.target.value }))}
                            className="field"
                            placeholder={tr("Jane Doe")}
                          />
                        </div>
                        <div className="space-y-2">
                          <label htmlFor="preferences-birth-date" className="block text-sm font-semibold mb-1"><T>Birthday</T></label>
                          <div className="flex gap-2">
                            <input id="preferences-birth-date"
                              type="date"
                              value={preferences.birthDate || ""}
                              onChange={(e) => setPreferences((prev) => ({ ...prev, birthDate: e.target.value }))}
                              className="field"
                            />
                            <input aria-label={tr("Birthday")}
                              type="text"
                              inputMode="numeric"
                              pattern="\d{4}-\d{2}-\d{2}"
                              placeholder={tr("YYYY-MM-DD")}
                              value={preferences.birthDate || ""}
                              onChange={(e) => setPreferences((prev) => ({ ...prev, birthDate: e.target.value }))}
                              className="field w-36"
                            />
                          </div>
                          <p className="text-sm text-foreground/60"><T>Pick a date or type it manually (YYYY-MM-DD).</T></p>
                        </div>
                        <div className="space-y-2">
                          <label htmlFor="preferences-address-country" className="block text-sm font-semibold mb-1"><T>Country</T></label>
                          <input id="preferences-address-country"
                            type="text"
                            value={preferences.addressCountry ?? ""}
                            onChange={(e) => setPreferences((prev) => ({ ...prev, addressCountry: e.target.value }))}
                            className="field"
                            placeholder={tr("Germany")}
                          />
                        </div>
                        <div className="space-y-2">
                          <label htmlFor="preferences-address-state" className="block text-sm font-semibold mb-1"><T>State / region</T></label>
                          <input id="preferences-address-state"
                            type="text"
                            value={preferences.addressState ?? ""}
                            onChange={(e) => setPreferences((prev) => ({ ...prev, addressState: e.target.value }))}
                            className="field"
                            placeholder={tr("Schleswig-Holstein")}
                          />
                        </div>
                        <div className="space-y-2">
                          <label htmlFor="preferences-address-city" className="block text-sm font-semibold mb-1"><T>City</T></label>
                          <input id="preferences-address-city"
                            type="text"
                            value={preferences.addressCity ?? ""}
                            onChange={(e) => setPreferences((prev) => ({ ...prev, addressCity: e.target.value }))}
                            className="field"
                            placeholder={tr("Musterstadt")}
                          />
                        </div>
                        <div className="space-y-2">
                          <label htmlFor="preferences-address-street" className="block text-sm font-semibold mb-1"><T>Street</T></label>
                          <input id="preferences-address-street"
                            type="text"
                            value={preferences.addressStreet ?? ""}
                            onChange={(e) => setPreferences((prev) => ({ ...prev, addressStreet: e.target.value }))}
                            className="field"
                            placeholder={tr("Musterstraße")}
                          />
                        </div>
                        <div className="space-y-2">
                          <label htmlFor="preferences-address-house-number" className="block text-sm font-semibold mb-1"><T>House number</T></label>
                          <input id="preferences-address-house-number"
                            type="text"
                            value={preferences.addressHouseNumber ?? ""}
                            onChange={(e) => setPreferences((prev) => ({ ...prev, addressHouseNumber: e.target.value }))}
                            className="field"
                            placeholder="15"
                          />
                        </div>
                        <div className="space-y-2">
                          <label htmlFor="preferences-address-postal-code" className="block text-sm font-semibold mb-1"><T>Postal code</T></label>
                          <input id="preferences-address-postal-code"
                            type="text"
                            value={preferences.addressPostalCode ?? ""}
                            onChange={(e) => setPreferences((prev) => ({ ...prev, addressPostalCode: e.target.value }))}
                            className="field"
                            placeholder="25524"
                          />
                        </div>
                      </div>
                      {billingError && <p role="alert" className="text-sm text-destructive"><T>{billingError}</T></p>}
                      {billingMessage && <p role="status" className="text-sm text-green-400"><T>{billingMessage}</T></p>}
                      <button
                        onClick={handleBillingPreferenceSave}
                        disabled={billingSaving}
                        className="btn btn-sm btn-flow disabled:opacity-60"
                      >
                        <T>{billingSaving ? "Saving…" : "Save billing details"}</T>
                      </button>
                    </div>
                  </div>

                  <div className="rounded-lg border border-border/50 bg-card p-6 space-y-4">
                    <div>
                      <h2 className="font-sans tracking-normal text-lg font-semibold"><T>Language</T></h2>
                      <p className="text-sm text-foreground/60">
                        <T>Pick the language you prefer across the dashboard and public profile.</T>
                      </p>
                    </div>
                    <div className="space-y-2">
                      <label htmlFor="preferences-preferred-language" className="block text-sm font-semibold mb-1"><T>Language</T></label>
                      <select id="preferences-preferred-language"
                        value={preferences.preferredLanguage || uiLanguage}
                        onChange={(e) => handleLanguageChange(e.target.value)}
                        disabled={languageSaving}
                        className="field"
                      >
                        {LANGUAGE_CODES.map((code) => <option key={code} value={code}>{LANGUAGES[code].name}</option>)}
                      </select>
                      {languageError && <p role="alert" className="text-sm text-destructive"><T>{languageError}</T></p>}
                      {languageSaving && <p className="text-sm text-foreground/60"><T>Saving…</T></p>}
                    </div>
                  </div>
                </div>
              )}

              {/* Subscriptions Tab */}
              {activeTab === "subscriptions" && (
                <div className="space-y-6">
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div>
                      <h2 className="text-2xl font-bold"><T>Billing & plans</T></h2>
                      <p className="text-foreground/60 text-sm">
                        <T>Every server currently assigned to a paid VectoBeat plan.</T>
                      </p>
                    </div>
                    <Link
                      href="/pricing"
                      className="btn btn-sm btn-line"
                    >
                      <T>Upgrade / add plan</T>
                    </Link>
                  </div>

                  {subscriptionsError && (
                    <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                      <T>{subscriptionsError}</T>
                    </div>
                  )}

                  {subscriptionsLoading ? (
                    <div className="py-12 text-center text-foreground/60 text-sm"><T>Loading subscriptions…</T></div>
                  ) : subscriptions.length > 0 ? (
                    <div className="space-y-4">
                      {subscriptions.map((sub) => {
                        const periodStart = new Date(sub.currentPeriodStart)
                        const periodEnd = new Date(sub.currentPeriodEnd)
                        const periodStartLabel = periodStart.toLocaleDateString()
                        const periodEndLabel = periodEnd.toLocaleDateString()
                        const showRenewButton = shouldShowRenewalPrompt(sub)
                        return (
                          <div
                            key={sub.id}
                            className="rounded-lg border border-border/50 bg-card p-6 hover:bg-card transition-colors"
                          >
                          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 mb-4">
                            <div>
                              <div className="flex items-center gap-3 mb-2">
                                <h2 className="font-sans tracking-normal text-lg font-semibold capitalize"><T>{sub.tier} plan</T></h2>
                                <span
                                  className={`inline-flex px-3 py-1 rounded-full text-sm font-semibold border ${getTierBadgeColor(sub.tier)}`}
                                >
                                  {sub.tier}
                                </span>
                                <span
                                  className={`inline-flex px-3 py-1 rounded-full text-sm font-semibold ${getStatusBadgeColor(sub.status)}`}
                                >
                                  <T>{sub.status}</T>
                                </span>
                              </div>
                          <p className="text-sm text-foreground/70">
                            <T>Server:</T> <span className="font-semibold">{sub.name}</span> ({sub.discordServerId})
                          </p>
                          <p className="text-sm text-foreground/60"><T>Owner: {subscriptionOwnerName}</T></p>
                        </div>
                            <div className="text-right">
                              <p className="text-2xl font-bold">${sub.pricePerMonth.toFixed(2)}</p>
                              <p className="text-sm text-foreground/60"><T>per month</T></p>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-border/30 pt-4 mb-6 text-sm">
                            <div>
                              <p className="text-foreground/60"><T>Billing window</T></p>
                              <p className="font-semibold">
                                <T>{periodStartLabel} – {periodEndLabel}</T>
                              </p>
                            </div>
                            <div>
                              <p className="text-foreground/60"><T>Stripe subscription ID</T></p>
                              <p className="font-semibold">{sub.id}</p>
                            </div>
                          </div>

                          <div className="flex flex-col sm:flex-row gap-3">
                            <button
                              type="button"
                              onClick={() => setSubscriptionPreview(sub)}
                              className="btn btn-sm btn-line"
                            >
                              <T>View details</T>
                            </button>
                            <Link
                              href={buildGuildManageHref(sub.discordServerId)}
                              className="btn btn-sm btn-flow flex-1"
                            >
                              <T>Manage in Control Panel</T>
                            </Link>
                            <a
                              href={
                                sub.id
                                  ? `/api/billing/invoice?subscriptionId=${encodeURIComponent(sub.id)}`
                                  : "#"
                              }
                              className="btn btn-sm btn-line"
                            >
                              <T>PDF invoice</T>
                            </a>
                            {showRenewButton && (
                              <button
                                type="button"
                                onClick={() => handleSubscriptionPayment(sub)}
                                disabled={renewingSubscriptionId === sub.id}
                                className="btn btn-sm btn-line flex-1 disabled:opacity-60"
                              >
                                <T>{renewingSubscriptionId === sub.id ? "Opening…" : "Pay membership"}</T>
                              </button>
                            )}
                            <Link
                              href="/support-desk"
                              className="btn btn-sm btn-line"
                            >
                              <T>Contact support</T>
                            </Link>
                          </div>
                          <p className="text-sm text-foreground/60 mt-4">
                            <T>{showRenewButton
                              ? `Pay before ${periodEndLabel} to keep this plan active. Otherwise it will automatically end on the final day if no payment is made.`
                              : `If you skip payment, this membership automatically expires on ${periodEndLabel}.`}</T>
                          </p>
                        </div>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="text-center py-12 rounded-lg border border-border/50 bg-card">
                      <p className="text-foreground/70 mb-4"><T>You don’t have an active plan yet.</T></p>
                      <Link
                        href="/pricing"
                        className="btn btn-sm btn-flow"
                      >
                        <T>View plans</T>
                      </Link>
                    </div>
                  )}
                </div>
              )}

              {/* Security Tab */}
              {activeTab === "security" && (
                <div className="space-y-6">
                  <div className="rounded-lg border border-border/50 bg-card p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-2xl font-bold"><T>Security settings</T></h2>
                      {securitySaving && <span className="text-sm text-foreground/60"><T>Saving...</T></span>}
                    </div>
                    {securityError && <p role="alert" className="text-sm text-destructive mb-3"><T>{securityError}</T></p>}

                    {securityLoading ? (
                      <p className="text-sm text-foreground/60"><T>Loading security data...</T></p>
                    ) : (
                      <div className="space-y-4">
                        <label className="p-4 bg-background rounded-lg flex items-center gap-4 cursor-pointer hover:bg-card transition-colors">
                          <input
                            type="checkbox"
                            className="w-5 h-5 rounded cursor-pointer"
                            checked={security.twoFactorEnabled}
                            onChange={(e) => void handleTwoFactorToggle(e.target.checked)}
                          />
                          <div className="flex-1">
                            <p className="font-semibold"><T>Two-factor authentication</T></p>
                            <p className="text-sm text-foreground/70">
                              <T>Protect your account with rotating 6-digit codes. Click &ldquo;Set Up 2FA&rdquo; to scan the QR code
                              and enter the generated passcode on the next screen.</T>
                            </p>
                            {security.twoFactorSetupRequired && !security.twoFactorEnabled && (
                              <p className="mt-2 text-sm text-destructive">
                                <T>Your 2FA was switched off because its setup was incomplete. Set it up again to protect your account.</T>
                              </p>
                            )}
                          </div>
                          <button
                            onClick={() =>
                              appRouter.push(`/two-factor?mode=setup&username=${encodeURIComponent(formData.username || "VectoBeat")}`)
                            }
                            className="px-4 py-2 border border-border/50 rounded-lg hover:bg-card transition-colors"
                          >
                            <T>Set up 2FA</T>
                          </button>
                        </label>

                        <label className="p-4 bg-background rounded-lg flex items-center gap-4 cursor-pointer hover:bg-card transition-colors">
                          <input
                            type="checkbox"
                            className="w-5 h-5 rounded cursor-pointer"
                            checked={security.loginAlerts}
                            onChange={(e) => handleSecurityUpdate({ loginAlerts: e.target.checked })}
                          />
                          <div className="flex-1">
                            <p className="font-semibold"><T>Login alerts</T></p>
                            <p className="text-sm text-foreground/70">
                              <T>Receive instant alerts via email/Discord whenever a new device signs in.</T>
                            </p>
                          </div>
                        </label>

                        <div className="p-4 bg-background rounded-lg space-y-3">
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div>
                              <p className="font-semibold"><T>Backup codes</T></p>
                              <p className="text-sm text-foreground/70">
                                <T>{security.backupCodesRemaining} codes available for offline recovery.</T>
                              </p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <button
                                onClick={handleRevealBackupCodes}
                                className="btn btn-sm btn-line"
                              >
                                <T>{backupCodesVisible ? "Hide codes" : "Reveal codes"}</T>
                              </button>
                              <button
                                onClick={handleRegenerateBackupCodes}
                                disabled={backupCodesLoading}
                                className="btn btn-sm btn-line disabled:opacity-60"
                              >
                                <T>{backupCodesLoading ? "Regenerating..." : "Regenerate"}</T>
                              </button>
                              <button
                                onClick={handleDownloadBackupCodes}
                                disabled={!backupCodes.length}
                                className="btn btn-sm btn-line disabled:opacity-60"
                              >
                                <T>Download</T>
                              </button>
                            </div>
                          </div>
                          {backupCodesError && <p role="alert" className="text-sm text-destructive"><T>{backupCodesError}</T></p>}
                          {backupCodesVisible && (
                            <div className="grid sm:grid-cols-2 gap-2">
                              {backupCodes.length > 0 ? (
                                backupCodes.map((code) => (
                                  <code
                                    key={code}
                                    className="px-3 py-2 rounded-lg bg-background border border-border/50 text-sm text-center tracking-widest"
                                  >
                                    {code}
                                  </code>
                                ))
                              ) : (
                                <p className="text-sm text-foreground/60">
                                  <T>{backupCodesLoading
                                    ? "Loading codes..."
                                    : security.backupCodesRemaining > 0
                                      ? "Backup codes are shown only once, right after you generate them. Regenerate to get a new set."
                                      : "No backup codes available yet."}</T>
                                </p>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="p-4 bg-background rounded-lg space-y-3">
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div>
                              <p className="font-semibold"><T>Active sessions</T></p>
                              <p className="text-sm text-foreground/70">
                                <T>{sessions.length === 1 ? "Signed in on this device only." : `Signed in on ${sessions.length} devices.`}</T>
                              </p>
                            </div>
                            <button
                              onClick={() => formData.discordId && authToken && fetchSessions(formData.discordId, authToken)}
                              className="btn btn-sm btn-line"
                            >
                              <T>Refresh</T>
                            </button>
                          </div>
                          {sessionsError && <p role="alert" className="text-sm text-destructive"><T>{sessionsError}</T></p>}
                          {sessionsLoading ? (
                            <p className="text-sm text-foreground/60"><T>Loading sessions...</T></p>
                          ) : sessions.length ? (
                            <div className="space-y-3">
                              {sessions.map((session) => {
                                const parseUA = (ua: string | null) => {
                                  if (!ua) return { device: "Unknown Device", browser: "Unknown Browser" }
                                  const browser = ua.includes("Firefox")
                                    ? "Firefox"
                                    : ua.includes("Chrome")
                                      ? "Chrome"
                                      : ua.includes("Safari")
                                        ? "Safari"
                                        : ua.includes("Edge")
                                          ? "Edge"
                                          : "Browser"
                                  const device = ua.includes("Mobi") ? "Mobile" : "Desktop"
                                  const os = ua.includes("Windows")
                                    ? "Windows"
                                    : ua.includes("Mac")
                                      ? "macOS"
                                      : ua.includes("Linux")
                                        ? "Linux"
                                        : ua.includes("Android")
                                          ? "Android"
                                          : ua.includes("iPhone")
                                            ? "iOS"
                                            : ""
                                  return { device: os ? `${device} (${os})` : device, browser }
                                }
                                const { device, browser } = parseUA(session.userAgent)
                                const isCurrent = session.id === currentSessionId

                                return (
                                  <div
                                    key={session.id}
                                    className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border rounded-lg p-4 transition-all ${
                                      isCurrent
                                        ? "border-primary/50 bg-primary/5 shadow-sm"
                                        : "border-border/40 bg-background/50"
                                    }`}
                                  >
                                    <div className="flex items-start gap-4">
                                      <div
                                        className={`mt-1 p-2 rounded-lg ${
                                          isCurrent ? "bg-primary/20 text-primary" : "bg-card/50 text-foreground/60"
                                        }`}
                                      >
                                        {device.includes("Mobile") || device.includes("iOS") || device.includes("Android") ? (
                                          <Smartphone size={24} />
                                        ) : (
                                          <Monitor size={24} />
                                        )}
                                      </div>
                                      <div className="space-y-1">
                                        <div className="flex items-center gap-2">
                                          <p className="font-bold text-foreground">
                                            <T>{browser} on {device}</T>
                                          </p>
                                          {isCurrent && (
                                            <span className="px-2 py-0.5 rounded-full bg-primary/20 text-primary text-sm font-bold">
                                              <T>Current</T>
                                            </span>
                                          )}
                                        </div>
                                        <div className="flex flex-col gap-1">
                                          <div className="flex items-center gap-1.5 text-sm text-foreground/60">
                                            <MapPin size={12} className="shrink-0" />
                                            <span>
                                              <T>{session.location || "Unknown Location"} • {session.ipAddress || "No IP logged"}</T>
                                            </span>
                                          </div>
                                          <div className="flex items-center gap-1.5 text-sm text-foreground/60">
                                            <Clock size={12} className="shrink-0" />
                                            <span>
                                              <T>Accessed: {new Date(session.lastActive).toLocaleString()}</T>
                                            </span>
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                    <button
                                      onClick={() => handleSessionRevoke(session.id)}
                                      className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                                        isCurrent
                                          ? "text-destructive hover:bg-destructive/10 border border-destructive/20"
                                          : "text-foreground/70 hover:text-foreground border border-border/50 hover:bg-card/50"
                                      }`}
                                    >
                                      <T>{isCurrent ? "Log out" : "Revoke session"}</T>
                                    </button>
                                  </div>
                                )
                              })}
                            </div>
                          ) : (
                            <p className="text-sm text-foreground/60"><T>No other devices are currently signed in.</T></p>
                          )}
                        </div>
                        <AccountLoginEvents discordId={formData.discordId} authToken={authToken} />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Notifications Tab */}
              {activeTab === "notifications" && (
                <div className="space-y-6">
                  <div className="rounded-lg border border-border/50 bg-card p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-2xl font-bold"><T>Notification preferences</T></h2>
                      {notificationsSaving && <span className="text-sm text-foreground/60"><T>Saving...</T></span>}
                    </div>
                    {notificationsError && <p role="alert" className="text-sm text-destructive mb-3"><T>{notificationsError}</T></p>}

                    {notificationsLoading ? (
                      <p className="text-sm text-foreground/60"><T>Loading notifications...</T></p>
                    ) : (
                      <div className="space-y-4">
                        {(
                          [
                            {
                              key: "maintenanceAlerts",
                              title: "Maintenance alerts",
                              description: "Free vServer maintenance windows & updates",
                          },
                          {
                            key: "downtimeAlerts",
                            title: "Downtime alerts",
                            description: "Outage notifications & recovery status",
                          },
                          {
                            key: "releaseNotes",
                            title: "Release notes",
                            description: "New VectoBeat features and bug fixes",
                          },
                          {
                            key: "securityNotifications",
                            title: "Security bulletins",
                            description: "Critical fixes and account security reminders",
                          },
                          {
                            key: "betaProgram",
                            title: "Beta program",
                            description: "Invitations to beta builds and testing waves",
                          },
                            {
                              key: "communityEvents",
                              title: "Community events",
                              description: "Workshops, tournaments, and AMAs",
                            },
                          ] as { key: keyof NotificationState; title: string; description: string }[]
                        ).map((item) => (
                          <label
                            key={item.key}
                            className="p-4 bg-background rounded-lg flex items-center gap-4 cursor-pointer hover:bg-card transition-colors"
                          >
                            <input
                              type="checkbox"
                              className="w-5 h-5 rounded cursor-pointer"
                              checked={notifications[item.key]}
                              onChange={(e) => handleNotificationToggle(item.key, e.target.checked)}
                            />
                            <div className="flex-1">
                              <p className="font-semibold"><T>{item.title}</T></p>
                              <p className="text-sm text-foreground/70"><T>{item.description}</T></p>
                            </div>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Privacy Tab */}
              {activeTab === "privacy" && (
                <div className="space-y-6">
                  <div className="rounded-lg border border-border/50 bg-card p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-2xl font-bold"><T>Privacy settings</T></h2>
                      {privacySaving && <span className="text-sm text-foreground/60"><T>Saving...</T></span>}
                    </div>
                    {privacyError && <p role="alert" className="text-sm text-destructive mb-3"><T>{privacyError}</T></p>}

                    {privacyLoading ? (
                      <p className="text-sm text-foreground/60"><T>Loading privacy settings...</T></p>
                    ) : (
                      <div className="space-y-4">
                        <label className="p-4 bg-background rounded-lg flex items-center gap-4 cursor-pointer hover:bg-card transition-colors">
                          <input
                            type="checkbox"
                            className="w-5 h-5 rounded cursor-pointer"
                            checked={privacy.profilePublic}
                            onChange={(e) => handlePrivacyToggle("profilePublic", e.target.checked)}
                          />
                          <div className="flex-1">
                            <p className="font-semibold"><T>Public profile</T></p>
                            <p className="text-sm text-foreground/70"><T>Allow others to see your public stats</T></p>
                          </div>
                        </label>

                        <label className="p-4 bg-background rounded-lg flex items-center gap-4 cursor-pointer hover:bg-card transition-colors">
                          <input
                            type="checkbox"
                            className="w-5 h-5 rounded cursor-pointer"
                            checked={privacy.searchVisibility}
                            onChange={(e) => handlePrivacyToggle("searchVisibility", e.target.checked)}
                          />
                          <div className="flex-1">
                            <p className="font-semibold"><T>Search visibility</T></p>
                            <p className="text-sm text-foreground/70"><T>Make your server discoverable</T></p>
                          </div>
                        </label>

                        <label className="p-4 bg-background rounded-lg flex items-center gap-4 cursor-pointer hover:bg-card transition-colors">
                          <input
                            type="checkbox"
                            className="w-5 h-5 rounded cursor-pointer"
                            checked={privacy.analyticsOptIn}
                            onChange={(e) => handlePrivacyToggle("analyticsOptIn", e.target.checked)}
                          />
                          <div className="flex-1">
                            <p className="font-semibold"><T>Audience measurement</T></p>
                            <p className="text-sm text-foreground/70"><T>Count page views on our own server. Instead of your IP address we store a pseudonymous value. No third parties.</T></p>
                          </div>
                        </label>

                        <div className="pt-4 border-t border-border/30 space-y-2">
                          <p className="text-sm text-foreground/60"><T>Data & privacy</T></p>
                          <button
                            onClick={() => void handleDownloadData("pdf")}
                            disabled={downloadingData}
                            className="w-full px-4 py-3 border border-border/50 rounded-lg hover:bg-card transition-colors text-left disabled:opacity-60"
                          >
                            <T>{downloadingData ? "Preparing export..." : "Download my data (PDF)"}</T>
                          </button>
                          <button
                            onClick={() => void handleDownloadData("json")}
                            disabled={downloadingData}
                            className="w-full px-4 py-3 border border-border/50 rounded-lg hover:bg-card transition-colors text-left disabled:opacity-60"
                          >
                            <T>Download my data (JSON, machine-readable)</T>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteOpen((open) => !open)
                              setDeleteError(null)
                            }}
                            aria-expanded={deleteOpen}
                            aria-controls="account-delete-panel"
                            className="w-full px-4 py-3 border border-red-500/30 text-destructive rounded-lg hover:bg-red-500/10 transition-colors text-left"
                          >
                            <T>Delete my account</T>
                          </button>
                          {deleteOpen && (
                            <div id="account-delete-panel" className="rounded-lg border border-red-500/30 bg-red-500/5 p-5 space-y-4">
                              <p className="text-foreground/80">
                                <T>This deletes your profile, settings, sessions, linked accounts, blog comments, forum posts and newsletter sign-ups under your contact or Discord email. Forum threads that others replied to stay without your name.</T>
                              </p>
                              <p className="text-foreground/80">
                                <T>Contract data and invoices are kept for the legal retention periods, support tickets and moderation records until their deletion periods (see the privacy policy). Cancel a running paid plan first.</T>
                              </p>
                              <label htmlFor="account-delete-confirm" className="grid gap-1.5 font-medium">
                                <T>Type DELETE to confirm</T>
                                <input
                                  id="account-delete-confirm"
                                  type="text"
                                  autoComplete="off"
                                  value={deleteConfirmText}
                                  onChange={(event) => setDeleteConfirmText(event.target.value)}
                                  className="field"
                                />
                              </label>
                              {deleteError && (
                                <p className="font-medium text-destructive" role="alert">
                                  <T>{deleteError}</T>
                                </p>
                              )}
                              <button
                                type="button"
                                onClick={() => void handleDeleteAccount()}
                                disabled={deleteConfirmText !== "DELETE" || deletingAccount}
                                className="btn w-full bg-red-600 text-white hover:bg-red-700 disabled:opacity-50"
                              >
                                <T>{deletingAccount ? "Deleting..." : "Delete my account permanently"}</T>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Linked Accounts Tab */}
              {activeTab === "linked" && (
                <div className="space-y-6">
                  <div className="rounded-lg border border-border/50 bg-card p-6 space-y-4">
                    <h2 className="text-2xl font-bold"><T>Primary Discord account</T></h2>
                    <div className="grid sm:grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-foreground/60"><T>Email</T></p>
                        <p className="font-semibold text-foreground"><T>{formData.email || "Not provided"}</T></p>
                      </div>
                      <div>
                        <p className="text-foreground/60"><T>Phone</T></p>
                        <p className="font-semibold text-foreground"><T>{formData.phone || "Not provided"}</T></p>
                      </div>
                      <div className="sm:col-span-2">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-foreground/60"><T>Discord user ID</T></p>
                            <p className="font-semibold text-foreground">
                              <T>{showPrimaryDiscordId && formData.discordId
                                ? formData.discordId
                                : maskDiscordId(formData.discordId ?? "") || "Not provided"}</T>
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={handleTogglePrimaryDiscordId}
                            disabled={!formData.discordId}
                            className="min-h-6 text-sm text-primary hover:text-primary/80 transition-colors"
                          >
                            <T>{showPrimaryDiscordId ? "Hide" : "Reveal"}</T>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg border border-border/50 bg-card p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-2xl font-bold"><T>Additional linked accounts</T></h2>
                        <p className="text-sm text-foreground/70">
                          <T>Connect creator profiles, social platforms, and tooling accounts so teammates and communities can verify it&rsquo;s really you.</T>
                        </p>
                      </div>
                      {linkedAccountSaving && <span className="text-sm text-foreground/60"><T>Saving...</T></span>}
                    </div>
                    {linkedAccountsError && <p role="alert" className="text-sm text-destructive"><T>{linkedAccountsError}</T></p>}
                    {linkedAccountsLoading ? (
                      <p className="text-sm text-foreground/60"><T>Loading linked accounts...</T></p>
                    ) : linkedAccounts.length ? (
                      <div className="space-y-3">
                        {linkedAccounts.map((account) => {
                          const providerMeta =
                            LINKED_ACCOUNT_PROVIDERS.find((provider) => provider.value === account.provider) ?? null
                          const ProviderIcon = providerMeta?.icon ?? LinkIcon
                          const providerLabel = providerMeta?.label ?? formatProviderLabel(account.provider)
                          const isUrlHandle = /^https?:\/\//i.test(account.handle)
                          return (
                            <div
                              key={account.id}
                              className="flex items-center justify-between gap-3 border border-border/40 rounded-lg p-3"
                            >
                              <div>
                                <div className="flex items-center gap-2 mb-1">
                                  <ProviderIcon className="w-4 h-4 text-primary" />
                                  <p className="font-semibold"><T>{providerLabel}</T></p>
                                </div>
                                {isUrlHandle ? (
                                  <a
                                    href={account.handle}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-sm text-primary hover:underline break-all"
                                  >
                                    {account.handle}
                                  </a>
                                ) : (
                                  <p className="text-sm text-foreground/60 break-all">@{account.handle}</p>
                                )}
                                <p className="text-sm text-foreground/60">
                                  <T>Linked {new Date(account.createdAt).toLocaleDateString()}</T>
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleRemoveLinkedAccount(account.id)}
                                className="border border-destructive/40 text-destructive hover:bg-destructive/10 px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                              >
                                <T>Remove</T>
                              </button>
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <p className="text-sm text-foreground/60"><T>No additional accounts linked yet.</T></p>
                    )}

                    <form onSubmit={handleAddLinkedAccount} className="grid gap-3 md:grid-cols-[1fr_2fr_auto]">
                      <div className="space-y-1">
                        <select aria-label={text({ en: "Service", de: "Dienst" })}
                          value={linkedAccountForm.provider}
                          onChange={(event) =>
                            setLinkedAccountForm((prev) => ({ ...prev, provider: event.target.value }))
                          }
                          className="field"
                        >
                          {LINKED_ACCOUNT_PROVIDERS.map((provider) => (
                            <option key={provider.value} value={provider.value}>
                              {tr(provider.label)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <input aria-label={tr("Profile URL or handle")}
                          type="text"
                          value={linkedAccountForm.handle}
                          onChange={(event) =>
                            setLinkedAccountForm((prev) => ({ ...prev, handle: event.target.value }))
                          }
                          placeholder={tr(activeLinkedProvider?.placeholder ?? "Profile URL or handle")}
                          className="field"
                        />
                        {activeLinkedProvider?.helper && (
                          <p className="text-sm text-foreground/60"><T>{activeLinkedProvider.helper}</T></p>
                        )}
                      </div>
                      <button
                        type="submit"
                        disabled={linkedAccountSaving || !linkedAccountForm.handle.trim()}
                        className="btn btn-sm btn-flow disabled:opacity-60"
                      >
                        <T>Link account</T>
                      </button>
                    </form>
                  </div>
                </div>
              )}
        </div>
      </PanelShell>

      {subscriptionPreview && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
          <ModalBox onClose={() => setSubscriptionPreview(null)} aria-label={`${subscriptionPreview.tier} • ${subscriptionPreview.name}`} className="w-full max-w-2xl border border-border/60 bg-card shadow-2xl rounded-lg">
            <div className="flex items-center justify-between border-b border-border/40 px-6 py-4">
              <div>
                <p className="text-sm text-foreground/60 font-medium"><T>Subscription</T></p>
                <p className="text-xl font-semibold">{subscriptionPreview.tier} • {subscriptionPreview.name}</p>
              </div>
              <button
                onClick={() => setSubscriptionPreview(null)}
                className="text-foreground/60 hover:text-foreground text-2xl leading-none px-2"
                aria-label={tr("Close subscription details")}
              >
                ×
              </button>
            </div>
            <div className="px-6 py-5 space-y-4 text-sm text-foreground/80">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-foreground/60 font-medium"><T>Server</T></p>
                  <p className="font-semibold">{subscriptionPreview.name}</p>
                  <p className="text-sm text-foreground/60"><T>ID: {subscriptionPreview.discordServerId}</T></p>
                </div>
                <div>
                  <p className="text-sm text-foreground/60 font-medium"><T>Owner</T></p>
                  <p className="font-semibold">{subscriptionOwnerName}</p>
                  <p className="text-sm text-foreground/60"><T>Status: {subscriptionPreview.status}</T></p>
                </div>
                <div>
                  <p className="text-sm text-foreground/60 font-medium"><T>Current period</T></p>
                  <p className="font-semibold">
                    {formatDate(subscriptionPreview.currentPeriodStart)} → {formatDate(subscriptionPreview.currentPeriodEnd)}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-foreground/60 font-medium"><T>Monthly price</T></p>
                  <p className="font-semibold">{formatEuros(subscriptionPreview.pricePerMonth)}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3 pt-4 border-t border-border/40">
                <a
                  href={
                    subscriptionPreview.id
                      ? `/api/billing/invoice?subscriptionId=${encodeURIComponent(subscriptionPreview.id)}`
                      : "#"
                  }
                  className="btn btn-sm btn-line"
                >
                  <T>Download PDF</T>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    const preview = subscriptionPreview
                    setSubscriptionPreview(null)
                    if (preview) {
                      handleSubscriptionPayment(preview)
                    }
                  }}
                  className="btn btn-sm btn-flow"
                >
                  <T>Open billing portal</T>
                </button>
              </div>
            </div>
          </ModalBox>
        </div>
      )}
    </>
  )
}

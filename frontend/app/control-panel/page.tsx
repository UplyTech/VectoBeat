"use client"

import { adoptLoginFromUrl } from "@/lib/login-handoff"
import { useState, useEffect, useCallback, useMemo, FormEvent } from "react"
import { io, type Socket } from "socket.io-client"
import { useRouter } from "next/navigation"
import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import Image from "next/image"
import { Shot } from "@/components/site/shot"
import {
  BarChart3,
  CalendarClock,
  CreditCard,
  Disc3,
  Headphones,
  History,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  ListMusic,
  Palette,
  Puzzle,
  Settings,
  Share2,
  Terminal,
  Users,
  Webhook,
  ShieldAlert,
  ShieldCheck,
  Server,
  SlidersHorizontal,
  Sparkles,
  CheckCircle2,
  Lock,
  RefreshCw,
  Globe,
  FileDown,
  FileText,
} from "lucide-react"
import Link from "next/link"
import { DISCORD_BOT_INVITE_URL, buildDiscordLoginUrl, BRANDING_CNAME_TARGET } from "@/lib/config"
import { MEMBERSHIP_TIERS, type MembershipTier } from "@/lib/memberships"
import {
  SERVER_FEATURE_GROUPS,
  defaultServerFeatureSettings,
  type ServerFeatureSettings,
  TIER_SEQUENCE,
} from "@/lib/server-settings"
import { getPlanCapabilities, getQueueLimitCap } from "@/lib/plan-capabilities"
import { CommandsView } from "@/components/panel/commands-view"
import { DjView } from "@/components/panel/dj-view"
import { FeatureSettings, SettingRow } from "@/components/panel/feature-settings"
import { HistoryView } from "@/components/panel/history-view"
import { PlanView } from "@/components/panel/plan-view"
import { PanelRoom } from "@/components/panel/panel-room"
import { PlayerView } from "@/components/panel/player-view"
import { PlaylistsView } from "@/components/panel/playlists-view"
import { ScheduleView } from "@/components/panel/schedule-view"
import { ServerPicker } from "@/components/panel/server-picker"
import { ServerSwitch, type PanelServer } from "@/components/panel/server-switch"
import { ShareView } from "@/components/panel/share-view"
import { PanelShell, type PanelGroup } from "@/components/panel/shell"
import { StartView } from "@/components/panel/start-view"
import { StatsView } from "@/components/panel/stats-view"
import { TeamView } from "@/components/panel/team-view"
import { Block, PlanLock, Switch, ViewHeader } from "@/components/panel/ui"
import { PageHeader } from "@/components/site/page-header"
import { T } from "@/components/site/t"
import { useText, useTr } from "@/lib/ui-language"
import { API_SCOPE_DEFINITIONS, DEFAULT_API_SCOPES } from "@/lib/api-scopes"

import { PluginMarketplace, usePluginsOffered } from "@/components/plugin-marketplace"
import { apiClient } from "@/lib/api-client"
import { bindGuildRoom, socketAuthCallback } from "@/lib/socket-client-auth"

interface Subscription {
  id: string
  name: string
  tier: "free" | "starter" | "pro" | "enterprise"
  status: "active" | "canceled" | "pending"
  currentPeriodStart: string
  currentPeriodEnd: string
  pricePerMonth: number
  discordServerId: string
}

const sanitizeGuildId = (value?: string | null) => (typeof value === "string" ? value.trim() : "") || ""
const SOURCE_LEVEL_ORDER: ServerFeatureSettings["sourceAccessLevel"][] = ["core", "extended", "unlimited"]
const automationActionLabel = (action: string) => {
  switch (action) {
    case "queue_trim":
      return "Queue trim"
    case "auto_restart":
      return "Auto restart"
    case "command_throttled":
      return "Command throttled"
    default:
      return action.replace(/_/g, " ")
  }
}
const formatAutomationTimestamp = (value: string) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
}

const BOT_DEFAULTS = [
  { key: "autoJoinVoice", title: "Join by itself", description: "The bot comes into the voice channel as soon as music starts." },
  { key: "announceTracks", title: "Announce songs", description: "Writes into the text channel what is playing." },
  { key: "djMode", title: "DJ mode", description: "Only DJ roles may control the queue." },
  { key: "normalizeVolume", title: "Even volume", description: "Quiet and loud songs are levelled." },
] as const

const MAIN_CONTENT_ID = "control-panel-main"
const OLD_TABS: Record<string, string> = { overview: "start", settings: "sound", marketplace: "plugins" }
const REGION_SELECT_ID = "control-panel-region-select"
const REGION_SELECT_HELP_ID = "control-panel-region-select-help"

type ApiTokenSummary = {
  id: string
  label: string
  lastFour: string
  createdAt: string
  rotatedAt: string | null
  lastUsedAt: string | null
  scopes: string[]
  status: "active" | "disabled"
  expiresAt: string | null
  leakDetected: boolean
}

type ApiTokenLifecycleAction = "disable" | "enable" | "mark_leak" | "clear_leak" | "set_expiry"

type AutomationActionSummary = {
  id: string
  action: string
  category: string | null
  description: string | null
  createdAt: string
  metadata?: Record<string, any> | null
}

type ApiTokenEventSummary = {
  id: string
  action: string
  actorName?: string | null
  createdAt: string
  metadata?: Record<string, any> | null
}

type SuccessPodTimelineEntrySummary = {
  id: string
  requestId: string
  kind: string
  note: string | null
  actor: string | null
  createdAt: string
}

type SuccessPodRequestSummary = {
  id: string
  status: string
  summary: string
  contact: string | null
  assignedTo: string | null
  assignedContact: string | null
  submittedAt: string
  acknowledgedAt: string | null
  scheduledFor: string | null
  resolvedAt: string | null
  timeline: SuccessPodTimelineEntrySummary[]
}

type ScaleContactSummary = {
  managerName: string | null
  managerEmail: string | null
  managerDiscord: string | null
  escalationChannel: string | null
  escalationNotes: string | null
}

type LavalinkNodeStatus = {
  name: string
  region?: string | null
  available?: boolean
  players?: number
  playingPlayers?: number
}

type LavalinkPlayerState = {
  nodeName?: string | null
  nodeRegion?: string | null
  desiredRegion?: string | null
}

type SecurityAuditEvent = {
  id: string
  type: "command" | "api" | "admin"
  source: string
  actor: string | null
  actorId: string | null
  description: string | null
  createdAt: string
  metadata?: Record<string, any> | null
}

type SecurityAccessLog = {
  id: string
  type: "panel_login" | "api_token"
  actorId: string | null
  actorName: string | null
  source: string
  description: string | null
  ipAddress: string | null
  location: string | null
  userAgent: string | null
  createdAt: string
}

type ResidencyProofSummary = {
  id: string
  region: string
  dataCenters: string[]
  provider: string
  replication: string
  controls: string[]
  lastAudit: string
  statement: string
  downloadPath: string
}

type SecurityAuditFilters = {
  from: string
  to: string
  actor: string
  type: "all" | "command" | "api" | "admin"
}

type SecurityAccessFilters = {
  from: string
  to: string
  actor: string
}

const successStatusLabel = (status: string) => {
  switch (status) {
    case "acknowledged":
      return "Acknowledged"
    case "scheduled":
      return "Scheduled"
    case "resolved":
      return "Resolved"
    default:
      return "Submitted"
  }
}

const successStatusBadgeClass = (status: string) => {
  switch (status) {
    case "resolved":
      return "bg-green-500/10 text-green-400 border border-green-500/30"
    case "scheduled":
      return "bg-sky-500/10 text-sky-400 border border-sky-500/30"
    case "acknowledged":
      return "bg-amber-500/10 text-amber-400 border border-amber-500/30"
    default:
      return "bg-primary/10 text-primary-foreground border border-primary/40"
  }
}

const formatSuccessTimestamp = (value?: string | null) => {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleString()
}

const formatAccessTypeLabel = (value: SecurityAccessLog["type"]) => {
  switch (value) {
    case "panel_login":
      return "Control panel login"
    case "api_token":
      return "API token use"
    default:
      return value
  }
}

const formatExpiryLabel = (value?: string | null) => {
  if (!value) return "No expiry set"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "No expiry set"
  return `Expires ${date.toLocaleString()}`
}

const toDateTimeLocalValue = (value?: string | null) => {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const year = date.getFullYear()
  const month = `${date.getMonth() + 1}`.padStart(2, "0")
  const day = `${date.getDate()}`.padStart(2, "0")
  const hours = `${date.getHours()}`.padStart(2, "0")
  const minutes = `${date.getMinutes()}`.padStart(2, "0")
  return `${year}-${month}-${day}T${hours}:${minutes}`
}

const fromDateTimeLocalValue = (value?: string) => {
  if (!value) return null
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed.toISOString()
}

const formatSecurityTimestamp = (value: string) => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString()
}

const toUtcISOString = (value: string, endOfDay = false) => {
  if (!value) return null
  const base = endOfDay ? `${value}T23:59:59.999Z` : `${value}T00:00:00.000Z`
  const date = new Date(base)
  if (Number.isNaN(date.getTime())) {
    return null
  }
  return date.toISOString()
}

const SECURITY_FILTER_DEFAULTS: SecurityAuditFilters = {
  from: "",
  to: "",
  actor: "",
  type: "all",
}

const ACCESS_FILTER_DEFAULTS: SecurityAccessFilters = {
  from: "",
  to: "",
  actor: "",
}

const SETTINGS_CARD_CLASS = "rounded-xl border border-border/50 bg-card/40 shadow-sm backdrop-blur-sm"

export default function ControlPanelPage() {
  const tr = useTr()
  const router = useRouter()
  const text = useText()
  const [user, setUser] = useState<any>(null)
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([])
  const [adminGuilds, setAdminGuilds] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [view, setView] = useState("start")
  const [picking, setPicking] = useState(false)
  const [teamServers, setTeamServers] = useState<Array<{ id: string; name: string; tier: MembershipTier }>>([])
  // The address carries server and page, so links and the back button work.
  useEffect(() => {
    const read = () => {
      const params = new URLSearchParams(window.location.search)
      const tab = params.get("tab")
      setView(params.get("view") ?? (tab ? (OLD_TABS[tab] ?? "start") : "start"))
      setPicking(!params.get("guild"))
      const guild = params.get("guild")
      if (guild) setSelectedGuildId(guild)
    }
    read()
    window.addEventListener("popstate", read)
    return () => window.removeEventListener("popstate", read)
  }, [])
  const go = useCallback((guild: string | null, nextView: string) => {
    const params = new URLSearchParams(guild ? { guild, view: nextView } : {})
    window.history.pushState(null, "", `/control-panel${guild ? `?${params}` : ""}`)
    setView(nextView)
    setPicking(!guild)
    if (guild) setSelectedGuildId(guild)
  }, [])
  const [isAuthorized, setIsAuthorized] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)
  const [authToken, setAuthToken] = useState<string | null>(null)
  const [overviewData, setOverviewData] = useState<any>(null)
  const [botSettings, setBotSettings] = useState({
    autoJoinVoice: true,
    announceTracks: true,
    djMode: false,
    normalizeVolume: true,
    defaultVolume: 70,
  })
  const [botSettingsLoading, setBotSettingsLoading] = useState(true)
  const [botSettingsSaving, setBotSettingsSaving] = useState(false)
  const [botSettingsError, setBotSettingsError] = useState<string | null>(null)
  const [selectedGuildId, setSelectedGuildId] = useState<string | null>(null)
  const [serverSettings, setServerSettings] = useState<ServerFeatureSettings>(defaultServerFeatureSettings)
  const [serverSettingsLoading, setServerSettingsLoading] = useState(false)
  const [serverSettingsSaving, setServerSettingsSaving] = useState(false)
  const [serverSettingsError, setServerSettingsError] = useState<string | null>(null)
  const [settingsLiveNotice, setSettingsLiveNotice] = useState<string | null>(null)
  const [settingsSocket, setSettingsSocket] = useState<Socket | null>(null)
  const [advancedAnalytics, setAdvancedAnalytics] = useState<any | null>(null)
  const [advancedAnalyticsLoading, setAdvancedAnalyticsLoading] = useState(false)
  const [advancedAnalyticsError, setAdvancedAnalyticsError] = useState<string | null>(null)
  const [automationActions, setAutomationActions] = useState<AutomationActionSummary[]>([])
  const [automationActionsLoading, setAutomationActionsLoading] = useState(false)
  const [automationActionsError, setAutomationActionsError] = useState<string | null>(null)
  const [successContact, setSuccessContact] = useState("")
  const [successSummary, setSuccessSummary] = useState("")
  const [successStatus, setSuccessStatus] = useState<"idle" | "submitting" | "success" | "error">("idle")
  const [successError, setSuccessError] = useState<string | null>(null)
  const [successPodRequests, setSuccessPodRequests] = useState<SuccessPodRequestSummary[]>([])
  const [successPodLoading, setSuccessPodLoading] = useState(false)
  const [successPodError, setSuccessPodError] = useState<string | null>(null)
  const [scaleContact, setScaleContact] = useState<ScaleContactSummary | null>(null)
  const [scaleContactLoading, setScaleContactLoading] = useState(false)
  const [scaleContactError, setScaleContactError] = useState<string | null>(null)
  const [routingNodes, setRoutingNodes] = useState<LavalinkNodeStatus[]>([])
  const [routingPlayerState, setRoutingPlayerState] = useState<LavalinkPlayerState | null>(null)
  const [routingUpdatedAt, setRoutingUpdatedAt] = useState<string | null>(null)
  const [routingStatusLoading, setRoutingStatusLoading] = useState(false)
  const [routingStatusError, setRoutingStatusError] = useState<string | null>(null)
  const [routingRebalanceStatus, setRoutingRebalanceStatus] = useState<"idle" | "running" | "success" | "error">("idle")
  const [routingRebalanceError, setRoutingRebalanceError] = useState<string | null>(null)
  const [conciergeSummary, setConciergeSummary] = useState("")
  const [conciergeContact, setConciergeContact] = useState("")
  const [conciergeHours, setConciergeHours] = useState(1)
  const [conciergeUsage, setConciergeUsage] = useState<{ remaining: number | null; used: number; total: number | null } | null>(null)
  const [conciergeStatus, setConciergeStatus] = useState<"idle" | "submitting" | "success" | "error">("idle")
  const [conciergeError, setConciergeError] = useState<string | null>(null)
  const [apiTokens, setApiTokens] = useState<ApiTokenSummary[]>([])
  const [apiTokenSecret, setApiTokenSecret] = useState<string | null>(null)
  const [apiTokenSecretSource, setApiTokenSecretSource] = useState<"create" | "rotate" | null>(null)
  const [apiTokenLabel, setApiTokenLabel] = useState("")
  const [apiTokenScopes, setApiTokenScopes] = useState<string[]>([...DEFAULT_API_SCOPES])
  const [apiTokenLoading, setApiTokenLoading] = useState(false)
  const [apiTokenError, setApiTokenError] = useState<string | null>(null)
  const [apiTokenRotating, setApiTokenRotating] = useState<string | null>(null)
  const [apiTokenAudit, setApiTokenAudit] = useState<ApiTokenEventSummary[]>([])
  const [apiTokenAuditLoading, setApiTokenAuditLoading] = useState(false)
  const [apiTokenAuditError, setApiTokenAuditError] = useState<string | null>(null)
  const [apiTokenAction, setApiTokenAction] = useState<{ tokenId: string; action: ApiTokenLifecycleAction } | null>(null)
  const [apiTokenExpiryDrafts, setApiTokenExpiryDrafts] = useState<Record<string, string>>({})
  const [apiTokenTtlInput, setApiTokenTtlInput] = useState("")
  const [apiTokenPolicySaving, setApiTokenPolicySaving] = useState(false)
  const [apiTokenPolicyMessage, setApiTokenPolicyMessage] = useState<string | null>(null)
  const [apiTokenPolicyError, setApiTokenPolicyError] = useState<string | null>(null)
  const [securityEvents, setSecurityEvents] = useState<SecurityAuditEvent[]>([])
  const [securityFilters, setSecurityFilters] = useState<SecurityAuditFilters>(SECURITY_FILTER_DEFAULTS)
  const [securityFilterDraft, setSecurityFilterDraft] = useState<SecurityAuditFilters>(SECURITY_FILTER_DEFAULTS)
  const [securityLoading, setSecurityLoading] = useState(false)
  const [securityError, setSecurityError] = useState<string | null>(null)
  const [securityExporting, setSecurityExporting] = useState<"csv" | "jsonl" | null>(null)
  const [securityAccessLogs, setSecurityAccessLogs] = useState<SecurityAccessLog[]>([])
  const [securityAccessFilters, setSecurityAccessFilters] = useState<SecurityAccessFilters>(ACCESS_FILTER_DEFAULTS)
  const [securityAccessFilterDraft, setSecurityAccessFilterDraft] = useState<SecurityAccessFilters>(ACCESS_FILTER_DEFAULTS)
  const [securityAccessLoading, setSecurityAccessLoading] = useState(false)
  const [securityAccessError, setSecurityAccessError] = useState<string | null>(null)
  const [residencyProofs, setResidencyProofs] = useState<ResidencyProofSummary[]>([])
  const [residencyLoading, setResidencyLoading] = useState(false)
  const [residencyError, setResidencyError] = useState<string | null>(null)
  const [residencyDownloading, setResidencyDownloading] = useState<string | null>(null)
  const [customDomainInput, setCustomDomainInput] = useState("")
  const [assetPackInput, setAssetPackInput] = useState("")
  const [mailFromInput, setMailFromInput] = useState("")
  const [embedAccentInput, setEmbedAccentInput] = useState("")
  const [embedLogoInput, setEmbedLogoInput] = useState("")
  const [embedCtaLabelInput, setEmbedCtaLabelInput] = useState("")
  const [embedCtaUrlInput, setEmbedCtaUrlInput] = useState("")
  const [domainSaving, setDomainSaving] = useState(false)
  const [domainMessage, setDomainMessage] = useState<string | null>(null)
  const [domainError, setDomainError] = useState<string | null>(null)
  const loginHref =
    typeof window !== "undefined"
      ? buildDiscordLoginUrl(`${window.location.origin}/api/auth/discord/callback`)
      : buildDiscordLoginUrl()

  /** Until then no plan is named: a wrong "Free" would frighten people who pay. */
  const [plansKnown, setPlansKnown] = useState(false)
  const fetchSubscriptionsForUser = useCallback(async (discordId: string) => {
    try {
      const payload = await apiClient<any>(`/api/subscriptions?userId=${discordId}`, {
        cache: "no-store",
      })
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
        })),
      )
      setPlansKnown(true)
    } catch (error) {
      console.error("Failed to load subscriptions:", error)
      setSubscriptions([])
    }
  }, [])

  const fetchOverviewData = useCallback(async (discordId: string) => {
    try {
      const payload = await apiClient<any>(`/api/dashboard/overview?discordId=${discordId}&t=${Date.now()}`, {
        cache: "no-store",
      })
      setOverviewData(payload)
    } catch (error) {
      console.error("Failed to load overview data:", error)
      setOverviewData(null)
    }
  }, [])

  const fetchBotSettings = useCallback(async (discordId: string) => {
    setBotSettingsLoading(true)
    setBotSettingsError(null)
    try {
      const payload = await apiClient<any>(`/api/account/bot-settings?discordId=${discordId}`, {
        cache: "no-store",
      })
      setBotSettings((prev) => ({ ...prev, ...payload }))
    } catch (error) {
      console.error("Failed to load bot settings:", error)
      setBotSettingsError("Unable to load bot settings")
    } finally {
      setBotSettingsLoading(false)
    }
  }, [])

  const handleBotSettingChange = useCallback(
    async (key: keyof typeof botSettings, value: boolean | number) => {
      if (!user?.id) return
      setBotSettings((prev) => ({ ...prev, [key]: value }))
      setBotSettingsSaving(true)
      setBotSettingsError(null)
      try {
        await apiClient<any>("/api/account/bot-settings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ discordId: user.id, [key]: value }),
        })
      } catch (error) {
        console.error("Failed to update bot settings:", error)
        setBotSettingsError("Failed to save bot settings")
      } finally {
        setBotSettingsSaving(false)
      }
    },
    [user?.id],
  )

  const ensureTwoFactor = useCallback(
    (sessionData: any) => {
      // The server decides: requiresTwoFactor is true while this session's challenge is open.
      if (!sessionData.requiresTwoFactor) return true
      router.push(`/two-factor?context=login&username=${encodeURIComponent(sessionData.username || "VectoBeat")}&user_id=${sessionData.id}`)
      return false
    },
    [router],
  )

  useEffect(() => {
    if (!user?.id) return
    apiClient<{ guilds: Array<{ id: string; name: string; tier: MembershipTier }> }>(`/api/control-panel/team?discordId=${user.id}`, {
      credentials: "include",
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
    })
      .then((data) => setTeamServers(data.guilds))
      .catch(() => setTeamServers([]))
  }, [user?.id, authToken])

  const subscribedGuildIds = useMemo(() => new Set(subscriptions.map((sub) => sub.discordServerId)), [subscriptions])
  const botGuildIdSet = useMemo(() => {
    const raw = overviewData?.bot?.raw
    const known = overviewData?.bot?.knownGuildIds
    const ids = new Set<string>()

    if (Array.isArray(known)) {
      known.forEach((id) => {
        if (id) ids.add(String(id))
      })
    }

    if (raw) {
      const candidateLists = [
        (Array.isArray(raw.guildIds) && raw.guildIds) || [],
        (Array.isArray(raw.guild_ids) && raw.guild_ids) || [],
        (Array.isArray(raw.guilds) && raw.guilds) || [],
        (Array.isArray(raw.servers) && raw.servers) || [],
      ]
      for (const list of candidateLists) {
        for (const entry of list as any[]) {
          if (typeof entry === "string" && entry) {
            ids.add(entry)
          } else if (typeof entry === "number") {
            ids.add(String(entry))
          } else if (entry && typeof entry === "object") {
            if ((entry as any).id) ids.add(String((entry as any).id))
            else if ((entry as any).guildId) ids.add(String((entry as any).guildId))
          }
        }
      }
    }
    return ids
  }, [overviewData?.bot?.raw, overviewData?.bot?.knownGuildIds])

  const guildsWithBot = useMemo(
    () =>
      adminGuilds.filter(
        (guild) => guild.hasBot || botGuildIdSet.has(String(guild.id)),
      ),
    [adminGuilds, botGuildIdSet],
  )
  const guildsWithoutBot = useMemo(
    () =>
      adminGuilds.filter(
        (guild) => !(guild.hasBot || botGuildIdSet.has(String(guild.id))),
      ),
    [adminGuilds, botGuildIdSet],
  )
  const subscriptionTierByGuild = useMemo(() => {
    const map = new Map<string, MembershipTier>()
    subscriptions.forEach((sub) => {
      map.set(sub.discordServerId, sub.tier as MembershipTier)
    })
    return map
  }, [subscriptions])
  const selectedGuild = useMemo(
    () => (selectedGuildId ? adminGuilds.find((guild) => guild.id === selectedGuildId) ?? null : null),
    [selectedGuildId, adminGuilds],
  )
  const selectedGuildTier: MembershipTier = selectedGuildId
    ? subscriptionTierByGuild.get(selectedGuildId) ?? "free"
    : "free"
  const tierIndex = TIER_SEQUENCE.indexOf(selectedGuildTier)
  const tierDefinition = MEMBERSHIP_TIERS[selectedGuildTier]
  const selectedGuildHasBot = Boolean(
    selectedGuild && (selectedGuild.hasBot || botGuildIdSet.has(String(selectedGuild.id))),
  )
  const selectedPlan = useMemo(() => getPlanCapabilities(selectedGuildTier), [selectedGuildTier])
  const planAllowsApiTokens = selectedPlan.features.apiTokens
  const planAllowsSuccessPod = selectedPlan.features.successPod
  const planAllowsRegionalRouting = selectedPlan.features.regionalRouting
  const planAllowsConcierge = selectedPlan.features.concierge
  const planAllowsAdvancedAnalytics = selectedPlan.serverSettings.maxAnalyticsMode !== "basic"
  const planAllowsPredictiveAnalytics = selectedPlan.serverSettings.maxAnalyticsMode === "predictive"
  const planAllowsAutomation = selectedPlan.serverSettings.maxAutomationLevel !== "off"
  const planAllowsQueueSync = selectedPlan.serverSettings.playlistSync
  const planAllowsAnalyticsExports = selectedPlan.serverSettings.exportWebhooks
  const planAllowsSecurityDesk = selectedPlan.serverSettings.exportWebhooks

  const fetchSuccessPodRequests = useCallback(async () => {
    if (!planAllowsSuccessPod || !selectedGuildId || !selectedGuildHasBot || !user?.id) {
      setSuccessPodRequests([])
      setSuccessPodError(null)
      setSuccessPodLoading(false)
      return
    }
    setSuccessPodLoading(true)
    setSuccessPodError(null)
    try {
      const payload = await apiClient<any>(
        `/api/success-pod?guildId=${encodeURIComponent(selectedGuildId)}&discordId=${user.id}`,
        { cache: "no-store", credentials: "include" },
      )
      setSuccessPodRequests(payload?.requests ?? [])
    } catch (error) {
      console.error("Failed to load success pod requests:", error)
      setSuccessPodRequests([])
      setSuccessPodError(error instanceof Error ? error.message : "Unable to load success pod workflow.")
    } finally {
      setSuccessPodLoading(false)
    }
  }, [planAllowsSuccessPod, selectedGuildHasBot, selectedGuildId, user?.id])

  const activeSubscriptions = subscriptions.filter((sub) => sub.status === "active")
  const activeMonthlyRecurring = activeSubscriptions.reduce((sum, sub) => sum + sub.pricePerMonth, 0)
  const topSubscriptions = activeSubscriptions.slice(0, 4)
  const pricingCurrency = (process.env.NEXT_PUBLIC_PRICING_CURRENCY || "EUR").toUpperCase()
  const currencySymbol = pricingCurrency === "EUR" ? "€" : pricingCurrency

  useEffect(() => {
    let active = true
    let socket: Socket | null = null

    const connect = async () => {
      try {
        await apiClient<any>("/api/init-socket")
        socket = io({ path: "/api/socket", auth: socketAuthCallback })
        if (!active) {
          socket.disconnect()
          return
        }
        setSettingsSocket(socket)
      } catch (error) {
        console.error("[VectoBeat] Failed to connect settings socket:", error)
      }
    }

    void connect()

    return () => {
      active = false
      if (socket) {
        socket.disconnect()
      }
    }
  }, [])

  useEffect(() => {
    if (!guildsWithBot.length) {
      if (selectedGuildId) {
        setSelectedGuildId(null)
      }
      return
    }
    if (!selectedGuildId) {
      setSelectedGuildId(guildsWithBot[0].id)
    }
  }, [guildsWithBot, selectedGuildId])

  useEffect(() => {
    if (!selectedGuildId || !user?.id) {
      return
    }
    let cancelled = false
    const fetchSettings = async () => {
      setServerSettingsLoading(true)
      setServerSettingsError(null)
      try {
        const payload = await apiClient<any>(
          `/api/control-panel/server-settings?guildId=${selectedGuildId}&discordId=${user.id}`,
          { cache: "no-store" },
        )
        if (cancelled) return
        const tier = subscriptionTierByGuild.get(selectedGuildId) ?? "free"
        const queueCap = getQueueLimitCap(tier)
        const merged = {
          ...defaultServerFeatureSettings,
          ...(payload?.settings || {}),
        }
        if (typeof queueCap === "number") {
          merged.queueLimit = Math.min(merged.queueLimit ?? queueCap, queueCap)
        }
        setServerSettings(merged)
      } catch (error) {
        if (!cancelled) {
          console.error("[VectoBeat] Failed to hydrate server settings:", error)
          setServerSettingsError("Unable to load server feature settings")
        }
      } finally {
        if (!cancelled) {
          setServerSettingsLoading(false)
        }
      }
    }
    void fetchSettings()
    return () => {
      cancelled = true
    }
  }, [selectedGuildId, subscriptionTierByGuild, user?.id])

  useEffect(() => {
    if (!settingsSocket) return
    const handleSettingsUpdate = (payload: any) => {
      if (!payload || payload.guildId !== selectedGuildId) {
        return
      }
      const queueCap = getQueueLimitCap(selectedGuildTier)
      const merged = {
        ...defaultServerFeatureSettings,
        ...(payload.settings || {}),
      }
      if (typeof queueCap === "number") {
        const nextQueueLimit = Number(merged.queueLimit)
        merged.queueLimit = Number.isFinite(nextQueueLimit) ? Math.min(nextQueueLimit, queueCap) : queueCap
      }
      setServerSettings(merged)
    }

    settingsSocket.on("server-settings:update", handleSettingsUpdate)
    const unbindRoom = selectedGuildId
      ? bindGuildRoom(settingsSocket, "settings", selectedGuildId, {
          onJoined: () => setSettingsLiveNotice(null),
          onNoAccess: () =>
            setSettingsLiveNotice("Live updates for this server are paused. Reload or sign in again to resume them."),
        })
      : null

    return () => {
      settingsSocket.off("server-settings:update", handleSettingsUpdate)
      unbindRoom?.()
    }
  }, [selectedGuildId, selectedGuildTier, settingsSocket])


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

        const sessionData = await apiClient<any>("/api/verify-session", {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          credentials: "include",
        })

        if (!ensureTwoFactor(sessionData) || cancelled) {
          return
        }

        if (!sessionData?.authenticated) {
          throw new Error("unauthenticated")
        }
        setAuthToken(token || null)

        const resolvedUserId = sessionData.id || userId
        if (!resolvedUserId) {
          throw new Error("Missing user identifier")
        }

        if (token) {
          localStorage.setItem("discord_token", token)
        }
        localStorage.setItem("discord_user_id", resolvedUserId)

        setIsAuthorized(true)
        setAuthError(null)
        setUser({
          id: resolvedUserId,
          email: sessionData.email,
          phone: sessionData.phone,
          role: sessionData.role,
          discordUsername: sessionData.displayName || sessionData.username,
          avatar: sessionData.avatarUrl || sessionData.avatar,
          joinedDate: (() => {
            const raw = sessionData.createdAt || sessionData.lastSeen
            const parsed = raw ? new Date(raw) : new Date()
            return isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString()
          })(),
        })

        const guildsWithAdmin = Array.isArray(sessionData.guilds)
          ? sessionData.guilds.filter((guild: any) => guild.isAdmin)
          : []
        setAdminGuilds(guildsWithAdmin)

        void fetchOverviewData(resolvedUserId)
        void fetchBotSettings(resolvedUserId)
        // The panel opens with the right plan, not with locks that vanish a moment later.
        await fetchSubscriptionsForUser(resolvedUserId)
      } catch (error) {
        console.error("Auth check failed:", error)
        setAuthToken(null)
        localStorage.removeItem("discord_token")
        localStorage.removeItem("discord_user_id")
        if (!cancelled) {
          setIsAuthorized(false)
          setAuthError("Please sign in with Discord again to open the control panel.")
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
  }, [ensureTwoFactor, fetchBotSettings, fetchOverviewData, fetchSubscriptionsForUser])

  useEffect(() => {
    if (user?.email) {
      setSuccessContact(user.email)
    }
  }, [user?.email])

  useEffect(() => {
    setCustomDomainInput(serverSettings.customDomain || "")
    setAssetPackInput(serverSettings.assetPackUrl || "")
    setMailFromInput(serverSettings.mailFromAddress || "")
    setEmbedAccentInput(serverSettings.embedAccentColor || "")
    setEmbedLogoInput(serverSettings.embedLogoUrl || "")
    setEmbedCtaLabelInput(serverSettings.embedCtaLabel || "")
    setEmbedCtaUrlInput(serverSettings.embedCtaUrl || "")
  }, [
    serverSettings.assetPackUrl,
    serverSettings.customDomain,
    serverSettings.embedAccentColor,
    serverSettings.embedCtaLabel,
    serverSettings.embedCtaUrl,
    serverSettings.embedLogoUrl,
    serverSettings.mailFromAddress,
  ])

  useEffect(() => {
    const ttl = typeof serverSettings.apiTokenTtlDays === "number" ? serverSettings.apiTokenTtlDays : 0
    setApiTokenTtlInput(String(ttl))
  }, [serverSettings.apiTokenTtlDays])

  useEffect(() => {
    setApiTokens([])
    setApiTokenSecret(null)
    setApiTokenSecretSource(null)
    setApiTokenError(null)
    if (!planAllowsApiTokens || !selectedGuildId || !user?.id) {
      return
    }
    const controller = new AbortController()
    const fetchTokens = async () => {
      setApiTokenLoading(true)
      try {
        const payload = await apiClient<any>(
          `/api/control-panel/api-tokens?guildId=${selectedGuildId}&discordId=${user.id}`,
          { cache: "no-store", signal: controller.signal },
        )
        const tokens = Array.isArray(payload.tokens)
          ? payload.tokens.map((token: ApiTokenSummary) => ({
            ...token,
            scopes: Array.isArray(token.scopes) && token.scopes.length ? token.scopes : [...DEFAULT_API_SCOPES],
            rotatedAt: token.rotatedAt ?? null,
            lastUsedAt: token.lastUsedAt ?? null,
            status: token.status === "disabled" ? "disabled" : "active",
            expiresAt: token.expiresAt ?? null,
            leakDetected: Boolean(token.leakDetected),
          }))
          : []
        setApiTokens(tokens)
        void fetchApiTokenAudit()
      } catch (error) {
        if (!controller.signal.aborted) {
          setApiTokenError(error instanceof Error ? error.message : "Failed to load API tokens")
        }
      } finally {
        if (!controller.signal.aborted) {
          setApiTokenLoading(false)
        }
      }
    }
    void fetchTokens()
    return () => controller.abort()
  }, [fetchApiTokenAudit, planAllowsApiTokens, selectedGuildId, user?.id])

  useEffect(() => {
    if (!apiTokens.length) {
      setApiTokenExpiryDrafts({})
      return
    }
    const drafts: Record<string, string> = {}
    apiTokens.forEach((token) => {
      drafts[token.id] = toDateTimeLocalValue(token.expiresAt)
    })
    setApiTokenExpiryDrafts(drafts)
  }, [apiTokens])

  useEffect(() => {
    void fetchApiTokenAudit()
  }, [fetchApiTokenAudit])

  useEffect(() => {
    void fetchSecurityAuditEvents()
  }, [fetchSecurityAuditEvents])

  useEffect(() => {
    void fetchSecurityAccessLogs()
  }, [fetchSecurityAccessLogs])

  useEffect(() => {
    void fetchResidencyProofs()
  }, [fetchResidencyProofs])

  const persistServerSettings = useCallback(
    async (updates: Partial<ServerFeatureSettings>) => {
      if (!selectedGuildId || !user?.id) {
        return
      }
      setServerSettingsSaving(true)
      setServerSettingsError(null)
      try {
        const payload = await apiClient<any>("/api/control-panel/server-settings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            discordId: user.id,
            guildId: selectedGuildId,
            settings: updates,
          }),
        })
        if (payload?.settings) {
          setServerSettings(payload.settings)
        }
      } catch (error) {
        console.error("[VectoBeat] Failed to persist server settings:", error)
        setServerSettingsError("Unable to save server settings")
      } finally {
        setServerSettingsSaving(false)
      }
    },
    [selectedGuildId, user?.id],
  )

  const normalizeSelectValue = (
    key: keyof ServerFeatureSettings,
    raw: string,
  ): ServerFeatureSettings[keyof ServerFeatureSettings] => {
    switch (key) {
      case "playbackQuality":
        return (raw === "hires" ? "hires" : "standard") as ServerFeatureSettings["playbackQuality"]
      case "analyticsMode":
        return (raw === "advanced" || raw === "predictive" ? raw : "basic") as ServerFeatureSettings["analyticsMode"]
      case "automationLevel":
        return (raw === "smart" || raw === "full" ? raw : "off") as ServerFeatureSettings["automationLevel"]
      case "sourceAccessLevel":
        return (raw === "extended" || raw === "unlimited" ? raw : "core") as ServerFeatureSettings["sourceAccessLevel"]
      default:
        return raw as ServerFeatureSettings[keyof ServerFeatureSettings]
    }
  }

  const handleServerFeatureChange = useCallback(
    (key: keyof ServerFeatureSettings, value: ServerFeatureSettings[keyof ServerFeatureSettings]) => {
      if (!selectedGuildId) return
      setServerSettings((prev) => ({ ...prev, [key]: value }))
      void persistServerSettings({ [key]: value })
    },
    [persistServerSettings, selectedGuildId],
  )


  const handleWebhookEventToggle = useCallback(
    (eventKey: string) => {
      if (!selectedGuildId) return
      const exists = serverSettings.webhookEvents.includes(eventKey)
      const nextEvents = exists
        ? serverSettings.webhookEvents.filter((value) => value !== eventKey)
        : [...serverSettings.webhookEvents, eventKey]
      setServerSettings((prev) => ({ ...prev, webhookEvents: nextEvents }))
      void persistServerSettings({ webhookEvents: nextEvents })
    },
    [persistServerSettings, selectedGuildId, serverSettings.webhookEvents],
  )

  useEffect(() => {
    const queueCap = getQueueLimitCap(selectedGuildTier)
    if (typeof queueCap === "number" && serverSettings.queueLimit > queueCap) {
      setServerSettings((prev) => ({ ...prev, queueLimit: queueCap }))
      void persistServerSettings({ queueLimit: queueCap })
    }
  }, [selectedGuildTier, serverSettings.queueLimit, persistServerSettings])

  useEffect(() => {
    const allowedLevel = selectedPlan.serverSettings.maxSourceAccessLevel
    if (
      SOURCE_LEVEL_ORDER.indexOf(serverSettings.sourceAccessLevel) >
      SOURCE_LEVEL_ORDER.indexOf(allowedLevel)
    ) {
      setServerSettings((prev) => ({ ...prev, sourceAccessLevel: allowedLevel }))
      void persistServerSettings({ sourceAccessLevel: allowedLevel })
    }
  }, [selectedPlan.serverSettings.maxSourceAccessLevel, serverSettings.sourceAccessLevel, persistServerSettings])

  useEffect(() => {
    if (!selectedPlan.features.concierge) {
      setConciergeHours(1)
      return
    }
    const monthlyHours = selectedPlan.limits.conciergeHours
    let maxHours = 8
    if (typeof conciergeUsage?.remaining === "number") {
      maxHours = Math.max(1, conciergeUsage.remaining)
    } else if (typeof monthlyHours === "number") {
      maxHours = Math.max(1, monthlyHours)
    }
    setConciergeHours((prev) => Math.max(1, Math.min(maxHours, prev)))
  }, [selectedPlan.features.concierge, selectedPlan.limits.conciergeHours, conciergeUsage])

  useEffect(() => {
    if (!planAllowsAdvancedAnalytics || !selectedGuildId || !user?.id) {
      setAdvancedAnalytics(null)
      setAdvancedAnalyticsError(null)
      setAdvancedAnalyticsLoading(false)
      return
    }
    if (advancedAnalytics && (advancedAnalytics as any)?.__guildId === selectedGuildId) {
      return
    }
    let cancelled = false
    const fetchAnalytics = async () => {
      setAdvancedAnalyticsLoading(true)
      try {
        const payload = await apiClient<any>(
          `/api/dashboard/analytics?discordId=${user.id}&guildId=${encodeURIComponent(selectedGuildId)}`,
          { cache: "no-store", credentials: "include" },
        )
        if (!cancelled) {
          const analyticsPayload = payload?.analytics
          if (analyticsPayload) {
            analyticsPayload.__guildId = selectedGuildId
          }
          setAdvancedAnalytics(analyticsPayload ?? null)
          setAdvancedAnalyticsError(null)
        }
      } catch (error) {
        if (!cancelled) {
          setAdvancedAnalyticsError(error instanceof Error ? error.message : "Unable to load analytics")
          setAdvancedAnalytics(null)
        }
      } finally {
        if (!cancelled) {
          setAdvancedAnalyticsLoading(false)
        }
      }
    }
    void fetchAnalytics()
    return () => {
      cancelled = true
    }
  }, [planAllowsAdvancedAnalytics, selectedGuildId, user?.id, advancedAnalytics])

  useEffect(() => {
    const resetAutomationAndConcierge = () => {
      setAutomationActions([])
      setAutomationActionsError(null)
      setAutomationActionsLoading(false)
      setConciergeUsage(null)
      setConciergeStatus("idle")
      setConciergeError(null)
    }
    if (!selectedGuildId || !selectedGuildHasBot || !user?.id) {
      resetAutomationAndConcierge()
      return
    }
    if (!planAllowsAutomation && !planAllowsConcierge) {
      resetAutomationAndConcierge()
      return
    }
    let cancelled = false

    const fetchAutomationActions = async () => {
      if (!planAllowsAutomation) {
        setAutomationActions([])
        setAutomationActionsError(null)
        setAutomationActionsLoading(false)
        return
      }
      setAutomationActionsLoading(true)
      setAutomationActionsError(null)
      try {
        const automationUrl = `/api/control-panel/automation-actions?guildId=${encodeURIComponent(selectedGuildId)}&discordId=${user.id}&limit=25`
        const automationPayload = await apiClient<any>(automationUrl, { cache: "no-store", credentials: "include" })
        if (!cancelled) {
          setAutomationActions(automationPayload?.actions ?? [])
        }
      } catch (error) {
        console.error("Failed to load automation actions:", error)
        if (!cancelled) {
          setAutomationActions([])
          setAutomationActionsError(
            error instanceof Error ? error.message : "Unable to load automation audit trail.",
          )
        }
      } finally {
        if (!cancelled) {
          setAutomationActionsLoading(false)
        }
      }
    }

    const fetchConciergeUsage = async () => {
      if (!planAllowsConcierge) {
        setConciergeUsage(null)
        return
      }
      if (!user?.id || !selectedGuildId) {
        setConciergeUsage(null)
        return
      }
      try {
        const params = new URLSearchParams({
          guildId: selectedGuildId,
          discordId: user.id,
        })
        const headers: HeadersInit = {}
        if (authToken) {
          headers.Authorization = `Bearer ${authToken}`
        }
        const usagePayload = await apiClient<any>(`/api/concierge?${params.toString()}`, {
          cache: "no-store",
          credentials: "include",
          headers,
        })
        if (!cancelled) {
          setConciergeUsage(usagePayload?.usage ?? null)
        }
      } catch (error) {
        console.error("Failed to load concierge usage:", error)
        if (!cancelled) {
          setConciergeUsage(null)
        }
      }
    }

    void (async () => {
      await Promise.all([fetchAutomationActions(), fetchConciergeUsage()])
    })()

    return () => {
      cancelled = true
    }
  }, [planAllowsAutomation, planAllowsConcierge, selectedGuildId, selectedGuildHasBot, authToken, user?.id])

  useEffect(() => {
    void fetchSuccessPodRequests()
  }, [fetchSuccessPodRequests])

  const refreshScaleContact = useCallback(async () => {
    if (!planAllowsSuccessPod || !selectedGuildId || !selectedGuildHasBot || !user?.id) {
      setScaleContact(null)
      setScaleContactError(null)
      setScaleContactLoading(false)
      return
    }
    setScaleContactLoading(true)
    setScaleContactError(null)
    try {
      const payload = await apiClient<any>(
        `/api/scale/contact?guildId=${encodeURIComponent(selectedGuildId)}&discordId=${user.id}`,
        { cache: "no-store", credentials: "include" },
      )
      setScaleContact(payload?.contact ?? null)
    } catch (error) {
      setScaleContact(null)
      setScaleContactError(error instanceof Error ? error.message : "Unable to load contact info.")
    } finally {
      setScaleContactLoading(false)
    }
  }, [planAllowsSuccessPod, selectedGuildHasBot, selectedGuildId, user?.id])

  useEffect(() => {
    void refreshScaleContact()
  }, [refreshScaleContact])

  const handleLogout = () => {
    localStorage.removeItem("discord_token")
    localStorage.removeItem("discord_user_id")
    router.push("/")
  }
  const handleConciergeRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedPlan.features.concierge || !selectedGuildId) return
    if (!conciergeSummary.trim()) {
      setConciergeError("Describe what you need help with.")
      return
    }
    if (
      selectedPlan.limits.conciergeHours !== null &&
      conciergeUsage &&
      typeof conciergeUsage.remaining === "number" &&
      conciergeUsage.remaining <= 0
    ) {
      setConciergeError("All concierge hours have been used. Contact us to extend your Enterprise plan.")
      return
    }
    setConciergeStatus("submitting")
    setConciergeError(null)
    try {
      const maxHours =
        typeof conciergeUsage?.remaining === "number"
          ? Math.max(1, conciergeUsage.remaining)
          : selectedPlan.limits.conciergeHours !== null
            ? Math.max(1, selectedPlan.limits.conciergeHours)
            : 8
      const hoursToRequest = Math.max(1, Math.min(maxHours, conciergeHours))
      const payload = await apiClient<any>("/api/concierge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guildId: selectedGuildId,
          guildName: selectedGuild?.name,
          contact: conciergeContact,
          summary: conciergeSummary,
          hours: hoursToRequest,
        }),
      })
      setConciergeStatus("success")
      setConciergeSummary("")
      if (payload?.usage) {
        setConciergeUsage(payload.usage)
      }
    } catch (error) {
      console.error("Concierge request failed:", error)
      setConciergeStatus("error")
      setConciergeError(error instanceof Error ? error.message : "Request failed")
    }
  }

  const handleSuccessPodRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedGuildId || !user?.id) return
    if (!successSummary.trim()) {
      setSuccessError("Please describe what you need help with.")
      return
    }
    setSuccessStatus("submitting")
    setSuccessError(null)
    try {
      const payload = await apiClient<any>("/api/success-pod", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          guildId: selectedGuildId,
          guildName: selectedGuild?.name,
          contact: successContact,
          summary: successSummary,
          discordId: user.id,
        }),
      })
      if (payload?.request) {
        setSuccessPodRequests((prev) => {
          const next = [payload.request as SuccessPodRequestSummary, ...prev]
          return next.slice(0, 10)
        })
      } else {
        void fetchSuccessPodRequests()
      }
      setSuccessStatus("success")
      setSuccessSummary("")
    } catch (error) {
      setSuccessStatus("error")
      setSuccessError(error instanceof Error ? error.message : "Request failed")
    }
  }

  const handleRenewalPayment = () => {
    router.push("/pricing?upgrade=renewal")
  }
  const overviewActivePlans = overviewData?.subscriptions?.activeCount ?? guildsWithBot.length
  const overviewMonthlyTotal = overviewData?.subscriptions?.totalMonthly ?? guildsWithBot.reduce((sum, guild) => {
    const sub = subscriptions.find((s) => s.discordServerId === guild.id)
    return sum + (sub?.pricePerMonth ?? 0)
  }, 0)
  const overviewNextRenewal =
    overviewData?.subscriptions?.nextRenewal ||
    guildsWithBot.reduce<string | null>((soonest, guild) => {
      const sub = subscriptions.find((s) => s.discordServerId === guild.id)
      if (!sub) return soonest
      if (!soonest) return sub.currentPeriodEnd
      return new Date(soonest) > new Date(sub.currentPeriodEnd) ? sub.currentPeriodEnd : soonest
    }, null)
  const nextRenewalDate = overviewNextRenewal ? new Date(overviewNextRenewal) : null
  const renewSoon = nextRenewalDate ? nextRenewalDate.getTime() - Date.now() < 3 * 24 * 60 * 60 * 1000 : false
  const nextRenewalLabel = nextRenewalDate
    ? nextRenewalDate.toLocaleDateString()
    : "No subscription scheduled"
  const showPayNowButton = Boolean(nextRenewalDate && renewSoon)
  const botGuildCount = overviewData?.bot?.guildCount ?? (botGuildIdSet.size > 0 ? botGuildIdSet.size : guildsWithBot.length)
  const botActivePlayers = overviewData?.bot?.activePlayers ?? null

  const formatDuration = (value?: number | null) => {
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
      return null
    }
    const totalSeconds = Math.floor(value)
    const days = Math.floor(totalSeconds / 86_400)
    const hours = Math.floor((totalSeconds % 86_400) / 3_600)
    const minutes = Math.floor((totalSeconds % 3_600) / 60)
    const parts = []
    if (days) parts.push(`${days}d`)
    if (hours) parts.push(`${hours}h`)
    if (minutes && parts.length < 2) parts.push(`${minutes}m`)
    if (!parts.length) {
      return "<1m"
    }
    return parts.join(" ")
  }

  const uptimeSeconds =
    typeof overviewData?.bot?.uptimeSeconds === "number"
      ? overviewData.bot.uptimeSeconds
      : typeof overviewData?.bot?.uptime === "number"
        ? overviewData.bot.uptime
        : Number(overviewData?.bot?.uptime)
  const botUptimeLabel = formatDuration(uptimeSeconds)

  const buildGuildInviteUrl = (guildId: string) => {
    if (!DISCORD_BOT_INVITE_URL.includes("client_id")) {
      return DISCORD_BOT_INVITE_URL
    }
    const separator = DISCORD_BOT_INVITE_URL.includes("?") ? "&" : "?"
    return `${DISCORD_BOT_INVITE_URL}${separator}guild_id=${encodeURIComponent(guildId)}&disable_guild_select=true`
  }

  const integrationEndpointBase =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/integrations/analytics`
      : "/api/integrations/analytics"
  const conciergeUserId =
    typeof user?.id === "string" && user.id.trim().length > 0 ? user.id : "{discordId}"
  const proIntegrationUrl = `${integrationEndpointBase}?discordId=${conciergeUserId}`
  const integrationCurl = `curl -H "Authorization: Bearer <discord_token>" "${proIntegrationUrl}"`
  const analyticsExportUrl =
    selectedGuildId && user?.id ? `/api/analytics/export?guildId=${encodeURIComponent(selectedGuildId)}&discordId=${user.id}` : null

  const getTierBadgeColor = (tier: string) => {
    switch (tier) {
      case "starter":
        return "bg-sky-500/10 text-sky-400 border-sky-500/30"
      case "pro":
        return "bg-primary/20 text-primary border-primary/30"
      case "enterprise":
        return "bg-violet-500/10 text-violet-400 border-violet-500/30"
      case "free":
        return "bg-gray-500/20 text-gray-400 border-gray-500/30"
      default:
        return "bg-gray-500/20 text-gray-400 border-gray-500/30"
    }
  }

  const renderConciergeSupport = () => {
    if (!selectedGuildId || !selectedGuildHasBot) {
      return null
    }
    if (!selectedPlan.features.concierge) {
      return (
        <div className="rounded-lg border border-border/50 bg-card border-dashed p-6 space-y-2 text-sm text-foreground/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
              <ShieldCheck className="text-primary" size={18} />
            </div>
            <div>
              <p className="font-semibold text-foreground"><T>Concierge desk</T></p>
              <p className="text-sm text-foreground/60">
                <T>With Enterprise you can request concierge hours here, for example for migrations or health reviews.</T>
              </p>
            </div>
          </div>
          <Link href="/pricing" className="inline-flex min-h-6 items-center text-primary font-semibold hover:underline">
            <T>Unlock concierge access</T>
          </Link>
        </div>
      )
    }
    const monthlyHours = selectedPlan.limits.conciergeHours
    const unlimitedConcierge = monthlyHours === null
    const quotaDepleted = !unlimitedConcierge && conciergeUsage?.remaining === 0
    const conciergeLabel = planAllowsSuccessPod ? "Dedicated success pod bridge" : "Concierge hours"
    const conciergeDetail = unlimitedConcierge
      ? "Enterprise plans can request concierge help without an hourly limit."
      : `Your plan includes ${monthlyHours} concierge hours per month for migrations, health reviews, and analytics audits.`
    const requestMax =
      typeof conciergeUsage?.remaining === "number"
        ? Math.max(1, conciergeUsage.remaining)
        : typeof monthlyHours === "number"
          ? Math.max(1, monthlyHours)
          : 8
    const remainingCopy = unlimitedConcierge
      ? "Unlimited concierge coverage this cycle."
      : conciergeUsage
        ? `Remaining: ${(conciergeUsage.remaining ?? 0).toLocaleString()}h of ${(conciergeUsage.total ?? monthlyHours ?? 0).toLocaleString()}h this cycle.`
        : "Checking available hours..."
    return (
      <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <p className="text-sm font-semibold text-primary"><T>{conciergeLabel}</T></p>
            <p className="text-sm text-foreground/70">{conciergeDetail}</p>
            <p className="text-sm text-foreground/60">
              <T>We reply within 2 business days, paid plans first. No guaranteed response time. {remainingCopy}</T>
            </p>
          </div>
        </div>
        <form className="space-y-3" onSubmit={handleConciergeRequest}>
          <label className="text-sm font-semibold text-foreground/80">
            <T>Contact email</T>
            <input
              type="email"
              value={conciergeContact}
              onChange={(e) => setConciergeContact(e.target.value)}
              className="mt-1 w-full border border-border/50 bg-background px-3 py-2 text-sm rounded-lg"
              placeholder="you@example.com"
              required
            />
          </label>
          {!unlimitedConcierge && (
            <label className="text-sm font-semibold text-foreground/80">
              <T>Hours needed</T>
              <input
                type="number"
                min={1}
                max={requestMax}
                value={conciergeHours}
                onChange={(e) => {
                  const value = Number(e.target.value)
                  if (!Number.isFinite(value)) return
                  setConciergeHours(Math.max(1, Math.min(requestMax, value)))
                }}
                disabled={quotaDepleted}
                className="mt-1 w-full border border-border/50 bg-background px-3 py-2 text-sm rounded-lg"
              />
              <span className="text-sm text-foreground/60">
                <T>Requests reset every 30 days.</T>
              </span>
            </label>
          )}
          <label className="text-sm font-semibold text-foreground/80">
            <T>What do you need?</T>
            <textarea
              value={conciergeSummary}
              onChange={(e) => setConciergeSummary(e.target.value)}
              className="mt-1 w-full border border-border/50 bg-background px-3 py-2 text-sm min-h-[100px] rounded-lg"
              placeholder={tr("Share context, timelines, and desired outcomes.")}
              required
            />
          </label>
          {conciergeError && (
            <p className="text-sm text-destructive" role="alert">
              <T>{conciergeError}</T>
            </p>
          )}
          {conciergeStatus === "success" && (
            <p className="text-sm text-green-400" role="status">
              <T>Request received. We reply within 2 business days.</T>
            </p>
          )}
          <button
            type="submit"
            className="btn btn-sm btn-flow disabled:opacity-60"
            disabled={conciergeStatus === "submitting" || quotaDepleted}
          >
            <T>{conciergeStatus === "submitting" ? "Sending..." : "Submit concierge request"}</T>
          </button>
          {quotaDepleted && (
            <p className="text-sm text-foreground/70">
              <T>Concierge quota reached. It resets with the next cycle.</T>
            </p>
          )}
        </form>
      </div>
    )
  }

  const renderAccountManagerPanel = () => {
    if (!planAllowsSuccessPod || !selectedGuildId || !selectedGuildHasBot) {
      return null
    }
    const hasContact = Boolean(scaleContact)
    const managerName = scaleContact?.managerName || "Dedicated account manager"
    const escalationNotes =
      scaleContact?.escalationNotes || "Escalation bridge will be configured by your success pod."
    return (
      <div className="rounded-lg border border-primary/30 bg-primary/5 p-5 space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h2 className="font-sans tracking-normal text-lg font-semibold"><T>Escalation & coverage</T></h2>
            <p className="text-sm text-foreground/60">
              <T>Reach your account team anytime and follow the documented escalation path for urgent incidents.</T>
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (scaleContactLoading) return
              void refreshScaleContact()
            }}
            className="min-h-6 min-w-6 text-sm font-semibold text-primary hover:underline disabled:opacity-60"
            disabled={scaleContactLoading}
          >
            <T>{scaleContactLoading ? "Refreshing…" : "Refresh"}</T>
          </button>
        </div>
        {scaleContactError && (
          <p className="text-sm text-destructive" role="alert">
            <T>{scaleContactError}</T>
          </p>
        )}
        {!hasContact && !scaleContactLoading && (
          <p className="text-sm text-foreground/65">
            <T>Your account manager details are being provisioned. Ops will share direct contacts shortly.</T>
          </p>
        )}
        {hasContact && (
          <div className="border border-border/40 bg-card p-4 space-y-2 rounded-lg">
            <div>
              <p className="text-sm font-semibold text-primary">{managerName}</p>
              {scaleContact?.managerEmail && (
                <a
                  href={
                    scaleContact.managerEmail
                      ? `mailto:${encodeURIComponent(scaleContact.managerEmail)}`
                      : "#"
                  }
                  className="text-sm text-primary/80 hover:underline break-all"
                >
                  {scaleContact.managerEmail}
                </a>
              )}
              {scaleContact?.managerDiscord && (
                <p className="text-sm text-foreground/60"><T>Discord: {scaleContact.managerDiscord}</T></p>
              )}
            </div>
            {scaleContact?.escalationChannel && (
              <p className="text-sm text-foreground/65"><T>Primary escalation: {scaleContact.escalationChannel}</T></p>
            )}
            <p className="text-sm text-foreground/80 whitespace-pre-wrap">{escalationNotes}</p>
          </div>
        )}
      </div>
    )
  }

  const renderSuccessPodPanel = () => {
    if (!selectedGuildId || !selectedGuildHasBot) {
      return null
    }
    if (!planAllowsSuccessPod) {
      return (
        <div className="rounded-lg border border-primary/30 bg-primary/5 border-dashed p-6 space-y-2 text-sm text-foreground/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
              <ShieldCheck className="text-primary" size={18} />
            </div>
            <div>
              <p className="font-semibold text-foreground"><T>Success pod</T></p>
              <p className="text-sm text-foreground/60">
                <T>With Enterprise you coordinate migrations and escalations with your success pod right here in the panel.</T>
              </p>
            </div>
          </div>
          <Link href="/pricing" className="inline-flex min-h-6 items-center text-primary font-semibold hover:underline">
            <T>Meet the success pod</T>
          </Link>
        </div>
      )
    }
    return (
      <div className="rounded-lg border border-border/50 bg-card p-6 space-y-4">
        <div>
          <h2 className="font-sans tracking-normal text-lg font-semibold"><T>Coordinate with your success pod</T></h2>
          <p className="text-sm text-foreground/70">
            <T>Submit a request and your success pod will reach out with a migration plan or escalation bridge.</T>
          </p>
        </div>
        <form className="space-y-3" onSubmit={handleSuccessPodRequest}>
          <label className="text-sm font-semibold text-foreground/80">
            <T>Contact email</T>
            <input
              type="email"
              value={successContact}
              onChange={(e) => setSuccessContact(e.target.value)}
              className="mt-1 w-full border border-border/50 bg-background px-3 py-2 text-sm rounded-lg"
              required
            />
          </label>
          <label className="text-sm font-semibold text-foreground/80">
            <T>What do you need?</T>
            <textarea
              value={successSummary}
              onChange={(e) => setSuccessSummary(e.target.value)}
              className="mt-1 w-full border border-border/50 bg-background px-3 py-2 text-sm min-h-[120px] rounded-lg"
              placeholder={tr("Share context, timelines, and desired outcomes.")}
              required
            />
          </label>
          {successError && (
            <p className="text-sm text-destructive" role="alert">
              <T>{successError}</T>
            </p>
          )}
          {successStatus === "success" && (
            <p className="text-sm text-green-400" role="status">
              <T>Request received. Your success pod will reach out shortly.</T>
            </p>
          )}
          <button
            type="submit"
            className="btn btn-sm btn-flow disabled:opacity-60"
            disabled={successStatus === "submitting"}
          >
            <T>{successStatus === "submitting" ? "Sending..." : "Send request"}</T>
          </button>
        </form>
        <div className="border-t border-border/30 pt-4 space-y-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <p className="text-sm font-semibold text-foreground/80"><T>Lifecycle</T></p>
              <p className="text-sm text-foreground/60">
                <T>Track acknowledgement, scheduling, and resolution updates for your pod requests.</T>
              </p>
            </div>
            <button
              type="button"
              className="min-h-6 min-w-6 text-sm font-semibold text-primary hover:underline disabled:opacity-50"
              disabled={successPodLoading}
              onClick={() => {
                void fetchSuccessPodRequests()
              }}
            >
              <T>{successPodLoading ? "Syncing…" : "Refresh"}</T>
            </button>
          </div>
          {successPodError && (
            <p className="text-sm text-destructive" role="alert">
              <T>{successPodError}</T>
            </p>
          )}
          {successPodLoading ? (
            <p className="text-sm text-foreground/60"><T>Syncing success pod workflow…</T></p>
          ) : successPodRequests.length === 0 ? (
            <p className="text-sm text-foreground/60">
              <T>No active success pod requests yet. Submit the form above to get started.</T>
            </p>
          ) : (
            <div className="space-y-3">
              {successPodRequests.map((request) => (
                <div
                  key={request.id}
                  className="rounded-lg border border-border/40 bg-card p-3 space-y-2 shadow-inner"
                >
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div>
                      <p className="text-sm font-semibold text-foreground/90">{successStatusLabel(request.status)}</p>
                      <p className="text-sm text-foreground/60">
                        <T>Submitted {formatSuccessTimestamp(request.submittedAt) ?? "recently"}</T>
                      </p>
                    </div>
                    <span
                      className={`text-sm font-semibold px-2 py-1 rounded-full ${successStatusBadgeClass(request.status)}`}
                    >
                      {successStatusLabel(request.status)}
                    </span>
                  </div>
                  <p className="text-sm text-foreground/80">
                    <T>{request.summary.length > 400 ? `${request.summary.slice(0, 400)}…` : request.summary}</T>
                  </p>
                  <div className="flex flex-wrap gap-3 text-sm text-foreground/65">
                    {request.assignedTo && <span><T>Assigned to {request.assignedTo}</T></span>}
                    {request.assignedContact && <span><T>Contact {request.assignedContact}</T></span>}
                    {request.contact && <span><T>Requester: {request.contact}</T></span>}
                    {request.scheduledFor && (
                      <span><T>Scheduled for {formatSuccessTimestamp(request.scheduledFor) ?? "TBD"}</T></span>
                    )}
                    {request.resolvedAt && (
                      <span><T>Resolved {formatSuccessTimestamp(request.resolvedAt) ?? "recently"}</T></span>
                    )}
                  </div>
                  <ul className="space-y-2 border-t border-border/30 pt-2">
                    {(request.timeline ?? []).slice(-4).map((entry) => (
                      <li key={entry.id} className="flex items-start gap-3 text-sm text-foreground/70">
                        <span className="mt-1 h-2 w-2 rounded-full bg-primary/70" />
                        <div>
                          <p className="font-semibold text-foreground/80">
                            {successStatusLabel(entry.kind)}{" "}
                            <span className="font-normal text-foreground/60">
                              {formatSuccessTimestamp(entry.createdAt) ?? ""}
                            </span>
                          </p>
                          {entry.note && <p>{entry.note}</p>}
                          {entry.actor && <p className="text-sm text-foreground/60"><T>By {entry.actor}</T></p>}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    )
  }

  const servers: PanelServer[] = [
    ...adminGuilds.map((guild) => ({
      id: String(guild.id),
      name: guild.name,
      icon: guild.icon ?? null,
      plan: plansKnown ? MEMBERSHIP_TIERS[subscriptionTierByGuild.get(guild.id) ?? "free"].name : null,
      hasBot: Boolean(guild.hasBot || botGuildIdSet.has(String(guild.id))),
    })),
    ...teamServers
      .filter((guild) => !adminGuilds.some((own) => String(own.id) === guild.id))
      .map((guild) => ({ id: guild.id, name: guild.name, plan: MEMBERSHIP_TIERS[guild.tier].name, hasBot: true, team: true })),
  ]
  const server = servers.find((entry) => entry.id === selectedGuildId && entry.hasBot) ?? null
  const teamOnly = Boolean(server?.team)
  const serverTier = teamOnly ? (teamServers.find((guild) => guild.id === server?.id)?.tier ?? "free") : selectedGuildTier
  const has = (needed: MembershipTier) => TIER_SEQUENCE.indexOf(serverTier) >= TIER_SEQUENCE.indexOf(needed)

  const groups: PanelGroup[] = [
    {
      label: "Music",
      items: [
        { id: "start", label: "Overview", Icon: LayoutDashboard },
        { id: "player", label: "Player", Icon: Disc3 },
        { id: "playlists", label: "Playlists", Icon: ListMusic },
        { id: "history", label: "History", Icon: History },
        { id: "schedule", label: "Schedule", Icon: CalendarClock },
        { id: "commands", label: "Commands", Icon: Terminal },
      ],
    },
    { label: "People", items: [{ id: "stats", label: "Statistics", Icon: BarChart3 }, { id: "share", label: "Share", Icon: Share2 }, { id: "dj", label: "DJ roles", Icon: Headphones }, ...(teamOnly ? [] : [{ id: "team", label: "Team", Icon: Users }])] },
    ...(teamOnly
      ? []
      : [
          {
            label: "Settings",
            items: [
              { id: "sound", label: "Sound and queue", Icon: SlidersHorizontal },
              { id: "look", label: "Name and look", Icon: Palette },
              { id: "automation", label: "Automation", Icon: Sparkles },
              { id: "region", label: "Region", Icon: Globe },
              { id: "plugins", label: "Plugins", Icon: Puzzle },
            ],
          },
          {
            label: "Data and safety",
            items: [
              { id: "data", label: "Data and webhooks", Icon: Webhook },
              { id: "api", label: "API keys", Icon: KeyRound },
              { id: "security", label: "Security log", Icon: ShieldCheck },
            ],
          },
          { label: "Plan", items: [{ id: "plan", label: "Plan and billing", Icon: CreditCard }, { id: "care", label: "Personal help", Icon: LifeBuoy }] },
        ]),
  ]
  const known = groups.some((group) => group.items.some((item) => item.id === view))
  const shown = known ? view : "start"

  const pluginsOffered = usePluginsOffered()
  const menu = pluginsOffered ? groups : groups.map((group) => ({ ...group, items: group.items.filter((item) => item.id !== "plugins") }))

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
        <main id={MAIN_CONTENT_ID}>
          <PageHeader
            object="lock"
            title={text({ en: "The Control Panel is behind this door.", de: "Hinter dieser Tür liegt das Control Panel." })}
            intro={authError ? <T>{authError}</T> : text({ en: "Sign in with Discord. You then see all servers you manage.", de: "Melde dich mit Discord an. Dann siehst du alle Server, die du verwaltest." })}
            actions={
              <a href={loginHref || "#"} className="btn btn-lg btn-flow">
                {text({ en: "Sign in with Discord", de: "Mit Discord anmelden" })}
              </a>
            }
          />
          <div className="wrap">
            <Shot name="panel-player" alt={text({ en: "Player in the Control Panel", de: "Player im Control Panel" })} className="w-full rounded-xl border border-border" />
          </div>
        </main>
        <Footer />
      </div>
    )
  }

  if (picking || !server) {
    return <ServerPicker servers={servers} inviteUrl={buildGuildInviteUrl} name={user?.discordUsername} onPick={(id) => go(id, "start")} onCheck={() => user?.id && void fetchOverviewData(user.id)} onLogout={handleLogout} />
  }

  const featureProps = {
    settings: serverSettings,
    tier: serverTier,
    saving: serverSettingsSaving,
    loading: serverSettingsLoading,
    onChange: handleServerFeatureChange as React.ComponentProps<typeof FeatureSettings>["onChange"],
    onToggleEvent: handleWebhookEventToggle,
  }
  const saveNote = (serverSettingsError || settingsLiveNotice || serverSettingsSaving) && (
    <p role={serverSettingsError ? "alert" : "status"} className={serverSettingsError ? "mb-4 text-red-400" : "mb-4 text-foreground/60"}>
      <T>{serverSettingsError ?? settingsLiveNotice ?? "Saving..."}</T>
    </p>
  )

  return (
    <PanelRoom
      server={server}
      servers={servers}
      groups={menu}
      userId={user?.id ?? ""}
      socket={settingsSocket}
      accent={has("starter") ? serverSettings.brandingAccentColor : null}
      playlists={has("starter")}
      active={shown}
      onSelect={(id) => go(server.id, id)}
      onServer={(id) => go(id, "start")}
    >
      <PanelShell
        contentId={MAIN_CONTENT_ID}
        groups={menu}
        active={shown}
        onSelect={(id) => go(server.id, id)}
        top={(collapsed) => <ServerSwitch server={server} collapsed={collapsed} onOpen={() => go(null, "start")} />}
        user={{ name: user?.discordUsername, avatarUrl: user?.avatar }}
        onLogout={handleLogout}
        links={[
          { href: "/account", label: text({ en: "Account", de: "Konto" }), Icon: Settings },
          { href: "/support-desk", label: text({ en: "Support", de: "Support" }), Icon: LifeBuoy },
          ...(user?.role === "admin" || user?.role === "operator" ? [{ href: "/control-panel/admin", label: "Admin", Icon: ShieldCheck }] : []),
        ]}
      >
        {shown === "start" && <StartView key={server.id} server={server} onOpen={(id) => go(server.id, id)} />}
        {shown === "player" && <PlayerView key={server.id} server={server} />}
        {shown === "playlists" && <PlaylistsView key={server.id} guildId={server.id} unlocked={has("starter")} />}
        {shown === "history" && <HistoryView key={server.id} guildId={server.id} />}
        {shown === "schedule" && <ScheduleView key={server.id} guildId={server.id} unlocked={has("pro")} />}
        {shown === "commands" && <CommandsView accent={serverSettings.brandingAccentColor} />}
        {shown === "stats" && (
          <StatsView key={server.id} guildId={server.id}>
            {!teamOnly && (
              <Block className="mt-5" title={tr("More numbers")} actions={planAllowsAdvancedAnalytics && <button type="button" onClick={handleRefreshAnalytics} className="btn btn-sm btn-line"><T>Refresh</T></button>}>
                {renderAdvancedAnalyticsContent()}
              </Block>
            )}
          </StatsView>
        )}
        {shown === "share" && <ShareView key={server.id} guildId={server.id} server={server.name} />}
        {shown === "dj" && <DjView key={server.id} guildId={server.id} readOnly={teamOnly} />}
        {shown === "team" && <TeamView key={server.id} guildId={server.id} />}

        {shown === "sound" && (
          <>
            <ViewHeader title={tr("Sound and queue")} intro={tr("Changes are saved at once and apply from the next song.")} />
            <T>{saveNote}</T>
            <div className="space-y-5">
              <Block title={tr("How the bot starts")} note={tr("Applies to all your servers.")}>
                {botSettingsError && <p role="alert" className="mb-3 text-red-400"><T>{botSettingsError}</T></p>}
                {BOT_DEFAULTS.map((setting) => (
                  <SettingRow key={setting.key} id={`bot-${setting.key}`} label={<T>{setting.title}</T>} description={<T>{setting.description}</T>}>
                    <Switch id={`bot-${setting.key}`} checked={botSettings[setting.key]} disabled={botSettingsSaving || botSettingsLoading} onChange={(value) => handleBotSettingChange(setting.key, value)} label={tr(setting.title)} />
                  </SettingRow>
                ))}
                <SettingRow id="bot-volume" label={<T>Default volume</T>} description={<T>Applies when the bot joins a new voice channel.</T>} wide>
                  <span className="flex items-center gap-3">
                    <input id="bot-volume" type="range" min={0} max={200} step={5} value={botSettings.defaultVolume} disabled={botSettingsSaving || botSettingsLoading} onChange={(event) => handleBotSettingChange("defaultVolume", Number(event.target.value))} className="slider w-full" style={{ "--fill": `${botSettings.defaultVolume / 2}%` } as React.CSSProperties} />
                    <span className="w-14 text-right tabular-nums">{botSettings.defaultVolume}%</span>
                  </span>
                </SettingRow>
              </Block>
              <FeatureSettings groups={["streaming", "queue"]} {...featureProps} />
            </div>
          </>
        )}
        {shown === "look" && (
          <>
            <ViewHeader title={tr("Name and look")} intro={tr("How the bot appears on your server.")} />
            <T>{saveNote}</T>
            <div className="space-y-5">
              <FeatureSettings groups={["branding"]} {...featureProps} />
              {renderDomainBrandingPanel()}
            </div>
          </>
        )}
        {shown === "automation" && (
          <>
            <ViewHeader title={tr("Automation")} intro={tr("Let the bot take care of routine work.")} />
            <T>{saveNote}</T>
            <div className="space-y-5">
              <FeatureSettings groups={["automation", "security"]} {...featureProps} />
              {renderAutomationAuditPanel()}
            </div>
          </>
        )}
        {shown === "region" && (
          <>
            <ViewHeader title={tr("Region")} intro={tr("The closer the server, the sooner the sound arrives.")} />
            {planAllowsRegionalRouting ? renderRegionalRoutingPanel() : <PlanLock plan="enterprise"><T>Pin playback to Europe, America or Asia and see how busy each server is.</T></PlanLock>}
          </>
        )}
        {shown === "plugins" && (
          <>
            <ViewHeader title={tr("Plugins")} intro={tr("Extensions for this server.")} />
            <PluginMarketplace guildId={server.id} />
          </>
        )}
        {shown === "data" && (
          <>
            <ViewHeader title={tr("Data and webhooks")} intro={tr("Send events to your own tools and take your numbers with you.")} />
            <T>{saveNote}</T>
            <div className="space-y-5">
              <FeatureSettings groups={["analytics"]} {...featureProps} />
              {planAllowsAnalyticsExports && (
                <Block title={tr("Read numbers by API")} note={tr("Put your token in the Authorization header.")}>
                  <code className="block break-all rounded-lg border border-border bg-background p-4 font-mono text-[15px]">{integrationCurl}</code>
                </Block>
              )}
              {planAllowsAnalyticsExports && planAllowsPredictiveAnalytics && analyticsExportUrl && (
                <Block title={tr("Export raw data")} note={tr("One event per line (JSONL). Opens in Python, BigQuery and many other tools.")} actions={<a href={analyticsExportUrl} download className="btn btn-sm btn-flow"><FileDown size={16} /> <T>Download JSONL</T></a>}>
                  <pre className="overflow-x-auto rounded-lg border border-border bg-background p-4 font-mono text-sm">{`{"event":"queue_trim","data":{"removed":2,"remaining":148},"ts":"2026-03-28T19:23:41.102Z"}\n{"event":"play","data":{"source":"spotify","track":"abc123"},"ts":"2026-03-28T19:25:02.889Z"}`}</pre>
                </Block>
              )}
            </div>
          </>
        )}
        {shown === "api" && (
          <>
            <ViewHeader title={tr("API keys")} intro={tr("Keys for your own programs. Treat them like a password.")} actions={<Link href="/developer" className="btn btn-line"><T>Documentation</T></Link>} />
            {planAllowsApiTokens ? renderApiTokenPanel() : <PlanLock plan="pro"><T>Read the queue, add songs and receive events in your own code.</T></PlanLock>}
          </>
        )}
        {shown === "security" && (
          <>
            <ViewHeader title={tr("Security log")} intro={tr("Who signed in, who changed what, and proof for your records.")} />
            {planAllowsSecurityDesk ? renderSecurityDeskPanel() : <PlanLock plan="pro"><T>See every change with name and time, and export it as CSV.</T></PlanLock>}
          </>
        )}
        {shown === "plan" && (
          <PlanView
            tier={serverTier}
            subscription={subscriptions.find((entry) => entry.discordServerId === server.id) ?? null}
            total={{ plans: overviewActivePlans, monthly: overviewMonthlyTotal }}
            dueSoon={showPayNowButton}
            onPay={handleRenewalPayment}
          />
        )}
        {shown === "care" && (
          <>
            <ViewHeader title={tr("Personal help")} intro={tr("Your contact, your hours and your appointments with us.")} />
            {planAllowsConcierge || planAllowsSuccessPod ? (
              <div className="space-y-5">
                {renderAccountManagerPanel()}
                {renderConciergeSupport()}
                {renderSuccessPodPanel()}
              </div>
            ) : (
              <PlanLock plan="enterprise"><T>A person who knows your setup, help with moving over and before big events.</T></PlanLock>
            )}
          </>
        )}
      </PanelShell>
    </PanelRoom>
  )
}

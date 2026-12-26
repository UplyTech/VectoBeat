"use client"

import { ModalBox } from "@/components/ui/modal-box"
import { useLocale, useTr } from "@/lib/ui-language"
import { adoptLoginFromUrl } from "@/lib/login-handoff"
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react"
import {
  BadgeCheck,
  Building2,
  CreditCard,
  Gavel,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  Mail,
  MessagesSquare,
  Network,
  Newspaper,
  Power,
  Puzzle,
  ScrollText,
  Send,
  Server,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react"
import { PanelShell, type PanelGroup } from "@/components/panel/shell"
import { ViewHeader } from "@/components/panel/ui"
import { PageHeader } from "@/components/site/page-header"
import { T } from "@/components/site/t"
import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import Link from "next/link"
import Image from "next/image"
import type { UserRole } from "@/lib/db"
import appPackage from "../../../package.json"
import { AdminPluginManager } from "@/components/admin-plugin-manager"
import { AdminComplianceManager } from "@/components/admin-compliance-manager"
import { AdminEnterpriseManager } from "@/components/admin-enterprise-manager"
import { AdminFederationManager } from "@/components/admin-federation-manager"
import { AdminAutoQueuePanel } from "@/components/admin-auto-queue-panel"
import { apiClient } from "@/lib/api-client"
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"

interface BlogPost {
  id: string
  slug: string
  title: string
  excerpt: string
  content: string
  author: string
  category: string
  readTime?: string | null
  views: number
  publishedAt: string
  image?: string | null
}

type AdminTabKey =
  | "overview"
  | "blog"
  | "newsletter"
  | "ticket"
  | "contacts"
  | "botControl"
  | "system"
  | "logs"
  | "users"
  | "subscriptions"
  | "billing"
  | "apiKeys"
  | "plugins"
  | "forum"
  | "compliance"
  | "enterprise"
  | "federation"
  | "appeals"
  | "autoQueue"

type NewsletterSubscriber = {
  email: string
  name?: string | null
}

type AdminUserRow = {
  id: string
  username: string | null
  displayName: string | null
  email: string | null
  phone: string | null
  avatarUrl: string | null
  guildCount: number
  lastSeen: string
  role: UserRole
  twoFactorEnabled: boolean
  handle: string | null
  profilePublic: boolean
  profileName?: string | null
  headline?: string | null
  bio?: string | null
  location?: string | null
  website?: string | null
  profileCreatedAt?: string | null
  profileUpdatedAt?: string | null
  welcomeSentAt?: string | null
  contactCreatedAt?: string | null
  contactUpdatedAt?: string | null
  stripeCustomerId?: string | null
  preferences?: {
    emailUpdates: boolean
    productUpdates: boolean
    weeklyDigest: boolean
    smsAlerts: boolean
    preferredLanguage: string
    createdAt?: string | null
    updatedAt?: string | null
  }
  notifications?: {
    maintenanceAlerts: boolean
    downtimeAlerts: boolean
    releaseNotes: boolean
    securityNotifications: boolean
    betaProgram: boolean
    communityEvents: boolean
    createdAt?: string | null
    updatedAt?: string | null
  }
  privacy?: {
    profilePublic: boolean
    searchVisibility: boolean
    analyticsOptIn: boolean
    dataSharing: boolean
    createdAt?: string | null
    updatedAt?: string | null
  }
  security?: {
    twoFactorEnabled: boolean
    loginAlerts: boolean
    backupCodesRemaining: number
    activeSessions: number
    lastPasswordChange?: string | null
    createdAt?: string | null
    updatedAt?: string | null
  }
  botSettings?: {
    autoJoinVoice: boolean
    announceTracks: boolean
    djMode: boolean
    normalizeVolume: boolean
    defaultVolume: number
    createdAt?: string | null
    updatedAt?: string | null
  }
  roleCreatedAt?: string | null
  roleUpdatedAt?: string | null
  sessionInfo?: {
    count: number
    lastActive?: string | null
    lastLocation?: string | null
    lastUserAgent?: string | null
    lastIp?: string | null
  }
  lastLogin?: {
    createdAt: string
    ipAddress?: string | null
    userAgent?: string | null
    location?: string | null
    notified: boolean
  } | null
  linkedAccounts?: Array<{ provider: string; handle: string; createdAt: string }>
}

type AdminSubscriptionRow = {
  id: string
  discordId: string
  discordServerId: string
  name: string
  tier: string
  status: string
  stripeCustomerId: string | null
  pricePerMonth: number
  currentPeriodStart: string
  currentPeriodEnd: string
}

type AdminBillingItem = AdminSubscriptionRow & {
  dueDate: string
  overdue: boolean
}

type MetricStat = {
  label: string
  value: number | string
  detail: string
  format?: "currency"
}

type AdminSystemKey = {
  id: string
  label: string
  envVar: string
  envVars: string[]
  description: string
  category: string
  required: boolean
  configured: boolean
  lastFour: string | null
  preview: string | null
}

type AdminSystemEndpoints = {
  statusApi?: string | null
  statusFallbacks?: string[]
  queueSync?: string | null
  serverSettings?: string | null
  telemetry?: string | null
}

type AdminEnvEntry = {
  key: string
  value: string
}

const BOT_ACTIONS = [
  { key: "start", label: "Start bot", description: "Start the bot service if it is stopped." },
  { key: "restart", label: "Restart bot", description: "Restart the bot process across all shards." },
  { key: "hot_patch", label: "Hot patch", description: "Zero-downtime patch: reload config + extensions without restart." },
  { key: "reload", label: "Reload bot", description: "Reload configuration and caches without a full restart." },
  { key: "reload_commands", label: "Reload commands", description: "Refresh slash commands and permissions." },
  { key: "stop", label: "Stop bot", description: "Gracefully stop the bot service." },
  { key: "restart_frontend", label: "Restart frontend", description: "Restart the control panel/frontend service." },
]

type AdminTab = { key: AdminTabKey; label: string; description: string; Icon: LucideIcon }

const ADMIN_SECTIONS: Array<{ label: string; tabs: AdminTab[] }> = [
  {
    label: "Now",
    tabs: [
      { key: "overview", label: "Overview", description: "What needs you today, and whether everything runs.", Icon: LayoutDashboard },
      { key: "ticket", label: "Tickets", description: "Answer support tickets.", Icon: LifeBuoy },
      { key: "contacts", label: "Contacts", description: "Messages from the forms on the website, reviews and Enterprise requests included.", Icon: Mail },
      { key: "appeals", label: "Appeals", description: "Bans, and people who object to them.", Icon: Gavel },
    ],
  },
  {
    label: "Content",
    tabs: [
      { key: "blog", label: "Blog", description: "Write and edit articles.", Icon: Newspaper },
      { key: "newsletter", label: "Newsletter", description: "Write to your subscribers.", Icon: Send },
      { key: "forum", label: "Forum", description: "Categories, threads and what is happening there.", Icon: MessagesSquare },
      { key: "plugins", label: "Plugins", description: "Extensions in the list and what they need.", Icon: Puzzle },
    ],
  },
  {
    label: "Customers",
    tabs: [
      { key: "users", label: "Users", description: "Accounts and their roles.", Icon: Users },
      { key: "subscriptions", label: "Subscriptions", description: "Which server has which plan.", Icon: BadgeCheck },
      { key: "billing", label: "Billing", description: "Invoices and manual bookings.", Icon: CreditCard },
      { key: "enterprise", label: "Enterprise", description: "Own sign-in, own name and own domain.", Icon: Building2 },
    ],
  },
  {
    label: "Bot",
    tabs: [
      { key: "botControl", label: "Bot controls", description: "Start, stop and reload the bot.", Icon: Power },
      { key: "autoQueue", label: "Auto queue", description: "What the bot has learned about good follow-up songs.", Icon: Sparkles },
      { key: "federation", label: "Federation", description: "Bot instances and shards by region.", Icon: Network },
    ],
  },
  {
    label: "System",
    tabs: [
      { key: "system", label: "System", description: "Services, addresses and versions.", Icon: Server },
      { key: "logs", label: "Logs", description: "What the bot and the team did last.", Icon: ScrollText },
      { key: "apiKeys", label: "API keys", description: "Keys of the services. Change them here.", Icon: KeyRound },
      { key: "compliance", label: "Compliance", description: "Exports, data protection and where data is stored.", Icon: ShieldCheck },
    ],
  },
]
const ADMIN_TABS = ADMIN_SECTIONS.flatMap((section) => section.tabs)
const ADMIN_GROUPS: PanelGroup[] = ADMIN_SECTIONS.map((section) => ({ label: section.label, items: section.tabs.map(({ key, label, Icon }) => ({ id: key, label, Icon })) }))

const initialForm = {
  id: "",
  title: "",
  slug: "",
  excerpt: "",
  content: "",
  author: "",
  category: "Announcement",
  image: "",
  publishedAt: "",
}

function stripMarkdown(content: string): string {
  // Use non-greedy matchers and limit repetition to prevent ReDoS
  return content
    .replaceAll(/```[\s\S]{0,5000}?```/g, " ") // Limit code block size
    .replaceAll(/`[^`\n]{0,200}`/g, " ") // Limit inline code size, no newlines
    .replaceAll(/<[^>\n]{0,200}>/g, " ") // Limit tag size, no newlines
    .replaceAll(/\[([^\]\n]{0,200})\]\([^\)\n]{0,200}\)/g, "$1") // Limit link text/url size
    .replaceAll(/[#>*_~]/g, " ")
}

const estimateReadTime = (content: string | undefined | null) => {
  if (!content?.trim()) {
    return "1 min read"
  }
  const plain = stripMarkdown(content)
  const words = plain.trim().split(/\s+/).filter(Boolean).length
  const minutes = Math.max(1, Math.round(words / 200))
  return `${minutes} min read`
}

const sanitizeSlug = (value?: string | null, fallback?: string | number) => {
  const candidate =
    typeof value === "string" && value.trim().length
      ? value.trim()
      : fallback != null
        ? String(fallback)
        : ""
  return encodeURIComponent(candidate)
}

const buildBlogHref = (slug?: string | null, fallback?: string | number) => {
  const safeSlug = sanitizeSlug(slug, fallback)
  return safeSlug ? `/blog/${safeSlug}` : "/blog"
}

const buildProfileHref = (handle?: string | null) => {
  if (!handle) return null
  const safeHandle = sanitizeSlug(handle)
  return safeHandle ? `/profile/${safeHandle}` : null
}

const normalizeDateInputValue = (value?: string | null) => {
  if (!value) return ""
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  const year = parsed.getFullYear()
  const month = String(parsed.getMonth() + 1).padStart(2, "0")
  const day = String(parsed.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

const Modal = ({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
    <div className="absolute inset-0 bg-background/80 backdrop-blur-md" onClick={onClose} />
    <ModalBox onClose={onClose} aria-label={title} className="relative z-10 w-full max-w-2xl border border-border/60 bg-card shadow-2xl rounded-lg">
      <div className="flex items-center justify-between border-b border-border/50 px-6 py-4">
        <h2 className="font-sans text-lg font-semibold tracking-normal"><T>{title}</T></h2>
        <button
          onClick={onClose}
          className="text-foreground/60 hover:text-foreground text-2xl leading-none px-2"
        >
          <span aria-hidden>×</span>
          <span className="sr-only"><T>Close</T></span>
        </button>
      </div>
      <div className="max-h-[80vh] overflow-y-auto px-6 py-5">{children}</div>
    </ModalBox>
  </div>
)

export default function AdminControlPanelPage() {
  const tr = useTr()
  const locale = useLocale()
  const [loading, setLoading] = useState(true)
  const [accessDenied, setAccessDenied] = useState(false)
  const [activeTab, setActiveTab] = useState<AdminTabKey>("overview")
  const [adminProfile, setAdminProfile] = useState<{ name: string; email: string | null }>({ name: "", email: null })
  const [authToken, setAuthToken] = useState<string | null>(null)
  const [discordId, setDiscordId] = useState<string | null>(null)
  const [posts, setPosts] = useState<BlogPost[]>([])
  const [postsLoading, setPostsLoading] = useState(true)
  const [postsError, setPostsError] = useState<string | null>(null)
  const [form, setForm] = useState(initialForm)
  const [savingPost, setSavingPost] = useState(false)
  const [actionMessage, setActionMessage] = useState<string | null>(null)
  const [campaignForm, setCampaignForm] = useState({ subject: "", body: "" })
  const [campaigns, setCampaigns] = useState<any[]>([])
  const [campaignMessage, setCampaignMessage] = useState<string | null>(null)
  const [campaignLoading, setCampaignLoading] = useState(false)
  const [newsletterSubscribers, setNewsletterSubscribers] = useState<NewsletterSubscriber[]>([])
  const [supportTickets, setSupportTickets] = useState<any[]>([])
  const [supportTicketsLoading, setSupportTicketsLoading] = useState(false)
  const [supportTicketsError, setSupportTicketsError] = useState<string | null>(null)
  const [forumStats, setForumStats] = useState<any | null>(null)
  const [forumEvents, setForumEvents] = useState<any[]>([])
  const [forumCategories, setForumCategories] = useState<any[]>([])
  const [forumThreads, setForumThreads] = useState<any[]>([])
  const [forumPosts, setForumPosts] = useState<any[]>([])
  const [forumSelectedCategory, setForumSelectedCategory] = useState<string>("")
  const [forumSelectedThread, setForumSelectedThread] = useState<string>("")
  const [forumLoading, setForumLoading] = useState(false)
  const [forumActionMessage, setForumActionMessage] = useState<string | null>(null)
  const [users, setUsers] = useState<AdminUserRow[]>([])
  const [usersLoading, setUsersLoading] = useState(false)
  const [usersError, setUsersError] = useState<string | null>(null)
  const [userSearch, setUserSearch] = useState("")
  const [userPreview, setUserPreview] = useState<AdminUserRow | null>(null)
  const [userRoleFilter, setUserRoleFilter] = useState("all")
  const [userRoleUpdating, setUserRoleUpdating] = useState<string | null>(null)
  const [subscriptionsData, setSubscriptionsData] = useState<AdminSubscriptionRow[]>([])
  const [subscriptionsLoading, setSubscriptionsLoading] = useState(false)
  const [subscriptionsError, setSubscriptionsError] = useState<string | null>(null)
  const [subscriptionSearch, setSubscriptionSearch] = useState("")
  const [subscriptionStatusFilter, setSubscriptionStatusFilter] = useState("all")
  const [subscriptionUpdating, setSubscriptionUpdating] = useState<string | null>(null)
  const [subscriptionPreview, setSubscriptionPreview] = useState<AdminSubscriptionRow | null>(null)
  const [isSubscriptionModalOpen, setIsSubscriptionModalOpen] = useState(false)
  const [newSubscription, setNewSubscription] = useState({
    discordId: "",
    discordServerId: "",
    name: "",
    tier: "starter",
    status: "active",
    pricePerMonth: 0,
    currentPeriodStart: "",
    currentPeriodEnd: "",
    stripeCustomerId: "",
  })
  const [billingSearch, setBillingSearch] = useState("")
  const [billingInvoiceSessionId, setBillingInvoiceSessionId] = useState("")
  const [billingMessage, setBillingMessage] = useState<string | null>(null)
  const [billingPreview, setBillingPreview] = useState<AdminBillingItem | null>(null)
  const [blogSearch, setBlogSearch] = useState("")
  const [blogCategoryFilter, setBlogCategoryFilter] = useState("all")
  const [newsletterSearch, setNewsletterSearch] = useState("")
  const [newsletterFilter, setNewsletterFilter] = useState("all")
  const [ticketSearch, setTicketSearch] = useState("")
  const [ticketStatusFilter, setTicketStatusFilter] = useState("all")
  const [ticketPriorityFilter, setTicketPriorityFilter] = useState("all")
  const [isBlogModalOpen, setIsBlogModalOpen] = useState(false)
  const [isNewsletterModalOpen, setIsNewsletterModalOpen] = useState(false)
  const [isTicketModalOpen, setIsTicketModalOpen] = useState(false)
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null)
  const [ticketThread, setTicketThread] = useState<any | null>(null)
  const [ticketThreadLoading, setTicketThreadLoading] = useState(false)
  const [ticketThreadError, setTicketThreadError] = useState<string | null>(null)
  const [ticketReply, setTicketReply] = useState("")
  const [ticketReplyStatus, setTicketReplyStatus] = useState("")
  const [ticketAttachmentFiles, setTicketAttachmentFiles] = useState<File[]>([])
  const [ticketAttachmentKey, setTicketAttachmentKey] = useState(0)
  const [developerToken, setDeveloperToken] = useState<string | null>(null)
  const [developerTokenMessage, setDeveloperTokenMessage] = useState<string | null>(null)
  const [ticketDraft, setTicketDraft] = useState({
    name: "",
    email: "",
    subject: "",
    category: "General",
    priority: "normal",
    message: "",
  })
  const [ticketModalMessage, setTicketModalMessage] = useState<string | null>(null)
  const [ticketSubmitting, setTicketSubmitting] = useState(false)
  const [contactMessages, setContactMessages] = useState<any[]>([])
  const [contactLoading, setContactLoading] = useState(false)
  const [contactError, setContactError] = useState<string | null>(null)
  const [contactResponse, setContactResponse] = useState("")
  const [contactStatus, setContactStatus] = useState("")
  const [contactPriority, setContactPriority] = useState("")
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null)
  const [contactActionMessage, setContactActionMessage] = useState<string | null>(null)
  const [contactSearch, setContactSearch] = useState("")
  const [contactStatusFilter, setContactStatusFilter] = useState("all")
  const [isContactModalOpen, setIsContactModalOpen] = useState(false)
  const [newContact, setNewContact] = useState({
    name: "",
    email: "",
    subject: "",
    topic: "",
    priority: "normal",
    company: "",
    message: "",
  })
  const [systemKeys, setSystemKeys] = useState<AdminSystemKey[]>([])
  const [systemEndpoints, setSystemEndpoints] = useState<AdminSystemEndpoints>({})
  const [systemKeyLoading, setSystemKeyLoading] = useState(false)
  const [systemKeyError, setSystemKeyError] = useState<string | null>(null)
  const [systemKeyMessage, setSystemKeyMessage] = useState<string | null>(null)
  const [generatedSystemKey, setGeneratedSystemKey] = useState<{ service: string; value: string; envVar?: string } | null>(
    null,
  )
  const [systemKeyGenerating, setSystemKeyGenerating] = useState<string | null>(null)
  const [envEntries, setEnvEntries] = useState<AdminEnvEntry[]>([])
  const [envLoading, setEnvLoading] = useState(false)
  const [envError, setEnvError] = useState<string | null>(null)
  const [envMessage, setEnvMessage] = useState<string | null>(null)
  const [isEnvModalOpen, setIsEnvModalOpen] = useState(false)
  const [envForm, setEnvForm] = useState({ key: "", value: "" })
  const [botActionLoading, setBotActionLoading] = useState<string | null>(null)
  const [botActionMessage, setBotActionMessage] = useState<string | null>(null)
  const [confirmModal, setConfirmModal] = useState<{
    onConfirm: () => void
    title: string
    message: string
    label?: string
    action?: string
  } | null>(null)
  const [systemHealth, setSystemHealth] = useState<any | null>(null)
  const [systemHealthError, setSystemHealthError] = useState<string | null>(null)
  const [healthMetrics, setHealthMetrics] = useState<any[]>([])
  const [healthMetricsLoading, setHealthMetricsLoading] = useState(false)
  const [systemEndpointSearch, setSystemEndpointSearch] = useState("")
  const [logEvents, setLogEvents] = useState<any[]>([])
  const [logsLoading, setLogsLoading] = useState(false)
  const [logsError, setLogsError] = useState<string | null>(null)
  const [logSearch, setLogSearch] = useState("")
  const [logTypeFilter, setLogTypeFilter] = useState("all")
  const [logsLive, setLogsLive] = useState(false)
  const [apiKeySearch, setApiKeySearch] = useState("")
  const [envSearch, setEnvSearch] = useState("")
  const [isApiKeyModalOpen, setIsApiKeyModalOpen] = useState(false)
  const [apiKeyForm, setApiKeyForm] = useState({
    label: "",
    envVar: "",
    value: "",
    description: "",
    required: true,
  })
  const [infractions, setInfractions] = useState<any[]>([])
  const [banAppeals, setBanAppeals] = useState<any[]>([])
  const [appealsLoading, setAppealsLoading] = useState(false)
  const [_appealsError, setAppealsError] = useState<string | null>(null)
  const [selectedAppeal, setSelectedAppeal] = useState<any>(null)
  const [packageSearch, setPackageSearch] = useState("")
  const [runtimeInfo, setRuntimeInfo] = useState<{
    nodeVersion: string | null
    platform: string | null
    arch: string | null
    pid: number | null
    uptimeSeconds: number | null
    region: string | null
  } | null>(null)
  const [connectivity, setConnectivity] = useState<Array<{ label: string; key: string; url?: string | null; status: string }>>(
    [],
  )

  const verifyRole = useCallback(async () => {
    try {
      // A fresh login brings only user_id; the session is the HttpOnly cookie (R6-3).
      adoptLoginFromUrl()

      const storedToken = localStorage.getItem("discord_token")
      const fetchSession = async (token?: string | null) => {
        const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {}
        return await apiClient<any>("/api/verify-session", {
          headers,
          credentials: "include",
        })
      }

      let activeToken: string | null = storedToken || null
      let session = await fetchSession(activeToken)

      if (!session?.authenticated && activeToken) {
        localStorage.removeItem("discord_token")
        activeToken = null
        session = await fetchSession(null)
      }

      if (!session?.authenticated || !["admin", "operator"].includes(session.role)) {
        setAccessDenied(true)
        setLoading(false)
        return
      }

      if (activeToken) {
        setAuthToken(activeToken)
      } else {
        setAuthToken(null)
      }
      setDiscordId(session.id)
      const profileName = session.displayName || session.username || "VectoBeat Admin"
      const profileEmail = session.email || null
      setAdminProfile({ name: profileName, email: profileEmail })
      setTicketDraft((prev) => ({
        ...prev,
        name: prev.name || profileName,
        email: prev.email || profileEmail || "",
      }))
      setLoading(false)
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Failed to verify role:", error)
      setAccessDenied(true)
      setLoading(false)
    }
  }, [])

  const loadPosts = useCallback(async () => {
    setPostsLoading(true)
    setPostsError(null)
    try {
      const data = await apiClient<any>("/api/blog", { cache: "no-store" })
      setPosts(Array.isArray(data.posts) ? data.posts : [])
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Failed to load blog posts:", error)
      setPostsError("Unable to load blog posts")
    } finally {
      setPostsLoading(false)
    }
  }, [])

  const loadCampaigns = useCallback(async () => {
    if (!discordId) return
    setCampaignLoading(true)
    try {
      const headers: HeadersInit = {}
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`
      }
      const data = await apiClient<any>(`/api/newsletter/campaigns?discordId=${discordId}&includeSubscribers=true`, {
        headers,
        credentials: "include",
      })
      setCampaigns(Array.isArray(data.campaigns) ? data.campaigns : [])
      if (Array.isArray(data.subscribers)) {
        setNewsletterSubscribers(data.subscribers)
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Failed to load campaigns:", error)
    } finally {
      setCampaignLoading(false)
    }
  }, [discordId, authToken])

  const loadSupportTickets = useCallback(async () => {
    if (!discordId) return
    setSupportTicketsLoading(true)
    setSupportTicketsError(null)
    try {
      const headers: HeadersInit = {}
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`
      }
      const data = await apiClient<any>(`/api/admin/support-tickets?discordId=${discordId}`, {
        headers,
        credentials: "include",
      })
      setSupportTickets(Array.isArray(data.tickets) ? data.tickets : [])
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Failed to load support tickets:", error)
      setSupportTicketsError("Unable to load support tickets.")
    } finally {
      setSupportTicketsLoading(false)
    }
  }, [authToken, discordId])

  const loadForumData = useCallback(
    async (opts?: { threadId?: string; category?: string }) => {
      if (!discordId) return
      setForumLoading(true)
      setForumActionMessage(null)
      try {
        const params = new URLSearchParams({ discordId })
        const category = opts?.category ?? forumSelectedCategory
        const threadId = opts?.threadId ?? forumSelectedThread
        if (category) params.set("category", category)
        if (threadId) params.set("threadId", threadId)
        const payload = await apiClient<any>(`/api/admin/forum?${params.toString()}`, {
          cache: "no-store",
          credentials: "include",
        })
        setForumStats(payload.stats ?? null)
        setForumEvents(Array.isArray(payload.events) ? payload.events : [])
        setForumCategories(Array.isArray(payload.categories) ? payload.categories : [])
        setForumThreads(Array.isArray(payload.threads) ? payload.threads : [])
        setForumPosts(Array.isArray(payload.posts) ? payload.posts : [])
        // auto-select defaults
        if (!forumSelectedCategory && payload.categories?.length) {
          setForumSelectedCategory(payload.categories[0].slug || payload.categories[0].id || "")
        }
        if (!threadId && payload.threads?.length) {
          setForumSelectedThread(payload.threads[0].id)
        }
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error("Failed to load forum data:", error)
      } finally {
        setForumLoading(false)
      }
    },
    [discordId, forumSelectedCategory, forumSelectedThread],
  )

  const handleDeleteForumThread = useCallback(
    async (threadId: string) => {
      if (!discordId) return
      setConfirmModal({
        title: "Delete forum thread",
        message: "Are you sure you want to delete this thread? All posts within it will also be removed.",
        onConfirm: async () => {
          setForumActionMessage(null)
          try {
            const params = new URLSearchParams({ discordId, threadId })
            await apiClient<any>(`/api/admin/forum?${params.toString()}`, {
              method: "DELETE",
              credentials: "include",
            })
            setForumActionMessage("Thread removed.")
            setForumSelectedThread("")
            setConfirmModal(null)
            await loadForumData({ category: forumSelectedCategory })
          } catch (error) {
            setForumActionMessage(error instanceof Error ? error.message : "Failed to delete thread.")
          }
        }
      })
    },
    [discordId, forumSelectedCategory, loadForumData],
  )

  const handleDeleteForumPost = useCallback(
    async (postId: string) => {
      if (!discordId) return
      setConfirmModal({
        title: "Delete forum post",
        message: "Are you sure you want to delete this post?",
        onConfirm: async () => {
          setForumActionMessage(null)
          try {
            const params = new URLSearchParams({ discordId, postId })
            await apiClient<any>(`/api/admin/forum?${params.toString()}`, {
              method: "DELETE",
              credentials: "include",
            })
            setForumActionMessage("Post removed.")
            setConfirmModal(null)
            await loadForumData({ category: forumSelectedCategory, threadId: forumSelectedThread })
          } catch (error) {
            setForumActionMessage(error instanceof Error ? error.message : "Failed to delete post.")
          }
        }
      })
    },
    [discordId, forumSelectedCategory, forumSelectedThread, loadForumData],
  )

  useEffect(() => {
    if (forumSelectedThread) {
      void loadForumData({ category: forumSelectedCategory, threadId: forumSelectedThread })
    }
  }, [forumSelectedThread, forumSelectedCategory, loadForumData])

  const loadContactMessages = useCallback(async () => {
    if (!discordId) return
    setContactLoading(true)
    setContactError(null)
    setContactActionMessage(null)
    try {
      const headers: HeadersInit = {}
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`
      }
      const payload = await apiClient<any>(`/api/contact/messages?discordId=${discordId}`, {
        headers,
        credentials: "include",
      })
      setContactMessages(Array.isArray(payload.messages) ? payload.messages : [])
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Failed to load contact messages:", error)
      setContactError(error instanceof Error ? error.message : "Unable to load contact messages")
    } finally {
      setContactLoading(false)
    }
  }, [authToken, discordId])

  const loadAdminUsers = useCallback(async () => {
    if (!discordId) return
    setUsersLoading(true)
    setUsersError(null)
    try {
      const headers: HeadersInit = {}
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`
      }
      const data = await apiClient<any>(`/api/admin/users?discordId=${discordId}`, {
        headers,
        credentials: "include",
      })
      const normalizedUsers = Array.isArray(data.users)
        ? data.users.map((user: any) => ({
          id: String(user.id),
          username: user.username ?? null,
          displayName: user.displayName ?? user.username ?? null,
          email: user.email ?? null,
          phone: user.phone ?? null,
          avatarUrl: user.avatarUrl ?? null,
          guildCount: Number.isFinite(user.guildCount) ? user.guildCount : 0,
          lastSeen: user.lastSeen || new Date().toISOString(),
          role: (user.role as UserRole) ?? "member",
          twoFactorEnabled: user.security?.twoFactorEnabled ?? Boolean(user.twoFactorEnabled),
          handle: user.handle ?? null,
          profilePublic: Boolean(user.profilePublic),
          profileName: user.profileName ?? null,
          headline: user.headline ?? null,
          bio: user.bio ?? null,
          location: user.location ?? null,
          website: user.website ?? null,
          profileCreatedAt: user.profileCreatedAt ?? null,
          profileUpdatedAt: user.profileUpdatedAt ?? null,
          welcomeSentAt: user.welcomeSentAt ?? null,
          contactCreatedAt: user.contactCreatedAt ?? null,
          contactUpdatedAt: user.contactUpdatedAt ?? null,
          stripeCustomerId: user.stripeCustomerId ?? null,
          preferences: user.preferences,
          notifications: user.notifications,
          privacy: user.privacy,
          security: user.security,
          botSettings: user.botSettings,
          roleCreatedAt: user.roleCreatedAt ?? null,
          roleUpdatedAt: user.roleUpdatedAt ?? null,
          sessionInfo: user.sessionInfo,
          lastLogin: user.lastLogin ?? null,
          linkedAccounts: Array.isArray(user.linkedAccounts) ? user.linkedAccounts : [],
        }))
        : []
      setUsers(normalizedUsers)
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Failed to load admin users:", error)
      setUsersError(error instanceof Error ? error.message : "Unable to load users")
    } finally {
      setUsersLoading(false)
    }
  }, [authToken, discordId])

  const loadAdminSubscriptions = useCallback(async () => {
    if (!discordId) return
    setSubscriptionsLoading(true)
    setSubscriptionsError(null)
    try {
      const headers: HeadersInit = {}
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`
      }
      const data = await apiClient<any>(`/api/admin/subscriptions?discordId=${discordId}`, {
        headers,
        credentials: "include",
      })
      setSubscriptionsData(Array.isArray(data.subscriptions) ? data.subscriptions : [])
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Failed to load admin subscriptions:", error)
      setSubscriptionsError(error instanceof Error ? error.message : "Unable to load subscriptions")
    } finally {
      setSubscriptionsLoading(false)
    }
  }, [authToken, discordId])

  const loadSystemKeys = useCallback(async () => {
    if (!discordId) return
    setSystemKeyLoading(true)
    setSystemKeyError(null)
    setSystemKeyMessage(null)
    try {
      const headers: HeadersInit = {}
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`
      }
      const payload = await apiClient<any>(`/api/admin/system-tokens?discordId=${discordId}`, {
        headers,
        credentials: "include",
      })
      setSystemKeys(Array.isArray(payload.keys) ? payload.keys : [])
      setSystemEndpoints(payload.endpoints || {})
      setSystemKeyMessage(payload.generatedAt ? `Last checked ${new Date(payload.generatedAt).toLocaleString()}` : null)
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Failed to load system keys:", error)
      setSystemKeyError(error instanceof Error ? error.message : "Unable to load system keys")
    } finally {
      setSystemKeyLoading(false)
    }
  }, [authToken, discordId])

  const loadEnvEntries = useCallback(async () => {
    if (!discordId) return
    setEnvLoading(true)
    setEnvError(null)
    setEnvMessage(null)
    try {
      const headers: HeadersInit = {}
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`
      }
      const [frontendData, botData] = await Promise.all([
        apiClient<any>(`/api/admin/env?discordId=${discordId}&target=frontend`, {
          headers,
          credentials: "include",
        }),
        apiClient<any>(`/api/admin/env?discordId=${discordId}&target=bot`, {
          headers,
          credentials: "include",
        }),
      ])
      const entries: AdminEnvEntry[] = []
      if (Array.isArray(frontendData.entries)) entries.push(...frontendData.entries)
      if (Array.isArray(botData.entries)) entries.push(...botData.entries)
      setEnvEntries(entries)
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Failed to load env entries:", error)
      setEnvError(error instanceof Error ? error.message : "Unable to load env entries")
    } finally {
      setEnvLoading(false)
    }
  }, [authToken, discordId])

  const loadSystemHealth = useCallback(async () => {
    setSystemHealthError(null)
    try {
      // Guild-level detail is only returned for a verified admin session.
      const headers: HeadersInit = authToken ? { Authorization: `Bearer ${authToken}` } : {}
      const query = discordId ? `?discordId=${encodeURIComponent(discordId)}` : ""
      const payload = await apiClient<any>(`/api/bot/metrics${query}`, {
        headers,
        credentials: "include",
        cache: "no-store",
      })
      setSystemHealth(payload)
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Failed to load system health:", error)
      setSystemHealthError(error instanceof Error ? error.message : "Unable to load health metrics")
    }
  }, [authToken, discordId])

  const loadHealthMetrics = useCallback(async () => {
    if (!discordId) return
    setHealthMetricsLoading(true)
    try {
      const headers: HeadersInit = authToken ? { Authorization: `Bearer ${authToken}` } : {}
      const payload = await apiClient<any>(`/api/admin/metrics/health?discordId=${discordId}`, {
        headers,
        credentials: "include",
      })
      setHealthMetrics(Array.isArray(payload) ? payload : [])
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Failed to load health metrics array:", error)
    } finally {
      setHealthMetricsLoading(false)
    }
  }, [authToken, discordId])

  const loadLogs = useCallback(async () => {
    if (!discordId) return
    setLogsLoading(true)
    setLogsError(null)
    try {
      const headers: HeadersInit = {}
      if (authToken) headers.Authorization = `Bearer ${authToken}`
      const payload = await apiClient<any>(`/api/admin/logs?discordId=${discordId}&limit=200`, {
        headers,
        credentials: "include",
      })
      setLogEvents(Array.isArray(payload.events) ? payload.events : [])
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Failed to load logs:", error)
      setLogsError(error instanceof Error ? error.message : "Unable to load logs")
    } finally {
      setLogsLoading(false)
    }
  }, [authToken, discordId])

  const loadRuntimeInfo = useCallback(async () => {
    if (!discordId) return
    try {
      const headers: HeadersInit = {}
      if (authToken) headers.Authorization = `Bearer ${authToken}`
      const payload = await apiClient<any>(`/api/admin/runtime?discordId=${discordId}`, {
        headers,
        credentials: "include",
      })
      setRuntimeInfo({
        nodeVersion: payload.nodeVersion ?? null,
        platform: payload.platform ?? null,
        arch: payload.arch ?? null,
        pid: payload.pid ?? null,
        uptimeSeconds: payload.uptimeSeconds ?? null,
        region: payload.region ?? null,
      })
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Failed to load runtime info:", error)
    }
  }, [authToken, discordId])

  const getEnvValue = useCallback(
    (key: string) => {
      const entry = envEntries.find((item) => item.key === key)
      if (entry) return entry.value
      if (typeof process !== "undefined" && process.env?.[key]) {
        return process.env[key] as string
      }
      return ""
    },
    [envEntries],
  )

  const loadConnectivity = useCallback(async () => {
    if (!discordId) return
    try {
      const headers: HeadersInit = {}
      if (authToken) headers.Authorization = `Bearer ${authToken}`
      const payload = await apiClient<any>(`/api/admin/connectivity?discordId=${discordId}`, {
        headers,
        credentials: "include",
      })
      if (Array.isArray(payload.services)) {
        setConnectivity(payload.services)
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Failed to load connectivity:", error)
    }
  }, [authToken, discordId])

  const upsertEnvEntry = useCallback((previousKey: string, nextKey: string, value: string) => {
    setEnvEntries((prev) => {
      const filtered = prev.filter((item) => item.key !== previousKey)
      const existingIndex = filtered.findIndex((item) => item.key === nextKey)
      if (existingIndex >= 0) {
        const clone = [...filtered]
        clone[existingIndex] = { ...clone[existingIndex], key: nextKey, value }
        return clone
      }
      return [...filtered, { key: nextKey, value }]
    })
  }, [])

  const fetchTicketThread = useCallback(
    async (ticketId: string | null) => {
      if (!ticketId || !discordId) {
        setTicketThread(null)
        return
      }
      setTicketThreadLoading(true)
      setTicketThreadError(null)
      try {
        const headers: HeadersInit = {}
        if (authToken) {
          headers.Authorization = `Bearer ${authToken}`
        }
        const data = await apiClient<any>(`/api/support-tickets/${ticketId}?discordId=${discordId}`, {
          headers,
          credentials: "include",
        })
        setTicketThread(data)
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error("Failed to load ticket thread:", error)
        setTicketThreadError(error instanceof Error ? error.message : "Unable to load ticket thread")
      } finally {
        setTicketThreadLoading(false)
      }
    },
    [authToken, discordId],
  )

  useEffect(() => {
    void fetchTicketThread(selectedTicketId)
  }, [fetchTicketThread, selectedTicketId])

  useEffect(() => {
    verifyRole()
  }, [verifyRole])

  useEffect(() => {
    if (!logsLive) return
    void loadLogs()
    const id = setInterval(() => {
      void loadLogs()
    }, 8000)
    return () => clearInterval(id)
  }, [loadLogs, logsLive])

  const loadAppealsData = useCallback(async () => {
    if (!discordId) return
    setAppealsLoading(true)
    setAppealsError(null)
    try {
      const headers: HeadersInit = {}
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`
      }
      const [infractionsData, appealsData] = await Promise.all([
        apiClient<any>(`/api/admin/infractions?discordId=${discordId}`, { headers, credentials: "include" }),
        apiClient<any>(`/api/admin/appeals?discordId=${discordId}`, { headers, credentials: "include" }),
      ])
      setInfractions(Array.isArray(infractionsData.infractions) ? infractionsData.infractions : [])
      setBanAppeals(Array.isArray(appealsData.appeals) ? appealsData.appeals : [])
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Failed to load appeals data:", error)
      setAppealsError("Unable to load bans and appeals data.")
    } finally {
      setAppealsLoading(false)
    }
  }, [authToken, discordId])

  useEffect(() => {
    if (!loading && !accessDenied) {
      loadPosts()
      loadCampaigns()
      loadSupportTickets()
      loadAdminUsers()
      loadAdminSubscriptions()
      loadContactMessages()
      loadSystemKeys()
      loadEnvEntries()
      loadSystemHealth()
      loadHealthMetrics()
      loadLogs()
      loadRuntimeInfo()
      loadConnectivity()
      loadForumData()
      loadAppealsData()
    }
  }, [
    loading,
    accessDenied,
    loadPosts,
    loadCampaigns,
    loadSupportTickets,
    loadAdminUsers,
    loadAdminSubscriptions,
    loadContactMessages,
    loadSystemKeys,
    loadEnvEntries,
    loadSystemHealth,
    loadHealthMetrics,
    loadLogs,
    loadRuntimeInfo,
    loadConnectivity,
    loadForumData,
    loadAppealsData,
  ])

  useEffect(() => {
    if (forumSelectedThread) {
      void loadForumData({ threadId: forumSelectedThread })
    }
  }, [forumSelectedThread, loadForumData])

  useEffect(() => {
    setTicketDraft((prev) => ({
      ...prev,
      name: prev.name || adminProfile.name || "",
      email: prev.email || adminProfile.email || "",
    }))
  }, [adminProfile])

  const postCategories = useMemo(() => {
    const set = new Set<string>()
    posts.forEach((post) => {
      if (post.category) {
        set.add(post.category)
      }
    })
    return Array.from(set)
  }, [posts])

  const totalPostViews = useMemo(
    () => posts.reduce((sum, post) => sum + (post.views || 0), 0),
    [posts],
  )
  const averagePostViews = useMemo(
    () => (posts.length ? Math.round(totalPostViews / posts.length) : 0),
    [posts.length, totalPostViews],
  )
  const filteredPosts = useMemo(() => {
    const query = blogSearch.trim().toLowerCase()
    return posts.filter((post) => {
      const matchesCategory = blogCategoryFilter === "all" || post.category === blogCategoryFilter
      const matchesSearch =
        !query ||
        post.title.toLowerCase().includes(query) ||
        (post.excerpt || "").toLowerCase().includes(query) ||
        (post.category || "").toLowerCase().includes(query)
      return matchesCategory && matchesSearch
    })
  }, [posts, blogSearch, blogCategoryFilter])
  const derivedReadTime = useMemo(() => estimateReadTime(form.content), [form.content])

  const openTickets = useMemo(() => supportTickets.filter((msg) => msg.status === "open").length, [supportTickets])

  const pendingTicketReplies = useMemo(
    () => supportTickets.filter((msg) => !msg.response).length,
    [supportTickets],
  )

  const filteredCampaigns = useMemo(() => {
    const query = newsletterSearch.trim().toLowerCase()
    return campaigns.filter((campaign) => {
      const status = campaign.sentAt ? "sent" : "pending"
      const matchesFilter = newsletterFilter === "all" || status === newsletterFilter
      const matchesSearch = !query || (campaign.subject || "").toLowerCase().includes(query)
      return matchesFilter && matchesSearch
    })
  }, [campaigns, newsletterSearch, newsletterFilter])

  const filteredTickets = useMemo(() => {
    const query = ticketSearch.trim().toLowerCase()
    return supportTickets.filter((msg) => {
      const matchesStatus = ticketStatusFilter === "all" || msg.status === ticketStatusFilter
      const matchesPriority = ticketPriorityFilter === "all" || msg.priority === ticketPriorityFilter
      const bucket = [msg.name, msg.email, msg.subject, msg.message, msg.priority, msg.status]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
      const matchesSearch = !query || bucket.includes(query)
      return matchesStatus && matchesPriority && matchesSearch
    })
  }, [supportTickets, ticketSearch, ticketStatusFilter, ticketPriorityFilter])

  const filteredContacts = useMemo(() => {
    const query = contactSearch.trim().toLowerCase()
    return contactMessages.filter((msg) => {
      const matchesStatus = contactStatusFilter === "all" || msg.status === contactStatusFilter
      const bucket = [msg.name, msg.email, msg.subject, msg.message, msg.company, msg.topic].filter(Boolean).join(" ").toLowerCase()
      const matchesSearch = !query || bucket.includes(query)
      return matchesStatus && matchesSearch
    })
  }, [contactMessages, contactSearch, contactStatusFilter])
  const selectedContact = useMemo(
    () => contactMessages.find((msg) => msg.id === selectedContactId) || null,
    [contactMessages, selectedContactId],
  )

  const ticketResolvedCount = useMemo(
    () => supportTickets.filter((ticket) => ticket.status === "resolved").length,
    [supportTickets],
  )

  const ticketClosedCount = useMemo(
    () => supportTickets.filter((ticket) => ticket.status === "closed").length,
    [supportTickets],
  )
  const ticketArchivedCount = useMemo(
    () => supportTickets.filter((ticket) => ticket.status === "archived").length,
    [supportTickets],
  )
  const filteredUsers = useMemo(() => {
    const query = userSearch.trim().toLowerCase()
    return users.filter((user) => {
      const matchesRole = userRoleFilter === "all" || user.role === userRoleFilter
      const tokens = [user.username, user.displayName, user.email, user.id].filter(Boolean).join(" ").toLowerCase()
      const matchesSearch = !query || tokens.includes(query)
      return matchesRole && matchesSearch
    })
  }, [userRoleFilter, userSearch, users])

  const totalUsers = useMemo(() => users.length, [users])
  const adminCount = useMemo(() => users.filter((user) => user.role === "admin").length, [users])
  const operatorCount = useMemo(() => users.filter((user) => user.role === "operator").length, [users])
  const recentActiveUsers = useMemo(
    () => users.filter((user) => Date.now() - new Date(user.lastSeen).getTime() < 1000 * 60 * 60 * 24 * 7).length,
    [users],
  )

  const filteredSubscriptions = useMemo(() => {
    const query = subscriptionSearch.trim().toLowerCase()
    return subscriptionsData.filter((sub) => {
      const matchesStatus = subscriptionStatusFilter === "all" || sub.status === subscriptionStatusFilter
      const payload = [sub.name, sub.discordId, sub.discordServerId, sub.tier, sub.status, sub.stripeCustomerId || ""]
        .join(" ")
        .toLowerCase()
      const matchesSearch = !query || payload.includes(query)
      return matchesStatus && matchesSearch
    })
  }, [subscriptionSearch, subscriptionStatusFilter, subscriptionsData])

  const activeSubscriptionCount = useMemo(
    () => subscriptionsData.filter((sub) => sub.status === "active").length,
    [subscriptionsData],
  )
  const canceledSubscriptionCount = useMemo(
    () => subscriptionsData.filter((sub) => sub.status === "canceled").length,
    [subscriptionsData],
  )
  const overdueSubscriptionCount = useMemo(
    () => subscriptionsData.filter((sub) => sub.status === "past_due").length,
    [subscriptionsData],
  )
  const subscriptionMRR = useMemo(
    () =>
      subscriptionsData
        .filter((sub) => sub.status === "active")
        .reduce((sum, sub) => sum + (sub.pricePerMonth || 0), 0),
    [subscriptionsData],
  )

  const billingItems = useMemo<AdminBillingItem[]>(() => {
    return subscriptionsData.map((subscription) => {
      const dueDate = new Date(subscription.currentPeriodEnd)
      const overdue = dueDate.getTime() < Date.now() && subscription.status !== "canceled"
      return {
        ...subscription,
        dueDate: dueDate.toISOString(),
        overdue,
      }
    })
  }, [subscriptionsData])

  const filteredBillingItems = useMemo(() => {
    const query = billingSearch.trim().toLowerCase()
    if (!query) return billingItems
    return billingItems.filter((item) => {
      const bucket = [item.name, item.discordId, item.discordServerId, item.tier, item.status, item.stripeCustomerId || ""]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
      return bucket.includes(query)
    })
  }, [billingItems, billingSearch])

  const filteredSystemKeys = useMemo(() => {
    const query = apiKeySearch.trim().toLowerCase()
    if (!query) return systemKeys
    return systemKeys.filter((entry) => {
      const payload = [entry.label, entry.envVar, ...(entry.envVars || [])].join(" ").toLowerCase()
      return payload.includes(query)
    })
  }, [apiKeySearch, systemKeys])

  const filteredEnvEntries = useMemo(() => {
    const query = envSearch.trim().toLowerCase()
    const combinedKeys = new Set<string>()
    envEntries.forEach((entry) => combinedKeys.add(entry.key))
    systemKeys.forEach((key) => {
      if (key.envVar) combinedKeys.add(key.envVar)
        ; (key.envVars || []).forEach((ev) => combinedKeys.add(ev))
    })
    Object.keys(process.env || {}).forEach((ev) => combinedKeys.add(ev))
    const combinedEntries = Array.from(combinedKeys).map((key) => ({
      key,
      value: getEnvValue(key),
    }))
    if (!query) return combinedEntries
    return combinedEntries.filter((entry) => `${entry.key} ${entry.value}`.toLowerCase().includes(query))
  }, [envEntries, envSearch, getEnvValue, systemKeys])

  useEffect(() => {
    if (filteredTickets.length === 0) {
      if (selectedTicketId) {
        setSelectedTicketId(null)
        setTicketThread(null)
      }
      return
    }
    if (selectedTicketId && !filteredTickets.some((ticket) => ticket.id === selectedTicketId)) {
      setSelectedTicketId(null)
      setTicketThread(null)
    }
  }, [filteredTickets, selectedTicketId])

  useEffect(() => {
    setTicketReply("")
    setTicketReplyStatus("")
    setTicketAttachmentFiles([])
    setTicketAttachmentKey((key) => key + 1)
  }, [selectedTicketId])

  useEffect(() => {
    if (!filteredContacts.length) {
      setSelectedContactId(null)
      return
    }
    if (selectedContactId && !filteredContacts.some((contact) => contact.id === selectedContactId)) {
      setSelectedContactId(null)
    }
  }, [filteredContacts, selectedContactId])

  useEffect(() => {
    if (selectedContact) {
      setContactStatus(selectedContact.status || "")
      setContactPriority(selectedContact.priority || "")
      setContactResponse(selectedContact.response || "")
    } else {
      setContactStatus("")
      setContactPriority("")
      setContactResponse("")
    }
  }, [selectedContact])

  const newsletterReach = useMemo(
    () =>
      campaigns.reduce((sum, campaign) => {
        const recipients = Number(
          campaign.recipientCount ?? campaign.recipient_count ?? campaign.recipients ?? 0,
        )
        return sum + (Number.isFinite(recipients) ? recipients : 0)
      }, 0),
    [campaigns],
  )

  const recentOpenTickets = useMemo(
    () => supportTickets.filter((msg) => msg.status === "open").slice(0, 3),
    [supportTickets],
  )

  const activityFeed = useMemo(() => {
    const parseTimestamp = (value?: string | Date | null) => {
      if (!value) return 0
      const date = value instanceof Date ? value : new Date(value)
      return Number.isNaN(date.getTime()) ? 0 : date.getTime()
    }

    const feed = [
      ...posts.map((post) => ({
        id: `post-${post.id}`,
        label: post.title,
        type: "Blog update",
        badge: "Blog",
        meta: post.category,
        status: `${post.views?.toLocaleString() ?? 0} views`,
        dateText: post.publishedAt ? new Date(post.publishedAt).toLocaleString() : "Scheduled",
        timestamp: parseTimestamp(post.publishedAt),
      })),
      ...campaigns.map((campaign) => ({
        id: `campaign-${campaign.id}`,
        label: campaign.subject,
        type: "Campaign",
        badge: "Newsletter",
        meta: campaign.recipientCount ? `${campaign.recipientCount} recipients` : "Draft",
        status: campaign.sentAt ? "Delivered" : "Pending",
        dateText: campaign.sentAt ? new Date(campaign.sentAt).toLocaleString() : "Not sent",
        timestamp: parseTimestamp(campaign.sentAt ?? campaign.createdAt),
      })),
      ...supportTickets.map((msg) => ({
        id: `ticket-${msg.id}`,
        label: msg.subject || msg.name,
        type: "Ticket",
        badge: msg.status ?? "Ticket",
        meta: msg.email,
        status: msg.status === "open" ? "Awaiting response" : msg.status,
        dateText: msg.createdAt ? new Date(msg.createdAt).toLocaleString() : "Incoming",
        timestamp: parseTimestamp(msg.createdAt ?? msg.updatedAt),
      })),
    ]

    return feed.sort((a, b) => b.timestamp - a.timestamp).slice(0, 6)
  }, [campaigns, supportTickets, posts])

  const formatMetricValue = (value: number | string, format?: "currency") => {
    if (typeof value === "number") {
      if (format === "currency") {
        return `${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`
      }
      return value.toLocaleString()
    }
    return value
  }

  const formatDateTime = (value?: string | number | Date | null) => {
    if (value == null || value === "") return "—"
    const date =
      value instanceof Date
        ? value
        : typeof value === "number"
          ? new Date(typeof value === "number" && value < 10_000_000_000 ? value * 1000 : value)
          : new Date(value)
    return Number.isNaN(date.getTime())
      ? "—"
      : date.toLocaleString(locale, { dateStyle: "short", timeStyle: "medium" })
  }

  const packageEntries = useMemo(() => {
    const dependencies = Object.entries((appPackage as Record<string, any>).dependencies || {}).map(([name, version]) => ({
      name,
      version: String(version),
      type: "dependency",
    }))
    const devDependencies = Object.entries((appPackage as Record<string, any>).devDependencies || {}).map(
      ([name, version]) => ({
        name,
        version: String(version),
        type: "devDependency",
      }),
    )
    return [...dependencies, ...devDependencies]
  }, [])

  const filteredPackages = useMemo(() => {
    const term = packageSearch.trim().toLowerCase()
    const entries = term
      ? packageEntries.filter(
        (pkg) =>
          pkg.name.toLowerCase().includes(term) ||
          pkg.version.toLowerCase().includes(term) ||
          pkg.type.toLowerCase().includes(term),
      )
      : packageEntries
    return entries.slice(0, 40)
  }, [packageEntries, packageSearch])

  const ticketStatusClass = (status?: string) => {
    switch ((status || "").toLowerCase()) {
      case "waiting":
        return "bg-amber-500/10 text-amber-400"
      case "accepted":
        return "bg-green-500/10 text-green-400"
      case "declined":
        return "bg-red-500/10 text-destructive"
      case "open":
        return "bg-amber-500/10 text-amber-400"
      case "resolved":
        return "bg-green-500/10 text-green-400"
      case "closed":
        return "bg-foreground/10 text-foreground/60"
      case "archived":
        return "bg-violet-500/10 text-violet-400"
      default:
        return "bg-primary/10 text-primary"
    }
  }

  const renderTabContent = () => {
    switch (activeTab) {
      case "blog":
        return (
          <>
            <section className="grid lg:grid-cols-4 md:grid-cols-2 gap-4">
              <div className="rounded-lg border border-border/50 bg-card p-5">
                <p className="text-sm text-foreground/60 mb-2 font-medium"><T>Published posts</T></p>
                <p className="text-3xl font-bold">{posts.length}</p>
              </div>
              <div className="rounded-lg border border-border/50 bg-card p-5">
                <p className="text-sm text-foreground/60 mb-2 font-medium"><T>Total views</T></p>
                <p className="text-3xl font-bold">
                  {totalPostViews.toLocaleString()}
                </p>
              </div>
              <div className="rounded-lg border border-border/50 bg-card p-5">
                <p className="text-sm text-foreground/60 mb-2 font-medium"><T>Last update</T></p>
                <p className="text-3xl font-bold">
                  {posts[0]?.publishedAt ? new Date(posts[0].publishedAt).toLocaleDateString() : "—"}
                </p>
              </div>
              <div className="rounded-lg border border-border/50 bg-card p-5">
                <p className="text-sm text-foreground/60 mb-2 font-medium"><T>Avg views/post</T></p>
                <p className="text-3xl font-bold">{averagePostViews.toLocaleString()}</p>
                <p className="text-sm text-foreground/60 mt-1"><T>Based on live published posts</T></p>
              </div>
            </section>

            <section className="rounded-lg border border-border/50 bg-card p-6">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between mb-4">
                <div className="flex flex-1 flex-wrap gap-3">
                  <input aria-label={tr("Search posts...")}
                    type="search"
                    placeholder={tr("Search posts...")}
                    value={blogSearch}
                    onChange={(e) => setBlogSearch(e.target.value)}
                    className="field flex-1 min-w-[200px]"
                  />
                  <select aria-label={tr("Category")}
                    value={blogCategoryFilter}
                    onChange={(e) => setBlogCategoryFilter(e.target.value)}
                    className="field"
                  >
                    <option value="all">{tr("All categories")}</option>
                    {postCategories.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={loadPosts}
                    className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                  >
                    <T>Refresh</T>
                  </button>
                  <button
                    onClick={() => setIsBlogModalOpen(true)}
                    className="btn btn-sm btn-flow"
                  >
                    <T>Create post</T>
                  </button>
                </div>
              </div>
              {actionMessage && <p role="status" className="text-sm text-primary mb-2"><T>{actionMessage}</T></p>}
              {postsError && <p role="alert" className="text-sm text-destructive mb-4"><T>{postsError}</T></p>}
              {postsLoading ? (
                <p className="text-sm text-foreground/60"><T>Loading posts...</T></p>
              ) : filteredPosts.length ? (
                <div className="space-y-4">
                  {filteredPosts.map((post) => (
                    <div
                      key={post.id}
                      className="rounded-lg border border-border/50 bg-card p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm text-foreground/60 mb-1 font-medium">{post.category}</p>
                        <p className="text-lg font-semibold">{post.title}</p>
                        <p className="text-sm text-foreground/60">
                          <T>{new Date(post.publishedAt).toLocaleDateString()} - {post.views?.toLocaleString() ?? 0} views</T>
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Link
                          href={buildBlogHref(post.slug, post.id)}
                          className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                        >
                          <T>View</T>
                        </Link>
                        <button
                          onClick={() => handleEditPost(post)}
                          className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                        >
                          <T>Edit</T>
                        </button>
                        <button
                          onClick={() => handleDeletePost(post.id)}
                          className="border border-destructive/40 text-destructive hover:bg-destructive/10 px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                        >
                          <T>Delete</T>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-foreground/60"><T>No posts match your filters.</T></p>
              )}
            </section>
          </>
        )
      case "newsletter": {
        const totalCampaigns = campaigns.length
        const totalRecipients = campaigns.reduce(
          (sum, campaign) => sum + (Number(campaign.recipientCount ?? 0) || 0),
          0,
        )
        const pendingCampaigns = campaigns.filter((campaign) => !campaign.sentAt).length
        const subscriberCount = newsletterSubscribers.length
        return (
          <>
            <section className="grid lg:grid-cols-4 md:grid-cols-2 gap-4">
              {[
                { label: "Campaigns", value: totalCampaigns, detail: "All-time newsletters" },
                { label: "Recipients reached", value: totalRecipients, detail: "Total targeted" },
                { label: "Pending", value: pendingCampaigns, detail: "Draft or scheduled" },
                {
                  label: "Subscribers",
                  value: subscriberCount,
                  detail: "Active mailing list",
                },
              ].map((card) => (
                <div key={card.label} className="rounded-lg border border-border/50 bg-card p-5">
                  <p className="text-sm text-foreground/60 mb-2 font-medium"><T>{card.label}</T></p>
                  <p className="text-3xl font-bold">
                    {typeof card.value === "number" ? card.value.toLocaleString() : card.value}
                  </p>
                  <p className="text-sm text-foreground/60 mt-1"><T>{card.detail}</T></p>
                </div>
              ))}
            </section>

            <section className="rounded-lg border border-border/50 bg-card p-6">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between mb-4">
                <div className="flex flex-1 flex-wrap gap-3">
                  <input aria-label={tr("Search campaigns...")}
                    type="search"
                    placeholder={tr("Search campaigns...")}
                    value={newsletterSearch}
                    onChange={(e) => setNewsletterSearch(e.target.value)}
                    className="field flex-1 min-w-[200px]"
                  />
                  <select aria-label={tr("Status")}
                    value={newsletterFilter}
                    onChange={(e) => setNewsletterFilter(e.target.value)}
                    className="field"
                  >
                    <option value="all">{tr("All statuses")}</option>
                    <option value="sent">{tr("Sent")}</option>
                    <option value="pending">{tr("Pending")}</option>
                  </select>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={loadCampaigns}
                    className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                  >
                    <T>Refresh</T>
                  </button>
                  <button
                    onClick={() => setIsNewsletterModalOpen(true)}
                    className="btn btn-sm btn-flow"
                  >
                    <T>Create campaign</T>
                  </button>
                </div>
              </div>
              {campaignMessage && <p role="status" className="text-sm text-primary mb-2"><T>{campaignMessage}</T></p>}
              {campaignLoading && !campaigns.length ? (
                <p className="text-sm text-foreground/60"><T>Loading campaigns...</T></p>
              ) : filteredCampaigns.length ? (
                <div className="space-y-3">
                  {filteredCampaigns.map((campaign) => (
                    <div
                      key={campaign.id}
                      className="rounded-lg border border-border/50 bg-card p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                    >
                      <div>
                        <p className="font-semibold">{campaign.subject}</p>
                        <p className="text-sm text-foreground/60">
                          <T>Sent {campaign.sentAt ? new Date(campaign.sentAt).toLocaleString() : "pending"} -{" "}
                          {campaign.recipientCount ?? 0} recipients</T>
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-foreground/60"><T>No campaigns match your filters.</T></p>
              )}
            </section>
          </>
        )
      }
      case "ticket":
        return (
          <>
            <section className="grid lg:grid-cols-4 md:grid-cols-2 gap-4">
              {[
                { label: "Open", value: openTickets, detail: "Awaiting response" },
                { label: "Resolved", value: ticketResolvedCount, detail: "Marked as resolved" },
                { label: "Closed", value: ticketClosedCount, detail: "Completed conversations" },
                { label: "Archived", value: ticketArchivedCount, detail: "Moved to archive" },
              ].map((card) => (
                <div key={card.label} className="rounded-lg border border-border/50 bg-card p-5">
                  <p className="text-sm text-foreground/60 mb-2 font-medium"><T>{card.label}</T></p>
                  <p className="text-3xl font-bold">
                    {typeof card.value === "number" ? card.value.toLocaleString() : card.value}
                  </p>
                  <p className="text-sm text-foreground/60 mt-1"><T>{card.detail}</T></p>
                </div>
              ))}
            </section>

            <section className="rounded-lg border border-border/50 bg-card p-6 space-y-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-1 flex-wrap gap-3">
                  <input aria-label={tr("Search tickets...")}
                    type="search"
                    placeholder={tr("Search tickets...")}
                    value={ticketSearch}
                    onChange={(e) => setTicketSearch(e.target.value)}
                    className="field flex-1 min-w-[200px]"
                  />
                  <div className="flex gap-2 flex-wrap">
                    <select aria-label={tr("Status")}
                      value={ticketStatusFilter}
                      onChange={(e) => setTicketStatusFilter(e.target.value)}
                      className="field"
                    >
                      <option value="all">{tr("All statuses")}</option>
                      <option value="waiting">{tr("Waiting")}</option>
                      <option value="accepted">{tr("Accepted")}</option>
                      <option value="declined">{tr("Declined")}</option>
                      <option value="open">{tr("Open")}</option>
                      <option value="resolved">{tr("Resolved")}</option>
                      <option value="closed">{tr("Closed")}</option>
                      <option value="archived">{tr("Archived")}</option>
                    </select>
                    <select aria-label={tr("Priority")}
                      value={ticketPriorityFilter}
                      onChange={(e) => setTicketPriorityFilter(e.target.value)}
                      className="field"
                    >
                      <option value="all">{tr("All priorities")}</option>
                      <option value="urgent">{tr("Urgent")}</option>
                      <option value="high">{tr("High")}</option>
                      <option value="normal">{tr("Normal")}</option>
                      <option value="low">{tr("Low")}</option>
                    </select>
                  </div>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={loadSupportTickets}
                    className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                  >
                    <T>Refresh</T>
                  </button>
                  <button
                    onClick={() => setIsTicketModalOpen(true)}
                    className="btn btn-sm btn-flow"
                  >
                    <T>Create ticket</T>
                  </button>
                </div>
              </div>

              {supportTicketsError && <p role="alert" className="text-sm text-destructive"><T>{supportTicketsError}</T></p>}

              <div className="grid lg:grid-cols-[320px_1fr] gap-6">
                <div className="space-y-3">
                  {supportTicketsLoading && !supportTickets.length ? (
                    <p className="text-sm text-foreground/60"><T>Loading tickets...</T></p>
                  ) : filteredTickets.length ? (
                    filteredTickets.map((ticket) => {
                      const isActive = ticket.id === selectedTicketId
                      const isPartner =
                        String(ticket.topic || ticket.subject || "").toLowerCase().includes("partner") ||
                        ["waiting", "accepted", "declined"].includes(String(ticket.status || "").toLowerCase())
                      return (
                        <button
                          key={ticket.id}
                          onClick={() => setSelectedTicketId(ticket.id)}
                          className={`w-full text-left rounded-lg border px-4 py-3 transition ${isActive
                              ? "border-primary/60 bg-primary/5 shadow-lg shadow-primary/10"
                              : "border-border/50 bg-background/70 hover:border-primary/40"
                            }`}
                        >
                          <div className="flex items-center justify-between gap-3 wrap-break-word">
                            <p className="font-semibold truncate"><T>{ticket.subject || "Support Ticket"}</T></p>
                            <div className="flex items-center gap-2">
                              {isPartner && (
                                <span className="px-2 py-0.5 rounded-full text-sm font-semibold bg-primary/10 text-primary border border-primary/30">
                                  <T>Partner</T>
                                </span>
                              )}
                              <span
                                className={`px-2 py-0.5 rounded-full text-sm font-semibold ${ticketStatusClass(ticket.status)}`}
                              >
                                {ticket.status}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-sm font-semibold ${ticket.priority === "urgent"
                                    ? "bg-destructive/20 text-destructive"
                                    : ticket.priority === "high"
                                      ? "bg-amber-500 text-amber-400"
                                      : ticket.priority === "low"
                                        ? "bg-foreground/10 text-foreground/60"
                                        : "bg-primary/10 text-primary"
                                  }`}
                              >
                                <T>{ticket.priority || "normal"}</T>
                              </span>
                            </div>
                          </div>
                          <p className="text-sm text-foreground/60 wrap-break-word">{ticket.email}</p>
                          <p className="mt-2 line-clamp-2 text-sm text-foreground/70 wrap-break-word">{ticket.message}</p>
                          <p className="mt-2 text-sm text-foreground/60">
                            <T>Updated {new Date(ticket.updatedAt).toLocaleString()}</T>
                          </p>
                        </button>
                      )
                    })
                  ) : (
                    <p className="text-sm text-foreground/60"><T>No tickets match your filters.</T></p>
                  )}
                </div>

                <div className="rounded-lg border border-border/50 bg-card p-4 flex flex-col gap-4 min-h-[420px]">
                  {!selectedTicketId ? (
                    <div className="flex flex-1 items-center justify-center text-sm text-foreground/60">
                      <T>Select a ticket to view its conversation.</T>
                    </div>
                  ) : ticketThreadLoading ? (
                    <div className="flex flex-1 items-center justify-center text-sm text-foreground/60">
                      <T>Loading conversation…</T>
                    </div>
                  ) : ticketThreadError ? (
                    <div className="flex flex-col items-center justify-center gap-3 text-sm text-destructive">
                      <p><T>{ticketThreadError}</T></p>
                      <button
                        onClick={() => fetchTicketThread(selectedTicketId)}
                        className="px-4 py-2 border border-destructive/40 rounded-lg hover:bg-destructive/10 transition"
                      >
                        <T>Retry</T>
                      </button>
                    </div>
                  ) : ticketThread ? (
                    <>
                      <div className="border-b border-border/40 pb-3 space-y-1">
                        <div className="flex items-center gap-3">
                          <p className="text-lg font-semibold"><T>{ticketThread.subject || "Support Ticket"}</T></p>
                          <span
                            className={`px-2 py-0.5 rounded-full text-sm font-semibold ${ticketStatusClass(ticketThread.status)}`}
                          >
                            <T>{ticketThread.status}</T>
                          </span>
                        </div>
                        <p className="text-sm text-foreground/60">
                          {ticketThread.name} • {ticketThread.email}
                          {ticketThread.subscription?.tier && (
                            <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-sm font-semibold text-primary">
                              <T>{ticketThread.subscription.tier} plan
                              {ticketThread.subscription.serverName ? ` • ${ticketThread.subscription.serverName}` : ""}</T>
                            </span>
                          )}
                        </p>
                        <div className="flex flex-wrap gap-3 text-sm text-foreground/60">
                          <span><T>Created {new Date(ticketThread.createdAt).toLocaleString()}</T></span>
                          <span><T>Updated {new Date(ticketThread.updatedAt).toLocaleString()}</T></span>
                        </div>
                        {(() => {
                          const topic = String(ticketThread.topic || ticketThread.subject || "").toLowerCase()
                          const partner =
                            topic.includes("partner") || ["waiting", "accepted", "declined"].includes((ticketThread.status || "").toLowerCase())
                          if (!partner) return null
                          const setPartnerStatus = async (next: string) => {
                              if (!discordId) return
                              const form = new FormData()
                              form.append("status", next)
                              form.append("authorName", adminProfile.name || "Admin")
                              await apiClient<any>(`/api/support-tickets/${ticketThread.id}?discordId=${discordId}`, {
                                method: "POST",
                                body: form,
                                credentials: "include",
                              })
                              await fetchTicketThread(ticketThread.id)
                              loadSupportTickets()
                            }
                          return (
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm text-foreground/60"><T>Partner request</T></span>
                              {["waiting", "accepted", "declined"].map((state) => (
                                <button
                                  key={state}
                                  type="button"
                                  onClick={() => void setPartnerStatus(state)}
                                  className={`px-3 py-1 rounded-full text-sm font-semibold border ${ticketThread.status === state
                                      ? "border-primary bg-primary/10 text-primary"
                                      : "border-border/60 text-foreground/70 hover:border-primary/50"
                                    }`}
                                >
                                  {state.charAt(0).toUpperCase() + state.slice(1)}
                                </button>
                              ))}
                            </div>
                          )
                        })()}
                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            onClick={async () => {
                              if (!discordId || !ticketThread) return
                              setDeveloperTokenMessage("Generating developer API key…")
                              setDeveloperToken(null)
                              try {
                                const requesterMessage =
                                  ticketThread.messages?.find((msg: any) => msg.role === "member") ?? null
                                const payload = await apiClient<any>(`/api/admin/developer-keys?discordId=${discordId}`, {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({
                                    ticketId: ticketThread.id,
                                    requesterId: requesterMessage?.authorId || null,
                                    requesterEmail: ticketThread.email,
                                    requesterName: ticketThread.name,
                                    label: `Developer API Key (${ticketThread.email || ticketThread.name || "request"})`,
                                  }),
                                })
                                const token = payload?.token as string
                                setDeveloperToken(token)
                                setDeveloperTokenMessage("Key generated. It was also added to the ticket thread.")

                                if (token) {
                                  const form = new FormData()
                                  form.append(
                                    "message",
                                    `Here is your developer API token. Keep it secret:\n\n${token}\n\nRevoke it anytime via support.`,
                                  )
                                  form.append("authorName", "VectoBeat Support")
                                  await apiClient<any>(`/api/support-tickets/${ticketThread.id}?discordId=${discordId}`, {
                                    method: "POST",
                                    body: form,
                                  })
                                  await fetchTicketThread(ticketThread.id)
                                  loadSupportTickets()
                                }
                              } catch (error) {
                                // eslint-disable-next-line no-console
                                console.error("Developer key generation failed:", error)
                                setDeveloperToken(null)
                                setDeveloperTokenMessage(
                                  error instanceof Error ? error.message : "Unable to generate key right now.",
                                )
                              }
                            }}
                            className="btn btn-sm btn-line"
                            disabled={!discordId}
                          >
                            <T>Generate developer API key</T>
                          </button>
                          {developerTokenMessage ? (
                            <span className="text-sm text-foreground/60"><T>{developerTokenMessage}</T></span>
                          ) : null}
                          {developerToken ? (
                            <code className="text-sm px-2 py-1 rounded bg-card border border-border/50">{developerToken}</code>
                          ) : null}
                        </div>
                      </div>

                      <div tabIndex={0} role="log" aria-label={tr("Conversation")} className="flex-1 space-y-4 overflow-y-auto pr-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                        {((
                          Array.isArray(ticketThread.messages) && ticketThread.messages.length
                            ? ticketThread.messages
                            : [
                              {
                                id: `${ticketThread.id}-origin`,
                                authorName: ticketThread.name,
                                role: "member",
                                body: ticketThread.message,
                                createdAt: ticketThread.createdAt,
                                attachments: [],
                              },
                            ]
                        ) as any[]).map((entry) => {
                          const attachments = Array.isArray(entry.attachments) ? entry.attachments : []
                          const isAgent = entry.role !== "member"
                          return (
                            <div key={entry.id} className={`flex ${isAgent ? "justify-end" : "justify-start"}`}>
                              <div
                                className={`max-w-[85%] rounded-lg border p-4 space-y-3 shadow-sm ${isAgent
                                    ? "border-primary/30 bg-primary/10 text-foreground"
                                    : "border-border/40 bg-card/40 text-foreground"
                                  }`}
                              >
                                <div
                                  className={`flex flex-wrap items-center gap-2 text-sm ${isAgent ? "justify-end text-right" : ""
                                    }`}
                                >
                                  <p className="font-semibold">
                                    <T>{entry.authorName || (entry.role === "member" ? ticketThread.name : "VectoBeat")}</T>
                                  </p>
                                  <span className="text-foreground/60 text-sm">
                                    {new Date(entry.createdAt).toLocaleString()}
                                  </span>
                                  <span
                                    className={`text-sm ${entry.role === "member" ? "text-foreground/60" : "text-primary"
                                      }`}
                                  >
                                    {entry.role}
                                  </span>
                                </div>
                                <p className={`text-sm text-foreground/80 whitespace-pre-line wrap-break-word ${isAgent ? "text-right" : ""}`}>
                                  {entry.body}
                                </p>
                                {!!attachments.length && (
                                  <div className="grid gap-3">
                                    {attachments.map((file: any, fileIndex: number) => {
                                      const mime = file.type || "application/octet-stream"
                                      const dataUrl = `data:${mime};base64,${file.content}`
                                      const isImage = mime.startsWith("image/")
                                      const isVideo = mime.startsWith("video/")
                                      const isPdf = mime === "application/pdf"
                                      return (
                                        <div
                                          key={`${entry.id}-file-${fileIndex}`}
                                          className="rounded-lg border border-border/40 bg-card p-3 text-sm"
                                        >
                                          <div className="flex items-center justify-between gap-2 mb-2">
                                            <p className="font-semibold truncate"><T>{file.name || `Attachment ${fileIndex + 1}`}</T></p>
                                            <a
                                              href={dataUrl}
                                              download={file.name || `attachment-${fileIndex + 1}`}
                                              className="text-primary text-sm hover:underline"
                                            >
                                              <T>Download</T>
                                            </a>
                                          </div>
                                          {isImage ? (
                                            <Image
                                              src={dataUrl}
                                              alt={tr(file.name || "image attachment")}
                                              width={400}
                                              height={256}
                                              className="rounded-lg max-h-64 w-full object-contain"
                                              unoptimized
                                            />
                                          ) : isVideo ? (
                                            <video controls className="rounded-lg w-full max-h-64">
                                              <source src={dataUrl} type={mime} />
                                            </video>
                                          ) : isPdf ? (
                                            <iframe
                                              src={dataUrl}
                                              className="rounded-lg w-full h-48 bg-white"
                                              title={tr(file.name || "PDF attachment")}
                                            />
                                          ) : (
                                            <p className="text-sm text-foreground/60"><T>Preview unavailable.</T></p>
                                          )}
                                        </div>
                                      )
                                    })}
                                  </div>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>

                      <form className="space-y-3" onSubmit={handleTicketReplySubmit}>
                        <textarea aria-label={tr("Write an update or reply...")}
                          placeholder={tr("Write an update or reply...")}
                          value={ticketReply}
                          onChange={(e) => setTicketReply(e.target.value)}
                          className="field"
                          rows={4}
                        />
                        <div className="flex flex-wrap gap-3">
                          <select aria-label={tr("Status")}
                            value={ticketReplyStatus}
                            onChange={(e) => setTicketReplyStatus(e.target.value)}
                            className="field"
                          >
                            <option value="">{tr("Keep status")}</option>
                            <option value="open">{tr("Open")}</option>
                            <option value="resolved">{tr("Resolved")}</option>
                            <option value="closed">{tr("Closed")}</option>
                            <option value="archived">{tr("Archived")}</option>
                          </select>
                          <label className="px-4 py-2 rounded-lg border border-border/50 text-sm cursor-pointer hover:border-primary/50 transition">
                            <T>Attach files</T>
                            <input
                              key={ticketAttachmentKey}
                              type="file"
                              multiple
                              className="hidden"
                              onChange={(event) => {
                                const files = Array.from(event.target.files || [])
                                setTicketAttachmentFiles(files)
                              }}
                            />
                          </label>
                          {!!ticketAttachmentFiles.length && (
                            <span className="text-sm text-foreground/60 self-center">
                              <T>{ticketAttachmentFiles.length === 1 ? "1 attachment" : `${ticketAttachmentFiles.length} attachments`}</T>
                            </span>
                          )}
                        </div>
                        <div className="flex justify-end gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              setTicketReply("")
                              setTicketReplyStatus("")
                              setTicketAttachmentFiles([])
                              setTicketAttachmentKey((key) => key + 1)
                            }}
                            className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                          >
                            <T>Reset</T>
                          </button>
                          <button
                            type="submit"
                            disabled={supportTicketsLoading}
                            className="btn btn-sm btn-flow disabled:opacity-60"
                          >
                            <T>{supportTicketsLoading ? "Sending..." : "Send reply"}</T>
                          </button>
                        </div>
                      </form>
                    </>
                  ) : (
                    <div className="flex flex-1 items-center justify-center text-sm text-foreground/60">
                      <T>No ticket selected.</T>
                    </div>
                  )}
                </div>
              </div>
            </section>

          </>
        )
      case "contacts": {
        return (
          <>
            <section className="grid lg:grid-cols-4 md:grid-cols-2 gap-4">
              {[
                { label: "Total messages", value: contactMessages.length, detail: "All contact form submissions" },
                {
                  label: "Open",
                  value: contactMessages.filter((msg) => msg.status === "open").length,
                  detail: "Awaiting response",
                },
                {
                  label: "High/Urgent",
                  value: contactMessages.filter((msg) => ["high", "urgent"].includes(msg.priority)).length,
                  detail: "Prioritized messages",
                },
                {
                  label: "Responses sent",
                  value: contactMessages.filter((msg) => msg.response).length,
                  detail: "Replies delivered",
                },
              ].map((card) => (
                <div key={card.label} className="rounded-lg border border-border/50 bg-card p-5">
                  <p className="text-sm text-foreground/60 mb-2 font-medium"><T>{card.label}</T></p>
                  <p className="text-3xl font-bold">
                    {typeof card.value === "number" ? card.value.toLocaleString() : card.value}
                  </p>
                  <p className="text-sm text-foreground/60 mt-1"><T>{card.detail}</T></p>
                </div>
              ))}
            </section>

            <section className="rounded-lg border border-border/50 bg-card p-6 space-y-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-1 flex-wrap gap-3">
                  <input aria-label={tr("Search contacts…")}
                    type="search"
                    placeholder={tr("Search contacts…")}
                    value={contactSearch}
                    onChange={(e) => setContactSearch(e.target.value)}
                    className="field flex-1 min-w-[200px]"
                  />
                  <select aria-label={tr("Status")}
                    value={contactStatusFilter}
                    onChange={(e) => setContactStatusFilter(e.target.value)}
                    className="field"
                  >
                    <option value="all">{tr("All statuses")}</option>
                    <option value="open">{tr("Open")}</option>
                    <option value="resolved">{tr("Resolved")}</option>
                    <option value="published">{tr("Published (review)")}</option>
                    <option value="closed">{tr("Closed")}</option>
                  </select>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={loadContactMessages}
                    className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                  >
                    <T>Refresh</T>
                  </button>
                  <button
                    onClick={() => setIsContactModalOpen(true)}
                    className="btn btn-sm btn-flow"
                  >
                    <T>Create contact</T>
                  </button>
                </div>
              </div>
              {contactActionMessage && <p role="status" className="text-sm text-primary"><T>{contactActionMessage}</T></p>}
              {contactError && <p role="alert" className="text-sm text-destructive"><T>{contactError}</T></p>}
              {contactLoading ? (
                <p className="text-sm text-foreground/60"><T>Loading contact messages…</T></p>
              ) : filteredContacts.length ? (
                <div className="grid lg:grid-cols-[320px_1fr] gap-6">
                  <div className="space-y-3">
                    {filteredContacts.map((msg) => {
                      const isActive = selectedContactId === msg.id
                      const priorityBadge =
                        msg.priority === "urgent"
                          ? "bg-destructive/15 text-destructive"
                          : msg.priority === "high"
                            ? "bg-amber-500/10 text-amber-400"
                            : msg.priority === "low"
                              ? "bg-foreground/10 text-foreground/60"
                              : "bg-primary/10 text-primary"
                      const statusBadge =
                        msg.status === "resolved" || msg.status === "closed"
                          ? "bg-green-500/10 text-green-400"
                          : msg.status === "archived"
                            ? "bg-foreground/10 text-foreground/60"
                            : "bg-violet-500/10 text-violet-400"
                      return (
                        <button
                          key={msg.id}
                          onClick={() => setSelectedContactId(msg.id)}
                          className={`w-full text-left rounded-lg border px-4 py-3 transition ${isActive
                              ? "border-primary/60 bg-primary/5 shadow-lg shadow-primary/10"
                              : "border-border/50 bg-background/70 hover:border-primary/40"
                            }`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <p className="font-semibold truncate"><T>{msg.subject || "Contact message"}</T></p>
                            <div className="flex items-center gap-2">
                              <span
                                className={`px-2 py-0.5 rounded-full text-sm font-semibold ${statusBadge}`}
                              >
                                <T>{msg.status || "open"}</T>
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-sm font-semibold ${priorityBadge}`}
                              >
                                <T>{msg.priority || "normal"}</T>
                              </span>
                            </div>
                          </div>
                          <p className="text-sm text-foreground/60 wrap-break-word">{msg.email}</p>
                          <p className="mt-2 line-clamp-2 text-sm text-foreground/70 wrap-break-word">{msg.message}</p>
                          <div className="mt-2 text-sm text-foreground/60 flex items-center justify-between">
                            <span><T>{msg.company || msg.topic || "Contact"}</T></span>
                            <span>{formatDateTime(msg.updatedAt || msg.createdAt)}</span>
                          </div>
                        </button>
                      )
                    })}
                  </div>

                  <div className="rounded-lg border border-border/50 bg-card p-4 flex flex-col gap-4 min-h-[420px]">
                    {!selectedContact ? (
                      <div className="flex flex-1 items-center justify-center text-sm text-foreground/60">
                        <T>Select a contact to view details and reply by email.</T>
                      </div>
                    ) : (
                      <>
                        <div className="border-b border-border/40 pb-3 space-y-1">
                          <div className="flex items-center gap-3 flex-wrap">
                            <p className="text-lg font-semibold">{selectedContact.name}</p>
                            <span className="text-sm text-foreground/60 font-medium">
                              <T>{selectedContact.status}</T>
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-sm font-semibold ${selectedContact.priority === "urgent"
                                  ? "bg-destructive/15 text-destructive"
                                  : selectedContact.priority === "high"
                                    ? "bg-amber-500/10 text-amber-400"
                                    : selectedContact.priority === "low"
                                      ? "bg-foreground/10 text-foreground/60"
                                      : "bg-primary/10 text-primary"
                                }`}
                            >
                              <T>{selectedContact.priority || "normal"}</T>
                            </span>
                          </div>
                          <p className="text-sm text-foreground/60">{selectedContact.email}</p>
                          <div className="flex flex-wrap gap-3 text-sm text-foreground/60">
                            {selectedContact.company && <span><T>Company: {selectedContact.company}</T></span>}
                            {selectedContact.topic && <span><T>Topic: {selectedContact.topic}</T></span>}
                            {selectedContact.subject && <span><T>Subject: {selectedContact.subject}</T></span>}
                            <span><T>Submitted {new Date(selectedContact.createdAt).toLocaleString()}</T></span>
                          </div>
                        </div>

                        <div className="rounded-lg border border-border/40 bg-background/80 p-3 text-sm text-foreground/80">
                          <p className="font-semibold text-foreground mb-1"><T>Message</T></p>
                          <p className="whitespace-pre-line"><T>{selectedContact.message}</T></p>
                        </div>

                        <div className="grid sm:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label htmlFor="contact-status" className="text-sm font-semibold text-foreground/60"><T>Status</T></label>
                            <select id="contact-status"
                              value={contactStatus || selectedContact.status || "open"}
                              onChange={(e) => {
                                setContactStatus(e.target.value)
                                void handleContactMessageUpdate(selectedContact.id, { status: e.target.value })
                              }}
                              className="w-full px-3 py-2 rounded-lg bg-background border border-border/50 text-sm"
                            >
                              <option value="open">{tr("Open")}</option>
                              <option value="resolved">{tr("Resolved")}</option>
                              <option value="published">{tr("Published (review)")}</option>
                              <option value="closed">{tr("Closed")}</option>
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="contact-priority" className="text-sm font-semibold text-foreground/60"><T>Priority</T></label>
                            <select id="contact-priority"
                              value={contactPriority || selectedContact.priority || "normal"}
                              onChange={(e) => {
                                setContactPriority(e.target.value)
                                void handleContactMessageUpdate(selectedContact.id, { priority: e.target.value })
                              }}
                              className="w-full px-3 py-2 rounded-lg bg-background border border-border/50 text-sm"
                            >
                              {["low", "normal", "high", "urgent"].map((value) => (
                                <option key={value} value={value}>
                                  {value.charAt(0).toUpperCase() + value.slice(1)}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <label htmlFor="contact-response" className="text-sm font-semibold text-foreground/70"><T>Respond by email</T></label>
                          <textarea id="contact-response"
                            value={contactResponse}
                            onChange={(e) => setContactResponse(e.target.value)}
                            rows={4}
                            className="w-full rounded-lg border border-border/50 bg-background px-3 py-2 text-sm"
                            placeholder={tr("Write a reply that will be emailed to the sender.")}
                          />
                          <div className="flex gap-3">
                            <button
                              type="button"
                              onClick={() => {
                                if (!contactResponse.trim()) {
                                  setContactError("Bitte eine Antwort eingeben.")
                                  return
                                }
                                void handleContactMessageUpdate(selectedContact.id, { response: contactResponse })
                              }}
                              className="btn btn-sm btn-flow"
                            >
                              <T>Send reply</T>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setContactResponse("")
                                setContactStatus("")
                                setContactPriority("")
                                setSelectedContactId(null)
                              }}
                              className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                            >
                              <T>Reset</T>
                            </button>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-foreground/60"><T>No contact messages yet.</T></p>
              )}
            </section>
          </>
        )
      }
      case "botControl": {
        const botStatus = systemHealth?.snapshot?.status || systemHealth?.snapshot?.state
        const isBotOnline =
          botStatus && botStatus !== "offline"
            ? true
            : !!(
              systemHealth?.snapshot?.uptimePercent != null ||
              (systemHealth?.snapshot?.activeListeners || 0) > 0 ||
              (systemHealth?.history || []).some((entry: any) => entry?.status === "online")
            )
        return (
          <>
            <section className="grid lg:grid-cols-4 md:grid-cols-2 gap-4">
              {[
                { label: "Actions", value: BOT_ACTIONS.length, detail: "Available lifecycle actions" },
                { label: "Pending", value: botActionLoading ? 1 : 0, detail: "Actions in progress" },
                { label: "Endpoints", value: (systemHealth?.history?.length ?? 0) || "—", detail: "Bot nodes" },
                {
                  label: "Uptime",
                  value:
                    systemHealth?.snapshot?.uptimePercent != null
                      ? `${systemHealth.snapshot.uptimePercent.toFixed?.(2) ?? systemHealth.snapshot.uptimePercent}%`
                      : "—",
                  detail: "From bot metrics",
                },
              ].map((card) => (
                <div key={card.label} className="rounded-lg border border-border/50 bg-card p-5">
                  <p className="text-sm text-foreground/60 mb-2 font-medium"><T>{card.label}</T></p>
                  <p className="text-3xl font-bold">
                    {typeof card.value === "number" ? card.value.toLocaleString() : card.value}
                  </p>
                  <p className="text-sm text-foreground/60 mt-1"><T>{card.detail}</T></p>
                </div>
              ))}
            </section>

            <section className="rounded-lg border border-border/50 bg-card p-6 space-y-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-1 flex-wrap gap-3">
                  <input aria-label={tr("Search actions…")}
                    type="search"
                    placeholder={tr("Search actions…")}
                    onChange={(e) => setBotActionMessage(e.target.value ? `Filter: ${e.target.value}` : null)}
                    className="field flex-1 min-w-[200px]"
                  />
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={loadSystemHealth}
                    className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                  >
                    <T>Refresh metrics</T>
                  </button>
                </div>
              </div>
              <div className="text-sm text-foreground/60">
                <T>{botActionMessage || "Trigger lifecycle actions for the bot and frontend."}</T>
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                {BOT_ACTIONS.map((action) => (
                  <div
                    key={action.key}
                    className="rounded-lg border border-border/50 bg-card p-4 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-semibold"><T>{action.label}</T></p>
                      <button
                        type="button"
                        className="btn btn-sm btn-flow disabled:opacity-60"
                        disabled={botActionLoading === action.key || (action.key === "start" && isBotOnline)}
                         onClick={() => setConfirmModal({
                           title: `Run Bot Action: ${action.label}`,
                           message: `Are you sure you want to trigger the "${action.label}" action? This may cause temporary downtime.`,
                           onConfirm: async () => {
                             setBotActionLoading(action.key)
                             setBotActionMessage(null)
                             try {
                               const headers: HeadersInit = { "Content-Type": "application/json" }
                               if (authToken) {
                                 headers.Authorization = `Bearer ${authToken}`
                               }
                               await apiClient<any>("/api/bot/control", {
                                 method: "POST",
                                 headers,
                                 credentials: "include",
                                 body: JSON.stringify({ discordId, action: action.key }),
                               })
                               setBotActionMessage(`${action.label} executed.`)
                               setConfirmModal(null)
                             } catch (error) {
                               setBotActionMessage(error instanceof Error ? error.message : "Action failed.")
                             } finally {
                               setBotActionLoading(null)
                             }
                           }
                         })}
                      >
                        <T>{botActionLoading === action.key
                          ? "Running..."
                          : action.key === "start" && isBotOnline
                            ? "Bot running"
                            : action.label}</T>
                      </button>
                    </div>
                    <p className="text-sm text-foreground/70"><T>{action.description}</T></p>
                  </div>
                ))}
              </div>
            </section>
          </>
        )
      }
      case "system": {
        const endpoints = [
          { label: "Frontend URL", value: typeof window !== "undefined" ? window.location.origin : "" },
          { label: "API base", value: "/api" },
          { label: "Bot status endpoint", value: systemEndpoints.statusApi || process.env.BOT_STATUS_API_URL || "" },
          {
            label: "Server settings endpoint",
            value: systemEndpoints.serverSettings || process.env.SERVER_SETTINGS_API_URL || "",
          },
        ]
        const filteredEndpoints = endpoints.filter((item) => {
          if (!systemEndpointSearch.trim()) return true
          const term = systemEndpointSearch.toLowerCase()
          return item.label.toLowerCase().includes(term) || item.value.toLowerCase().includes(term)
        })
        const snapshotEntries = Object.entries(systemHealth?.snapshot || {}).filter(
          ([, val]) => val !== undefined && val !== null && (typeof val === "string" || typeof val === "number"),
        )
        const historyItems = Array.isArray(systemHealth?.history) ? systemHealth?.history : []
        const openEnvFromEndpoint = (label: string, value: string) => {
          const normalizedKey = label.toUpperCase().replace(/[^A-Z0-9]+/g, "_")
          setEnvForm({ key: normalizedKey, value: value || "" })
          setIsEnvModalOpen(true)
        }
        const clientInfo =
          typeof window !== "undefined"
            ? {
              userAgent: navigator.userAgent,
              language: navigator.language,
              timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
              screen: `${window.screen.width}x${window.screen.height}`,
            }
            : null
        const clientPerf =
          typeof window !== "undefined" && typeof performance !== "undefined" && "memory" in performance
            ? (performance as unknown as { memory?: { usedJSHeapSize?: number; jsHeapSizeLimit?: number } }).memory
            : null
        const runtimeInfoDerived = {
          nodeEnv: process.env.NODE_ENV || "unknown",
          deployment: process.env.VERCEL_ENV || process.env.NEXT_RUNTIME || "local",
          nextRuntime: process.env.NEXT_RUNTIME || "edge/server",
          region:
            runtimeInfo?.region ||
            process.env.VERCEL_REGION ||
            process.env.AWS_REGION ||
            process.env.FLY_REGION ||
            "local",
          nodeVersion: runtimeInfo?.nodeVersion || process.version || null,
          platform: runtimeInfo?.platform || process.platform || null,
          arch: runtimeInfo?.arch || process.arch || null,
          pid: runtimeInfo?.pid ?? (typeof process.pid === "number" ? process.pid : null),
          uptimeSeconds:
            runtimeInfo?.uptimeSeconds ?? (typeof process.uptime === "function" ? Math.round(process.uptime()) : null),
        }
        const envMap = envEntries.reduce<Record<string, string>>((acc, cur) => {
          acc[cur.key] = cur.value
          return acc
        }, {})
        const snapshotTimestamp =
          systemHealth?.snapshot?.recordedAt || systemHealth?.snapshot?.timestamp || systemHealth?.snapshot?.createdAt
        const configChecks = [
          { label: "Database URL", key: "DATABASE_URL" },
          { label: "Bot status API", key: "BOT_STATUS_API_URL" },
          { label: "Server settings API", key: "SERVER_SETTINGS_API_URL", searchKey: "server_settings" },
          { label: "Queue sync secret", key: "QUEUE_SYNC_API_KEY", searchKey: "queue_sync" },
          { label: "Log ingest token", key: "LOG_INGEST_TOKEN", searchKey: "telemetry" },
        ].map((item) => {
          // 1. Check systemKeys state first if it applies to an API token
          const systemKeyRecord = item.searchKey ? systemKeys.find((k) => k.id === item.searchKey) : null
          if (systemKeyRecord && systemKeyRecord.configured) {
            return { ...item, configured: true }
          }
          
          // 2. Check connectivity data (which comes from backend)
          const connRecord = connectivity.find(c => c.key === item.key)
          if (connRecord && connRecord.status !== "missing") {
            return { ...item, configured: true }
          }

          // 3. Fallback to local environment entries (loaded from /api/admin/env)
          const value = envMap[item.key] || (typeof process !== "undefined" ? process.env[item.key] : null)
          return {
            ...item,
            configured: Boolean(value),
          }
        })
        const resourceOverview = [
          { label: "Env entries", value: envEntries.length },
          { label: "Tracked API keys", value: systemKeys.length },
          { label: "Log events loaded", value: logEvents.length },
          { label: "Endpoints", value: filteredEndpoints.length },
        ]
        const formatConn = (key: string) => {
          const val =
            envMap[key] ||
            (key === "SERVER_SETTINGS_API_URL" ? systemEndpoints.serverSettings : null) ||
            process.env[key]
          if (!val) return { configured: false, display: "Not configured" }
          try {
            const url = new URL(val)
            return { configured: true, display: `${url.protocol}//${url.hostname}${url.port ? `:${url.port}` : ""}` }
          } catch {
            return { configured: true, display: val }
          }
        }



        const redisPrimary =
          envMap.REDIS_URL || envMap.UPSTASH_REDIS_REST_URL || envMap.UPSTASH_REDIS_WS_URL || process.env.REDIS_URL
        const connectionOverview =
          connectivity && connectivity.length
            ? connectivity.map((conn) => ({
              label: conn.label,
              key: conn.key,
              display: conn.url || "Not configured",
              status: conn.status === "missing" ? "missing" : "configured",
              liveStatus: conn.status,
            }))
            : [
              {
                label: "Database",
                key: "DATABASE_URL",
                ...formatConn("DATABASE_URL"),
                status: formatConn("DATABASE_URL").configured ? "configured" : "missing",
                liveStatus: "unknown",
              },
              {
                label: "Redis",
                key: "REDIS_URL",
                configured: Boolean(redisPrimary),
                display: formatConn(redisPrimary ? "REDIS_URL" : "UPSTASH_REDIS_REST_URL").display,
                status: Boolean(redisPrimary) ? "configured" : "missing",
                liveStatus: "unknown",
              },
              {
                label: "Cache",
                key: "CACHE_URL",
                ...formatConn("CACHE_URL"),
                status: formatConn("CACHE_URL").configured ? "configured" : "missing",
                liveStatus: "unknown",
              },
              {
                label: "Upstash REST",
                key: "UPSTASH_REDIS_REST_URL",
                ...formatConn("UPSTASH_REDIS_REST_URL"),
                status: formatConn("UPSTASH_REDIS_REST_URL").configured ? "configured" : "missing",
                liveStatus: "unknown",
              },
              {
                label: "Upstash WS",
                key: "UPSTASH_REDIS_WS_URL",
                ...formatConn("UPSTASH_REDIS_WS_URL"),
                status: formatConn("UPSTASH_REDIS_WS_URL").configured ? "configured" : "missing",
                liveStatus: "unknown",
              },
              {
                label: "Status API",
                key: "BOT_STATUS_API_URL",
                ...formatConn("BOT_STATUS_API_URL"),
                status: formatConn("BOT_STATUS_API_URL").configured ? "configured" : "missing",
                liveStatus: "unknown",
              },
              {
                label: "Server settings",
                key: "SERVER_SETTINGS_API_URL",
                ...formatConn("SERVER_SETTINGS_API_URL"),
                status: formatConn("SERVER_SETTINGS_API_URL").configured ? "configured" : "missing",
                liveStatus: "unknown",
              },
              {
                label: "Queue sync",
                key: "QUEUE_SYNC_ENDPOINT",
                ...formatConn("QUEUE_SYNC_ENDPOINT"),
                status: formatConn("QUEUE_SYNC_ENDPOINT").configured ? "configured" : "missing",
                liveStatus: "unknown",
              },
            ]
        const latestHealthTimestamp =
          systemHealth?.history && systemHealth.history.length
            ? systemHealth.history[0]?.timestamp || systemHealth.history[0]?.createdAt
            : systemHealth?.snapshot?.timestamp
        return (
          <>
            <section className="grid lg:grid-cols-4 md:grid-cols-2 gap-4">
              {[
                {
                  label: "Nodes",
                  value: (systemHealth?.history?.length ?? 0) || "—",
                  detail: "Active bot nodes",
                },
                {
                  label: "Players",
                  value: systemHealth?.snapshot?.activeListeners ?? "—",
                  detail: "Current players",
                },
                {
                  label: "Listeners",
                  value: systemHealth?.snapshot?.activeListeners ?? "—",
                  detail: "Active listeners",
                },
                {
                  label: "Uptime",
                  value:
                    systemHealth?.snapshot?.uptimePercent != null
                      ? `${systemHealth.snapshot.uptimePercent.toFixed?.(2) ?? systemHealth.snapshot.uptimePercent}%`
                      : "—",
                  detail: "Reported uptime",
                },
              ].map((card) => (
                <div key={card.label} className="rounded-lg border border-border/50 bg-card p-5">
                  <p className="text-sm text-foreground/60 mb-2 font-medium"><T>{card.label}</T></p>
                  <p className="text-3xl font-bold">
                    {typeof card.value === "number" ? card.value.toLocaleString() : card.value}
                  </p>
                  <p className="text-sm text-foreground/60 mt-1"><T>{card.detail}</T></p>
                </div>
              ))}
            </section>

            <section className="rounded-lg border border-border/50 bg-card p-6 space-y-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-1 flex-wrap gap-3">
                  <input aria-label={tr("Search endpoints...")}
                    type="search"
                    placeholder={tr("Search endpoints...")}
                    value={systemEndpointSearch}
                    onChange={(e) => setSystemEndpointSearch(e.target.value)}
                    className="field flex-1 min-w-[200px]"
                  />
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={loadSystemHealth}
                    className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                  >
                    <T>Refresh</T>
                  </button>
                </div>
              </div>
              {systemHealthError && <p role="alert" className="text-sm text-destructive"><T>{systemHealthError}</T></p>}
              <div className="grid md:grid-cols-2 gap-3">
                {filteredEndpoints.length ? (
                  filteredEndpoints.map((item) => (
                    <div key={item.label} className="rounded-lg border border-border/50 bg-card p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm text-foreground/60 font-medium"><T>{item.label}</T></p>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (typeof navigator !== "undefined" && navigator.clipboard && item.value) {
                                navigator.clipboard.writeText(item.value).catch(() => null)
                              }
                            }}
                            className="px-2 py-1 text-sm border border-border/50 hover:bg-card transition-colors rounded-lg"
                          >
                            <T>Copy</T>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEnvFromEndpoint(item.label, item.value)}
                            className="px-2 py-1 text-sm border border-border/50 hover:bg-card transition-colors rounded-lg"
                          >
                            <T>Edit</T>
                          </button>
                        </div>
                      </div>
                      <p className="text-sm text-foreground/80 break-all"><T>{item.value || "Not configured"}</T></p>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-foreground/60 col-span-full"><T>No endpoints match your search.</T></p>
                )}
              </div>
              <div className="grid md:grid-cols-2 gap-3">
                <div className="rounded-lg border border-border/50 bg-card p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-foreground/60 font-medium"><T>Connectivity</T></p>
                    <span className="text-sm text-foreground/60"><T>Last update {formatDateTime(latestHealthTimestamp)}</T></span>
                  </div>
                  <div className="space-y-1 text-sm text-foreground/80">
                    {connectionOverview.map((conn) => (
                      <div key={conn.label} className="flex items-center justify-between gap-2">
                        <div className="flex-1">
                          <p className="font-semibold"><T>{conn.label}</T></p>
                          <p className="text-sm text-foreground/60 break-all">{conn.display}</p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-sm font-semibold ${conn.status === "configured"
                              ? "bg-primary/10 text-primary"
                              : "bg-destructive/15 text-destructive"
                            }`}
                        >
                          <T>{conn.status}</T>
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-sm font-semibold ${conn.liveStatus === "online"
                              ? "bg-green-500/10 text-green-400"
                              : "bg-amber-500/10 text-amber-400"
                            }`}
                        >
                          {conn.liveStatus}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-lg border border-border/50 bg-card p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-foreground/60 font-medium"><T>Packages</T></p>
                    <input aria-label={tr("Filter packages...")}
                      type="search"
                      value={packageSearch}
                      onChange={(e) => setPackageSearch(e.target.value)}
                      placeholder={tr("Filter packages...")}
                      className="field"
                    />
                  </div>
                  <div tabIndex={0} role="group" aria-label={tr("Packages")} className="space-y-2 max-h-72 overflow-auto pr-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {filteredPackages.map((pkg) => (
                      <div key={`${pkg.type}-${pkg.name}`} className="flex items-center justify-between text-sm">
                        <div>
                          <p className="font-semibold">{pkg.name}</p>
                          <p className="text-sm text-foreground/60 font-medium">{pkg.type}</p>
                        </div>
                        <span className="text-sm font-semibold text-foreground/70">{pkg.version}</span>
                      </div>
                    ))}
                    {!filteredPackages.length && (
                      <p className="text-sm text-foreground/60"><T>No packages match your search.</T></p>
                    )}
                  </div>
                </div>
              </div>
              <div className="grid lg:grid-cols-4 sm:grid-cols-2 gap-3">
                {resourceOverview.map((res) => (
                  <div
                    key={res.label}
                    className="rounded-lg border border-border/50 bg-card p-4 flex flex-col gap-1"
                  >
                    <p className="text-sm text-foreground/60 font-medium"><T>{res.label}</T></p>
                    <p className="text-2xl font-bold">
                      {typeof res.value === "number" ? res.value.toLocaleString() : String(res.value)}
                    </p>
                  </div>
                ))}
              </div>
              <div className="grid md:grid-cols-2 gap-3">
                <div className="rounded-lg border border-border/50 bg-card p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-foreground/60 font-medium"><T>Snapshot</T></p>
                    <span className="text-sm text-foreground/60">
                      <T>{formatDateTime(snapshotTimestamp) || "No timestamp"}</T>
                    </span>
                  </div>
                  {snapshotEntries.length ? (
                    <div className="space-y-1">
                      {snapshotEntries.map(([key, val]) => {
                        const label = key
                          .replace(/([a-z])([A-Z])/g, "$1 $2")
                          .replace(/_/g, " ")
                          .replace(/\b\w/g, (c) => c.toUpperCase())
                        const isTimestampKey = /time|date|at$|since$/i.test(key)
                        const value =
                          typeof val === "number"
                            ? val.toLocaleString()
                            : isTimestampKey
                              ? formatDateTime(val as string)
                              : String(val)
                        return (
                          <div key={key} className="flex items-center justify-between text-sm text-foreground/80">
                            <span className="capitalize"><T>{label}</T></span>
                            <span className="font-semibold">{value}</span>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-foreground/60"><T>No snapshot metrics available.</T></p>
                  )}
                </div>
                <div className="rounded-lg border border-border/50 bg-card p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-foreground/60 font-medium"><T>History</T></p>
                    <span className="text-sm text-foreground/60"><T>{historyItems.length} entries</T></span>
                  </div>
                  {historyItems.length ? (
                    <div tabIndex={0} role="group" aria-label={tr("History")} className="space-y-2 max-h-72 overflow-auto pr-1">
                      {historyItems.slice(0, 12).map((item: any, idx: number) => (
                        <div key={`history-${idx}`} className="border border-border/30 p-2 bg-background/70 rounded-lg">
                          <div className="flex items-center justify-between text-sm text-foreground/70">
                            <span><T>{item.status || "OK"}</T></span>
                            <span className="text-sm text-foreground/60">{formatDateTime(item.timestamp)}</span>
                          </div>
                          {item.uptimePercent != null && (
                            <p className="text-sm text-foreground/70"><T>Uptime {item.uptimePercent}%</T></p>
                          )}
                          {item.activeListeners != null && (
                            <p className="text-sm text-foreground/70"><T>Listeners {item.activeListeners}</T></p>
                          )}
                          {item.message && <p className="text-sm text-foreground/60"><T>{item.message}</T></p>}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-foreground/60"><T>No history yet.</T></p>
                  )}
                </div>
              </div>
              <div className="grid md:grid-cols-2 gap-3">
                <div className="rounded-lg border border-border/50 bg-card p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-foreground/60 font-medium"><T>Runtime</T></p>
                    <span className="text-sm text-foreground/60"><T>Deployment</T></span>
                  </div>
                  <div className="space-y-1 text-sm text-foreground/80">
                    <div className="flex items-center justify-between">
                      <span><T>Node env</T></span>
                      <span className="font-semibold">{runtimeInfoDerived.nodeEnv}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span><T>Environment</T></span>
                      <span className="font-semibold">{runtimeInfoDerived.deployment}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span><T>Runtime</T></span>
                      <span className="font-semibold">{runtimeInfoDerived.nextRuntime}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span><T>Region</T></span>
                      <span className="font-semibold">{runtimeInfoDerived.region || "—"}</span>
                    </div>
                  </div>
                </div>
                <div className="rounded-lg border border-border/50 bg-card p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-foreground/60 font-medium"><T>Frontend session</T></p>
                    <span className="text-sm text-foreground/60"><T>Client</T></span>
                  </div>
                  {clientInfo ? (
                    <div className="space-y-1 text-sm text-foreground/80">
                      <div className="flex items-center justify-between">
                        <span><T>Timezone</T></span>
                        <span className="font-semibold">{clientInfo.timezone}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span><T>Language</T></span>
                        <span className="font-semibold">{clientInfo.language}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span><T>Screen</T></span>
                        <span className="font-semibold">{clientInfo.screen}</span>
                      </div>
                      <div className="text-sm text-foreground/60 break-all">
                        <T>{clientInfo.userAgent || "No user agent"}</T>
                      </div>
                      {clientPerf ? (
                        <div className="text-sm text-foreground/60">
                          <T>Memory{" "}
                          {clientPerf.usedJSHeapSize && clientPerf.jsHeapSizeLimit
                            ? `${(clientPerf.usedJSHeapSize / 1048576).toFixed(1)} MB / ${(
                              (clientPerf.jsHeapSizeLimit || 0) /
                              1048576
                            ).toFixed(1)} MB`
                            : "n/a"}</T>
                        </div>
                      ) : null}
                    </div>
                  ) : (
                    <p className="text-sm text-foreground/60"><T>Client details available in browser only.</T></p>
                  )}
                </div>
              </div>
              <div className="grid md:grid-cols-2 gap-3">
                <div className="rounded-lg border border-border/50 bg-card p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-foreground/60 font-medium"><T>Backend</T></p>
                    <span className="text-sm text-foreground/60"><T>Server</T></span>
                  </div>
                  <div className="space-y-1 text-sm text-foreground/80">
                    <div className="flex items-center justify-between">
                      <span><T>Node version</T></span>
                      <span className="font-semibold">{runtimeInfoDerived.nodeVersion || "—"}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span><T>Platform</T></span>
                      <span className="font-semibold">
                        {(runtimeInfoDerived.platform || "n/a") + " " + (runtimeInfoDerived.arch || "")}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span><T>Process</T></span>
                      <span className="font-semibold">
                        {typeof runtimeInfoDerived.pid === "number" && Number.isFinite(runtimeInfoDerived.pid)
                          ? runtimeInfoDerived.pid
                          : "—"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span><T>Next runtime</T></span>
                      <span className="font-semibold">{runtimeInfoDerived.nextRuntime}</span>
                    </div>
                  </div>
                </div>
                <div className="rounded-lg border border-border/50 bg-card p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-foreground/60 font-medium"><T>Configuration</T></p>
                    <span className="text-sm text-foreground/60"><T>Env</T></span>
                  </div>
                  <div className="space-y-1 text-sm text-foreground/80">
                    {configChecks.map((check) => (
                      <div key={check.key} className="flex items-center justify-between">
                        <span><T>{check.label}</T></span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-sm font-semibold ${check.configured ? "bg-primary/10 text-primary" : "bg-destructive/15 text-destructive"
                            }`}
                        >
                          <T>{check.configured ? "Configured" : "Missing"}</T>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          </>
        )
      }
      case "logs": {
        const filteredLogs = logEvents.filter((item) => {
          const typeValue = (item.type || "").toLowerCase()
          const matchesType = logTypeFilter === "all" ? true : typeValue.includes(logTypeFilter)
          if (!matchesType) return false
          if (!logSearch.trim()) return true
          const term = logSearch.toLowerCase()
          return (
            (item.type && item.type.toLowerCase().includes(term)) ||
            (item.name && item.name.toLowerCase().includes(term)) ||
            (item.guildId && String(item.guildId).toLowerCase().includes(term)) ||
            (item.metadata && JSON.stringify(item.metadata).toLowerCase().includes(term))
          )
        })
        return (
          <>
            <section className="grid lg:grid-cols-4 md:grid-cols-2 gap-4">
              {[
                { label: "Items", value: logEvents.length, detail: "Recent combined activity" },
                {
                  label: "Blog",
                  value: logEvents.filter((item) => item.type === "Blog update").length,
                  detail: "Content updates",
                },
                {
                  label: "Tickets",
                  value: logEvents.filter((item) => item.type === "Ticket").length,
                  detail: "Support events",
                },
                {
                  label: "Campaigns",
                  value: logEvents.filter((item) => item.type === "Campaign").length,
                  detail: "Newsletter events",
                },
              ].map((card) => (
                <div key={card.label} className="rounded-lg border border-border/50 bg-card p-5">
                  <p className="text-sm text-foreground/60 mb-2 font-medium"><T>{card.label}</T></p>
                  <p className="text-3xl font-bold">
                    {typeof card.value === "number" ? card.value.toLocaleString() : card.value}
                  </p>
                  <p className="text-sm text-foreground/60 mt-1"><T>{card.detail}</T></p>
                </div>
              ))}
            </section>

            <section className="rounded-lg border border-border/50 bg-card p-6 space-y-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-1 flex-wrap gap-3">
                  <input aria-label={tr("Search logs...")}
                    type="search"
                    placeholder={tr("Search logs...")}
                    value={logSearch}
                    onChange={(e) => setLogSearch(e.target.value)}
                    className="field flex-1 min-w-[200px]"
                  />
                  <select aria-label={tr("Type")}
                    value={logTypeFilter}
                    onChange={(e) => setLogTypeFilter(e.target.value)}
                    className="field"
                  >
                    <option value="all">{tr("All types")}</option>
                    <option value="blog">{tr("Blog")}</option>
                    <option value="ticket">{tr("Ticket")}</option>
                    <option value="campaign">{tr("Campaign")}</option>
                    <option value="bot">{tr("Bot")}</option>
                    <option value="system">{tr("System")}</option>
                  </select>
                </div>
                <div className="flex flex-wrap gap-3">
                  <label className="flex items-center gap-2 text-sm text-foreground/70">
                    <input
                      type="checkbox"
                      checked={logsLive}
                      onChange={(e) => setLogsLive(e.target.checked)}
                      className="h-4 w-4"
                    />
                    <T>Live refresh</T>
                  </label>
                  <button
                    onClick={loadLogs}
                    className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                  >
                    <T>Refresh</T>
                  </button>
                  <a
                    href={
                      discordId
                        ? `/api/admin/logs?discordId=${encodeURIComponent(discordId)}&download=1`
                        : undefined
                    }
                    className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                    aria-disabled={!discordId}
                  >
                    <T>Download JSON</T>
                  </a>
                </div>
              </div>
              {logsLoading ? (
                <p className="text-sm text-foreground/60"><T>Loading logs…</T></p>
              ) : logsError ? (
                <p className="text-sm text-destructive"><T>{logsError}</T></p>
              ) : filteredLogs.length ? (
                <div className="space-y-3">
                  {filteredLogs.map((item) => (
                    <div
                      key={`log-${item.id}`}
                      className="rounded-lg border border-border/50 bg-card p-4 flex flex-col gap-1"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-semibold">{item.type}</span>
                        <span className="text-sm text-primary/70 font-medium">
                          {new Date(item.createdAt).toLocaleString()}
                        </span>
                      </div>
                      {item.name && <p className="text-sm text-foreground/70 font-semibold">{item.name}</p>}
                      <p className="text-sm text-foreground/60">
                        <T>{item.guildId ? `Guild: ${item.guildId}` : "Global"} •{" "}
                        {item.success != null ? (item.success ? "Success" : "Failed") : "—"}</T>
                      </p>
                      {item.metadata && (
                        <pre className="text-sm text-foreground/70 bg-card rounded p-2 overflow-x-auto">
                          {JSON.stringify(item.metadata, null, 2)}
                        </pre>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-foreground/60"><T>No recent activity yet.</T></p>
              )}
            </section>
          </>
        )
      }
      case "users": {
        return (
          <>
            <section className="grid lg:grid-cols-4 md:grid-cols-2 gap-4">
              {[
                { label: "Total users", value: totalUsers, detail: "Tracked profiles" },
                { label: "Admins", value: adminCount, detail: "Role: admin" },
                { label: "Operators", value: operatorCount, detail: "Role: operator" },
                { label: "Active this week", value: recentActiveUsers, detail: "Last seen ≤ 7 days" },
              ].map((card) => (
                <div key={card.label} className="rounded-lg border border-border/50 bg-card p-5">
                  <p className="text-sm text-foreground/60 mb-2 font-medium"><T>{card.label}</T></p>
                  <p className="text-3xl font-bold">
                    {typeof card.value === "number" ? card.value.toLocaleString() : card.value}
                  </p>
                  <p className="text-sm text-foreground/60 mt-1"><T>{card.detail}</T></p>
                </div>
              ))}
            </section>

            <section className="rounded-lg border border-border/50 bg-card p-6">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between mb-4">
                <div className="flex flex-1 flex-wrap gap-3">
                  <input aria-label={tr("Search users...")}
                    type="search"
                    placeholder={tr("Search users...")}
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    className="field flex-1 min-w-[200px]"
                  />
                  <select aria-label={tr("Role")}
                    value={userRoleFilter}
                    onChange={(e) => setUserRoleFilter(e.target.value)}
                    className="field"
                  >
                    <option value="all">{tr("All roles")}</option>
                    <option value="member">{tr("Member")}</option>
                    <option value="operator">{tr("Operator")}</option>
                    <option value="admin">{tr("Admin")}</option>
                  </select>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={loadAdminUsers}
                    className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                  >
                    <T>Refresh</T>
                  </button>
                </div>
              </div>
              {usersError && <p role="alert" className="text-sm text-destructive mb-4"><T>{usersError}</T></p>}
              {usersLoading ? (
                <p className="text-sm text-foreground/60"><T>Loading users…</T></p>
              ) : filteredUsers.length ? (
                <div className="space-y-3">
                  {filteredUsers.map((user) => {
                    const publicProfileHref = user.profilePublic ? buildProfileHref(user.handle) : null
                    return (
                      <div
                        key={user.id}
                        className="rounded-lg border border-border/50 bg-card p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden">
                            {user.avatarUrl ? (
                              <Image
                                src={user.avatarUrl}
                                alt={user.displayName || user.username || user.id}
                                width={48}
                                height={48}
                                className="h-12 w-12 object-cover"
                                unoptimized
                              />
                            ) : (
                              <span className="font-semibold text-primary">
                                {(user.displayName || user.username || user.id).slice(0, 2).toUpperCase()}
                              </span>
                            )}
                          </div>
                          <div>
                            <p className="font-semibold"><T>{user.displayName || user.username || "Unknown user"}</T></p>
                            <p className="text-sm text-foreground/60"><T>{user.email || "No email"}</T></p>
                            <p className="text-sm text-foreground/60">
                              <T>Last seen {new Date(user.lastSeen).toLocaleString()} • Guilds {user.guildCount}</T>
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-col md:flex-row md:items-center gap-3 flex-1 justify-end">
                          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                            <span className="text-sm text-foreground/60">
                              <T>2FA: {user.twoFactorEnabled ? "Enabled" : "Disabled"}</T>
                            </span>
                            <select aria-label={`${tr("Role")}: ${user.username || user.id}`}
                              value={user.role}
                              onChange={(e) => handleUserRoleChange(user.id, e.target.value as UserRole)}
                              disabled={userRoleUpdating === user.id}
                              className="field"
                            >
                              <option value="member">{tr("Member")}</option>
                              <option value="operator">{tr("Operator")}</option>
                              <option value="admin">{tr("Admin")}</option>
                              <option value="partner">{tr("Partner")}</option>
                            </select>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {publicProfileHref && (
                              <Link
                                href={publicProfileHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                              >
                                <T>Public profile</T>
                              </Link>
                            )}
                            <button
                              type="button"
                              onClick={() => setUserPreview(user)}
                              className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                            >
                              <T>Quick view</T>
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="text-sm text-foreground/60"><T>No users match your filters.</T></p>
              )}
            </section>
          </>
        )
      }
      case "subscriptions": {
        return (
          <>
            <section className="grid lg:grid-cols-4 md:grid-cols-2 gap-4">
              {[
                { label: "Active", value: activeSubscriptionCount, detail: "Billing every month" },
                { label: "Canceled", value: canceledSubscriptionCount, detail: "Ended plans" },
                { label: "Past due", value: overdueSubscriptionCount, detail: "Need attention" },
                { label: "MRR (€)", value: subscriptionMRR, detail: "Active monthly revenue" },
              ].map((card) => (
                <div key={card.label} className="rounded-lg border border-border/50 bg-card p-5">
                  <p className="text-sm text-foreground/60 mb-2 font-medium"><T>{card.label}</T></p>
                  <p className="text-3xl font-bold">
                    {typeof card.value === "number" ? card.value.toLocaleString() : card.value}
                  </p>
                  <p className="text-sm text-foreground/60 mt-1"><T>{card.detail}</T></p>
                </div>
              ))}
            </section>

            <section className="rounded-lg border border-border/50 bg-card p-6">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between mb-4">
                <div className="flex flex-1 flex-wrap gap-3">
                  <input aria-label={tr("Search subscriptions...")}
                    type="search"
                    placeholder={tr("Search subscriptions...")}
                    value={subscriptionSearch}
                    onChange={(e) => setSubscriptionSearch(e.target.value)}
                    className="field flex-1 min-w-[200px]"
                  />
                  <select aria-label={tr("Status")}
                    value={subscriptionStatusFilter}
                    onChange={(e) => setSubscriptionStatusFilter(e.target.value)}
                    className="field"
                  >
                    <option value="all">{tr("All statuses")}</option>
                    <option value="active">{tr("Active")}</option>
                    <option value="past_due">{tr("Past due")}</option>
                    <option value="canceled">{tr("Canceled")}</option>
                  </select>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={loadAdminSubscriptions}
                    className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                  >
                    <T>Refresh</T>
                  </button>
                  <button
                    onClick={() => setIsSubscriptionModalOpen(true)}
                    className="btn btn-sm btn-flow"
                  >
                    <T>Create subscription</T>
                  </button>
                </div>
              </div>
              {subscriptionsError && <p role="alert" className="text-sm text-destructive mb-4"><T>{subscriptionsError}</T></p>}
              {subscriptionsLoading ? (
                <p className="text-sm text-foreground/60"><T>Loading subscriptions…</T></p>
              ) : filteredSubscriptions.length ? (
                <div className="space-y-4">
                  {filteredSubscriptions.map((sub) => (
                    <div
                      key={sub.id}
                      className="rounded-lg border border-border/50 bg-card p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
                    >
                      <div>
                        <p className="font-semibold">{sub.name}</p>
                        <p className="text-sm text-foreground/60">
                          <T>Server ID {sub.discordServerId} • Tier {sub.tier || "—"}</T>
                        </p>
                        <p className="text-sm text-foreground/60">
                          <T>Period {new Date(sub.currentPeriodStart).toLocaleDateString()} →{" "}
                          {new Date(sub.currentPeriodEnd).toLocaleDateString()}</T>
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-3 lg:items-center">
                        <select aria-label={`${tr("Status")}: ${sub.name}`}
                          value={sub.status}
                          onChange={(e) => handleSubscriptionUpdate(sub.id, { status: e.target.value })}
                          disabled={subscriptionUpdating === sub.id}
                          className="field"
                        >
                          <option value="active">{tr("Active")}</option>
                          <option value="past_due">{tr("Past due")}</option>
                          <option value="canceled">{tr("Canceled")}</option>
                          <option value="trialing">{tr("Trialing")}</option>
                        </select>
                        <select aria-label={`${tr("Tier")}: ${sub.name}`}
                          value={sub.tier}
                          onChange={(e) => handleSubscriptionUpdate(sub.id, { tier: e.target.value })}
                          disabled={subscriptionUpdating === sub.id}
                          className="field"
                        >
                          {["free", "starter", "pro", "enterprise"].map((tier) => (
                            <option key={tier} value={tier}>
                              {tier.charAt(0).toUpperCase() + tier.slice(1)}
                            </option>
                          ))}
                        </select>
                        <span className="text-sm font-semibold">{sub.pricePerMonth.toFixed(2)} €</span>
                        <button
                          type="button"
                          onClick={() => setSubscriptionPreview(sub)}
                          className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                        >
                          <T>View</T>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-foreground/60"><T>No subscriptions match your filters.</T></p>
              )}
            </section>
          </>
        )
      }
      case "billing": {
        const overdue = billingItems.filter((item) => item.overdue).length
        const upcoming = billingItems.filter((item) => !item.overdue && item.status === "active").length
        const monthlyRecurring = subscriptionMRR
        const nextRenewal = billingItems
          .filter((item) => item.status === "active" && new Date(item.currentPeriodEnd).getTime() > Date.now())
          .map((item) => new Date(item.currentPeriodEnd))
          .sort((a, b) => a.getTime() - b.getTime())[0]
        return (
          <>
            <section className="grid lg:grid-cols-4 md:grid-cols-2 gap-4">
              {[
                { label: "Active invoices", value: upcoming, detail: "Due in current cycle" },
                { label: "Overdue", value: overdue, detail: "Need attention" },
                { label: "MRR (€)", value: monthlyRecurring, detail: "Active revenue" },
                {
                  label: "Next renewal",
                  value: nextRenewal ? formatDateTime(nextRenewal) : "—",
                  detail: "Closest billing date",
                },
              ].map((card) => (
                <div key={card.label} className="rounded-lg border border-border/50 bg-card p-5">
                  <p className="text-sm text-foreground/60 mb-2 font-medium"><T>{card.label}</T></p>
                  <p className="text-3xl font-bold">
                    {typeof card.value === "number" ? card.value.toLocaleString() : card.value}
                  </p>
                  <p className="text-sm text-foreground/60 mt-1"><T>{card.detail}</T></p>
                </div>
              ))}
            </section>

            <section className="rounded-lg border border-border/50 bg-card p-6 space-y-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-1 flex-wrap gap-3">
                  <input aria-label={tr("Search billing…")}
                    type="search"
                    placeholder={tr("Search billing…")}
                    value={billingSearch}
                    onChange={(e) => setBillingSearch(e.target.value)}
                    className="field flex-1 min-w-[200px]"
                  />
                  <select aria-label={tr("Status")}
                    className="field"
                    value={subscriptionStatusFilter}
                    onChange={(e) => setSubscriptionStatusFilter(e.target.value)}
                  >
                    <option value="all">{tr("All statuses")}</option>
                    <option value="active">{tr("Active")}</option>
                    <option value="past_due">{tr("Past due")}</option>
                    <option value="canceled">{tr("Canceled")}</option>
                    <option value="trialing">{tr("Trialing")}</option>
                  </select>
                  <input aria-label={tr("Enter Stripe checkout session ID")}
                    type="text"
                    placeholder={tr("Enter Stripe checkout session ID")}
                    value={billingInvoiceSessionId}
                    onChange={(e) => setBillingInvoiceSessionId(e.target.value)}
                    className="field flex-1 min-w-[200px]"
                  />
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={loadAdminSubscriptions}
                    className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                  >
                    <T>Refresh</T>
                  </button>
                  <button
                    type="button"
                    onClick={handleBillingInvoiceRequest}
                    className="btn btn-sm btn-flow"
                  >
                    <T>Generate invoice</T>
                  </button>
                </div>
              </div>
              {billingMessage && <p role="status" className="text-sm text-foreground/60"><T>{billingMessage}</T></p>}

              <div className="space-y-3">
                {filteredBillingItems.length ? (
                  filteredBillingItems.map((item) => (
                    <div
                      key={`billing-${item.id}`}
                      className="rounded-lg border border-border/50 bg-card p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
                    >
                      <div>
                        <p className="font-semibold">{item.name}</p>
                        <p className="text-sm text-foreground/60">
                          <T>Next invoice {new Date(item.currentPeriodEnd).toLocaleString()}</T>
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="text-sm font-semibold">{item.pricePerMonth.toFixed(2)} €</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-sm font-semibold ${item.overdue ? "bg-destructive/20 text-destructive" : "bg-primary/10 text-primary"
                            }`}
                        >
                          <T>{item.overdue ? "Overdue" : "Scheduled"}</T>
                        </span>
                        <button
                          type="button"
                          onClick={() => setBillingPreview(item)}
                          className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                        >
                          <T>View</T>
                        </button>
                        <button
                          type="button"
                          onClick={() => openInvoiceForSubscription(item.id)}
                          className="btn btn-sm btn-flow"
                        >
                          <T>Invoice</T>
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-foreground/60"><T>No billing data yet.</T></p>
                )}
              </div>
            </section>
          </>
        )
      }
      case "apiKeys": {
        const configuredCount = systemKeys.filter((key) => key.configured).length
        const requiredMissing = systemKeys.filter((key) => key.required && !key.configured).length
        const optionalMissing = systemKeys.filter((key) => !key.required && !key.configured).length
        const endpoints = [
          { label: "Status API URL", value: systemEndpoints.statusApi },
          { label: "Queue sync endpoint", value: systemEndpoints.queueSync },
          { label: "Server settings endpoint", value: systemEndpoints.serverSettings },
          { label: "Telemetry ingest", value: systemEndpoints.telemetry },
          {
            label: "Status fallbacks",
            value:
              systemEndpoints.statusFallbacks && systemEndpoints.statusFallbacks.length
                ? systemEndpoints.statusFallbacks.join(", ")
                : "",
          },
        ]
        const copyToClipboard = (value: string) => {
          if (typeof navigator !== "undefined" && navigator.clipboard) {
            navigator.clipboard.writeText(value).catch(() => null)
          }
        }
        return (
          <>
            <section className="grid lg:grid-cols-4 md:grid-cols-2 gap-4">
              {[
                { label: "Configured keys", value: configuredCount, detail: "Active secrets in runtime" },
                { label: "Missing (required)", value: requiredMissing, detail: "Keys that block automation" },
                { label: "Missing (optional)", value: optionalMissing, detail: "Recommended hardening" },
                { label: "Env entries", value: envEntries.length || 0, detail: "Variables in .env" },
              ].map((card) => (
                <div key={card.label} className="rounded-lg border border-border/50 bg-card p-5">
                  <p className="text-sm text-foreground/60 mb-2 font-medium"><T>{card.label}</T></p>
                  <p className="text-3xl font-bold">
                    {typeof card.value === "number" ? card.value.toLocaleString() : card.value}
                  </p>
                  <p className="text-sm text-foreground/60 mt-1"><T>{card.detail}</T></p>
                </div>
              ))}
            </section>

            <section className="rounded-lg border border-border/50 bg-card p-6 space-y-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-1 flex-wrap gap-3">
                  <input aria-label={tr("Search API keys…")}
                    type="search"
                    placeholder={tr("Search API keys…")}
                    value={apiKeySearch}
                    onChange={(e) => setApiKeySearch(e.target.value)}
                    className="field flex-1 min-w-[200px]"
                  />
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={loadSystemKeys}
                    className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                    disabled={systemKeyLoading}
                  >
                    <T>{systemKeyLoading ? "Refreshing…" : "Refresh"}</T>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSystemKeyError(null)
                      setIsApiKeyModalOpen(true)
                    }}
                    className="btn btn-sm btn-flow"
                  >
                    <T>Create API key</T>
                  </button>
                </div>
              </div>
              {systemKeyMessage && <p role="status" className="text-sm text-primary"><T>{systemKeyMessage}</T></p>}
              {systemKeyError && <p role="alert" className="text-sm text-destructive"><T>{systemKeyError}</T></p>}
              {systemKeyLoading ? (
                <p className="text-sm text-foreground/60"><T>Loading API key status…</T></p>
              ) : filteredSystemKeys.length ? (
                <div className="space-y-3">
                  {filteredSystemKeys.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-lg border border-border/50 bg-card p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-3 flex-wrap">
                          <p className="font-semibold">{entry.label}</p>
                          <span
                            className={`px-2 py-0.5 rounded-full text-sm font-semibold ${entry.configured
                                ? "bg-primary/10 text-primary"
                                : entry.required
                                  ? "bg-destructive/15 text-destructive"
                                  : "bg-foreground/10 text-foreground/60"
                              }`}
                          >
                            <T>{entry.configured ? "Configured" : entry.required ? "Missing" : "Optional"}</T>
                          </span>
                        </div>
                        <p className="text-sm text-foreground/70">{entry.description}</p>
                        <p className="text-sm text-foreground/60">
                          <T>Env:</T> <code className="text-sm">{entry.envVar}</code>
                          {entry.envVars.length > 1 && ` (fallbacks: ${entry.envVars.slice(1).join(", ")})`}
                        </p>
                        <p className="text-sm text-foreground/60">
                          <T>{entry.preview ? `Last 4: ${entry.lastFour} (${entry.preview})` : "Not detected in runtime."}</T>
                        </p>
                      </div>
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleGenerateSystemKey(entry.id)}
                          disabled={systemKeyGenerating === entry.id}
                          className="btn btn-sm btn-flow disabled:opacity-60"
                        >
                          <T>{systemKeyGenerating === entry.id ? "Generating…" : "Generate new key"}</T>
                        </button>
                        {entry.preview && (
                          <button
                            type="button"
                            onClick={() => copyToClipboard(entry.envVar)}
                            className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                          >
                            <T>Copy env var</T>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-foreground/60"><T>No tracked services yet.</T></p>
              )}
            </section>

            {generatedSystemKey && (
              <section className="border border-green-500/30 bg-green-500/10 p-5 space-y-2 rounded-lg">
                <p className="text-sm font-semibold text-green-400">
                  <T>New key for {generatedSystemKey.service} ({generatedSystemKey.envVar})</T>
                </p>
                <code className="text-sm break-all text-green-400">{generatedSystemKey.value}</code>
                <p className="text-sm text-green-400">
                  <T>Update your environment variable and restart services to apply this key. It is not stored in the panel.</T>
                </p>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => copyToClipboard(generatedSystemKey.value)}
                    className="btn btn-sm btn-flow"
                  >
                    <T>Copy key</T>
                  </button>
                  {generatedSystemKey.envVar && (
                    <span className="text-sm text-foreground/70 self-center">
                      <T>Target env:</T> <code className="text-sm">{generatedSystemKey.envVar}</code>
                    </span>
                  )}
                </div>
              </section>
            )}

            <section className="rounded-lg border border-border/50 bg-card p-6 space-y-4">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-1 flex-wrap gap-3">
                  <input aria-label={tr("Search env…")}
                    type="search"
                    placeholder={tr("Search env…")}
                    value={envSearch}
                    onChange={(e) => setEnvSearch(e.target.value)}
                    className="field flex-1 min-w-[200px]"
                  />
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={loadEnvEntries}
                    className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                    disabled={envLoading}
                  >
                    <T>{envLoading ? "Refreshing…" : "Reload .env"}</T>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEnvModalOpen(true)}
                    className="btn btn-sm btn-flow"
                  >
                    <T>Add entry</T>
                  </button>
                </div>
              </div>

              <section className="grid md:grid-cols-2 gap-3">
                {endpoints.map((endpoint) => (
                  <div
                    key={endpoint.label}
                    className="rounded-lg border border-border/50 bg-card p-4 flex flex-col gap-1"
                  >
                    <p className="text-sm font-semibold"><T>{endpoint.label}</T></p>
                    <p className="text-sm text-foreground/60 break-all"><T>{endpoint.value || "Not configured"}</T></p>
                  </div>
                ))}
              </section>

              {envMessage && <p role="status" className="text-sm text-primary"><T>{envMessage}</T></p>}
              {envError && <p role="alert" className="text-sm text-destructive"><T>{envError}</T></p>}

              <div className="space-y-3 max-h-[440px] overflow-y-auto pr-2">
                {filteredEnvEntries.map((entry, index) => (
                  <div
                    key={`${entry.key}-${index}`}
                    className="border border-border/40 rounded-lg p-3 bg-background/70 flex flex-col gap-2"
                  >
                    <label htmlFor={`env-${index}-key`} className="text-sm font-semibold text-foreground/60"><T>Key</T></label>
                    <input id={`env-${index}-key`}
                      value={entry.key}
                      onChange={(e) => {
                        const nextKey = e.target.value
                        upsertEnvEntry(entry.key, nextKey, entry.value)
                      }}
                      className="w-full rounded-lg border border-border/50 bg-background px-3 py-2 text-sm"
                    />
                    <label htmlFor={`env-${index}-value`} className="text-sm font-semibold text-foreground/60"><T>Value</T></label>
                    <textarea id={`env-${index}-value`}
                      value={entry.value}
                      onChange={(e) => {
                        upsertEnvEntry(entry.key, entry.key, e.target.value)
                      }}
                      rows={2}
                      className="w-full rounded-lg border border-border/50 bg-background px-3 py-2 text-sm"
                    />
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={loadEnvEntries}
                  className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                  disabled={envLoading}
                >
                  <T>Reset</T>
                </button>
                <button
                  type="button"
                  onClick={handleEnvSave}
                  disabled={envLoading}
                  className="btn btn-sm btn-flow disabled:opacity-60"
                >
                  <T>{envLoading ? "Saving…" : "Save .env"}</T>
                </button>
              </div>
            </section>
          </>
        )
      }
      case "plugins": {
        return <AdminPluginManager />
      }
      case "forum": {
        return (
          <div className="space-y-6">
            <section className="rounded-lg border border-border/50 bg-card p-6 space-y-4">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div>
                  <h2 className="font-sans tracking-normal text-lg font-semibold text-foreground"><T>Forum manager</T></h2>
                  <p className="text-sm text-foreground/60">
                    <T>Browse categories, threads, and posts. Moderation controls live here.</T>
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <select aria-label={tr("Category")}
                    value={forumSelectedCategory}
                    onChange={(e) => {
                      const slug = e.target.value
                      setForumSelectedCategory(slug)
                      setForumSelectedThread("")
                      void loadForumData({ category: slug, threadId: "" })
                    }}
                    className="field"
                  >
                    <option value="">{tr("All categories")}</option>
                    {forumCategories.map((cat) => (
                      <option key={cat.id ?? cat.slug} value={cat.slug ?? cat.id}>
                        {cat.title} ({cat.threadCount ?? cat.threads?.length ?? 0})
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => loadForumData()}
                    className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                    disabled={forumLoading}
                  >
                    <T>{forumLoading ? "Refreshing…" : "Refresh"}</T>
                  </button>
                </div>
              </div>
              {forumActionMessage && <p role="status" className="text-sm text-primary"><T>{forumActionMessage}</T></p>}

              {forumStats && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="rounded-lg border border-border/50 bg-card p-4">
                    <p className="text-sm text-foreground/60 mb-1 font-medium"><T>Total threads</T></p>
                    <p className="text-xl font-bold">{forumStats.totalThreads || 0}</p>
                  </div>
                  <div className="rounded-lg border border-border/50 bg-card p-4">
                    <p className="text-sm text-foreground/60 mb-1 font-medium"><T>Total posts</T></p>
                    <p className="text-xl font-bold">{forumStats.totalPosts || 0}</p>
                  </div>
                  <div className="rounded-lg border border-border/50 bg-card p-4">
                    <p className="text-sm text-foreground/60 mb-1 font-medium"><T>Active authors</T></p>
                    <p className="text-xl font-bold">{forumStats.activeAuthors || 0}</p>
                  </div>
                  <div className="rounded-lg border border-border/50 bg-card p-4">
                    <p className="text-sm text-foreground/60 mb-1 font-medium"><T>Last activity</T></p>
                    <p className="text-sm font-semibold truncate">
                      <T>{forumStats.lastActivityAt ? new Date(forumStats.lastActivityAt).toLocaleDateString() : "No recent activity"}</T>
                    </p>
                  </div>
                </div>
              )}


              <div className="grid lg:grid-cols-3 gap-4">
                <div className="rounded-lg border border-border/50 bg-card p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold"><T>Categories</T></h3>
                    <span className="text-sm text-foreground/60">{forumCategories.length}</span>
                  </div>
                  <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1 muted-scroll">
                    {forumCategories.map((cat) => (
                      <button
                        key={cat.id ?? cat.slug}
                        onClick={() => {
                          setForumSelectedCategory(cat.slug ?? cat.id ?? "")
                          setForumSelectedThread("")
                          void loadForumData({ category: cat.slug ?? cat.id ?? "" })
                        }}
                        className={`w-full text-left border rounded-lg px-3 py-2 ${forumSelectedCategory === (cat.slug ?? cat.id)
                            ? "border-primary/60 bg-primary/5"
                            : "border-border/40 hover:border-primary/40"
                          }`}
                      >
                        <p className="text-sm font-semibold">{cat.title}</p>
                        <p className="text-sm text-foreground/60">
                          <T>{cat.threadCount ?? cat.threads?.length ?? 0} Threads</T>
                        </p>
                      </button>
                    ))}
                    {forumCategories.length === 0 && <p className="text-sm text-foreground/60"><T>No categories available.</T></p>}
                  </div>
                </div>

                <div className="rounded-lg border border-border/50 bg-card p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold"><T>Threads</T></h3>
                    <span className="text-sm text-foreground/60">{forumThreads.length}</span>
                  </div>
                  <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1 muted-scroll">
                    {forumThreads.map((thread) => (
                      <div
                        key={thread.id}
                        className={`w-full text-left border rounded-lg px-3 py-2 ${forumSelectedThread === thread.id
                            ? "border-primary/60 bg-primary/5"
                            : "border-border/40 hover:border-primary/40"
                          }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="cursor-pointer" onClick={() => setForumSelectedThread(thread.id)}>
                            <p className="text-sm font-semibold wrap-break-word">{thread.title}</p>
                            <p className="text-sm text-foreground/60">
                              <T>{thread.categorySlug || "forum"} · {thread.authorName || "Team"} · {thread.replies} replies</T>
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => setForumSelectedThread(thread.id)}
                              className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                            >
                              <T>View</T>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteForumThread(thread.id)}
                              className="border border-destructive/40 text-destructive hover:bg-destructive/10 px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                            >
                              <T>Delete</T>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                    {forumThreads.length === 0 && <p className="text-sm text-foreground/60"><T>No threads found.</T></p>}
                  </div>
                </div>

                <div className="rounded-lg border border-border/50 bg-card p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-semibold"><T>Posts</T></h3>
                    <span className="text-sm text-foreground/60">{forumPosts.length}</span>
                  </div>
                  <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1 muted-scroll">
                    {forumPosts.map((post) => (
                      <div key={post.id} className="border border-border/40 rounded-lg px-3 py-2 bg-background/70 space-y-2">
                        <p className="text-sm text-foreground/60">
                          <T>{post.authorName || "Member"} · {new Date(post.createdAt).toLocaleString()}</T>
                        </p>
                        <p className="text-sm text-foreground/90 whitespace-pre-wrap wrap-break-word">{post.body}</p>
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => void handleDeleteForumPost(post.id)}
                            className="border border-destructive/40 text-destructive hover:bg-destructive/10 px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                          >
                            <T>Delete</T>
                          </button>
                        </div>
                      </div>
                    ))}
                    {forumPosts.length === 0 && (
                      <p className="text-sm text-foreground/60">
                        <T>{forumSelectedThread ? "No posts in this thread." : "Select a thread to view its posts."}</T>
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <section className="rounded-lg border border-border/50 bg-card p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold"><T>Latest events</T></h3>
                  <span className="text-sm text-foreground/60"><T>{forumEvents.length} events</T></span>
                </div>
                <div tabIndex={0} role="group" aria-label={tr("Latest events")} className="space-y-2 max-h-[260px] overflow-y-auto pr-1 muted-scroll">
                  {forumEvents.map((event) => (
                    <div
                      key={event.id}
                      className="rounded-lg border border-border/40 bg-card p-3 flex items-center justify-between"
                    >
                      <div>
                        <p className="font-semibold text-foreground text-sm">{event.action}</p>
                        <p className="text-sm text-foreground/60">
                          <T>{event.entityType} · {event.actorName || "Unknown"} · {event.categorySlug || "forum"}</T>
                        </p>
                      </div>
                      <span className="text-sm text-foreground/60">
                        {new Date(event.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                  ))}
                  {forumEvents.length === 0 && (
                    <p className="text-sm text-foreground/60"><T>No forum events yet.</T></p>
                  )}
                </div>
              </section>
            </section>
          </div>
        )
      }
      case "compliance": {
        return <AdminComplianceManager />
      }
      case "enterprise": {
        return <AdminEnterpriseManager />
      }
      case "federation": {
        return <AdminFederationManager />
      }
      case "appeals":
        return (
          <>
            <section className="grid lg:grid-cols-4 md:grid-cols-2 gap-4">
              {[
                { label: "Active bans", value: infractions.filter(i => i.type === 'ban').length, detail: "Users currently banned" },
                { label: "Pending appeals", value: banAppeals.filter(a => a.status === 'pending').length, detail: "Awaiting review" },
                { label: "Accepted", value: banAppeals.filter(a => a.status === 'accepted').length, detail: "Appeals approved" },
                { label: "Total infractions", value: infractions.length, detail: "Warnings, kicks, bans" },
              ].map((card) => (
                <div key={card.label} className="rounded-lg border border-border/50 bg-card p-5">
                  <p className="text-sm text-foreground/60 mb-2 font-medium"><T>{card.label}</T></p>
                  <p className="text-3xl font-bold">
                    {card.value.toLocaleString()}
                  </p>
                  <p className="text-sm text-foreground/60 mt-1"><T>{card.detail}</T></p>
                </div>
              ))}
            </section>

            <div className="grid lg:grid-cols-2 gap-6">
              <section className="rounded-lg border border-border/50 bg-card p-6 space-y-4">
                <h2 className="font-sans tracking-normal text-lg font-semibold"><T>Recent appeals</T></h2>
                {appealsLoading ? (
                  <p className="text-sm text-foreground/60"><T>Loading appeals...</T></p>
                ) : banAppeals.length ? (
                  <div className="space-y-3">
                    {banAppeals.map((appeal) => (
                      <div key={appeal.id} className="rounded-lg border border-border/50 bg-card p-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <p className="font-semibold text-sm"><T>Discord ID: {appeal.discordId}</T></p>
                          <span className={`px-2 py-0.5 rounded-full text-sm font-bold uppercase ${
                            appeal.status === 'pending' ? 'bg-amber-500/10 text-amber-400' :
                            appeal.status === 'accepted' ? 'bg-green-500/10 text-green-400' :
                            'bg-red-500/10 text-destructive'
                          }`}>
                            <T>{appeal.status}</T>
                          </span>
                        </div>
                        <p className="text-sm text-foreground/80 line-clamp-2 italic"><T>&quot;{appeal.message}&quot;</T></p>
                        <div className="flex gap-2 justify-end">
                          <button 
                            className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                            onClick={() => setSelectedAppeal(appeal)}
                          >
                            <T>View details</T>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-foreground/60"><T>No pending appeals.</T></p>
                )}
              </section>

              <section className="rounded-lg border border-border/50 bg-card p-6 space-y-4">
                <h2 className="font-sans tracking-normal text-lg font-semibold"><T>Active infractions</T></h2>
                {appealsLoading ? (
                  <p className="text-sm text-foreground/60"><T>Loading infractions...</T></p>
                ) : infractions.length ? (
                  <div className="space-y-3">
                    {infractions.slice(0, 10).map((infraction) => (
                      <div key={infraction.id} className="rounded-lg border border-border/50 bg-card p-4 flex justify-between items-center">
                        <div>
                          <p className="font-semibold text-sm">{infraction.type.toUpperCase()}: {infraction.discordId}</p>
                          <p className="text-sm text-foreground/60 line-clamp-1">{infraction.reason}</p>
                        </div>
                        <button 
                          className="border border-destructive/40 text-destructive hover:bg-destructive/10 px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                          onClick={() => setConfirmModal({
                            title: "Revoke infraction",
                            message: `Are you sure you want to revoke this ${infraction.type}?`,
                            onConfirm: async () => {
                              try {
                                const headers: HeadersInit = { "Content-Type": "application/json" }
                                if (authToken) headers.Authorization = `Bearer ${authToken}`
                                await apiClient<any>(`/api/admin/infractions/${infraction.id}`, {
                                  method: "DELETE",
                                  headers,
                                  credentials: "include",
                                  body: JSON.stringify({ discordId })
                                })
                                setConfirmModal(null)
                                loadAppealsData()
                              } catch (error) {
                                // eslint-disable-next-line no-console
                                console.error("Failed to revoke infraction:", error)
                              }
                            }
                          })}
                        >
                          <T>Revoke</T>
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-foreground/60"><T>No active infractions.</T></p>
                )}
              </section>
            </div>
          </>
        )
      case "autoQueue":
        return <AdminAutoQueuePanel />
      case "overview":
      default: {
        const overviewHighlights: MetricStat[] = [
          {
            label: "Active users",
            value: totalUsers,
            detail: "Profiles synced across Discord",
          },
          {
            label: "Privileged staff",
            value: adminCount + operatorCount,
            detail: "Admins & operators",
          },
          {
            label: "Open tickets",
            value: openTickets,
            detail: "Require moderator attention",
          },
          {
            label: "Active plans",
            value: activeSubscriptionCount,
            detail: "Billing every month",
          },
          { label: "MRR (€)", value: subscriptionMRR, detail: "Projected monthly revenue", format: "currency" },
          {
            label: "Newsletter reach",
            value: newsletterReach,
            detail: "Recipients across campaigns",
          },
          {
            label: "Pending replies",
            value: pendingTicketReplies,
            detail: "Draft a response",
          },
          {
            label: "Published updates",
            value: posts.length,
            detail: "Live blog posts",
          },
        ]

        const sentCampaigns = campaigns.filter((campaign) => campaign.sentAt).length
        const pendingCampaigns = campaigns.length - sentCampaigns
        const revenueSnapshot: MetricStat[] = [
          { label: "Active plans", value: activeSubscriptionCount, detail: "Billing this month" },
          { label: "Past due", value: overdueSubscriptionCount, detail: "Need follow-up" },
          { label: "MRR (€)", value: subscriptionMRR, detail: "Projected €", format: "currency" },
        ]
        const communicationsPulse: MetricStat[] = [
          { label: "Subscribers", value: newsletterSubscribers.length, detail: "Reachable audience" },
          { label: "Campaigns sent", value: sentCampaigns, detail: "Delivered newsletters" },
          { label: "Campaigns pending", value: pendingCampaigns, detail: "Queued drafts" },
          { label: "Open tickets", value: openTickets, detail: "Awaiting response" },
        ]

        const quickActions = [
          {
            label: "Server feature controls",
            description: "Jump directly to server-level bot automation settings.",
            href: { pathname: "/control-panel" },
          },
          {
            label: "Live telemetry",
            description: "Inspect uptime, listeners, and real-time bot metrics.",
            href: { pathname: "/stats" },
          },
          {
            label: "Pricing & entitlements",
            description: "Audit plan unlocks before enabling premium toggles.",
            href: { pathname: "/pricing" },
          },
        ]

        return (
          <>
            <section className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
              {overviewHighlights.map((card) => (
                <div key={card.label} className="rounded-lg border border-border/50 bg-card p-5">
                  <p className="text-sm text-foreground/60 mb-2 font-medium"><T>{card.label}</T></p>
                  <p className="text-3xl font-bold">{formatMetricValue(card.value, card.format)}</p>
                  <p className="text-sm text-foreground/60 mt-1"><T>{card.detail}</T></p>
                </div>
              ))}
            </section>

            <section className="grid lg:grid-cols-3 gap-6">
              <div className="rounded-lg border border-border/50 bg-card p-6">
                <h2 className="text-2xl font-bold mb-4"><T>Revenue snapshot</T></h2>
                <div className="space-y-3">
                  {revenueSnapshot.map((stat) => (
                    <div
                      key={stat.label}
                      className="flex items-center justify-between rounded-lg border border-border/30 bg-card px-4 py-3"
                    >
                      <div>
                        <p className="text-sm font-semibold"><T>{stat.label}</T></p>
                        <p className="text-sm text-foreground/60"><T>{stat.detail}</T></p>
                      </div>
                      <span className="text-xl font-bold">{formatMetricValue(stat.value, stat.format)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-border/50 bg-card p-6">
                <h2 className="text-2xl font-bold mb-4"><T>Communications pulse</T></h2>
                <div className="space-y-3">
                  {communicationsPulse.map((stat) => (
                    <div
                      key={stat.label}
                      className="flex items-center justify-between rounded-lg border border-border/30 bg-card px-4 py-3"
                    >
                      <div>
                        <p className="text-sm font-semibold"><T>{stat.label}</T></p>
                        <p className="text-sm text-foreground/60"><T>{stat.detail}</T></p>
                      </div>
                      <span className="text-xl font-bold">{formatMetricValue(stat.value)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-border/50 bg-card p-6">
                <h2 className="text-2xl font-bold mb-4"><T>Admin shortcuts</T></h2>
                <div className="space-y-4">
                  {quickActions.map((action) => (
                    <Link
                      key={action.label}
                      href={action.href}
                      className="rounded-lg border border-border/50 bg-card block p-4 hover:border-primary/40 hover:bg-card transition-colors"
                    >
                      <p className="font-semibold"><T>{action.label}</T></p>
                      <p className="text-sm text-foreground/60"><T>{action.description}</T></p>
                    </Link>
                  ))}
                </div>
              </div>

            </section>

            {(healthMetrics.length > 0 || healthMetricsLoading) && (
              <section className="rounded-lg border border-border/50 bg-card p-6 relative overflow-hidden">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-2xl font-bold"><T>Predictive health scoring</T></h2>
                  <div className="flex items-center gap-3">
                    {healthMetricsLoading && (
                      <span className="flex h-2 w-2 rounded-full bg-primary animate-pulse" />
                    )}
                    <span className="text-sm text-foreground/60">
                      <T>{healthMetricsLoading ? "Fetching live telemetry..." : "Live telemetry across shards"}</T>
                    </span>
                  </div>
                </div>
                <div className={`h-64 mt-4 w-full transition-opacity duration-500 ${healthMetricsLoading ? "opacity-30 pointer-events-none" : "opacity-100"}`}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={healthMetrics}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                      <XAxis 
                        dataKey="recordedAt" 
                        tickFormatter={(val) => new Date(val).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} 
                        stroke="#888" 
                        fontSize={12}
                      />
                      <YAxis stroke="#888" fontSize={12} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#111', borderColor: '#333' }}
                        labelFormatter={(val) => new Date(val as string | number).toLocaleString()}
                      />
                      <Line type="monotone" dataKey="uptimePercent" stroke="#10b981" strokeWidth={2} name="Uptime %" dot={false} />
                      <Line type="monotone" dataKey="avgResponseMs" stroke="#8b5cf6" strokeWidth={2} name="Avg Response (ms)" dot={false} />
                      <Line type="monotone" dataKey="incidents24h" stroke="#ef4444" strokeWidth={2} name="Incidents" dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                {healthMetricsLoading && healthMetrics.length === 0 && (
                   <div className="absolute inset-0 flex items-center justify-center bg-background/20 backdrop-blur-[2px]">
                      <p className="text-sm font-medium animate-pulse"><T>Analyzing system health...</T></p>
                   </div>
                )}
              </section>
            )}


            <section className="rounded-lg border border-border/50 bg-card p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-2xl font-bold"><T>Priority tickets</T></h2>
                <span className="text-sm text-foreground/60">
                  <T>{openTickets} open • {ticketClosedCount} closed</T>
                </span>
              </div>
              {recentOpenTickets.length ? (
                <div className="space-y-3">
                  {recentOpenTickets.map((ticket) => (
                    <div key={ticket.id} className="rounded-lg border border-border/50 bg-card p-4">
                      <p className="font-semibold">{ticket.subject || ticket.name}</p>
                      <p className="text-sm text-foreground/60 mb-2">{ticket.email}</p>
                      <p className="text-sm text-foreground/80 line-clamp-3">{ticket.message}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-foreground/60"><T>No open tickets right now. Great job!</T></p>
              )}
            </section>

            <section className="rounded-lg border border-border/50 bg-card p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-2xl font-bold"><T>Recent activity</T></h2>
                <span className="text-sm text-foreground/60"><T>{activityFeed.length ? "Live stream" : "No activity yet"}</T></span>
              </div>
              {activityFeed.length ? (
                <div className="space-y-3">
                  {activityFeed.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg border border-border/50 bg-card p-4 flex flex-col gap-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold"><T>{item.label}</T></span>
                        <span className="text-sm text-primary/70 font-medium">{item.badge}</span>
                      </div>
                      <p className="text-sm text-foreground/60">{item.meta}</p>
                      <p className="text-sm text-foreground/60"><T>{item.status}</T></p>
                      <p className="text-sm text-foreground/60">{item.dateText}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-foreground/60"><T>No activity has been tracked yet.</T></p>
              )}
            </section>
          </>
        )
      }
    }
  }

  const closeBlogModal = () => {
    setIsBlogModalOpen(false)
    setActionMessage(null)
    setForm(initialForm)
  }

  const closeNewsletterModal = () => {
    setIsNewsletterModalOpen(false)
    setCampaignMessage(null)
    setCampaignForm({ subject: "", body: "" })
  }

  const closeTicketModal = () => {
    setIsTicketModalOpen(false)
    setTicketModalMessage(null)
    setTicketDraft((prev) => ({ ...prev, subject: "", message: "" }))
  }

  const activeTabMeta = ADMIN_TABS.find((tab) => tab.key === activeTab)
  const userPreviewProfileHref =
    userPreview && userPreview.profilePublic ? buildProfileHref(userPreview.handle) : null

  const handleEditPost = (post: BlogPost) => {
    setForm({
      id: post.id,
      title: post.title,
      slug: post.slug,
      excerpt: post.excerpt || "",
      content: post.content,
      author: post.author,
      category: post.category || "Announcement",
      image: post.image || "",
      publishedAt: post.publishedAt || "",
    })
    setIsBlogModalOpen(true)
  }

  const handleBlogPostSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!discordId) {
      setActionMessage("Missing authentication context.")
      return
    }

    setSavingPost(true)
    setActionMessage(null)
    try {
      const headers: HeadersInit = { "Content-Type": "application/json" }
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`
      }
      
      const isUpdate = Boolean(form.id)
      const method = isUpdate ? "PATCH" : "POST"
      const endpoint = isUpdate ? `/api/blog/${form.id}` : "/api/blog"

      await apiClient<any>(endpoint, {
        method,
        headers,
        credentials: "include",
        body: JSON.stringify({
          discordId,
          ...form,
          publishedAt: form.publishedAt || (isUpdate ? undefined : new Date().toISOString()),
          image: form.image?.trim() ? form.image.trim() : null,
          author: form.author || "VectoBeat Team",
        }),
      })
      setForm(initialForm)
      setActionMessage(isUpdate ? "Post updated." : "Post published successfully.")
      if (isUpdate) {
        setIsBlogModalOpen(false)
      }
      loadPosts()
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Failed to save post:", error)
      setActionMessage(error instanceof Error ? error.message : "Failed to save post")
    } finally {
      setSavingPost(false)
    }
  }

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    const formData = new FormData()
    formData.append('file', file)

    setSavingPost(true)
    setActionMessage("Uploading image...")

    try {
      const payload = await apiClient<any>('/api/upload', {
        method: 'POST',
        body: formData,
      })
      setForm((prev) => ({ ...prev, image: payload.url }))
      setActionMessage("Image uploaded successfully!")
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Failed to upload image:", error)
      setActionMessage(error instanceof Error ? error.message : "Failed to upload image")
    } finally {
      setSavingPost(false)
    }
  }

  const handleCreateCampaign = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!discordId) return
    if (!campaignForm.subject || !campaignForm.body) {
      setCampaignMessage("Subject and body are required.")
      return
    }
    setCampaignMessage(null)
    setCampaignLoading(true)
    try {
      const headers: HeadersInit = { "Content-Type": "application/json" }
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`
      }
      await apiClient<any>("/api/newsletter/campaigns", {
        method: "POST",
        headers,
        credentials: "include",
        body: JSON.stringify({ discordId, subject: campaignForm.subject, body: campaignForm.body }),
      })
      setCampaignForm({ subject: "", body: "" })
      setCampaignMessage("Newsletter sent!")
      loadCampaigns()
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Newsletter campaign failed:", error)
      setCampaignMessage(error instanceof Error ? error.message : "Unable to send newsletter.")
    } finally {
      setCampaignLoading(false)
    }
  }

  const handleCreateTicket = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault()
      if (!discordId) {
        setTicketModalMessage("Missing authentication context.")
        return
      }
      if (!ticketDraft.name || !ticketDraft.email || !ticketDraft.message) {
        setTicketModalMessage("Name, email, and message are required.")
        return
      }
      setTicketSubmitting(true)
      setTicketModalMessage(null)
      try {
        const headers: HeadersInit = { "Content-Type": "application/json" }
        if (authToken) {
          headers.Authorization = `Bearer ${authToken}`
        }
        await apiClient<any>("/api/support-tickets", {
          method: "POST",
          headers,
          credentials: "include",
          body: JSON.stringify({
            discordId,
            name: ticketDraft.name,
            email: ticketDraft.email,
            subject: ticketDraft.subject,
            category: ticketDraft.category,
            priority: ticketDraft.priority,
            message: ticketDraft.message,
          }),
        })
        setTicketModalMessage("Ticket logged successfully.")
        setTicketDraft((prev) => ({ ...prev, subject: "", message: "" }))
        loadSupportTickets()
        closeTicketModal()
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error("Failed to create ticket:", error)
        setTicketModalMessage(error instanceof Error ? error.message : "Unable to create ticket.")
      } finally {
        setTicketSubmitting(false)
      }
    },
    [authToken, discordId, loadSupportTickets, ticketDraft],
  )

  const handleTicketReplySubmit = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault()
      if (!selectedTicketId || !discordId) {
        setSupportTicketsError("Select a ticket and ensure authentication is valid.")
        return
      }
      if (!ticketReply.trim() && ticketAttachmentFiles.length === 0) {
        setSupportTicketsError("Add a reply message or at least one attachment.")
        return
      }
      setSupportTicketsLoading(true)
      setSupportTicketsError(null)
      try {
        const formData = new FormData()
        formData.append("message", ticketReply)
        if (ticketReplyStatus) {
          formData.append("status", ticketReplyStatus)
        }
        formData.append("authorName", adminProfile.name || "VectoBeat Admin")
        ticketAttachmentFiles.forEach((file, index) => {
          formData.append(`attachment_${index}`, file)
        })
        await apiClient<any>(`/api/support-tickets/${selectedTicketId}?discordId=${discordId}`, {
          method: "POST",
          body: formData,
          credentials: "include",
          headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
        })
        setTicketReply("")
        setTicketReplyStatus("")
        setTicketAttachmentFiles([])
        setTicketAttachmentKey((key) => key + 1)
        await fetchTicketThread(selectedTicketId)
        loadSupportTickets()
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error("Failed to reply to ticket:", error)
        setSupportTicketsError(error instanceof Error ? error.message : "Unable to send reply.")
      } finally {
        setSupportTicketsLoading(false)
      }
    },
    [
      adminProfile.name,
      authToken,
      discordId,
      fetchTicketThread,
      loadSupportTickets,
      selectedTicketId,
      ticketAttachmentFiles,
      ticketReply,
      ticketReplyStatus,
    ],
  )

  const handleUserRoleChange = useCallback(
    async (targetId: string, nextRole: UserRole) => {
      if (!discordId) return
      setUserRoleUpdating(targetId)
      try {
        const headers: HeadersInit = { "Content-Type": "application/json" }
        if (authToken) {
          headers.Authorization = `Bearer ${authToken}`
        }
        await apiClient<any>("/api/admin/users", {
          method: "PATCH",
          headers,
          credentials: "include",
          body: JSON.stringify({ discordId, targetId, role: nextRole }),
        })
        await loadAdminUsers()
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error("Failed to change user role:", error)
        setUsersError(error instanceof Error ? error.message : "Unable to update user role")
      } finally {
        setUserRoleUpdating(null)
      }
    },
    [authToken, discordId, loadAdminUsers],
  )

  const handleAppealAction = useCallback(async (appealId: string, status: 'accepted' | 'rejected') => {
    if (!discordId) return
    try {
      const headers: HeadersInit = { "Content-Type": "application/json" }
      if (authToken) headers.Authorization = `Bearer ${authToken}`
      await apiClient<any>(`/api/admin/appeals/${appealId}`, {
        method: "PATCH",
        headers,
        credentials: "include",
        body: JSON.stringify({ discordId, status })
      })
      setSelectedAppeal(null)
      loadAppealsData()
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Failed to update appeal status:", error)
    }
  }, [authToken, discordId, loadAppealsData])

  const handleSubscriptionUpdate = useCallback(
    async (subscriptionId: string, updates: Partial<AdminSubscriptionRow>) => {
      if (!discordId) return
      setSubscriptionUpdating(subscriptionId)
      try {
        const headers: HeadersInit = { "Content-Type": "application/json" }
        if (authToken) {
          headers.Authorization = `Bearer ${authToken}`
        }
        await apiClient<any>("/api/admin/subscriptions", {
          method: "PATCH",
          headers,
          credentials: "include",
          body: JSON.stringify({ discordId, subscriptionId, updates }),
        })
        await loadAdminSubscriptions()
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error("Failed to update subscription:", error)
        setSubscriptionsError(error instanceof Error ? error.message : "Unable to update subscription")
      } finally {
        setSubscriptionUpdating(null)
      }
    },
    [authToken, discordId, loadAdminSubscriptions],
  )

  const handleBillingInvoiceRequest = useCallback(() => {
    if (!billingInvoiceSessionId.trim()) {
      setBillingMessage("Enter a Stripe checkout session ID.")
      return
    }
    const sessionId = billingInvoiceSessionId.trim()
    const url = `/api/billing/invoice?sessionId=${encodeURIComponent(sessionId)}`
    setBillingMessage("Generating invoice…")
    window.open(url, "_blank", "noopener,noreferrer")
    setTimeout(() => setBillingMessage(null), 3000)
  }, [billingInvoiceSessionId])

  const openInvoiceForSubscription = useCallback((subscriptionId: string) => {
    if (!subscriptionId) return
    const url = `/api/billing/invoice?subscriptionId=${encodeURIComponent(subscriptionId)}`
    if (typeof window !== "undefined") {
      window.open(url, "_blank", "noopener,noreferrer")
    }
  }, [])

  const handleContactMessageUpdate = useCallback(
    async (messageId: string, overrides?: { status?: string; response?: string; priority?: string }) => {
      if (!discordId) return
      setContactActionMessage(null)
      setContactError(null)
      try {
        const headers: HeadersInit = { "Content-Type": "application/json" }
        if (authToken) {
          headers.Authorization = `Bearer ${authToken}`
        }
        const payload: Record<string, any> = {
          discordId,
          messageId,
        }
        const isSelected = selectedContactId === messageId
        const responseValue =
          overrides?.response !== undefined
            ? overrides.response
            : isSelected
              ? contactResponse
              : undefined
        if (overrides?.status !== undefined) {
          payload.status = overrides.status
        } else if (responseValue) {
          const createdAt = selectedContact?.createdAt ? new Date(selectedContact.createdAt).getTime() : null
          const ageMs = createdAt ? Date.now() - createdAt : 0
          const ageDays = ageMs / (1000 * 60 * 60 * 24)
          const autoStatus = ageDays >= 30 ? "closed" : "resolved"
          payload.status = autoStatus
          setContactStatus(autoStatus)
        } else if (isSelected && contactStatus) {
          payload.status = contactStatus
        }
        if (overrides?.priority !== undefined) {
          payload.priority = overrides.priority
        } else if (isSelected && contactPriority) {
          payload.priority = contactPriority
        }
        if (responseValue) {
          payload.response = responseValue
        }
        const response = await apiClient<any>("/api/contact/messages", {
          method: "PUT",
          headers,
          credentials: "include",
          body: JSON.stringify(payload),
        })
        setContactActionMessage("Message updated.")
        setContactResponse("")
        setContactPriority("")
        if (response.status) {
          setContactStatus(response.status)
        }
        await loadContactMessages()
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error("Failed to update contact message:", error)
        setContactError(error instanceof Error ? error.message : "Unable to update contact message")
      }
    },
    [
      authToken,
      contactPriority,
      contactResponse,
      contactStatus,
      discordId,
      loadContactMessages,
      selectedContact,
      selectedContactId,
    ],
  )

  const persistEnvEntries = useCallback(
    async (entries: AdminEnvEntry[]) => {
      if (!discordId) return
      setEnvLoading(true)
      setEnvMessage(null)
      setEnvError(null)
      try {
        const headers: HeadersInit = { "Content-Type": "application/json" }
        if (authToken) {
          headers.Authorization = `Bearer ${authToken}`
        }
        const botUpdates = entries
          .filter((entry) => entry.key.startsWith("BOT_") || ["DATABASE_URL", "REDIS_URL", "CACHE_URL", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_WS_URL", "QUEUE_SYNC_ENDPOINT"].includes(entry.key))
          .map((entry) => ({ key: entry.key, value: entry.value }))
        const frontendUpdates = entries
          .filter((entry) => !botUpdates.some((b) => b.key === entry.key))
          .map((entry) => ({ key: entry.key, value: entry.value }))

        const saveTarget = async (target: "frontend" | "bot", updates: { key: string; value: string }[]) => {
          if (!updates.length) return
          await apiClient<any>("/api/admin/env", {
            method: "PUT",
            headers,
            credentials: "include",
            body: JSON.stringify({
              discordId,
              target,
              updates,
            }),
          })
        }

        await saveTarget("frontend", frontendUpdates)
        await saveTarget("bot", botUpdates)
        setEnvMessage("Environment updated. Restart services to apply changes.")
        await loadEnvEntries()
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error("Failed to save env entries:", error)
        setEnvError(error instanceof Error ? error.message : "Unable to save env entries")
      } finally {
        setEnvLoading(false)
      }
    },
    [authToken, discordId, loadEnvEntries],
  )

  const handleEnvSave = useCallback(async () => persistEnvEntries(envEntries), [envEntries, persistEnvEntries])

  const handleGenerateSystemKey = useCallback(
    async (serviceId: string) => {
      if (!discordId) return
      setSystemKeyGenerating(serviceId)
      setGeneratedSystemKey(null)
      setSystemKeyError(null)
      try {
        const headers: HeadersInit = { "Content-Type": "application/json" }
        if (authToken) {
          headers.Authorization = `Bearer ${authToken}`
        }
        const payload = await apiClient<any>("/api/admin/system-credentials", {
          method: "POST",
          headers,
          credentials: "include",
          body: JSON.stringify({ discordId, service: serviceId }),
        })
        setGeneratedSystemKey({ service: payload.service, value: payload.key, envVar: payload.envVar })
        setSystemKeyMessage(payload.message || "Key generated. Saving to environment.")
        if (payload.envVar) {
          const nextEntries = (() => {
            const exists = envEntries.some((entry) => entry.key === payload.envVar)
            if (exists) {
              return envEntries.map((entry) =>
                entry.key === payload.envVar ? { ...entry, value: payload.key } : entry,
              )
            }
            return [...envEntries, { key: payload.envVar, value: payload.key }]
          })()
          setEnvEntries(nextEntries)
          await persistEnvEntries(nextEntries)
        }
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error("Failed to generate system key:", error)
        setSystemKeyError(error instanceof Error ? error.message : "Unable to generate system key")
      } finally {
        setSystemKeyGenerating(null)
      }
    },
    [authToken, discordId, envEntries, persistEnvEntries],
  )
  const handleEnvCreate = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault()
      if (!envForm.key.trim()) {
        setEnvError("Key is required")
        return
      }
      const nextEntries = [...envEntries, { key: envForm.key.trim(), value: envForm.value }]
      setEnvEntries(nextEntries)
      setIsEnvModalOpen(false)
      setEnvForm({ key: "", value: "" })
      await persistEnvEntries(nextEntries)
    },
    [envEntries, envForm, persistEnvEntries],
  )

  const handleApiKeyCreate = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault()
      setSystemKeyError(null)
      if (!apiKeyForm.envVar.trim()) {
        setSystemKeyError("Env var is required")
        return
      }
      const envVar = apiKeyForm.envVar.trim().toUpperCase()
      const label = apiKeyForm.label.trim() || envVar
      const value = apiKeyForm.value

      const nextEnvEntries = (() => {
        const existingIndex = envEntries.findIndex((entry) => entry.key === envVar)
        if (existingIndex >= 0) {
          const clone = [...envEntries]
          clone[existingIndex] = { key: envVar, value }
          return clone
        }
        return [...envEntries, { key: envVar, value }]
      })()

      setEnvEntries(nextEnvEntries)
      setSystemKeys((prev) => [
        {
          id: `${envVar}-${Date.now()}`,
          label,
          envVar,
          envVars: [envVar],
          description: apiKeyForm.description || "Custom key",
          category: "custom",
          required: apiKeyForm.required,
          configured: Boolean(value),
          lastFour: value ? value.slice(-4) : null,
          preview: value ? `${value.slice(0, 2)}…${value.slice(-2)}` : null,
        },
        ...prev,
      ])
      setIsApiKeyModalOpen(false)
      setApiKeyForm({ label: "", envVar: "", value: "", description: "", required: true })
      await persistEnvEntries(nextEnvEntries)
    },
    [apiKeyForm, envEntries, persistEnvEntries],
  )

  // triggerBotAction removed as it was redundant dead code replaced by inline logic in botControl tab
  /*
  const triggerBotAction = useCallback(
    async (action: string, label: string) => {
      ...
    },
    [authToken, discordId],
  )
  */

  const handleCreateContact = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault()
      if (!discordId) return
      setContactError(null)
      try {
        await apiClient<any>("/api/contact", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}) },
          credentials: "include",
          body: JSON.stringify({
            name: newContact.name,
            email: newContact.email,
            subject: newContact.subject,
            topic: newContact.topic,
            company: newContact.company,
            priority: newContact.priority,
            message: newContact.message,
          }),
        })
        setContactActionMessage("Contact created.")
        setNewContact({
          name: "",
          email: "",
          subject: "",
          topic: "",
          priority: "normal",
          company: "",
          message: "",
        })
        setIsContactModalOpen(false)
        await loadContactMessages()
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error("Failed to create contact:", error)
        setContactError(error instanceof Error ? error.message : "Unable to create contact")
      }
    },
    [authToken, discordId, loadContactMessages, newContact],
  )

  const handleCreateSubscription = useCallback(
    async (event: React.FormEvent) => {
      event.preventDefault()
      if (!discordId) return
      setSubscriptionsError(null)
      try {
        const headers: HeadersInit = { "Content-Type": "application/json" }
        if (authToken) headers.Authorization = `Bearer ${authToken}`
        await apiClient<any>("/api/admin/subscriptions", {
          method: "POST",
          headers,
          credentials: "include",
          body: JSON.stringify({
            discordId,
            subscriptionId: undefined,
            updates: {
              discordId: newSubscription.discordId,
              discordServerId: newSubscription.discordServerId,
              name: newSubscription.name,
              guildName: newSubscription.name,
              stripeCustomerId: newSubscription.stripeCustomerId || null,
              tier: newSubscription.tier,
              status: newSubscription.status,
              pricePerMonth: Number(newSubscription.pricePerMonth) || 0,
              currentPeriodStart: normalizeDateInputValue(newSubscription.currentPeriodStart),
              currentPeriodEnd: normalizeDateInputValue(newSubscription.currentPeriodEnd),
            },
            create: true,
          }),
        })
        setIsSubscriptionModalOpen(false)
        setNewSubscription({
          discordId: "",
          discordServerId: "",
          name: "",
          tier: "starter",
          status: "active",
          pricePerMonth: 0,
          currentPeriodStart: "",
          currentPeriodEnd: "",
          stripeCustomerId: "",
        })
        await loadAdminSubscriptions()
      } catch (error: any) {
        // eslint-disable-next-line no-console
        console.error("Failed to create subscription:", error)
        
        // Attempt to parse detailed error from API
        let errorMessage = "Unable to create subscription"
        if (error instanceof Error) {
          errorMessage = error.message
        }
        setSubscriptionsError(errorMessage)
      }
    },
    [authToken, discordId, loadAdminSubscriptions, newSubscription],
  )

  const handleDeletePost = async (postId: string) => {
    if (!discordId) return
    setConfirmModal({
      title: "Delete blog post",
      message: "Are you sure you want to delete this blog post? This action cannot be undone.",
      onConfirm: async () => {
        try {
          const headers: HeadersInit = { "Content-Type": "application/json" }
          if (authToken) {
            headers.Authorization = `Bearer ${authToken}`
          }
          await apiClient<any>(`/api/blog/${postId}`, {
            method: "DELETE",
            headers,
            credentials: "include",
            body: JSON.stringify({ discordId }),
          })
          loadPosts()
          setConfirmModal(null)
          setActionMessage("Post deleted successfully.")
        } catch (error) {
          // eslint-disable-next-line no-console
          console.error("Failed to delete blog post:", error)
          setActionMessage("Unable to delete post.")
        }
      },
    })
  }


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

  if (accessDenied) {
    return (
      <div className="admin-scrollless">
        <Navigation />
        <main>
          <PageHeader
            object="lock"
            title={<T>Staff only</T>}
            intro={<T>You need an administrator role to open this area.</T>}
            actions={
              <Link href="/control-panel" className="btn btn-lg btn-flow">
                <T>Back to Control Panel</T>
              </Link>
            }
          />
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <>
      <PanelShell
        contentId="admin-main"
        groups={ADMIN_GROUPS}
        active={activeTab}
        onSelect={(id) => setActiveTab(id as AdminTabKey)}
        top={(collapsed) => (
          <p className={collapsed ? "sr-only" : "rounded-xl border border-border bg-card px-3.5 py-3 font-semibold"}>
            <T>Admin area</T>
          </p>
        )}
        user={{ name: "Admin" }}
        links={[
          { href: "/control-panel", label: "Control Panel", Icon: LayoutDashboard },
          { href: "/account", label: "Account", Icon: Settings },
        ]}
      >
        {activeTabMeta && <ViewHeader title={activeTabMeta.label} intro={activeTabMeta.description} />}
        <div className="admin-scrollless space-y-6">{renderTabContent()}</div>
      </PanelShell>
      <AdminPageStyles />

      {isContactModalOpen && (
        <Modal title={tr("Create contact message")} onClose={() => setIsContactModalOpen(false)}>
          <form className="space-y-4" onSubmit={handleCreateContact}>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="new-contact-name" className="text-sm font-semibold mb-2 block"><T>Name</T></label>
                <input id="new-contact-name"
                  value={newContact.name}
                  onChange={(e) => setNewContact((prev) => ({ ...prev, name: e.target.value }))}
                  className="field"
                  required
                />
              </div>
              <div>
                <label htmlFor="new-contact-email" className="text-sm font-semibold mb-2 block"><T>Email</T></label>
                <input id="new-contact-email"
                  type="email"
                  value={newContact.email}
                  onChange={(e) => setNewContact((prev) => ({ ...prev, email: e.target.value }))}
                  className="field"
                  required
                />
              </div>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="new-contact-company" className="text-sm font-semibold mb-2 block"><T>Company</T></label>
                <input id="new-contact-company"
                  value={newContact.company}
                  onChange={(e) => setNewContact((prev) => ({ ...prev, company: e.target.value }))}
                  className="field"
                />
              </div>
              <div>
                <label htmlFor="new-contact-topic" className="text-sm font-semibold mb-2 block"><T>Topic</T></label>
                <input id="new-contact-topic"
                  value={newContact.topic}
                  onChange={(e) => setNewContact((prev) => ({ ...prev, topic: e.target.value }))}
                  className="field"
                  required
                />
              </div>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="new-contact-subject" className="text-sm font-semibold mb-2 block"><T>Subject</T></label>
                <input id="new-contact-subject"
                  value={newContact.subject}
                  onChange={(e) => setNewContact((prev) => ({ ...prev, subject: e.target.value }))}
                  className="field"
                />
              </div>
              <div>
                <label htmlFor="new-contact-priority" className="text-sm font-semibold mb-2 block"><T>Priority</T></label>
                <select id="new-contact-priority"
                  value={newContact.priority}
                  onChange={(e) => setNewContact((prev) => ({ ...prev, priority: e.target.value }))}
                  className="field"
                >
                  <option value="low">{tr("Low")}</option>
                  <option value="normal">{tr("Normal")}</option>
                  <option value="high">{tr("High")}</option>
                  <option value="urgent">{tr("Urgent")}</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="new-contact-message" className="text-sm font-semibold mb-2 block"><T>Message</T></label>
              <textarea id="new-contact-message"
                value={newContact.message}
                onChange={(e) => setNewContact((prev) => ({ ...prev, message: e.target.value }))}
                className="field"
                rows={4}
                required
              />
            </div>
            {contactError && <p role="alert" className="text-sm text-destructive"><T>{contactError}</T></p>}
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsContactModalOpen(false)}
                className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
              >
                <T>Cancel</T>
              </button>
              <button
                type="submit"
                className="btn btn-sm btn-flow"
              >
                <T>Create</T>
              </button>
            </div>
          </form>
        </Modal>
      )}

      {isSubscriptionModalOpen && (
        <Modal title={tr("Create subscription")} onClose={() => setIsSubscriptionModalOpen(false)}>
          <form className="space-y-4" onSubmit={handleCreateSubscription}>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="new-subscription-discord-id" className="text-sm font-semibold mb-2 block"><T>Discord ID (owner)</T></label>
                <input id="new-subscription-discord-id"
                  value={newSubscription.discordId}
                  onChange={(e) => setNewSubscription((prev) => ({ ...prev, discordId: e.target.value }))}
                  className="field"
                  required
                />
              </div>
              <div>
                <label htmlFor="new-subscription-discord-server-id" className="text-sm font-semibold mb-2 block"><T>Server ID</T></label>
                <input id="new-subscription-discord-server-id"
                  value={newSubscription.discordServerId}
                  onChange={(e) => setNewSubscription((prev) => ({ ...prev, discordServerId: e.target.value }))}
                  className="field"
                  required
                />
              </div>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="new-subscription-name" className="text-sm font-semibold mb-2 block"><T>Server name</T></label>
                <input id="new-subscription-name"
                  value={newSubscription.name}
                  onChange={(e) => setNewSubscription((prev) => ({ ...prev, name: e.target.value }))}
                  className="field"
                />
              </div>
              <div>
                <label htmlFor="new-subscription-stripe-customer-id" className="text-sm font-semibold mb-2 block"><T>Stripe customer ID</T></label>
                <input id="new-subscription-stripe-customer-id"
                  value={newSubscription.stripeCustomerId}
                  onChange={(e) => setNewSubscription((prev) => ({ ...prev, stripeCustomerId: e.target.value }))}
                  className="field"
                  placeholder={tr("cus_xxx")}
                />
              </div>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="new-subscription-tier" className="text-sm font-semibold mb-2 block"><T>Tier</T></label>
                <select id="new-subscription-tier"
                  value={newSubscription.tier}
                  onChange={(e) => setNewSubscription((prev) => ({ ...prev, tier: e.target.value }))}
                  className="field"
                >
                  {["free", "starter", "pro", "enterprise"].map((tier) => (
                    <option key={tier} value={tier}>
                      {tier.charAt(0).toUpperCase() + tier.slice(1)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="new-subscription-status" className="text-sm font-semibold mb-2 block"><T>Status</T></label>
                <select id="new-subscription-status"
                  value={newSubscription.status}
                  onChange={(e) => setNewSubscription((prev) => ({ ...prev, status: e.target.value }))}
                  className="field"
                >
                  <option value="active">{tr("Active")}</option>
                  <option value="past_due">{tr("Past due")}</option>
                  <option value="canceled">{tr("Canceled")}</option>
                  <option value="trialing">{tr("Trialing")}</option>
                </select>
              </div>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="new-subscription-price-per-month" className="text-sm font-semibold mb-2 block"><T>Price / month (€)</T></label>
                <input id="new-subscription-price-per-month"
                  type="number"
                  value={newSubscription.pricePerMonth}
                  onChange={(e) =>
                    setNewSubscription((prev) => ({ ...prev, pricePerMonth: Number(e.target.value) || 0 }))
                  }
                  className="field"
                  step="0.01"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="new-subscription-current-period-start" className="text-sm font-semibold mb-2 block"><T>Period start</T></label>
                  <input id="new-subscription-current-period-start"
                    type="date"
                    value={normalizeDateInputValue(newSubscription.currentPeriodStart)}
                    onChange={(e) => setNewSubscription((prev) => ({ ...prev, currentPeriodStart: e.target.value }))}
                    className="field"
                  />
                </div>
                <div>
                  <label htmlFor="new-subscription-current-period-end" className="text-sm font-semibold mb-2 block"><T>Period end</T></label>
                  <input id="new-subscription-current-period-end"
                    type="date"
                    value={normalizeDateInputValue(newSubscription.currentPeriodEnd)}
                    onChange={(e) => setNewSubscription((prev) => ({ ...prev, currentPeriodEnd: e.target.value }))}
                    className="field"
                  />
                </div>
              </div>
            </div>
            {subscriptionsError && <p role="alert" className="text-sm text-destructive"><T>{subscriptionsError}</T></p>}
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsSubscriptionModalOpen(false)}
                className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
              >
                <T>Cancel</T>
              </button>
              <button
                type="submit"
                className="btn btn-sm btn-flow"
              >
                <T>Create</T>
              </button>
            </div>
          </form>
        </Modal>
      )}

      {isEnvModalOpen && (
        <Modal title={tr("Add environment entry")} onClose={() => setIsEnvModalOpen(false)}>
          <form className="space-y-4" onSubmit={handleEnvCreate}>
            <div>
              <label htmlFor="env-form-key" className="text-sm font-semibold mb-2 block"><T>Key</T></label>
              <input id="env-form-key"
                value={envForm.key}
                onChange={(e) => setEnvForm((prev) => ({ ...prev, key: e.target.value }))}
                className="field"
                required
              />
            </div>
            <div>
              <label htmlFor="env-form-value" className="text-sm font-semibold mb-2 block"><T>Value</T></label>
              <textarea id="env-form-value"
                value={envForm.value}
                onChange={(e) => setEnvForm((prev) => ({ ...prev, value: e.target.value }))}
                rows={3}
                className="field"
              />
            </div>
            {envError && <p role="alert" className="text-sm text-destructive"><T>{envError}</T></p>}
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsEnvModalOpen(false)}
                className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
              >
                <T>Cancel</T>
              </button>
              <button
                type="submit"
                className="btn btn-sm btn-flow"
              >
                <T>Save</T>
              </button>
            </div>
          </form>
        </Modal>
      )}
      {isApiKeyModalOpen && (
        <Modal title={tr("Create API key")} onClose={() => setIsApiKeyModalOpen(false)}>
          <form className="space-y-4" onSubmit={handleApiKeyCreate}>
            <div className="grid md:grid-cols-2 gap-3">
              <div>
                <label htmlFor="api-key-form-label" className="text-sm font-semibold mb-2 block"><T>Label</T></label>
                <input id="api-key-form-label"
                  value={apiKeyForm.label}
                  onChange={(e) => setApiKeyForm((prev) => ({ ...prev, label: e.target.value }))}
                  className="field"
                  placeholder={tr("e.g. Discord bot token")}
                />
              </div>
              <div>
                <label htmlFor="api-key-form-env-var" className="text-sm font-semibold mb-2 block"><T>Env variable</T></label>
                <input id="api-key-form-env-var"
                  value={apiKeyForm.envVar}
                  onChange={(e) => setApiKeyForm((prev) => ({ ...prev, envVar: e.target.value }))}
                  className="field uppercase"
                  placeholder={tr("BOT_TOKEN")}
                  required
                />
              </div>
            </div>
            <div>
              <label htmlFor="api-key-form-value" className="text-sm font-semibold mb-2 block"><T>Value</T></label>
              <textarea id="api-key-form-value"
                value={apiKeyForm.value}
                onChange={(e) => setApiKeyForm((prev) => ({ ...prev, value: e.target.value }))}
                rows={3}
                className="field"
                placeholder={tr("Secret value will be written to .env")}
              />
            </div>
            <div>
              <label htmlFor="api-key-form-description" className="text-sm font-semibold mb-2 block"><T>Description</T></label>
              <input id="api-key-form-description"
                value={apiKeyForm.description}
                onChange={(e) => setApiKeyForm((prev) => ({ ...prev, description: e.target.value }))}
                className="field"
                placeholder={tr("What this key is for")}
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-foreground/70">
              <input
                type="checkbox"
                checked={apiKeyForm.required}
                onChange={(e) => setApiKeyForm((prev) => ({ ...prev, required: e.target.checked }))}
                className="h-4 w-4"
              />
              <T>Required key (mark as blocking if missing)</T>
            </label>
            {systemKeyError && <p role="alert" className="text-sm text-destructive"><T>{systemKeyError}</T></p>}
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsApiKeyModalOpen(false)}
                className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
              >
                <T>Cancel</T>
              </button>
              <button
                type="submit"
                className="btn btn-sm btn-flow"
              >
                <T>Save key</T>
              </button>
            </div>
          </form>
        </Modal>
      )}
      {subscriptionPreview && (
        <Modal title={tr("Subscription overview")} onClose={() => setSubscriptionPreview(null)}>
          <div className="space-y-6">
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-lg border border-border/50 bg-card p-4">
                <p className="text-sm text-foreground/60 mb-2 font-medium"><T>Plan status</T></p>
                <p className="text-2xl font-bold capitalize"><T>{subscriptionPreview.status}</T></p>
                <p className="text-sm text-foreground/60">
                  <T>Tier {subscriptionPreview.tier} — {subscriptionPreview.pricePerMonth.toFixed(2)} € / month</T>
                </p>
              </div>
              <div className="rounded-lg border border-border/50 bg-card p-4">
                <p className="text-sm text-foreground/60 mb-2 font-medium"><T>Current period</T></p>
                <p className="text-sm font-semibold">
                  {formatDateTime(subscriptionPreview.currentPeriodStart)} →{" "}
                  {formatDateTime(subscriptionPreview.currentPeriodEnd)}
                </p>
                <p className="text-sm text-foreground/60"><T>Renews automatically unless canceled</T></p>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2 text-sm">
              <div className="space-y-2">
                <p>
                  <span className="text-foreground/60"><T>Server:</T></span> {subscriptionPreview.name}
                </p>
                <p>
                  <span className="text-foreground/60"><T>Server ID:</T></span> {subscriptionPreview.discordServerId}
                </p>
                <p>
                  <span className="text-foreground/60"><T>Owner Discord ID:</T></span> {subscriptionPreview.discordId}
                </p>
              </div>
              <div className="space-y-2">
                <p>
                  <span className="text-foreground/60"><T>Stripe customer:</T></span>{" "}
                  {subscriptionPreview.stripeCustomerId || "—"}
                </p>
                <p>
                  <span className="text-foreground/60"><T>Status:</T></span>{" "}
                  <span className="font-semibold capitalize"><T>{subscriptionPreview.status}</T></span>
                </p>
                <p>
                  <span className="text-foreground/60"><T>Tier:</T></span>{" "}
                  <span className="font-semibold capitalize">{subscriptionPreview.tier}</span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => openInvoiceForSubscription(subscriptionPreview.id)}
                className="btn btn-sm btn-flow"
              >
                <T>Download invoice PDF</T>
              </button>
              <button
                type="button"
                onClick={() => setSubscriptionPreview(null)}
                className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
              >
                <T>Close</T>
              </button>
            </div>
          </div>
        </Modal>
      )}

      {billingPreview && (
        <Modal title={tr("Billing details")} onClose={() => setBillingPreview(null)}>
          <div className="space-y-6">
            <div className="rounded-lg border border-border/50 bg-card p-4 flex flex-col gap-1">
              <p className="text-sm text-foreground/60 font-medium"><T>Invoice status</T></p>
              <p className="text-2xl font-bold"><T>{billingPreview.overdue ? "Overdue" : "Scheduled"}</T></p>
              <p className="text-sm text-foreground/60">
                <T>Next invoice on {formatDateTime(billingPreview.currentPeriodEnd)}</T>
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2 text-sm">
              <div className="space-y-2">
                <p>
                  <span className="text-foreground/60"><T>Server:</T></span> {billingPreview.name}
                </p>
                <p>
                  <span className="text-foreground/60"><T>Server ID:</T></span> {billingPreview.discordServerId}
                </p>
                <p>
                  <span className="text-foreground/60"><T>Owner Discord ID:</T></span> {billingPreview.discordId}
                </p>
                <p>
                  <span className="text-foreground/60"><T>Stripe customer:</T></span>{" "}
                  {billingPreview.stripeCustomerId || "—"}
                </p>
              </div>
              <div className="space-y-2">
                <p>
                  <span className="text-foreground/60"><T>Tier:</T></span>{" "}
                  <span className="font-semibold capitalize">{billingPreview.tier}</span>
                </p>
                <p>
                  <span className="text-foreground/60"><T>Monthly price:</T></span>{" "}
                  {billingPreview.pricePerMonth.toFixed(2)} €
                </p>
                <p>
                  <span className="text-foreground/60"><T>Current period:</T></span>{" "}
                  {formatDateTime(billingPreview.currentPeriodStart)} → {formatDateTime(billingPreview.currentPeriodEnd)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => openInvoiceForSubscription(billingPreview.id)}
                className="btn btn-sm btn-flow"
              >
                <T>Download invoice PDF</T>
              </button>
              <button
                type="button"
                onClick={() => setBillingPreview(null)}
                className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
              >
                <T>Close</T>
              </button>
            </div>
          </div>
        </Modal>
      )}

      {userPreview && (
        <Modal title={tr("User profile")} onClose={() => setUserPreview(null)}>
          <div className="flex flex-col md:flex-row md:items-center gap-4 mb-6">
            <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden">
              {userPreview.avatarUrl ? (
                <Image
                  src={userPreview.avatarUrl}
                  alt={userPreview.displayName || userPreview.username || userPreview.id}
                  width={80}
                  height={80}
                  className="h-20 w-20 object-cover"
                  unoptimized
                />
              ) : (
                <span className="text-2xl font-semibold text-primary">
                  {(userPreview.displayName || userPreview.username || userPreview.id).slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>
            <div className="flex-1 space-y-1">
              <p className="text-lg font-semibold">{userPreview.displayName || userPreview.username || userPreview.id}</p>
              {userPreview.username && (
                <p className="text-sm text-foreground/60"><T>Username: {userPreview.username}</T></p>
              )}
              <p className="text-sm text-foreground/60"><T>{userPreview.email || "No email on file"}</T></p>
              <div className="text-sm text-foreground/60 flex flex-wrap gap-2 font-medium">
                <span><T>{userPreview.role}</T></span>
                <span><T>{userPreview.twoFactorEnabled ? "2FA ENABLED" : "2FA DISABLED"}</T></span>
              </div>
            </div>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2 text-sm">
              <p>
                <span className="text-foreground/60"><T>User ID:</T></span> {userPreview.id}
              </p>
              <p>
                <span className="text-foreground/60"><T>Servers:</T></span> {userPreview.guildCount.toLocaleString()}
              </p>
              <p>
                <span className="text-foreground/60"><T>Last seen:</T></span> {new Date(userPreview.lastSeen).toLocaleString()}
              </p>
              <p>
                <span className="text-foreground/60"><T>Phone:</T></span> {userPreview.phone || "—"}
              </p>
              <p>
                <span className="text-foreground/60"><T>Location:</T></span> {userPreview.location || "—"}
              </p>
              <p>
                <span className="text-foreground/60"><T>Website:</T></span>{" "}
                {userPreview.website ? (
                  <Link href={userPreview.website} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                    {userPreview.website}
                  </Link>
                ) : (
                  "—"
                )}
              </p>
              <p>
                <span className="text-foreground/60"><T>Stripe customer:</T></span> {userPreview.stripeCustomerId || "—"}
              </p>
              <p>
                <span className="text-foreground/60"><T>Contact created:</T></span>{" "}
                {userPreview.contactCreatedAt ? new Date(userPreview.contactCreatedAt).toLocaleString() : "—"}
              </p>
              <p>
                <span className="text-foreground/60"><T>Contact updated:</T></span>{" "}
                {userPreview.contactUpdatedAt ? new Date(userPreview.contactUpdatedAt).toLocaleString() : "—"}
              </p>
            </div>
            <div className="space-y-2 text-sm">
              <p>
                <span className="text-foreground/60"><T>Handle:</T></span> <T>{userPreview.handle || "Not set"}</T>
              </p>
              <p>
                <span className="text-foreground/60"><T>Profile name:</T></span> {userPreview.profileName || "—"}
              </p>
              <p>
                <span className="text-foreground/60"><T>Headline:</T></span> <T>{userPreview.headline || "—"}</T>
              </p>
              <p>
                <span className="text-foreground/60"><T>Public profile:</T></span><T>{" "}
                {userPreview.profilePublic && userPreview.handle ? "Visible" : "Hidden"}</T>
              </p>
              <p>
                <span className="text-foreground/60"><T>Profile created:</T></span>{" "}
                {userPreview.profileCreatedAt ? new Date(userPreview.profileCreatedAt).toLocaleString() : "—"}
              </p>
              <p>
                <span className="text-foreground/60"><T>Profile updated:</T></span>{" "}
                {userPreview.profileUpdatedAt ? new Date(userPreview.profileUpdatedAt).toLocaleString() : "—"}
              </p>
              <p>
                <span className="text-foreground/60"><T>Welcome sent:</T></span>{" "}
                {userPreview.welcomeSentAt ? new Date(userPreview.welcomeSentAt).toLocaleString() : "—"}
              </p>
              <p>
                <span className="text-foreground/60"><T>Role timestamps:</T></span><T>{" "}
                {userPreview.roleCreatedAt
                  ? `Created ${new Date(userPreview.roleCreatedAt).toLocaleString()}`
                  : "—"}{" "}
                {userPreview.roleUpdatedAt ? `• Updated ${new Date(userPreview.roleUpdatedAt).toLocaleString()}` : ""}</T>
              </p>
              {userPreviewProfileHref && (
                <Link
                  href={userPreviewProfileHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center text-primary font-semibold hover:underline"
                >
                  <T>Open public profile</T>
                </Link>
              )}
            </div>
          </div>
          {userPreview.bio && (
            <div className="mt-4 rounded-lg border border-border/50 bg-card p-3 text-sm text-foreground/80">
              <p className="text-sm text-foreground/60 mb-1 font-medium"><T>Bio</T></p>
              <p className="leading-relaxed whitespace-pre-line">{userPreview.bio}</p>
            </div>
          )}
          <div className="mt-4 grid md:grid-cols-2 gap-4 text-sm">
            <div className="rounded-lg border border-border/50 bg-card p-3 space-y-2">
              <p className="text-sm text-foreground/60 font-medium"><T>Preferences</T></p>
              <p><T>Email updates: {userPreview.preferences?.emailUpdates ? "On" : "Off"}</T></p>
              <p><T>Product updates: {userPreview.preferences?.productUpdates ? "On" : "Off"}</T></p>
              <p><T>Weekly digest: {userPreview.preferences?.weeklyDigest ? "On" : "Off"}</T></p>
              <p><T>SMS alerts: {userPreview.preferences?.smsAlerts ? "On" : "Off"}</T></p>
              <p><T>Language: {userPreview.preferences?.preferredLanguage || "—"}</T></p>
              <p className="text-sm text-foreground/60">
                <T>Pref last update:{" "}
                {userPreview.preferences?.updatedAt ? new Date(userPreview.preferences.updatedAt).toLocaleString() : "—"}</T>
              </p>
            </div>
            <div className="rounded-lg border border-border/50 bg-card p-3 space-y-2">
              <p className="text-sm text-foreground/60 font-medium"><T>Notifications</T></p>
              <p><T>Maintenance: {userPreview.notifications?.maintenanceAlerts ? "On" : "Off"}</T></p>
              <p><T>Downtime: {userPreview.notifications?.downtimeAlerts ? "On" : "Off"}</T></p>
              <p><T>Release notes: {userPreview.notifications?.releaseNotes ? "On" : "Off"}</T></p>
              <p><T>Security: {userPreview.notifications?.securityNotifications ? "On" : "Off"}</T></p>
              <p><T>Beta program: {userPreview.notifications?.betaProgram ? "On" : "Off"}</T></p>
              <p><T>Community events: {userPreview.notifications?.communityEvents ? "On" : "Off"}</T></p>
            </div>
          </div>
          <div className="mt-4 grid md:grid-cols-2 gap-4 text-sm">
            <div className="rounded-lg border border-border/50 bg-card p-3 space-y-2">
              <p className="text-sm text-foreground/60 font-medium"><T>Privacy</T></p>
              <p><T>Profile public: {userPreview.privacy?.profilePublic ? "Yes" : "No"}</T></p>
              <p><T>Search visibility: {userPreview.privacy?.searchVisibility ? "Enabled" : "Hidden"}</T></p>
              <p><T>Analytics opt-in: {userPreview.privacy?.analyticsOptIn ? "Yes" : "No"}</T></p>
              <p><T>Data sharing: {userPreview.privacy?.dataSharing ? "Yes" : "No"}</T></p>
            </div>
            <div className="rounded-lg border border-border/50 bg-card p-3 space-y-2">
              <p className="text-sm text-foreground/60 font-medium"><T>Security</T></p>
              <p><T>2FA: {userPreview.security?.twoFactorEnabled ? "Enabled" : "Disabled"}</T></p>
              <p><T>Login alerts: {userPreview.security?.loginAlerts ? "On" : "Off"}</T></p>
              <p><T>Backup codes: {userPreview.security?.backupCodesRemaining ?? 0} remaining</T></p>
              <p><T>Active sessions: {userPreview.security?.activeSessions ?? 0}</T></p>
              <p>
                <T>Last password change:{" "}
                {userPreview.security?.lastPasswordChange
                  ? new Date(userPreview.security.lastPasswordChange).toLocaleString()
                  : "—"}</T>
              </p>
            </div>
          </div>
          <div className="mt-4 grid md:grid-cols-2 gap-4 text-sm">
            <div className="rounded-lg border border-border/50 bg-card p-3 space-y-2">
              <p className="text-sm text-foreground/60 font-medium"><T>Bot settings</T></p>
              <p><T>Auto join voice: {userPreview.botSettings?.autoJoinVoice ? "On" : "Off"}</T></p>
              <p><T>Announce tracks: {userPreview.botSettings?.announceTracks ? "On" : "Off"}</T></p>
              <p><T>DJ mode: {userPreview.botSettings?.djMode ? "On" : "Off"}</T></p>
              <p><T>Normalize volume: {userPreview.botSettings?.normalizeVolume ? "On" : "Off"}</T></p>
              <p><T>Default volume: {userPreview.botSettings?.defaultVolume ?? "—"}</T></p>
            </div>
            <div className="rounded-lg border border-border/50 bg-card p-3 space-y-2">
              <p className="text-sm text-foreground/60 font-medium"><T>Sessions & logins</T></p>
              <p><T>Total sessions: {userPreview.sessionInfo?.count ?? 0}</T></p>
              <p>
                <T>Last session:{" "}
                {userPreview.sessionInfo?.lastActive
                  ? new Date(userPreview.sessionInfo.lastActive).toLocaleString()
                  : "—"}</T>
              </p>
              <p><T>Last IP: {userPreview.sessionInfo?.lastIp || "—"}</T></p>
              <p><T>Last location: {userPreview.sessionInfo?.lastLocation || "—"}</T></p>
              <p><T>Last user agent: {userPreview.sessionInfo?.lastUserAgent || "—"}</T></p>
              <p>
                <T>Last login event:{" "}
                {userPreview.lastLogin
                  ? `${new Date(userPreview.lastLogin.createdAt).toLocaleString()} • ${userPreview.lastLogin.ipAddress || "ip unknown"}`
                  : "—"}</T>
              </p>
            </div>
          </div>
          {userPreview.linkedAccounts && userPreview.linkedAccounts.length > 0 && (
            <div className="mt-4 rounded-lg border border-border/50 bg-card p-3 text-sm">
              <p className="text-sm text-foreground/60 mb-2 font-medium"><T>Linked accounts</T></p>
              <div className="space-y-1">
                {userPreview.linkedAccounts.map((account) => (
                  <div key={`${account.provider}-${account.handle}-${account.createdAt}`} className="flex flex-wrap gap-2">
                    <span className="font-semibold">{account.provider}</span>
                    <span className="text-foreground/70">@{account.handle}</span>
                    <span className="text-foreground/60">
                      {new Date(account.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Modal>
      )}

      {isBlogModalOpen && (
        <Modal title={tr(form.id ? "Edit Update" : "Publish New Update")} onClose={closeBlogModal}>
          <form className="space-y-4" onSubmit={handleBlogPostSubmit}>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="form-title" className="text-sm font-semibold mb-2 block"><T>Title</T></label>
                <input id="form-title"
                  value={form.title}
                  onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                  className="field"
                  required
                />
              </div>
              <div>
                <label htmlFor="form-slug" className="text-sm font-semibold mb-2 block"><T>Slug</T></label>
                <input id="form-slug"
                  value={form.slug}
                  onChange={(e) => setForm((prev) => ({ ...prev, slug: e.target.value }))}
                  className="field"
                  placeholder={tr("my-update")}
                  required
                />
              </div>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="form-author" className="text-sm font-semibold mb-2 block"><T>Author</T></label>
                <input id="form-author"
                  value={form.author}
                  onChange={(e) => setForm((prev) => ({ ...prev, author: e.target.value }))}
                  className="field"
                  placeholder={tr("VectoBeat team")}
                  required
                />
              </div>
              <div>
                <label htmlFor="form-category" className="text-sm font-semibold mb-2 block"><T>Category</T></label>
                <input id="form-category"
                  value={form.category}
                  onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                  className="field"
                />
              </div>
            </div>
            <div>
              <label htmlFor="form-published-at" className="text-sm font-semibold mb-2 block"><T>Publish date (optional for scheduled posts)</T></label>
              <input id="form-published-at"
                type="datetime-local"
                value={form.publishedAt}
                onChange={(e) => setForm((prev) => ({ ...prev, publishedAt: e.target.value }))}
                className="field"
              />
              <p className="text-sm text-foreground/60 mt-1"><T>Leave empty to publish immediately. Future dates will schedule the post.</T></p>
            </div>
            <div>
              <label htmlFor="form-image" className="text-sm font-semibold mb-2 block"><T>Blog image</T></label>
              <div className="flex gap-2">
                <input id="form-image"
                  value={form.image}
                  onChange={(e) => setForm((prev) => ({ ...prev, image: e.target.value }))}
                  className="field flex-1"
                  placeholder="https://... or upload below"
                />
                <label className="px-4 py-2 bg-primary/20 text-primary rounded-lg font-semibold hover:bg-primary/30 transition-colors cursor-pointer">
                  <T>Upload</T>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                    disabled={savingPost}
                  />
                </label>
              </div>
              <p className="text-sm text-foreground/60 mt-1"><T>Optional. Upload an image or enter URL. Used for blog header + previews.</T></p>
              {form.image && (
                <div className="mt-2">
                  <Image src={form.image} alt={tr("Preview")} width={128} height={80} className="w-32 h-20 object-cover rounded border" />
                </div>
              )}
            </div>
            <div>
              <label className="text-sm font-semibold mb-2 block"><T>Estimated read time</T></label>
              <div className="w-full px-4 py-2 rounded-lg bg-background border border-border/50 text-sm text-foreground/80">
                {derivedReadTime}
              </div>
              <p className="text-sm text-foreground/60 mt-1"><T>Calculated automatically from the current content.</T></p>
            </div>
            <div>
              <label htmlFor="form-excerpt" className="text-sm font-semibold mb-2 block"><T>Excerpt</T></label>
              <textarea id="form-excerpt"
                value={form.excerpt}
                onChange={(e) => setForm((prev) => ({ ...prev, excerpt: e.target.value }))}
                className="field"
                rows={2}
                required
              />
            </div>
            <div>
              <label htmlFor="form-content" className="text-sm font-semibold mb-2 block"><T>Content (Markdown)</T></label>
              <textarea id="form-content"
                value={form.content}
                onChange={(e) => setForm((prev) => ({ ...prev, content: e.target.value }))}
                className="field"
                rows={6}
                required
              />
            </div>
            {actionMessage && <p role="status" className="text-sm text-primary"><T>{actionMessage}</T></p>}
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={closeBlogModal}
                className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
              >
                <T>Cancel</T>
              </button>
              <button
                type="submit"
                disabled={savingPost}
                className="btn btn-sm btn-flow disabled:opacity-60"
              >
                <T>{savingPost ? "Saving..." : form.id ? "Update post" : "Publish update"}</T>
              </button>
            </div>
          </form>
        </Modal>
      )}

      {isNewsletterModalOpen && (
        <Modal title={tr("Create newsletter campaign")} onClose={closeNewsletterModal}>
          <form className="space-y-4" onSubmit={handleCreateCampaign}>
            <div className="rounded-lg border border-border/50 bg-card p-4">
              <p className="text-sm font-semibold mb-1">
                <T>Delivering to {newsletterSubscribers.length.toLocaleString()} subscribers</T>
              </p>
              {newsletterSubscribers.length ? (
                <div className="max-h-32 overflow-y-auto text-sm text-foreground/70 space-y-1">
                  {newsletterSubscribers.slice(0, 12).map((subscriber) => (
                    <p key={subscriber.email} className="flex items-center justify-between gap-2">
                      <span className="truncate"><T>{subscriber.name || "Subscriber"}</T></span>
                      <span className="text-foreground/60 truncate">{subscriber.email}</span>
                    </p>
                  ))}
                  {newsletterSubscribers.length > 12 && (
                    <p className="text-foreground/60">
                      <T>{newsletterSubscribers.length === 13 ? "1 more subscriber" : `${newsletterSubscribers.length - 12} more subscribers`}</T>
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-sm text-foreground/60"><T>No subscribers yet.</T></p>
              )}
            </div>
            <input aria-label={tr("Subject")}
              type="text"
              placeholder={tr("Subject")}
              value={campaignForm.subject}
              onChange={(e) => setCampaignForm((prev) => ({ ...prev, subject: e.target.value }))}
              className="field"
              required
            />
            <textarea aria-label={tr("Campaign content that will be emailed to all subscribers.")}
              placeholder={tr("Campaign content that will be emailed to all subscribers.")}
              rows={6}
              value={campaignForm.body}
              onChange={(e) => setCampaignForm((prev) => ({ ...prev, body: e.target.value }))}
              className="field resize-none"
              required
            />
            {campaignMessage && <p role="status" className="text-sm text-primary"><T>{campaignMessage}</T></p>}
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={closeNewsletterModal}
                className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
              >
                <T>Cancel</T>
              </button>
              <button
                type="submit"
                disabled={campaignLoading}
                className="btn btn-sm btn-flow disabled:opacity-60"
              >
                <T>{campaignLoading ? "Sending..." : "Send newsletter"}</T>
              </button>
            </div>
          </form>
        </Modal>
      )}

      {isTicketModalOpen && (
        <Modal title={tr("Create support ticket")} onClose={closeTicketModal}>
          <form className="space-y-4" onSubmit={handleCreateTicket}>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="ticket-draft-name" className="text-sm font-semibold mb-2 block"><T>Contact name</T></label>
                <input id="ticket-draft-name"
                  value={ticketDraft.name}
                  onChange={(e) => setTicketDraft((prev) => ({ ...prev, name: e.target.value }))}
                  className="field"
                  required
                />
              </div>
              <div>
                <label htmlFor="ticket-draft-email" className="text-sm font-semibold mb-2 block"><T>Email</T></label>
                <input id="ticket-draft-email"
                  type="email"
                  value={ticketDraft.email}
                  onChange={(e) => setTicketDraft((prev) => ({ ...prev, email: e.target.value }))}
                  className="field"
                  required
                />
              </div>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="ticket-draft-category" className="text-sm font-semibold mb-2 block"><T>Category</T></label>
                <select id="ticket-draft-category"
                  value={ticketDraft.category}
                  onChange={(e) => setTicketDraft((prev) => ({ ...prev, category: e.target.value }))}
                  className="field"
                >
                  <option value="General">{tr("General")}</option>
                  <option value="Billing">{tr("Billing")}</option>
                  <option value="Incident">{tr("Incident")}</option>
                </select>
              </div>
              <div>
                <label htmlFor="ticket-draft-priority" className="text-sm font-semibold mb-2 block"><T>Priority</T></label>
                <select id="ticket-draft-priority"
                  value={ticketDraft.priority}
                  onChange={(e) => setTicketDraft((prev) => ({ ...prev, priority: e.target.value }))}
                  className="field"
                >
                  <option value="low">{tr("Low")}</option>
                  <option value="normal">{tr("Normal")}</option>
                  <option value="urgent">{tr("Urgent")}</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="ticket-draft-subject" className="text-sm font-semibold mb-2 block"><T>Subject</T></label>
              <input id="ticket-draft-subject"
                value={ticketDraft.subject}
                onChange={(e) => setTicketDraft((prev) => ({ ...prev, subject: e.target.value }))}
                className="field"
                placeholder={tr("Describe the issue")}
              />
            </div>
            <div>
              <label htmlFor="ticket-draft-message" className="text-sm font-semibold mb-2 block"><T>Message</T></label>
              <textarea id="ticket-draft-message"
                value={ticketDraft.message}
                onChange={(e) => setTicketDraft((prev) => ({ ...prev, message: e.target.value }))}
                className="field"
                rows={5}
                required
              />
            </div>
            {ticketModalMessage && <p role="status" className="text-sm text-primary"><T>{ticketModalMessage}</T></p>}
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={closeTicketModal}
                className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
              >
                <T>Cancel</T>
              </button>
              <button
                type="submit"
                disabled={ticketSubmitting}
                className="btn btn-sm btn-flow disabled:opacity-60"
              >
                <T>{ticketSubmitting ? "Creating..." : "Create ticket"}</T>
              </button>
            </div>
          </form>
        </Modal>
      )}
      {confirmModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-background/90 backdrop-blur-sm" onClick={() => setConfirmModal(null)} />
          <ModalBox onClose={() => setConfirmModal(null)} aria-label={tr(confirmModal.title)} className="rounded-lg border border-border/50 bg-card relative z-10 w-full max-w-md p-6">
            <h2 className="mb-2 font-sans text-lg font-semibold tracking-normal"><T>{confirmModal.title}</T></h2>
            <p className="text-sm text-foreground/70 mb-6"><T>{confirmModal.message}</T></p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setConfirmModal(null)}
                className="border border-border/60 text-foreground hover:bg-card px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
              >
                <T>Cancel</T>
              </button>
              <button
                onClick={() => {
                  confirmModal.onConfirm()
                }}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                  confirmModal.action ? 'bg-primary text-primary-foreground hover:bg-primary/90' : 'bg-destructive text-destructive-foreground hover:bg-destructive/90'
                }`}
              >
                <T>{confirmModal.action ? 'Continue' : 'Confirm action'}</T>
              </button>
            </div>
          </ModalBox>
        </div>
      )}

      {selectedAppeal && (
        <Modal title={tr("Ban appeal detail")} onClose={() => setSelectedAppeal(null)}>
          <div className="space-y-4 p-2">
            <div>
              <p className="text-sm text-foreground/60 mb-1 font-medium"><T>Appeal from</T></p>
              <p className="font-semibold text-lg">{selectedAppeal.discordId}</p>
            </div>
            <div>
              <p className="text-sm text-foreground/60 mb-1 font-medium"><T>Status</T></p>
              <span className={`px-2 py-0.5 rounded-full text-sm font-bold uppercase ${
                selectedAppeal.status === 'pending' ? 'bg-amber-500/10 text-amber-400' :
                selectedAppeal.status === 'accepted' ? 'bg-green-500/10 text-green-400' :
                'bg-red-500/10 text-destructive'
              }`}>
                <T>{selectedAppeal.status}</T>
              </span>
            </div>
            <div>
              <p className="text-sm text-foreground/60 mb-1 font-medium"><T>Appeal message</T></p>
              <div className="rounded-lg border border-border/50 bg-card p-4 italic">
                <T>&quot;{selectedAppeal.message}&quot;</T>
              </div>
            </div>
            
            <div className="pt-4 border-t border-border/50 flex flex-wrap gap-3 justify-end">
              <button 
                className="border border-destructive/40 text-destructive hover:bg-destructive/10 px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
                onClick={() => handleAppealAction(selectedAppeal.id, 'rejected')}
              >
                <T>Reject appeal</T>
              </button>
              <button 
                className="px-4 py-2 bg-green-500 text-white rounded-lg font-semibold hover:bg-green-500"
                onClick={() => handleAppealAction(selectedAppeal.id, 'accepted')}
              >
                <T>Accept & unban</T>
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}

const AdminPageStyles = () => (
  <style jsx>{`
    .muted-scroll {
      scrollbar-width: none;
      -ms-overflow-style: none;
    }
    .muted-scroll::-webkit-scrollbar {
      display: none;
      width: 0;
      height: 0;
    }
    :global(.admin-scrollless) {
      scrollbar-width: none;
      -ms-overflow-style: none;
    }
    :global(.admin-scrollless *) {
      scrollbar-width: none;
      -ms-overflow-style: none;
    }
    :global(.admin-scrollless ::-webkit-scrollbar) {
      display: none;
      width: 0;
      height: 0;
    }
  `}</style>
)

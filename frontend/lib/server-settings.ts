import type { MembershipTier } from "./memberships"

export type ServerApiToken = {
  id: string
  label: string
  hash: string
  lastFour: string
  createdAt: string
  rotatedAt?: string | null
  lastUsedAt?: string | null
  scopes: string[]
  createdBy?: string | null
  status: "active" | "disabled"
  expiresAt?: string | null
  leakDetected?: boolean
}

export const TIER_SEQUENCE: MembershipTier[] = ["free", "starter", "pro", "enterprise"]

export type ServerFeatureSettings = {
  multiSourceStreaming: boolean
  sourceAccessLevel: "core" | "extended" | "unlimited"
  playbackQuality: "standard" | "hires"
  autoCrossfade: boolean
  lavalinkRegion: string
  queueLimit: number
  collaborativeQueue: boolean
  skipMode: "auto" | "everyone" | "vote" | "dj"
  playlistSync: boolean
  analyticsMode: "basic" | "advanced" | "predictive"
  aiRecommendations: boolean
  exportWebhooks: boolean
  webhookEndpoint: string
  webhookSecret: string
  automationLevel: "off" | "smart" | "full"
  automationWindow: string
  webhookEvents: string[]
  moderatorAlerts: boolean
  incidentEscalation: boolean
  priorityCare: boolean
  whiteLabelBranding: boolean
  compliancePack: boolean
  customPrefix: string
  brandingAccentColor: string
  apiTokens: ServerApiToken[]
  customDomain: string
  customDomainStatus: "unconfigured" | "pending_dns" | "pending_tls" | "verified" | "failed"
  customDomainDnsRecord: string
  customDomainVerifiedAt: string | null
  customDomainTlsStatus: "pending" | "active" | "failed"
  assetPackUrl: string
  mailFromAddress: string
  apiTokenTtlDays: number
  embedAccentColor: string
  embedLogoUrl: string
  embedCtaLabel: string
  embedCtaUrl: string
}

export const defaultServerFeatureSettings: ServerFeatureSettings = {
  multiSourceStreaming: false,
  sourceAccessLevel: "core",
  playbackQuality: "standard",
  autoCrossfade: false,
  lavalinkRegion: "auto",
  queueLimit: 100,
  collaborativeQueue: true,
  skipMode: "auto",
  playlistSync: false,
  analyticsMode: "basic",
  aiRecommendations: false,
  exportWebhooks: false,
  webhookEndpoint: "",
  webhookSecret: "",
  automationLevel: "off",
  automationWindow: "",
  webhookEvents: [],
  moderatorAlerts: true,
  incidentEscalation: false,
  priorityCare: false,
  whiteLabelBranding: false,
  compliancePack: false,
  customPrefix: "!",
  brandingAccentColor: "#FF4D6D",
  apiTokens: [],
  customDomain: "",
  customDomainStatus: "unconfigured",
  customDomainDnsRecord: "",
  customDomainVerifiedAt: null,
  customDomainTlsStatus: "pending",
  assetPackUrl: "",
  mailFromAddress: "",
  apiTokenTtlDays: 0,
  embedAccentColor: "",
  embedLogoUrl: "",
  embedCtaLabel: "",
  embedCtaUrl: "",
}

type OptionType = "boolean" | "select" | "range" | "multiselect" | "text" | "color"

export interface ServerFeatureOption {
  key: keyof ServerFeatureSettings
  label: string
  description: string
  type: OptionType
  minTier?: MembershipTier
  choices?: Array<{
    value: string
    label: string
    minTier?: MembershipTier
  }>
  min?: number
  max?: number
  step?: number
  unit?: string
  options?: string[]
  placeholder?: string
  maxLength?: number
}

export interface ServerFeatureGroup {
  id: string
  title: string
  description: string
  options: ServerFeatureOption[]
}

export const SERVER_FEATURE_GROUPS: ServerFeatureGroup[] = [
  {
    id: "streaming",
    title: "Sound",
    description: "Where songs come from and how they sound.",
    options: [
      {
        key: "multiSourceStreaming",
        label: "More music sources",
        description: "Spotify, YouTube, SoundCloud, Bandcamp and others.",
        type: "boolean",
        minTier: "starter",
      },
      {
        key: "sourceAccessLevel",
        label: "How many sources",
        description: "The bot searches this many catalogues for a song.",
        type: "select",
        choices: [
          { value: "core", label: "5 sources" },
          { value: "extended", label: "15 sources", minTier: "starter" },
          { value: "unlimited", label: "All sources", minTier: "pro" },
        ],
      },
      {
        key: "playbackQuality",
        label: "Sound quality",
        description: "Higher quality needs a slightly better connection.",
        type: "select",
        choices: [
          { value: "standard", label: "Standard (128 kbps)" },
          { value: "hires", label: "Hi-Res (320 kbps)", minTier: "pro" },
        ],
        minTier: "free",
      },
      {
        key: "autoCrossfade",
        label: "Crossfade",
        description: "One song flows into the next, without silence in between.",
        type: "boolean",
        minTier: "pro",
      },
      {
        key: "lavalinkRegion",
        label: "Server region",
        description: "Play from a fixed region.",
        type: "select",
        minTier: "enterprise",
        choices: [
          { value: "auto", label: "Automatic, the closest" },
          { value: "us", label: "United States" },
          { value: "eu", label: "Europe" },
          { value: "apac", label: "Asia and Pacific" },
        ],
      },
    ],
  },
  {
    id: "queue",
    title: "Queue",
    description: "How long it may get and who adds songs.",
    options: [
      {
        key: "queueLimit",
        label: "Longest queue",
        description: "No more songs fit in after that.",
        type: "range",
        min: 50,
        max: 50000,
        step: 50,
        unit: "songs",
      },
      {
        key: "collaborativeQueue",
        label: "Everyone may add songs",
        description: "Also without a DJ role.",
        type: "boolean",
      },
      {
        key: "skipMode",
        label: "Who may skip",
        description: "People who manage the server may always skip. You choose the DJ roles under DJ roles.",
        type: "select",
        choices: [
          { value: "auto", label: "DJ roles if there are any, otherwise everyone" },
          { value: "everyone", label: "Everyone" },
          { value: "vote", label: "The listeners vote, DJs skip at once" },
          { value: "dj", label: "Only DJ roles, no votes" },
        ],
      },
      {
        key: "playlistSync",
        label: "Keep playlists up to date",
        description: "Playlists from other services update themselves.",
        type: "boolean",
        minTier: "starter",
      },
    ],
  },
  {
    id: "branding",
    title: "Look",
    description: "Colours and characters in the messages of the bot.",
    options: [
      {
        key: "customPrefix",
        label: "Prefix",
        description: "For commands without a slash, if you have switched slash commands off.",
        type: "text",
        minTier: "starter",
        placeholder: "!",
        maxLength: 5,
      },
      {
        key: "brandingAccentColor",
        label: "Colour",
        description: "The stripe next to every message from the bot.",
        type: "color",
        minTier: "starter",
      },
      {
        key: "whiteLabelBranding",
        label: "Without VectoBeat",
        description: "Our name disappears from all messages.",
        type: "boolean",
        minTier: "enterprise",
      },
    ],
  },
  {
    id: "analytics",
    title: "Data",
    description: "What is recorded and where it goes.",
    options: [
      {
        key: "analyticsMode",
        label: "Level of detail",
        description: "How closely we look at what you listen to.",
        type: "select",
        choices: [
          { value: "basic", label: "Totals" },
          { value: "advanced", label: "Per song and person", minTier: "starter" },
          { value: "predictive", label: "With trends and forecasts", minTier: "pro" },
        ],
      },
      {
        key: "aiRecommendations",
        label: "Song suggestions",
        description: "The bot suggests songs that fit your history.",
        type: "boolean",
        minTier: "pro",
      },
      {
        key: "exportWebhooks",
        label: "Send events",
        description: "Every event goes to your own address.",
        type: "boolean",
        minTier: "pro",
      },
      {
        key: "webhookEndpoint",
        label: "Address",
        description: "Has to start with https://.",
        type: "text",
        minTier: "pro",
        maxLength: 500,
        placeholder: "https://example.com/vectobeat/webhooks",
      },
      {
        key: "webhookSecret",
        label: "Secret",
        description: "With it you check that an event really comes from us (HMAC).",
        type: "text",
        minTier: "pro",
        maxLength: 120,
        placeholder: "optional",
      },
    ],
  },
  {
    id: "automation",
    title: "What runs by itself",
    description: "The bot tidies the queue and restarts when it gets stuck.",
    options: [
      {
        key: "automationLevel",
        label: "How much",
        description: "From nothing to everything.",
        type: "select",
        choices: [
          { value: "off", label: "Nothing, we do it ourselves" },
          { value: "smart", label: "Only when something is stuck", minTier: "pro" },
          { value: "full", label: "Everything by itself", minTier: "pro" },
        ],
      },
      {
        key: "automationWindow",
        label: "Only at this time (UTC)",
        description: "For example 00:00-06:00. Empty means always.",
        type: "text",
        minTier: "pro",
        placeholder: "00:00-06:00",
        maxLength: 11,
      },
      {
        key: "webhookEvents",
        label: "Events to send",
        description: "These go to the address under Data and webhooks.",
        type: "multiselect",
        options: ["track_start", "queue_idle", "dj_override", "incident_created", "billing_usage"],
        minTier: "pro",
      },
    ],
  },
  {
    id: "security",
    title: "Alerts",
    description: "Who hears about it when something goes wrong.",
    options: [
      {
        key: "moderatorAlerts",
        label: "Message to moderators",
        description: "They get a direct message when music breaks off.",
        type: "boolean",
      },
      {
        key: "incidentEscalation",
        label: "Report outages",
        description: "If your region fails, our team hears about it at once.",
        type: "boolean",
        minTier: "enterprise",
      },
      {
        key: "priorityCare",
        label: "Answered first",
        description: "Your support requests go to the front.",
        type: "boolean",
        minTier: "pro",
      },
      {
        key: "compliancePack",
        label: "Records for audits",
        description: "More detailed logs, exports and a fixed storage location.",
        type: "boolean",
        minTier: "enterprise",
      },
    ],
  },
]

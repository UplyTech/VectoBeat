/** Settings of a server. */
import type { MembershipTier } from "../memberships"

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

/** "auto" is the state before anybody chose: DJ roles decide, and without one everyone may. */
export type RightsMode = "auto" | "everyone" | "vote" | "dj"

export type ServerFeatureSettings = {
  /** Follows `sourceAccessLevel`. The bot reads both. */
  multiSourceStreaming: boolean
  sourceAccessLevel: "core" | "extended" | "unlimited"
  playbackQuality: "standard" | "hires"
  autoCrossfade: boolean
  lavalinkRegion: string
  queueLimit: number
  /** Older switch, now follows `addMode`. The bot reads it while `addMode` is "auto". */
  collaborativeQueue: boolean
  skipMode: RightsMode
  addMode: RightsMode
  sortMode: RightsMode
  /** 0 means as long as the plan allows. */
  maxSongMinutes: number
  /** 0 means no limit. */
  songsPerPerson: number
  memberAccess: "none" | "look" | "take_part"
  /** More than this share of the listeners has to vote for skipping. */
  voteSkipPercent: number
  takeTurns: boolean
  blockExplicit: boolean
  /** Titles and artists, separated by commas. */
  blockedSongs: string
  streamerMode: boolean
  stayConnected: boolean
  leaveAfterMinutes: number
  channelStatus: boolean
  playerMessage: "one" | "per_song" | "on_request"
  botTone: "casual" | "matter-of-fact" | "skull"
  eveningSummary: "summary" | "goodbye" | "silent"
  achievementNotice: "private" | "channel" | "silent"
  /** What the bot writes without being asked, next to the player. */
  chatNotes: "important" | "all" | "none"
  askToPlay: boolean
  quietByPeople: boolean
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
  prefixEnabled: boolean
  customPrefix: string
  brandingAccentColor: string
  /** Ground of the player in the Control Panel and of the party view. */
  playerLight: "cover" | "accent"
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

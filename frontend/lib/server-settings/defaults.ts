/** What a server starts with. */
import type { ServerFeatureSettings } from "./types"

/** Stored for every server until 2.3.4, without anybody having chosen it. It counts as "no colour of their own". */
export const OLD_STANDARD_COLOUR = "#FF4D6D"

export const defaultServerFeatureSettings: ServerFeatureSettings = {
  multiSourceStreaming: false,
  sourceAccessLevel: "core",
  playbackQuality: "standard",
  autoCrossfade: false,
  lavalinkRegion: "auto",
  queueLimit: 100,
  collaborativeQueue: true,
  skipMode: "auto",
  addMode: "auto",
  sortMode: "auto",
  maxSongMinutes: 0,
  songsPerPerson: 0,
  memberAccess: "none",
  voteSkipPercent: 50,
  takeTurns: false,
  blockExplicit: false,
  blockedSongs: "",
  streamerMode: false,
  stayConnected: false,
  leaveAfterMinutes: 5,
  channelStatus: false,
  playerMessage: "one",
  botTone: "casual",
  eveningSummary: "summary",
  achievementNotice: "private",
  chatNotes: "important",
  askToPlay: false,
  quietByPeople: false,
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
  prefixEnabled: true,
  customPrefix: "!",
  brandingAccentColor: "#FF8A1E",
  playerLight: "cover",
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

/** Stored settings of a server, completed with what is missing. */
export const withDefaults = (stored: Partial<ServerFeatureSettings> | null | undefined): ServerFeatureSettings => {
  const settings = { ...defaultServerFeatureSettings, ...(stored ?? {}) }
  if (settings.brandingAccentColor?.toUpperCase() === OLD_STANDARD_COLOUR) settings.brandingAccentColor = defaultServerFeatureSettings.brandingAccentColor
  return settings
}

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
  options?: Array<{ value: string; label: string }>
  placeholder?: string
  maxLength?: number
}

export interface ServerFeatureGroup {
  id: string
  title: string
  description: string
  options: ServerFeatureOption[]
}

const RIGHTS_CHOICES: ServerFeatureOption["choices"] = [
  { value: "auto", label: "DJ roles if there are any, otherwise everyone" },
  { value: "everyone", label: "Everyone" },
  { value: "vote", label: "The listeners vote" },
  { value: "dj", label: "Only DJs" },
]

/** Longest song of each plan in minutes, as the bot applies it. Null: no limit. */
export const PLAN_SONG_MINUTES: Record<MembershipTier, number | null> = { free: 10, starter: 12, pro: null, enterprise: null }

export const SERVER_FEATURE_GROUPS: ServerFeatureGroup[] = [
  {
    id: "streaming",
    title: "Sound",
    description: "Where songs come from and how they sound.",
    options: [
      {
        key: "sourceAccessLevel",
        label: "Music sources",
        description: "YouTube, Spotify, SoundCloud and Deezer are always there.",
        type: "select",
        choices: [
          { value: "core", label: "The 5 most common" },
          { value: "extended", label: "15, for example Bandcamp and Apple Music", minTier: "starter" },
          { value: "unlimited", label: "All sources", minTier: "pro" },
        ],
      },
      {
        key: "playbackQuality",
        label: "Sound of the songs",
        description: "The full sound leaves a song as it is. The soft one takes away some of the treble.",
        type: "select",
        choices: [
          { value: "standard", label: "Soft, with less treble" },
          { value: "hires", label: "Full, with all the treble", minTier: "pro" },
        ],
      },
      {
        key: "autoCrossfade",
        label: "Fade between songs",
        description: "A song gets quieter at the end, and the next one gets louder.",
        type: "boolean",
        minTier: "pro",
      },
    ],
  },
  {
    id: "rights",
    title: "Who may do what?",
    description: "DJs and people who manage the server may always do everything.",
    options: [
      { key: "addMode", label: "Add songs", description: "With /play or on the page for members.", type: "select", choices: RIGHTS_CHOICES },
      { key: "skipMode", label: "Skip songs", description: "With /skip or the button below the message.", type: "select", choices: RIGHTS_CHOICES },
      { key: "voteSkipPercent", label: "Votes to skip", description: "More than this share of the listeners must agree.", type: "range", min: 10, max: 100, step: 5, unit: "percent" },
      { key: "sortMode", label: "Sort the queue", description: "Also shuffle, remove songs and empty the queue.", type: "select", choices: RIGHTS_CHOICES },
    ],
  },
  {
    id: "queue",
    title: "Queue",
    description: "How much fits in.",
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
      { key: "maxSongMinutes", label: "Longest song", description: "Longer songs and mixes are not added.", type: "range", min: 0, max: 600, unit: "minutes" },
      { key: "songsPerPerson", label: "Songs per person", description: "That many songs of one person may wait at the same time. DJs have no limit.", type: "range", min: 0, max: 500, unit: "songs" },
      { key: "takeTurns", label: "Take turns", description: "One song per person in turn.", type: "boolean" },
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
    id: "filter",
    title: "Which songs may play?",
    description: "The bot leaves out everything else and says why.",
    options: [
      { key: "blockExplicit", label: "Block explicit songs", description: "Only recognises songs marked in the title.", type: "boolean" },
      { key: "blockedSongs", label: "Block list", description: "Titles or artists, separated by commas.", type: "text", maxLength: 1000 },
      { key: "streamerMode", label: "Streamer mode", description: "Only free music from NoCopyrightSounds and incompetech.com, with the credit for your stream.", type: "boolean" },
    ],
  },
  {
    id: "presence",
    title: "In the voice channel",
    description: "How long the bot stays and what stands at the channel.",
    options: [
      { key: "stayConnected", label: "Stay around the clock", description: "The bot stays in an empty voice channel.", type: "boolean", minTier: "starter" },
      { key: "leaveAfterMinutes", label: "Leave after", description: "Minutes without listeners or music.", type: "range", min: 1, max: 60, step: 1, unit: "minutes" },
      { key: "channelStatus", label: "Song at the voice channel", description: "Needs the right “Set Voice Channel Status” in Discord.", type: "boolean" },
    ],
  },
  {
    id: "itself",
    title: "By itself",
    description: "Off until you switch it on.",
    options: [
      { key: "askToPlay", label: "Ask whether to play", description: "When three people are in a voice channel, the bot asks in the music channel and suggests a mood for the time of day. Once an evening at most.", type: "boolean" },
      { key: "quietByPeople", label: "Quieter with more people", description: "From 4 people on, down to half the volume. The bot counts heads and hears nobody.", type: "boolean" },
    ],
  },
  {
    id: "messages",
    title: "What the bot writes",
    description: "Its messages in the text channel.",
    options: [
      {
        key: "playerMessage",
        label: "Player messages",
        description: "How many messages show the current song.",
        type: "select",
        choices: [
          { value: "one", label: "One that updates itself" },
          { value: "per_song", label: "One per song" },
          { value: "on_request", label: "Only on request" },
        ],
      },
      {
        key: "chatNotes",
        label: "Other notes",
        description: "For example “That was the last song”. Answers to commands always come.",
        type: "select",
        choices: [
          { value: "important", label: "Only when something goes wrong" },
          { value: "all", label: "All of them" },
          { value: "none", label: "None" },
        ],
      },
      {
        key: "botTone",
        label: "Tone",
        description: "How the bot talks.",
        type: "select",
        choices: [
          { value: "casual", label: "Casual" },
          { value: "matter-of-fact", label: "Matter-of-fact" },
          { value: "skull", label: "Skull, with humour" },
        ],
      },
      {
        key: "eveningSummary",
        label: "End of an evening",
        description: "After at least five songs.",
        type: "select",
        choices: [
          { value: "summary", label: "Summary" },
          { value: "goodbye", label: "Short goodbye" },
          { value: "silent", label: "Nothing" },
        ],
      },
      {
        key: "achievementNotice",
        label: "New achievements",
        description: "Where the bot tells people what they have won.",
        type: "select",
        choices: [
          { value: "private", label: "Private message to the person" },
          { value: "channel", label: "In the music channel" },
          { value: "silent", label: "Nothing" },
        ],
      },
    ],
  },
  {
    id: "members",
    title: "Page for members",
    description: "A simple page where people from your server see what is playing.",
    options: [
      {
        key: "memberAccess",
        label: "What members may do there",
        description: "Only people who are on your Discord server get in.",
        type: "select",
        choices: [
          { value: "none", label: "Nothing, the page is off" },
          { value: "look", label: "Look only" },
          { value: "take_part", label: "Request songs and vote" },
        ],
      },
    ],
  },
  {
    id: "region",
    title: "Region",
    description: "Where the music is played from.",
    options: [
      {
        key: "lavalinkRegion",
        label: "Server region",
        description: "All music plays from our server in Germany. There are no other regions.",
        type: "select",
        minTier: "enterprise",
        choices: [
          { value: "auto", label: "Automatic" },
          { value: "eu", label: "Europe (Germany)" },
        ],
      },
    ],
  },
  {
    id: "branding",
    title: "Commands and messages",
    description: "How people call the bot and how its messages look.",
    options: [
      {
        key: "prefixEnabled",
        label: "Commands as a chat message",
        description: "For example !play. The bot reads messages for this.",
        type: "boolean",
      },
      {
        key: "customPrefix",
        label: "Character in front",
        description: "This is how a command begins in a chat message.",
        type: "text",
        minTier: "starter",
        placeholder: "!",
        maxLength: 5,
      },
      {
        key: "brandingAccentColor",
        label: "Colour",
        description: "The stripe next to songs. Warnings keep their own colour.",
        type: "color",
        minTier: "starter",
      },
      {
        key: "playerLight",
        label: "Light in the player",
        description: "The ground behind the record, here and in the party view.",
        type: "select",
        choices: [
          { value: "cover", label: "Colours of the cover" },
          { value: "accent", label: "Always the colour of this server" },
        ],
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
    title: "Statistics",
    description: "What the bot remembers about your music.",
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
    ],
  },
  {
    id: "webhooks",
    title: "Send events",
    description: "Your own programs hear about it when something happens on the server.",
    options: [
      {
        key: "exportWebhooks",
        label: "Send events",
        description: "Every chosen event goes to your address.",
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
        placeholder: "https://example.com/vectobeat",
      },
      {
        key: "webhookSecret",
        label: "Secret word",
        description: "Every message is signed with it, so you can check that it comes from us.",
        type: "text",
        minTier: "pro",
        maxLength: 120,
      },
      {
        key: "webhookEvents",
        label: "Which events",
        description: "Without a choice, all of them are sent.",
        type: "multiselect",
        options: [
          { value: "track_start", label: "Song starts" },
          { value: "queue_idle", label: "Queue is empty" },
          { value: "dj_override", label: "Song is skipped" },
          { value: "incident_created", label: "Something breaks" },
          { value: "billing_usage", label: "Plan and billing" },
        ],
        minTier: "pro",
      },
    ],
  },
  {
    id: "automation",
    title: "What runs by itself",
    description: "The bot tidies the queue and continues when it gets stuck.",
    options: [
      {
        key: "aiRecommendations",
        label: "Song suggestions",
        description: "When the queue is empty, the bot continues with songs that fit.",
        type: "boolean",
        minTier: "pro",
      },
      {
        key: "automationLevel",
        label: "Tidy up",
        description: "Double songs disappear from the queue.",
        type: "select",
        choices: [
          { value: "off", label: "Off" },
          { value: "smart", label: "Remove double songs", minTier: "pro" },
          { value: "full", label: "Also continue after a stop", minTier: "pro" },
        ],
      },
      {
        key: "automationWindow",
        label: "Only at certain times",
        description: "Outside these hours the bot leaves the queue alone.",
        type: "text",
        minTier: "pro",
        maxLength: 11,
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
        label: "Report problems",
        description: "Our team hears about it when music breaks off or the queue is full.",
        type: "boolean",
      },
      {
        key: "incidentEscalation",
        label: "Report outages",
        description: "We get a message when the playback fails.",
        type: "boolean",
        minTier: "enterprise",
      },
      {
        key: "compliancePack",
        label: "Records for audits",
        description: "More detailed logs and exports.",
        type: "boolean",
        minTier: "enterprise",
      },
    ],
  },
]

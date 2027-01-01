/** Options for sound, rights and the queue. */
import type { MembershipTier } from "@/lib/memberships"
import type { ServerFeatureOption, ServerFeatureGroup } from "./option"

const RIGHTS_CHOICES: ServerFeatureOption["choices"] = [
  { value: "auto", label: "DJ roles if there are any, otherwise everyone" },
  { value: "everyone", label: "Everyone" },
  { value: "vote", label: "The listeners vote" },
  { value: "dj", label: "Only DJs" },
]

/** Longest song of each plan in minutes, as the bot applies it. Null: no limit. */
export const PLAN_SONG_MINUTES: Record<MembershipTier, number | null> = { free: 10, starter: 12, pro: null, enterprise: null }

export const MUSIC_GROUPS: ServerFeatureGroup[] = [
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
]

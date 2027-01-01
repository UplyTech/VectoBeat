/** What the tests "bot-metrics-route" share. */
import { NextRequest } from "next/server"

export const buildRequest = (url: string, token?: string) =>
  new NextRequest(new Request(url, { headers: token ? { authorization: `Bearer ${token}` } : {} }))

const liveStatus = {
  guildCount: 2,
  guilds: [
    { id: "111", name: "Private Guild", memberCount: 42, icon: "https://cdn.example/icon.png" },
    { id: "222", name: "Other Guild", memberCount: 7, icon: null },
  ],
  playersDetail: [{ guildId: "111", isPlaying: true, track: "secret" }],
  players: 1,
  activePlayers: 1,
  listeners: 3,
  voiceConnections: 1,
  totalStreams: 99,
  uptimePercent: 99.5,
  latency: 41.2,
  shardsOnline: 1,
  shardsTotal: 1,
  incidents24h: 0,
  commands24h: 12,
  status: "online",
}

export const NUMERIC_FIELDS = [
  "guildCount",
  "activeListeners",
  "totalStreams",
  "uptimePercent",
  "avgResponseMs",
  "voiceConnections",
  "incidents24h",
  "commands24h",
  "shardsOnline",
  "shardsTotal",
]

export const baseDeps = {
  fetchHistory: async () => [],
  fetchLiveStatus: async () => liveStatus,
}

/** What the questions know. */
import type { WelcomeAnswers, WelcomeDraft } from "@/lib/welcome"

export type WelcomeInfo = {
  setup: {
    channels: Array<{ id: string; name: string; listeners: number }>
    homeChannelId: string | null
    roles: Array<{ id: string; name: string; colour: string }>
    djRoles: string[]
    volume: number
    autoplay: boolean
  }
  skipMode: string
  includes: { playlists: boolean; autoplay: boolean }
}

/** Which answers belong to which question. */
export const KEYS: Array<Array<keyof WelcomeAnswers>> = [["channelId"], ["skipMode", "djRoles"], ["volume"], ["mood"], ["autoplay"]]

export const CHANNEL_STEP = 0
export const SKIP_STEP = 1

/** Half of the change from one question to the next. Together it stays under 400 ms. */
export const SLIDE_MS = 150

export const SLEEVES: Record<string, string> = {
  party: "conic-gradient(from 210deg at 70% 30%, #ff6b3d, #ff8a1e, #ffc48a, #ff6b3d)",
  focus: "linear-gradient(160deg, #1d1147 0 45%, #8f5bff 45% 62%, #c9a7ff 62%)",
  chill: "radial-gradient(circle at 30% 75%, #ffb07a 0 22%, #6d3bd1 23% 52%, #22143f 53%)",
  gaming: "repeating-linear-gradient(135deg, #8f5bff 0 9px, #17131c 9px 18px)",
}

/** What is already set on the server. Shown as the answer until somebody picks another one. */
export const current = ({ setup, skipMode, includes }: WelcomeInfo): WelcomeAnswers => ({
  ...(setup.homeChannelId && setup.channels.some((channel) => channel.id === setup.homeChannelId) ? { channelId: setup.homeChannelId } : {}),
  ...(skipMode === "everyone" || skipMode === "vote" || skipMode === "dj" ? { skipMode } : {}),
  djRoles: setup.djRoles.filter((id) => setup.roles.some((role) => role.id === id)),
  volume: Math.min(100, setup.volume),
  ...(setup.autoplay && includes.autoplay ? { autoplay: true } : {}),
})

export type Props = {
  guildId: string
  info: WelcomeInfo
  draft: WelcomeDraft
  problem: { step: number; words: string } | null
  saving: boolean
  onFinish: (answers: WelcomeAnswers) => void
}

import { callGuildAction } from "../bot-status"
import { guildOfOverlay } from "./store"

/** What a stream shows: the song and nothing about the people on the server. */
export type OverlaySong = { title: string; author: string; cover: string | null; position: number; duration: number; paused: boolean }
const KEPT_MS = 2_000

type Deps = { guildOf?: typeof guildOfOverlay; call?: typeof callGuildAction; now?: () => number }

/** Several scenes of a stream ask at the same time, the bot is asked once in two seconds. */
export const createOverlayReader = ({ guildOf = guildOfOverlay, call = callGuildAction, now = Date.now }: Deps = {}) => {
  const kept = new Map<string, { until: number; answer: Promise<OverlaySong | null> }>()

  const read = async (guildId: string): Promise<OverlaySong | null> => {
    const { status, body } = await call(guildId, "state", {})
    /* eslint-disable-next-line @typescript-eslint/no-explicit-any -- the bot answers in the shape of PlayerState */
    const state = status === 200 ? (body.result as any) : null
    const song = state?.nowPlaying
    if (!song) return null
    const cover = typeof song.artworkUrl === "string" && song.artworkUrl.startsWith("https://") ? song.artworkUrl : null
    return { title: String(song.title), author: String(song.author ?? ""), cover, position: Number(state.position) || 0, duration: Number(song.duration) || 0, paused: Boolean(state.paused) }
  }

  return async (secret: string): Promise<{ status: number; body: Record<string, unknown> }> => {
    const guildId = await guildOf(secret)
    if (!guildId) return { status: 404, body: { error: "not_found" } }
    let entry = kept.get(guildId)
    if (!entry || entry.until < now()) {
      if (kept.size > 1000) kept.clear()
      entry = { until: now() + KEPT_MS, answer: read(guildId) }
      kept.set(guildId, entry)
    }
    return { status: 200, body: { song: await entry.answer } }
  }
}

export const readOverlay = createOverlayReader()

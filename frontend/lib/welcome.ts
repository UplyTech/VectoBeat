import type { Words } from "./i18n/translate"
import type { ServerFeatureSettings } from "./server-settings"

/** The five questions of /welcome. A missing key is a skipped question. */
export type WelcomeAnswers = {
  /** null: wherever people are */
  channelId?: string | null
  skipMode?: Exclude<ServerFeatureSettings["skipMode"], "auto">
  djRoles?: string[]
  volume?: number
  mood?: MoodId
  autoplay?: boolean
}
export type WelcomeDraft = { step: number; answers: WelcomeAnswers }

export const QUESTIONS = 5
export const STARTER_PLAYLIST = "start"

/** Search words, no titles: the bot looks for songs itself. The first one also becomes the /play command. */
export const MOODS = [
  { id: "party", name: { en: "Party", de: "Party" }, note: { en: "Loud, fast, everyone sings", de: "Laut, schnell, alle singen mit" }, searches: ["feel good dance pop", "disco funk party", "house party music", "dance hits"] },
  { id: "focus", name: { en: "Focus", de: "Konzentration" }, note: { en: "Quiet beats without lyrics", de: "Ruhige Beats ohne Gesang" }, searches: ["lofi study beat", "calm piano instrumental", "ambient instrumental", "soft electronic instrumental"] },
  { id: "chill", name: { en: "Chill", de: "Entspannt" }, note: { en: "For talking late at night", de: "Zum Reden bis spät nachts" }, searches: ["chill indie", "neo soul chill", "acoustic chill", "downtempo electronic"] },
  { id: "gaming", name: { en: "Gaming", de: "Gaming" }, note: { en: "Energy for the next round", de: "Energie für die nächste Runde" }, searches: ["electro gaming music", "drum and bass", "synthwave instrumental", "epic orchestral music"] },
] as const satisfies ReadonlyArray<{ id: string; name: Words; note: Words; searches: readonly string[] }>
export type MoodId = (typeof MOODS)[number]["id"]

export const searchesFor = (mood: MoodId) => MOODS.find((entry) => entry.id === mood)?.searches ?? []

/** Discord fills in the command when text in this form is pasted. */
export const playCommand = (mood?: MoodId) => (mood ? `/play query:${searchesFor(mood)[0]}` : "/play")

const isId = (value: unknown): value is string => typeof value === "string" && /^\d{1,20}$/.test(value)

/** Keeps only what is valid. Used for the draft in the browser and for the request on the server. */
export const cleanAnswers = (input: unknown): WelcomeAnswers => {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>
  const answers: WelcomeAnswers = {}
  if (raw.channelId === null || isId(raw.channelId)) answers.channelId = raw.channelId
  if (raw.skipMode === "everyone" || raw.skipMode === "vote") answers.skipMode = raw.skipMode
  const roles = Array.isArray(raw.djRoles) ? raw.djRoles.filter(isId).slice(0, 25) : []
  if (raw.skipMode === "dj" && roles.length) {
    answers.skipMode = "dj"
    answers.djRoles = roles
  }
  if (typeof raw.volume === "number" && Number.isFinite(raw.volume)) answers.volume = Math.min(100, Math.max(0, Math.round(raw.volume)))
  const mood = MOODS.find((entry) => entry.id === raw.mood)
  if (mood) answers.mood = mood.id
  if (typeof raw.autoplay === "boolean") answers.autoplay = raw.autoplay
  return answers
}

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">
const draftKey = (guildId: string) => `vectobeat_welcome_${guildId}`

export const readDraft = (store: Store, guildId: string): WelcomeDraft => {
  try {
    const saved = JSON.parse(store.getItem(draftKey(guildId)) ?? "{}")
    const step = Number.isInteger(saved?.step) ? Math.min(QUESTIONS - 1, Math.max(0, saved.step)) : 0
    return { step, answers: cleanAnswers(saved?.answers) }
  } catch {
    return { step: 0, answers: {} }
  }
}

export const writeDraft = (store: Store, guildId: string, draft: WelcomeDraft) => {
  try {
    store.setItem(draftKey(guildId), JSON.stringify(draft))
  } catch {
    // Storage blocked: the answers live until the page is closed.
  }
}

export const clearDraft = (store: Store, guildId: string) => {
  try {
    store.removeItem(draftKey(guildId))
  } catch {
    // Storage blocked: there is no draft either.
  }
}

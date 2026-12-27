import type { Words } from "../i18n/translate"

export const IDEA_STATES = ["open", "planned", "building", "done", "declined"] as const
export type IdeaState = (typeof IDEA_STATES)[number]
export const IDEA_WORDS: Record<IdeaState, Words> = {
  open: { en: "Open", de: "Offen" },
  planned: { en: "Planned", de: "Geplant" },
  building: { en: "Being built", de: "In Arbeit" },
  done: { en: "Done", de: "Fertig" },
  declined: { en: "Declined", de: "Abgelehnt" },
}

export type Idea = { id: string; title: string; body: string; status: IdeaState; reason: string | null; author: string | null; votes: number; voted: boolean; mine: boolean; waiting: boolean; at: string }

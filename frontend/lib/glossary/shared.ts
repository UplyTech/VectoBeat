/** What several files here share. */
import type { Words } from "@/lib/i18n/translate"

export type TermGroup = "discord" | "music" | "bot"
export type Term = { id: string; term: Words; short: Words; more?: Words; group: TermGroup; /** IDs of related terms */ see: string[]; /** A page of ours that goes deeper */ link?: string }

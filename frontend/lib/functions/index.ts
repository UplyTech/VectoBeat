import { BUILD } from "./build"
import { EVENINGS } from "./evenings"
import { LISTEN } from "./listen"
import { RULES } from "./rules"
import { TEAM } from "./team"
import type { FunctionGroup, FunctionPage } from "./types"
import type { Words } from "@/lib/i18n/translate"

export type { FunctionGroup, FunctionPage, Line } from "./types"

/** All pages under /features, in the order of menus and tiles. */
export const FUNCTIONS: FunctionPage[] = [...LISTEN, ...EVENINGS, ...RULES, ...TEAM, ...BUILD]

export const FUNCTION_GROUPS: Array<{ id: FunctionGroup; title: Words }> = [
  { id: "listen", title: { en: "Listening to music", de: "Musik hören" } },
  { id: "evenings", title: { en: "Evenings together", de: "Abende zusammen" } },
  { id: "rules", title: { en: "Who may do what", de: "Wer was darf" } },
  { id: "team", title: { en: "Running the server", de: "Den Server führen" } },
  { id: "build", title: { en: "Connect and build", de: "Verbinden und bauen" } },
]

export const findFunction = (slug: string) => FUNCTIONS.find((entry) => entry.slug === slug)

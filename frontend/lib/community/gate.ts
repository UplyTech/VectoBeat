import { RULES_VERSION } from "./rules"
import type { Viewer } from "./viewer"

/** What still stands between a person and writing. */
export type Gate = "guest" | "server" | "rules" | "open"

/** First step that a person still has to take before writing. */
export const gateOf = (viewer: Viewer | null): Gate => {
  if (!viewer) return "guest"
  if (!viewer.staff && !viewer.member.onServer) return "server"
  return viewer.member.rulesVersion < RULES_VERSION ? "rules" : "open"
}

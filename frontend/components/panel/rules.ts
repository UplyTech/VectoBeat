import type { MoodId } from "@/lib/welcome"

export type RuleWhen = "join" | "empty" | "time" | "game"
export type RuleThen = "greeting" | "playlist" | "quieter" | "mood"
export type Rule = {
  id?: string
  when: RuleWhen
  then: RuleThen
  enabled: boolean
  /** Clock times, only for `time`. `until` only for `quieter`. */
  at?: string
  until?: string
  /** Part of a name, empty for every game. */
  game?: string
  playlist?: string
  mood?: MoodId
  volume?: number
}
export type RuleBoard = { rules: Rule[]; playlists: string[]; timezone: string | null; /** Whether the bot may see that somebody starts a game. */ seesGames: boolean }

/** What makes sense together. The same table is in bot/src/services/rules_service.py. */
export const MATCHES: Record<RuleWhen, readonly RuleThen[]> = {
  join: ["greeting", "playlist", "mood"],
  empty: ["playlist", "mood"],
  time: ["quieter", "playlist", "mood"],
  game: ["mood", "playlist", "quieter"],
}
export const RULE_LIMIT = 20

/** Fills in what a rule still needs, and drops what no longer belongs to it. */
export const complete = (rule: Rule, playlists: string[]): Rule => {
  const then = MATCHES[rule.when].includes(rule.then) ? rule.then : MATCHES[rule.when].filter((entry) => entry !== "playlist" || playlists.length > 0)[0]
  return {
    ...(rule.id ? { id: rule.id } : {}),
    when: rule.when,
    then,
    enabled: rule.enabled,
    ...(rule.when === "time" ? { at: rule.at || "22:00" } : {}),
    ...(rule.when === "time" && then === "quieter" ? { until: rule.until || "07:00" } : {}),
    ...(rule.when === "game" ? { game: rule.game ?? "" } : {}),
    ...(then === "playlist" ? { playlist: rule.playlist ?? playlists[0] } : {}),
    ...(then === "mood" ? { mood: rule.mood ?? (rule.when === "game" ? "gaming" : "chill") } : {}),
    ...(then === "quieter" ? { volume: rule.volume ?? 40 } : {}),
  }
}

/** Whether everything the bot needs is there. */
export const isComplete = (rule: Rule) =>
  (rule.then !== "playlist" || Boolean(rule.playlist)) && (rule.when !== "time" || (Boolean(rule.at) && (rule.then !== "quieter" || (Boolean(rule.until) && rule.until !== rule.at))))

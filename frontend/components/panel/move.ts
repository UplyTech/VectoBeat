import type { MembershipTier } from "@/lib/memberships"
import type { ServerFeatureSettings } from "@/lib/server-settings"

/** What people were used to with their old bot. A missing answer changes nothing. */
export type Habits = {
  sign?: string
  messages?: "one" | "per_song"
  skip?: "everyone" | "vote" | "dj"
  stays?: boolean
}

/** Signs that music bots usually listen to. */
export const SIGNS = ["!", "?", ".", "-", "/"] as const
const SIGN = /^[^\s/@#]{1,5}$/

/** Settings that make VectoBeat behave as people are used to, without what already is like that or the plan does not include. */
export const suggest = (habits: Habits, now: ServerFeatureSettings, tier: MembershipTier): { changes: Partial<ServerFeatureSettings>; needsPlan: Array<"customPrefix" | "stayConnected"> } => {
  const wanted: Partial<ServerFeatureSettings> = {}
  // Slash commands always work, so whoever is used to "/" needs no sign.
  if (habits.sign === "/") wanted.prefixEnabled = false
  else if (habits.sign && SIGN.test(habits.sign)) Object.assign(wanted, { prefixEnabled: true, customPrefix: habits.sign })
  if (habits.messages) wanted.playerMessage = habits.messages
  if (habits.skip) wanted.skipMode = habits.skip
  if (habits.stays !== undefined) wanted.stayConnected = habits.stays

  const changes = Object.fromEntries(Object.entries(wanted).filter(([key, value]) => now[key as keyof ServerFeatureSettings] !== value)) as Partial<ServerFeatureSettings>
  const needsPlan = tier === "free" ? (["customPrefix", "stayConnected"] as const).filter((key) => key in changes && changes[key] !== false) : []
  for (const key of needsPlan) delete changes[key]
  return { changes, needsPlan }
}

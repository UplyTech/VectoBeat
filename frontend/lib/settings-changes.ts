import { SERVER_FEATURE_GROUPS, type ServerFeatureSettings } from "./server-settings"

export type SettingChange = { key: keyof ServerFeatureSettings; from?: unknown; to?: unknown }

const SECRET = new Set<keyof ServerFeatureSettings>(["webhookSecret"])

/** What differs between two versions of the settings. A secret is named without its value. */
export const changedSettings = (before: ServerFeatureSettings, after: ServerFeatureSettings): SettingChange[] =>
  SERVER_FEATURE_GROUPS.flatMap((group) => group.options)
    .map((option) => option.key)
    .filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]))
    .map((key) => (SECRET.has(key) ? { key } : { key, from: before[key], to: after[key] }))

export const settingsChangedEntry = (guildId: string, actor: { id: string; name?: string | null }, changes: SettingChange[]) => ({
  guildId,
  action: "settings_changed",
  category: "admin",
  metadata: { actorId: actor.id, actorName: actor.name ?? null, changes },
})

import { sanitizeSettingsForTier } from "@/app/api/bot/server-settings/route"
import { getGuildSubscriptionTier, getServerSettings, recordAutomationAction, updateServerSettings } from "./db"
import type { MembershipTier } from "./memberships"
import type { ServerFeatureSettings } from "./server-settings"
import { changedSettings, settingsChangedEntry } from "./settings-changes"

export type SaveDeps = { readSettings?: typeof getServerSettings; saveSettings?: typeof updateServerSettings; log?: typeof recordAutomationAction; fetchTier?: typeof getGuildSubscriptionTier }

/** The settings of a server with these updates, limited to what its plan allows. Saves nothing. */
export const settingsWith = async (guildId: string, updates?: Partial<ServerFeatureSettings>, tierOverride?: MembershipTier, { readSettings = getServerSettings, fetchTier = getGuildSubscriptionTier }: SaveDeps = {}) => {
  const [tier, current] = await Promise.all([tierOverride ?? fetchTier(guildId), readSettings(guildId)])
  return { tier, settings: sanitizeSettingsForTier({ ...current, ...(updates || {}) }, tier), before: sanitizeSettingsForTier(current, tier) }
}

/** Checks, saves and writes the change into the history of the server. */
export const saveGuildSettings = async (input: { guildId: string; actor: { id: string; name?: string | null }; updates: Partial<ServerFeatureSettings>; tier?: MembershipTier }, deps: SaveDeps = {}) => {
  const { guildId, actor } = input
  const { settings: checked, tier, before } = await settingsWith(guildId, input.updates, input.tier, deps)
  const settings = await (deps.saveSettings ?? updateServerSettings)(guildId, actor.id, checked)
  const changes = changedSettings(before, checked)
  if (changes.length) await (deps.log ?? recordAutomationAction)(settingsChangedEntry(guildId, actor, changes))
  return { tier, settings, changes }
}

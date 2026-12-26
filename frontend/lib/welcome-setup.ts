import type { NextRequest } from "next/server"
import { sanitizeSettingsForTier } from "@/app/api/bot/server-settings/route"
import { callGuildAction, notifySettingsChange } from "./bot-status"
import { verifyControlPanelGuildAccess } from "./control-panel-auth"
import { getGuildSubscriptionTier, getServerSettings, updateServerSettings } from "./db"
import type { MembershipTier } from "./memberships"
import { MUSIC_ACTIONS, tierCovers } from "./panel-music"
import { getPlanCapabilities } from "./plan-capabilities"
import type { ServerFeatureSettings } from "./server-settings"
import { emitServerSettingsUpdate } from "./server-settings-sync"
import { STARTER_PLAYLIST, cleanAnswers, searchesFor } from "./welcome"

type Deps = {
  verifyManager?: typeof verifyControlPanelGuildAccess
  fetchTier?: typeof getGuildSubscriptionTier
  call?: typeof callGuildAction
  readSettings?: typeof getServerSettings
  saveSettings?: typeof updateServerSettings
  announce?: (_guildId: string, _settings: ServerFeatureSettings, _tier: MembershipTier) => Promise<unknown>
}

type Result = { status: number; body: Record<string, unknown> }

const tellEveryone = (guildId: string, settings: ServerFeatureSettings, tier: MembershipTier) =>
  Promise.allSettled([emitServerSettingsUpdate(guildId, settings, tier), notifySettingsChange(guildId)])

export const planIncludes = (tier: MembershipTier) => ({
  playlists: tierCovers(tier, MUSIC_ACTIONS["playlist-save"]),
  autoplay: getPlanCapabilities(tier).serverSettings.aiRecommendations,
})

/** `info` loads what /welcome can offer, `save` writes all answers at once. Only for people who manage the server. */
export const createWelcomeHandlers = (deps: Deps = {}) => {
  const verifyManager = deps.verifyManager ?? verifyControlPanelGuildAccess
  const fetchTier = deps.fetchTier ?? getGuildSubscriptionTier
  const call = deps.call ?? callGuildAction
  const readSettings = deps.readSettings ?? getServerSettings
  const saveSettings = deps.saveSettings ?? updateServerSettings
  const announce = deps.announce ?? tellEveryone

  const open = async (request: NextRequest, input: unknown): Promise<{ refused: Result } | { guildId: string; discordId: string; tier: MembershipTier }> => {
    const { guildId, discordId } = (input && typeof input === "object" ? input : {}) as Record<string, unknown>
    if (typeof guildId !== "string" || !/^\d{1,20}$/.test(guildId) || typeof discordId !== "string") {
      return { refused: { status: 400, body: { error: "invalid_request" } } }
    }
    const access = await verifyManager(request, discordId, guildId)
    if (!access.ok) return { refused: { status: access.status, body: { error: access.code } } }
    return { guildId, discordId, tier: await fetchTier(guildId) }
  }

  const info = async (request: NextRequest, input: unknown): Promise<Result> => {
    const opened = await open(request, input)
    if ("refused" in opened) return opened.refused
    const answer = await call(opened.guildId, "setup", { actorId: opened.discordId })
    if (answer.status !== 200) return answer
    const { skipMode } = await readSettings(opened.guildId)
    return { status: 200, body: { setup: answer.body.result, skipMode, tier: opened.tier, includes: planIncludes(opened.tier) } }
  }

  const save = async (request: NextRequest, input: unknown): Promise<Result> => {
    const opened = await open(request, input)
    if ("refused" in opened) return opened.refused
    const { guildId, discordId, tier } = opened
    const { skipMode, mood, autoplay, ...answers } = cleanAnswers((input as Record<string, unknown>).answers)
    const includes = planIncludes(tier)

    const forBot: Record<string, unknown> = { ...answers }
    if (autoplay === false || (autoplay && includes.autoplay)) forBot.autoplay = autoplay
    if (mood && includes.playlists) forBot.playlist = { name: STARTER_PLAYLIST, queries: searchesFor(mood) }

    // The bot first: it alone knows whether the channel and the role still exist.
    let result: unknown = null
    if (Object.keys(forBot).length) {
      const answer = await call(guildId, "setup-save", { ...forBot, actorId: discordId })
      if (answer.status !== 200) return answer
      result = answer.body.result
    }

    const updates: Partial<ServerFeatureSettings> = {}
    if (skipMode) updates.skipMode = skipMode
    // The bot continues by itself only while song suggestions are switched on.
    if (forBot.autoplay) updates.aiRecommendations = true
    if (Object.keys(updates).length) {
      const allowed = sanitizeSettingsForTier({ ...(await readSettings(guildId)), ...updates }, tier)
      await announce(guildId, await saveSettings(guildId, discordId, allowed), tier)
    }
    return { status: 200, body: { ok: true, playlist: (result as { playlist?: unknown } | null)?.playlist ?? null } }
  }

  return { info, save }
}

export const welcomeHandlers = createWelcomeHandlers()

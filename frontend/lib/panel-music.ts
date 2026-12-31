import type { NextRequest } from "next/server"
import { verifyRequestForUser } from "./auth"
import { callGuildAction } from "./bot-status"
import { verifyControlPanelGuildAccess } from "./control-panel-auth"
import { getGuildSubscriptionTier } from "./db"
import type { MembershipTier } from "./memberships"
import { isTeamMember } from "./panel-team"
import { TIER_SEQUENCE } from "./server-settings"
import { searchesFor, type MoodId } from "./welcome"

/** Actions the bot offers for one server, with the plan each one needs. */
export const MUSIC_ACTIONS: Record<string, MembershipTier> = {
  state: "free",
  play: "free",
  pause: "free",
  resume: "free",
  skip: "free",
  stop: "free",
  volume: "free",
  seek: "free",
  loop: "free",
  shuffle: "free",
  remove: "free",
  move: "free",
  clear: "free",
  restore: "free",
  search: "free",
  mood: "free",
  lyrics: "free",
  sound: "free",
  channel: "free",
  label: "free",
  history: "free",
  dj: "free",
  "dj-set": "free",
  stats: "free",
  "me-stats": "free",
  "me-stats-set": "free",
  "me-stats-delete": "free",
  recap: "free",
  "recap-options": "free",
  playlists: "starter",
  playlist: "starter",
  "playlist-save": "starter",
  "playlist-load": "starter",
  "playlist-edit": "starter",
  "playlist-delete": "starter",
  "playlist-undo": "starter",
  "playlist-from-evening": "starter",
  "playlist-share": "starter",
  "playlist-import": "starter",
  "playlist-sources": "starter",
  schedule: "pro",
  "schedule-board": "pro",
  "schedule-save": "pro",
  "schedule-delete": "pro",
  "schedule-options": "pro",
  rules: "free",
  "rule-save": "starter",
  "rule-delete": "free",
}

/** Only people who manage the server may change these; team members may not. */
const MANAGER_ONLY = new Set(["dj-set", "label", "schedule-save", "schedule-delete", "schedule-options", "recap-options", "rule-save", "rule-delete"])

export const tierCovers = (tier: MembershipTier, needed: MembershipTier) => TIER_SEQUENCE.indexOf(tier) >= TIER_SEQUENCE.indexOf(needed)

type Deps = {
  verifyManager?: typeof verifyControlPanelGuildAccess
  verifyUser?: typeof verifyRequestForUser
  teamMember?: typeof isTeamMember
  fetchTier?: typeof getGuildSubscriptionTier
  call?: typeof callGuildAction
}

type Result = { status: number; body: Record<string, unknown> }

/** Checks sign-in, access to the server and the plan, then passes the action on to the bot. */
export const createMusicHandler = (deps: Deps = {}) => {
  const verifyManager = deps.verifyManager ?? verifyControlPanelGuildAccess
  const verifyUser = deps.verifyUser ?? verifyRequestForUser
  const teamMember = deps.teamMember ?? isTeamMember
  const fetchTier = deps.fetchTier ?? getGuildSubscriptionTier
  const call = deps.call ?? callGuildAction

  return async (request: NextRequest, input: unknown): Promise<Result> => {
    const { guildId, discordId, action, data } = (input && typeof input === "object" ? input : {}) as Record<string, unknown>
    if (typeof guildId !== "string" || !/^\d{1,20}$/.test(guildId) || typeof discordId !== "string" || typeof action !== "string") {
      return { status: 400, body: { error: "invalid_request" } }
    }
    if (!Object.hasOwn(MUSIC_ACTIONS, action)) return { status: 404, body: { error: "unknown_action" } }

    const manager = await verifyManager(request, discordId, guildId)
    // The bot holds team members to the rule for skipping.
    const role = manager.ok ? {} : { teamMember: true }
    if (!manager.ok) {
      if (manager.code !== "guild_not_accessible") return { status: manager.status, body: { error: manager.code } }
      const signedIn = await verifyUser(request, discordId)
      // Whoever has left the Discord server or was removed from it is out of the team as well.
      const onServer = signedIn.user?.guilds?.some((guild) => String(guild.id) === guildId)
      if (!signedIn.valid || !onServer || !(await teamMember(guildId, discordId))) return { status: 403, body: { error: "guild_not_accessible" } }
      if (MANAGER_ONLY.has(action)) return { status: 403, body: { error: "managers_only" } }
    }

    const tier = await fetchTier(guildId)
    if (!tierCovers(tier, MUSIC_ACTIONS[action])) return { status: 402, body: { error: "plan_required", plan: MUSIC_ACTIONS[action] } }

    const payload = data && typeof data === "object" ? { ...data } : {}
    if (action === "mood") {
      const queries = searchesFor((payload as { mood?: MoodId }).mood as MoodId)
      if (!queries.length) return { status: 400, body: { error: "invalid_mode" } }
      Object.assign(payload, { queries })
    }
    const answer = await call(guildId, action, { ...payload, ...role, actorId: discordId })
    return { status: answer.status, body: answer.body }
  }
}

export const handleMusicAction = createMusicHandler()

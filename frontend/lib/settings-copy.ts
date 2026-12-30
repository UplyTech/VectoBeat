import type { NextRequest } from "next/server"
import { sanitizeSettingsForTier } from "@/app/api/bot/server-settings/route"
import { notifySettingsChange } from "./bot-status"
import { verifyControlPanelGuildAccess } from "./control-panel-auth"
import { getGuildSubscriptionTier, getServerSettings, recordAutomationAction, updateServerSettings } from "./db"
import type { MembershipTier } from "./memberships"
import { TEAM_LIMIT, getTeam, saveTeam } from "./panel-team"
import { SERVER_FEATURE_GROUPS, type ServerFeatureSettings } from "./server-settings"
import { changedSettings, settingsChangedEntry, type SettingChange } from "./settings-changes"
import { emitServerSettingsUpdate } from "./server-settings-sync"

/** What can be copied, with the groups of settings behind it. Addresses, secrets and domains belong to one server. */
export const COPY_PARTS = { sound: ["streaming", "queue", "presence"], rights: ["rights", "queue", "filter"], look: ["branding", "messages"], automation: ["itself", "automation", "security"], team: [] } as const
export type CopyPart = keyof typeof COPY_PARTS
/** The limit per person is a rule, the length of the queue belongs to the sound. */
const RULES: ReadonlyArray<keyof ServerFeatureSettings> = ["maxSongMinutes", "songsPerPerson", "takeTurns"]

const keysOf = (part: CopyPart) =>
  SERVER_FEATURE_GROUPS.filter((group) => (COPY_PARTS[part] as readonly string[]).includes(group.id)).flatMap((group) =>
    group.options.map((option) => option.key).filter((key) => group.id !== "queue" || RULES.includes(key) === (part === "rights")),
  )

type Deps = {
  verifyManager?: typeof verifyControlPanelGuildAccess
  fetchTier?: typeof getGuildSubscriptionTier
  readSettings?: typeof getServerSettings
  saveSettings?: typeof updateServerSettings
  readTeam?: typeof getTeam
  saveTeam?: typeof saveTeam
  announce?: (_guildId: string, _settings: ServerFeatureSettings, _tier: MembershipTier) => Promise<unknown>
  log?: typeof recordAutomationAction
}
export type CopiedServer = { id: string; changes: Array<SettingChange & { limited?: boolean }>; team: number; before?: Partial<ServerFeatureSettings> }

const tellEveryone = (guildId: string, settings: ServerFeatureSettings, tier: MembershipTier) =>
  Promise.allSettled([emitServerSettingsUpdate(guildId, settings, tier), notifySettingsChange(guildId)])

/** Copies parts of the settings from one server to others. With `preview` it only says what would change. */
export const createCopyHandler = (deps: Deps = {}) => {
  const verifyManager = deps.verifyManager ?? verifyControlPanelGuildAccess
  const fetchTier = deps.fetchTier ?? getGuildSubscriptionTier
  const readSettings = deps.readSettings ?? getServerSettings
  const saveSettings = deps.saveSettings ?? updateServerSettings
  const readTeam = deps.readTeam ?? getTeam
  const storeTeam = deps.saveTeam ?? saveTeam
  const announce = deps.announce ?? tellEveryone
  const log = deps.log ?? recordAutomationAction

  return async (request: NextRequest, input: unknown): Promise<{ status: number; body: Record<string, unknown> }> => {
    const given = (input && typeof input === "object" ? input : {}) as Record<string, unknown>
    const { discordId, from, preview } = given
    const parts = Array.isArray(given.parts) ? (given.parts as CopyPart[]) : []
    const to = Array.isArray(given.to) ? [...new Set(given.to)] : []
    if (
      typeof discordId !== "string" || typeof from !== "string" || !parts.length || !parts.every((part) => typeof part === "string" && Object.hasOwn(COPY_PARTS, part)) ||
      !to.length || to.length > 50 || !to.every((id): id is string => typeof id === "string" && id !== from)
    ) return { status: 400, body: { error: "invalid_request" } }

    // Everything is checked before the first server is changed.
    let actorName: string | null = null
    for (const guildId of [from, ...to]) {
      const access = await verifyManager(request, discordId, guildId)
      if (!access.ok) return { status: access.status, body: { error: access.code, guildId } }
      actorName = access.user?.displayName ?? access.user?.username ?? null
    }

    const keys = [...new Set(parts.flatMap(keysOf))]
    const source = await readSettings(from)
    const wanted = Object.fromEntries(keys.map((key) => [key, source[key]])) as Partial<ServerFeatureSettings>
    // The older switch decides on servers where nobody has chosen yet.
    if (keys.includes("addMode")) wanted.collaborativeQueue = source.collaborativeQueue
    const team = parts.includes("team") ? await readTeam(from) : []

    const servers: CopiedServer[] = []
    for (const id of to) {
      const tier = await fetchTier(id)
      const before = sanitizeSettingsForTier(await readSettings(id), tier)
      const after = sanitizeSettingsForTier({ ...before, ...wanted }, tier)
      const changes = keys.flatMap((key): CopiedServer["changes"] => {
        const limited = JSON.stringify(after[key]) !== JSON.stringify(source[key])
        return JSON.stringify(before[key]) !== JSON.stringify(after[key]) || limited ? [{ key, from: before[key], to: after[key], ...(limited ? { limited } : {}) }] : []
      })
      const present = team.length ? await readTeam(id) : []
      const missing = team.filter((entry) => !present.some((other) => other.discordId === entry.discordId)).slice(0, Math.max(0, TEAM_LIMIT - present.length))
      const real = changedSettings(before, after)
      const server: CopiedServer = { id, changes, team: missing.length }
      if (!preview) {
        if (real.length) {
          await announce(id, await saveSettings(id, discordId, after), tier)
          await log(settingsChangedEntry(id, { id: discordId, name: actorName }, real))
        }
        if (missing.length) await storeTeam(id, discordId, [...present, ...missing])
        server.before = Object.fromEntries(real.map(({ key }) => [key, before[key]]))
      }
      servers.push(server)
    }
    return { status: 200, body: { servers } }
  }
}

export const copySettings = createCopyHandler()

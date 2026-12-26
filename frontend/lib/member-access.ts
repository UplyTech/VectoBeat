import type { NextRequest } from "next/server"
import { verifyRequestForUser } from "./auth"
import { callGuildAction } from "./bot-status"
import { getServerSettings } from "./db"

/** What the page for members (/s/<server>) may ask the bot for, with the fields that are passed on. */
const MEMBER_ACTIONS: Record<string, string[]> = { state: [], request: ["query"], vote: ["id"] }

type Deps = {
  verifyUser?: typeof verifyRequestForUser
  readSettings?: typeof getServerSettings
  call?: typeof callGuildAction
  limit?: (_key: string) => Promise<boolean>
}

// Loaded on the first request, because the module opens a connection to Redis.
const withinLimit = async (key: string) => (await import("./rate-limit")).apiRateLimiter.consume(key).then(() => true, () => false)

/** Checks sign-in, membership of the Discord server and what the owner allows. The bot checks the last two again. */
export const createMemberHandler = (deps: Deps = {}) => {
  const verifyUser = deps.verifyUser ?? verifyRequestForUser
  const readSettings = deps.readSettings ?? getServerSettings
  const call = deps.call ?? callGuildAction
  const limit = deps.limit ?? withinLimit

  return async (request: NextRequest, input: unknown): Promise<{ status: number; body: Record<string, unknown> }> => {
    const { guildId, discordId, action, data } = (input && typeof input === "object" ? input : {}) as Record<string, unknown>
    if (typeof guildId !== "string" || !/^\d{1,20}$/.test(guildId) || typeof discordId !== "string" || typeof action !== "string") {
      return { status: 400, body: { error: "invalid_request" } }
    }
    if (!Object.hasOwn(MEMBER_ACTIONS, action)) return { status: 404, body: { error: "unknown_action" } }

    const auth = await verifyUser(request, discordId)
    if (!auth.valid) return { status: 401, body: { error: "unauthorized" } }
    if (!(await limit(`member:${discordId}`))) return { status: 429, body: { error: "too_many_requests" } }
    if (!auth.user?.guilds?.some((guild) => String(guild.id) === guildId)) return { status: 403, body: { error: "not_a_member" } }

    const { memberAccess } = await readSettings(guildId)
    if (memberAccess !== "look" && memberAccess !== "take_part") return { status: 403, body: { error: "members_off" } }
    if (action !== "state" && memberAccess !== "take_part") return { status: 403, body: { error: "members_look_only" } }

    const given = (data && typeof data === "object" ? data : {}) as Record<string, unknown>
    const fields = Object.fromEntries(MEMBER_ACTIONS[action].filter((key) => typeof given[key] === "string").map((key) => [key, given[key]]))
    const answer = await call(guildId, `member-${action}`, { ...fields, actorId: discordId })
    return { status: answer.status, body: answer.body }
  }
}

export const handleMemberAction = createMemberHandler()

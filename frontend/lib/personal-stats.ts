import type { NextRequest } from "next/server"
import { verifyRequestForUser } from "./auth"
import { callGuildAction } from "./bot-status"

/** What the bot keeps under somebody's ID. It is off until the person switches it on. */
export type PersonalStats = { on: boolean; since: string | null; songs: number; servers: Array<{ name: string | null; songs: number }> }

export type PersonalAuto = { greeting: { title: string; start: number; seconds: number } | null; games: boolean; seesGames: boolean }

const STEPS = {
  show: { action: "me-stats", data: {} },
  on: { action: "me-stats-set", data: { on: true } },
  off: { action: "me-stats-set", data: { on: false } },
  delete: { action: "me-stats-delete", data: {} },
  // The own greeting, and whether the bot may react when a game starts (bot/src/services/rules_service.py).
  auto: { action: "me-auto", data: {} },
  "games-on": { action: "me-auto-set", data: { games: true } },
  "games-off": { action: "me-auto-set", data: { games: false } },
  "greeting-off": { action: "me-auto-set", data: { greeting: false } },
} as const

type Deps = { verifyUser?: typeof verifyRequestForUser; call?: typeof callGuildAction }

/** The choice belongs to the person and not to a server, so being signed in is enough. */
export const createPersonalStatsHandler = (deps: Deps = {}) => {
  const verifyUser = deps.verifyUser ?? verifyRequestForUser
  const call = deps.call ?? callGuildAction
  return async (request: NextRequest, input: unknown): Promise<{ status: number; body: Record<string, unknown> }> => {
    const { discordId, step } = (input && typeof input === "object" ? input : {}) as Record<string, unknown>
    if (typeof discordId !== "string" || !/^\d{1,20}$/.test(discordId) || typeof step !== "string" || !Object.hasOwn(STEPS, step)) {
      return { status: 400, body: { error: "invalid_request" } }
    }
    if (!(await verifyUser(request, discordId)).valid) return { status: 401, body: { error: "unauthorized" } }
    const { action, data } = STEPS[step as keyof typeof STEPS]
    return call("0", action, { ...data, actorId: discordId })
  }
}

export const handlePersonalStats = createPersonalStatsHandler()

/** For the data export, like readMusicStats. */
export const readPersonalAuto = async (discordId: string, call: typeof callGuildAction = callGuildAction): Promise<PersonalAuto | null> => {
  const { status, body } = await call("0", STEPS.auto.action, { actorId: discordId })
  return status === 200 ? ((body.result as PersonalAuto | undefined) ?? null) : null
}

/** For a deleted account: the counts, the greeting and the ID in the song histories go as well. */
export const forgetMusicStats = async (discordId: string, call: typeof callGuildAction = callGuildAction) =>
  (await call("0", STEPS.delete.action, { actorId: discordId })).status === 200

/** For the data export. Null means that the bot could not be reached, which is not the same as nothing stored. */
export const readMusicStats = async (discordId: string, call: typeof callGuildAction = callGuildAction): Promise<PersonalStats | null> => {
  const { status, body } = await call("0", STEPS.show.action, { actorId: discordId })
  return status === 200 ? ((body.result as PersonalStats | undefined) ?? null) : null
}

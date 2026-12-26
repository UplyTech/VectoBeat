import { createHash, randomBytes, timingSafeEqual } from "node:crypto"
import type { NextRequest } from "next/server"
import { verifyRequestForUser } from "./auth"
import { verifyControlPanelGuildAccess } from "./control-panel-auth"
import { TEAM_LIMIT, getTeam, getTeamInvite, isDiscordId, saveTeam, saveTeamInvite, type TeamInvite } from "./panel-team"

export const INVITE_HOURS = 24

type Deps = {
  now?: () => number
  verifyManager?: typeof verifyControlPanelGuildAccess
  verifyUser?: typeof verifyRequestForUser
  readInvite?: (_guildId: string) => Promise<TeamInvite | null>
  saveInvite?: typeof saveTeamInvite
  readTeam?: typeof getTeam
  saveTeam?: typeof saveTeam
}
type Result = { status: number; body: Record<string, unknown> }

const hashOf = (code: string) => createHash("sha256").update(code).digest("hex")
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))
const refuse = (status: number, error: string): Result => ({ status, body: { error } })

/** A link into the team of a server. The newest one counts, for 24 hours. */
export const createInviteHandlers = (deps: Deps = {}) => {
  const now = deps.now ?? Date.now
  const verifyManager = deps.verifyManager ?? verifyControlPanelGuildAccess
  const verifyUser = deps.verifyUser ?? verifyRequestForUser
  const readInvite = deps.readInvite ?? getTeamInvite
  const saveInvite = deps.saveInvite ?? saveTeamInvite
  const readTeam = deps.readTeam ?? getTeam
  const save = deps.saveTeam ?? saveTeam

  const fields = (input: unknown) => {
    const given = (input && typeof input === "object" ? input : {}) as Record<string, unknown>
    return { guildId: String(given.guildId ?? ""), discordId: String(given.discordId ?? ""), code: String(given.code ?? "") }
  }

  const create = async (request: NextRequest, input: unknown): Promise<Result> => {
    const { guildId, discordId } = fields(input)
    const access = await verifyManager(request, discordId, guildId)
    if (!access.ok) return refuse(access.status, access.code)
    const code = randomBytes(18).toString("base64url")
    const expiresAt = new Date(now() + INVITE_HOURS * 3_600_000).toISOString()
    await saveInvite(guildId, discordId, { hash: hashOf(code), expiresAt })
    return { status: 200, body: { code, expiresAt } }
  }

  const join = async (request: NextRequest, input: unknown): Promise<Result> => {
    const { guildId, discordId, code } = fields(input)
    const auth = await verifyUser(request, discordId)
    if (!auth.valid || !isDiscordId(discordId)) return refuse(401, "unauthorized")
    const invite = await readInvite(guildId)
    if (!invite || Date.parse(invite.expiresAt) < now() || !same(invite.hash, hashOf(code))) return refuse(410, "invite_over")
    if (!auth.user?.guilds?.some((guild) => String(guild.id) === guildId)) return refuse(403, "not_a_member")
    const team = await readTeam(guildId)
    if (!team.some((entry) => entry.discordId === discordId)) {
      if (team.length >= TEAM_LIMIT) return refuse(409, "team_full")
      const name = String(auth.user.displayName || auth.user.username || "").slice(0, 40)
      await save(guildId, discordId, [...team, { discordId, name, addedAt: new Date(now()).toISOString() }])
    }
    return { status: 200, body: { ok: true, guildId } }
  }

  return { create, join }
}

export const teamInvite = createInviteHandlers()

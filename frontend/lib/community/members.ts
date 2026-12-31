import crypto from "crypto"
import { callGuildAction } from "../bot-status"
import { getStoredUserProfile, getUserRole } from "../db"
import { changed } from "../site-cache"
import { may } from "../team/roles"
import { CommunityError, community, type Db } from "./core"
import { errand } from "./outbox"
import { RULES_VERSION } from "./rules"
import { settingsEnv } from "../settings"

export type Member = {
  discordId: string
  rulesVersion: number
  helper: boolean
  onServer: boolean
  roles: string[]
  checkedAt: Date | null
  discordReplies: "name" | "anonymous" | "none" | null
  profileChoiceAt: Date | null
  worldRanking: boolean
  achievementMessages: boolean
  mailReplies: Date | null
  mailIdeas: Date | null
  mailToken: string | null
}

const NOBODY = { rulesVersion: 0, helper: false, onServer: false, roles: [], checkedAt: null, discordReplies: null, profileChoiceAt: null, worldRanking: false, achievementMessages: true, mailReplies: null, mailIdeas: null, mailToken: null }

const fill = (discordId: string, row: Partial<Member> | null): Member => ({ ...NOBODY, ...(row ?? {}), discordId, roles: Array.isArray(row?.roles) ? row.roles : [] })

export const getMember = async (discordId: string, db: Db = community()): Promise<Member> => fill(discordId, await db.communityMember.findUnique({ where: { discordId } }))

export const saveMember = async (discordId: string, data: Partial<Omit<Member, "discordId">> & { rulesAcceptedAt?: Date }, db: Db = community()): Promise<Member> =>
  fill(discordId, await db.communityMember.upsert({ where: { discordId }, update: data, create: { discordId, ...data } }))

/** ID of our own Discord server. Without it nobody but the team can write. */
export const homeGuildId = (env: Record<string, string | undefined> = settingsEnv()) => env.COMMUNITY_GUILD_ID?.trim() || ""

const FRESH_MS = 10 * 60_000
type Deps = { call?: typeof callGuildAction; loadProfile?: (_id: string) => Promise<{ guilds?: Array<{ id: string }> } | null>; home?: string; now?: Date }

/**
 * Is the person on our Discord server right now? The bot answers. While it is away, the last answer
 * counts, and without one the server list from the sign-in.
 */
export const checkMembership = async (discordId: string, db: Db = community(), deps: Deps = {}): Promise<Member> => {
  const now = deps.now ?? new Date()
  const member = await getMember(discordId, db)
  if (member.onServer && member.checkedAt && now.getTime() - member.checkedAt.getTime() < FRESH_MS) return member
  const home = deps.home ?? homeGuildId()
  if (!home) return member
  const { status, body } = await (deps.call ?? callGuildAction)(home, "home-member", { actorId: discordId })
  const result = body.result as { member?: unknown; roles?: unknown } | undefined
  if (status === 200 && result) {
    const roles = Array.isArray(result.roles) ? result.roles.filter((role): role is string => typeof role === "string").slice(0, 20) : []
    // Roles stand next to the name in the forum.
    if (roles.join() !== member.roles.join()) changed("forum")
    return saveMember(discordId, { onServer: result.member === true, roles, checkedAt: now }, db)
  }
  if (member.checkedAt) return member
  const profile = await (deps.loadProfile ?? getStoredUserProfile)(discordId).catch(() => null)
  return { ...member, onServer: Boolean(profile?.guilds?.some((guild) => guild.id === home)) }
}

export type Rights = { member: Member; staff: boolean; helper: boolean; role: string }

/** Team and helpers moderate. Helpers may mark answers and check texts, nothing else. */
export const rightsOf = async (discordId: string, db: Db = community(), readRole: typeof getUserRole = getUserRole): Promise<Rights> => {
  const [member, role] = await Promise.all([getMember(discordId, db), readRole(discordId)])
  const staff = may(role, "forum", "change")
  return { member, staff, helper: staff || member.helper, role }
}

/** Refuses with a code for the page if the person may not write yet. */
export const mayWrite = async (discordId: string, db: Db = community(), deps: Deps & { readRole?: typeof getUserRole } = {}): Promise<Rights> => {
  const rights = await rightsOf(discordId, db, deps.readRole)
  if (!rights.staff) {
    const member = await checkMembership(discordId, db, deps)
    if (!member.onServer) throw new CommunityError(member.checkedAt || (deps.home ?? homeGuildId()) ? "not_on_our_server" : "writing_not_ready", 403)
    rights.member = member
  }
  if (rights.member.rulesVersion < RULES_VERSION) throw new CommunityError("rules_first", 403)
  return rights
}

export const acceptRules = (discordId: string, db: Db = community()) => saveMember(discordId, { rulesVersion: RULES_VERSION, rulesAcceptedAt: new Date() }, db)

export const setHelper = async (discordId: string, on: boolean, db: Db = community()) => {
  await saveMember(discordId, { helper: on }, db)
  changed("forum")
  await errand({ kind: "role", userId: discordId, role: "helper", on }, db)
}

/** The token for the unsubscribe link, made with the first consent. */
export const setMails = async (discordId: string, choice: { replies?: boolean; ideas?: boolean }, db: Db = community(), now = new Date()) => {
  const member = await getMember(discordId, db)
  return saveMember(discordId, {
    ...(choice.replies === undefined ? {} : { mailReplies: choice.replies ? (member.mailReplies ?? now) : null }),
    ...(choice.ideas === undefined ? {} : { mailIdeas: choice.ideas ? (member.mailIdeas ?? now) : null }),
    ...(member.mailToken ? {} : { mailToken: crypto.randomBytes(24).toString("base64url") }),
  }, db)
}

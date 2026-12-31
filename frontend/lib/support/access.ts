import { callGuildAction } from "../bot-status"
import { community, CommunityError, type Db } from "../community/core"
import { errand } from "../community/outbox"
import { getGuildSubscriptionTier, getServerSettings } from "../db"
import { SERVER_FEATURE_GROUPS } from "../server-settings"
import { audited, auditTeam, type TeamActor } from "../team/audit"

/**
 * Looking into the panel of a server: the team asks, somebody who runs the server says yes for a
 * while, and every look is written down where they can read it. Looking only, nothing can be changed.
 */
type Deps = { db?: Db; call?: typeof callGuildAction; settings?: typeof getServerSettings; tier?: typeof getGuildSubscriptionTier }
export const ACCESS_HOURS = [1, 24, 72] as const
/** What a request that nobody answers is worth after this time: nothing. */
const ASK_DAYS = 7
const DAY_MS = 86_400_000

const running = (row: Db, now = Date.now()) => row.state === "allowed" && row.endsAt && +new Date(row.endsAt) > now
const waiting = (row: Db, now = Date.now()) => row.state === "waiting" && now - +new Date(row.createdAt) < ASK_DAYS * DAY_MS
const rowsOf = (guildId: string, db: Db): Promise<Db[]> => db.supportAccess.findMany({ where: { guildId }, orderBy: { createdAt: "desc" }, take: 50 })
const wantsNone = (rows: Db[]) => rows.some((row) => row.state === "never")

export type AccessState = "none" | "waiting" | "allowed" | "never"

/** For the ticket: where it stands and until when. */
export const accessFor = async (guildId: string, { db = community() }: Deps = {}): Promise<{ state: AccessState; until: string | null }> => {
  const rows = await rowsOf(guildId, db)
  const open = rows.find((row) => running(row))
  if (open) return { state: "allowed", until: new Date(open.endsAt).toISOString() }
  return { state: wantsNone(rows) ? "never" : rows.some((row) => waiting(row, Date.now())) ? "waiting" : "none", until: null }
}

export const askAccess = async (input: { actor: TeamActor; ticketId: unknown }, { db = community() }: Deps = {}) => {
  const ticket: Db | null = typeof input.ticketId === "string" ? await db.contactMessage.findUnique({ where: { id: input.ticketId } }) : null
  if (!ticket?.guildId) throw new CommunityError("not_found", 404)
  const { state } = await accessFor(ticket.guildId, { db })
  if (state === "never") throw new CommunityError("does_not_want", 409)
  if (state !== "none") throw new CommunityError("already_asked", 409)
  await audited({ actor: input.actor, area: "tickets", action: "ask_access", target: ticket.id }, async () => {
    await db.supportAccess.create({ data: { guildId: ticket.guildId, guildName: ticket.guildName, ticketId: ticket.id, askedBy: input.actor.discordId, askedName: input.actor.name?.slice(0, 100) ?? null } })
    if (ticket.discordId) await errand({ kind: "support-note", note: "access", userId: ticket.discordId, server: ticket.guildName ?? "", path: `/control-panel?guild=${ticket.guildId}&view=help` }, db)
  }, db as never)
}

/** For the people who run the server: requests, what is open, and who has looked when. */
export const stateOfAccess = async (guildId: string, { db = community() }: Deps = {}) => {
  const rows = await rowsOf(guildId, db)
  const looks: Db[] = rows.length ? await db.teamAudit.findMany({ where: { action: "view_panel", target: guildId }, orderBy: { createdAt: "desc" }, take: 20 }) : []
  return {
    never: wantsNone(rows),
    requests: rows.filter((row) => waiting(row)).map((row) => ({ id: row.id as string, name: (row.askedName as string | null) ?? "VectoBeat", at: new Date(row.createdAt).toISOString() })),
    open: rows.filter((row) => running(row)).map((row) => ({ id: row.id as string, until: new Date(row.endsAt).toISOString() })),
    looks: looks.map((entry) => ({ name: (entry.actorName as string | null) ?? "VectoBeat", at: new Date(entry.createdAt ?? Date.now()).toISOString() })),
  }
}
export type AccessView = Awaited<ReturnType<typeof stateOfAccess>>

/** Yes for some hours, no, over, never ask, ask again. The route has checked that the person runs this server. */
export const decideAccess = async (input: { discordId: string; guildId: string; id?: unknown; step: unknown; hours?: unknown }, { db = community() }: Deps = {}) => {
  const now = new Date()
  const decided = { decidedBy: input.discordId, decidedAt: now }
  if (input.step === "never") {
    await db.supportAccess.updateMany({ where: { guildId: input.guildId, state: { in: ["waiting", "allowed"] } }, data: { ...decided, state: "ended", endsAt: now } })
    await db.supportAccess.create({ data: { guildId: input.guildId, askedBy: input.discordId, ...decided, state: "never" } })
    return
  }
  if (input.step === "ask_again") {
    await db.supportAccess.updateMany({ where: { guildId: input.guildId, state: "never" }, data: { ...decided, state: "ended" } })
    return
  }
  const row: Db | null = typeof input.id === "string" ? await db.supportAccess.findUnique({ where: { id: input.id } }) : null
  if (!row || row.guildId !== input.guildId) throw new CommunityError("not_found", 404)
  const data =
    input.step === "allow" && waiting(row)
      ? { state: "allowed", endsAt: new Date(now.getTime() + hoursOf(input.hours) * 3_600_000) }
      : input.step === "decline" && waiting(row)
        ? { state: "declined" }
        : input.step === "end" && running(row)
          ? { state: "ended", endsAt: now }
          : null
  if (!data) throw new CommunityError("nothing_to_change", 409)
  await db.supportAccess.update({ where: { id: row.id }, data: { ...decided, ...data } })
}
const hoursOf = (value: unknown) => {
  const hours = ACCESS_HOURS.find((entry) => entry === Number(value))
  if (!hours) throw new CommunityError("unknown_time")
  return hours
}

/** Addresses and secrets of other services stay out, also while a look is allowed. */
export const HIDDEN_SETTINGS = new Set<string>(["webhookEndpoint", "webhookSecret"])

/** What the team sees. The look is written down before anything is read. */
export const panelOf = async (input: { actor: TeamActor; guildId: string }, { db = community(), call = callGuildAction, settings = getServerSettings, tier = getGuildSubscriptionTier }: Deps = {}) => {
  const open = (await rowsOf(input.guildId, db)).find((row) => running(row))
  if (!open) throw new CommunityError("not_allowed_yet", 403)
  await auditTeam(input.actor, "tickets", "view_panel", input.guildId, undefined, db as never)
  const [values, plan, state, rights] = await Promise.all([settings(input.guildId), tier(input.guildId), call(input.guildId, "state", {}), call(input.guildId, "dj", {})])
  const player = state.status === 200 ? (state.body.result as Db) : null
  const djs = rights.status === 200 ? (rights.body.result as Db) : null
  return {
    server: (open.guildName as string | null) ?? input.guildId,
    until: new Date(open.endsAt).toISOString(),
    tier: plan,
    settings: SERVER_FEATURE_GROUPS.map((group) => ({
      title: group.title,
      options: group.options.filter((option) => !HIDDEN_SETTINGS.has(option.key)).map((option) => {
        const value = (values as unknown as Row)[option.key]
        const choice = option.choices?.find((entry) => entry.value === value)
        return { label: option.label, value: choice ? choice.label : typeof value === "boolean" || typeof value === "number" ? value : value == null || value === "" ? null : Array.isArray(value) ? value.join(", ") || null : String(value) }
      }),
    })),
    player: player && {
      connected: Boolean(player.connected),
      paused: Boolean(player.paused),
      volume: Number(player.volume) || 0,
      loop: String(player.loop ?? "off"),
      playing: player.nowPlaying?.title ? String(player.nowPlaying.title) : null,
      queue: Number(player.queueLength ?? player.queue?.length) || 0,
      channels: ((player.channels ?? []) as Row[]).slice(0, 50).map((channel) => ({ name: String(channel.name), listeners: Number(channel.listeners) || 0, here: channel.id === player.channelId })),
    },
    djRoles: ((djs?.roles ?? []) as Row[]).filter((role) => (djs?.selected ?? []).includes(role.id)).map((role) => String(role.name)),
  }
}
type Row = Record<string, unknown>
export type PanelLook = Awaited<ReturnType<typeof panelOf>>

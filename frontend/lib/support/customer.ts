import { callGuildAction } from "../bot-status"
import { clean, community, CommunityError, isDiscordId, type Db } from "../community/core"
import { may } from "../team/roles"
import { tellUplytech } from "../uplytech/events"
import { TOPIC_WORDS, type Topic } from "./questions"

/**
 * Support from the side of the person who asks: from the chat in the Control Panel and from
 * Discord. Both end in the same table as mail and form (lib/team/tickets.ts).
 */
type Deps = { db?: Db; call?: typeof callGuildAction }
const WAYS = ["chat", "discord"] as const
const LONGEST = 4000
const OPEN_AT_ONCE = 5
const OPEN = ["open", "waiting"]

const number = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? Math.round(value) : null)

/** How the bot is doing on a server. Which song plays and who listens is left out, support does not need it. */
export const botStateOf = async (guildId: string, call: typeof callGuildAction = callGuildAction) => {
  const answer = await call(guildId, "state", {})
  const state = answer.status === 200 ? (answer.body.result as Db | null) : null
  if (!state) return { reachable: answer.body.error !== "bot_unreachable", connected: false, ...(answer.body.error === "bot_not_on_server" ? { missing: true } : {}) }
  return {
    reachable: true,
    connected: Boolean(state.connected),
    playing: Boolean(state.nowPlaying),
    paused: Boolean(state.paused),
    volume: number(state.volume),
    queue: number(state.queueLength),
    listeners: Array.isArray(state.listeners) ? state.listeners.length : number(state.listeners),
  }
}
export type BotState = Awaited<ReturnType<typeof botStateOf>>

export type NewTicket = { discordId: string; name: string; source: unknown; topic?: unknown; message: unknown; guild?: { id: string; name: string } | null; withState?: boolean }

export const openTicket = async (input: NewTicket, { db = community(), call }: Deps = {}) => {
  const source = WAYS.find((way) => way === input.source)
  if (!source) throw new CommunityError("unknown_way")
  if (!isDiscordId(input.discordId)) throw new CommunityError("invalid_person")
  const message = clean(input.message, LONGEST)
  if (!message) throw new CommunityError("empty")
  if ((await db.contactMessage.count({ where: { discordId: input.discordId, status: { in: OPEN } } })) >= OPEN_AT_ONCE) throw new CommunityError("too_many_tickets", 429)
  const topic: Topic = Object.hasOwn(TOPIC_WORDS, String(input.topic)) ? (input.topic as Topic) : "other"
  const guild = input.guild && isDiscordId(input.guild.id) ? { id: input.guild.id, name: clean(input.guild.name, 120) || input.guild.id } : null
  const name = clean(input.name, 100) || input.discordId
  const contact: Db | null = await db.userContact.findUnique({ where: { discordId: input.discordId } })
  const now = new Date()
  const ticket: Db = await db.contactMessage.create({
    data: {
      name,
      // Without an address the answer comes through Discord or stands in the chat.
      email: String(contact?.email ?? "").trim().toLowerCase(),
      // "Billing" also decides how long a ticket is kept, see lib/retention.ts.
      topic: topic === "plan" ? "Billing" : TOPIC_WORDS[topic].en,
      subject: message.split("\n")[0].slice(0, 120),
      message,
      priority: "normal",
      status: "open",
      source,
      discordId: input.discordId,
      ...(guild ? { guildId: guild.id, guildName: guild.name } : {}),
      ...(guild && input.withState === true ? { botState: await botStateOf(guild.id, call) } : {}),
      createdAt: now,
      updatedAt: now,
    },
  })
  await db.contactMessageThread.create({ data: { ticketId: ticket.id, authorId: input.discordId, authorName: name, role: "member", body: message, createdAt: now } })
  await tellUplytech("ticket.created", { ticket_id: ticket.id, source, priority: "normal" })
  return { id: ticket.id as string }
}

const ownTicket = async (id: unknown, discordId: string, db: Db): Promise<Db> => {
  const ticket: Db | null = typeof id === "string" && isDiscordId(discordId) ? await db.contactMessage.findUnique({ where: { id } }) : null
  if (!ticket || ticket.discordId !== discordId) throw new CommunityError("not_found", 404)
  return ticket
}

export const answerInTicket = async (input: { discordId: string; name: string; id: unknown; message: unknown }, { db = community() }: Deps = {}) => {
  const ticket = await ownTicket(input.id, input.discordId, db)
  const body = clean(input.message, LONGEST)
  if (!body) throw new CommunityError("empty")
  const now = new Date()
  await db.contactMessageThread.create({ data: { ticketId: ticket.id, authorId: input.discordId, authorName: clean(input.name, 100) || ticket.name, role: "member", body, createdAt: now } })
  await db.contactMessage.update({ where: { id: ticket.id }, data: { updatedAt: now, ...(OPEN.includes(ticket.status) ? {} : { status: "open" }) } })
}

/** The latest conversations of a person from chat and Discord, each with its messages. Notes of the team are not part of it. */
export const myTickets = async (discordId: string, { db = community() }: Deps = {}) => {
  const rows: Db[] = await db.contactMessage.findMany({ where: { discordId }, orderBy: { updatedAt: "desc" }, take: 10 })
  const entries: Db[] = rows.length ? await db.contactMessageThread.findMany({ where: { ticketId: { in: rows.map((row) => row.id) } }, orderBy: { createdAt: "asc" } }) : []
  return rows.map((row) => ({
    id: row.id as string,
    subject: (row.subject as string | null) ?? "",
    open: OPEN.includes(row.status),
    at: new Date(row.updatedAt).toISOString(),
    messages: entries
      .filter((entry) => entry.ticketId === row.id)
      .map((entry) => ({ id: entry.id as string, team: may(entry.role, "tickets", "change"), name: (entry.authorName as string | null) ?? "", body: entry.body as string, at: new Date(entry.createdAt).toISOString() })),
  }))
}
export type MyTicket = Awaited<ReturnType<typeof myTickets>>[number]

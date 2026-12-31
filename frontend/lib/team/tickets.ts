import type { Prisma } from "@prisma/client"
import { errand } from "@/lib/community/outbox"
import { ACTIVE_SUBSCRIPTION_STATUSES, getUserRole, setUserRole } from "@/lib/db"
import { recipientLanguage } from "@/lib/email-language"
import { sendTicketEventEmail, sendTicketReplyEmail } from "@/lib/email-notifications"
import { supportAnswered } from "@/lib/push/messages"
import { getPrismaClient } from "@/lib/prisma"
import type { BotState } from "@/lib/support/customer"
import { TICKET_STATUS_OPTIONS } from "@/lib/ticket-status"
import type { UiLanguage } from "@/lib/ui-language-detect"
import { logError } from "@/lib/utils/error-handling"
import { audited, type TeamActor } from "./audit"
import { cleanText, TeamError } from "./errors"
import { safeFileName } from "./files"
import { messageHash, supportAddress, ticketMessageId } from "./mail-thread"
import { isTeamRole, may } from "./roles"

 
export type Db = Record<string, any>

export const teamDb = (): Db => {
  const client = getPrismaClient()
  if (!client) throw new TeamError(503, "no_database")
  return client as unknown as Db
}

/** Every way in ends in the same list. */
export const TICKET_SOURCES = ["desk", "form", "mail", "discord", "chat"] as const
export type TicketSource = (typeof TICKET_SOURCES)[number]
export type TicketRow = {
  id: string
  subject: string | null
  name: string
  status: string
  priority: string
  topic: string | null
  source: TicketSource
  assignedTo: string | null
  assignedName: string | null
  createdAt: string
  updatedAt: string
  /** The last word came from the customer. */
  waiting: boolean
  /** The person or their server has a paid plan. The price list promises that they are answered first. */
  paid: boolean
}

const OPEN = ["open", "waiting"]
const PAGE = 30
const LONGEST = 10_000
/** Who answers for us. The role is stored with every message. */
const fromTeam = (role: unknown) => may(role, "tickets", "change")

const sourceOf = (row: Db, hasThread: boolean): TicketSource => TICKET_SOURCES.find((source) => source === row.source) ?? (hasThread ? "desk" : "form")

const rowOf = (row: Db, last: Db | undefined, paid = false): TicketRow => ({
  id: row.id,
  subject: row.subject,
  name: row.name,
  status: row.status,
  priority: row.priority,
  topic: row.topic,
  source: sourceOf(row, Boolean(last)),
  assignedTo: row.assignedTo ?? null,
  assignedName: row.assignedName ?? null,
  createdAt: new Date(row.createdAt).toISOString(),
  updatedAt: new Date(row.updatedAt).toISOString(),
  waiting: OPEN.includes(row.status) && (last ? !fromTeam(last.role) : !row.response),
  paid,
})

/** Tickets whose person or server has a plan that is running and is not Free. */
const paidOnes = async (rows: Db[], db: Db): Promise<Set<string>> => {
  const [people, guilds] = (["discordId", "guildId"] as const).map((key) => [...new Set(rows.map((row) => row[key] as string | null).filter(Boolean))] as string[])
  if (!people.length && !guilds.length) return new Set()
  const plans: Db[] = await db.subscription.findMany({ where: { status: { in: [...ACTIVE_SUBSCRIPTION_STATUSES] }, NOT: { tier: "free" }, OR: [{ discordId: { in: people } }, { guildId: { in: guilds } }] }, select: { discordId: true, guildId: true } })
  const [who, where] = [new Set(plans.map((plan) => plan.discordId)), new Set(plans.map((plan) => plan.guildId))]
  return new Set(rows.filter((row) => who.has(row.discordId) || where.has(row.guildId)).map((row) => row.id as string))
}

/** What waits for us comes first, then what is urgent, then paid plans, and the longest wait on top. */
const place = (row: TicketRow) => (row.waiting ? 0 : 8) + (row.priority === "urgent" ? 0 : row.priority === "low" ? 4 : row.paid ? 1 : 2)
const inLine = (one: TicketRow, other: TicketRow) => place(one) - place(other) || one.updatedAt.localeCompare(other.updatedAt)
/** So many open tickets are put in line. More than that would be a problem of its own. */
const LINE = 500

export type TicketFilter = { status?: string | null; q?: string | null; who?: string | null; page?: number }

export const listTickets = async (filter: TicketFilter, me: string, db: Db = teamDb()) => {
  const where: Prisma.ContactMessageWhereInput[] = []
  if (filter.status === "done") where.push({ NOT: { status: { in: OPEN } } })
  else if (filter.status !== "all") where.push({ status: { in: OPEN } })
  if (filter.who === "me") where.push({ assignedTo: me })
  if (filter.who === "nobody") where.push({ assignedTo: null })
  const q = cleanText(filter.q, 100)
  if (q) where.push({ OR: [{ id: q }, { subject: { contains: q } }, { name: { contains: q } }, { email: { contains: q } }, { message: { contains: q } }] })
  const page = Math.max(0, Math.min(1000, Math.floor(filter.page ?? 0) || 0))
  const open = filter.status !== "done" && filter.status !== "all"
  const [rows, total] = await Promise.all([
    db.contactMessage.findMany({ where: { AND: where }, orderBy: { updatedAt: "desc" }, ...(open ? { take: LINE } : { skip: page * PAGE, take: PAGE }) }) as Promise<Db[]>,
    db.contactMessage.count({ where: { AND: where } }) as Promise<number>,
  ])
  const [last, paid] = await Promise.all([lastEntries(rows.map((row) => row.id), db), paidOnes(rows, db)])
  const tickets = rows.map((row) => rowOf(row, last.get(row.id), paid.has(row.id)))
  return { tickets: open ? tickets.sort(inLine).slice(page * PAGE, (page + 1) * PAGE) : tickets, total, pages: Math.max(1, Math.ceil(total / PAGE)), page }
}

const lastEntries = async (ids: string[], db: Db) => {
  const entries: Db[] = ids.length ? await db.contactMessageThread.findMany({ where: { ticketId: { in: ids } }, orderBy: { createdAt: "asc" }, select: { ticketId: true, role: true, createdAt: true } }) : []
  return new Map(entries.map((entry) => [entry.ticketId as string, entry]))
}

/** Open tickets in which the customer had the last word. */
export const countWaiting = async (db: Db = teamDb()) => {
  const rows: Db[] = await db.contactMessage.findMany({ where: { status: { in: OPEN } }, select: { id: true, status: true, response: true, createdAt: true, updatedAt: true }, take: 1000 })
  const last = await lastEntries(rows.map((row) => row.id), db)
  return rows.filter((row) => rowOf(row, last.get(row.id)).waiting).length
}

const load = async (id: string, db: Db) => {
  const ticket: Db | null = await db.contactMessage.findUnique({ where: { id } })
  if (!ticket) throw new TeamError(404, "not_found")
  return ticket
}

/** The Discord account behind a ticket: whoever wrote it signed in, otherwise the account with this address. */
const customerId = async (ticket: Db, entries: Db[], db: Db): Promise<{ id: string; sure: boolean } | null> => {
  if (ticket.discordId) return { id: ticket.discordId, sure: true }
  const own = entries.find((entry) => entry.authorId && !fromTeam(entry.role))?.authorId
  if (own) return { id: own, sure: true }
  const contact = await db.userContact.findFirst({ where: { email: String(ticket.email).toLowerCase() } })
  return contact ? { id: contact.discordId, sure: false } : null
}

export const readTicket = async (id: string, db: Db = teamDb()) => {
  const ticket = await load(id, db)
  const [entries, notes, mails, issues]: [Db[], Db[], Db[], Db[]] = await Promise.all([
    db.contactMessageThread.findMany({ where: { ticketId: id }, orderBy: { createdAt: "asc" } }),
    db.ticketNote.findMany({ where: { ticketId: id }, orderBy: { createdAt: "asc" } }),
    db.supportMail.findMany({ where: { ticketId: id }, orderBy: { receivedAt: "asc" }, select: { id: true, direction: true, subject: true, receivedAt: true, files: { select: { id: true, name: true, size: true, refused: true } } } }),
    db.teamIssueLink.findMany({ where: { kind: "ticket", ref: id } }),
  ])
  const who = await customerId(ticket, entries, db)
  const [profile, preference, plans, others]: [Db | null, Db | null, Db[], number] = await Promise.all([
    who ? db.userProfile.findUnique({ where: { discordId: who.id }, select: { discordId: true, username: true, displayName: true, avatarUrl: true, guildCount: true, lastSeen: true } }) : null,
    who ? db.userPreference.findUnique({ where: { discordId: who.id }, select: { preferredLanguage: true } }) : null,
    who ? db.subscription.findMany({ where: { discordId: who.id }, orderBy: { createdAt: "desc" }, take: 20 }) : [],
    db.contactMessage.count({ where: { ...(ticket.email ? { email: ticket.email } : { discordId: ticket.discordId ?? "-" }), NOT: { id } } }),
  ])
  // Tickets of the support desk store their first message twice.
  const first = entries[0]
  const origin = first && first.body.trim() === ticket.message.trim() ? [] : [{ id: "first", authorName: ticket.name, role: "member", body: ticket.message, attachments: null, createdAt: ticket.createdAt }]
  const answered = ticket.response && !entries.some((entry) => entry.body.trim() === ticket.response.trim()) ? [{ id: "answer", authorName: null, role: "support", body: ticket.response, attachments: null, createdAt: ticket.respondedAt ?? ticket.updatedAt }] : []
  return {
    ticket: { ...rowOf(ticket, entries.at(-1)), email: ticket.email as string, company: (ticket.company as string | null) ?? null, guild: ticket.guildId ? { id: ticket.guildId as string, name: (ticket.guildName ?? ticket.guildId) as string } : null, botState: (ticket.botState as BotState | null) ?? null },
    messages: [...origin, ...entries, ...answered]
      .sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt))
      .map((entry) => ({
        id: entry.id as string,
        name: (entry.authorName as string | null) ?? null,
        team: fromTeam(entry.role),
        body: entry.body as string,
        at: new Date(entry.createdAt).toISOString(),
        files: Array.isArray(entry.attachments) ? entry.attachments.map((file: Db, index: number) => ({ index, name: String(file.name ?? "Datei"), size: Number(file.size) || 0 })) : [],
      })),
    notes: notes.map((note) => ({ id: note.id as string, name: (note.authorName as string | null) ?? null, body: note.body as string, at: new Date(note.createdAt).toISOString() })),
    mails: mails.map((mail) => ({ id: mail.id as string, out: mail.direction === "out", subject: (mail.subject as string | null) ?? null, at: new Date(mail.receivedAt).toISOString(), files: (mail.files ?? []) as Array<{ id: string; name: string; size: number; refused: string | null }> })),
    issues: issues.map((link) => link.issue as number),
    customer: {
      id: who?.id ?? null,
      sure: who?.sure ?? false,
      name: profile?.displayName ?? profile?.username ?? null,
      username: profile?.username ?? null,
      servers: profile?.guildCount ?? null,
      lastSeen: profile?.lastSeen ? new Date(profile.lastSeen).toISOString() : null,
      language: preference?.preferredLanguage || null,
      plans: plans.map((plan) => ({ id: plan.id as string, server: (plan.guildName ?? plan.guildId) as string, tier: plan.tier as string, status: plan.status as string, until: new Date(plan.currentPeriodEnd).toISOString() })),
      others,
    },
  }
}
export type TicketDetail = Awaited<ReturnType<typeof readTicket>>

export type TicketDeps = {
  db?: Db
  reply?: typeof sendTicketReplyEmail
  event?: typeof sendTicketEventEmail
  language?: (_who: { email: string }) => Promise<UiLanguage>
  roleOf?: typeof getUserRole
  giveRole?: typeof setUserRole
}

const STATUS = new Set<string>(TICKET_STATUS_OPTIONS.map((option) => option.value))
const isPartner = (ticket: Db) => /partner/i.test(`${ticket.topic ?? ""} ${ticket.subject ?? ""}`) || ticket.status === "waiting"

const setStatus = async (ticket: Db, status: string, deps: Required<Pick<TicketDeps, "db" | "roleOf" | "giveRole">>) => {
  const becomesPartner = status === "accepted" && ticket.status !== "accepted" && isPartner(ticket)
  await deps.db.contactMessage.update({ where: { id: ticket.id }, data: { status, updatedAt: new Date() } })
  if (!becomesPartner) return
  const entries: Db[] = await deps.db.contactMessageThread.findMany({ where: { ticketId: ticket.id }, orderBy: { createdAt: "asc" } })
  const person = entries.find((entry) => entry.authorId && !fromTeam(entry.role))?.authorId
  if (person && !isTeamRole(await deps.roleOf(person))) await deps.giveRole(person, "partner")
}

/** Answers a ticket. The answer goes into the conversation and out by mail, as one thread with the mails before. */
export const answerTicket = async (input: { actor: TeamActor; role: string; id: string; text: unknown; status?: unknown }, deps: TicketDeps = {}) => {
  const db = deps.db ?? teamDb()
  const text = cleanText(input.text, LONGEST)
  if (!text) throw new TeamError(400, "empty")
  const status = typeof input.status === "string" && input.status ? input.status : null
  if (status && !STATUS.has(status)) throw new TeamError(400, "unknown_status")
  const ticket = await load(input.id, db)
  return audited({ actor: input.actor, area: "tickets", action: "answer_ticket", target: ticket.id, details: status ? { status } : undefined }, async () => {
    const now = new Date()
    const entry: Db = await db.contactMessageThread.create({ data: { ticketId: ticket.id, authorId: input.actor.discordId, authorName: input.actor.name ?? null, role: input.role, body: text, createdAt: now } })
    await db.contactMessage.update({ where: { id: ticket.id }, data: { response: text, respondedBy: input.actor.discordId, respondedAt: now, updatedAt: now } })
    void supportAnswered(ticket.id, { db }).catch((error) => logError("[VectoBeat] Push message about an answer failed:", error))
    if (status && status !== ticket.status) await setStatus(ticket, status, { db, roleOf: deps.roleOf ?? getUserRole, giveRole: deps.giveRole ?? setUserRole })

    // The answer goes back the way the question came.
    const onDiscord = ticket.source === "discord" && Boolean(ticket.discordId)
    if (onDiscord) await errand({ kind: "support-answer", entryId: entry.id }, db)
    if (!ticket.email) return { delivered: onDiscord || ticket.source === "chat" }

    const before: Db[] = await db.supportMail.findMany({ where: { ticketId: ticket.id }, orderBy: { receivedAt: "asc" } })
    const heard = before.filter((mail) => mail.direction === "in").at(-1)
    const messageId = ticketMessageId(ticket.id)
    const references = before.slice(-15).map((mail) => mail.messageId as string)
    const entries: Db[] = await db.contactMessageThread.findMany({ where: { ticketId: ticket.id } })
    const { subject, delivered } = await (deps.reply ?? sendTicketReplyEmail)({
      to: ticket.email,
      name: ticket.name,
      subject: heard?.subject || ticket.subject,
      text,
      // Only tickets from the support desk can be opened there.
      hasDesk: entries.some((entry) => entry.authorId && !fromTeam(entry.role)),
      thread: { messageId, inReplyTo: heard?.messageId ?? references.at(-1) ?? null, references },
      language: await (deps.language ?? recipientLanguage)({ email: ticket.email }),
    })
    if (delivered) {
      await db.supportMail.create({
        data: { direction: "out", messageHash: messageHash(messageId), messageId, references: references.join(" ") || null, ticketId: ticket.id, fromName: input.actor.name ?? null, fromAddress: supportAddress() ?? "", toAddress: ticket.email, subject: subject.slice(0, 500), text, status: "done", receivedAt: now },
      })
    }
    return { delivered: delivered || onDiscord || ticket.source === "chat" }
  }, db as never)
}

export type TicketChange = { assign?: unknown; status?: unknown; priority?: unknown; note?: unknown }

/** Everything about a ticket apart from the answer. One change per call. */
export const changeTicket = async (input: { actor: TeamActor; id: string } & TicketChange, deps: TicketDeps = {}) => {
  const db = deps.db ?? teamDb()
  const ticket = await load(input.id, db)
  const log = <R>(action: string, details: Record<string, string> | undefined, work: () => Promise<R>) => audited({ actor: input.actor, area: "tickets", action, target: ticket.id, details }, work, db as never)

  if (input.note !== undefined) {
    const body = cleanText(input.note, 4000)
    if (!body) throw new TeamError(400, "empty")
    return log("add_note", undefined, () => db.ticketNote.create({ data: { ticketId: ticket.id, authorId: input.actor.discordId, authorName: input.actor.name ?? null, body } }).then(() => undefined))
  }
  if (input.assign !== undefined) {
    const person = input.assign === null || input.assign === "" ? null : input.assign
    if (person !== null) {
      const known: Db | null = typeof person === "string" ? await db.userRole.findUnique({ where: { discordId: person } }) : null
      if (!known || !may(known.role, "tickets", "change")) throw new TeamError(400, "not_in_team")
    }
    const profile: Db | null = person ? await db.userProfile.findUnique({ where: { discordId: person } }) : null
    const name = person === input.actor.discordId ? (input.actor.name ?? null) : (profile?.displayName ?? profile?.username ?? null)
    return log(person ? "assign_ticket" : "release_ticket", person ? { person: String(person) } : undefined, () =>
      db.contactMessage.update({ where: { id: ticket.id }, data: { assignedTo: person, assignedName: name?.slice(0, 100) ?? null } }).then(() => undefined))
  }
  if (input.priority !== undefined) {
    if (typeof input.priority !== "string" || !["low", "normal", "urgent"].includes(input.priority)) throw new TeamError(400, "unknown_priority")
    const priority = input.priority
    return log("ticket_priority", { priority }, () => db.contactMessage.update({ where: { id: ticket.id }, data: { priority } }).then(() => undefined))
  }
  if (typeof input.status === "string" && STATUS.has(input.status)) {
    const status = input.status
    if (status === ticket.status) return
    return log("ticket_status", { status }, async () => {
      await setStatus(ticket, status, { db, roleOf: deps.roleOf ?? getUserRole, giveRole: deps.giveRole ?? setUserRole })
      // Tidying away into the archive is nothing the customer has to read about.
      if (status === "archived" || !ticket.email) return
      await (deps.event ?? sendTicketEventEmail)({ to: ticket.email, customerName: ticket.name, ticketId: ticket.id, subject: ticket.subject, status, event: "status", language: await (deps.language ?? recipientLanguage)({ email: ticket.email }) })
    })
  }
  throw new TeamError(400, "nothing_to_change")
}

/** Files of the support desk are stored with the message, as base64. */
export const readTicketFile = async (entryId: string, index: number, db: Db = teamDb()) => {
  const entry: Db | null = await db.contactMessageThread.findUnique({ where: { id: entryId } })
  const file = Array.isArray(entry?.attachments) ? entry.attachments[index] : null
  if (typeof file?.content !== "string") throw new TeamError(404, "not_found")
  return { name: safeFileName(String(file.name ?? "file")), content: new Uint8Array(Buffer.from(file.content, "base64")) }
}

/** People who can take a ticket. */
export const ticketPeople = async (db: Db = teamDb()) => {
  const roles: Db[] = await db.userRole.findMany({ where: { role: { in: ["admin", "operator", "support"] } } })
  const profiles: Db[] = await db.userProfile.findMany({ where: { discordId: { in: roles.map((row) => row.discordId) } }, select: { discordId: true, username: true, displayName: true } })
  return roles.map((row) => {
    const profile = profiles.find((entry) => entry.discordId === row.discordId)
    return { id: row.discordId as string, name: (profile?.displayName ?? profile?.username ?? row.discordId) as string }
  })
}

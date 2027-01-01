import type { Prisma } from "@prisma/client"
import type { BotState } from "@/lib/support/customer"
import { cleanText, TeamError } from "./errors"
import { safeFileName } from "./files"
import { teamDb, OPEN, LINE, PAGE, paidOnes, rowOf, inLine, fromTeam, type Db } from "./tickets-rows"
import { load, customerId } from "./tickets-writing"

export { teamDb, TICKET_SOURCES } from "./tickets-rows"
export type { Db, TicketSource, TicketRow } from "./tickets-rows"
export { answerTicket, changeTicket } from "./tickets-writing"
export type { TicketDeps, TicketChange } from "./tickets-writing"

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

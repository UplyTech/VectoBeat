/** Answers and changes. */
import { errand } from "@/lib/community/outbox"
import { getUserRole, setUserRole } from "@/lib/db"
import { recipientLanguage } from "@/lib/email-language"
import { sendTicketEventEmail, sendTicketReplyEmail } from "@/lib/email-notifications"
import { supportAnswered } from "@/lib/push/messages"
import { TICKET_STATUS_OPTIONS } from "@/lib/ticket-status"
import type { UiLanguage } from "@/lib/ui-language-detect"
import { logError } from "@/lib/utils/error-handling"
import { audited, type TeamActor } from "./audit"
import { cleanText, TeamError } from "./errors"
import { messageHash, supportAddress, ticketMessageId } from "./mail-thread"
import { isTeamRole, may } from "./roles"
import { fromTeam, teamDb, LONGEST, type Db } from "./tickets-rows"

export const load = async (id: string, db: Db) => {
  const ticket: Db | null = await db.contactMessage.findUnique({ where: { id } })
  if (!ticket) throw new TeamError(404, "not_found")
  return ticket
}

/** The Discord account behind a ticket: whoever wrote it signed in, otherwise the account with this address. */
export const customerId = async (ticket: Db, entries: Db[], db: Db): Promise<{ id: string; sure: boolean } | null> => {
  if (ticket.discordId) return { id: ticket.discordId, sure: true }
  const own = entries.find((entry) => entry.authorId && !fromTeam(entry.role))?.authorId
  if (own) return { id: own, sure: true }
  const contact = await db.userContact.findFirst({ where: { email: String(ticket.email).toLowerCase() } })
  return contact ? { id: contact.discordId, sure: false } : null
}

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

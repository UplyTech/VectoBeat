import { tellUplytech } from "@/lib/uplytech/events"
import { audited, type TeamActor } from "./audit"
import { cleanText, TeamError } from "./errors"
import { safeFileName } from "./files"
import { ticketFromMessageId, withoutQuote } from "./mail-thread"
import { answerTicket, teamDb, type Db, type TicketDeps } from "./tickets"
import { cleanMailHtml } from "./mailbox-store"

export { mailboxSetup, MAIL_LIMITS } from "./mailbox-setup"
export { cleanMailHtml, storeMail } from "./mailbox-store"
export { connectTo, syncMailbox, startMailboxSync } from "./mailbox-sync"
export type { MailClient } from "./mailbox-sync"

const BOXES = { new: { direction: "in", status: "new" }, done: { direction: "in", status: "done" }, spam: { direction: "in", status: "spam" }, sent: { direction: "out" } } as const
export type MailBox = keyof typeof BOXES
const PAGE = 30

export const listMails = async ({ box, q, page = 0 }: { box?: string | null; q?: string | null; page?: number }, db: Db = teamDb()) => {
  const search = cleanText(q, 100)
  const chosen: Record<string, string> = Object.hasOwn(BOXES, box ?? "") ? BOXES[box as MailBox] : BOXES.new
  const where = { AND: [chosen, ...(search ? [{ OR: [{ subject: { contains: search } }, { fromAddress: { contains: search } }, { fromName: { contains: search } }, { text: { contains: search } }] }] : [])] }
  const number = Math.max(0, Math.min(1000, Math.floor(page) || 0))
  const [rows, total]: [Db[], number] = await Promise.all([
    db.supportMail.findMany({ where, orderBy: { receivedAt: "desc" }, skip: number * PAGE, take: PAGE, select: { id: true, direction: true, fromName: true, fromAddress: true, toAddress: true, subject: true, text: true, ticketId: true, automatic: true, status: true, receivedAt: true } }),
    db.supportMail.count({ where }),
  ])
  return {
    mails: rows.map(({ text, ...mail }) => ({ ...mail, start: String(text).replace(/\s+/g, " ").slice(0, 140) })) as unknown as Array<{ id: string; direction: "in" | "out"; fromName: string | null; fromAddress: string; toAddress: string | null; subject: string | null; ticketId: string | null; automatic: boolean; status: string; receivedAt: string; start: string }>,
    total,
    page: number,
    pages: Math.max(1, Math.ceil(total / PAGE)),
  }
}

const loadMail = async (id: string, db: Db): Promise<Db> => {
  const mail: Db | null = await db.supportMail.findUnique({ where: { id } })
  if (!mail) throw new TeamError(404, "not_found")
  return mail
}

export const readMail = async (id: string, db: Db = teamDb()) => {
  const mail = await loadMail(id, db)
  const files: Db[] = await db.supportMailFile.findMany({ where: { mailId: id }, select: { id: true, name: true, size: true, refused: true } })
  const hint = mail.ticketId ? null : await foreignTicket(mail, db)
  return {
    id: mail.id as string,
    out: mail.direction === "out",
    fromName: (mail.fromName as string | null) ?? null,
    fromAddress: mail.fromAddress as string,
    toAddress: (mail.toAddress as string | null) ?? null,
    subject: (mail.subject as string | null) ?? null,
    text: mail.text as string,
    // Cleaned once more, in case the rules have become stricter since it was stored.
    html: mail.html ? cleanMailHtml(mail.html) : null,
    status: mail.status as string,
    automatic: Boolean(mail.automatic),
    ticketId: (mail.ticketId as string | null) ?? null,
    /** The mail answers a ticket, but from an address the ticket does not know. */
    belongsTo: hint,
    at: new Date(mail.receivedAt).toISOString(),
    files: files.map((file) => ({ id: file.id as string, name: file.name as string, size: file.size as number, refused: (file.refused as string | null) ?? null })),
  }
}

export type MailDetail = Awaited<ReturnType<typeof readMail>>

const foreignTicket = async (mail: Db, db: Db) => {
  const id = String(mail.references ?? "").split(" ").map(ticketFromMessageId).find(Boolean)
  return id && (await db.contactMessage.findUnique({ where: { id } })) ? id : null
}

const makeTicket = async (mail: Db, db: Db): Promise<string> => {
  if (mail.ticketId) return mail.ticketId
  if (mail.direction !== "in" || !mail.fromAddress) throw new TeamError(400, "no_sender")
  const name = mail.fromName || String(mail.fromAddress).split("@")[0]
  const body = withoutQuote(mail.text) || mail.subject || "…"
  const ticket: Db = await db.contactMessage.create({
    data: { name, email: mail.fromAddress, subject: mail.subject?.slice(0, 190) || null, message: body, topic: "E-Mail", priority: "normal", status: "open", source: "mail", createdAt: mail.receivedAt, updatedAt: new Date() },
  })
  await db.contactMessageThread.create({ data: { ticketId: ticket.id, authorId: null, authorName: name, role: "member", body, createdAt: mail.receivedAt } })
  await db.supportMail.update({ where: { id: mail.id }, data: { ticketId: ticket.id, status: "done" } })
  await tellUplytech("ticket.created", { ticket_id: ticket.id, source: "mail", priority: "normal" })
  return ticket.id
}

/** Tidy away, bring back, turn into a ticket. */
export const changeMail = async (input: { actor: TeamActor; id: string; step: unknown }, db: Db = teamDb()): Promise<{ ticketId?: string }> => {
  const mail = await loadMail(input.id, db)
  const log = <R>(action: string, work: () => Promise<R>) => audited({ actor: input.actor, area: "mail", action, target: mail.id }, work, db as never)
  if (input.step === "ticket") return log("mail_to_ticket", async () => ({ ticketId: await makeTicket(mail, db) }))
  if (input.step === "done" || input.step === "spam" || input.step === "new") {
    const status = input.step
    return log(`mail_${status}`, async () => {
      await db.supportMail.update({ where: { id: mail.id }, data: { status } })
      return {}
    })
  }
  throw new TeamError(400, "nothing_to_change")
}

/** An answer to a mail makes a ticket of it first, so that everything after it lands in one conversation. */
export const answerMail = async (input: { actor: TeamActor; role: string; id: string; text: unknown; status?: unknown }, deps: TicketDeps = {}) => {
  const db = deps.db ?? teamDb()
  if (!cleanText(input.text, 10)) throw new TeamError(400, "empty")
  const mail = await loadMail(input.id, db)
  const ticketId = mail.ticketId ?? (await audited({ actor: input.actor, area: "mail", action: "mail_to_ticket", target: mail.id }, () => makeTicket(mail, db), db as never))
  return { ticketId, ...(await answerTicket({ ...input, id: ticketId }, { ...deps, db })) }
}

export const readMailFile = async (id: string, db: Db = teamDb()) => {
  const file: Db | null = await db.supportMailFile.findUnique({ where: { id } })
  if (!file?.content) throw new TeamError(404, "not_found")
  return { name: safeFileName(file.name), content: new Uint8Array(file.content) }
}

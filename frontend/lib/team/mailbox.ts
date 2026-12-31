import DOMPurify from "isomorphic-dompurify"
import type { ParsedMail } from "mailparser"
import { tellUplytech } from "@/lib/uplytech/events"
import { logError } from "@/lib/utils/error-handling"
import { audited, type TeamActor } from "./audit"
import { cleanText, TeamError } from "./errors"
import { extensionOf, FILE_TYPES, refuseFile, safeFileName } from "./files"
import { messageHash, supportAddress, ticketFromMessageId, withoutQuote } from "./mail-thread"
import { answerTicket, teamDb, type Db, type TicketDeps } from "./tickets"
import { settingsEnv } from "@/lib/settings"

/** The support mailbox: fetched by IMAP, stored, never changed there. */
const NAMES = ["SUPPORT_IMAP_HOST", "SUPPORT_IMAP_USER", "SUPPORT_IMAP_PASSWORD"] as const

export const mailboxSetup = (env: Record<string, string | undefined> = settingsEnv()) => {
  const missing = NAMES.filter((name) => !env[name]?.trim())
  if (missing.length) return { ready: false as const, missing: [...missing] }
  const port = Number(env.SUPPORT_IMAP_PORT) || 993
  return { ready: true as const, host: env.SUPPORT_IMAP_HOST!.trim(), port, secure: port !== 143, user: env.SUPPORT_IMAP_USER!.trim(), password: env.SUPPORT_IMAP_PASSWORD! }
}

export const MAIL_LIMITS = { mailBytes: 25 * 1024 * 1024, files: 10, htmlLength: 500_000, textLength: 200_000, perRun: 50, firstDays: 30 }

const TAGS = ["p", "br", "div", "span", "b", "strong", "i", "em", "u", "s", "ul", "ol", "li", "blockquote", "pre", "code", "h1", "h2", "h3", "h4", "hr", "a", "table", "thead", "tbody", "tr", "td", "th"]

/** Text and links of a mail. No pictures, styles, forms, scripts or anything that calls another server. */
export const cleanMailHtml = (html: string) => {
  const openOutside = (node: Element) => {
    if (node.tagName !== "A") return
    node.setAttribute("target", "_blank")
    node.setAttribute("rel", "noopener noreferrer nofollow")
  }
  DOMPurify.addHook("afterSanitizeAttributes", openOutside)
  try {
    return DOMPurify.sanitize(html.slice(0, MAIL_LIMITS.htmlLength), {
      ALLOWED_TAGS: TAGS,
      ALLOWED_ATTR: ["href", "colspan", "rowspan"],
      ADD_URI_SAFE_ATTR: ["colspan", "rowspan"],
      ALLOW_DATA_ATTR: false,
      ALLOW_ARIA_ATTR: false,
      ALLOWED_URI_REGEXP: /^(?:https?:\/\/|mailto:)/i,
      FORBID_CONTENTS: ["style", "script", "title", "head", "svg", "math", "noscript", "template"],
    }).trim()
  } finally {
    DOMPurify.removeHook("afterSanitizeAttributes", openOutside)
  }
}

const list = (value: string | string[] | undefined) => (Array.isArray(value) ? value : (value ?? "").split(/\s+/)).map((entry) => entry.trim()).filter(Boolean)
const header = (mail: ParsedMail, name: string) => {
  const value = mail.headers.get(name)
  return typeof value === "string" ? value.toLowerCase() : value ? "yes" : ""
}

/** Newsletters, delivery reports and out-of-office notes. */
const isAutomatic = (mail: ParsedMail, from: string) =>
  Boolean(header(mail, "auto-submitted") && header(mail, "auto-submitted") !== "no") ||
  /bulk|list|junk/.test(header(mail, "precedence")) ||
  Boolean(header(mail, "list") || header(mail, "list-id") || header(mail, "list-unsubscribe")) ||
  /^(mailer-daemon|postmaster|no-?reply|do-?not-?reply)\b/i.test(from)

/**
 * The ticket a mail answers. The Message-ID names it, but the mail also has to
 * come from the address of the ticket, so nobody else can write into it.
 */
const ticketOf = async (ids: string[], from: string, db: Db): Promise<Db | null> => {
  let ticketId = ids.map(ticketFromMessageId).find(Boolean) ?? null
  if (!ticketId && ids.length) {
    const known: Db | null = await db.supportMail.findFirst({ where: { messageHash: { in: ids.map(messageHash) }, NOT: { ticketId: null } } })
    ticketId = known?.ticketId ?? null
  }
  const ticket: Db | null = ticketId ? await db.contactMessage.findUnique({ where: { id: ticketId } }) : null
  return ticket && String(ticket.email).trim().toLowerCase() === from ? ticket : null
}

/** Stores one fetched mail once. An answer goes straight into its ticket. */
export const storeMail = async (mail: ParsedMail, at: { uid: number; uidValidity: string }, db: Db = teamDb()): Promise<"new" | "ticket" | "known"> => {
  const sender = mail.from?.value[0]
  const from = (sender?.address ?? "").trim().toLowerCase().slice(0, 254)
  const messageId = mail.messageId?.trim() || `<${at.uidValidity}.${at.uid}@without-id>`
  const hash = messageHash(messageId)
  if (await db.supportMail.findUnique({ where: { messageHash: hash } })) return "known"

  const text = (mail.text ?? "").replaceAll("\u0000", "").slice(0, MAIL_LIMITS.textLength).trim()
  const html = typeof mail.html === "string" ? cleanMailHtml(mail.html) : ""
  const automatic = isAutomatic(mail, from) || from === supportAddress()?.toLowerCase()
  const ids = [...new Set([...list(mail.inReplyTo), ...list(mail.references).reverse()])].slice(0, 50)
  const ticket = automatic ? null : await ticketOf(ids, from, db)
  const receivedAt = mail.date && mail.date <= new Date() ? mail.date : new Date()

  try {
    await db.supportMail.create({
      data: {
        direction: "in",
        messageHash: hash,
        messageId,
        references: ids.join(" ").slice(0, 60_000) || null,
        ticketId: ticket?.id ?? null,
        fromName: sender?.name?.slice(0, 191) || null,
        fromAddress: from,
        toAddress: supportAddress()?.slice(0, 254) ?? null,
        subject: mail.subject?.slice(0, 500) || null,
        text,
        html: html || null,
        status: ticket ? "done" : "new",
        automatic,
        uid: at.uid,
        uidValidity: at.uidValidity,
        receivedAt,
        files: {
          create: mail.attachments
            .filter((file) => !file.related)
            .slice(0, MAIL_LIMITS.files)
            .map((file) => {
              const name = safeFileName(file.filename || "file")
              const refused = refuseFile(name, file.size)
              return { name, type: FILE_TYPES.get(extensionOf(name)) ?? "application/octet-stream", size: file.size, refused, content: refused ? null : new Uint8Array(file.content) }
            }),
        },
      },
    })
  } catch (error) {
    // Two servers fetched the same mail.
    if ((error as { code?: string }).code === "P2002") return "known"
    throw error
  }
  if (!ticket) return "new"
  await db.contactMessageThread.create({ data: { ticketId: ticket.id, authorId: null, authorName: sender?.name || ticket.name, role: "member", body: withoutQuote(text) || "…", createdAt: receivedAt } })
  await db.contactMessage.update({ where: { id: ticket.id }, data: { updatedAt: new Date(), ...(["resolved", "closed", "archived"].includes(ticket.status) ? { status: "open" } : {}) } })
  return "ticket"
}

/** What this file needs of an ImapFlow client. */
export type MailClient = {
  connect: () => Promise<void>
  getMailboxLock: (_path: string, _options: { readOnly: boolean }) => Promise<{ release: () => void }>
  mailbox: { uidValidity: bigint } | boolean
  search: (_query: { uid?: string; since?: Date }, _options: { uid: true }) => Promise<number[] | false | undefined>
  fetchOne: (_uid: string, _query: { source: { maxLength: number } }, _options: { uid: true }) => Promise<{ source?: Buffer } | false>
  logout: () => Promise<void>
  close: () => void
}

export const connectTo = async (setup: Extract<ReturnType<typeof mailboxSetup>, { ready: true }>): Promise<MailClient> => {
  const { ImapFlow } = await import("imapflow")
  const client = new ImapFlow({
    host: setup.host,
    port: setup.port,
    secure: setup.secure,
    // Port 143: never send the password without encryption.
    ...(setup.secure ? {} : { doSTARTTLS: true }),
    auth: { user: setup.user, pass: setup.password },
    logger: false,
    disableAutoIdle: true,
    socketTimeout: 30_000,
  })
  // Without a listener a lost connection would end the whole server.
  client.on("error", () => undefined)
  return client as unknown as MailClient
}

type SyncResult = { added: number; more: boolean }
let running: Promise<SyncResult> | null = null
let lastSync = 0

const fetchNew = async (db: Db, open: () => Promise<MailClient>): Promise<SyncResult> => {
  const { simpleParser } = await import("mailparser")
  const client = await open()
  try {
    await client.connect()
    const lock = await client.getMailboxLock("INBOX", { readOnly: true })
    try {
      const uidValidity = typeof client.mailbox === "object" ? String(client.mailbox.uidValidity) : "0"
      const last: Db | null = await db.supportMail.findFirst({ where: { uidValidity }, orderBy: { uid: "desc" } })
      const since = new Date(Date.now() - MAIL_LIMITS.firstDays * 86_400_000)
      const found = (await client.search(last?.uid ? { uid: `${last.uid + 1}:*` } : { since }, { uid: true })) || []
      // "5:*" always includes the newest mail, even if its number is 4.
      const fresh = found.filter((uid) => uid > (last?.uid ?? 0)).sort((a, b) => a - b)
      let added = 0
      for (const uid of fresh.slice(0, MAIL_LIMITS.perRun)) {
        const message = await client.fetchOne(String(uid), { source: { maxLength: MAIL_LIMITS.mailBytes } }, { uid: true })
        if (!message || !message.source) continue
        const parsed = await simpleParser(message.source, { keepCidLinks: true, skipTextToHtml: true, skipImageLinks: true, maxHtmlLengthToParse: 1_000_000 })
        if ((await storeMail(parsed, { uid, uidValidity }, db)) !== "known") added++
      }
      return { added, more: fresh.length > MAIL_LIMITS.perRun }
    } finally {
      lock.release()
    }
  } finally {
    await client.logout().catch(() => client.close())
  }
}

/** Fetches new mails, at most once a minute and never twice at the same time. */
export const syncMailbox = async ({ db = teamDb(), open, force = false }: { db?: Db; open?: () => Promise<MailClient>; force?: boolean } = {}): Promise<SyncResult> => {
  const setup = mailboxSetup()
  if (!setup.ready && !open) throw new TeamError(409, "not_set_up", { missing: setup.missing })
  if (running) return running
  if (!force && Date.now() - lastSync < 60_000) return { added: 0, more: false }
  running = fetchNew(db, open ?? (() => connectTo(setup as Extract<typeof setup, { ready: true }>)))
  try {
    const result = await running
    lastSync = Date.now()
    return result
  } catch (error) {
    logError("[VectoBeat] Support mailbox could not be read:", error)
    throw new TeamError(502, "mailbox_away")
  } finally {
    running = null
  }
}

/** Every five minutes, so that answers reach their ticket without anybody looking. */
export const startMailboxSync = () => {
  if (!mailboxSetup().ready) return
  const tick = () => void syncMailbox().catch(() => undefined)
  tick()
  setInterval(tick, 5 * 60_000).unref?.()
}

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

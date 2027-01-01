/** Takes a mail over. */
import DOMPurify from "isomorphic-dompurify"
import type { ParsedMail } from "mailparser"
import { extensionOf, FILE_TYPES, refuseFile, safeFileName } from "./files"
import { messageHash, supportAddress, ticketFromMessageId, withoutQuote } from "./mail-thread"
import { teamDb, type Db } from "./tickets"
import { MAIL_LIMITS } from "./mailbox-setup"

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

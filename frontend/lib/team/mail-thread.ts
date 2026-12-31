import { setting } from "@/lib/settings"
import crypto from "crypto"

/**
 * How mails find back to their ticket: every mail about a ticket gets a
 * Message-ID that names the ticket, and mail programs repeat it in
 * In-Reply-To and References.
 */
const host = () => {
  try {
    return new URL(process.env.NEXT_PUBLIC_URL || "https://vectobeat.uplytech.de").hostname
  } catch {
    return "vectobeat.uplytech.de"
  }
}

export const ticketMessageId = (ticketId: string) => `<ticket.${ticketId}.${crypto.randomBytes(9).toString("base64url")}@${host()}>`

export const ticketFromMessageId = (messageId: string) => /^<?ticket\.([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.[\w-]+@/i.exec(messageId.trim())?.[1]?.toLowerCase() ?? null

export const messageHash = (messageId: string) => crypto.createHash("sha256").update(messageId.trim()).digest("hex")

/** The mailbox that people answer to, once it is set up. */
export const supportAddress = () => setting("SUPPORT_MAIL_ADDRESS")?.trim() || (setting("SUPPORT_IMAP_USER")?.includes("@") ? setting("SUPPORT_IMAP_USER")!.trim() : "") || null

const QUOTE_STARTS = [/^-{2,}\s*(original message|ursprüngliche nachricht|weitergeleitete nachricht)/i, /^_{10,}$/, /^(on|am)\b.{6,200}\b(wrote|schrieb)\b.{0,120}:\s*$/i]

/** Only what the person has written, without the older mails below. The whole mail stays stored. */
export const withoutQuote = (text: string) => {
  const lines = text.replaceAll("\r\n", "\n").split("\n")
  let end = lines.length
  for (let index = 0; index < lines.length; index++) {
    // Mail programs break the line "On … wrote:" in two.
    const joined = `${lines[index]} ${lines[index + 1] ?? ""}`.trim()
    if (QUOTE_STARTS.some((start) => start.test(lines[index].trim()) || (/^(on|am)\b/i.test(lines[index].trim()) && start.test(joined)))) {
      end = index
      break
    }
  }
  while (end > 0 && /^\s*(>.*)?$/.test(lines[end - 1])) end--
  const own = lines.slice(0, end).join("\n").trim()
  return own || text.trim()
}

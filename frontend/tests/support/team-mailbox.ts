/** What the tests "team-mailbox" share. */
import { type MailClient } from "@/lib/team/mailbox"
import { createFakePrisma, type Row } from "../fake-prisma"

export const TICKET = "11111111-2222-4333-8444-555555555555"
export const ACTOR = { discordId: "9", name: "Kim" }

export const mail = (fields: { id?: string; from?: string; subject?: string; reply?: string; body?: string; extra?: string }) =>
  Buffer.from(
    [
      `Message-ID: ${fields.id ?? "<a@example.org>"}`,
      `From: ${fields.from ?? "Ada <ada@example.org>"}`,
      "To: support@example.test",
      `Subject: ${fields.subject ?? "Kein Ton"}`,
      "Date: Sat, 26 Dec 2026 10:00:00 +0000",
      ...(fields.reply ? [`In-Reply-To: ${fields.reply}`, `References: <older@x> ${fields.reply}`] : []),
      ...(fields.extra ? [fields.extra] : ["Content-Type: text/plain; charset=utf-8"]),
      "",
      fields.body ?? "Es kommt kein Ton.",
    ].join("\r\n"),
  )

/** An inbox with numbered mails. Any call that would change it does not exist. */
export const inbox = (sources: Record<number, Buffer>, log: string[] = []): (() => Promise<MailClient>) => async () => ({
  connect: async () => void log.push("connect"),
  getMailboxLock: async (path, options) => {
    log.push(`${path} readOnly=${options.readOnly}`)
    return { release: () => void log.push("release") }
  },
  mailbox: { uidValidity: 7n },
  search: async (query) => {
    const uids = Object.keys(sources).map(Number)
    if (!query.uid) return uids
    const from = Number(query.uid.split(":")[0])
    const found = uids.filter((uid) => uid >= from)
    return found.length ? found : [Math.max(...uids)]
  },
  fetchOne: async (uid) => ({ source: sources[Number(uid)] }),
  logout: async () => void log.push("logout"),
  close: () => undefined,
})

export const world = () => {
  const tables: Record<string, Row[]> = {
    contactMessage: [{ id: TICKET, name: "Ada", email: "ada@example.org", subject: "Kein Ton", message: "Hilfe", status: "resolved", updatedAt: new Date(0), createdAt: new Date(0) }],
    contactMessageThread: [],
    supportMail: [],
    supportMailFile: [],
    teamAudit: [],
    userContact: [],
  }
  return { tables, db: createFakePrisma(tables) }
}

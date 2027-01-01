/** One message a day about everything that came in. */
import { SUPPORT_EMAIL } from "../legal/company"
import { escapeMarkdown as md, renderMarkdownEmail } from "../email-templates"
import { sendNotificationEmail } from "../mailer"
import { getPrismaClient } from "../prisma"
import { logError } from "../utils/error-handling"
import { allowSupportDigest } from "../cancellation-rate-limit"
import { cancellationReference } from "./input"
import { formatReceived } from "./mails"

const DIGEST_MAX_ROWS = 500

/** Free text length of a compact declaration (review N7d). */
export const COMPACT_MAX = 200

/**
 * N1: one mail per hour to support listing every declaration that got no
 * single copy (unknown address, client over its limit, support pool empty).
 * Runs only in the hourly job (instrumentation.ts). Review R2: declarations
 * from clients under their limit come first, flood rows from blocked clients
 * after them; the mail names how many are still open. Lists reference, time,
 * kind and channel; the details are in the table.
 */
export const sendSupportDigest = async (deps: {
  db?: Record<string, any> | null
  send?: typeof sendNotificationEmail
  allowDigest?: () => Promise<boolean>
  now?: Date
} = {}) => {
  const db = deps.db === undefined ? (getPrismaClient() as unknown as Record<string, any> | null) : deps.db
  if (!db) return { sent: 0 }
  const open = (clientLimited: boolean, take: number): Promise<Array<Record<string, any>>> =>
    take > 0
      ? db.contractCancellation.findMany({
        where: { supportNotifiedAt: null, clientLimited },
        orderBy: { receivedAt: "asc" },
        take,
      })
      : Promise.resolve([])
  const regular = (await open(false, DIGEST_MAX_ROWS)).slice(0, DIGEST_MAX_ROWS)
  const flood = (await open(true, DIGEST_MAX_ROWS - regular.length)).slice(0, DIGEST_MAX_ROWS - regular.length)
  const rows = [...regular, ...flood]
  if (!rows.length) return { sent: 0 }
  if (!(await (deps.allowDigest ?? (() => allowSupportDigest()))())) return { sent: 0 }
  const total: number = await db.contractCancellation.count({ where: { supportNotifiedAt: null } })
  const lines = rows.map((row) =>
    `- ${md(cancellationReference(String(row.id)))}, ${md(formatReceived(new Date(row.receivedAt), "de"))}, ${md(String(row.kind ?? ""))}, Bestätigung: ${md(String(row.confirmationChannel ?? "offen"))}${row.clientLimited ? ", Client über dem Limit" : ""}`,
  )
  const send = deps.send ?? sendNotificationEmail
  const subject = `Kündigungen ohne Einzelkopie: ${rows.length}${total > rows.length ? ` von ${total} offenen` : ""}`
  const result = await send({
    about: "needed",
    to: SUPPORT_EMAIL,
    subject,
    html: renderMarkdownEmail({
      language: "de",
      title: "Kündigungen, Sammelmeldung",
      intro: `${rows.length} von ${total} offenen Erklärungen ohne Einzelmail (unbekannte Adresse, Client über dem Limit oder Kontingent leer); Clients unter dem Limit zuerst`,
      markdown: `${lines.join("\n")}\n\nDetails in \`contract_cancellations\`. Prüfablauf: docs/operations.md, Abschnitt „Kündigungen über den Kündigungsbutton“.`,
    }),
    text: `${subject}\n\nDetails in contract_cancellations, Prüfablauf in docs/operations.md.`,
  })
  if (!result?.delivered) return { sent: 0 }
  await db.contractCancellation.updateMany({
    where: { id: { in: rows.map((row) => row.id) } },
    data: { supportNotifiedAt: deps.now ?? new Date() },
  })
  return { sent: rows.length }
}

/** Hourly digest run, started from instrumentation.ts next to the retention job. */
export const startSupportDigest = (intervalMs = 60 * 60 * 1000) => {
  const timer = setInterval(() => {
    sendSupportDigest().catch((error) => logError("[VectoBeat] Support digest failed:", error))
  }, intervalMs)
  ;(timer as { unref?: () => void }).unref?.()
  return () => clearInterval(timer)
}

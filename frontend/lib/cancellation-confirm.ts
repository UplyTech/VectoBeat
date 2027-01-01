import { SUPPORT_EMAIL } from "./legal/company"
import { escapeMarkdown as md, renderMarkdownEmail } from "./email-templates"
import { sendNotificationEmail } from "./mailer"
import { getPrismaClient } from "./prisma"
import { logError } from "./utils/error-handling"
import { cancellationReference } from "./contract-cancellation"
import type { CancellationLanguage } from "./contract-cancellation-copy"
import { alarm } from "./team/alarm"
import { findByToken, customersFor, endConfirmationMail, sendWithRetry, type Deps, type ConfirmStripe } from "./cancellation-confirm/parts"
import { endAtStripe } from "./cancellation-confirm/ending"

export { endConfirmationMail } from "./cancellation-confirm/parts"
export type { ConfirmStripe } from "./cancellation-confirm/parts"

/** mail: whether the mail with the end date reached the customer (N2); "pending" means support was told. */
export type ConfirmResult = { status: "done"; mail: "sent" | "pending" } | { status: "invalid" } | { status: "gone" }

export const confirmCancellation = async (token: unknown, deps: Deps = {}): Promise<ConfirmResult> => {
  const db = deps.db === undefined ? (getPrismaClient() as unknown as Record<string, any> | null) : deps.db
  if (!db) throw new Error("Database unavailable")
  const now = deps.now ?? new Date()
  const found = await findByToken(db, token, now)
  if (found.state !== "valid") return { status: found.state }
  const row = found.row
  // Once only: the first request sets confirmed_at.
  const claimed = await db.contractCancellation.updateMany({ where: { id: row.id, confirmedAt: null }, data: { confirmedAt: now } })
  if (claimed.count !== 1) return { status: "gone" }

   
  const stripe: ConfirmStripe = deps.stripe ?? (require("./stripe") as typeof import("./stripe")).stripe
  const send = deps.send ?? sendNotificationEmail
  const email = String(row.email).toLowerCase()
  const language: CancellationLanguage = row.language === "en" ? "en" : "de"
  const reference = cancellationReference(row.id)

  let customers: string[]
  let skipped: string[]
  try {
    ;({ ids: customers, skipped } = await customersFor(email, db, stripe))
  } catch (error) {
    // Nothing changed yet: free the link again so the customer can retry.
    await db.contractCancellation.updateMany({ where: { id: row.id }, data: { confirmedAt: null } })
    throw error
  }

  const { ended, failed, accountAddresses } = await endAtStripe(customers, skipped, db, stripe)

  try {
    await db.contractCancellation.update({ where: { id: row.id }, data: { cancelledSubscriptions: ended.length } })
  } catch (error) {
    logError("[VectoBeat] Could not store the confirmation result:", error)
  }

  if (failed.length) void alarm("cancellation", { key: reference })
  const mail = endConfirmationMail(reference, ended, language)
  accountAddresses.delete(email)
  // N2: the end date in text form must arrive; check the result and retry.
  const delivered = await sendWithRetry(send, { about: "needed", to: email, subject: mail.subject, html: mail.html, text: mail.text, preview: mail.subject })
  if (delivered) {
    try {
      await db.contractCancellation.update({ where: { id: row.id }, data: { endMailSentAt: new Date() } })
    } catch (error) {
      logError("[VectoBeat] Could not mark the end-date mail:", error)
    }
  } else {
    logError("[VectoBeat] End-date mail after cancellation confirmation not delivered; support is told", null)
  }
  for (const to of accountAddresses) {
    await sendWithRetry(send, { about: "needed", to, subject: mail.subject, html: mail.html, text: mail.text, preview: mail.subject })
  }
  const supportDelivered = await sendWithRetry(send, {
    about: "needed",
    to: SUPPORT_EMAIL,
    subject: `${delivered ? "" : "Mail fehlt! "}Kündigung bestätigt: ${reference}`,
    html: renderMarkdownEmail({
      language: "de",
      title: "Kündigung per Link bestätigt",
      intro: `Referenz ${reference}`,
      markdown: [
        `- **Automatisch beendet:** ${ended.length ? ended.map((entry) => md(entry.subscriptionId)).join(", ") : "keins"}`,
        `- **Fehlgeschlagen:** ${failed.length ? failed.map((id) => md(id)).join(", ") : "nichts"}`,
        `- **Mail mit Enddatum an den Kunden:** ${delivered ? "zugestellt" : "NICHT zugestellt, bitte den Text unten an die Adresse aus contract_cancellations nachsenden"}`,
        "",
        ended.length && !failed.length && delivered
          ? "Nichts weiter zu tun."
          : "Bitte nach docs/operations.md, Abschnitt „Kündigungen über den Kündigungsbutton“, prüfen.",
        ...(delivered ? [] : ["", "Text der fehlenden Mail:", "", md(mail.text)]),
      ].join("\n"),
    }),
  })
  if (!supportDelivered) logError(`[VectoBeat] Support mail for confirmed cancellation ${reference} not delivered`, null)
  return { status: "done", mail: delivered ? "sent" : "pending" }
}

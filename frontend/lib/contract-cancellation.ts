import { randomBytes, randomUUID } from "node:crypto"
import { SUPPORT_EMAIL } from "./legal/company"
import { renderMarkdownEmail } from "./email-templates"
import { sendNotificationEmail } from "./mailer"
import { getPrismaClient } from "./prisma"
import { alarm } from "./team/alarm"
import { logError } from "./utils/error-handling"
import { allowPoolAlarm, allowStoreFull } from "./cancellation-rate-limit"
import { CANCELLATION_COPY, type CancellationKind, type CancellationLanguage } from "./contract-cancellation-copy"
import { clean, cancellationReference, type CancellationInput, type CancellationRecord } from "./contract-cancellation/input"
import { deliverConfirmation, type Deps } from "./contract-cancellation/delivery"
import { COMPACT_MAX } from "./contract-cancellation/digest"
import { hashConfirmToken, CONFIRM_TOKEN_TTL_MS } from "./contract-cancellation/links"
import { cancellationSummary } from "./contract-cancellation/mails"

export { cancellationReference, DISCORD_SNOWFLAKE, parseCancellation } from "./contract-cancellation/input"
export type { CancellationInput, ConfirmationChannel, CancellationRecord, CancellationError } from "./contract-cancellation/input"
export { CONFIRM_TOKEN_TTL_MS, hashConfirmToken, confirmLink } from "./contract-cancellation/links"
export { cancellationSummary, customerConfirmationMail, holderNoticeMail } from "./contract-cancellation/mails"
export { matchAddressIn } from "./contract-cancellation/delivery"
export { sendSupportDigest, startSupportDigest } from "./contract-cancellation/digest"

export { CANCELLATION_COPY }
export type { CancellationKind, CancellationLanguage }

/**
 * Stores the declaration and returns at once; `delivery` finishes the mail
 * part in the background, so the response looks and takes the same for known
 * and unknown addresses.
 */
export const submitCancellation = async (
  input: CancellationInput,
  deps: Deps = {},
): Promise<{ record: CancellationRecord; delivery: Promise<void> }> => {
  const db = deps.db === undefined ? (getPrismaClient() as unknown as Record<string, any> | null) : deps.db
  if (!db) throw new Error("Database unavailable")
  const receivedAt = deps.now ?? new Date()
  // Review N7d: a flood must not fill the table with full rows that are kept
  // for 3 years. Under § 312k BGB every declaration still has to be accepted,
  // so above the hourly cap it is stored in compact form (free text cut, no
  // link, no mail); support sees it in the hourly digest and gets an alarm.
  // Review R1: only clients over their own limit count and can land here; a
  // client under its limit (any real customer) always takes the full path.
  // The response stays the same, so nothing can be read from it.
  if (deps.clientAllowed === false && !(await (deps.allowStore ?? (() => allowStoreFull()))())) {
    const record: CancellationRecord = { ...input, id: randomUUID(), receivedAt, confirmationSent: false, channel: "page_limit" }
    await db.contractCancellation.create({
      data: {
        id: record.id,
        name: clean(record.name, COMPACT_MAX),
        email: record.email,
        discordId: record.discordId,
        contract: clean(record.contract, COMPACT_MAX),
        kind: record.kind,
        reason: record.reason === null ? null : clean(record.reason, COMPACT_MAX),
        endAt: record.endAt,
        language: record.language,
        receivedAt,
        confirmationChannel: "page_limit",
        supportNotifiedAt: null,
        clientLimited: true,
      },
    })
    logError("[VectoBeat] Cancellation store cap reached; declaration stored in compact form without mail", null)
    const send = deps.send ?? sendNotificationEmail
    const delivery = (async () => {
      if (!(await (deps.allowStoreAlarm ?? (() => allowPoolAlarm(Date.now(), "store")))())) return
      await send({
        about: "needed",
        to: SUPPORT_EMAIL,
        subject: "Warnung: viele Kündigungen von gesperrten Clients",
        html: renderMarkdownEmail({
          language: "de",
          title: "Grenze für gesperrte Clients erreicht",
          intro: "Weitere Erklärungen gesperrter Clients werden nur kompakt gespeichert",
          markdown: "Mehr als 300 Erklärungen je Stunde kamen von Clients über ihrem Limit. Weitere werden angenommen, aber kompakt gespeichert (Freitext gekürzt, keine Mail). Kunden unter ihrem Limit sind nicht betroffen. Bitte Zugriffe prüfen (Cloudflare-Regel, docs/operations.md).",
        }),
        text: "Mehr als 300 Kündigungen je Stunde von Clients über ihrem Limit; weitere werden kompakt gespeichert. Kunden unter ihrem Limit sind nicht betroffen. Bitte Zugriffe prüfen.",
      })
    })().catch((error) => logError("[VectoBeat] Store cap alarm failed:", error))
    return { record, delivery }
  }
  const confirmToken = randomBytes(32).toString("base64url")
  const record: CancellationRecord = { ...input, id: randomUUID(), receivedAt, confirmationSent: false, confirmToken }
  await db.contractCancellation.create({
    data: {
      id: record.id,
      name: record.name,
      email: record.email,
      discordId: record.discordId,
      contract: record.contract,
      kind: record.kind,
      reason: record.reason,
      endAt: record.endAt,
      language: record.language,
      receivedAt,
      confirmTokenHash: hashConfirmToken(confirmToken),
      confirmTokenExpiresAt: new Date(receivedAt.getTime() + CONFIRM_TOKEN_TTL_MS),
      supportNotifiedAt: null,
      clientLimited: deps.clientAllowed === false,
    },
  })
  const delivery = new Promise<void>((resolve) => setImmediate(resolve))
    .then(() => deliverConfirmation(record, db, deps))
    .catch((error) => {
      logError("[VectoBeat] Cancellation confirmation failed:", error)
      void alarm("cancellation", { key: record.id })
    })
  return { record, delivery }
}

/** The public answer: identical in shape for every case, no channel. */
export const cancellationResponse = (record: CancellationRecord) => ({
  reference: cancellationReference(record.id),
  receivedAt: record.receivedAt.toISOString(),
  summary: cancellationSummary(record),
})

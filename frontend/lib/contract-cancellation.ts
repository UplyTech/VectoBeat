import { randomUUID } from "node:crypto"
import { PROVIDER, SUPPORT_EMAIL } from "./legal/company"
import { escapeMarkdown as md, renderMarkdownEmail } from "./email-templates"
import { sendNotificationEmail } from "./mailer"
import { getPrismaClient } from "./prisma"
import { logError } from "./utils/error-handling"

/**
 * Cancellation button under § 312k BGB. Reachable without sign-in from the
 * footer ("Verträge hier kündigen"). The confirmation page asks for what
 * § 312k Abs. 3 lists: kind of cancellation (and the reason for an
 * extraordinary one), what identifies the customer, the contract, the time
 * the contract should end, and an email address for the confirmation. After
 * "Jetzt kündigen" the declaration is stored with the time of receipt and
 * confirmed by email right away (§ 312k Abs. 4); the page shows it so the
 * customer can save it.
 */

import { CANCELLATION_COPY, type CancellationKind, type CancellationLanguage } from "./contract-cancellation-copy"

export { CANCELLATION_COPY }
export type { CancellationKind, CancellationLanguage }

export type CancellationInput = {
  name: string
  email: string
  discordId: string | null
  contract: string
  kind: CancellationKind
  reason: string | null
  endAt: "earliest" | string
  language: CancellationLanguage
}

export type CancellationRecord = CancellationInput & { id: string; receivedAt: Date; confirmationSent: boolean }

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i
const clean = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "")


export type CancellationError = keyof (typeof CANCELLATION_COPY)["de"]["errors"]

export const parseCancellation = (
  body: Record<string, unknown>,
): { ok: true; data: CancellationInput } | { ok: false; error: CancellationError } => {
  const language: CancellationLanguage = body.language === "en" ? "en" : "de"
  const name = clean(body.name, 120)
  const email = clean(body.email, 254).toLowerCase()
  const discordId = clean(body.discordId, 64) || null
  const contract = clean(body.contract, 300)
  const kind: CancellationKind = body.kind === "extraordinary" ? "extraordinary" : "ordinary"
  const reason = clean(body.reason, 1000) || null
  const rawEnd = clean(body.endAt, 10)
  if (!name) return { ok: false, error: "name" }
  if (!EMAIL.test(email)) return { ok: false, error: "email" }
  if (!contract) return { ok: false, error: "contract" }
  if (kind === "extraordinary" && !reason) return { ok: false, error: "reason" }
  let endAt: CancellationInput["endAt"] = "earliest"
  if (rawEnd && rawEnd !== "earliest") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rawEnd) || Number.isNaN(new Date(`${rawEnd}T00:00:00Z`).getTime())) {
      return { ok: false, error: "endAt" }
    }
    endAt = rawEnd
  }
  return { ok: true, data: { name, email, discordId, contract, kind, reason: kind === "extraordinary" ? reason : null, endAt, language } }
}

const formatReceived = (date: Date, language: CancellationLanguage) =>
  new Intl.DateTimeFormat(language === "de" ? "de-DE" : "en-GB", {
    dateStyle: "long",
    timeStyle: "medium",
    timeZone: "Europe/Berlin",
  }).format(date)

const formatEnd = (endAt: string, language: CancellationLanguage) => {
  if (endAt === "earliest") return CANCELLATION_COPY[language].earliest
  return new Intl.DateTimeFormat(language === "de" ? "de-DE" : "en-GB", { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(`${endAt}T00:00:00Z`),
  )
}

/** Lines of the declaration, the same on the page, in the customer mail and in the internal mail. */
export const cancellationSummary = (record: CancellationRecord) => {
  const t = CANCELLATION_COPY[record.language]
  return [
    [t.receivedAt, `${formatReceived(record.receivedAt, record.language)} (${record.language === "de" ? "Uhrzeit Berlin" : "Berlin time"})`],
    [t.kind, record.kind === "ordinary" ? t.ordinary : t.extraordinary],
    ...(record.reason ? [[t.reason, record.reason]] : []),
    [t.contract, record.contract],
    [t.endAt, formatEnd(record.endAt, record.language)],
    [t.name, record.name],
    [t.email, record.email],
    ...(record.discordId ? [[t.discordId, record.discordId]] : []),
  ] as Array<[string, string]>
}

const confirmationMail = (record: CancellationRecord) => {
  const de = record.language === "de"
  const lines = cancellationSummary(record)
    .map(([label, value]) => `- **${md(label)}:** ${md(value)}`)
    .join("\n")
  const markdown = de
    ? `Hallo ${md(record.name)},\n\nwir haben deine Kündigung erhalten. Das ist ihr Inhalt:\n\n${lines}\n\nWir ordnen die Kündigung deinem Vertrag zu und bestätigen dir in einer weiteren E-Mail, zu welchem Tag er nach § 7 unserer AGB endet. Bis dahin kannst du den Plan weiter nutzen.\n\n${md(PROVIDER.tradeName)}, ${md(SUPPORT_EMAIL)}`
    : `Hello ${md(record.name)},\n\nwe have received your cancellation. This is its content:\n\n${lines}\n\nWe match the cancellation to your contract and confirm in a further email on which day it ends under section 7 of our terms. You can keep using the plan until then.\n\n${md(PROVIDER.tradeName)}, ${md(SUPPORT_EMAIL)}`
  return {
    subject: de ? "Bestätigung deiner Kündigung bei VectoBeat" : "Confirmation of your VectoBeat cancellation",
    html: renderMarkdownEmail({
      title: de ? "Kündigung eingegangen" : "Cancellation received",
      intro: de ? "Eingangsbestätigung nach § 312k Abs. 4 BGB" : "Confirmation of receipt (Section 312k(4) BGB)",
      markdown,
    }),
  }
}

const WINDOW_MS = 10 * 60 * 1000
const LIMIT = 5
const attempts = new Map<string, number[]>()

/** Abuse guard of the public route: at most 5 declarations per client address in 10 minutes. */
export const allowCancellationAttempt = (key: string, now: number) => {
  const recent = (attempts.get(key) ?? []).filter((time) => now - time < WINDOW_MS)
  if (recent.length >= LIMIT) {
    attempts.set(key, recent)
    return false
  }
  recent.push(now)
  attempts.set(key, recent)
  if (attempts.size > 10_000) attempts.clear()
  return true
}

/** Test hook: forget the counted attempts. */
export const resetCancellationRateLimit = () => attempts.clear()

type Deps = {
  db?: Record<string, any> | null
  send?: typeof sendNotificationEmail
  now?: Date
}

/** Stores the declaration, then confirms it by email (customer) and forwards it to support. */
export const submitCancellation = async (input: CancellationInput, deps: Deps = {}): Promise<CancellationRecord> => {
  const db = deps.db === undefined ? (getPrismaClient() as unknown as Record<string, any> | null) : deps.db
  const send = deps.send ?? sendNotificationEmail
  if (!db) throw new Error("Database unavailable")
  const receivedAt = deps.now ?? new Date()
  const record: CancellationRecord = { ...input, id: randomUUID(), receivedAt, confirmationSent: false }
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
    },
  })
  const mail = confirmationMail(record)
  const delivered = await send({ to: record.email, subject: mail.subject, html: mail.html, preview: mail.subject })
  record.confirmationSent = Boolean(delivered?.delivered)
  if (record.confirmationSent) {
    try {
      await db.contractCancellation.update({ where: { id: record.id }, data: { confirmationSentAt: new Date() } })
    } catch (error) {
      logError("[VectoBeat] Could not mark the cancellation confirmation as sent:", error)
    }
  }
  const internal = confirmationMail({ ...record, language: "de" })
  await send({ to: SUPPORT_EMAIL, subject: `Kündigung eingegangen: ${record.contract.slice(0, 80)}`, html: internal.html })
  return record
}

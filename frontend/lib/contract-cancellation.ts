import { randomUUID } from "node:crypto"
import { PROVIDER, SUPPORT_EMAIL } from "./legal/company"
import { escapeMarkdown as md, renderMarkdownEmail } from "./email-templates"
import { sendNotificationEmail } from "./mailer"
import { getPrismaClient } from "./prisma"
import { logError } from "./utils/error-handling"
import { allowMailTo, allowSupportMail } from "./cancellation-rate-limit"

/**
 * Cancellation button under § 312k BGB. Reachable without sign-in from the
 * footer ("Verträge hier kündigen"). The confirmation page asks for what
 * § 312k Abs. 2 Satz 3 Nr. 1 lists: kind of cancellation (and the reason for an
 * extraordinary one), what identifies the customer, the contract, the time
 * the contract should end, and an email address for the confirmation. After
 * "Jetzt kündigen" the declaration is stored with the time of receipt and the
 * page shows its full content with that time, to save or print (§ 312k Abs. 3; the
 * confirmation in text form is Abs. 4).
 *
 * Security review: the form is public, so it must not work as a mail relay.
 * The confirmation email goes only to an address that belongs to a known
 * account (user_contacts), and it holds fixed text only: reference, time of
 * receipt, kind of cancellation and requested end. Name, contract and reason
 * are typed in freely and never go into a mail to the customer.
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

/** How the receipt was confirmed: by email, or only on the page (and why). */
export type ConfirmationChannel = "email" | "page_unknown_address" | "page_limit" | "page_failed"

export type CancellationRecord = CancellationInput & {
  id: string
  receivedAt: Date
  confirmationSent: boolean
  channel?: ConfirmationChannel
  /** How the contract holder was recognised (server-side only). */
  holder?: "discord_id" | "email"
}

/** Reference printed on the page and in the mail, from the stored id. */
export const cancellationReference = (id: string) => `K-${id.replace(/-/g, "").slice(0, 12).toUpperCase()}`

// Security review F8: strict input checks.
// Local part from a safe character set; domain labels; TLD letters or IDN (xn--).
const EMAIL =
  /^[a-z0-9._%+-]{1,64}@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.){1,8}(?:[a-z]{2,24}|xn--[a-z0-9-]{1,59})$/i
/** Discord IDs are snowflakes: 17 to 20 digits. */
export const DISCORD_SNOWFLAKE = /^\d{17,20}$/
/** Collapses whitespace, drops control characters, cuts by code point (never inside a surrogate pair). */
const normalise = (value: unknown) =>
  typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim() : ""
const clean = (value: unknown, max: number) => Array.from(normalise(value)).slice(0, max).join("")
/** A real calendar day: 2026-02-30 does not roll over into March. */
const isCalendarDay = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}


export type CancellationError = keyof (typeof CANCELLATION_COPY)["de"]["errors"]

export const parseCancellation = (
  body: Record<string, unknown>,
): { ok: true; data: CancellationInput } | { ok: false; error: CancellationError } => {
  const language: CancellationLanguage = body.language === "en" ? "en" : "de"
  const name = clean(body.name, 120)
  const rawEmail = normalise(body.email).toLowerCase()
  const email = rawEmail.length <= 254 ? rawEmail : ""
  const discordId = clean(body.discordId, 21) || null
  const contract = clean(body.contract, 300)
  const kind: CancellationKind = body.kind === "extraordinary" ? "extraordinary" : "ordinary"
  const reason = clean(body.reason, 1000) || null
  const rawEnd = clean(body.endAt, 10)
  if (!name) return { ok: false, error: "name" }
  if (!EMAIL.test(email)) return { ok: false, error: "email" }
  if (discordId && !DISCORD_SNOWFLAKE.test(discordId)) return { ok: false, error: "discordId" }
  if (!contract) return { ok: false, error: "contract" }
  if (kind === "extraordinary" && !reason) return { ok: false, error: "reason" }
  let endAt: CancellationInput["endAt"] = "earliest"
  if (rawEnd && rawEnd !== "earliest") {
    if (!isCalendarDay(rawEnd)) {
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

/**
 * Mail to the customer: fixed text only. Kind and end date come from fixed
 * choices (the date is validated as YYYY-MM-DD), so nothing typed in freely
 * reaches the recipient.
 */
export const customerConfirmationMail = (record: CancellationRecord) => {
  const de = record.language === "de"
  const t = CANCELLATION_COPY[record.language]
  const lines = [
    [de ? "Referenz" : "Reference", cancellationReference(record.id)],
    [t.receivedAt, `${formatReceived(record.receivedAt, record.language)} (${de ? "Uhrzeit Berlin" : "Berlin time"})`],
    [t.kind, record.kind === "ordinary" ? t.ordinary : t.extraordinary],
    [t.endAt, formatEnd(record.endAt, record.language)],
  ]
    .map(([label, value]) => `- **${md(label)}:** ${md(value)}`)
    .join("\n")
  const markdown = de
    ? `Hallo,\n\nwir haben deine Kündigung über „Verträge hier kündigen“ erhalten:\n\n${lines}\n\nDen vollständigen Inhalt deiner Erklärung haben wir mit dem Eingangszeitpunkt gespeichert; er wurde dir nach dem Absenden auf der Bestätigungsseite angezeigt. Wir ordnen die Kündigung deinem Vertrag zu und bestätigen dir in einer weiteren E-Mail, zu welchem Tag er nach § 7 unserer AGB endet. Bis dahin kannst du den Plan weiter nutzen.\n\nHast du nicht gekündigt? Dann antworte bitte auf diese E-Mail.\n\n${md(PROVIDER.tradeName)}, ${md(SUPPORT_EMAIL)}`
    : `Hello,\n\nwe have received your cancellation sent with "Cancel contracts here":\n\n${lines}\n\nWe stored the full content of your declaration with the time of receipt; it was shown to you on the confirmation page after sending. We match the cancellation to your contract and confirm in a further email on which day it ends under section 7 of our terms. You can keep using the plan until then.\n\nDid you not cancel? Then please reply to this email.\n\n${md(PROVIDER.tradeName)}, ${md(SUPPORT_EMAIL)}`
  return {
    subject: de ? "Eingangsbestätigung deiner Kündigung bei VectoBeat" : "Confirmation of receipt of your VectoBeat cancellation",
    html: renderMarkdownEmail({
      title: de ? "Kündigung eingegangen" : "Cancellation received",
      intro: de ? "Eingangsbestätigung nach § 312k Abs. 4 BGB" : "Confirmation of receipt (Section 312k(4) BGB)",
      markdown,
    }),
  }
}

/**
 * F3: neutral notice to the account address of the contract holder when the
 * declaration names a known account (Discord ID) or a known address, and that
 * account address differs from the one entered. Fixed text only, so a third
 * party who knows a public Discord ID cannot cancel unnoticed.
 */
export const holderNoticeMail = (record: CancellationRecord) => {
  const de = record.language === "de"
  const when = `${formatReceived(record.receivedAt, record.language)} (${de ? "Uhrzeit Berlin" : "Berlin time"})`
  const reference = cancellationReference(record.id)
  const markdown = de
    ? `Hallo,\n\nfür dein VectoBeat-Konto ist über „Verträge hier kündigen“ eine Kündigung eingegangen.\n\n- **Referenz:** ${md(reference)}\n- **Eingegangen am:** ${md(when)}\n\nWarst du das nicht? Dann antworte bitte an ${md(SUPPORT_EMAIL)}. Wir ändern an deinem Vertrag nichts, bevor wir die Kündigung mit deinen Kontodaten abgeglichen haben.\n\n${md(PROVIDER.tradeName)}`
    : `Hello,\n\na cancellation for your VectoBeat account was received via "Cancel contracts here".\n\n- **Reference:** ${md(reference)}\n- **Received on:** ${md(when)}\n\nWas this not you? Then please reply to ${md(SUPPORT_EMAIL)}. We change nothing in your contract before we have matched the cancellation with your account details.\n\n${md(PROVIDER.tradeName)}`
  return {
    subject: de ? "Kündigung für dein VectoBeat-Konto eingegangen" : "Cancellation received for your VectoBeat account",
    html: renderMarkdownEmail({
      title: de ? "Kündigung für dein Konto" : "Cancellation for your account",
      intro: de ? "Hinweis an die Adresse deines Kontos" : "Notice to the address of your account",
      markdown,
    }),
  }
}

/** Mail to our own support address with the full declaration, escaped. */
const supportMail = (record: CancellationRecord) => {
  const lines = cancellationSummary({ ...record, language: "de" })
    .map(([label, value]) => `- **${md(label)}:** ${md(value)}`)
    .join("\n")
  return renderMarkdownEmail({
    title: "Kündigung eingegangen",
    intro: `Referenz ${cancellationReference(record.id)}, Bestätigung: ${record.channel ?? "page_failed"}, Konto erkannt: ${record.holder ?? "nein"}`,
    markdown: `${lines}\n\nPrüfablauf: docs/operations.md, Abschnitt „Kündigungen über den Kündigungsbutton“. cancel_at nur setzen, wenn die Angaben zu den Kontodaten passen; sonst an die Konto-Adresse rückfragen.`,
  })
}

type Deps = {
  db?: Record<string, any> | null
  send?: typeof sendNotificationEmail
  now?: Date
  /** True if the address belongs to a known account; default: user_contacts. */
  knownAddress?: (email: string) => Promise<boolean>
  /** Limit for the customer mail (per recipient and global); default: lib/cancellation-rate-limit. */
  allowMail?: (email: string) => Promise<boolean>
  /** False when the client is over its limit: the declaration is stored, but no customer mail goes out. */
  clientAllowed?: boolean
  /** Limit for the support copy (global only). */
  allowSupport?: () => Promise<boolean>
  /** Account address of the contract holder, if the declaration names a known account; default: user_contacts. */
  holderAddress?: (record: CancellationRecord) => Promise<{ email: string; via: "discord_id" | "email" } | null>
}

const holderAddressIn = (db: Record<string, any>) => async (record: CancellationRecord) => {
  if (record.discordId && /^\d{17,20}$/.test(record.discordId)) {
    const byId = await db.userContact.findFirst({ where: { discordId: record.discordId }, select: { email: true } })
    if (byId?.email) return { email: String(byId.email).toLowerCase(), via: "discord_id" as const }
  }
  const byEmail = await db.userContact.findFirst({ where: { email: record.email }, select: { email: true } })
  return byEmail?.email ? { email: String(byEmail.email).toLowerCase(), via: "email" as const } : null
}

const knownAddressIn = (db: Record<string, any>) => async (email: string) => {
  const contact = await db.userContact.findFirst({ where: { email }, select: { discordId: true } })
  return Boolean(contact)
}

/**
 * Mail part, run after the response: looks up the address, sends the
 * customer mail if allowed, stores the channel and forwards to support. The
 * caller never learns the channel (security review: no account enumeration).
 */
const deliverConfirmation = async (record: CancellationRecord, db: Record<string, any>, deps: Deps) => {
  const send = deps.send ?? sendNotificationEmail
  let known = false
  try {
    known = await (deps.knownAddress ?? knownAddressIn(db))(record.email)
  } catch (error) {
    logError("[VectoBeat] Could not look up the cancellation address:", error)
  }
  if (!known) {
    record.channel = "page_unknown_address"
  } else if (deps.clientAllowed === false) {
    record.channel = "page_limit"
  } else if (!(await (deps.allowMail ?? ((email: string) => allowMailTo(email)))(record.email))) {
    record.channel = "page_limit"
  } else {
    const mail = customerConfirmationMail(record)
    const delivered = await send({ to: record.email, subject: mail.subject, html: mail.html, preview: mail.subject })
    record.confirmationSent = Boolean(delivered?.delivered)
    record.channel = record.confirmationSent ? "email" : "page_failed"
  }
  // F3: tell the holder of a recognised account, at the account address.
  try {
    const holder = await (deps.holderAddress ?? holderAddressIn(db))(record)
    if (holder) {
      record.holder = holder.via
      if (holder.email !== record.email && (await (deps.allowMail ?? ((email: string) => allowMailTo(email)))(holder.email))) {
        const notice = holderNoticeMail(record)
        await send({ to: holder.email, subject: notice.subject, html: notice.html, preview: notice.subject })
      }
    }
  } catch (error) {
    logError("[VectoBeat] Could not notify the contract holder:", error)
  }
  try {
    await db.contractCancellation.update({
      where: { id: record.id },
      data: { confirmationChannel: record.channel, ...(record.confirmationSent ? { confirmationSentAt: new Date() } : {}) },
    })
  } catch (error) {
    logError("[VectoBeat] Could not store the cancellation confirmation channel:", error)
  }
  if (await (deps.allowSupport ?? (() => allowSupportMail()))()) {
    await send({ to: SUPPORT_EMAIL, subject: `Kündigung eingegangen: ${cancellationReference(record.id)}`, html: supportMail(record) })
  }
}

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
  const delivery = new Promise<void>((resolve) => setImmediate(resolve))
    .then(() => deliverConfirmation(record, db, deps))
    .catch((error) => logError("[VectoBeat] Cancellation confirmation failed:", error))
  return { record, delivery }
}

/** The public answer: identical in shape for every case, no channel. */
export const cancellationResponse = (record: CancellationRecord) => ({
  reference: cancellationReference(record.id),
  receivedAt: record.receivedAt.toISOString(),
  summary: cancellationSummary(record),
})

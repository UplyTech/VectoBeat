import { createHash, randomBytes, randomUUID } from "node:crypto"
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
 * Owner decision 19.11.2026: only the email address is required. Every
 * entered address gets a confirmation of receipt (Abs. 4) with fixed text.
 * If the address belongs to an account or a Stripe customer, the mail also
 * holds a one-time link "Kündigung zum Laufzeitende bestätigen" (7 days,
 * stored as hash only, see lib/cancellation-confirm.ts); other addresses get
 * the receipt without link (automatic review). Page and response are the same
 * in both cases. Name, contract and reason are
 * typed in freely and never go into a mail, so the form is no mail relay.
 * Mails are capped per recipient and globally; above a cap the declaration is
 * still stored and confirmed on the page.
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
export type ConfirmationChannel = "email" | "page_limit" | "page_failed"

export type CancellationRecord = CancellationInput & {
  id: string
  receivedAt: Date
  confirmationSent: boolean
  channel?: ConfirmationChannel
  /** How the contract holder was recognised (server-side only). */
  holder?: "discord_id" | "email"
  /** One-time token of the confirmation link; only in memory and in the mail, stored as hash. */
  confirmToken?: string
}

/** Validity of the confirmation link. */
export const CONFIRM_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000
export const hashConfirmToken = (token: string) => createHash("sha256").update(token).digest("hex")
const SITE_URL = () => (process.env.NEXT_PUBLIC_URL || "https://vectobeat.uplytech.de").replace(/\/$/, "")
export const confirmLink = (token: string, language: CancellationLanguage) =>
  `${SITE_URL()}/vertraege-kuendigen/bestaetigen?token=${encodeURIComponent(token)}${language === "en" ? "&lang=en" : ""}`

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
  // Owner decision: only the email address is required.
  if (!EMAIL.test(email)) return { ok: false, error: "email" }
  if (discordId && !DISCORD_SNOWFLAKE.test(discordId)) return { ok: false, error: "discordId" }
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
    ...(record.contract ? [[t.contract, record.contract]] : []),
    [t.endAt, formatEnd(record.endAt, record.language)],
    ...(record.name ? [[t.name, record.name]] : []),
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
  const link = record.confirmToken ? confirmLink(record.confirmToken, record.language) : null
  const body = (esc: (value: string) => string, bold: (value: string) => string, linkTo: (label: string, url: string) => string) => {
    const list = lines.map(([label, value]) => `- ${bold(`${esc(label)}:`)} ${esc(value)}`).join("\n")
    const confirm = link
      ? de
        ? `\n\nMit diesem Link beenden wir laufende Abos, die zu dieser E-Mail-Adresse gehören, automatisch zum Ende der Laufzeit. Er gilt 7 Tage und nur einmal:\n\n${linkTo("Kündigung zum Laufzeitende bestätigen", link)}\n\nOhne Klick bleibt deine Kündigung trotzdem wirksam eingegangen; dann ordnen wir sie von Hand deinem Vertrag zu und schreiben dir das Enddatum.`
        : `\n\nWith this link we end running subscriptions that belong to this email address automatically at the end of the term. It is valid for 7 days and works once:\n\n${linkTo("Confirm cancellation at the end of the term", link)}\n\nWithout a click your cancellation has still been received; we then match it to your contract by hand and write to you with the end date.`
      : ""
    return de
      ? `Hallo,\n\nwir haben deine Kündigung über „Verträge hier kündigen“ erhalten. Sie gilt mit dem Absenden als eingegangen:\n\n${list}${confirm}\n\nDen vollständigen Inhalt deiner Erklärung haben wir mit dem Eingangszeitpunkt gespeichert; er wurde dir nach dem Absenden auf der Bestätigungsseite angezeigt. Bis zum Ende der Laufzeit kannst du den Plan weiter nutzen.\n\nHast du nicht gekündigt? Dann klicke nicht auf den Link und antworte bitte an ${esc(SUPPORT_EMAIL)}.\n\n${esc(PROVIDER.tradeName)}, ${esc(SUPPORT_EMAIL)}`
      : `Hello,\n\nwe have received your cancellation sent with "Cancel contracts here". It counts as received when you sent it:\n\n${list}${confirm}\n\nWe stored the full content of your declaration with the time of receipt; it was shown to you on the confirmation page after sending. You can keep using the plan until the end of the term.\n\nDid you not cancel? Then do not click the link and please reply to ${esc(SUPPORT_EMAIL)}.\n\n${esc(PROVIDER.tradeName)}, ${esc(SUPPORT_EMAIL)}`
  }
  const subject = de ? "Eingangsbestätigung deiner Kündigung bei VectoBeat" : "Confirmation of receipt of your VectoBeat cancellation"
  return {
    subject,
    text: body(
      (value) => value,
      (value) => value,
      (label, url) => `${label}: ${url}`,
    ),
    html: renderMarkdownEmail({
      title: de ? "Kündigung eingegangen" : "Cancellation received",
      intro: de ? "Eingangsbestätigung nach § 312k Abs. 4 BGB" : "Confirmation of receipt (Section 312k(4) BGB)",
      markdown: body(md, (value) => `**${value}**`, (label, url) => `[${md(label)}](${url})`),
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
  /** Limit for the customer mail (per recipient and global); default: lib/cancellation-rate-limit. */
  allowMail?: (email: string) => Promise<boolean>
  /** False when the client is over its limit: the declaration is stored, but no customer mail goes out. */
  clientAllowed?: boolean
  /** Limit for the support copy (global only). */
  allowSupport?: () => Promise<boolean>
  /** True if the address belongs to an account or a Stripe customer; default: user_contacts, then Stripe. */
  matchAddress?: (email: string) => Promise<boolean>
  /** Account address of the contract holder, if the declaration names a known account; default: user_contacts. */
  holderAddress?: (record: CancellationRecord) => Promise<{ email: string; via: "discord_id" | "email" } | null>
}

/** Account (user_contacts) or Stripe customer with this email address. */
export const matchAddressIn = (db: Record<string, any>) => async (email: string) => {
  const contact = await db.userContact.findFirst({ where: { email }, select: { discordId: true } })
  if (contact) return true
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { stripe } = require("./stripe") as typeof import("./stripe")
    const customers = await stripe.customers.list({ email, limit: 1 })
    return customers.data.length > 0
  } catch (error) {
    logError("[VectoBeat] Could not look up the cancellation address at Stripe:", error)
    return false
  }
}

const holderAddressIn = (db: Record<string, any>) => async (record: CancellationRecord) => {
  if (record.discordId && /^\d{17,20}$/.test(record.discordId)) {
    const byId = await db.userContact.findFirst({ where: { discordId: record.discordId }, select: { email: true } })
    if (byId?.email) return { email: String(byId.email).toLowerCase(), via: "discord_id" as const }
  }
  const byEmail = await db.userContact.findFirst({ where: { email: record.email }, select: { email: true } })
  return byEmail?.email ? { email: String(byEmail.email).toLowerCase(), via: "email" as const } : null
}

/**
 * Mail part, run after the response: sends the customer mail if the caps
 * allow it, tells a recognised account holder, stores the channel and
 * forwards to support. The caller never learns the channel.
 */
const deliverConfirmation = async (record: CancellationRecord, db: Record<string, any>, deps: Deps) => {
  const send = deps.send ?? sendNotificationEmail
  let matched = false
  try {
    matched = await (deps.matchAddress ?? matchAddressIn(db))(record.email)
  } catch (error) {
    logError("[VectoBeat] Could not match the cancellation address:", error)
  }
  if (!matched) {
    // No account and no Stripe customer: receipt without link, token unusable.
    record.confirmToken = undefined
    try {
      await db.contractCancellation.update({ where: { id: record.id }, data: { confirmTokenHash: null, confirmTokenExpiresAt: null } })
    } catch (error) {
      logError("[VectoBeat] Could not drop the unused confirmation token:", error)
    }
  }
  if (deps.clientAllowed === false) {
    record.channel = "page_limit"
  } else if (!(await (deps.allowMail ?? ((email: string) => allowMailTo(email, Date.now(), { known: matched })))(record.email))) {
    record.channel = "page_limit"
  } else {
    const mail = customerConfirmationMail(record)
    const delivered = await send({ to: record.email, subject: mail.subject, html: mail.html, text: mail.text, preview: mail.subject })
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

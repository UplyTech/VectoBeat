import { createHash, randomBytes, randomUUID } from "node:crypto"
import { PROVIDER, SUPPORT_EMAIL } from "./legal/company"
import { escapeMarkdown as md, renderMarkdownEmail } from "./email-templates"
import { sendNotificationEmail } from "./mailer"
import { getPrismaClient } from "./prisma"
import { alarm } from "./team/alarm"
import { logError } from "./utils/error-handling"
import { allowMailTo, allowPoolAlarm, allowStoreFull, allowSupportDigest, allowSupportMail, mailQuota, type MailQuota } from "./cancellation-rate-limit"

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
/**
 * Review N4: the token travels in the fragment (#token=…), which browsers never
 * send to the server, so it stays out of access logs (Traefik, Cloudflare,
 * Next) and out of the Referer. The page reads it in the browser.
 */
export const confirmLink = (token: string, language: CancellationLanguage) =>
  `${SITE_URL()}/vertraege-kuendigen/bestaetigen${language === "en" ? "?lang=en" : ""}#token=${encodeURIComponent(token)}`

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
      language: record.language,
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
  // Review N7b: same fixed text as plain text part (esc = identity, bold = plain).
  const body = (esc: (value: string) => string, bold: (value: string) => string) =>
    de
      ? `Hallo,\n\nfür dein VectoBeat-Konto ist über „Verträge hier kündigen“ eine Kündigung eingegangen.\n\n- ${bold("Referenz:")} ${esc(reference)}\n- ${bold("Eingegangen am:")} ${esc(when)}\n\nWarst du das nicht? Dann antworte bitte an ${esc(SUPPORT_EMAIL)}. Wir ändern an deinem Vertrag nichts, bevor wir die Kündigung mit deinen Kontodaten abgeglichen haben.\n\n${esc(PROVIDER.tradeName)}`
      : `Hello,\n\na cancellation for your VectoBeat account was received via "Cancel contracts here".\n\n- ${bold("Reference:")} ${esc(reference)}\n- ${bold("Received on:")} ${esc(when)}\n\nWas this not you? Then please reply to ${esc(SUPPORT_EMAIL)}. We change nothing in your contract before we have matched the cancellation with your account details.\n\n${esc(PROVIDER.tradeName)}`
  const markdown = body(md, (value) => `**${value}**`)
  return {
    subject: de ? "Kündigung für dein VectoBeat-Konto eingegangen" : "Cancellation received for your VectoBeat account",
    text: body((value) => value, (value) => value),
    html: renderMarkdownEmail({
      language: record.language,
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
    language: "de",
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
  /** Limit for the customer mail with the reason of a refusal; default: lib/cancellation-rate-limit. */
  quota?: (email: string, known: boolean) => Promise<MailQuota>
  /** Pool for single support copies. */
  allowSupport?: () => Promise<boolean>
  /** One digest per hour for declarations without single copy. */
  allowDigest?: () => Promise<boolean>
  /** One alarm per hour when the pool for real customers is empty. */
  allowAlarm?: () => Promise<boolean>
  /** False above the hourly cap for full declarations of blocked clients (review N7d, R1). */
  allowStore?: () => Promise<boolean>
  /** One alarm per hour when that cap is reached. */
  allowStoreAlarm?: () => Promise<boolean>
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
  let quota: MailQuota = "ok"
  if (deps.clientAllowed !== false) {
    quota = deps.allowMail
      ? (await deps.allowMail(record.email)) ? "ok" : "recipient"
      : await (deps.quota ?? ((email: string, known: boolean) => mailQuota(email, Date.now(), { known })))(record.email, matched)
  }
  if (quota === "pool" && matched) {
    // N1: real customers get no mail any more; never stay silent about it.
    logError("[VectoBeat] Cancellation mail pool for customers is empty; confirmations go out on the page only", null)
    if (await (deps.allowAlarm ?? (() => allowPoolAlarm()))()) {
      await send({
        about: "needed",
        to: SUPPORT_EMAIL,
        subject: "Warnung: Kontingent für Kündigungsbestätigungen erschöpft",
        html: renderMarkdownEmail({
          language: "de",
          title: "Kontingent erschöpft",
          intro: "Kündigungsbestätigungen an Kunden gehen gerade nicht per Mail raus",
          markdown: "Das stündliche Kontingent für Mails an bekannte Adressen ist aufgebraucht. Die Erklärungen werden gespeichert und auf der Seite bestätigt, die Mails fehlen. Bitte Zugriffe prüfen (Cloudflare-Regel, docs/operations.md) und die Eingangsbestätigungen aus `contract_cancellations` nachsenden.",
        }),
        text: "Das stündliche Kontingent für Kündigungsbestätigungen an bekannte Adressen ist aufgebraucht. Bitte Zugriffe prüfen und die Bestätigungen aus contract_cancellations nachsenden.",
      })
    }
  }
  if (deps.clientAllowed === false || quota !== "ok") {
    record.channel = "page_limit"
  } else {
    const mail = customerConfirmationMail(record)
    const delivered = await send({ about: "needed", to: record.email, subject: mail.subject, html: mail.html, text: mail.text, preview: mail.subject })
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
        await send({ about: "needed", to: holder.email, subject: notice.subject, html: notice.html, text: notice.text, preview: notice.subject })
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
  // N1: single copies only for known addresses or recognised accounts from
  // clients under their limit, from their own pool. Everything else goes into the hourly digest.
  if ((matched || record.holder) && deps.clientAllowed !== false && (await (deps.allowSupport ?? (() => allowSupportMail()))())) {
    const copy = await send({ about: "needed", to: SUPPORT_EMAIL, subject: `Kündigung eingegangen: ${cancellationReference(record.id)}`, html: supportMail(record) })
    if (copy?.delivered) {
      try {
        await db.contractCancellation.update({ where: { id: record.id }, data: { supportNotifiedAt: new Date() } })
      } catch (error) {
        logError("[VectoBeat] Could not mark the support copy:", error)
      }
    }
  }
  // Review R2: the digest runs only in the hourly job (instrumentation.ts),
  // not on every declaration.
}

const DIGEST_MAX_ROWS = 500
/** Free text length of a compact declaration (review N7d). */
const COMPACT_MAX = 200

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

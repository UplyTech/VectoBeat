/** Brings the confirmation to the customer and the holder. */
import { SUPPORT_EMAIL } from "../legal/company"
import { renderMarkdownEmail } from "../email-templates"
import { sendNotificationEmail } from "../mailer"
import { logError } from "../utils/error-handling"
import { allowMailTo, allowPoolAlarm, allowSupportMail, mailQuota, type MailQuota } from "../cancellation-rate-limit"
import { cancellationReference, type CancellationRecord } from "./input"
import { customerConfirmationMail, holderNoticeMail, supportMail } from "./mails"

export type Deps = {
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
     
    const { stripe } = require("../stripe") as typeof import("../stripe")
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
export const deliverConfirmation = async (record: CancellationRecord, db: Record<string, any>, deps: Deps) => {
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

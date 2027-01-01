/**
 * "Tell me when it starts": while paid plans cannot be bought (lib/payments.ts),
 * people can leave an address for exactly one mail. Signed-in people use the
 * address of their account, which Discord has verified. Any other address counts
 * only after the link in a confirmation mail (double opt-in, as in lib/newsletter.ts).
 * Once the mail is out, the entry is deleted.
 */
import { normalizeNewsletterEmail } from "./newsletter"
import { paymentsEnabled } from "./payments"
import { RETENTION } from "./retention"
import type { UiLanguage } from "./ui-language-detect"
import { logError } from "./utils/error-handling"
import { settingsEnv } from "./settings"
import { table, newToken, hashToken, sendConfirmation, isToken, sendStart } from "./plan-notice/mails"

const RESEND_PAUSE_MS = 10 * 60 * 1000

/** A send that was cut off is tried again after this time. */
const SENDING_MS = 60 * 60 * 1000

/** Enters an address and sends the confirmation mail. False if that did not work; whether an address is known is never said. */
export const askByEmail = async (email: string, language: UiLanguage, now = new Date()): Promise<boolean> => {
  try {
    const db = table()
    if (!db) return false
    const known = await db.findUnique({ where: { email } })
    if (known?.confirmedAt || (known?.confirmationSentAt && now.getTime() - known.confirmationSentAt.getTime() < RESEND_PAUSE_MS)) return true
    const token = newToken()
    const data = { language, confirmTokenHash: hashToken(token), confirmationSentAt: now }
    if (known) await db.update({ where: { id: known.id }, data })
    else await db.create({ data: { email, unsubscribeToken: newToken(), createdAt: now, ...data } })
    return (await sendConfirmation(email, token, language)).delivered
  } catch (error) {
    logError("[VectoBeat] Plan notice not entered:", error)
    return false
  }
}

/** Enters a signed-in person. The address of an account has been verified by Discord, so the click is enough. */
export const askByAccount = async (user: { id: string; email?: string | null }, language: UiLanguage, now = new Date()): Promise<"on" | "email_needed"> => {
  const email = normalizeNewsletterEmail(user.email)
  if (!email) return "email_needed"
  const db = table()
  if (!db) throw new Error("Database unavailable")
  const data = { discordId: user.id, language, confirmedAt: now, confirmTokenHash: null }
  await db.upsert({ where: { email }, update: data, create: { email, unsubscribeToken: newToken(), createdAt: now, ...data } })
  return "on"
}

export const hasPlanNotice = async (discordId: string) => Boolean(await table()?.findFirst({ where: { discordId } }))
export const leaveByAccount = async (discordId: string) => void (await table()?.deleteMany({ where: { discordId } }))

export const confirmPlanNotice = async (token: unknown, now = new Date()) => {
  if (!isToken(token)) return false
  const db = table()
  const row = await db?.findFirst({ where: { confirmTokenHash: hashToken(token), confirmedAt: null } })
  if (!row?.confirmationSentAt || now.getTime() > row.confirmationSentAt.getTime() + RETENTION.unconfirmedNewsletterDays * 86_400_000) return false
  await db.update({ where: { id: row.id }, data: { confirmedAt: now, confirmTokenHash: null } })
  return true
}

/** Deletes the entry. */
export const leaveByToken = async (token: unknown) => {
  if (!isToken(token)) return false
  const result = await table()?.deleteMany({ where: { unsubscribeToken: token } })
  return (result?.count ?? 0) > 0
}

/** Once plans can be bought: one mail to everybody who asked, then the entry is gone. Returns how many mails went out. */
export const sendPlanNotices = async (now = new Date(), env: Record<string, string | undefined> = settingsEnv()): Promise<number> => {
  const db = paymentsEnabled(env) ? table() : null
  if (!db) return 0
  let count = 0
  const free = { OR: [{ sendingSince: null }, { sendingSince: { lt: new Date(now.getTime() - SENDING_MS) } }] }
  for (const row of await db.findMany({ where: { confirmedAt: { not: null }, ...free } })) {
    // Several servers may run this at the same time. Whoever marks the row sends the mail.
    if (!(await db.updateMany({ where: { email: row.email, ...free }, data: { sendingSince: now } })).count) continue
    const mail = await sendStart(row.email, row.unsubscribeToken, row.language as UiLanguage).catch(() => ({ delivered: false }))
    if (mail.delivered) {
      await db.deleteMany({ where: { email: row.email } })
      count += 1
    } else {
      await db.updateMany({ where: { email: row.email }, data: { sendingSince: null } })
    }
  }
  return count
}

export const startPlanNotices = (intervalMs = 60 * 60 * 1000) => {
  const run = () => void sendPlanNotices().catch((error) => logError("[VectoBeat] Plan notices failed:", error))
  run()
  const timer = setInterval(run, intervalMs)
  ;(timer as { unref?: () => void }).unref?.()
  return () => clearInterval(timer)
}

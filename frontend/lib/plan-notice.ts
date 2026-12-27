/**
 * "Tell me when it starts": while paid plans cannot be bought (lib/payments.ts),
 * people can leave an address for exactly one mail. Signed-in people use the
 * address of their account, which Discord has verified. Any other address counts
 * only after the link in a confirmation mail (double opt-in, as in lib/newsletter.ts).
 * Once the mail is out, the entry is deleted.
 */
import crypto from "crypto"
import { escapeMarkdown as md, renderMarkdownEmail } from "./email-templates"
import { pick, type Words } from "./i18n/translate"
import { sendNotificationEmail } from "./mailer"
import { normalizeNewsletterEmail } from "./newsletter"
import { paymentsEnabled } from "./payments"
import { getPrismaClient } from "./prisma"
import { RETENTION } from "./retention"
import type { UiLanguage } from "./ui-language-detect"
import { logError } from "./utils/error-handling"

const site = (process.env.NEXT_PUBLIC_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")).replace(/\/$/, "")
const RESEND_PAUSE_MS = 10 * 60 * 1000
/** A send that was cut off is tried again after this time. */
const SENDING_MS = 60 * 60 * 1000

const newToken = () => crypto.randomBytes(32).toString("base64url")
const hashToken = (token: string) => crypto.createHash("sha256").update(token).digest("hex")
const isToken = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{16,128}$/.test(value)
const pageUrl = (action: "confirm" | "unsubscribe", token: string) => `${site}/plan-notice?action=${action}&token=${encodeURIComponent(token)}`

/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
const table = () => (getPrismaClient() as unknown as Record<string, any> | null)?.planNotice ?? null

const sendConfirmation = (to: string, token: string, language: UiLanguage) => {
  const say = <T,>(words: Words<T>) => pick(words, language)
  const link = pageUrl("confirm", token)
  const days = RETENTION.unconfirmedNewsletterDays
  return sendNotificationEmail({
    about: "needed",
    to,
    subject: say({ en: "Shall we tell you when paid plans start?", de: "Sollen wir dir Bescheid sagen, wenn die Bezahlpläne starten?" }),
    preview: say({ en: `Confirm here: ${link}`, de: `Hier bestätigen: ${link}` }),
    html: renderMarkdownEmail({
      language,
      title: say({ en: "One click, then we know it is you", de: "Ein Klick, dann wissen wir, dass du es bist" }),
      markdown: `${say({
        en: `Someone entered **${md(to)}** to hear when paid plans of VectoBeat can be bought. If that was you, please confirm it. You then get one single mail, and we delete the address.`,
        de: `Jemand hat **${md(to)}** eingetragen, um zu erfahren, wann es die Bezahlpläne von VectoBeat zu kaufen gibt. Wenn du das warst, bestätige es bitte. Du bekommst dann eine einzige Mail, und wir löschen die Adresse.`,
      })}

${say({
  en: `That was not you? Then you can ignore this mail. Without your confirmation we delete the address after ${days} days.`,
  de: `Das warst du nicht? Dann kannst du diese Mail ignorieren. Ohne deine Bestätigung löschen wir die Adresse nach ${days} Tagen.`,
})}

${say({ en: "The button does not work? Then open this link:", de: "Der Knopf geht nicht? Dann öffne diesen Link:" })}
${link}
`,
      button: { label: say({ en: "Yes, tell me", de: "Ja, sagt mir Bescheid" }), url: link },
      footer: say({ en: "VectoBeat is a project of UplyTech.", de: "VectoBeat ist ein Projekt von UplyTech." }),
    }),
  })
}

const sendStart = (to: string, token: string, language: UiLanguage) => {
  const say = <T,>(words: Words<T>) => pick(words, language)
  return sendNotificationEmail({
    about: "asked",
    to,
    subject: say({ en: "Paid plans have started", de: "Die Bezahlpläne sind da" }),
    preview: say({ en: "You asked us to tell you.", de: "Du wolltest, dass wir Bescheid sagen." }),
    html: renderMarkdownEmail({
      language,
      title: say({ en: "Paid plans have started", de: "Die Bezahlpläne sind da" }),
      markdown: `${say({
        en: "You asked us to tell you: Starter and Pro can now be bought. You see what each plan contains and costs on the pricing page.",
        de: "Du wolltest, dass wir Bescheid sagen: Starter und Pro gibt es jetzt zu kaufen. Was jeder Plan enthält und kostet, siehst du auf der Preisseite.",
      })}

${say({ en: "This is the only mail about it. We are deleting your address from this list now.", de: "Das ist die einzige Mail dazu. Wir löschen deine Adresse jetzt aus dieser Liste." })} [${say({ en: "Unsubscribe", de: "Abmelden" })}](${pageUrl("unsubscribe", token)})
`,
      button: { label: say({ en: "See the plans", de: "Pläne ansehen" }), url: `${site}/pricing` },
      footer: say({ en: "VectoBeat is a project of UplyTech.", de: "VectoBeat ist ein Projekt von UplyTech." }),
    }),
    headers: { "List-Unsubscribe": `<${site}/api/plan-notice/unsubscribe?token=${encodeURIComponent(token)}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  })
}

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
export const sendPlanNotices = async (now = new Date(), env: Record<string, string | undefined> = process.env): Promise<number> => {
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

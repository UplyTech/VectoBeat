/** How long data is kept. */
import { SESSION_DAYS } from "../session"

export const RETENTION = {
  /** Statistics on page views (site_page_views). */
  pageViewMonths: 14,
  /** Sessions, counted from the end of the session (logout, revocation or cookie expiry). */
  sessionDays: 90,
  /** Login events (user_login_events). */
  loginEventDays: 90,
  /** Contact messages and support tickets, counted from the last activity. */
  supportMonths: 12,
  /**
   * Contact messages and tickets that concern a contract (see
   * isContractRelatedTicket), counted from the end of the year of the last
   * message (limitation period, §§ 195, 199 BGB).
   */
  supportContractYears: 3,
  /** Contract data (subscriptions), counted from the end of the year in which the contract ended (§§ 195, 199 BGB). */
  contractYears: 3,
  /** Concierge and success pod requests, counted from the last activity. */
  conciergeMonths: 12,
  /** Contact person of a Scale/Enterprise server: once the server has no paid plan and the entry was not changed for this long. */
  scaleContactMonths: 12,
  /** Logs of API key changes and forum actions (actor ID and name). */
  auditEventMonths: 12,
  /** Staff actions on an account (2FA unlock, viewing the sign-in history): automation_actions with guild_id "account:<id>". */
  staffAuditDays: 90,
  /** Log entries of data export requests. */
  dataExportLogDays: 30,
  /** Infractions and ban appeals. */
  moderationMonths: 12,
  /** Music learning log of the bot (music_learning_logs). */
  musicLearningDays: 90,
  /** Mails to support that somebody marked as spam. */
  spamMailDays: 30,
  /** Translations from /translate that the team declined. */
  declinedTranslationMonths: 12,
  /** Translators the team did not accept or removed, counted from that decision. */
  declinedTranslatorDays: 90,
  /** Newsletter sign-ups whose confirmation link was never clicked. */
  unconfirmedNewsletterDays: 30,
  /** Entries for "Tell me when it starts": deleted after the mail, at the latest after this time. */
  planNoticeMonths: 12,
  /** Events for UplyTech that could not be delivered, for example because the connection was switched off. */
  uplytechEventDays: 7,
} as const

/**
 * The session cookie lives 7 days (app/api/auth/discord/callback/route.ts).
 * A session that was not revoked has ended at the latest 7 days after its
 * last activity; the 90 days start then.
 */
export const SESSION_COOKIE_DAYS = SESSION_DAYS

/**
 * Criterion for the 3-year period: a ticket or contact message concerns a
 * contract when its topic or subject names billing, payment, invoice,
 * refund, subscription/plan, cancellation or withdrawal (German or English).
 * The support desk offers the topic "Billing" for exactly these cases.
 * Such messages can be needed to defend or assert claims from the contract;
 * 3 years is the regular limitation period (§ 195 BGB). Messages that also
 * count as business letters under § 257 HGB / § 147 AO need a longer period;
 * those are kept outside this database (accounting), not here.
 */
const CONTRACT_PATTERN =
  /billing|invoice|payment|refund|chargeback|subscription|\bplan\b|cancel|withdraw|rechnung|zahlung|erstattung|\babo\b|abonnement|vertrag|k(ü|ue)ndig|widerruf/i

export const isContractRelatedTicket = (ticket: { topic?: string | null; subject?: string | null }) =>
  CONTRACT_PATTERN.test(`${ticket.topic ?? ""} ${ticket.subject ?? ""}`)

const DAY_MS = 86_400_000
export const daysBefore = (now: Date, days: number) => new Date(now.getTime() - days * DAY_MS)

export const monthsBefore = (now: Date, months: number) => {
  const date = new Date(now)
  date.setUTCMonth(date.getUTCMonth() - months)
  return date
}

/**
 * Cutoff for periods that start at the end of a year (§ 199 BGB): data whose
 * date lies before 1 January of (current year - years) has passed
 * "years" full years after the end of its year.
 */
export const yearEndCutoff = (now: Date, years: number) => new Date(Date.UTC(now.getUTCFullYear() - years, 0, 1))

/** Stripe states in which a subscription still runs or can still run. */
export const LIVE_SUBSCRIPTION_STATUSES = ["active", "trialing", "past_due", "incomplete", "unpaid", "paused"]

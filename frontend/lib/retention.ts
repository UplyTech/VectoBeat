/**
 * Deletion periods from the privacy policy (lib/legal/privacy.ts), enforced
 * by a job. Change a period here and in the policy text together; the test
 * tests/retention-purge.test.ts and tests/legal-texts.test.ts check both.
 *
 * The job follows the pattern of purgeExpiredQueueSnapshots in lib/db.ts:
 * one deleteMany per table, errors are logged and do not stop the others.
 */
import { getPrismaClient } from "./prisma"
import { SESSION_DAYS } from "./session"
import { logError } from "./utils/error-handling"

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
const daysBefore = (now: Date, days: number) => new Date(now.getTime() - days * DAY_MS)
const monthsBefore = (now: Date, months: number) => {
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

export type RetentionResult = {
  sitePageViews: number
  userSessions: number
  userLoginEvents: number
  staffAuditEntries: number
  contractCancellations: number
  contactMessages: number
  userInfractions: number
  banAppeals: number
  musicLearningLogs: number
  newsletterUnconfirmed: number
  planNotices: number
  subscriptions: number
  scaleAccountContacts: number
  conciergeRequests: number
  successPodRequests: number
  apiTokenEvents: number
  forumEvents: number
  communityReports: number
  dataExportRequests: number
  supportMails: number
  teamAudit: number
  translationSuggestions: number
  translators: number
  supportAccess: number
  alwaysOnRequests: number
  uplytechEvents: number
  settingHistory: number
  errors: string[]
}

 
type RetentionClient = Record<string, any> | null | undefined

export const purgeExpiredPersonalData = async (
  now: Date = new Date(),
  client: RetentionClient = getPrismaClient(),
): Promise<RetentionResult> => {
  const result: RetentionResult = {
    sitePageViews: 0,
    userSessions: 0,
    userLoginEvents: 0,
    staffAuditEntries: 0,
    contractCancellations: 0,
    contactMessages: 0,
    userInfractions: 0,
    banAppeals: 0,
    musicLearningLogs: 0,
    newsletterUnconfirmed: 0,
    planNotices: 0,
    subscriptions: 0,
    scaleAccountContacts: 0,
    conciergeRequests: 0,
    successPodRequests: 0,
    apiTokenEvents: 0,
    forumEvents: 0,
    communityReports: 0,
    dataExportRequests: 0,
    supportMails: 0,
    teamAudit: 0,
    translationSuggestions: 0,
    translators: 0,
    supportAccess: 0,
    alwaysOnRequests: 0,
    uplytechEvents: 0,
    settingHistory: 0,
    errors: [],
  }
  if (!client) return result
  const db = client as Record<string, any>

  const step = async (key: Exclude<keyof RetentionResult, "errors">, work: () => Promise<number>) => {
    try {
      result[key] = await work()
    } catch (error) {
      result.errors.push(key)
      logError(`[VectoBeat] Retention job failed for ${key}:`, error)
    }
  }
  const count = (value: { count?: number } | null | undefined) => value?.count ?? 0

  await step("sitePageViews", async () =>
    count(await db.sitePageView.deleteMany({ where: { createdAt: { lt: monthsBefore(now, RETENTION.pageViewMonths) } } })),
  )

  await step("userSessions", async () => {
    const endedBefore = daysBefore(now, RETENTION.sessionDays)
    return count(
      await db.userSession.deleteMany({
        where: {
          OR: [
            { revokedAt: { lt: endedBefore } },
            { revokedAt: null, lastActive: { lt: daysBefore(endedBefore, SESSION_COOKIE_DAYS) } },
          ],
        },
      }),
    )
  })

  await step("userLoginEvents", async () =>
    count(await db.userLoginEvent.deleteMany({ where: { createdAt: { lt: daysBefore(now, RETENTION.loginEventDays) } } })),
  )

  // Only the staff log on accounts (recordAccountSecurityAudit); guild
  // automation entries are not touched here.
  await step("staffAuditEntries", async () =>
    count(
      await db.automationAction.deleteMany({
        where: { guildId: { startsWith: "account:" }, createdAt: { lt: daysBefore(now, RETENTION.staffAuditDays) } },
      }),
    ),
  )

  await step("contactMessages", async () => {
    const candidates: Array<{ id: string; topic: string | null; subject: string | null; updatedAt: Date }> =
      await db.contactMessage.findMany({
        where: { updatedAt: { lt: monthsBefore(now, RETENTION.supportMonths) } },
        select: { id: true, topic: true, subject: true, updatedAt: true },
      })
    const contractCutoff = yearEndCutoff(now, RETENTION.supportContractYears)
    const expired = candidates
      .filter((ticket) => !isContractRelatedTicket(ticket) || ticket.updatedAt < contractCutoff)
      .map((ticket) => ticket.id)
    if (!expired.length) return 0
    // The foreign key cascades in MySQL; deleting the replies first keeps the
    // job correct on databases without the constraint.
    await db.contactMessageThread.deleteMany({ where: { ticketId: { in: expired } } })
    await db.ticketNote.deleteMany({ where: { ticketId: { in: expired } } })
    await db.supportMail.deleteMany({ where: { ticketId: { in: expired } } })
    await db.teamIssueLink.deleteMany({ where: { kind: "ticket", ref: { in: expired } } })
    return count(await db.contactMessage.deleteMany({ where: { id: { in: expired } } }))
  })

  await step("userInfractions", async () => {
    const cutoff = monthsBefore(now, RETENTION.moderationMonths)
    const old: Array<{ id: string }> = await db.userInfraction.findMany({
      where: { createdAt: { lt: cutoff } },
      select: { id: true },
    })
    const oldIds = old.map((row) => row.id)
    result.banAppeals = count(
      await db.banAppeal.deleteMany({
        where: oldIds.length ? { OR: [{ createdAt: { lt: cutoff } }, { infractionId: { in: oldIds } }] } : { createdAt: { lt: cutoff } },
      }),
    )
    if (!oldIds.length) return 0
    return count(await db.userInfraction.deleteMany({ where: { id: { in: oldIds } } }))
  })

  await step("musicLearningLogs", async () =>
    count(await db.musicLearningLog.deleteMany({ where: { createdAt: { lt: daysBefore(now, RETENTION.musicLearningDays) } } })),
  )

  await step("newsletterUnconfirmed", async () =>
    count(
      await db.newsletterSubscriber.deleteMany({
        where: { confirmedAt: null, confirmationSentAt: { lt: daysBefore(now, RETENTION.unconfirmedNewsletterDays) } },
      }),
    ),
  )

  await step("planNotices", async () =>
    count(
      await db.planNotice.deleteMany({
        where: {
          OR: [
            { confirmedAt: null, confirmationSentAt: { lt: daysBefore(now, RETENTION.unconfirmedNewsletterDays) } },
            { createdAt: { lt: monthsBefore(now, RETENTION.planNoticeMonths) } },
          ],
        },
      }),
    ),
  )

  // Declarations from the cancellation button (§ 312k BGB) are contract
  // data: 3 years from the end of the year of receipt.
  await step("contractCancellations", async () =>
    count(
      await db.contractCancellation.deleteMany({
        where: { receivedAt: { lt: yearEndCutoff(now, RETENTION.contractYears) } },
      }),
    ),
  )

  // Contract data: 3 years from the end of the year in which the contract
  // ended. Invoices stay with Stripe (8 years) and are not affected.
  await step("subscriptions", async () =>
    count(
      await db.subscription.deleteMany({
        where: {
          currentPeriodEnd: { lt: yearEndCutoff(now, RETENTION.contractYears) },
          NOT: { status: { in: LIVE_SUBSCRIPTION_STATUSES } },
        },
      }),
    ),
  )

  await step("scaleAccountContacts", async () => {
    const live: Array<{ guildId: string }> = await db.subscription.findMany({
      where: { status: { in: LIVE_SUBSCRIPTION_STATUSES } },
      select: { guildId: true },
    })
    const liveGuilds = [...new Set(live.map((row) => row.guildId))]
    const stale = { updatedAt: { lt: monthsBefore(now, RETENTION.scaleContactMonths) } }
    return count(
      await db.scaleAccountContact.deleteMany({
        where: liveGuilds.length ? { ...stale, NOT: { guildId: { in: liveGuilds } } } : stale,
      }),
    )
  })

  await step("conciergeRequests", async () => {
    const cutoff = monthsBefore(now, RETENTION.conciergeMonths)
    return count(
      await db.conciergeRequest.deleteMany({
        where: { createdAt: { lt: cutoff }, OR: [{ resolvedAt: null }, { resolvedAt: { lt: cutoff } }] },
      }),
    )
  })

  await step("successPodRequests", async () => {
    const old: Array<{ id: string }> = await db.successPodRequest.findMany({
      where: { updatedAt: { lt: monthsBefore(now, RETENTION.conciergeMonths) } },
      select: { id: true },
    })
    const oldIds = old.map((row) => row.id)
    if (!oldIds.length) return 0
    // The timeline cascades in MySQL; deleting it first also works without the constraint.
    await db.successPodEvent.deleteMany({ where: { requestId: { in: oldIds } } })
    return count(await db.successPodRequest.deleteMany({ where: { id: { in: oldIds } } }))
  })

  await step("apiTokenEvents", async () =>
    count(await db.apiTokenEvent.deleteMany({ where: { createdAt: { lt: monthsBefore(now, RETENTION.auditEventMonths) } } })),
  )

  await step("forumEvents", async () =>
    count(await db.forumEvent.deleteMany({ where: { createdAt: { lt: monthsBefore(now, RETENTION.auditEventMonths) } } })),
  )

  // Settled reports are moderation data. Open ones stay until somebody has looked at them.
  await step("communityReports", async () =>
    count(await db.communityReport.deleteMany({ where: { status: { in: ["removed", "kept"] }, createdAt: { lt: monthsBefore(now, RETENTION.moderationMonths) } } })),
  )

  // Accepted translations are part of the website and stay.
  await step("translationSuggestions", async () =>
    count(await db.translationSuggestion.deleteMany({ where: { status: "declined", updatedAt: { lt: monthsBefore(now, RETENTION.declinedTranslationMonths) } } })),
  )

  await step("translators", async () =>
    count(await db.translator.deleteMany({ where: { state: "out", decidedAt: { lt: daysBefore(now, RETENTION.declinedTranslatorDays) } } })),
  )

  // "never" is a wish of the server and holds until somebody takes it back.
  await step("supportAccess", async () =>
    count(await db.supportAccess.deleteMany({ where: { NOT: { state: "never" }, createdAt: { lt: monthsBefore(now, RETENTION.supportMonths) } } })),
  )

  await step("alwaysOnRequests", async () =>
    count(await db.alwaysOnRequest.deleteMany({ where: { NOT: { state: "granted" }, createdAt: { lt: monthsBefore(now, RETENTION.supportMonths) } } })),
  )

  // Mails that belong to a ticket go together with it, see above.
  await step("supportMails", async () =>
    count(
      await db.supportMail.deleteMany({
        where: {
          ticketId: null,
          OR: [{ receivedAt: { lt: monthsBefore(now, RETENTION.supportMonths) } }, { status: "spam", receivedAt: { lt: daysBefore(now, RETENTION.spamMailDays) } }],
        },
      }),
    ),
  )

  await step("teamAudit", async () =>
    count(await db.teamAudit.deleteMany({ where: { createdAt: { lt: monthsBefore(now, RETENTION.auditEventMonths) } } })),
  )

  await step("settingHistory", async () => (await import("./settings/store")).tidyHistory(db, now))

  await step("uplytechEvents", async () =>
    count(await db.uplytechEvent.deleteMany({ where: { createdAt: { lt: daysBefore(now, RETENTION.uplytechEventDays) } } })),
  )

  await step("dataExportRequests", async () =>
    count(await db.dataExportRequest.deleteMany({ where: { createdAt: { lt: daysBefore(now, RETENTION.dataExportLogDays) } } })),
  )

  return result
}
 

export const RETENTION_INTERVAL_MS = 6 * 60 * 60 * 1000

 
type SchedulerDeps = {
  run?: (_now: Date) => Promise<RetentionResult>
  now?: () => Date
  setInterval?: (_fn: () => void, _ms: number) => ReturnType<typeof setInterval>
  clearInterval?: (_timer: ReturnType<typeof setInterval>) => void
}
 

/**
 * Runs the job once at start and then every 6 hours. Started from
 * instrumentation.ts in the Node.js runtime. Several instances may run it at
 * the same time; deleteMany with a fixed cutoff is safe to repeat.
 */
export const startRetentionScheduler = (deps: SchedulerDeps = {}) => {
  const run = deps.run ?? ((now: Date) => purgeExpiredPersonalData(now))
  const now = deps.now ?? (() => new Date())
  const schedule = deps.setInterval ?? setInterval
  const cancel = deps.clearInterval ?? clearInterval

  const tick = () => {
    run(now()).catch((error) => logError("[VectoBeat] Retention job failed:", error))
  }
  tick()
  const timer = schedule(tick, RETENTION_INTERVAL_MS)
  // Do not keep a process alive just for this job (tests, shutdown).
  ;(timer as { unref?: () => void }).unref?.()
  return () => cancel(timer as NodeJS.Timeout)
}

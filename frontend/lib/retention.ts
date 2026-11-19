/**
 * Deletion periods from the privacy policy (lib/legal/privacy.ts), enforced
 * by a job. Change a period here and in the policy text together; the test
 * tests/retention-purge.test.ts and tests/legal-texts.test.ts check both.
 *
 * The job follows the pattern of purgeExpiredQueueSnapshots in lib/db.ts:
 * one deleteMany per table, errors are logged and do not stop the others.
 */
import { getPrismaClient } from "./prisma"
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
  /** Contact messages and tickets that concern a contract (see isContractRelatedTicket). */
  supportContractYears: 3,
  /** Infractions and ban appeals. */
  moderationMonths: 12,
  /** Music learning log of the bot (music_learning_logs). */
  musicLearningDays: 90,
  /** Newsletter sign-ups whose confirmation link was never clicked. */
  unconfirmedNewsletterDays: 30,
} as const

/**
 * The session cookie lives 7 days (app/api/auth/discord/callback/route.ts).
 * A session that was not revoked has ended at the latest 7 days after its
 * last activity; the 90 days start then.
 */
export const SESSION_COOKIE_DAYS = 7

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

export type RetentionResult = {
  sitePageViews: number
  userSessions: number
  userLoginEvents: number
  contactMessages: number
  userInfractions: number
  banAppeals: number
  musicLearningLogs: number
  newsletterUnconfirmed: number
  errors: string[]
}

/* eslint-disable @typescript-eslint/no-explicit-any */
type RetentionClient = Record<string, any> | null | undefined

export const purgeExpiredPersonalData = async (
  now: Date = new Date(),
  client: RetentionClient = getPrismaClient(),
): Promise<RetentionResult> => {
  const result: RetentionResult = {
    sitePageViews: 0,
    userSessions: 0,
    userLoginEvents: 0,
    contactMessages: 0,
    userInfractions: 0,
    banAppeals: 0,
    musicLearningLogs: 0,
    newsletterUnconfirmed: 0,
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

  await step("contactMessages", async () => {
    const candidates: Array<{ id: string; topic: string | null; subject: string | null; updatedAt: Date }> =
      await db.contactMessage.findMany({
        where: { updatedAt: { lt: monthsBefore(now, RETENTION.supportMonths) } },
        select: { id: true, topic: true, subject: true, updatedAt: true },
      })
    const contractCutoff = monthsBefore(now, RETENTION.supportContractYears * 12)
    const expired = candidates
      .filter((ticket) => !isContractRelatedTicket(ticket) || ticket.updatedAt < contractCutoff)
      .map((ticket) => ticket.id)
    if (!expired.length) return 0
    // The foreign key cascades in MySQL; deleting the replies first keeps the
    // job correct on databases without the constraint.
    await db.contactMessageThread.deleteMany({ where: { ticketId: { in: expired } } })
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

  return result
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export const RETENTION_INTERVAL_MS = 6 * 60 * 60 * 1000

/* eslint-disable no-unused-vars */
type SchedulerDeps = {
  run?: (_now: Date) => Promise<RetentionResult>
  now?: () => Date
  setInterval?: (_fn: () => void, _ms: number) => ReturnType<typeof setInterval>
  clearInterval?: (_timer: ReturnType<typeof setInterval>) => void
}
/* eslint-enable no-unused-vars */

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
  return () => cancel(timer)
}

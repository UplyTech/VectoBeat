/** Visits, sessions and sign-ins. */
import { monthsBefore, RETENTION, daysBefore, SESSION_COOKIE_DAYS } from "../periods"
import type { PurgeTools } from "./steps"

export const purgeVisits = async ({ db, now, step, count }: PurgeTools) => {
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
}

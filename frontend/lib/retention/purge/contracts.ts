/** Contracts, notices and contacts of plans. */
import { monthsBefore, RETENTION, daysBefore, yearEndCutoff, LIVE_SUBSCRIPTION_STATUSES } from "../periods"
import type { PurgeTools } from "./steps"

export const purgeContracts = async ({ db, now, step, count }: PurgeTools) => {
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
}

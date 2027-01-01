/** Tickets and moderation. */
import { monthsBefore, RETENTION, yearEndCutoff, isContractRelatedTicket } from "../periods"
import type { PurgeTools } from "./steps"

export const purgeSupport = async ({ db, now, step, count, result }: PurgeTools) => {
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
}

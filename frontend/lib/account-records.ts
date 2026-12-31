import type { Db } from "./community/core"

/**
 * For the data export: what else is stored about a person outside the account. Cancellations are found by
 * the verified address of the account, never by the Discord ID in them: anybody can type in any ID there.
 */
export const exportRecords = async (discordId: string, addresses: Array<string | null | undefined>, db: Db) => {
  const emails = [...new Set(addresses.map((value) => value?.trim().toLowerCase()).filter((value): value is string => Boolean(value)))]
  const [planNotices, infractions, banAppeals, cancellations, newsletter]: Db[][] = await Promise.all([
    db.planNotice.findMany({ where: { discordId }, select: { email: true, language: true, createdAt: true, confirmedAt: true } }),
    // Who of the team has decided is data about somebody else.
    db.userInfraction.findMany({ where: { discordId }, select: { type: true, reason: true, createdAt: true } }),
    db.banAppeal.findMany({ where: { discordId }, select: { status: true, message: true, createdAt: true } }),
    emails.length ? db.contractCancellation.findMany({ where: { email: { in: emails } }, select: { name: true, email: true, discordId: true, contract: true, kind: true, reason: true, endAt: true, receivedAt: true, confirmedAt: true } }) : [],
    emails.length ? db.newsletterSubscriber.findMany({ where: { email: { in: emails } }, select: { email: true, name: true, confirmedAt: true } }) : [],
  ])
  return { planNotices, infractions, banAppeals, cancellations, newsletter }
}

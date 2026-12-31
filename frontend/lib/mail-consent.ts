import type { UserNotification } from "@prisma/client"
import { getPrismaClient } from "./prisma"
import { logError } from "./utils/error-handling"

/** The switches under "Mails from us" in the account, with what counts before anybody has touched them. */
export const MAIL_TOPICS = {
  releaseNotes: true,
  maintenanceAlerts: true,
  downtimeAlerts: true,
  securityNotifications: true,
  betaProgram: false,
  communityEvents: false,
} as const satisfies Partial<Record<keyof UserNotification, boolean>>
export type MailTopic = keyof typeof MAIL_TOPICS
export const isMailTopic = (value: unknown): value is MailTopic => typeof value === "string" && Object.hasOwn(MAIL_TOPICS, value)

/**
 * Why a mail is sent. Every mail has to say it (lib/mailer.ts):
 * - "needed": contract, safety of the account, answer to a request. Comes in any case.
 * - "asked": the person has ordered exactly this mail and can stop it with its own link or switch.
 * - a topic: only if the switch of the person allows it.
 */
export type MailReason = "needed" | "asked" | MailTopic

type ConsentDb = {
  userContact: { findMany: (_query: { where: { email: string }; select: { discordId: true } }) => Promise<Array<{ discordId: string }>> }
  userNotification: { findMany: (_query: { where: { discordId: { in: string[] } } }) => Promise<Array<Partial<UserNotification>>> }
}

/**
 * May this address get a mail about the topic? Addresses without an account have no
 * switches; they get mail only because they signed up for it. `askedAt` is that sign-up:
 * it counts if it is newer than the last change of the switches. When the switches cannot
 * be read, the mail is not sent.
 */
export const mailAllowed = async (to: string, topic: MailTopic, { askedAt, db = getPrismaClient() as unknown as ConsentDb | null }: { askedAt?: Date | null; db?: ConsentDb | null } = {}) => {
  try {
    if (!db) return false
    const accounts = await db.userContact.findMany({ where: { email: to.trim().toLowerCase() }, select: { discordId: true } })
    if (accounts.length === 0) return true
    const rows = await db.userNotification.findMany({ where: { discordId: { in: accounts.map((account) => account.discordId) } } })
    return accounts.every(({ discordId }) => {
      const row = rows.find((entry) => entry.discordId === discordId)
      if (row?.[topic] ?? MAIL_TOPICS[topic]) return true
      return Boolean(askedAt && (!row?.updatedAt || askedAt > row.updatedAt))
    })
  } catch (error) {
    logError("[VectoBeat] Mail switches could not be read, the mail is not sent:", error)
    return false
  }
}

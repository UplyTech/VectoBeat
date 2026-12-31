/**
 * Account deletion (Art. 17 GDPR; review M4). Deletes or anonymises the
 * personal data of one account in a single transaction. What stays, and why,
 * is described in the privacy policy (§ 17):
 * - contract data (subscriptions) until the end of its period (lib/retention.ts),
 *   invoices with Stripe for 8 years (§ 147 AO, § 14b UStG);
 * - support tickets and moderation data until their own deletion periods;
 * - forum threads that others answered and ideas that others voted for stay,
 *   without name and ID (lib/community/own-data.ts).
 * A paid plan that still runs blocks the deletion; it has to be cancelled first.
 */
import { forgetCommunity } from "./community/own-data"
import { getPrismaClient } from "./prisma"
import { LIVE_SUBSCRIPTION_STATUSES } from "./retention"
import { GRANT_PREFIX } from "./uplytech/grant-id"
import { decryptJson, isEncryptionAvailable } from "./encryption"

export const ACCOUNT_DELETION_CONFIRMATION = "DELETE"
export const DELETED_AUTHOR_NAME = "Deleted account"

export type AccountDeletionResult =
  | { ok: true; deleted: Record<string, number> }
  | { ok: false; reason: "no_database" | "active_subscription" }

 
type DeletionClient = Record<string, any> | null | undefined

type EncryptedProfile = { encryptedPayload?: string | null; iv?: string | null; authTag?: string | null } | null

/** Discord email from the encrypted profile payload, or null. */
export const discordEmailFromProfile = (record: EncryptedProfile): string | null => {
  if (!record?.encryptedPayload || !record.iv || !record.authTag || !isEncryptionAvailable) return null
  try {
    const payload = decryptJson<{ email?: unknown }>({ payload: record.encryptedPayload, iv: record.iv, tag: record.authTag })
    return typeof payload?.email === "string" ? payload.email : null
  } catch {
    return null
  }
}

const normalizeEmail = (value: unknown) =>
  typeof value === "string" && value.trim() ? value.trim().toLowerCase() : null

export const deleteUserAccount = async (
  discordId: string,
  client: DeletionClient = getPrismaClient(),
  readDiscordEmail: (record: EncryptedProfile) => string | null = discordEmailFromProfile,
): Promise<AccountDeletionResult> => {
  if (!client) return { ok: false, reason: "no_database" }
  const db = client as Record<string, any>

  const deleted: Record<string, number> = {}
  const count = (value: { count?: number } | null | undefined) => value?.count ?? 0

  // The plan check runs inside the transaction (security review S7). Under
  // Serializable, MySQL turns the count into a locking read (shared next-key
  // locks on the discord_id index), so a concurrent subscription insert by the
  // Stripe webhook waits until the deletion is done (review N2).
  const blocked = await db.$transaction(async (tx: Record<string, any>) => {
    const live = await tx.subscription.count({
      where: { discordId, status: { in: LIVE_SUBSCRIPTION_STATUSES }, NOT: { id: { startsWith: GRANT_PREFIX } } },
    })
    if (live > 0) return true
    // A plan that UplyTech has given for nothing is no contract and goes with the account.
    deleted.grantedPlan = count(await tx.subscription.deleteMany({ where: { discordId, id: { startsWith: GRANT_PREFIX } } }))

    // Newsletter sign-ups under the contact email and under the Discord
    // email of the account (security review S9); read before the deletes.
    const contact = await tx.userContact.findUnique({ where: { discordId } })
    const profile = await tx.userProfile.findUnique({
      where: { discordId },
      select: { encryptedPayload: true, iv: true, authTag: true },
    })
    const emails = [...new Set([normalizeEmail(contact?.email), normalizeEmail(readDiscordEmail(profile))])].filter(
      (value): value is string => Boolean(value),
    )

    const byUser = [
      "userSession",
      "userLoginEvent",
      "userBackupCode",
      "userPasswordHistory",
      "userLinkedAccount",
      "userSecurity",
      "userNotification",
      "userPrivacy",
      "userPreference",
      "userBotSetting",
      "userProfileSetting",
      "userContact",
      "userRole",
      "dataExportRequest",
      "userProfile",
      "userConnection",
      "pushDevice",
      "uplytechAccount",
      "settingAccess",
    ]
    for (const model of byUser) {
      deleted[model] = count(await tx[model].deleteMany({ where: { discordId } }))
    }

    // Twitch or an overlay of a server ends with the account that has connected it.
    deleted.serverConnection = count(await tx.serverConnection.deleteMany({ where: { createdBy: discordId } }))
    deleted.blogComment = count(await tx.blogComment.deleteMany({ where: { authorId: discordId } }))
    deleted.blogReactionVote = count(await tx.blogReactionVote.deleteMany({ where: { authorId: discordId } }))
    Object.assign(deleted, await forgetCommunity(discordId, tx, DELETED_AUTHOR_NAME))
    // What was accepted stays on the pages, without the person. Everything else goes.
    deleted.translationSuggestion = count(await tx.translationSuggestion.deleteMany({ where: { authorId: discordId, NOT: { status: "accepted" } } }))
    await tx.translationSuggestion.updateMany({ where: { authorId: discordId }, data: { authorId: null, authorName: null } })
    deleted.newsletterSubscriber = emails.length
      ? count(await tx.newsletterSubscriber.deleteMany({ where: { email: { in: emails } } }))
      : 0
    deleted.planNotice = count(await tx.planNotice.deleteMany({ where: emails.length ? { OR: [{ discordId }, { email: { in: emails } }] } : { discordId } }))
    return false
  }, { isolationLevel: "Serializable" })

  if (blocked) return { ok: false, reason: "active_subscription" }
  return { ok: true, deleted }
}
 

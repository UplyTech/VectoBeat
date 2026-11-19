/**
 * Account deletion (Art. 17 GDPR; review M4). Deletes or anonymises the
 * personal data of one account in a single transaction. What stays, and why,
 * is described in the privacy policy (§ 17):
 * - contract data (subscriptions) until the end of its period (lib/retention.ts),
 *   invoices with Stripe for 8 years (§ 147 AO, § 14b UStG);
 * - support tickets and moderation data until their own deletion periods;
 * - forum threads that others answered stay, without name and ID.
 * A paid plan that still runs blocks the deletion; it has to be cancelled first.
 */
import { getPrismaClient } from "./prisma"
import { LIVE_SUBSCRIPTION_STATUSES } from "./retention"

export const ACCOUNT_DELETION_CONFIRMATION = "DELETE"
export const DELETED_AUTHOR_NAME = "Deleted account"

export type AccountDeletionResult =
  | { ok: true; deleted: Record<string, number> }
  | { ok: false; reason: "no_database" | "active_subscription" }

/* eslint-disable @typescript-eslint/no-explicit-any */
type DeletionClient = Record<string, any> | null | undefined

export const deleteUserAccount = async (
  discordId: string,
  client: DeletionClient = getPrismaClient(),
): Promise<AccountDeletionResult> => {
  if (!client) return { ok: false, reason: "no_database" }
  const db = client as Record<string, any>

  const deleted: Record<string, number> = {}
  const count = (value: { count?: number } | null | undefined) => value?.count ?? 0

  // The plan check runs inside the transaction (security review S7), so a
  // checkout finishing at the same moment cannot leave a plan without account.
  const blocked = await db.$transaction(async (tx: Record<string, any>) => {
    const live = await tx.subscription.count({
      where: { discordId, status: { in: LIVE_SUBSCRIPTION_STATUSES } },
    })
    if (live > 0) return true

    const contact = await tx.userContact.findUnique({ where: { discordId } })
    const email = typeof contact?.email === "string" && contact.email.trim() ? contact.email.trim().toLowerCase() : null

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
    ]
    for (const model of byUser) {
      deleted[model] = count(await tx[model].deleteMany({ where: { discordId } }))
    }

    deleted.blogComment = count(await tx.blogComment.deleteMany({ where: { authorId: discordId } }))
    deleted.blogReactionVote = count(await tx.blogReactionVote.deleteMany({ where: { authorId: discordId } }))
    deleted.forumPost = count(await tx.forumPost.deleteMany({ where: { authorId: discordId } }))
    deleted.forumThread = count(
      await tx.forumThread.updateMany({ where: { authorId: discordId }, data: { authorId: null, authorName: DELETED_AUTHOR_NAME } }),
    )
    deleted.newsletterSubscriber = email
      ? count(await tx.newsletterSubscriber.deleteMany({ where: { email } }))
      : 0
    return false
  })

  if (blocked) return { ok: false, reason: "active_subscription" }
  return { ok: true, deleted }
}
/* eslint-enable @typescript-eslint/no-explicit-any */

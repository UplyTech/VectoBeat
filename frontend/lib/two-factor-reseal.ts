import { getPrismaClient } from "./prisma"
import { openTwoFactorSecret, sealTwoFactorSecret } from "./two-factor-secret"
import { logError } from "./utils/error-handling"

type Row = { discordId: string; twoFactorSecret: string | null }
type ResealDb = {
  userSecurity: {
    findMany: (_query: object) => Promise<Row[]>
    updateMany: (_query: { where: { discordId: string; twoFactorSecret: string }; data: { twoFactorSecret: string } }) => Promise<{ count: number }>
  }
}

const PAGE = 200

/**
 * Brings the 2FA secrets of all accounts to the present form and key, also of those who have not signed in for
 * a long time. Afterwards an old key is no longer needed. A secret that nobody can open stays as it is.
 */
export const resealTwoFactorSecrets = async (db = getPrismaClient() as unknown as ResealDb | null) => {
  const result = { renewed: 0, unreadable: 0 }
  if (!db || !(process.env.TWO_FACTOR_ENCRYPTION_KEY || process.env.DATA_ENCRYPTION_KEY)) return result
  for (let after = ""; ; ) {
    const rows = await db.userSecurity.findMany({
      where: { twoFactorSecret: { not: null }, discordId: { gt: after } },
      select: { discordId: true, twoFactorSecret: true },
      orderBy: { discordId: "asc" },
      take: PAGE,
    })
    for (const { discordId, twoFactorSecret: stored } of rows) {
      if (!stored) continue
      const { secret, needsReseal } = openTwoFactorSecret(stored)
      if (!secret) result.unreadable += 1
      // Only while it is still the same one: the owner may be setting up 2FA anew at this moment.
      else if (needsReseal) result.renewed += (await db.userSecurity.updateMany({ where: { discordId, twoFactorSecret: stored }, data: { twoFactorSecret: sealTwoFactorSecret(secret) } })).count
    }
    if (rows.length < PAGE) return result
    after = rows[rows.length - 1].discordId
  }
}

export const startTwoFactorReseal = () => {
  void resealTwoFactorSecrets()
    .then(({ renewed, unreadable }) => {
      if (renewed) console.info(`[VectoBeat] 2FA secrets sealed again: ${renewed}`)
      if (unreadable) logError(`[VectoBeat] ${unreadable} 2FA secrets cannot be opened with the present keys (docs/settings.md)`, null)
    })
    .catch((error) => logError("[VectoBeat] 2FA secrets were not checked:", error))
}

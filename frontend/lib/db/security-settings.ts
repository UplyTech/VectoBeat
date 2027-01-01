/** Two-factor sign-in and alerts of a person. */
import { Prisma } from "@prisma/client"
import { openTwoFactorSecret, sealTwoFactorSecret } from "../two-factor-secret"
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"
import { countBackupCodes } from "./backup-codes"
import { countActiveSessions } from "./sessions"

interface UserSecuritySettings {
  twoFactorEnabled: boolean
  twoFactorSecret: string | null
  /** 2FA has to be set up again (it was on without a secret, R6-6). */
  twoFactorSetupRequired: boolean
  loginAlerts: boolean
  backupCodesRemaining: number
  activeSessions: number
  lastPasswordChange: string | null
}

const securityDefaults: UserSecuritySettings = {
  twoFactorEnabled: false,
  twoFactorSecret: null,
  twoFactorSetupRequired: false,
  loginAlerts: true,
  backupCodesRemaining: 0,
  activeSessions: 0,
  lastPasswordChange: null,
}

/**
 * Security settings of an account. Fails closed (R6-5): a database error is
 * thrown, never answered with the defaults, so no caller can mistake an
 * outage for "2FA off". Without a configured database there is nothing to
 * read and the defaults apply (sessions are rejected then anyway).
 */
export const getUserSecurity = async (discordId: string): Promise<UserSecuritySettings> => {
  const db = getPool()
  if (!db) {
    return securityDefaults
  }

  try {
    const row = await db.userSecurity.findUnique({
      where: { discordId },
    })
    const [backupCount, sessionCount] = await Promise.all([countBackupCodes(discordId), countActiveSessions(discordId)])

    const storedSecret = row?.twoFactorSecret || null
    const secret = storedSecret ? await readTwoFactorSecret(discordId, storedSecret) : null
    const markedOn = row?.twoFactorEnabled ?? securityDefaults.twoFactorEnabled
    // R6-6: "on" without a secret can never be passed; it counts as off and
    // asks for a new setup instead of locking the owner out. A stored secret
    // that cannot be decrypted (wrong key) is not "missing": 2FA stays on
    // and no code is accepted (fail-closed).
    const missingSecret = markedOn && !storedSecret
    return {
      twoFactorEnabled: markedOn && !missingSecret,
      twoFactorSecret: secret,
      twoFactorSetupRequired: missingSecret || Boolean(row?.twoFactorSetupRequired),
      loginAlerts: row?.loginAlerts ?? securityDefaults.loginAlerts,
      backupCodesRemaining: backupCount,
      activeSessions: sessionCount,
      lastPasswordChange: row?.lastPasswordChange ? row.lastPasswordChange.toISOString() : null,
    }
  } catch (error) {
    logDbError("[VectoBeat] Failed to load security settings:", error)
    throw new Error("Security settings are unavailable")
  }
}

/**
 * Writes only the fields present in `updates` (R6-5); nothing is filled in
 * from a previous read. Throws when the write fails. Returns the settings as
 * stored afterwards.
 */
export const updateUserSecurity = async (
  discordId: string,
  updates: Partial<UserSecuritySettings>,
): Promise<UserSecuritySettings> => {
  const data: Record<string, unknown> = {}
  if (typeof updates.twoFactorEnabled === "boolean") {
    data.twoFactorEnabled = updates.twoFactorEnabled
    // Turning 2FA on (setup + verify) completes a required new setup.
    if (updates.twoFactorEnabled) data.twoFactorSetupRequired = false
  }
  // R6-10: the secret is stored encrypted only.
  if ("twoFactorSecret" in updates) data.twoFactorSecret = updates.twoFactorSecret ? sealTwoFactorSecret(updates.twoFactorSecret) : null
  if (typeof updates.loginAlerts === "boolean") data.loginAlerts = updates.loginAlerts
  if ("lastPasswordChange" in updates) {
    const value = updates.lastPasswordChange ? new Date(updates.lastPasswordChange) : null
    if (value === null || !Number.isNaN(value.getTime())) data.lastPasswordChange = value
  }

  const db = getPool()
  if (!db) {
    return { ...securityDefaults, ...(data as Partial<UserSecuritySettings>), lastPasswordChange: updates.lastPasswordChange ?? null }
  }

  try {
    const upsert = (client: Pick<typeof db, "userSecurity">) =>
      client.userSecurity.upsert({
        where: { discordId },
        update: data as Prisma.UserSecurityUpdateInput,
        create: { discordId, ...data } as Prisma.UserSecurityCreateInput,
      })
    if ("twoFactorEnabled" in data) {
      // R7-2: turning 2FA on or off (and a new setup) invalidates every
      // backup code; codes minted before, e.g. from a stolen earlier
      // session, must never pass the challenge of the new 2FA.
      await db.$transaction(async (tx) => {
        await tx.userBackupCode.deleteMany({ where: { discordId } })
        await upsert(tx)
      })
    } else {
      await upsert(db)
    }
  } catch (error) {
    logDbError("[VectoBeat] Failed to update security settings:", error)
    throw new Error("Security settings could not be saved")
  }

  return getUserSecurity(discordId)
}

/**
 * Decrypts a stored TOTP secret (R6-10). Plaintext from before and values
 * sealed with an older key are sealed again with the current key
 * (compare-and-set on the stored value, so a concurrent change wins).
 * Returns null when the value cannot be decrypted.
 */
export const readTwoFactorSecret = async (discordId: string, stored: string): Promise<string | null> => {
  const opened = openTwoFactorSecret(stored)
  if (opened.secret && opened.needsReseal) {
    try {
      const db = getPool()
      if (db) {
        await db.userSecurity.updateMany({
          where: { discordId, twoFactorSecret: stored },
          data: { twoFactorSecret: sealTwoFactorSecret(opened.secret) },
        })
      }
    } catch (error) {
      logDbError("[VectoBeat] Failed to re-encrypt the 2FA secret:", error)
    }
  }
  return opened.secret
}

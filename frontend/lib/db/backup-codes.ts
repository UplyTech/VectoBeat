/** Spare codes for two-factor sign-in. */
import { decryptText, isEncryptionAvailable } from "../encryption"
import { generateBackupCode, hashBackupCode, normalizeBackupCode, sameBackupCode, verifyBackupCodeHash } from "../backup-codes"
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"

const BACKUP_CODE_TOTAL = 10

interface BackupCodeRow {
  id: string
  encryptedCode: string | null
  iv: string | null
  authTag: string | null
  codeHash: string | null
  usedAt: Date | null
  createdAt: Date
}

// Codes from before R6-12 were stored encrypted; they stay usable until the
// next regeneration replaces them with hashed ones.
const decryptBackupCode = (row: BackupCodeRow) =>
  row.encryptedCode && row.iv && row.authTag
    ? decryptText({ payload: row.encryptedCode, iv: row.iv, tag: row.authTag })
    : null

/**
 * Unused backup codes that can still be shown: only codes stored encrypted
 * before R6-12. Hashed codes are shown once, when they are generated.
 */
export const listBackupCodes = async (discordId: string): Promise<string[]> => {
  try {
    const db = getPool()
    if (!db || !isEncryptionAvailable) {
      return []
    }

    const rows = await db.userBackupCode.findMany({
      where: { discordId, usedAt: null },
      orderBy: { createdAt: "asc" },
    })

    return rows
      .map((row) => decryptBackupCode(row))
      .filter((code): code is string => Boolean(code))
  } catch (error) {
    logDbError("[VectoBeat] Failed to load backup codes:", error)
    return []
  }
}

export const countBackupCodes = async (discordId: string) => {
  try {
    const db = getPool()
    if (!db) return 0

    return db.userBackupCode.count({
      where: { discordId, usedAt: null },
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to count backup codes:", error)
    return 0
  }
}

/**
 * Replaces the account's backup codes with ten new ones and returns them.
 * Only salted scrypt hashes are stored (R6-12); the codes cannot be shown
 * again later.
 */
export const regenerateBackupCodes = async (discordId: string): Promise<string[]> => {
  try {
    const db = getPool()
    if (!db) {
      return []
    }

    const codes = Array.from({ length: BACKUP_CODE_TOTAL }, () => generateBackupCode())
    const hashes = await Promise.all(codes.map((code) => hashBackupCode(code)))
    await db.$transaction(async (tx) => {
      await tx.userBackupCode.deleteMany({ where: { discordId } })
      for (const codeHash of hashes) {
        await tx.userBackupCode.create({ data: { discordId, codeHash } })
      }
    })

    return codes
  } catch (error) {
    logDbError("[VectoBeat] Failed to regenerate backup codes:", error)
    throw new Error("Backup codes could not be generated")
  }
}

/**
 * Uses up one backup code (R6-12). Every unused code of the account is
 * checked, so the time does not depend on which one matches; the match is
 * marked used with a compare-and-set, so a code works exactly once even
 * under parallel requests. A success also clears the window counter and the
 * backoff lock, like a valid TOTP code.
 */
export const consumeBackupCode = async (discordId: string, input: unknown): Promise<boolean> => {
  const code = normalizeBackupCode(input)
  if (!code) return false
  try {
    const db = getPool()
    if (!db) return false
    const rows = (await db.userBackupCode.findMany({ where: { discordId, usedAt: null } })) as BackupCodeRow[]
    const results = await Promise.all(
      rows.map(async (row) => {
        if (row.codeHash) return verifyBackupCodeHash(code, row.codeHash)
        const legacy = decryptBackupCode(row)
        return legacy ? sameBackupCode(legacy.toUpperCase(), code) : false
      }),
    )
    const match = rows.find((_row, index) => results[index])
    if (!match) return false
    const used = await db.userBackupCode.updateMany({ where: { id: match.id, usedAt: null }, data: { usedAt: new Date() } })
    if (used.count === 0) return false
    await db.userSecurity.updateMany({
      where: { discordId },
      data: { twoFactorFailedAttempts: 0, twoFactorLockedUntil: null, twoFactorWindowStart: null },
    })
    return true
  } catch (error) {
    logDbError("[VectoBeat] Failed to check backup code:", error)
    return false
  }
}

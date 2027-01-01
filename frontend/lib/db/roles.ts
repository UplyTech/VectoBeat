/** Roles of people on the website. */
import { normalizeRole, type UserRole as NormalizedRole } from "../utils/normalization"
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"

export type UserRole = NormalizedRole
export const DEFAULT_ROLE: UserRole = "member"

export const getUserRole = async (discordId: string): Promise<UserRole> => {
  try {
    const db = getPool()
    if (!db) {
      return DEFAULT_ROLE
    }

    const roleRecord = await db.userRole.upsert({
      where: { discordId },
      update: {},
      create: {
        discordId,
        role: DEFAULT_ROLE,
      },
    })

    return normalizeRole(roleRecord.role)
  } catch (error) {
    logDbError("[VectoBeat] Failed to load user role:", error)
    return DEFAULT_ROLE
  }
}

export const setUserRole = async (discordId: string, role: UserRole) => {
  try {
    const db = getPool()
    if (!db) return DEFAULT_ROLE

    const normalizedRole = normalizeRole(role)

    const record = await db.userRole.upsert({
      where: { discordId },
      update: { role: normalizedRole },
      create: { discordId, role: normalizedRole },
    })

    return normalizeRole(record.role)
  } catch (error) {
    logDbError("[VectoBeat] Failed to update user role:", error)
    return DEFAULT_ROLE
  }
}

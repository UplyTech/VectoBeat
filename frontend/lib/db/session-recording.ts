/** Writes a new sign-in down. */
import { Prisma } from "@prisma/client"
import { logError as logDbError } from "../utils/error-handling"
import { truncateIp } from "../ip-truncate"
import { getPool } from "./shared"

interface RecordSessionParams {
  discordId: string
  sessionHash: string
  userAgent?: string | null
  ipAddress?: string | null
  location?: string | null
  /** True when the account has 2FA on: the session stays pending until the TOTP challenge succeeds. */
  twoFactorPending?: boolean
}

interface RecordSessionResult {
  allowed: boolean
  isNew: boolean
  sessionId: string | null
}

export const recordLoginSession = async (rawParams: RecordSessionParams): Promise<RecordSessionResult> => {
  // Data minimisation: sessions keep only the shortened IP, like sign-in events.
  const params = { ...rawParams, ipAddress: truncateIp(rawParams.ipAddress) }
  try {
    const db = getPool()
    if (!db) {
      return { allowed: true, isNew: false, sessionId: null }
    }

    const uniqueWhere: Prisma.UserSessionWhereUniqueInput = {
      user_sessions_discord_id_session_hash_key: {
        discordId: params.discordId,
        sessionHash: params.sessionHash,
      },
    }

    const existing = await db.userSession.findUnique({
      where: uniqueWhere,
      select: { id: true, revokedAt: true },
    })

    if (existing) {
      if (existing.revokedAt) {
        return { allowed: false, isNew: false, sessionId: existing.id }
      }

      await db.userSession.update({
        where: uniqueWhere,
        data: {
          userAgent: params.userAgent || null,
          ipAddress: params.ipAddress || null,
          location: params.location || null,
          lastActive: new Date(),
          createdAt: new Date(),
          twoFactorPending: Boolean(params.twoFactorPending),
        },
      })

      return { allowed: true, isNew: false, sessionId: existing.id }
    }

    // Security review F10: every sign-in gets its own session. Sessions are no
    // longer merged by shortened IP plus browser string: both are shared by many
    // people (same /24 network, same browser build), so a merge could hand one
    // person's session row to another. Consequence: the session list shows one
    // entry per sign-in until old ones expire or are revoked.

    const inserted = await db.userSession.create({
      data: {
        discordId: params.discordId,
        sessionHash: params.sessionHash,
        userAgent: params.userAgent || null,
        ipAddress: params.ipAddress || null,
        location: params.location || null,
        twoFactorPending: Boolean(params.twoFactorPending),
      },
      select: { id: true },
    })

    return { allowed: true, isNew: true, sessionId: inserted.id }
  } catch (error) {
    logDbError("[VectoBeat] Failed to record login session:", error)
    return { allowed: true, isNew: false, sessionId: null }
  }
}

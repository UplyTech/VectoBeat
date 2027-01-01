/** Who has access to a server. */
import { Prisma } from "@prisma/client"
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"
import { matchesActor, apiUse, type SecurityAccessLogRecord } from "./security-access/events"

export type { SecurityAccessLogRecord } from "./security-access/events"

type SecurityAccessOptions = {
  limit?: number
  from?: Date | null
  to?: Date | null
  actor?: string | null
  /** The verified caller. Only their own sign-ins appear (M9). */
  viewerDiscordId?: string | null
}

export const listSecurityAccessLogs = async (
  guildId: string,
  options: SecurityAccessOptions = {},
): Promise<SecurityAccessLogRecord[]> => {
  try {
    const db = getPool()
    if (!db) return []
    const limit = Math.max(25, Math.min(500, options.limit ?? 100))
    const fetchSpan = Math.min(400, limit * 2)
    const actorFilter = options.actor?.toLowerCase().trim() || null

    // M9 (owner decision 19.11.2026): server admins see no sign-ins of other
    // people, not even of the guild's plan owners. The log lists the
    // caller's own sign-ins next to the guild's API token use; staff read
    // other accounts only through the audited admin route.
    const ownerIdArray = options.viewerDiscordId ? [options.viewerDiscordId] : []

    const loginWhere: Prisma.UserLoginEventWhereInput | null = ownerIdArray.length
      ? {
        discordId: { in: ownerIdArray },
        ...(options.from || options.to
          ? {
            createdAt: {
              ...(options.from ? { gte: options.from } : {}),
              ...(options.to ? { lte: options.to } : {}),
            },
          }
          : {}),
      }
      : null

    const loginRows = loginWhere
      ? await db.userLoginEvent.findMany({
        where: loginWhere,
        orderBy: { createdAt: "desc" },
        take: fetchSpan,
      })
      : []

    const profileMap = new Map<string, string>()
    if (ownerIdArray.length) {
      const profiles = await db.userProfile.findMany({
        where: { discordId: { in: ownerIdArray } },
        select: { discordId: true, displayName: true, username: true },
      })
      profiles.forEach((profile) => {
        const name = profile.displayName || profile.username || profile.discordId
        profileMap.set(profile.discordId, name)
      })
    }

    const loginEvents: SecurityAccessLogRecord[] = loginRows.map((row) => ({
      id: `login-${row.id}`,
      type: "panel_login",
      actorId: row.discordId,
      actorName: profileMap.get(row.discordId) || row.discordId,
      source: "control-panel",
      description: row.notified ? "Login (alert sent)" : "Login",
      ipAddress: row.ipAddress ?? null,
      location: row.location ?? null,
      userAgent: row.userAgent ?? null,
      createdAt: row.createdAt.toISOString(),
    }))

    const apiWhere: Prisma.ApiTokenEventWhereInput = {
      guildId,
      action: "used",
      ...(options.from || options.to
        ? {
          createdAt: {
            ...(options.from ? { gte: options.from } : {}),
            ...(options.to ? { lte: options.to } : {}),
          },
        }
        : {}),
    }
    if (actorFilter) {
      apiWhere.OR = [
        { actorName: { contains: actorFilter } },
        { actorId: { contains: actorFilter } },
      ]
    }

    const apiRows = await db.apiTokenEvent.findMany({
      where: apiWhere,
      orderBy: { createdAt: "desc" },
      take: fetchSpan,
    })

    const loginFiltered = loginEvents.filter((event) => matchesActor(event, actorFilter))
    const apiFiltered = apiRows.map(apiUse).filter((event) => matchesActor(event, actorFilter))

    const combined = [...loginFiltered, ...apiFiltered]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit)

    return combined
  } catch (error) {
    logDbError("[VectoBeat] Failed to list security access logs:", error)
    return []
  }
}

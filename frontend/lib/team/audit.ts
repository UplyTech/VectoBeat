import type { Prisma } from "@prisma/client"
import { getPrismaClient } from "@/lib/prisma"
import { logError } from "@/lib/utils/error-handling"
import { TeamError } from "./errors"
import type { TeamArea } from "./roles"

export type TeamActor = { discordId: string; name?: string | null }
type AuditDb = Pick<NonNullable<ReturnType<typeof getPrismaClient>>, "teamAudit"> | null

/**
 * Writes down who changes what, before it happens. Without the entry nothing
 * is changed. `details` holds names of fields and numbers, no message texts,
 * no addresses and no passwords.
 */
export const auditTeam = async (
  actor: TeamActor,
  area: TeamArea,
  action: string,
  target?: string | number | null,
  details?: Record<string, string | number | boolean | null>,
  db: AuditDb = getPrismaClient(),
) => {
  try {
    if (!db) throw new Error("no database")
    const entry = await db.teamAudit.create({
      data: {
        actorId: actor.discordId,
        actorName: actor.name?.slice(0, 100) || null,
        area,
        action,
        target: target == null ? null : String(target).slice(0, 191),
        ...(details ? { details: details as Prisma.InputJsonValue } : {}),
      },
    })
    return entry.id
  } catch (error) {
    logError("[VectoBeat] Team action refused, the log cannot be written:", error)
    throw new TeamError(503, "log_unavailable")
  }
}

/** Runs a change with its log entry and marks afterwards whether it worked. */
export const audited = async <R>(
  entry: { actor: TeamActor; area: TeamArea; action: string; target?: string | number | null; details?: Record<string, string | number | boolean | null> },
  work: () => Promise<R>,
  db: AuditDb = getPrismaClient(),
): Promise<R> => {
  const id = await auditTeam(entry.actor, entry.area, entry.action, entry.target, entry.details, db)
  const close = (ok: boolean) => db?.teamAudit.update({ where: { id }, data: { ok } }).catch((error: unknown) => logError("[VectoBeat] Team log entry not completed:", error))
  try {
    const result = await work()
    await close(true)
    return result
  } catch (error) {
    await close(false)
    throw error
  }
}

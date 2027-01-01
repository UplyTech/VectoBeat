/** Turns rows into events. */
import type { ApiTokenEvent, AutomationAction } from "@prisma/client"
import { asJsonObject } from "../json"

export type SecurityAuditEventRecord = {
  id: string
  type: "command" | "api" | "admin"
  source: string
  actorId: string | null
  actorName: string | null
  description: string | null
  createdAt: string
  metadata: Record<string, any> | null
}

export const automationEvent = (row: AutomationAction): SecurityAuditEventRecord => {
  const metadata = asJsonObject<Record<string, any>>(row.metadata) ?? null
  const actorName = typeof metadata?.actorName === "string" ? metadata.actorName : null
  const actorFromMeta =
    actorName ??
    (typeof metadata?.actor === "string" ? metadata.actor : null) ??
    (typeof metadata?.user === "string" ? metadata.user : null)
  const actorId =
    typeof metadata?.actorId === "string"
      ? metadata.actorId
      : typeof metadata?.userId === "string"
        ? metadata.userId
        : null
  return {
    id: `automation-${row.id}`,
    type: row.category === "throttle" ? "command" : "admin",
    source: row.action,
    actorId,
    actorName: actorFromMeta,
    description: row.description ?? null,
    createdAt: row.createdAt.toISOString(),
    metadata,
  }
}

export const apiEvent = (row: ApiTokenEvent): SecurityAuditEventRecord => {
  const metadata = asJsonObject<Record<string, any>>(row.metadata) ?? null
  const label = typeof metadata?.label === "string" ? metadata.label : null
  const description = label ? `Token ${label} ${row.action}` : `Token ${row.action}`
  return {
    id: `api-${row.id}`,
    type: "api",
    source: row.action,
    actorId: row.actorId ?? null,
    actorName: row.actorName ?? null,
    description,
    createdAt: row.createdAt.toISOString(),
    metadata,
  }
}

export const matchesActor = (event: SecurityAuditEventRecord, actorFilter: string | null) => {
  if (!actorFilter) return true
  const values = [
    event.actorName,
    event.actorId,
    typeof event.metadata?.actor === "string" ? event.metadata.actor : null,
    typeof event.metadata?.actorId === "string" ? event.metadata.actorId : null,
    typeof event.metadata?.user === "string" ? event.metadata.user : null,
    typeof event.metadata?.userId === "string" ? event.metadata.userId : null,
  ]
  return values.some((value) => value?.toLowerCase().includes(actorFilter))
}

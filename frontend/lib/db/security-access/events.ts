/** Turns rows into events. */
import type { ApiTokenEvent } from "@prisma/client"
import { asJsonObject } from "../json"

export type SecurityAccessLogRecord = {
  id: string
  type: "panel_login" | "api_token"
  actorId: string | null
  actorName: string | null
  source: string
  description: string | null
  ipAddress: string | null
  location: string | null
  userAgent: string | null
  createdAt: string
}

export const apiUse = (row: ApiTokenEvent): SecurityAccessLogRecord => {
  const metadata = asJsonObject<Record<string, any>>(row.metadata) ?? {}
  const tokenLabel =
    (typeof metadata?.tokenLabel === "string" && metadata.tokenLabel) ||
    (typeof metadata?.label === "string" && metadata.label) ||
    null
  // Data minimisation: an API token use shows only the time and the
  // token name; no IP address, place, browser or endpoint.
  return {
    id: `api-${row.id}`,
    type: "api_token",
    actorId: null,
    actorName: tokenLabel,
    source: "api",
    description: tokenLabel ? `Token ${tokenLabel} used` : "API token used",
    ipAddress: null,
    location: null,
    userAgent: null,
    createdAt: row.createdAt.toISOString(),
  }
}

export const matchesActor = (event: SecurityAccessLogRecord, actorFilter: string | null) => {
  if (!actorFilter) return true
  const values = [
    event.actorName,
    event.actorId,
    event.ipAddress,
    event.location,
    event.source,
  ]
  return values.some((value) => value?.toLowerCase().includes(actorFilter))
}

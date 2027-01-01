/** Writes down who used a key. */
import type { NextRequest } from "next/server"
import { recordApiTokenEvent } from "../db"
import { resolveClientIp, resolveClientLocation } from "../request-metadata"
import type { ServerApiToken } from "../server-settings"
import { AUDIT_PAUSE_MS, type Scope } from "./owners"

/** Programs may ask every few seconds: reads are recorded once per ten minutes, changes always. */
export const recorder = (audit: typeof recordApiTokenEvent) => {
  const lastAudit = new Map<string, number>()
  return async (request: NextRequest, guildId: string, token: ServerApiToken, endpoint: string, scope: Scope) => {
    if (scope === "queue.read") {
      const key = `${token.id} ${endpoint}`
      const now = Date.now()
      if (now - (lastAudit.get(key) ?? 0) < AUDIT_PAUSE_MS) return
      if (lastAudit.size > 5_000) lastAudit.clear()
      lastAudit.set(key, now)
    }
    await audit({
      guildId,
      tokenId: token.id,
      action: "used",
      actorId: null,
      actorName: "api",
      metadata: {
        endpoint,
        scopes: [scope],
        tokenLabel: token.label,
        ipAddress: resolveClientIp(request),
        location: resolveClientLocation(request),
        userAgent: request.headers.get("user-agent") || null,
      },
    })
  }
}

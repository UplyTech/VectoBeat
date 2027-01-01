/** Makes a key. */
import { randomBytes, randomUUID } from "crypto"
import { NextResponse, type NextRequest } from "next/server"
import { sanitizeScopes } from "@/lib/api-scopes"
import type { Tools } from "./tools"
import { sanitizeLabel, isAuthorizedByToken, ensureApiAccess, hashToken, toMaskedToken, type StoredToken } from "./token"

export const createToken = ({ verifyAccess, fetchSettings, saveSettings, recordEvent }: Tools) => async (request: NextRequest) => {
  const body = await request.json().catch(() => null)
  const guildId = typeof body?.guildId === "string" ? body.guildId.trim() : ""
  const discordId = typeof body?.discordId === "string" ? body.discordId.trim() : ""
  const label = sanitizeLabel(body?.label)
  const requestedScopes = sanitizeScopes(body?.scopes)
  const tokenAuthorized = await isAuthorizedByToken(request)
  if (!guildId || !label || (!discordId && !tokenAuthorized)) {
    return NextResponse.json({ error: "invalid_payload" }, { status: 400 })
  }
  const actorDiscordId = discordId || "system"
  let actorName = actorDiscordId
  let actorId = actorDiscordId
  if (!tokenAuthorized) {
    const access = await verifyAccess(request, discordId!, guildId)
    if (!access.ok) {
      return NextResponse.json({ error: access.code }, { status: access.status })
    }
    if (!ensureApiAccess(access.tier)) {
      return NextResponse.json({ error: "plan_required" }, { status: 403 })
    }
    actorName = access.user?.username || access.user?.email || actorDiscordId
    actorId = access.user?.id || actorDiscordId
  }

  const settings = await fetchSettings(guildId)
  const existing = Array.isArray((settings as any)?.apiTokens) ? ((settings as any).apiTokens as StoredToken[]) : []
  if (existing.length >= 10) {
    return NextResponse.json({ error: "token_limit" }, { status: 400 })
  }

  const rawToken = `vb_${randomBytes(24).toString("hex")}`
  const ttlDays = typeof (settings as any)?.apiTokenTtlDays === "number" ? (settings as any).apiTokenTtlDays : 0
  const expiresAt = ttlDays > 0 ? new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000).toISOString() : null
  const record: StoredToken = {
    id: randomUUID(),
    label,
    hash: hashToken(rawToken),
    lastFour: rawToken.slice(-4),
    createdAt: new Date().toISOString(),
    rotatedAt: null,
    lastUsedAt: null,
    scopes: requestedScopes,
    createdBy: discordId,
    status: "active",
    expiresAt,
    leakDetected: false,
  }

  const nextTokens = [...existing, record]
  await saveSettings(guildId, actorDiscordId, { apiTokens: nextTokens })

  await recordEvent({
    guildId,
    tokenId: record.id,
    action: "created",
    actorId,
    actorName,
    metadata: { label, scopes: requestedScopes, expiresAt },
  })

  return NextResponse.json({
    token: rawToken,
    record: toMaskedToken(record),
  })
}

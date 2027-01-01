/** Deletes a key. */
import { NextResponse, type NextRequest } from "next/server"
import type { Tools } from "./tools"
import { isAuthorizedByToken, ensureApiAccess, notify, type StoredToken } from "./token"

export const deleteToken = ({ verifyAccess, fetchSettings, saveSettings, recordEvent }: Tools) => async (request: NextRequest) => {
  const body = await request.json().catch(() => null)
  const guildId = typeof body?.guildId === "string" ? body.guildId.trim() : ""
  const discordId = typeof body?.discordId === "string" ? body.discordId.trim() : ""
  const tokenId = typeof body?.tokenId === "string" ? body.tokenId.trim() : ""
  const tokenAuthorized = await isAuthorizedByToken(request)
  if (!guildId || !tokenId || (!discordId && !tokenAuthorized)) {
    return NextResponse.json({ error: "invalid_payload" }, { status: 400 })
  }
  let actorName = discordId || "system"
  let actorId = discordId || "system"
  if (!tokenAuthorized) {
    const access = await verifyAccess(request, discordId!, guildId)
    if (!access.ok) {
      return NextResponse.json({ error: access.code }, { status: access.status })
    }
    if (!ensureApiAccess(access.tier)) {
      return NextResponse.json({ error: "plan_required" }, { status: 403 })
    }
    actorName = access.user?.username || access.user?.email || actorName
    actorId = access.user?.id || actorId
  }

  const settings = await fetchSettings(guildId)
  const existing = Array.isArray((settings as any)?.apiTokens) ? ((settings as any).apiTokens as StoredToken[]) : []
  const target = existing.find((token) => token.id === tokenId)
  const nextTokens = existing.filter((token) => token.id !== tokenId)
  await saveSettings(guildId, discordId || "system", { apiTokens: nextTokens })
  if (target) {
    await recordEvent({
      guildId,
      tokenId: tokenId,
      action: "revoked",
      actorId,
      actorName,
      metadata: { label: target.label },
    })
    await notify(undefined, "revoked", target.label)
  }
  return NextResponse.json({ ok: true })
}

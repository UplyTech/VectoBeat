/** Renews, switches and marks a key. */
import { NextResponse, type NextRequest } from "next/server"
import type { Tools } from "./tools"
import { isAuthorizedByToken, ensureApiAccess, toMaskedToken, type StoredToken } from "./token"
import { changeToken } from "./change"

export const patchToken = ({ verifyAccess, fetchSettings, recordEvent, saveSettings }: Tools) => async (request: NextRequest) => {
  const body = await request.json().catch(() => null)
  const guildId = typeof body?.guildId === "string" ? body.guildId.trim() : ""
  const discordId = typeof body?.discordId === "string" ? body.discordId.trim() : ""
  const tokenId = typeof body?.tokenId === "string" ? body.tokenId.trim() : ""
  const action = typeof body?.action === "string" ? body.action : "rotate"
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
  if (!target) {
    return NextResponse.json({ error: "unknown_token" }, { status: 404 })
  }

  const changed = await changeToken({ action, body, existing, target, guildId, actorId, actorName, recordEvent })
  if (!changed) return NextResponse.json({ error: "unsupported_action" }, { status: 400 })
  const { nextTokens, secret } = changed

  await saveSettings(guildId, discordId || "system", { apiTokens: nextTokens })
  const record = nextTokens.find((token) => token.id === tokenId)!
  return NextResponse.json({
    token: secret,
    record: toMaskedToken(record),
  })
}

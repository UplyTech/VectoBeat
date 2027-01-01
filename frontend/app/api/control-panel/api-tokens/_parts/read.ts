/** Lists the keys. */
import { NextResponse, type NextRequest } from "next/server"
import type { MembershipTier } from "@/lib/memberships"
import type { Tools } from "./tools"
import { isAuthorizedByToken, ensureApiAccess, toMaskedToken, type StoredToken } from "./token"
import { disableExpiredTokens } from "./expiry"

export const readTokens = ({ verifyAccess, fetchSettings }: Tools) => async (request: NextRequest) => {
  const guildId = request.nextUrl.searchParams.get("guildId")
  const discordId = request.nextUrl.searchParams.get("discordId")
  const tokenAuthorized = await isAuthorizedByToken(request)
  if (!guildId || (!discordId && !tokenAuthorized)) {
    return NextResponse.json({ error: "guild_required" }, { status: 400 })
  }
  let tier: MembershipTier | undefined
  if (!tokenAuthorized) {
    const access = await verifyAccess(request, discordId!, guildId)
    if (!access.ok) {
      return NextResponse.json({ error: access.code }, { status: access.status })
    }

    if (!ensureApiAccess(access.tier)) {
      return NextResponse.json({ error: "plan_required" }, { status: 403 })
    }
    tier = access.tier
  }

  const settings = await fetchSettings(guildId)
  const tokens = Array.isArray((settings as any)?.apiTokens) ? ((settings as any).apiTokens as StoredToken[]) : []
  const updatedTokens = await disableExpiredTokens(guildId, discordId || "system", tokens, undefined)
  return NextResponse.json({ tokens: updatedTokens.map((token) => toMaskedToken(token)), tier: tier ?? "enterprise" })
}

import { NextResponse, type NextRequest } from "next/server"
import { getUserSecurity, recordLoginSession } from "@/lib/db"
import { resolveClientIp, resolveClientLocation } from "@/lib/request-metadata"
import { recordUserLogin } from "@/lib/login-events"
import { hashSessionToken } from "@/lib/session"
import { decodeState, VERIFIER_COOKIE, verifierFor } from "@/lib/login-state"
import { clearPkceCookie, setLoginCookies } from "./_parts/cookies"
import { resolvePreferredOrigin, resolveStateRedirect, sanitizeRedirect, whereTo } from "./_parts/redirects"
import { askDiscord } from "./_parts/discord"

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const code = searchParams.get("code")
  const state = decodeState(searchParams.get("state"))

  if (!code) {
    const response = NextResponse.redirect(new URL("/?error=no_code", request.url))
    clearPkceCookie(response)
    return response
  }

  const verifier = verifierFor(request.cookies.get(VERIFIER_COOKIE)?.value, state)
  if (!verifier) {
    // Too slow, another browser, or an invite link from somewhere else: the bot may be there now, but nobody
    // is signed in with a code this browser did not ask for.
    const again = new URL("/login", resolvePreferredOrigin(request))
    const guild = searchParams.get("guild_id") ?? ""
    const next = resolveStateRedirect(request, state?.u ?? (state ? null : searchParams.get("state")))
    if (/^\d{1,20}$/.test(guild)) again.searchParams.set("next", `/welcome?guild=${guild}`)
    else if (next?.origin === again.origin) again.searchParams.set("next", `${next.pathname}${next.search}`)
    again.searchParams.set("again", "1")
    return NextResponse.redirect(again)
  }

  try {
    const fallbackOrigin = resolvePreferredOrigin(request)
    const fallbackRedirect = `${fallbackOrigin.replace(/\/$/, "")}/api/auth/discord/callback`
    const redirectTarget = sanitizeRedirect(state?.r, fallbackRedirect)

    const { token, userData } = await askDiscord(code, redirectTarget, verifier)

    const security = await getUserSecurity(userData.id)
    const redirectUrl = whereTo(request, state?.u ?? null, userData, security.twoFactorEnabled)
    const response = NextResponse.redirect(redirectUrl)

    const sessionHash = hashSessionToken(token)
    const userAgent = request.headers.get("user-agent")
    const ipAddress = resolveClientIp(request)
    const location = resolveClientLocation(request)
    await recordLoginSession({
      discordId: userData.id,
      sessionHash,
      userAgent,
      ipAddress,
      location,
      // With 2FA on the session is not usable until /api/account/security/challenge accepts a code.
      twoFactorPending: security.twoFactorEnabled,
    })
    // M9: without 2FA the sign-in is complete here; with 2FA the challenge
    // route writes the row once the code is accepted.
    if (!security.twoFactorEnabled) {
      await recordUserLogin(request, userData.id)
    }

    setLoginCookies(response, token, userData.id)

    clearPkceCookie(response)
    return response
  } catch (error) {
    console.error("Discord OAuth error:", error)
    const response = NextResponse.redirect(new URL("/?error=auth_failed", request.url))
    clearPkceCookie(response)
    return response
  }
}

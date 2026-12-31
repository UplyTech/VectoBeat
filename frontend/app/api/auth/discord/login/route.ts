import { type NextRequest, NextResponse } from "next/server"
import { BOT_PERMISSION_VALUE } from "@/lib/bot-permissions"
import { DEFAULT_DISCORD_REDIRECT_URI, DISCORD_BOT_SCOPE_STRING, DISCORD_CLIENT_ID, DISCORD_LOGIN_SCOPE_STRING } from "@/lib/config"
import { challengeOf, encodeState, newVerifier, VERIFIER_COOKIE, VERIFIER_SECONDS, withVerifier } from "@/lib/login-state"

const sanitizeRedirectUri = (value: string | null, fallback: string) => {
  if (!value) {
    return fallback
  }
  try {
    // Validate URL structure; Discord requires absolute URIs.
    const parsed = new URL(value)
    return parsed.toString().replace(/\/$/, "")
  } catch {
    return fallback
  }
}

const resolvePreferredOrigin = (request: NextRequest) => {
  const envOrigin = process.env.NEXT_PUBLIC_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "")
  const candidates = [envOrigin, request.nextUrl.origin, DEFAULT_DISCORD_REDIRECT_URI.replace(/\/api\/auth\/discord\/callback$/, "")]
  for (const candidate of candidates) {
    if (!candidate) continue
    try {
      const normalized = new URL(candidate.replace(/\/$/, ""))
      return normalized.origin
    } catch {
      continue
    }
  }
  return request.nextUrl.origin
}

export async function GET(request: NextRequest) {
  if (!DISCORD_CLIENT_ID) {
    return NextResponse.redirect("https://discord.com/developers/applications")
  }

  const searchParams = request.nextUrl.searchParams
  const fallbackOrigin = resolvePreferredOrigin(request)
  const fallbackRedirect = `${fallbackOrigin.replace(/\/$/, "")}/api/auth/discord/callback`
  const redirectOverride = searchParams.get("redirect_uri")
  const stateParam = searchParams.get("state")
  const redirectUri = sanitizeRedirectUri(redirectOverride, fallbackRedirect)
  const verifier = newVerifier()
  // ?invite=1 also adds the bot to a server and then goes on to /welcome.
  const invite = searchParams.get("invite") === "1"
  const wanted = stateParam || (invite && process.env.NEXT_PUBLIC_INVITE_TO_WELCOME !== "0" ? "/welcome" : undefined)

  const discordUrl = new URL("https://discord.com/api/oauth2/authorize")
  discordUrl.searchParams.set("client_id", DISCORD_CLIENT_ID)
  discordUrl.searchParams.set("response_type", "code")
  discordUrl.searchParams.set("redirect_uri", redirectUri)
  discordUrl.searchParams.set("scope", invite ? DISCORD_BOT_SCOPE_STRING : DISCORD_LOGIN_SCOPE_STRING)
  discordUrl.searchParams.set("code_challenge", challengeOf(verifier))
  discordUrl.searchParams.set("code_challenge_method", "S256")
  discordUrl.searchParams.set("state", encodeState({ n: challengeOf(verifier), r: redirectUri, ...(wanted && { u: wanted }) }))
  if (invite) {
    discordUrl.searchParams.set("permissions", BOT_PERMISSION_VALUE)
    const guild = searchParams.get("guild_id") ?? ""
    if (/^\d{1,20}$/.test(guild)) {
      discordUrl.searchParams.set("guild_id", guild)
      discordUrl.searchParams.set("disable_guild_select", "true")
    }
  }

  const response = NextResponse.redirect(discordUrl.toString())
  response.cookies.set({
    name: VERIFIER_COOKIE,
    value: withVerifier(request.cookies.get(VERIFIER_COOKIE)?.value, verifier),
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: VERIFIER_SECONDS,
    path: "/",
  })
  return response
}

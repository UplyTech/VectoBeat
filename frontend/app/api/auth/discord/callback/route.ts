import { type NextRequest, NextResponse } from "next/server"
import { DEFAULT_DISCORD_REDIRECT_URI, DISCORD_CLIENT_ID } from "@/lib/config"
import { getUserSecurity, persistUserProfile, recordLoginSession } from "@/lib/db"
import { resolveClientIp, resolveClientLocation } from "@/lib/request-metadata"
import { recordUserLogin } from "@/lib/login-events"
import { hashSessionToken, SESSION_DAYS } from "@/lib/session"
import { apiClient } from "@/lib/api-client"
import { verifiedDiscordEmail } from "@/lib/discord-email"
import { readGuilds } from "@/lib/guild-rights"
import { decodeState, VERIFIER_COOKIE, verifierFor } from "@/lib/login-state"

const clearPkceCookie = (response: NextResponse) => {
  response.cookies.set(VERIFIER_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 0,
    path: "/",
  })
}

const resolvePreferredOrigin = (request: NextRequest) => {
  const envOrigin =
    process.env.NEXT_PUBLIC_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "")
  const candidates = [
    envOrigin,
    request.nextUrl.origin,
    DEFAULT_DISCORD_REDIRECT_URI.replace(/\/api\/auth\/discord\/callback$/, ""),
  ]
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

const resolveStateRedirect = (request: NextRequest, stateValue: string | null): URL | null => {
  if (!stateValue) {
    return null
  }

  if (stateValue.startsWith("/")) {
    // R7-3: only a path on the site itself. "//host", "/\host" and values
    // the URL parser turns into another host (tabs, newlines) are refused;
    // the resolved origin must be the site's own.
    if (stateValue.startsWith("//") || stateValue.includes("\\")) {
      return null
    }
    const origin = resolvePreferredOrigin(request)
    const resolved = new URL(stateValue, origin)
    return resolved.origin === new URL(origin).origin ? resolved : null
  }

  try {
    const parsed = new URL(stateValue)
    const allowedOrigins = new Set<string>()
    const registerOrigin = (value: string | null | undefined) => {
      if (!value) return
      try {
        const normalized = new URL(value.replace(/\/$/, ""))
        allowedOrigins.add(normalized.origin)
      } catch {
        // Ignore invalid entries; helps keep the allowlist robust in prod.
      }
    }

    registerOrigin(request.nextUrl.origin)
    registerOrigin(resolvePreferredOrigin(request))
    registerOrigin(process.env.NEXT_PUBLIC_URL || "")
    registerOrigin(process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null)

    const additionalOrigins =
      process.env.ALLOWED_REDIRECT_ORIGINS || process.env.NEXT_PUBLIC_ALLOWED_REDIRECT_ORIGINS
    if (additionalOrigins) {
      additionalOrigins
        .split(",")
        .map((entry) => entry.trim())
        .filter(Boolean)
        .forEach((entry) => {
          registerOrigin(/^https?:\/\//i.test(entry) ? entry : `https://${entry}`)
        })
    }

    // The public address always counts. Everything else is named in ALLOWED_REDIRECT_ORIGINS.
    registerOrigin("https://vectobeat.uplytech.de")

    if (allowedOrigins.has(parsed.origin)) {
      return parsed
    }
  } catch {
    return null
  }

  return null
}

const sanitizeRedirect = (value: string | null | undefined, fallback: string) => {
  if (!value) {
    return fallback
  }
  try {
    const parsed = new URL(value)
    return parsed.toString().replace(/\/$/, "")
  } catch {
    return fallback
  }
}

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

    const tokenData = await apiClient<any>("https://discord.com/api/oauth2/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
          client_id: DISCORD_CLIENT_ID,
          client_secret: process.env.DISCORD_CLIENT_SECRET || "",
          code,
          grant_type: "authorization_code",
          redirect_uri: redirectTarget,
          code_verifier: verifier,
        }),
    })

    const userData = await apiClient<any>("https://discord.com/api/users/@me", {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
      },
    })

    const guilds = readGuilds(
      await apiClient<unknown>("https://discord.com/api/users/@me/guilds", {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
        },
      }),
    )

    // Only a Discord-verified email is stored or passed on.
    const email = verifiedDiscordEmail(userData)

    // Persist user profile and guilds
    await persistUserProfile({
      id: userData.id,
      username: userData.username,
      displayName: userData.global_name || userData.username,
      discriminator: userData.discriminator,
      email,
      phone: userData.phone || null,
      avatar: userData.avatar,
      avatarUrl: userData.avatar
        ? `https://cdn.discordapp.com/avatars/${userData.id}/${userData.avatar}.${userData.avatar.startsWith("a_") ? "gif" : "png"}`
        : null,
      guilds,
      guildsAt: new Date().toISOString(),
    })

    const security = await getUserSecurity(userData.id)
    const redirectPath = security.twoFactorEnabled ? "/two-factor?context=login" : "/control-panel"
    const wanted = resolveStateRedirect(request, state?.u ?? null)
    // Discord names the server the bot was just added to; /welcome sets it up.
    const invitedGuild = searchParams.get("guild_id") ?? ""
    if (wanted?.pathname === "/welcome" && /^\d{1,20}$/.test(invitedGuild)) wanted.searchParams.set("guild", invitedGuild)
    const stateRedirect = security.twoFactorEnabled ? null : wanted
    const redirectUrl = stateRedirect ?? new URL(redirectPath, resolvePreferredOrigin(request))
    // The code comes first; /two-factor goes on to the page the login was meant for.
    if (security.twoFactorEnabled && wanted?.origin === redirectUrl.origin) redirectUrl.searchParams.set("next", `${wanted.pathname}${wanted.search}`)
    // R6-3: the access token is the session token. It goes only into the
    // HttpOnly cookie below, never into the URL (history, proxy logs, page-view
    // tracker). Email and phone stay out of the URL as well; the browser reads
    // them from /api/verify-session. user_id tells the page that a new login
    // arrived, so it drops a token stored from an earlier one.
    redirectUrl.searchParams.set("user_id", userData.id)
    redirectUrl.searchParams.set("username", userData.username)

    const response = NextResponse.redirect(redirectUrl)

    const sessionHash = hashSessionToken(tokenData.access_token)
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

    response.cookies.set("discord_token", tokenData.access_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: SESSION_DAYS * 86_400,
    })

    response.cookies.set("discord_user_id", userData.id, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: SESSION_DAYS * 86_400,
    })
    // Backwards-compatible cookie names used by some API routes.
    response.cookies.set("discord_id", userData.id, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: SESSION_DAYS * 86_400,
    })
    response.cookies.set("discordId", userData.id, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: SESSION_DAYS * 86_400,
    })

    clearPkceCookie(response)
    return response
  } catch (error) {
    console.error("Discord OAuth error:", error)
    const response = NextResponse.redirect(new URL("/?error=auth_failed", request.url))
    clearPkceCookie(response)
    return response
  }
}

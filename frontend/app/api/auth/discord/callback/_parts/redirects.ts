/** Where it goes after the sign-in. */
import type { NextRequest } from "next/server"
import { DEFAULT_DISCORD_REDIRECT_URI } from "@/lib/config"

export const resolvePreferredOrigin = (request: NextRequest) => {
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

export const resolveStateRedirect = (request: NextRequest, stateValue: string | null): URL | null => {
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

export const sanitizeRedirect = (value: string | null | undefined, fallback: string) => {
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

/** The page after the sign-in. */
export const whereTo = (request: NextRequest, wish: string | null, userData: any, twoFactorEnabled: boolean) => {
  const redirectPath = twoFactorEnabled ? "/two-factor?context=login" : "/control-panel"
  const wanted = resolveStateRedirect(request, wish)
  // Discord names the server the bot was just added to; /welcome sets it up.
  const invitedGuild = request.nextUrl.searchParams.get("guild_id") ?? ""
  if (wanted?.pathname === "/welcome" && /^\d{1,20}$/.test(invitedGuild)) wanted.searchParams.set("guild", invitedGuild)
  const stateRedirect = twoFactorEnabled ? null : wanted
  const redirectUrl = stateRedirect ?? new URL(redirectPath, resolvePreferredOrigin(request))
  // The code comes first; /two-factor goes on to the page the login was meant for.
  if (twoFactorEnabled && wanted?.origin === redirectUrl.origin) redirectUrl.searchParams.set("next", `${wanted.pathname}${wanted.search}`)
  // R6-3: the access token is the session token. It goes only into the
  // HttpOnly cookie below, never into the URL (history, proxy logs, page-view
  // tracker). Email and phone stay out of the URL as well; the browser reads
  // them from /api/verify-session. user_id tells the page that a new login
  // arrived, so it drops a token stored from an earlier one.
  redirectUrl.searchParams.set("user_id", userData.id)
  redirectUrl.searchParams.set("username", userData.username)

  return redirectUrl
}

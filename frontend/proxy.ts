import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { resolveRateLimitIp } from "./lib/client-ip"
import { LANGUAGE_PARAMETER, languageOfLink } from "./lib/language-address"
import { LANGUAGE_KEY } from "./lib/ui-language-detect"

// --- Rate Limiter Logic ---
// Simple in-memory rate limiter (per instance)
// For distributed production, use Redis via @upstash/redis or similar HTTP-based client
const RATE_LIMIT_WINDOW = 60 * 1000 // 1 minute
const RATE_LIMIT_MAX = 100 // 100 requests per minute
const ipRequests = new Map<string, { count: number; expiresAt: number }>()

// Clean up expired entries periodically
const cleanupTimer = setInterval(() => {
  const now = Date.now()
  for (const [ip, data] of ipRequests.entries()) {
    if (now > data.expiresAt) {
      ipRequests.delete(ip)
    }
  }
}, 60 * 1000)
// Do not keep a process alive just for the cleanup (tests, shutdown).
;(cleanupTimer as { unref?: () => void }).unref?.()

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // 1. Rate Limiter (applies to /api routes)
  if (pathname.startsWith('/api')) {
    // Not the raw header: a client could rotate it to get a fresh bucket.
    const ip = resolveRateLimitIp(request.headers)
    const now = Date.now()

    // Clean expired for this IP immediately
    const record = ipRequests.get(ip)
    if (record && now > record.expiresAt) {
      ipRequests.delete(ip)
    }

    const current = ipRequests.get(ip) || { count: 0, expiresAt: now + RATE_LIMIT_WINDOW }
    
    if (current.count >= RATE_LIMIT_MAX) {
      const retryAfter = { "Retry-After": String(Math.max(1, Math.ceil((current.expiresAt - now) / 1000))) }
      if (pathname.startsWith("/api/v1/")) {
        return NextResponse.json({ error: { code: "rate_limited", message: "Too many requests from this address. Try again later." } }, { status: 429, headers: retryAfter })
      }
      return new NextResponse("Too Many Requests", { status: 429, headers: retryAfter })
    }

    ipRequests.set(ip, {
      count: current.count + 1,
      expiresAt: current.expiresAt
    })
  }

  // Everything except the API shows the maintenance page while the switch is on.
  if (process.env.MAINTENANCE_MODE === "1" && !pathname.startsWith("/api") && pathname !== "/maintenance" && !/\.[a-z0-9]+$/i.test(pathname)) {
    return NextResponse.rewrite(new URL("/maintenance", request.url), { status: 503, headers: { "Retry-After": "600" } })
  }

  // A link with ?lang=de opens the page in German, for search engines above all. A choice made on the page
  // goes first. The cookie ends with the browser and keeps the next page in the same language.
  const language = languageOfLink(pathname, request.nextUrl.searchParams.get(LANGUAGE_PARAMETER))
  if (language && !request.cookies.get(LANGUAGE_KEY)) {
    request.cookies.set(LANGUAGE_KEY, language)
    const response = NextResponse.next({ request: { headers: request.headers } })
    response.cookies.set(LANGUAGE_KEY, language, { path: "/", sameSite: "lax" })
    return response
  }

  return NextResponse.next()
}

export const config = {
  // Match everything except _next, static files, and favicon
  // This covers API routes (rate limiting) and pages (maintenance)
  matcher: ["/((?!_next|static|favicon.ico).*)"],
}

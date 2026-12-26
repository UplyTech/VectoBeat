import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { resolveRateLimitIp } from "./lib/client-ip"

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

// --- Cookie Logic Constants ---
const ONE_YEAR = 60 * 60 * 24 * 365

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

  // 2. Cookie Logic (applies to non-api routes)
  // Preserving original behavior: proxy.ts excluded 'api'
  const response = NextResponse.next()

  if (!pathname.startsWith('/api')) {
    const existing = request.cookies.get("lang")?.value

    if (!existing) {
      response.cookies.set("lang", "en", {
        httpOnly: false,
        sameSite: "lax",
        path: "/",
        maxAge: ONE_YEAR,
      })
    }
  }

  return response
}

export const config = {
  // Match everything except _next, static files, and favicon
  // This covers both API routes (for rate limiting) and pages (for cookies)
  matcher: ["/((?!_next|static|favicon.ico).*)"],
}

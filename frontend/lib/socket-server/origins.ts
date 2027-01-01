/** From which pages a connection may come. */

const originOf = (value: string | null | undefined) => {
  if (!value) return null
  try {
    return new URL(value.includes("://") ? value : `https://${value}`).origin.toLowerCase()
  } catch {
    return null
  }
}

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]"])

/**
 * Origins that may open a socket: the site's own addresses from
 * NEXT_PUBLIC_URL, VERCEL_URL and SOCKET_ALLOWED_ORIGINS (comma-separated),
 * plus localhost in development.
 */
export const allowedSocketOrigins = (env: Record<string, string | undefined> = process.env) => {
  const configured = [env.NEXT_PUBLIC_URL, env.VERCEL_URL, ...(env.SOCKET_ALLOWED_ORIGINS ?? "").split(",")]
  return new Set(configured.map((value) => originOf(value?.trim())).filter((value): value is string => Boolean(value)))
}

/**
 * Cross-site check for the Socket.IO handshake. Browsers always send Origin on
 * WebSocket and cross-origin requests and the page cannot change it, so a
 * foreign page is refused. Allowed: an origin from the allowlist, an origin
 * equal to the requested host (same site, e.g. direct IP access), localhost in
 * development, and requests without Origin (same-origin polling GETs and
 * non-browser clients; they still need a session for guild rooms).
 */
export const isAllowedSocketOrigin = (
  origin: string | undefined,
  host: string | undefined,
  env: Record<string, string | undefined> = process.env,
) => {
  if (!origin) return true
  let parsed: URL
  try {
    parsed = new URL(origin)
  } catch {
    return false
  }
  const normalized = parsed.origin.toLowerCase()
  if (allowedSocketOrigins(env).has(normalized)) return true
  if (host && parsed.host.toLowerCase() === host.toLowerCase()) return true
  if (env.NODE_ENV !== "production" && LOCAL_HOSTNAMES.has(parsed.hostname.toLowerCase())) return true
  return false
}

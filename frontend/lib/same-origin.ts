/**
 * CSRF guard for irreversible requests (security review S6). SameSite=Lax
 * does not stop a page on another subdomain of the same site. Browsers send
 * Sec-Fetch-Site and Origin on POST; both must point to our own origin.
 * Requests without either header do not come from a browser page and carry
 * no ambient cookies of a victim, so they pass to the normal auth check.
 */
type HeaderRequest = { headers: { get: (name: string) => string | null }; nextUrl?: { origin: string } }

const originOf = (value: string | null | undefined) => {
  if (!value) return null
  try {
    return new URL(value.includes("://") ? value : `https://${value}`).origin.toLowerCase()
  } catch {
    return null
  }
}

export const allowedOrigins = (request: HeaderRequest) => {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host")
  return new Set(
    [originOf(process.env.NEXT_PUBLIC_URL), originOf(host), originOf(request.nextUrl?.origin)].filter(
      (value): value is string => Boolean(value),
    ),
  )
}

export const isSameOriginRequest = (request: HeaderRequest) => {
  const site = request.headers.get("sec-fetch-site")
  if (site && site !== "same-origin") return false
  const origin = request.headers.get("origin")
  if (origin) {
    const normalized = originOf(origin)
    if (!normalized || !allowedOrigins(request).has(normalized)) return false
  }
  return true
}

export const isJsonRequest = (request: HeaderRequest) =>
  (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase() === "application/json"

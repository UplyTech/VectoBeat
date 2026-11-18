// Client address for rate limiting.
//
// Next.js handlers see no socket address, only headers. A client can send any
// X-Forwarded-For it likes; only the entries appended by our own proxies are
// reliable. Production runs behind the host Traefik, which appends the address
// it saw, so the last entry is the real client (Next.js only fills the header
// when it is missing). Configuration:
//
//   TRUSTED_PROXY_HOPS     number of own proxies in front of the app (default 1).
//                          The client is the entry that many places from the end.
//   RATE_LIMIT_IP_HEADER   use this header instead (e.g. x-real-ip), but only if
//                          the own proxy always overwrites it.

type HeaderSource = { get: (_name: string) => string | null }

const firstToken = (value: string | null) => value?.split(",")[0]?.trim() || null

export const resolveRateLimitIp = (
  headers: HeaderSource,
  env: Record<string, string | undefined> = process.env,
): string => {
  const customHeader = env.RATE_LIMIT_IP_HEADER?.trim().toLowerCase()
  if (customHeader) {
    return firstToken(headers.get(customHeader)) ?? "unknown"
  }

  const chain = (headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
  if (!chain.length) return "unknown"

  const parsedHops = Number.parseInt(env.TRUSTED_PROXY_HOPS ?? "1", 10)
  const hops = Number.isFinite(parsedHops) && parsedHops > 0 ? parsedHops : 1
  return chain[Math.max(chain.length - hops, 0)]
}

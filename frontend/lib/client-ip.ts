import { ipInRanges, ipToBigInt } from "./ip-truncate"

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
//   TRUST_CLOUDFLARE       "true" when Cloudflare proxies the domain. Then the
//                          address our proxy saw is checked against the published
//                          Cloudflare ranges; only if it is one of them,
//                          CF-Connecting-IP is taken as the client. A request
//                          that reaches Traefik directly keeps the address
//                          Traefik saw, so a forged CF-Connecting-IP is ignored.
//   RATE_LIMIT_IP_HEADER   use this header instead (e.g. x-real-ip), but only if
//                          the own proxy always overwrites it. Do not set it to
//                          cf-connecting-ip unless Traefik accepts only
//                          Cloudflare addresses; TRUST_CLOUDFLARE is the safe way.

/**
 * Cloudflare edge ranges from https://www.cloudflare.com/ips-v4/ and
 * https://www.cloudflare.com/ips-v6/ (read 19.11.2026). Cloudflare changes
 * them rarely and announces it; check them on every release.
 */
export const CLOUDFLARE_RANGES = [
  "173.245.48.0/20",
  "103.21.244.0/22",
  "103.22.200.0/22",
  "103.31.4.0/22",
  "141.101.64.0/18",
  "108.162.192.0/18",
  "190.93.240.0/20",
  "188.114.96.0/20",
  "197.234.240.0/22",
  "198.41.128.0/17",
  "162.158.0.0/15",
  "104.16.0.0/13",
  "104.24.0.0/14",
  "172.64.0.0/13",
  "131.0.72.0/22",
  "2400:cb00::/32",
  "2606:4700::/32",
  "2803:f800::/32",
  "2405:b500::/32",
  "2405:8100::/32",
  "2a06:98c0::/29",
  "2c0f:f248::/32",
] as const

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
  const seenByProxy = chain[Math.max(chain.length - hops, 0)]

  if (env.TRUST_CLOUDFLARE?.trim().toLowerCase() === "true" && ipInRanges(seenByProxy, CLOUDFLARE_RANGES)) {
    const client = firstToken(headers.get("cf-connecting-ip"))
    if (client && ipToBigInt(client)) return client
  }
  return seenByProxy
}

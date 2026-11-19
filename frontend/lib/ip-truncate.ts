type Parsed = { kind: "v4"; octets: number[] } | { kind: "v6"; groups: string[] }

const parseIp = (raw: string | null | undefined): Parsed | null => {
  const value = raw?.trim().replace(/^\[|\]$/g, "")
  if (!value || value === "unknown") return null
  const mapped = value.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i)
  const v4 = mapped ? mapped[1] : value
  const octets = v4.split(".")
  if (octets.length === 4 && octets.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255)) {
    return { kind: "v4", octets: octets.map(Number) }
  }
  if (!value.includes(":") || !/^[0-9a-f:.%a-z0-9]+$/i.test(value)) return null
  const address = value.split("%")[0]
  const halves = address.split("::")
  if (halves.length > 2) return null
  const head = halves[0] ? halves[0].split(":") : []
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : []
  if (tail.some((group) => group.includes("."))) tail.splice(-1, 1, "0", "0")
  const missing = 8 - head.length - tail.length
  if ((halves.length === 1 && missing !== 0) || missing < 0) return null
  const groups = [...head, ...Array(halves.length === 2 ? missing : 0).fill("0"), ...tail]
  if (groups.length !== 8 || !groups.every((group) => /^[0-9a-f]{1,4}$/i.test(group))) return null
  return { kind: "v6", groups: groups.map((group) => parseInt(group, 16).toString(16)) }
}

/**
 * Shortened IP address for everything we store about sign-ins and sessions
 * (review M9, data minimisation): IPv4 with the last octet 0, IPv6 to its /48
 * prefix ("2001:db8:1::/48"). Anything that is not an IP address becomes null.
 */
export const truncateIp = (raw: string | null | undefined): string | null => {
  const ip = parseIp(raw)
  if (!ip) return null
  if (ip.kind === "v4") return `${ip.octets.slice(0, 3).join(".")}.0`
  return `${ip.groups.slice(0, 3).join(":")}::/48`
}

/**
 * Key for rate limits: the full IPv4 address, for IPv6 the /64 prefix
 * ("2001:db8:1:2::/64"). One IPv6 connection usually gets a whole /64, so
 * counting single addresses would let a client rotate past the limit. Not
 * stored anywhere; only used as a counter key.
 */
export const rateLimitBucket = (raw: string | null | undefined): string => {
  const ip = parseIp(raw)
  if (!ip) return "unknown"
  if (ip.kind === "v4") return ip.octets.join(".")
  return `${ip.groups.slice(0, 4).join(":")}::/64`
}

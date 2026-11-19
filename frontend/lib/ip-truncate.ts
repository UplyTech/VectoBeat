/**
 * Shortened IP address for everything we store about sign-ins and sessions
 * (review M9, data minimisation): IPv4 with the last octet 0, IPv6 to its /48
 * prefix ("2001:db8:1::/48"). Anything that is not an IP address becomes null.
 */
export const truncateIp = (raw: string | null | undefined): string | null => {
  const value = raw?.trim().replace(/^\[|\]$/g, "")
  if (!value || value === "unknown") return null
  const mapped = value.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i)
  const v4 = mapped ? mapped[1] : value
  const octets = v4.split(".")
  if (octets.length === 4 && octets.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255)) {
    return `${octets.slice(0, 3).map(Number).join(".")}.0`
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
  return `${groups
    .slice(0, 3)
    .map((group) => parseInt(group, 16).toString(16))
    .join(":")}::/48`
}

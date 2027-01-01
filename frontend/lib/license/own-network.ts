/** Addresses that only lead to the own computer or the own network. Also used by proxy.ts, so without any import. */

const PRIVATE_IPV4 = /^(?:127|10)\.|^192\.168\.|^172\.(?:1[6-9]|2\d|3[01])\.|^169\.254\./
const LOCAL_NAME = /^localhost$|\.(?:localhost|local|lan|internal|home\.arpa)$/

/** `host` may have a port. A name without a dot is one of the own network, e.g. the container of the website. */
export const isOwnNetwork = (host: string): boolean => {
  const name = host.trim().toLowerCase().replace(/:\d+$/, "").replace(/^\[|\]$/g, "").replace(/\.$/, "")
  if (!name) return false
  if (name.includes(":")) return name === "::1" || /^f[cd][0-9a-f]{2}:|^fe80:/.test(name)
  if (/^[\d.]+$/.test(name)) return PRIVATE_IPV4.test(name)
  return LOCAL_NAME.test(name) || !name.includes(".")
}

/** In local mode the website only answers people who open it in the own network. */
export const comesFromOutside = (headers: Headers): boolean => {
  const hosts = [headers.get("host"), ...(headers.get("x-forwarded-host") ?? "").split(",")]
  return hosts.some((host) => host?.trim() && !isOwnNetwork(host))
}

import { lookup } from "node:dns/promises"
import { isIP } from "node:net"
import { isPrivateAddress } from "../telemetry-webhooks"
import { TeamError } from "../team/errors"
import type { Setting } from "./catalog"

/** Addresses in settings must not lead into our own network, or for our own services at least not to this machine. */
type Resolve = (_host: string) => Promise<string[]>
const resolveAll: Resolve = async (host) => (await lookup(host, { all: true })).map((entry) => entry.address)

/** This machine itself, and the address where clouds hand out their keys. */
const isMachine = (address: string) => {
  const plain = address.toLowerCase().replace(/^::ffff:/, "")
  return /^(0\.|127\.|169\.254\.)/.test(plain) || plain === "::" || plain === "::1" || /^fe[89ab]/.test(plain)
}

export const hostIn = (entry: Setting, value: string): string | null => {
  if (entry.type === "url") {
    try {
      return new URL(value).hostname.replace(/^\[|\]$/g, "")
    } catch {
      return null
    }
  }
  return entry.key.endsWith("_HOST") ? value.replace(/^\[|\]$/g, "") : null
}

export const reachable = async (host: string, ownNetwork: boolean, resolve: Resolve = resolveAll, strict = process.env.NODE_ENV === "production"): Promise<boolean> => {
  if (!strict) return true
  const addresses = isIP(host) ? [host] : await resolve(host).catch(() => [] as string[])
  // A name that nobody knows yet can be right tomorrow. Whoever connects checks again.
  return !(host.toLowerCase() === "localhost" || addresses.some((address) => isMachine(address) || (!ownNetwork && isPrivateAddress(address))))
}

export const checkAddress = async (entry: Setting, value: string, resolve?: Resolve, strict?: boolean) => {
  const hosts = entry.type === "json" ? nodeHosts(value) : [hostIn(entry, value)]
  for (const host of hosts) {
    if (host && !(await reachable(host, Boolean(entry.ownNetwork) || entry.type === "json", resolve, strict))) throw new TeamError(400, "setting_own_network", { key: entry.key })
  }
}

const nodeHosts = (value: string): string[] => {
  try {
    return (JSON.parse(value) as Array<{ host?: unknown }>).map((node) => String(node.host ?? "").replace(/^\[|\]$/g, ""))
  } catch {
    return []
  }
}

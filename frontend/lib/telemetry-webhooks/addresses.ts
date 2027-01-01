/** Keeps requests away from our own network. */
import { lookup } from "node:dns"
import { request as httpRequest } from "node:http"
import { request as httpsRequest } from "node:https"
import { BlockList, isIP, type LookupFunction } from "node:net"

const TIMEOUT_MS = 5_000

export const PRIVATE = new BlockList()

/** True for addresses that do not belong to the public internet, and for anything that is no address. */
export const isPrivateAddress = (address: string) => {
  const family = isIP(address)
  return family === 0 || PRIVATE.check(address, family === 6 ? "ipv6" : "ipv4")
}

const notPublic = () => new Error("The webhook address is not public")

// Checked while connecting, so a name cannot change its address after the check.
const publicLookup: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, "", 0)
    if (addresses.length === 0 || addresses.some((entry) => isPrivateAddress(entry.address))) return callback(notPublic(), "", 0)
    if (options.all) return callback(null, addresses)
    callback(null, addresses[0].address, addresses[0].family)
  })
}

/**
 * Sends a body to an address a customer has entered and returns the status code.
 * Our own network is off limits, redirects are not followed.
 */
export const postToCustomer = (
  address: string,
  body: string,
  headers: Record<string, string>,
  allowPrivate = process.env.NODE_ENV !== "production",
) =>
  new Promise<number>((resolve, reject) => {
    const url = new URL(address)
    if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("The webhook address has to start with https://")
    const host = url.hostname.replace(/^\[|\]$/g, "")
    // Node asks the lookup only for names, not for literal addresses.
    if (!allowPrivate && isIP(host) && isPrivateAddress(host)) throw notPublic()
    const send = url.protocol === "https:" ? httpsRequest : httpRequest
    const outgoing = send(
      url,
      {
        method: "POST",
        headers: { ...headers, "Content-Length": String(Buffer.byteLength(body)) },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        ...(allowPrivate ? {} : { lookup: publicLookup }),
      },
      (response) => {
        resolve(response.statusCode ?? 0)
        response.destroy()
      },
    )
    outgoing.on("error", reject)
    outgoing.end(body)
  })

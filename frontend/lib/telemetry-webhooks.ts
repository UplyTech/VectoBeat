import { createHmac } from "node:crypto"
import { lookup } from "node:dns"
import { request as httpRequest } from "node:http"
import { request as httpsRequest } from "node:https"
import { BlockList, isIP, type LookupFunction } from "node:net"

import { getServerSettings } from "@/lib/db"
import { logError } from "./utils/error-handling"

type TelemetryEnvelope = {
  ts: number
  event: string
  guildId: string
  shardId?: number | null
  source?: string
  data: Record<string, any>
}

const EVENT_MAP: Record<string, string> = {
  play: "track_start",
  track_start: "track_start",
  skip: "dj_override",
  dj_override: "dj_override",
  queue_finished: "queue_idle",
  queue_idle: "queue_idle",
  incident_alert: "incident_created",
  incident_created: "incident_created",
  billing_updated: "billing_usage",
  billing_usage: "billing_usage",
}

const TIMEOUT_MS = 5_000

const normalizeEvent = (event: string) => {
  const key = event?.toLowerCase().trim()
  return EVENT_MAP[key] || key || "unknown"
}

const buildSignature = (secret: string, body: string) => {
  return createHmac("sha256", secret).update(body).digest("hex")
}

const PRIVATE = new BlockList()
for (const [net, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) PRIVATE.addSubnet(net, bits, "ipv4")
for (const [net, bits] of [["::", 127], ["64:ff9b::", 96], ["2002::", 16], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8]] as const) PRIVATE.addSubnet(net, bits, "ipv6")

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

type Deps = { fetchSettings?: typeof getServerSettings; send?: typeof postToCustomer }

export type WebhookResult = { delivered: boolean; status?: number; reason?: string }

export const createWebhookDelivery = (deps: Deps = {}) => {
  const fetchSettings = deps.fetchSettings ?? getServerSettings
  const send = deps.send ?? postToCustomer

  return async (params: {
    guildId: string
    event: string
    payload: Record<string, any>
    shardId?: number | null
    source?: string
  }): Promise<WebhookResult> => {
    const guildId = typeof params.guildId === "string" ? params.guildId : ""
    if (!guildId) return { delivered: false, reason: "invalid_guild" }

    const event = normalizeEvent(params.event)
    const settings = await fetchSettings(guildId)
    if (!settings.exportWebhooks) {
      return { delivered: false, reason: "webhooks_disabled" }
    }
    const endpoint = (settings.webhookEndpoint || "").trim()
    if (!endpoint) {
      return { delivered: false, reason: "missing_endpoint" }
    }

    const allowed = Array.isArray(settings.webhookEvents) ? settings.webhookEvents : []
    if (event !== "test" && allowed.length && !allowed.includes(event)) {
      return { delivered: false, reason: "event_not_allowed" }
    }

    const envelope: TelemetryEnvelope = {
      ts: Date.now(),
      event,
      guildId,
      shardId: params.shardId ?? null,
      source: params.source || "bot",
      data: params.payload || {},
    }

    const body = JSON.stringify(envelope)
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    }
    const secret = (settings.webhookSecret || "").trim()
    if (secret) {
      headers["x-vectobeat-signature"] = buildSignature(secret, body)
    }

    try {
      const status = await send(endpoint, body, headers)
      if (status >= 200 && status < 300) return { delivered: true, status }
      return { delivered: false, status, reason: "bad_status" }
    } catch (error) {
      // Without the address: it can contain a secret of the customer.
      logError(`Webhook for server ${guildId} not delivered`, (error as { code?: string })?.code ?? (error as Error)?.name)
      return { delivered: false, reason: "network_error" }
    }
  }
}

export const deliverTelemetryWebhook = createWebhookDelivery()

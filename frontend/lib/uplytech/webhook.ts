import { createHmac, timingSafeEqual } from "node:crypto"
import { notifySettingsChange } from "../bot-status"
import { uplytech, type UplytechConfig } from "./config"
import { centralPlans, isGuildId } from "./plans"
import { readLimited } from "./body"
import { note } from "./store"

const TOLERANCE_SECONDS = 300

/** `t=<seconds>,v1=<hex>`, HMAC-SHA256 over `<t>.<body>`. Two secrets may count while one is being replaced. */
export const signatureFits = (header: string | null, body: string, secrets: string[], now = Date.now()) => {
  const match = /^t=(\d{1,12}),v1=([0-9a-f]{64})$/.exec(header?.trim() ?? "")
  if (!match || Math.abs(now / 1000 - Number(match[1])) > TOLERANCE_SECONDS) return false
  const given = Buffer.from(match[2], "hex")
  // Every secret is compared, so the time does not tell which one fits.
  return secrets.map((secret) => timingSafeEqual(createHmac("sha256", secret).update(`${match[1]}.${body}`).digest(), given)).some(Boolean)
}

const ABOUT_PLANS = /^(license|subscription|entitlement)\./
type Deps = { config?: UplytechConfig | null; now?: number; changed?: (_guildId?: string) => Promise<unknown>; tellBot?: (_guildId: string) => Promise<unknown>; seen?: (_event: string) => unknown }

/** A webhook only says that something is new. What it says about plans is not believed but asked for. */
export const receiveWebhook = async (request: Request, deps: Deps = {}): Promise<{ status: number; body: Record<string, unknown> }> => {
  const config = deps.config === undefined ? uplytech() : deps.config
  if (!config?.webhookSecrets.length) return { status: 404, body: { error: "not_found" } }
  const raw = await readLimited(request)
  if (raw === null) return { status: 413, body: { error: "too_large" } }
  if (!signatureFits(request.headers.get("x-uplytech-signature"), raw, config.webhookSecrets, deps.now)) return { status: 401, body: { error: "invalid_signature" } }
  let message: { event?: unknown; data?: Record<string, unknown> | null }
  try {
    message = JSON.parse(raw) ?? {}
  } catch {
    return { status: 400, body: { error: "invalid_json" } }
  }
  const event = String(message.event ?? "")
  ;(deps.seen ?? ((name) => void note("webhook", name)))(event)
  if (!ABOUT_PLANS.test(event)) return { status: 200, body: { ok: true, used: false } }
  const { subject_type: type, subject_ref: ref, product } = message.data ?? {}
  if (product !== undefined && product !== "vectobeat") return { status: 200, body: { ok: true, used: false } }
  const guildId = type === "discord_guild" && isGuildId(ref) ? ref : undefined
  await (deps.changed ?? centralPlans.changed)(guildId)
  // The bot asks for the settings again and gets the new plan with them.
  if (guildId) void (deps.tellBot ?? notifySettingsChange)(guildId).catch(() => undefined)
  return { status: 200, body: { ok: true, used: true } }
}

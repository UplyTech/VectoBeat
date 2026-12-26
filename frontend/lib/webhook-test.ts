import type { NextRequest } from "next/server"
import { verifyControlPanelGuildAccess } from "./control-panel-auth"
import { getPlanCapabilities } from "./plan-capabilities"
import { deliverTelemetryWebhook } from "./telemetry-webhooks"

type Deps = { verifyAccess?: typeof verifyControlPanelGuildAccess; deliver?: typeof deliverTelemetryWebhook }

/** Sends one test event to the address of a server and says how it went. */
export const createWebhookTestHandler = (deps: Deps = {}) => {
  const verifyAccess = deps.verifyAccess ?? verifyControlPanelGuildAccess
  const deliver = deps.deliver ?? deliverTelemetryWebhook
  return async (request: NextRequest, input: unknown): Promise<{ status: number; body: object }> => {
    const { guildId, discordId } = (input && typeof input === "object" ? input : {}) as Record<string, unknown>
    const access = await verifyAccess(request, String(discordId ?? ""), String(guildId ?? ""))
    if (!access.ok) return { status: access.status, body: { error: access.code } }
    if (!getPlanCapabilities(access.tier).serverSettings.exportWebhooks) return { status: 403, body: { error: "plan_required" } }
    return { status: 200, body: await deliver({ guildId: String(guildId), event: "test", payload: { message: "Your webhook works." }, source: "panel" }) }
  }
}

export const sendWebhookTest = createWebhookTestHandler()

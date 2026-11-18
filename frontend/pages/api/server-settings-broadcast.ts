import type { NextApiRequest, NextApiResponse } from "next"
import { deliverToGuildRoom, ensureSocketServer } from "@/lib/socket-server"
import { getApiKeySecrets } from "@/lib/api-keys"
import { matchesSecret } from "@/lib/api-auth"
import { logError } from "@/lib/utils/error-handling"

const AUTH_TOKEN_TYPES = ["server_settings", "status_events"]

const normalizeGuildId = (value: unknown): string => {
  if (typeof value !== "string") return ""
  return value.trim()
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"])
    return res.status(405).json({ error: "method_not_allowed" })
  }

  const secrets = await getApiKeySecrets(AUTH_TOKEN_TYPES, { includeEnv: true })
  const header = req.headers.authorization
  const token = header?.startsWith("Bearer ") ? header.slice(7) : ""
  if (!token || !matchesSecret(token, secrets)) {
    return res.status(401).json({ error: "unauthorized" })
  }

  const guildId = normalizeGuildId(req.body?.guildId)
  const settings = (req.body as any)?.settings
  const tier = typeof (req.body as any)?.tier === "string" ? (req.body as any).tier : null

  if (!guildId || !settings) {
    return res.status(400).json({ error: "guildId_and_settings_required" })
  }

  try {
    const io = await ensureSocketServer(res)
    // Only sockets whose session and guild access still hold get the update.
    await deliverToGuildRoom(io, "settings", guildId, "server-settings:update", { guildId, settings, tier })
    return res.status(200).json({ ok: true })
  } catch (error) {
    logError("Failed to broadcast server settings", error)
    return res.status(500).json({ error: "broadcast_failed" })
  }
}

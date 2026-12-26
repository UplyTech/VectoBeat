import type { NextApiRequest, NextApiResponse } from "next"
import { deliverToGuildRoom, ensureSocketServer } from "@/lib/socket-server"
import { getApiKeySecrets } from "@/lib/api-keys"
import { matchesSecret } from "@/lib/api-auth"
import { logError } from "@/lib/utils/error-handling"

const AUTH_TOKEN_TYPES = ["server_settings", "status_events"]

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

  const snapshot = req.body?.snapshot
  const guildId = typeof snapshot?.guildId === "string" ? snapshot.guildId.trim() : ""
  if (!guildId) return res.status(400).json({ error: "snapshot_required" })

  try {
    const io = await ensureSocketServer(res)
    // Only sockets whose session and guild access still hold get the update.
    await deliverToGuildRoom(io, "queue", guildId, "queue:update", snapshot)
    return res.status(200).json({ ok: true })
  } catch (error) {
    logError("Failed to broadcast the queue", error)
    return res.status(500).json({ error: "broadcast_failed" })
  }
}

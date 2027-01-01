/** Changes one key. */
import { randomBytes } from "crypto"
import { recordApiTokenEvent } from "@/lib/db"
import { hashToken, notify, type StoredToken } from "./token"

type Change = {
  action: string
  body: any
  existing: StoredToken[]
  target: StoredToken
  guildId: string
  actorId: string
  actorName: string
  recordEvent: typeof recordApiTokenEvent
}

/** Carries out one change and writes it down. Null for an action that does not exist. */
export const changeToken = async ({ action, body, existing, target, guildId, actorId, actorName, recordEvent }: Change) => {
  const tokenId = target.id
  const applyUpdate = (updater: (token: StoredToken) => StoredToken) =>
    existing.map((token) => (token.id === tokenId ? updater(token) : token))

  let nextTokens = existing
  let secret: string | null = null
  if (action === "rotate") {
    const rotatedAt = new Date().toISOString()
    const rawToken = `vb_${randomBytes(24).toString("hex")}`
    nextTokens = applyUpdate((token) => ({
      ...token,
      hash: hashToken(rawToken),
      lastFour: rawToken.slice(-4),
      rotatedAt,
    }))
    secret = rawToken
    await recordEvent({
      guildId,
      tokenId,
      action: "rotated",
      actorId,
      actorName,
      metadata: { label: target.label },
    })
  } else if (action === "disable" || action === "enable") {
    const nextStatus = action === "disable" ? "disabled" : "active"
    nextTokens = applyUpdate((token) => ({ ...token, status: nextStatus }))
    await recordEvent({
      guildId,
      tokenId,
      action,
      actorId,
      actorName,
      metadata: { label: target.label },
    })
    await notify(undefined, action, target.label)
  } else if (action === "mark_leak" || action === "clear_leak") {
    const leakDetected = action === "mark_leak"
    nextTokens = applyUpdate((token) => ({
      ...token,
      leakDetected,
      status: leakDetected ? "disabled" : token.status,
    }))
    await recordEvent({
      guildId,
      tokenId,
      action,
      actorId,
      actorName,
      metadata: { label: target.label },
    })
    await notify(undefined, action, target.label)
  } else if (action === "set_expiry") {
    const expiresAt = typeof body?.expiresAt === "string" ? body.expiresAt : null
    nextTokens = applyUpdate((token) => ({ ...token, expiresAt }))
    await recordEvent({
      guildId,
      tokenId,
      action,
      actorId,
      actorName,
      metadata: { label: target.label, expiresAt },
    })
  } else {
    return null
  }

  return { nextTokens, secret }
}

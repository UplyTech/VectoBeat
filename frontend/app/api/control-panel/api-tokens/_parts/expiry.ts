/** Switches off keys that have run out. */
import { updateServerSettings, recordApiTokenEvent } from "@/lib/db"
import { notify, type StoredToken } from "./token"

export const disableExpiredTokens = async (
  guildId: string,
  discordId: string,
  tokens: StoredToken[],
  email?: string | null,
) => {
  const now = Date.now()
  const needsUpdate = tokens.some(
    (token) =>
      token.status !== "disabled" &&
      token.expiresAt &&
      !Number.isNaN(Date.parse(token.expiresAt)) &&
      new Date(token.expiresAt).getTime() <= now,
  )
  if (!needsUpdate) {
    return tokens
  }
  const nextTokens = tokens.map((token) => {
    if (
      token.status !== "disabled" &&
      token.expiresAt &&
      !Number.isNaN(Date.parse(token.expiresAt)) &&
      new Date(token.expiresAt).getTime() <= now
    ) {
      return { ...token, status: "disabled" as const }
    }
    return token
  })
  await updateServerSettings(guildId, discordId, { apiTokens: nextTokens })
  const expired = nextTokens.filter((token) => token.status === "disabled" && token.expiresAt)
  await Promise.all(
    expired.map((token) =>
      recordApiTokenEvent({
        guildId,
        tokenId: token.id,
        action: "expired",
        actorId: null,
        actorName: "expiration",
        metadata: { label: token.label, expiresAt: token.expiresAt },
      }),
    ),
  )
  await notify(email, "expired", expired.map((token) => token.label).join(", "))
  return nextTokens
}

/** Keys in the form of today. */
import { defaultServerFeatureSettings, type ServerFeatureSettings } from "@/lib/server-settings"

/** Older keys without an expiry, scope or state get the usual one. */
export const normalizeTokenRecords = (incoming: ServerFeatureSettings) => {
  if (!Array.isArray((incoming as any)?.apiTokens)) {
    return defaultServerFeatureSettings.apiTokens
  }
  const tokens = (incoming as any).apiTokens as any[]
  return tokens
    .filter(
      (token) =>
        token &&
        typeof token.id === "string" &&
        typeof token.label === "string" &&
        typeof token.hash === "string" &&
        typeof token.lastFour === "string" &&
        typeof token.createdAt === "string",
    )
    .map((token) => {
      const status: "disabled" | "active" = token.status === "disabled" ? "disabled" : "active"
      return {
        id: token.id,
        label: token.label,
        hash: token.hash,
        lastFour: token.lastFour,
        createdAt: token.createdAt,
        rotatedAt: typeof token.rotatedAt === "string" ? token.rotatedAt : null,
        lastUsedAt: typeof token.lastUsedAt === "string" ? token.lastUsedAt : null,
        scopes:
          Array.isArray(token.scopes) && token.scopes.length
            ? token.scopes.map((scope: any) => (typeof scope === "string" ? scope : "")).filter(Boolean)
            : ["queue.read"],
        createdBy: typeof token.createdBy === "string" ? token.createdBy : null,
        status,
        expiresAt: typeof token.expiresAt === "string" ? token.expiresAt : null,
        leakDetected: Boolean(token.leakDetected),
      }
    })
}

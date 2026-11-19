/**
 * Machine-readable data export (Art. 20 GDPR; review M3). Same data as the
 * PDF, as JSON. Secrets never leave the server: keys that hold secrets,
 * hashes, tokens or encrypted values are removed at every depth.
 */
const SECRET_KEY = /secret|hash|token|^password|encrypted|^iv$|^authTag$/i

export const redactSecrets = (value: unknown): unknown => {
  if (value instanceof Date) return value.toISOString()
  if (typeof value === "bigint") return value.toString()
  if (Array.isArray(value)) return value.map(redactSecrets)
  if (value && typeof value === "object") {
    // Prisma Decimal and similar objects carry their own string form.
    const maybeDecimal = value as { toFixed?: unknown; constructor?: { name?: string } }
    if (typeof maybeDecimal.toFixed === "function" && maybeDecimal.constructor?.name === "Decimal") {
      return String(value)
    }
    const out: Record<string, unknown> = {}
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (SECRET_KEY.test(key)) continue
      out[key] = redactSecrets(entry)
    }
    return out
  }
  return value
}

export const buildJsonExport = (
  discordId: string,
  userData: Record<string, unknown>,
  storedProfile: unknown,
  now: Date = new Date(),
) => ({
  format: "vectobeat-data-export",
  version: 1,
  generatedAt: now.toISOString(),
  discordId,
  account: redactSecrets(userData),
  discordProfile: redactSecrets(storedProfile ?? null),
})

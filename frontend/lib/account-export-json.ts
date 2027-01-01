/**
 * Machine-readable data export (Art. 20 GDPR; review M3). Same data as the
 * PDF, as JSON.
 *
 * Allowlist (security review S11): each section of getFullUserData maps to
 * its Prisma model, and only the fields listed in EXPORT_FIELDS leave the
 * server. A new column is not exported until someone adds it here; the test
 * ties every column of these models to either EXPORT_FIELDS or
 * WITHHELD_FIELDS. Free-form JSON values (settings, metadata, attachments)
 * are additionally cleaned of secret-looking keys.
 */
import { EXPORT_SECTIONS } from "./account-export/shared"
import { EXPORT_FIELDS, DISCORD_PROFILE_FIELDS, GUILD_FIELDS, type ModelName } from "./account-export/fields"

export { EXPORT_FIELDS, WITHHELD_FIELDS, DISCORD_PROFILE_FIELDS } from "./account-export/fields"
export { EXPORT_SECTIONS } from "./account-export/shared"

/**
 * Machine-readable data export (Art. 20 GDPR; review M3). Same data as the
 * PDF, as JSON.
 *
 * Allowlist (security review S11): each section of getFullUserData maps to
 * its Prisma model, and only the fields listed in EXPORT_FIELDS leave the
 * server. A new column is not exported until someone adds it here; the test
 * ties every column of these models to either EXPORT_FIELDS or
 * WITHHELD_FIELDS. Free-form JSON values (settings, metadata, attachments)
 * are additionally cleaned of secret-looking keys.
 */
const SECRET_KEY = /secret|hash|token|^password|encrypted|^iv$|^authTag$|apiKey|privateKey|credential/i

const toPlain = (value: unknown): unknown => {
  if (value instanceof Date) return value.toISOString()
  if (typeof value === "bigint") return value.toString()
  if (value && typeof value === "object") {
    const maybeDecimal = value as { toFixed?: unknown; constructor?: { name?: string } }
    if (typeof maybeDecimal.toFixed === "function" && maybeDecimal.constructor?.name === "Decimal") return String(value)
  }
  return value
}

/** Cleans free-form JSON values (settings, metadata) of secret-looking keys. */
export const redactSecrets = (value: unknown): unknown => {
  const plain = toPlain(value)
  if (plain !== value) return plain
  if (Array.isArray(value)) return value.map(redactSecrets)
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {}
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (SECRET_KEY.test(key)) continue
      out[key] = redactSecrets(entry)
    }
    return out
  }
  return value
}

const pick = (row: unknown, fields: readonly string[]): unknown => {
  if (!row || typeof row !== "object") return row ?? null
  const source = row as Record<string, unknown>
  const out: Record<string, unknown> = {}
  for (const field of fields) {
    if (field in source) out[field] = redactSecrets(source[field])
  }
  return out
}

/** Only the allowlisted fields of each known section; unknown sections are dropped. */
export const pickExportFields = (userData: Record<string, unknown>) => {
  const out: Record<string, unknown> = {}
  for (const [section, model] of Object.entries(EXPORT_SECTIONS) as Array<[string, ModelName]>) {
    if (!(section in userData)) continue
    const value = userData[section]
    const fields = EXPORT_FIELDS[model]
    out[section] = Array.isArray(value) ? value.map((row) => pick(row, fields)) : pick(value, fields)
  }
  return out
}

const pickDiscordProfile = (profile: unknown) => {
  if (!profile || typeof profile !== "object") return null
  const picked = pick(profile, DISCORD_PROFILE_FIELDS) as Record<string, unknown>
  if (Array.isArray(picked.guilds)) picked.guilds = picked.guilds.map((guild) => pick(guild, GUILD_FIELDS))
  return picked
}

export const buildJsonExport = (
  discordId: string,
  userData: Record<string, unknown>,
  storedProfile: unknown,
  now: Date = new Date(),
) => ({
  format: "vectobeat-data-export",
  version: 2,
  generatedAt: now.toISOString(),
  discordId,
  account: pickExportFields(userData),
  discordProfile: pickDiscordProfile(storedProfile),
})

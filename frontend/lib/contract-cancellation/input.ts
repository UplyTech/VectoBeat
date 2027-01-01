/** Reads and checks what was entered. */
import { CANCELLATION_COPY, type CancellationKind, type CancellationLanguage } from "../contract-cancellation-copy"

export type CancellationInput = {
  name: string
  email: string
  discordId: string | null
  contract: string
  kind: CancellationKind
  reason: string | null
  endAt: "earliest" | string
  language: CancellationLanguage
}

/** How the receipt was confirmed: by email, or only on the page (and why). */
export type ConfirmationChannel = "email" | "page_limit" | "page_failed"

export type CancellationRecord = CancellationInput & {
  id: string
  receivedAt: Date
  confirmationSent: boolean
  channel?: ConfirmationChannel
  /** How the contract holder was recognised (server-side only). */
  holder?: "discord_id" | "email"
  /** One-time token of the confirmation link; only in memory and in the mail, stored as hash. */
  confirmToken?: string
}

/** Reference printed on the page and in the mail, from the stored id. */
export const cancellationReference = (id: string) => `K-${id.replace(/-/g, "").slice(0, 12).toUpperCase()}`

// Security review F8: strict input checks.
// Local part from a safe character set; domain labels; TLD letters or IDN (xn--).
const EMAIL =
  /^[a-z0-9._%+-]{1,64}@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.){1,8}(?:[a-z]{2,24}|xn--[a-z0-9-]{1,59})$/i

/** Discord IDs are snowflakes: 17 to 20 digits. */
export const DISCORD_SNOWFLAKE = /^\d{17,20}$/

/** Collapses whitespace, drops control characters, cuts by code point (never inside a surrogate pair). */
const normalise = (value: unknown) =>
  typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim() : ""

export const clean = (value: unknown, max: number) => Array.from(normalise(value)).slice(0, max).join("")

/** A real calendar day: 2026-02-30 does not roll over into March. */
const isCalendarDay = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export type CancellationError = keyof (typeof CANCELLATION_COPY)["de"]["errors"]

export const parseCancellation = (
  body: Record<string, unknown>,
): { ok: true; data: CancellationInput } | { ok: false; error: CancellationError } => {
  const language: CancellationLanguage = body.language === "en" ? "en" : "de"
  const name = clean(body.name, 120)
  const rawEmail = normalise(body.email).toLowerCase()
  const email = rawEmail.length <= 254 ? rawEmail : ""
  const discordId = clean(body.discordId, 21) || null
  const contract = clean(body.contract, 300)
  const kind: CancellationKind = body.kind === "extraordinary" ? "extraordinary" : "ordinary"
  const reason = clean(body.reason, 1000) || null
  const rawEnd = clean(body.endAt, 10)
  // Owner decision: only the email address is required.
  if (!EMAIL.test(email)) return { ok: false, error: "email" }
  if (discordId && !DISCORD_SNOWFLAKE.test(discordId)) return { ok: false, error: "discordId" }
  if (kind === "extraordinary" && !reason) return { ok: false, error: "reason" }
  let endAt: CancellationInput["endAt"] = "earliest"
  if (rawEnd && rawEnd !== "earliest") {
    if (!isCalendarDay(rawEnd)) {
      return { ok: false, error: "endAt" }
    }
    endAt = rawEnd
  }
  return { ok: true, data: { name, email, discordId, contract, kind, reason: kind === "extraordinary" ? reason : null, endAt, language } }
}

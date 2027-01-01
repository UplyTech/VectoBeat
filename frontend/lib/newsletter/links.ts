/** Addresses and keys for the newsletter. */
import crypto from "crypto"

const appUrl =
  process.env.NEXT_PUBLIC_URL ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")

const normalizedAppUrl = appUrl.replace(/\/$/, "")
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const newToken = () => crypto.randomBytes(32).toString("base64url")
export const hashToken = (token: string) => crypto.createHash("sha256").update(token).digest("hex")
export const isToken = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{16,128}$/.test(value)

export const normalizeNewsletterEmail = (value: unknown) => {
  if (typeof value !== "string") return null
  const email = value.trim().toLowerCase()
  if (email.length > 190 || !EMAIL_PATTERN.test(email)) return null
  return email
}

export const newsletterConfirmUrl = (token: string) =>
  `${normalizedAppUrl}/newsletter?action=confirm&token=${encodeURIComponent(token)}`

export const newsletterUnsubscribeUrl = (token: string) =>
  `${normalizedAppUrl}/newsletter?action=unsubscribe&token=${encodeURIComponent(token)}`

/** Target of the List-Unsubscribe header (RFC 8058 one-click POST). */
export const newsletterOneClickUrl = (token: string) =>
  `${normalizedAppUrl}/api/newsletter/unsubscribe?token=${encodeURIComponent(token)}`

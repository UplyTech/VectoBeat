/** The link with which a cancellation is confirmed. */
import { createHash } from "node:crypto"
import type { CancellationLanguage } from "../contract-cancellation-copy"

/** Validity of the confirmation link. */
export const CONFIRM_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000

export const hashConfirmToken = (token: string) => createHash("sha256").update(token).digest("hex")
const SITE_URL = () => (process.env.NEXT_PUBLIC_URL || "https://vectobeat.uplytech.de").replace(/\/$/, "")

/**
 * Review N4: the token travels in the fragment (#token=…), which browsers never
 * send to the server, so it stays out of access logs (Traefik, Cloudflare,
 * Next) and out of the Referer. The page reads it in the browser.
 */
export const confirmLink = (token: string, language: CancellationLanguage) =>
  `${SITE_URL()}/vertraege-kuendigen/bestaetigen${language === "en" ? "?lang=en" : ""}#token=${encodeURIComponent(token)}`

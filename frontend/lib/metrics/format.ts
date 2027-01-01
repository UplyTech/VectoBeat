/** Numbers and addresses in a readable form. */
import { TINTS } from "../tints"

export const palette = TINTS

export const parseReferrerParts = (value?: string | null) => {
  if (!value) {
    return { host: "direct", path: "/" }
  }
  try {
    const parsed = new URL(value)
    const host = parsed.hostname || "direct"
    const path = parsed.pathname && parsed.pathname !== "/" ? parsed.pathname : "/"
    return { host, path }
  } catch {
    const sanitized = value.replace(/^[a-z]+:\/\//i, "")
    const [hostPart, ...rest] = sanitized.split("/")
    const host = hostPart || "direct"
    const path = rest.length ? `/${rest.join("/")}` : "/"
    return { host, path }
  }
}

export const shortNumber = (value: number) => {
  if (!Number.isFinite(value)) return "0"
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`
  return Math.trunc(value).toLocaleString()
}

export const normalizeNumber = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value) ? value : 0

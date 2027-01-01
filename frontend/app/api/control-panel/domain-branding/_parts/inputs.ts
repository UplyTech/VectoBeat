/** Brings domains and addresses into one form. */

export const sanitizeDomain = (value?: string | null) => {
  if (typeof value !== "string") return ""

  let input = value.trim().toLowerCase()
  if (!input) return ""

  if (input.startsWith("http://")) {
    input = input.slice(7)
  } else if (input.startsWith("https://")) {
    input = input.slice(8)
  }

  const slashIndex = input.indexOf("/")
  if (slashIndex !== -1) {
    input = input.slice(0, slashIndex)
  }

  if (!/^[a-z0-9.-]+$/.test(input)) {
    return ""
  }

  return input.slice(0, 150)
}

export const sanitizeUrl = (value?: string | null) => {
  if (!value) return ""
  const trimmed = value.trim()
  if (!trimmed) return ""
  const prefixed = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const url = new URL(prefixed)
    return url.toString().slice(0, 500)
  } catch {
    return ""
  }
}

export const sanitizeEmail = (value?: string | null) => {
  if (typeof value !== "string") return ""

  const trimmed = value.trim()
  if (!trimmed || trimmed.length > 120) return ""

  const at = trimmed.indexOf("@")
  if (at <= 0 || at !== trimmed.lastIndexOf("@")) return ""

  const local = trimmed.slice(0, at)
  const domain = trimmed.slice(at + 1)

  if (!local || !domain) return ""
  if (!domain.includes(".")) return ""
  if (domain.startsWith(".") || domain.endsWith(".")) return ""

  for (const char of local) {
    if (!/[a-z0-9._+-]/i.test(char)) return ""
  }
  for (const char of domain) {
    if (!/[a-z0-9.-]/i.test(char)) return ""
  }

  return trimmed
}

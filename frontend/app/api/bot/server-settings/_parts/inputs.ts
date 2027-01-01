/** Brings addresses, colours and domains into one form. */

export const HEX_COLOR = /^#([0-9a-f]{6})$/i

export const sanitizeDomain = (value: unknown): string => {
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

export const sanitizeUrlInput = (value: unknown): string => {
  if (typeof value !== "string") return ""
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

export const sanitizeEmailInput = (value: unknown): string => {
  if (typeof value !== "string") return ""

  const trimmed = value.trim()
  if (!trimmed) return ""
  if (trimmed.length > 120) return ""

  const atIndex = trimmed.indexOf("@")
  if (atIndex <= 0 || atIndex !== trimmed.lastIndexOf("@")) {
    return ""
  }

  const local = trimmed.slice(0, atIndex)
  const domain = trimmed.slice(atIndex + 1)

  if (!local || !domain) return ""
  if (domain.startsWith(".") || domain.endsWith(".")) return ""
  if (!domain.includes(".")) return ""

  // einfache Zeichensatzprüfung
  if (!/^[a-z0-9._+-]+$/i.test(local)) return ""
  if (!/^[a-z0-9.-]+$/i.test(domain)) return ""

  return trimmed
}

export const sanitizeHexColor = (value: unknown): string => {
  if (typeof value !== "string") return ""
  const normalized = value.trim().toUpperCase()
  return HEX_COLOR.test(normalized) ? normalized : ""
}

/** Where visitors come from, without what stands behind the question mark. */

export const parseReferrerForStorage = (value?: string | null) => {
  if (!value) {
    return { host: null as string | null, path: null as string | null }
  }

  const sanitizePath = (input: string | null) => {
    if (!input) return null
    return input.length > 255 ? input.slice(0, 255) : input
  }

  const sanitizeHost = (input: string | null) => {
    if (!input) return null
    return input.length > 128 ? input.slice(0, 128) : input
  }

  try {
    const parsed = new URL(value)
    const host = sanitizeHost(parsed.hostname || null)
    const path = sanitizePath(parsed.pathname || "/")
    return { host, path }
  } catch {
    const sanitized = value.replace(/^[a-z]+:\/\//i, "")
    const [hostPart, ...rest] = sanitized.split("/")
    const host = sanitizeHost(hostPart || null)
    const path = sanitizePath(rest.length ? `/${rest.join("/")}` : "/")
    return { host, path }
  }
}

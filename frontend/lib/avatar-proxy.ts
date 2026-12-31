/**
 * Avatars on public profile pages are fetched by our server (review H4):
 * visitors no longer contact cdn.discordapp.com, so Discord gets no visitor
 * IP addresses. Not an open proxy: the URL comes from the stored profile,
 * only cdn.discordapp.com avatar paths pass, redirects are refused, only
 * images up to MAX_AVATAR_BYTES are kept, results are cached in memory.
 */
export const MAX_AVATAR_BYTES = 512 * 1024
export const AVATAR_CACHE_MS = 6 * 60 * 60 * 1000
const AVATAR_CACHE_MAX_ENTRIES = 200
const AVATAR_SIZE = "128"
const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"])

export type Picture = { body: Uint8Array; contentType: string }
export type AvatarImage = Picture

const startsWith = (bytes: Uint8Array, signature: number[], offset = 0) =>
  bytes.byteLength >= offset + signature.length && signature.every((byte, i) => bytes[offset + i] === byte)

/**
 * Image type from the file signature (security review S4), or null. The
 * declared Content-Type must match it, so an HTML body labelled image/png
 * is refused.
 */
export const sniffImageType = (bytes: Uint8Array): string | null => {
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png"
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg"
  if (startsWith(bytes, [0x47, 0x49, 0x46, 0x38, 0x37, 0x61]) || startsWith(bytes, [0x47, 0x49, 0x46, 0x38, 0x39, 0x61])) return "image/gif"
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return "image/webp"
  return null
}

export type FetchLike = (
  url: string,
  init?: { signal?: AbortSignal; redirect?: "error" | "follow" | "manual"; headers?: Record<string, string> },
) => Promise<{
  ok: boolean
  status: number
  headers: { get: (name: string) => string | null }
  arrayBuffer: () => Promise<ArrayBuffer>
  body?: { getReader: () => StreamReader; cancel?: (reason?: unknown) => Promise<void> } | null
}>

type StreamReader = {
  read: () => Promise<{ done: boolean; value?: Uint8Array }>
  cancel: (reason?: unknown) => Promise<void>
}

/**
 * Reads at most `limit` bytes and stops as soon as the body grows past it,
 * with or without Content-Length (security review S2). Returns null when
 * the body is too large.
 */
export const readLimited = async (
  res: { arrayBuffer: () => Promise<ArrayBuffer>; body?: { getReader: () => StreamReader } | null },
  limit: number,
): Promise<Uint8Array | null> => {
  if (!res.body || typeof res.body.getReader !== "function") {
    const whole = new Uint8Array(await res.arrayBuffer())
    return whole.byteLength > limit ? null : whole
  }
  const reader = res.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if (!value) continue
    total += value.byteLength
    if (total > limit) {
      await reader.cancel("picture too large").catch(() => undefined)
      return null
    }
    chunks.push(value)
  }
  const out = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    out.set(chunk, offset)
    offset += chunk.byteLength
  }
  return out
}

/**
 * Returns the normalised Discord avatar URL, or null if the value is not a
 * cdn.discordapp.com avatar (https, default port, no credentials,
 * /avatars/... or /embed/avatars/...).
 */
export const normalizeDiscordAvatarUrl = (value: unknown): string | null => {
  if (typeof value !== "string" || !value.trim()) return null
  let url: URL
  try {
    url = new URL(value.trim())
  } catch {
    return null
  }
  if (url.protocol !== "https:") return null
  if (url.hostname.toLowerCase() !== "cdn.discordapp.com") return null
  if (url.port || url.username || url.password) return null
  if (!/^\/(embed\/)?avatars\/[A-Za-z0-9_/.-]+$/.test(url.pathname) || url.pathname.includes("..")) return null
  url.hash = ""
  url.search = ""
  url.searchParams.set("size", AVATAR_SIZE)
  return url.toString()
}

const cache = new Map<string, { image: AvatarImage; expires: number }>()

export const clearAvatarCache = () => cache.clear()

const remember = (key: string, image: AvatarImage, now: number) => {
  cache.delete(key)
  cache.set(key, { image, expires: now + AVATAR_CACHE_MS })
  while (cache.size > AVATAR_CACHE_MAX_ENTRIES) {
    const oldest = cache.keys().next().value
    if (oldest === undefined) break
    cache.delete(oldest)
  }
}

// Review N1: an early return must release the response body, otherwise
// undici keeps the socket until garbage collection.
const discardBody = async (res: { body?: { cancel?: (reason?: unknown) => Promise<void> } | null }) => {
  try {
    await res.body?.cancel?.("picture refused")
  } catch {
    // already closed or locked: nothing left to release
  }
}

/** A picture from another site, or null. The caller has checked the address; redirects are refused. */
export const fetchPicture = async (url: string, limit: number, fetchImpl: FetchLike): Promise<Picture | null> => {
  let res: Awaited<ReturnType<FetchLike>>
  try {
    res = await fetchImpl(url, { signal: AbortSignal.timeout(5000), redirect: "error" })
  } catch {
    return null
  }
  if (!res.ok) {
    await discardBody(res)
    return null
  }

  const contentType = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase()
  if (!ALLOWED_TYPES.has(contentType)) {
    await discardBody(res)
    return null
  }
  const declared = Number(res.headers.get("content-length") ?? "")
  if (Number.isFinite(declared) && declared > limit) {
    await discardBody(res)
    return null
  }

  let body: Uint8Array | null
  try {
    body = await readLimited(res, limit)
  } catch {
    return null
  }
  if (!body || body.byteLength === 0) return null
  return sniffImageType(body) === contentType ? { body, contentType } : null
}

export const fetchDiscordAvatar = async (
  rawUrl: unknown,
  fetchImpl: FetchLike,
  now: number = Date.now(),
): Promise<AvatarImage | null> => {
  const url = normalizeDiscordAvatarUrl(rawUrl)
  if (!url) return null

  const cached = cache.get(url)
  if (cached && cached.expires > now) return cached.image

  const image = await fetchPicture(url, MAX_AVATAR_BYTES, fetchImpl)
  if (image) remember(url, image, now)
  return image
}

/** Path of the proxied avatar for a public profile handle. */
export const profileAvatarPath = (handle: string) => `/api/profile/${encodeURIComponent(handle)}/avatar`

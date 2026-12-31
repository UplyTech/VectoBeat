import { fetchPicture, type FetchLike, type Picture } from "./avatar-proxy"

/** Where the music sources of the bot keep their covers. Nothing else is fetched, and redirects are refused. */
const COVER_HOSTS = [
  /^i\.ytimg\.com$/,
  /^i\d\.sndcdn\.com$/,
  /^i\.scdn\.co$/,
  /^f4\.bcbits\.com$/,
  /^static-cdn\.jtvnw\.net$/,
  /^i\.vimeocdn\.com$/,
  /^cdn-images\.dzcdn\.net$/,
]
export const MAX_COVER_BYTES = 2 * 1024 * 1024

/** The address in its plain form, or null if it is not a cover of one of these services. */
export const coverUrl = (value: string | null): string | null => {
  if (!value || value.length > 1000) return null
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return null
  }
  if (url.protocol !== "https:" || url.port || url.username || url.password) return null
  if (!COVER_HOSTS.some((host) => host.test(url.hostname.toLowerCase()))) return null
  url.hash = ""
  return url.toString()
}

export const fetchCover = async (value: string | null, fetchImpl: FetchLike = fetch as unknown as FetchLike): Promise<Picture | null> => {
  const url = coverUrl(value)
  return url ? fetchPicture(url, MAX_COVER_BYTES, fetchImpl) : null
}

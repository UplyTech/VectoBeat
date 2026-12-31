/**
 * Address of a song cover on our own site. The browser never asks YouTube, SoundCloud and the like itself,
 * so they do not learn who listens to what. What the server refuses falls back to the drawn label.
 */
export const coverPath = (url: string | null | undefined): string | null => {
  if (!url) return null
  if (url.startsWith("/") && !url.startsWith("//")) return url
  return url.startsWith("https://") ? `/cover?u=${encodeURIComponent(url)}` : null
}

export type ServiceId = "spotify" | "youtube" | "applemusic" | "deezer" | "soundcloud" | "tidal" | "bandcamp" | "amazonmusic"

export const SERVICE_NAMES: Record<ServiceId, string> = {
  spotify: "Spotify",
  youtube: "YouTube",
  applemusic: "Apple Music",
  deezer: "Deezer",
  soundcloud: "SoundCloud",
  tidal: "Tidal",
  bandcamp: "Bandcamp",
  amazonmusic: "Amazon Music",
}

/** The same hosts as SERVICES in bot/src/services/playlist_library_service.py. */
const HOSTS: Array<[ServiceId, RegExp]> = [
  ["spotify", /^((open|play)\.spotify\.com|spotify\.(link|app\.link))$/],
  ["youtube", /^(((www|m|music)\.)?youtube\.com|youtu\.be)$/],
  ["applemusic", /^(geo\.)?(music|itunes)\.apple\.com$/],
  ["deezer", /^(((www|link)\.)?deezer\.com|deezer\.page\.link)$/],
  ["soundcloud", /^((www|m|on)\.)?soundcloud\.com$/],
  ["tidal", /^((www|listen)\.)?tidal\.com$/],
  ["bandcamp", /^([\w-]+\.)?bandcamp\.com$/],
  ["amazonmusic", /^music\.amazon\.[a-z.]+$/],
]

/** The music service behind a link, or null. */
export const serviceOf = (link: string): ServiceId | null => {
  try {
    const { protocol, hostname } = new URL(link.trim())
    if (protocol !== "https:" && protocol !== "http:") return null
    return HOSTS.find(([, host]) => host.test(hostname))?.[0] ?? null
  } catch {
    return null
  }
}

const CODE = /^[A-HJKMNP-Z2-9]{10}$/

/** The share code in a pasted code or link, written as ABCDE-FGHJK, or null. */
export const codeIn = (input: string): string | null => {
  const link = serviceOf(input) ? null : /\/playlist\/([\w-]+)/.exec(input)?.[1]
  const code = (link ?? input).replace(/[\s-]/g, "").toUpperCase()
  return CODE.test(code) ? `${code.slice(0, 5)}-${code.slice(5)}` : null
}

/** Keeps a code from /playlist/<code> until the page with the playlists is open. */
export const CODE_KEY = "vectobeat-playlist-code"

/** "Spotify, YouTube und Deezer" */
export const listed = (names: string[], locale: string) => new Intl.ListFormat(locale, { type: "conjunction" }).format(names)

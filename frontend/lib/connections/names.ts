/** What a video platform adds to a title and no music database knows. */
const NOISE = /\s*[([][^()[\]]*\b(?:official|lyrics?|audio|video|videoclip|visuali[sz]er|hd|hq|4k|m\/?v)\b[^()[\]]*[)\]]/gi
/** Only there is the title "Artist - Song", written by whoever uploaded it. */
const UPLOADS = new Set(["youtube", "youtubemusic", "soundcloud", "twitch", "vimeo", "http"])

const tidy = (text: string) => text.replace(/\s+/g, " ").trim()

/** Artist and song as Last.fm and ListenBrainz know them, as far as the title tells. */
export const songNames = ({ title, author, source }: { title: string; author: string; source?: string | null }) => {
  const name = tidy(title.replace(NOISE, "")) || tidy(title)
  const artist = tidy(author.replace(/\s+-\s+Topic$/i, "").replace(/VEVO$/i, ""))
  // An official channel already names the artist, so its titles are left alone.
  const parts = !source || UPLOADS.has(source.toLowerCase()) ? /^(.+?)\s+[-–—]\s+(.+)$/.exec(name) : null
  if (parts && !/\s-\s+Topic$/i.test(author)) return { artist: parts[1], track: parts[2] }
  return { artist: artist || "Unknown", track: name }
}

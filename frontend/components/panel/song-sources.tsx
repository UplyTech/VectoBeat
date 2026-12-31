"use client"

import { Block } from "./ui"
import { useMusicList, type Track } from "./use-music"
import { useText } from "@/lib/ui-language"

const NAMES: Record<string, string> = { youtube: "YouTube", youtubemusic: "YouTube Music", spotify: "Spotify", soundcloud: "SoundCloud", deezer: "Deezer", bandcamp: "Bandcamp", applemusic: "Apple Music", twitch: "Twitch", vimeo: "Vimeo", mixcloud: "Mixcloud" }
const COLOURS = ["#ff8a1e", "#a874ff", "#5ec8b8", "#ff6f86", "#f3c13a", "#5aa2ff"]

/** How many of the last songs came from which service. */
export const sourceShares = (tracks: Pick<Track, "source">[]) => {
  const totals = new Map<string, number>()
  for (const { source } of tracks) if (source) totals.set(source, (totals.get(source) ?? 0) + 1)
  const all = [...totals].sort((a, b) => b[1] - a[1])
  const rest = all.slice(5).reduce((sum, [, count]) => sum + count, 0)
  return [...all.slice(0, 5), ...(rest ? [["other", rest] as [string, number]] : [])]
}

export function SongSources({ guildId }: { guildId: string }) {
  const text = useText()
  const { value } = useMusicList<Track[]>(guildId, "history")
  const shares = sourceShares(value ?? [])
  const total = shares.reduce((sum, [, count]) => sum + count, 0)
  if (!total) return null
  const name = (id: string) => (id === "other" ? text({ en: "Others", de: "Andere" }) : (NAMES[id] ?? id[0].toUpperCase() + id.slice(1)))
  return (
    <Block className="mt-5" title={text({ en: "Where the songs come from", de: "Woher die Lieder kommen" })}>
      <div aria-hidden className="flex h-4 gap-0.5 overflow-hidden rounded-full">
        {shares.map(([id, count], i) => (
          <span key={id} className="bar-grow" style={{ width: `${(count / total) * 100}%`, background: COLOURS[i] }} />
        ))}
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-7 gap-y-2">
        {shares.map(([id, count], i) => (
          <li key={id} className="flex items-center gap-2.5">
            <span aria-hidden className="size-3 rounded-full" style={{ background: COLOURS[i] }} />
            {name(id)} <span className="text-foreground/65">{Math.round((count / total) * 100)} %</span>
          </li>
        ))}
      </ul>
    </Block>
  )
}

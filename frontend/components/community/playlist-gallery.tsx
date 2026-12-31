"use client"

import { useState } from "react"
import { ArrowUpRight } from "lucide-react"
import { CopyCommand } from "@/components/blog/copy-command"
import type { GalleryPlaylist } from "@/lib/community/events"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

const SOURCES: Array<[RegExp, string]> = [[/spotify/, "Spotify"], [/youtu/, "YouTube"], [/soundcloud/, "SoundCloud"], [/deezer/, "Deezer"], [/apple/, "Apple Music"]]
const sourceOf = (url: string) => SOURCES.find(([test]) => test.test(new URL(url).hostname))?.[1] ?? "Web"
const PAPERS = ["bg-[#d9c8f7]", "bg-[#b99bf0]", "bg-[#ece3ff]"]
const STEP = 18

/** Playlists people suggested, as labelled tapes. One tap copies the command that loads the whole list. */
export function PlaylistGallery({ playlists }: { playlists: GalleryPlaylist[] }) {
  const text = useText()
  const [source, setSource] = useState<string | null>(null)
  const [shown, setShown] = useState(STEP)
  const sources = [...new Set(playlists.map((entry) => sourceOf(entry.url)))]
  const hits = playlists.filter((entry) => !source || sourceOf(entry.url) === source)
  return (
    <>
      {sources.length > 1 && (
        <div role="group" aria-label={text({ en: "Where from?", de: "Woher?" })} className="mt-8 flex flex-wrap gap-2.5">
          {[null, ...sources].map((name) => <button key={name ?? "all"} type="button" aria-pressed={source === name} onClick={() => { setSource(name); setShown(STEP) }} className="btn btn-line aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-black">{name ?? text({ en: "All", de: "Alle" })}</button>)}
        </div>
      )}
      <ul className="mt-10 grid gap-x-7 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
        {hits.slice(0, shown).map((entry, i) => (
          <li key={entry.id} className="flex flex-col gap-3">
            <div className="relative bg-[#0f0719] p-3.5 pb-11 shadow-[0_18px_40px_rgba(8,2,20,.45)]">
              <div className={cn("p-4 text-[#1a0b02]", PAPERS[i % PAPERS.length])}>
                <p className="font-display line-clamp-2 min-h-[3.3rem] text-2xl font-extrabold leading-tight [overflow-wrap:anywhere]">{entry.title}</p>
                <p className="mt-2 truncate">{entry.author ? text({ en: `from ${entry.author}`, de: `von ${entry.author}` }) : text({ en: "from someone in the community", de: "von jemandem aus der Community" })}</p>
              </div>
              <span aria-hidden className="mx-auto mt-4 flex h-14 w-3/5 items-center justify-between rounded-full bg-[#2a1848] px-3">
                {[0, 1].map((reel) => <span key={reel} className="grid size-10 place-items-center rounded-full border-[5px] border-dashed border-white/80" />)}
              </span>
              <a href={entry.url} target="_blank" rel="noopener noreferrer nofollow" className="absolute bottom-2.5 left-4 inline-flex min-h-8 items-center gap-1 font-semibold text-white hover:text-primary">{sourceOf(entry.url)} <ArrowUpRight aria-hidden size={17} /></a>
              {entry.votes > 0 && <span className="absolute bottom-3 right-4 text-white/80">{entry.votes === 1 ? text({ en: "1 vote", de: "1 Stimme" }) : text({ en: `${entry.votes} votes`, de: `${entry.votes} Stimmen` })}</span>}
            </div>
            <CopyCommand short command={`/play query:${entry.url}`} />
          </li>
        ))}
      </ul>
      {hits.length > shown && <button type="button" onClick={() => setShown(shown + STEP)} className="btn btn-lg btn-line mt-12">{text({ en: "More tapes", de: "Mehr Kassetten" })}</button>}
    </>
  )
}

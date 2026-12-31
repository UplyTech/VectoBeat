"use client"

import { useEffect, useState } from "react"
import { X } from "lucide-react"
import { Cover } from "./cover"
import { codeIn, listed, serviceOf, SERVICE_NAMES, type ServiceId } from "./links"
import { useBot, useBotAction } from "./use-bot"
import { callBot, clock, codeOf, useBotWords, type Track } from "./use-music"
import { useLocale, useText } from "@/lib/ui-language"

type Sources = { works: ServiceId[]; plan: ServiceId[]; missing: ServiceId[]; sure: boolean }
type Look = { title: string; count: number; duration: number; leftOut: number; server: string | null; songs: Track[] }
export type Imported = { name: string; title: string; count: number }

/** Paste a link or a code, see what is behind it, take it over. */
export function PlaylistImport({ guildId, start, onClose, onDone }: { guildId: string; start: string; onClose: () => void; onDone: (_answer: Imported) => void }) {
  const text = useText()
  const locale = useLocale()
  const words = useBotWords()
  const { run } = useBotAction(guildId)
  const { value: sources } = useBot<Sources>(guildId, "playlist-sources")
  const [source, setSource] = useState(start)
  const [found, setFound] = useState<{ source: string; look?: Look; code?: string } | null>(null)
  const [name, setName] = useState("")
  const [busy, setBusy] = useState(false)
  const wanted = source.trim()
  const service = serviceOf(wanted)
  const usable = Boolean(service || codeIn(wanted))
  // Known before the bot is asked.
  const closed = service && sources?.missing.includes(service) ? service : null
  const current = found?.source === wanted ? found : null
  const names = (ids: ServiceId[]) => listed(ids.map((id) => SERVICE_NAMES[id]), locale)

  useEffect(() => {
    if (!usable || closed) return
    let alive = true
    const timer = window.setTimeout(() => {
      callBot<Look>(guildId, "playlist-import", { source: wanted, look: true })
        .then((look) => {
          if (!alive) return
          setFound({ source: wanted, look })
          setName(look.title)
        })
        .catch((error) => alive && setFound({ source: wanted, code: codeOf(error) }))
    }, 250)
    return () => {
      alive = false
      window.clearTimeout(timer)
    }
  }, [guildId, wanted, usable, closed])

  const take = async () => {
    setBusy(true)
    const answer = await run<Imported>("playlist-import", { source: wanted, name: name.trim() || undefined })
    setBusy(false)
    if (answer) onDone(answer)
  }
  const look = current?.look

  return (
    <section aria-label={text({ en: "Take over a playlist", de: "Playlist übernehmen" })} className="mb-7 rounded-xl border border-border bg-card p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <label htmlFor="playlist-source" className="text-lg font-semibold">
            {text({ en: "Link of a playlist or code from another server", de: "Link einer Playlist oder Code von einem anderen Server" })}
          </label>
          <input id="playlist-source" autoFocus value={source} onChange={(event) => setSource(event.target.value)} autoComplete="off" spellCheck={false} placeholder="https://open.spotify.com/playlist/…" className="field mt-2.5" />
        </div>
        <button type="button" onClick={onClose} aria-label={text({ en: "Close", de: "Schließen" })} className="-mr-2 -mt-2 flex size-11 shrink-0 items-center justify-center rounded-lg text-foreground/65 hover:bg-foreground/6 hover:text-foreground">
          <X size={20} />
        </button>
      </div>
      <div role="status">
        {!wanted || (!usable && wanted.length < 6) ? (
          <p className="mt-3 max-w-[75ch] text-foreground/65">
            {sources
              ? [
                  sources.works.length > 0 && text({ en: `Works with ${names(sources.works)}, with all songs of the list.`, de: `Klappt mit ${names(sources.works)}, und zwar mit allen Liedern der Liste.` }),
                  sources.plan.length > 0 && text({ en: `${names(sources.plan)} comes with a bigger plan.`, de: `${names(sources.plan)} gehört zu einem größeren Plan.` }),
                  sources.missing.length > 0 && text({ en: `The bot cannot read ${names(sources.missing)} at the moment.`, de: `${names(sources.missing)} kann der Bot zurzeit nicht lesen.` }),
                  !sources.sure && text({ en: "The music server is not answering right now, so a link may still fail.", de: "Der Musikserver antwortet gerade nicht, ein Link kann also trotzdem scheitern." }),
                ]
                  .filter(Boolean)
                  .join(" ")
              : text({ en: "Open the playlist in your music app, tap Share and copy the link.", de: "Öffne die Playlist in deiner Musik-App, tippe auf Teilen und kopiere den Link." })}
          </p>
        ) : closed ? (
          <p className="mt-3 text-amber-300">{text({ en: `The bot cannot read playlists of ${SERVICE_NAMES[closed]} at the moment.`, de: `Playlists von ${SERVICE_NAMES[closed]} kann der Bot zurzeit nicht lesen.` })}</p>
        ) : !usable ? (
          <p className="mt-3 text-amber-300">{words("link_unknown")}</p>
        ) : !current ? (
          <p className="mt-3 text-foreground/65">{service ? text({ en: `Looking at ${SERVICE_NAMES[service]} …`, de: `Schaue bei ${SERVICE_NAMES[service]} nach …` }) : text({ en: "Looking up the code …", de: "Code wird nachgeschlagen …" })}</p>
        ) : current.code ? (
          <p className="mt-3 text-amber-300">{words(current.code)}</p>
        ) : null}
      </div>
      {look && (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void take()
          }}
          className="mt-5 grid gap-x-10 gap-y-5 border-t border-border pt-5 md:grid-cols-2"
        >
          <div>
            <label className="grid gap-1.5 font-medium">
              {text({ en: "Name on this server", de: "Name auf diesem Server" })}
              <input value={name} onChange={(event) => setName(event.target.value)} required maxLength={50} className="field" />
            </label>
            <p className="mt-3 text-foreground/70">
              {look.server
                ? text({ en: `${look.count} songs from ${look.server}, ${clock(look.duration)} of music.`, de: `${look.count} Lieder von ${look.server}, ${clock(look.duration)} Musik.` })
                : text({ en: `${look.count} songs, ${clock(look.duration)} of music.`, de: `${look.count} Lieder, ${clock(look.duration)} Musik.` })}
              {look.leftOut > 0 && ` ${text({ en: `${look.leftOut} are left out because your plan does not include their source.`, de: `${look.leftOut} fehlen, weil ihre Quelle nicht zu deinem Plan gehört.` })}`}
            </p>
            <button type="submit" disabled={busy || !name.trim()} className="btn btn-flow mt-4 disabled:opacity-50">
              {busy ? text({ en: "Being taken over …", de: "Wird übernommen …" }) : text({ en: `Take over ${look.count} songs`, de: `${look.count} Lieder übernehmen` })}
            </button>
          </div>
          <ol className="space-y-2">
            {look.songs.map((song, i) => (
              <li key={`${song.title}-${i}`} className="flex items-center gap-3">
                <Cover title={song.title} url={song.artworkUrl} className="size-9" />
                <span className="min-w-0 truncate">
                  {song.title} <span className="text-foreground/60">{song.author}</span>
                </span>
              </li>
            ))}
            {look.count > look.songs.length && <li className="text-foreground/60">{text({ en: `and ${look.count - look.songs.length} more`, de: `und ${look.count - look.songs.length} weitere` })}</li>}
          </ol>
        </form>
      )}
    </section>
  )
}

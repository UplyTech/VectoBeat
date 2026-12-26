"use client"

import { useEffect, useState, type FormEvent } from "react"
import { ChevronLeft, Link2, ListPlus } from "lucide-react"
import { Cover } from "./cover"
import { CODE_KEY } from "./links"
import { PlaylistEditor, useChangeText, type Playlist } from "./playlist-editor"
import { PlaylistImport } from "./playlist-import"
import { Popover } from "./popover"
import { Empty, PlanLock, ViewHeader } from "./ui"
import { useBot, useBotAction } from "./use-bot"
import { clock } from "./use-music"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

/** The code of a shared playlist whose link was opened just before. It is used once. */
const waitingCode = () => {
  try {
    const code = window.sessionStorage.getItem(CODE_KEY)
    window.sessionStorage.removeItem(CODE_KEY)
    return code
  } catch {
    return null
  }
}

function NewPlaylist({ onCreate }: { onCreate: (_name: string, _empty: boolean) => Promise<boolean> }) {
  const text = useText()
  const [name, setName] = useState("")
  return (
    <Popover label={text({ en: "New playlist", de: "Neue Playlist" })} title={false} align="right" button={<><ListPlus size={18} /> {text({ en: "New playlist", de: "Neue Playlist" })}</>} buttonClass="btn btn-line">
      {(close) => {
        const create = async (empty: boolean) => {
          if (name.trim() && (await onCreate(name.trim(), empty))) {
            setName("")
            close()
          }
        }
        return (
          <form onSubmit={(event: FormEvent) => { event.preventDefault(); void create(false) }} className="grid gap-2.5 p-2">
            <input autoFocus value={name} onChange={(event) => setName(event.target.value)} required maxLength={50} aria-label={text({ en: "Name of the playlist", de: "Name der Playlist" })} placeholder={text({ en: "Name, for example Friday", de: "Name, zum Beispiel Freitag" })} className="field" />
            <button type="submit" disabled={!name.trim()} className="btn btn-flow disabled:opacity-50">{text({ en: "With what is playing now", de: "Mit dem, was gerade läuft" })}</button>
            <button type="button" disabled={!name.trim()} onClick={() => void create(true)} className="btn btn-line disabled:opacity-50">{text({ en: "Empty, I add songs myself", de: "Leer, ich fülle sie selbst" })}</button>
          </form>
        )
      }}
    </Popover>
  )
}

export function PlaylistsView({ guildId, unlocked }: { guildId: string; unlocked: boolean }) {
  const text = useText()
  const changeText = useChangeText()
  const { value, loading, error, reload } = useBot<Playlist[]>(guildId, "playlists", { enabled: unlocked, every: 20 })
  const { run, say } = useBotAction(guildId)
  const [picked, setPicked] = useState<string | null>(null)
  const [importing, setImporting] = useState<string | null>(null)
  const playlists = value ?? []
  // Computers always show one next to the list, phones only the one that was opened.
  const open = playlists.find((playlist) => playlist.name === picked) ?? playlists[0]
  const songs = (count: number) => text({ en: count === 1 ? "1 song" : `${count} songs`, de: count === 1 ? "1 Song" : `${count} Songs` })

  useEffect(() => {
    if (unlocked) setImporting((old) => old ?? waitingCode())
  }, [unlocked])

  const show = async (name: string) => {
    await reload()
    setPicked(name)
  }
  const undoStep = (undo: string) => async () => {
    const back = await run<{ name: string }>("playlist-undo", { undo })
    if (back) await show(back.name)
  }
  const create = async (name: string, empty: boolean) => {
    const answer = await run<{ name: string; title: string; count: number }>("playlist-save", { name, empty })
    if (!answer) return false
    await show(answer.name)
    say(empty ? text({ en: `“${answer.title}” is there. Add the first songs.`, de: `„${answer.title}“ ist da. Füge die ersten Songs hinzu.` }) : text({ en: `“${answer.title}” saved with ${songs(answer.count)}`, de: `„${answer.title}“ mit ${songs(answer.count)} gespeichert` }))
    return true
  }
  const remove = async (playlist: Playlist) => {
    const answer = await run<{ undo: string }>("playlist-delete", { name: playlist.name })
    if (!answer) return
    setPicked(null)
    await reload()
    say(text({ en: `“${playlist.title}” deleted`, de: `„${playlist.title}“ gelöscht` }), undoStep(answer.undo))
  }

  return (
    <>
      <ViewHeader
        title={text({ en: "Playlists", de: "Playlists" })}
        intro={text({ en: "Everyone with access to this panel can add, sort and remove songs. Changes are saved at once.", de: "Alle mit Zugang zu diesem Panel können Songs hinzufügen, sortieren und entfernen. Änderungen sind sofort gespeichert." })}
        actions={
          unlocked && (
            <>
              <button type="button" onClick={() => setImporting("")} className="btn btn-flow">
                <Link2 size={18} /> {text({ en: "Take over a playlist", de: "Playlist übernehmen" })}
              </button>
              <NewPlaylist onCreate={create} />
            </>
          )
        }
      />
      {!unlocked ? (
        <PlanLock plan="starter">{text({ en: "Bring your playlists from Spotify or YouTube, edit them together and play them again, from here or with /playlist.", de: "Hol eure Playlists von Spotify oder YouTube, bearbeitet sie zusammen und spielt sie wieder ab, von hier oder mit /playlist." })}</PlanLock>
      ) : (
        <>
          {importing !== null && (
            <PlaylistImport
              guildId={guildId}
              start={importing}
              onClose={() => setImporting(null)}
              onDone={(answer) => {
                setImporting(null)
                void show(answer.name)
                say(text({ en: `“${answer.title}” taken over with ${songs(answer.count)}`, de: `„${answer.title}“ mit ${songs(answer.count)} übernommen` }))
              }}
            />
          )}
          {error && <p role="alert" className="mb-5 text-amber-300">{error}</p>}
          {!loading && !error && playlists.length === 0 && importing === null && (
            <Empty title={text({ en: "No playlist yet", de: "Noch keine Playlist" })} action={<button type="button" onClick={() => setImporting("")} className="btn btn-line">{text({ en: "Paste a link", de: "Link einfügen" })}</button>}>
              {text({ en: "Paste the link of a playlist from Spotify or YouTube, or save what is playing right now.", de: "Füge den Link einer Playlist von Spotify oder YouTube ein, oder speichere, was gerade läuft." })}
            </Empty>
          )}
          {open && (
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] xl:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
              <ul aria-label={text({ en: "Saved playlists", de: "Gespeicherte Playlists" })} className={cn("divide-y divide-border/70 border-y border-border/70 lg:block", picked && "hidden")}>
                {playlists.map((playlist) => (
                  <li key={playlist.name}>
                    <button type="button" aria-current={playlist === open ? "true" : undefined} onClick={() => setPicked(playlist.name)} className={cn("flex w-full items-center gap-4 px-2 py-3.5 text-left hover:bg-foreground/5", playlist === open && "lg:bg-foreground/8")}>
                      <span className="flex w-[88px] shrink-0 -space-x-7">
                        {playlist.tracks.slice(0, 3).map((track, i) => (
                          <Cover key={`${track.title}-${i}`} title={track.title} url={track.artworkUrl} className="ring-2 ring-background" />
                        ))}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-lg font-semibold">{playlist.title}</span>
                        <span className="block text-foreground/65">{text({ en: `${songs(playlist.count)}, ${clock(playlist.duration)}`, de: `${songs(playlist.count)}, ${clock(playlist.duration)}` })}</span>
                        {playlist.change && <span className="block truncate text-sm text-foreground/55">{changeText(playlist.change, true)}</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <div className={cn("min-w-0 lg:block", !picked && "hidden")}>
                <button type="button" onClick={() => setPicked(null)} className="btn btn-sm btn-quiet -ml-3 mb-3 lg:hidden">
                  <ChevronLeft size={18} /> {text({ en: "All playlists", de: "Alle Playlists" })}
                </button>
                <PlaylistEditor key={open.name} guildId={guildId} known={open} onChange={() => void reload()} onRename={(name) => void show(name)} onDelete={() => void remove(open)} />
              </div>
            </div>
          )}
        </>
      )}
    </>
  )
}

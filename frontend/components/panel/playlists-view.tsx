"use client"

import { useState, type FormEvent } from "react"
import { ListPlus, Play, Trash2 } from "lucide-react"
import { Cover } from "./cover"
import { Block, Empty, PlanLock, ViewHeader } from "./ui"
import { clock, useMusicList, type Track } from "./use-music"
import { useText } from "@/lib/ui-language"

type Playlist = { name: string; count: number; duration: number; tracks: Track[] }

export function PlaylistsView({ guildId, unlocked }: { guildId: string; unlocked: boolean }) {
  const text = useText()
  const { value, loading, reload, run, error } = useMusicList<Playlist[]>(guildId, "playlists", unlocked)
  const [name, setName] = useState("")
  const [done, setDone] = useState<string | null>(null)
  const [shown, setShown] = useState<string | null>(null)
  const [confirming, setConfirming] = useState<string | null>(null)
  const playlists = value ?? []

  const save = async (event: FormEvent) => {
    event.preventDefault()
    const answer = await run<{ count: number }>("playlist-save", { name })
    if (!answer) return
    setDone(text({ en: `“${name}” saved with ${answer.count} songs.`, de: `„${name}“ mit ${answer.count} Songs gespeichert.` }))
    setName("")
    void reload()
  }
  const load = async (playlist: Playlist) => {
    const answer = await run<{ added: number }>("playlist-load", { name: playlist.name })
    if (answer) setDone(text({ en: `${answer.added} songs from “${playlist.name}” are in the queue.`, de: `${answer.added} Songs aus „${playlist.name}“ sind in der Warteschlange.` }))
  }
  const remove = async (playlist: Playlist) => {
    if (confirming !== playlist.name) return setConfirming(playlist.name)
    setConfirming(null)
    await run("playlist-delete", { name: playlist.name })
    void reload()
  }

  return (
    <>
      <ViewHeader title={text({ en: "Playlists", de: "Playlists" })} intro={text({ en: "Save what is playing now and get it back with one click.", de: "Speichere, was gerade läuft, und hol es mit einem Klick zurück." })} />
      {!unlocked ? (
        <PlanLock plan="starter">{text({ en: "Save as many evenings as you like and load them again, from here or with /playlist.", de: "Speichere so viele Abende, wie du willst, und lade sie wieder, von hier oder mit /playlist." })}</PlanLock>
      ) : (
        <>
          <Block title={text({ en: "Save the current queue", de: "Aktuelle Warteschlange speichern" })}>
            <form onSubmit={(event) => void save(event)} className="flex flex-col gap-2.5 sm:flex-row">
              <input value={name} onChange={(event) => setName(event.target.value)} required maxLength={50} aria-label={text({ en: "Name of the playlist", de: "Name der Playlist" })} placeholder={text({ en: "e.g. friday", de: "z. B. freitag" })} className="field sm:max-w-xs" />
              <button type="submit" className="btn btn-flow">
                <ListPlus size={18} /> {text({ en: "Save", de: "Speichern" })}
              </button>
            </form>
            <div role="status">
            {(error || done) && (
              <p className={error ? "mt-3 text-amber-300" : "mt-3 text-emerald-400"}>
                {error ?? done}
              </p>
            )}
            </div>
          </Block>
          <div className="mt-5 space-y-3">
            {!loading && playlists.length === 0 && <Empty title={text({ en: "No playlist yet", de: "Noch keine Playlist" })}>{text({ en: "Start a few songs and save them under a name.", de: "Starte ein paar Songs und speichere sie unter einem Namen." })}</Empty>}
            {playlists.map((playlist) => (
              <div key={playlist.name} className="rounded-xl border border-border bg-card">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:p-5">
                  <button type="button" aria-expanded={shown === playlist.name} onClick={() => setShown(shown === playlist.name ? null : playlist.name)} className="flex min-w-0 flex-1 basis-44 items-center gap-x-4 text-left">
                  <span className="flex -space-x-5">
                    {playlist.tracks.slice(0, 3).map((track) => (
                      <Cover key={track.title} title={track.title} url={track.artworkUrl} className="ring-2 ring-card" />
                    ))}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xl font-semibold">{playlist.name}</span>
                    <span className="text-foreground/60">{text({ en: `${playlist.count} songs, ${clock(playlist.duration)}`, de: `${playlist.count} Songs, ${clock(playlist.duration)}` })}</span>
                  </span>
                  </button>
                  <span className="flex gap-2">
                    <button type="button" onClick={() => void load(playlist)} aria-label={text({ en: `Play ${playlist.name}`, de: `${playlist.name} abspielen` })} className="btn btn-sm btn-line">
                      <Play size={15} /> {text({ en: "Play", de: "Abspielen" })}
                    </button>
                    <button type="button" onClick={() => void remove(playlist)} aria-label={confirming === playlist.name ? text({ en: `Really delete? ${playlist.name}`, de: `Wirklich löschen? ${playlist.name}` }) : text({ en: `Delete ${playlist.name}`, de: `${playlist.name} löschen` })} className="btn btn-sm btn-line hover:border-red-400 hover:text-red-400">
                      <Trash2 size={15} /> {confirming === playlist.name ? text({ en: "Really delete?", de: "Wirklich löschen?" }) : text({ en: "Delete", de: "Löschen" })}
                    </button>
                  </span>
                </div>
                {shown === playlist.name && (
                <ol className="border-t border-border px-5 py-3">
                  {playlist.tracks.map((track, i) => (
                    <li key={`${track.title}-${i}`} className="flex gap-3 py-1.5">
                      <span className="w-6 text-right tabular-nums text-foreground/55">{i + 1}</span>
                      <span className="min-w-0 flex-1 truncate">
                        {track.title} <span className="text-foreground/55">{track.author}</span>
                      </span>
                      <span className="tabular-nums text-foreground/55">{clock(track.duration)}</span>
                    </li>
                  ))}
                </ol>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </>
  )
}

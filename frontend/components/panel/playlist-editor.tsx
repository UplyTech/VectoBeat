"use client"

import { useEffect, useState, type KeyboardEvent } from "react"
import { GripVertical, Play, Share2, Trash2, X } from "lucide-react"
import { Cover } from "./cover"
import { Popover } from "./popover"
import { useBot, useBotAction } from "./use-bot"
import { clock } from "./use-music"
import { useSort } from "./use-sort"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { PAGE, type Playlist, type Song } from "./playlist-editor/types"
import { useChangeText } from "./playlist-editor/use-change-text"
import { Title, ShareCode } from "./playlist-editor/head"
import { AddSongs } from "./playlist-editor/add-songs"

export type { Song, Change, Playlist } from "./playlist-editor/types"
export { useChangeText } from "./playlist-editor/use-change-text"

/** One playlist with all its songs. It asks every eight seconds what others have changed. */
export function PlaylistEditor({ guildId, known, onChange, onRename, onDelete }: { guildId: string; known: Playlist; onChange: () => void; onRename: (_name: string) => void; onDelete: () => void }) {
  const text = useText()
  const changeText = useChangeText()
  const { run, say } = useBotAction(guildId)
  // Nothing may slip away under the hand that is sorting.
  const [sorting, setSorting] = useState(false)
  const { value, setValue, reload } = useBot<Playlist>(guildId, "playlist", { data: { name: known.name }, every: sorting ? undefined : 8 })
  const [shown, setShown] = useState(PAGE)
  const playlist = value ?? known
  const songs = playlist.tracks

  const refresh = async () => {
    await reload()
    onChange()
  }
  const takeBack = (undo: string) => async () => {
    const back = await run<{ name: string }>("playlist-undo", { undo })
    if (back && back.name !== known.name) return onRename(back.name)
    await refresh()
  }
  /** Shows the change at once and puts the real list there as soon as the bot has answered. */
  const edit = async <R extends { undo: string }>(change: Record<string, unknown>, message: (_answer: R) => string, guess?: Song[]) => {
    if (guess) setValue({ ...playlist, tracks: guess, count: guess.length })
    const answer = await run<R>("playlist-edit", { name: known.name, ...change })
    if (answer) say(message(answer), takeBack(answer.undo))
    await refresh()
    return answer !== null
  }
  const add = (query: string) =>
    edit<{ added: number; title: string; undo: string }>({ op: "add", query }, ({ added, title }) => (added === 1 ? text({ en: `“${title}” added`, de: `„${title}“ hinzugefügt` }) : text({ en: `${added} songs added`, de: `${added} Lieder hinzugefügt` })))
  const remove = (song: Song) => edit({ op: "remove", ids: [song.id] }, () => text({ en: `“${song.title}” removed`, de: `„${song.title}“ entfernt` }), songs.filter((other) => other !== song))
  const move = (from: number, to: number) => {
    if (to < 0 || to >= songs.length || from === to) return
    const next = songs.filter((_, i) => i !== from)
    next.splice(to, 0, songs[from])
    void edit({ op: "move", id: songs[from].id, before: next[to + 1]?.id ?? null }, () => text({ en: `“${songs[from].title}” moved to place ${to + 1}`, de: `„${songs[from].title}“ auf Platz ${to + 1} verschoben` }), next)
  }
  const { list, start, mark, dragging } = useSort<HTMLOListElement>(move)
  useEffect(() => setSorting(dragging), [dragging])
  const onHandleKey = (event: KeyboardEvent, index: number) => {
    const by = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0
    if (!by) return
    event.preventDefault()
    move(index, index + by)
  }
  const rename = async (title: string) => {
    const answer = await run<{ name: string; undo: string }>("playlist-edit", { name: known.name, op: "rename", title })
    if (!answer) return false
    say(text({ en: `It is called “${title}” now`, de: `Sie heißt jetzt „${title}“` }), takeBack(answer.undo))
    if (answer.name === known.name) await refresh()
    else onRename(answer.name)
    return true
  }
  const play = async () => {
    const answer = await run<{ added: number }>("playlist-load", { name: known.name })
    if (answer) say(text({ en: `${answer.added} songs are in the queue`, de: `${answer.added} Lieder sind in der Warteschlange` }))
  }

  return (
    <section aria-label={playlist.title}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <Title title={playlist.title} onRename={rename} />
        <span className="flex flex-wrap gap-2">
          <button type="button" disabled={!songs.length} onClick={() => void play()} className="btn btn-flow disabled:opacity-50">
            <Play size={17} /> {text({ en: "Play", de: "Abspielen" })}
          </button>
          <Popover label={text({ en: "Share with another server", de: "Mit einem anderen Server teilen" })} align="right" disabled={!songs.length} button={<><Share2 size={17} /> {text({ en: "Share", de: "Teilen" })}</>} buttonClass="btn btn-line disabled:opacity-50">
            {() => <ShareCode guildId={guildId} name={known.name} />}
          </Popover>
          <button type="button" onClick={onDelete} aria-label={text({ en: `Delete ${playlist.title}`, de: `${playlist.title} löschen` })} title={text({ en: "Delete", de: "Löschen" })} className="btn btn-line px-3.5 hover:border-red-400 hover:text-red-400">
            <Trash2 size={17} />
          </button>
        </span>
      </div>
      <p className="mt-1 text-foreground/65">
        {text({ en: `${playlist.count} songs, ${clock(playlist.duration)}.`, de: `${playlist.count} Lieder, ${clock(playlist.duration)}.` })} {playlist.change && changeText(playlist.change)}
      </p>
      {playlist.linked && <p className="mt-1 text-foreground/65">{text({ en: "This list follows a link and is fetched again whenever somebody loads it with /playlist. As soon as you change something here, it no longer does.", de: "Diese Liste folgt einem Link und wird bei jedem /playlist load neu geholt. Sobald du hier etwas änderst, tut sie das nicht mehr." })}</p>}
      <div className="mt-5">
        <AddSongs guildId={guildId} onAdd={add} />
      </div>
      {songs.length === 0 && <p className="py-10 text-center text-foreground/65">{text({ en: "Still empty. Search for the first song above.", de: "Noch leer. Such oben nach dem ersten Lied." })}</p>}
      <ol ref={list} onPointerDown={start} className="mt-3">
        {songs.slice(0, shown).map((song, i) => (
          <li key={song.id ?? i} data-row={i} className={cn("group flex items-center gap-2.5 border-b border-border/60 py-1.5 sm:gap-3.5", mark(i))}>
            <button type="button" data-handle onKeyDown={(event) => onHandleKey(event, i)} aria-label={text({ en: `Move ${song.title}, place ${i + 1}. Use the arrow keys.`, de: `${song.title} verschieben, Platz ${i + 1}. Mit den Pfeiltasten.` })} className="flex h-11 w-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-foreground/45 hover:text-foreground active:cursor-grabbing">
              <GripVertical size={18} />
            </button>
            <span className="hidden w-7 shrink-0 text-right tabular-nums text-foreground/55 sm:block">{i + 1}</span>
            <Cover title={song.title} url={song.artworkUrl} className="size-10" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{song.title}</span>
              <span className="block truncate text-sm text-foreground/65">{song.author}</span>
            </span>
            <span className="shrink-0 text-sm tabular-nums text-foreground/60">{clock(song.duration)}</span>
            <button type="button" onClick={() => void remove(song)} aria-label={text({ en: `Remove ${song.title}`, de: `${song.title} entfernen` })} className="flex size-11 shrink-0 items-center justify-center rounded-md text-foreground/50 hover:text-red-400">
              <X size={18} />
            </button>
          </li>
        ))}
      </ol>
      {(songs.length > shown || playlist.count > songs.length) && (
        <button type="button" onClick={() => setShown(shown + PAGE * 2)} className="btn btn-line mt-4">
          {text({ en: `Show ${Math.min(PAGE * 2, playlist.count - shown)} more`, de: `${Math.min(PAGE * 2, playlist.count - shown)} weitere zeigen` })}
        </button>
      )}
    </section>
  )
}

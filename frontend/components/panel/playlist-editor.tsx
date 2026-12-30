"use client"

import { useCallback, useEffect, useState, type KeyboardEvent } from "react"
import { GripVertical, Pencil, Play, Plus, Search, Share2, Trash2, X } from "lucide-react"
import { CopyLink } from "./copy-link"
import { Cover } from "./cover"
import { Popover } from "./popover"
import { useBot, useBotAction } from "./use-bot"
import { clock, useBotWords, type Track } from "./use-music"
import { queryFor, useSongSearch } from "./use-song-search"
import { useSort } from "./use-sort"
import { ago } from "./when"
import { useLocale, useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

export type Song = Track & { id: string }
export type Change = { what: "created" | "added" | "removed" | "moved" | "renamed" | "imported" | "evening" | "restored"; count: number; title: string; name: string | null; at: string }
export type Playlist = { name: string; title: string; count: number; duration: number; tracks: Song[]; change: Change | null; linked: boolean }

const PAGE = 100

/** "Mila hat vor 12 Minuten 3 Lieder hinzugefügt" */
export function useChangeText() {
  const text = useText()
  const locale = useLocale()
  return useCallback(
    (change: Change, short = false) => {
      const who = change.name ?? text({ en: "Somebody", de: "Jemand" })
      const when = ago(change.at, locale)
      if (short) return text({ en: `Changed by ${who} ${when}`, de: `${who} hat ${when} etwas geändert` })
      const songs = change.count === 1 && change.title ? text({ en: `“${change.title}”`, de: `„${change.title}“` }) : text({ en: `${change.count} songs`, de: `${change.count} Lieder` })
      const done: Record<Change["what"], { en: string; de: string }> = {
        created: { en: `${who} created it ${when}.`, de: `${who} hat sie ${when} angelegt.` },
        added: { en: `${who} added ${songs} ${when}.`, de: `${who} hat ${when} ${songs} hinzugefügt.` },
        removed: { en: `${who} removed ${songs} ${when}.`, de: `${who} hat ${when} ${songs} entfernt.` },
        moved: { en: `${who} moved ${songs} ${when}.`, de: `${who} hat ${when} ${songs} verschoben.` },
        renamed: { en: `${who} renamed it ${when}. It was called “${change.title}”.`, de: `${who} hat sie ${when} umbenannt. Vorher hieß sie „${change.title}“.` },
        imported: { en: `${who} took it over ${when}.`, de: `${who} hat sie ${when} übernommen.` },
        evening: { en: `${who} made it from an evening ${when}.`, de: `${who} hat sie ${when} aus einem Abend gemacht.` },
        restored: { en: `${who} brought ${change.count} songs back ${when}.`, de: `${who} hat ${when} ${change.count} Lieder zurückgeholt.` },
      }
      return text(done[change.what] ?? done.created)
    },
    [text, locale],
  )
}

/** Search or link. One click puts the song at the end. */
function AddSongs({ guildId, onAdd }: { guildId: string; onAdd: (_query: string) => Promise<boolean> }) {
  const text = useText()
  const words = useBotWords()
  const [query, setQuery] = useState("")
  const [adding, setAdding] = useState<string | null>(null)
  const { answer, code, searching } = useSongSearch(guildId, query)
  const add = async (wanted: string) => {
    setAdding(wanted)
    if ((await onAdd(wanted)) && wanted === query.trim()) setQuery("")
    setAdding(null)
  }
  const row = "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-foreground/8 disabled:opacity-50"
  return (
    <div>
      <div className="relative">
        <Search aria-hidden size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground/55" />
        <input value={query} onChange={(event) => setQuery(event.target.value)} autoComplete="off" aria-label={text({ en: "Add songs: search or paste a link", de: "Lieder hinzufügen: suchen oder Link einfügen" })} placeholder={text({ en: "Add songs: title, artist or link", de: "Lieder hinzufügen: Titel, Künstler oder Link" })} className="field pl-11 pr-12" />
        {query && (
          <button type="button" onClick={() => setQuery("")} aria-label={text({ en: "Clear the search", de: "Suche leeren" })} className="absolute right-0 top-0 flex size-11 items-center justify-center text-foreground/60 hover:text-foreground">
            <X size={17} />
          </button>
        )}
      </div>
      {query.trim().length > 1 && (
        <div className="mt-2 rounded-xl border border-border bg-[#1d1824] p-1.5" role="status">
          {answer?.kind === "playlist" ? (
            <button type="button" disabled={adding !== null} onClick={() => void add(query.trim())} className={row}>
              <Plus aria-hidden size={18} className="shrink-0 text-primary" />
              <span className="min-w-0 truncate font-semibold">{text({ en: `Add all ${answer.count} songs of “${answer.name}”`, de: `Alle ${answer.count} Lieder aus „${answer.name}“ hinzufügen` })}</span>
            </button>
          ) : answer?.songs.length ? (
            answer.songs.map((song, i) => (
              <button key={`${queryFor(song)}-${i}`} type="button" disabled={adding !== null} onClick={() => void add(queryFor(song))} className={row}>
                <Cover title={song.title} url={song.artworkUrl} className="size-10" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{song.title}</span>
                  <span className="block truncate text-sm text-foreground/65">{song.author}</span>
                </span>
                <span className="text-sm tabular-nums text-foreground/60">{clock(song.duration)}</span>
                <Plus aria-hidden size={18} className="shrink-0 text-primary" />
              </button>
            ))
          ) : (
            <p className="px-2.5 py-2 text-foreground/70">{searching ? text({ en: "Searching …", de: "Wird gesucht …" }) : words(code ?? "nothing_found")}</p>
          )}
        </div>
      )}
    </div>
  )
}

function ShareCode({ guildId, name }: { guildId: string; name: string }) {
  const text = useText()
  const { value, error } = useBot<{ code: string; days: number }>(guildId, "playlist-share", { data: { name } })
  if (error) return <p className="p-3 text-amber-300">{error}</p>
  return (
    <div className="grid gap-3 p-3">
      <p className="font-mono text-2xl font-semibold tracking-wide">{value?.code ?? "…"}</p>
      {value && (
        <span className="flex flex-wrap gap-2">
          <CopyLink content={value.code} label={text({ en: "Copy code", de: "Code kopieren" })} />
          <CopyLink path={`/playlist/${value.code}`} label={text({ en: "Copy link", de: "Link kopieren" })} />
        </span>
      )}
      <p className="text-[15px] text-foreground/70">{text({ en: "Whoever has the code can copy the playlist to their server for 30 days, as it is now. Nobody's name is in it.", de: "Wer den Code hat, kann die Playlist 30 Tage lang so, wie sie jetzt ist, auf seinen Server kopieren. Namen stehen keine darin." })}</p>
    </div>
  )
}

function Title({ title, onRename }: { title: string; onRename: (_title: string) => Promise<boolean> }) {
  const text = useText()
  const [draft, setDraft] = useState<string | null>(null)
  if (draft === null) {
    return (
      <h2 className="flex min-w-0 items-center gap-1 text-2xl font-extrabold sm:text-3xl">
        <span className="truncate pb-1">{title}</span>
        <button type="button" onClick={() => setDraft(title)} aria-label={text({ en: `Rename ${title}`, de: `${title} umbenennen` })} className="flex size-11 shrink-0 items-center justify-center text-foreground/60 hover:text-foreground">
          <Pencil size={17} />
        </button>
      </h2>
    )
  }
  const save = async () => {
    const next = draft.trim()
    if (!next || next === title || (await onRename(next))) setDraft(null)
  }
  return (
    <form
      className="flex max-w-md flex-1 gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <input autoFocus value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => event.key === "Escape" && setDraft(null)} maxLength={50} aria-label={text({ en: "New name", de: "Neuer Name" })} className="field" />
      <button type="submit" className="btn btn-line">{text({ en: "Rename", de: "Umbenennen" })}</button>
    </form>
  )
}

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

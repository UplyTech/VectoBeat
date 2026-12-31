"use client"

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react"
import { CornerDownLeft, ListMusic, Search, SlidersHorizontal, Terminal } from "lucide-react"
import { PANEL_COMMANDS, parseCommand } from "./command-line"
import { Cover } from "./cover"
import { usePlayer } from "./player-context"
import { ServerIcon, type PanelServer } from "./server-switch"
import type { PanelGroup } from "./shell"
import { callBot } from "./use-music"
import { queryFor, useSongSearch } from "./use-song-search"
import { useDialogFocus } from "@/lib/hooks/useDialogFocus"
import { SERVER_FEATURE_GROUPS } from "@/lib/server-settings"
import { commandName } from "@/lib/command-names"
import { useText, useTr, useUiLanguage } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

type Hit = { id: string; name: string; note?: string; picture: ReactNode; run: () => void }

/** Which page shows a group of settings. */
const PAGE_OF: Record<string, string> = { streaming: "sound", queue: "sound", members: "dj", region: "region", branding: "look", automation: "automation", itself: "automation", security: "automation", analytics: "data", webhooks: "data" }
/** Settings that are not part of the shared list. */
const MORE_SETTINGS = [
  { field: "start-volume", view: "sound", label: { en: "Volume at the start", de: "Lautstärke zu Beginn" } },
  { field: "home-channel", view: "sound", label: { en: "Usual voice channel", de: "Üblicher Sprachkanal" } },
  { field: "right-addMode", view: "dj", label: { en: "Add songs", de: "Lieder hinzufügen" } },
  { field: "right-skipMode", view: "dj", label: { en: "Skip songs", de: "Lieder überspringen" } },
  { field: "right-sortMode", view: "dj", label: { en: "Sort the queue", de: "Warteschlange sortieren" } },
]
const PER_KIND = 5
const plain = (value: string) => value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")

/** Finds pages, settings, songs, playlists and servers. A line with a slash is a command. */
export function Palette({ groups, servers, playlists: hasPlaylists, onSelect, onServer, onClose }: { groups: PanelGroup[]; servers: PanelServer[]; playlists: boolean; onSelect: (_view: string) => void; onServer: (_id: string) => void; onClose: () => void }) {
  const text = useText()
  const tr = useTr()
  const language = useUiLanguage()
  const id = useId()
  const { guildId, act } = usePlayer()
  const box = useDialogFocus<HTMLDivElement>(true, onClose)
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState("")
  const [picked, setPicked] = useState(0)
  const [playlists, setPlaylists] = useState<Array<{ name: string; count: number }>>([])
  const isCommand = query.trimStart().startsWith("/")
  const { answer, searching } = useSongSearch(guildId, isCommand ? "" : query)

  useEffect(() => input.current?.focus(), [])
  useEffect(() => {
    if (hasPlaylists) callBot<Array<{ name: string; count: number }>>(guildId, "playlists").then(setPlaylists).catch(() => undefined)
  }, [guildId, hasPlaylists])

  const pages = useMemo(() => groups.flatMap((group) => group.items), [groups])
  const words = plain(query.trim()).split(/\s+/).filter(Boolean)
  const fits = (...parts: string[]) => words.every((word) => plain(parts.join(" ")).includes(word))
  const leave = (action: () => void) => () => {
    onClose()
    action()
  }
  const added = { done: ({ added: count, title }: { added: number; title?: string }) => (count === 1 && title ? text({ en: `“${title}” added`, de: `„${title}“ hinzugefügt` }) : text({ en: `${count} songs added`, de: `${count} Lieder hinzugefügt` })) }
  const openSetting = (view: string, field: string) => {
    onSelect(view)
    // The page has to be there first.
    window.setTimeout(() => {
      const box = document.getElementById(field)
      box?.scrollIntoView({ block: "center" })
      box?.focus({ preventScroll: true })
    }, 250)
  }

  const sections: Array<{ title: string; hits: Hit[] }> = []
  if (isCommand) {
    const line = query.trim()
    const command = parseCommand(line, language)
    const typed = line.slice(1).split(/\s/)[0].toLowerCase()
    const picture = <Terminal size={20} />
    const hits: Hit[] = command
      ? [{ id: "run", name: line, note: text({ en: "Enter carries it out", de: "Enter führt ihn aus" }), picture, run: leave(() => ("view" in command ? onSelect(command.view) : void act(command.action, command.data, command.action === "play" ? added : { done: text({ en: `${line} is done`, de: `${line} ist erledigt` }) }))) }]
      : PANEL_COMMANDS.filter((name) => name.startsWith(typed) || commandName(`/${name}`, language).startsWith(`/${typed}`)).map((name) => ({
          id: name,
          name: commandName(`/${name}`, language),
          note: name === "play" ? text({ en: "with a title or a link", de: "mit einem Titel oder Link" }) : name === "volume" ? text({ en: "with a number from 0 to 200", de: "mit einer Zahl von 0 bis 200" }) : name === "loop" ? "off, track, queue" : undefined,
          picture,
          run: () => {
            setQuery(`${commandName(`/${name}`, language)}${["play", "volume", "loop"].includes(name) ? " " : ""}`)
            input.current?.focus()
          },
        }))
    sections.push({ title: text({ en: "Commands", de: "Befehle" }), hits })
  } else {
    const viewHits = pages.filter((page) => fits(tr(page.label), page.label)).slice(0, words.length ? PER_KIND : 6).map(({ id: view, label, Icon }) => ({ id: `view-${view}`, name: tr(label), picture: <Icon size={20} />, run: leave(() => onSelect(view)) }))
    sections.push({ title: text({ en: "Pages", de: "Seiten" }), hits: viewHits })
    if (words.length) {
      const settings = [...MORE_SETTINGS.map((entry) => ({ ...entry, label: text(entry.label), description: "" })), ...SERVER_FEATURE_GROUPS.flatMap((group) => group.options.map((option) => ({ field: `setting-${option.key}`, label: option.label, description: option.description, view: PAGE_OF[group.id] })))]
        .filter(({ label, description, view }) => pages.some((page) => page.id === view) && fits(tr(label), tr(description)))
        .slice(0, PER_KIND)
        .map(({ field, label, view }) => ({ id: field, name: tr(label), note: tr(pages.find((page) => page.id === view)?.label ?? ""), picture: <SlidersHorizontal size={20} />, run: leave(() => openSetting(view, field)) }))
      const songs = answer?.kind === "playlist" ? [{ id: "link", name: answer.name || "Playlist", note: text({ en: `Playlist, ${answer.count} songs`, de: `Playlist, ${answer.count} Lieder` }), picture: <ListMusic size={20} />, run: leave(() => void act("play", { query: query.trim() }, added)) }] : (answer?.songs ?? []).slice(0, PER_KIND).map((song, i) => ({ id: `song-${i}`, name: song.title, note: song.author, picture: <Cover title={song.title} url={song.artworkUrl} className="size-9" />, run: leave(() => void act("play", { query: queryFor(song) }, added)) }))
      const lists = playlists.filter((list) => fits(list.name)).slice(0, PER_KIND).map((list) => ({ id: `list-${list.name}`, name: list.name, note: text({ en: `${list.count} songs, starts at once`, de: `${list.count} Lieder, startet sofort` }), picture: <ListMusic size={20} />, run: leave(() => void act("playlist-load", { name: list.name }, added)) }))
      const others = servers.filter((server) => server.hasBot && server.id !== guildId && fits(server.name)).slice(0, PER_KIND).map((server) => ({ id: `server-${server.id}`, name: server.name, picture: <ServerIcon server={server} className="size-9 rounded-lg text-sm" />, run: leave(() => onServer(server.id)) }))
      sections.push(
        { title: text({ en: "Settings", de: "Einstellungen" }), hits: settings },
        { title: text({ en: "Playlists", de: "Playlists" }), hits: lists },
        { title: text({ en: "Servers", de: "Server" }), hits: others },
        { title: text({ en: "Songs", de: "Lieder" }), hits: songs },
      )
    }
  }
  const shown = sections.filter((section) => section.hits.length)
  const hits = shown.flatMap((section) => section.hits)
  const active = Math.min(picked, hits.length - 1)

  useEffect(() => {
    document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: "nearest" })
  }, [active, id])

  const onKey = (event: KeyboardEvent) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault()
      if (hits.length) setPicked((active + (event.key === "ArrowDown" ? 1 : hits.length - 1)) % hits.length)
    } else if (event.key === "Enter") {
      event.preventDefault()
      hits[active]?.run()
    }
  }

  let count = -1
  return (
    <div className="fixed inset-0 z-[60] flex justify-center bg-black/70 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:pt-[12vh]" onPointerDown={(event) => event.target === event.currentTarget && onClose()}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={text({ en: "Search everything", de: "Alles durchsuchen" })} tabIndex={-1} className="flex h-fit max-h-[80dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-[#141018] shadow-[0_24px_80px_rgba(0,0,0,0.7)] outline-none">
        <div className="flex items-center gap-3 border-b border-border px-4">
          <Search aria-hidden size={20} className="shrink-0 text-foreground/55" />
          <input
            ref={input}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setPicked(0)
            }}
            onKeyDown={onKey}
            role="combobox"
            aria-expanded={hits.length > 0}
            aria-controls={`${id}-list`}
            aria-autocomplete="list"
            aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
            aria-label={text({ en: "Search pages, settings, songs, playlists and servers", de: "Seiten, Einstellungen, Lieder, Playlists und Server suchen" })}
            placeholder={text({ en: "Song, setting, page or /play", de: `Lied, Einstellung, Seite oder ${commandName("/play", language)}` })}
            autoComplete="off"
            className="h-16 min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-foreground/50"
          />
          <button type="button" onClick={onClose} className="btn btn-sm btn-quiet shrink-0">{text({ en: "Close", de: "Schließen" })}</button>
        </div>
        <div id={`${id}-list`} role="listbox" aria-label={text({ en: "Results", de: "Treffer" })} className="overflow-y-auto p-2">
          {shown.map((section) => (
            <div key={section.title} role="group" aria-label={section.title} className="pb-2">
              <p aria-hidden className="px-3 pb-1 pt-2 text-sm text-foreground/60">{section.title}</p>
              {section.hits.map((hit) => {
                count += 1
                const own = count
                return (
                  <div key={hit.id} id={`${id}-${own}`} role="option" aria-selected={own === active} onPointerDown={(event) => event.preventDefault()} onPointerMove={() => setPicked(own)} onClick={hit.run} className={cn("flex min-h-12 cursor-pointer items-center gap-3 rounded-lg px-3 py-1.5", own === active && "bg-foreground/8")}>
                    <span className="flex size-9 shrink-0 items-center justify-center text-foreground/75">{hit.picture}</span>
                    <span className="min-w-0 flex-1 truncate font-medium">{hit.name}</span>
                    {hit.note && <span className="max-w-[45%] truncate text-sm text-foreground/60">{hit.note}</span>}
                    {own === active && <CornerDownLeft aria-hidden size={16} className="hidden shrink-0 text-foreground/60 sm:block" />}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
        <p role="status" className={cn("px-5 pb-4 text-foreground/65", hits.length > 0 && !searching && "sr-only")}>
          {searching ? text({ en: "Looking for songs …", de: "Lieder werden gesucht …" }) : hits.length ? text({ en: `${hits.length} results`, de: `${hits.length} Treffer` }) : text({ en: "Nothing found.", de: "Nichts gefunden." })}
        </p>
      </div>
    </div>
  )
}

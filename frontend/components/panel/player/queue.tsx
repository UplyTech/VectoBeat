"use client"

/** What comes next. */
import { useState } from "react"
import { ArrowDown, ArrowUp, EllipsisVertical, GripVertical, ListStart, Trash2, X } from "lucide-react"
import { Cover } from "../cover"
import { usePlayer } from "../player-context"
import { Choices, Popover } from "../popover"
import { Block, Empty } from "../ui"
import { useSort } from "../use-sort"
import { clock } from "../use-music"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

export function Queue({ search, loading }: { search: React.RefObject<HTMLInputElement | null>; loading: boolean }) {
  const text = useText()
  const { state, act } = usePlayer()
  /** Read out by screen readers after sorting and removing. */
  const [note, setNote] = useState("")
  const queue = state?.queue ?? []
  const total = queue.reduce((sum, track) => sum + track.duration, 0)

  const move = (from: number, to: number) => {
    if (from === to || to < 0 || to >= queue.length) return
    const next = [...queue]
    next.splice(to, 0, next.splice(from, 1)[0])
    const place = text({ en: `${next[to].title}: now number ${to + 1} of ${next.length}`, de: `${next[to].title}: jetzt Platz ${to + 1} von ${next.length}` })
    setNote(place)
    void act("move", { from, to, title: queue[from].title }, { guess: { queue: next } })
  }
  const { list, start, mark } = useSort<HTMLOListElement>(move)
  /** Moving or removing a row takes the button away from under the focus, so it is put back by hand. */
  const refocus = (index: number, ...parts: string[]) =>
    window.setTimeout(() => {
      const found = parts.map((part) => list.current?.querySelector<HTMLElement>(`[data-row="${index}"] button[data-part="${part}"]:not(:disabled), [data-row="${index}"] [data-part="${part}"] button`)).find((button) => button?.getClientRects().length)
      ;(found ?? search.current)?.focus()
    })
  const step = (from: number, to: number) => {
    move(from, to)
    refocus(to, ...(to > from ? ["down", "up"] : ["up", "down"]), "more")
  }
  const remove = (index: number) => {
    const { title } = queue[index]
    void act("remove", { index, title }, { guess: { queue: queue.filter((_, k) => k !== index), queueLength: Math.max(0, (state?.queueLength ?? 1) - 1) }, done: text({ en: `“${title}” removed`, de: `„${title}“ entfernt` }) })
    refocus(Math.min(index, queue.length - 2), "remove", "more")
  }
  const count = state?.queueLength ?? 0

  return (
    <Block
      className="mt-5"
      title={text({ en: "Up next", de: "Als Nächstes" })}
      note={queue.length ? text({ en: `${count === 1 ? "1 song" : `${count} songs`}, ${clock(total)}`, de: `${count === 1 ? "1 Lied" : `${count} Lieder`}, ${clock(total)}` }) : undefined}
      actions={
        queue.length > 0 && (
          <button type="button" onClick={() => void act("clear", undefined, { guess: { queue: [], queueLength: 0 }, done: text({ en: "Queue emptied", de: "Warteschlange geleert" }) })} className="btn btn-sm btn-line">
            <Trash2 size={15} /> {text({ en: "Empty", de: "Leeren" })}
          </button>
        )
      }
    >
      <p role="status" className="sr-only">
        {note}
      </p>
      {loading ? (
        <div aria-hidden className="space-y-3">
          {[1, 2, 3].map((row) => (
            <span key={row} className="flex items-center gap-3"><span className="size-11 rounded-md bg-foreground/8" /><span className="h-5 flex-1 rounded bg-foreground/8" /></span>
          ))}
        </div>
      ) : queue.length === 0 ? (
        <Empty title={text({ en: "No songs yet", de: "Noch keine Lieder" })}>{text({ en: "New songs land here, whether they come from Discord or from this page.", de: "Neue Lieder landen hier, egal ob sie aus Discord oder von dieser Seite kommen." })}</Empty>
      ) : (
        <ol ref={list} className="@container -mx-2">
          {queue.map((track, i) => {
            const wisher = track.requesterName ?? (/^\d+$/.test(track.requester ?? "") ? null : track.requester)
            return (
              <li key={`${track.title}-${i}`} data-row={i} onPointerDown={start} className={cn("group/row flex items-center gap-2.5 rounded-lg px-1 py-1.5 transition-colors hover:bg-foreground/5 sm:gap-3 sm:px-2", mark(i))}>
                <span data-handle className="flex h-11 w-7 shrink-0 cursor-grab touch-none items-center justify-center text-foreground/45 active:cursor-grabbing"><GripVertical aria-hidden size={18} /></span>
                <Cover title={track.title} url={track.artworkUrl} className="pointer-events-none size-11" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{track.title}</span>
                  <span className="flex gap-3 text-sm text-foreground/65">
                    <span className="truncate">{track.author}</span>
                    {wisher && <span className="truncate text-foreground/55 @max-xl:hidden">{text({ en: `from ${wisher}`, de: `von ${wisher}` })}</span>}
                  </span>
                </span>
                <span className="hidden text-sm tabular-nums text-foreground/60 @md:block">{clock(track.duration)}</span>
                <span className="flex shrink-0 items-center">
                  <span className="hidden @xl:contents">
                    <button type="button" disabled={i === 0} data-part="up" onClick={() => step(i, i - 1)} aria-label={text({ en: `Move ${track.title} up`, de: `${track.title} nach oben` })} className="p-2 text-foreground/55 hover:text-foreground disabled:opacity-25">
                      <ArrowUp size={17} />
                    </button>
                    <button type="button" disabled={i === queue.length - 1} data-part="down" onClick={() => step(i, i + 1)} aria-label={text({ en: `Move ${track.title} down`, de: `${track.title} nach unten` })} className="p-2 text-foreground/55 hover:text-foreground disabled:opacity-25">
                      <ArrowDown size={17} />
                    </button>
                    <button type="button" data-part="remove" onClick={() => remove(i)} aria-label={text({ en: `Remove ${track.title}`, de: `${track.title} entfernen` })} className="p-2 text-foreground/55 hover:text-red-400">
                      <X size={18} />
                    </button>
                  </span>
                  <span data-part="more" className="contents">
                    <Popover label={text({ en: `More for ${track.title}`, de: `Mehr zu ${track.title}` })} title={false} align="right" buttonClass="flex size-11 items-center justify-center rounded-lg text-foreground/60 hover:text-foreground sm:size-9" button={<EllipsisVertical size={18} />}>
                      {(close) => (
                        <Choices
                          value={null}
                          onPick={(what: "next" | "up" | "down" | "remove") => {
                            close()
                            if (what === "remove") remove(i)
                            else move(i, what === "next" ? 0 : what === "up" ? i - 1 : i + 1)
                          }}
                          options={[
                            { value: "next", name: text({ en: "Play next", de: "Als Nächstes spielen" }), picture: <ListStart aria-hidden size={19} />, disabled: i === 0 },
                            { value: "up", name: text({ en: "One up", de: "Eins nach oben" }), picture: <ArrowUp aria-hidden size={19} />, disabled: i === 0 },
                            { value: "down", name: text({ en: "One down", de: "Eins nach unten" }), picture: <ArrowDown aria-hidden size={19} />, disabled: i === queue.length - 1 },
                            { value: "remove", name: text({ en: "Remove", de: "Entfernen" }), picture: <X aria-hidden size={19} /> },
                          ]}
                        />
                      )}
                    </Popover>
                  </span>
                </span>
              </li>
            )
          })}
        </ol>
      )}
    </Block>
  )
}

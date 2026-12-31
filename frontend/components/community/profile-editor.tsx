"use client"

import { useState, type FormEvent } from "react"
import { ArrowDown, ArrowUp, X } from "lucide-react"
import { RECORDS, type RecordId } from "@/lib/community/achievements"
import { COLOURS, COVERS, SECTIONS, SHELF_SIZE, type ColourId, type CoverId, type Design, type SectionId, type ShelfSong } from "@/lib/community/profile-words"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { CoverArt } from "./cover-art"
import { Disc, Shelf, SleeveFront } from "./shelf"
import { useCommunity } from "./use-community"

const same = (a: ShelfSong, b: ShelfSong) => a.title === b.title && a.artist === b.artist
const PICKED = "outline-3 outline-offset-3 outline-primary"

/** Everything about the look of a profile. What you see is what others will see. */
export function ProfileEditor({ start, records, favorites }: { start: Design; records: RecordId[]; favorites: ShelfSong[] | null }) {
  const text = useText()
  const { ask, problem } = useCommunity()
  const [design, setDesign] = useState(start)
  const [saved, setSaved] = useState(start)
  const [state, setState] = useState<"ready" | "busy" | "saved">("ready")
  const [failed, setFailed] = useState<string | null>(null)
  const colour = COLOURS[design.colour].value
  const full = design.shelf.length >= SHELF_SIZE
  const dirty = JSON.stringify(design) !== JSON.stringify(saved)

  const set = (part: Partial<Design>) => {
    setDesign((before) => ({ ...before, ...part }))
    setState("ready")
  }
  const move = <T,>(list: T[], index: number, by: number) => {
    const next = [...list]
    next.splice(index + by, 0, ...next.splice(index, 1))
    return next
  }
  const add = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const song = { title: String(data.get("title") ?? "").trim(), artist: String(data.get("artist") ?? "").trim() }
    if (song.title && !full) set({ shelf: [...design.shelf, song] })
    event.currentTarget.reset()
  }
  const save = async () => {
    setState("busy")
    setFailed(null)
    try {
      const answer = await ask<{ design: Design }>("/api/community/profile", { method: "PUT", data: { design } })
      setDesign(answer.design)
      setSaved(answer.design)
      setState("saved")
    } catch (error) {
      setFailed(problem(error))
      setState("ready")
    }
  }

  const left = (favorites ?? []).filter((song) => !design.shelf.some((own) => same(own, song))).slice(0, 24)
  const title = "text-2xl font-extrabold sm:text-3xl"
  return (
    <div className="mt-10 space-y-14">
      <section>
        <CoverArt cover={design.cover} colour={colour} className="block h-40 w-full rounded-xl sm:h-60" />
        <h2 className={cn(title, "mt-10")}>{text({ en: "Cover", de: "Titelbild" })}</h2>
        <div role="radiogroup" aria-label={text({ en: "Cover", de: "Titelbild" })} className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3">
          {(Object.keys(COVERS) as CoverId[]).map((id) => (
            <button key={id} type="button" role="radio" aria-checked={design.cover === id} onClick={() => set({ cover: id })} className="group text-left">
              <CoverArt cover={id} colour={colour} className={cn("block aspect-[3/1.1] w-full rounded-lg", design.cover === id && PICKED)} />
              <span className={cn("mt-2.5 block", design.cover === id ? "font-semibold" : "text-foreground/70 group-hover:text-foreground")}>{text(COVERS[id])}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="grid gap-x-16 gap-y-12 md:grid-cols-2">
        <div>
          <h2 className={title}>{text({ en: "Colour", de: "Farbe" })}</h2>
          <div role="radiogroup" aria-label={text({ en: "Colour", de: "Farbe" })} className="mt-5 flex flex-wrap gap-4">
            {(Object.keys(COLOURS) as ColourId[]).map((id) => <button key={id} type="button" role="radio" aria-checked={design.colour === id} aria-label={text(COLOURS[id].title)} title={text(COLOURS[id].title)} onClick={() => set({ colour: id })} className={cn("size-11 rounded-full", design.colour === id && "outline-3 outline-offset-3 outline-foreground")} style={{ background: COLOURS[id].value }} />)}
          </div>
        </div>
        <div>
          <h2 className={title}>{text({ en: "Record", de: "Schallplatte" })}</h2>
          <div role="radiogroup" aria-label={text({ en: "Record", de: "Schallplatte" })} className="mt-5 flex flex-wrap gap-4">
            {(Object.keys(RECORDS) as RecordId[]).map((id) => {
              const own = records.includes(id)
              const name = text(RECORDS[id].title)
              return (
                <button key={id} type="button" role="radio" aria-checked={design.record === id} disabled={!own} aria-label={own ? name : text({ en: `${name}, not won yet`, de: `${name}, noch nicht gewonnen` })} title={name} onClick={() => set({ record: id })} className={cn("rounded-full", design.record === id && PICKED, !own && "opacity-25 grayscale")}>
                  <Disc record={id} className="size-14" />
                </button>
              )
            })}
          </div>
          <p className="mt-4 text-foreground/70">{text({ en: "The pale ones you win with achievements.", de: "Die blassen gewinnst du mit Erfolgen." })}</p>
        </div>
      </section>

      <section>
        <h2 className={title}>{text({ en: "Record shelf", de: "Plattenregal" })}</h2>
        <p className="mt-2 text-foreground/70">{text({ en: `Your favourite songs, up to ${SHELF_SIZE}.`, de: `Deine Lieblingslieder, bis zu ${SHELF_SIZE}.` })}</p>
        {design.shelf.length > 0 && (
          <>
            <div className="mt-8"><Shelf songs={design.shelf} record={design.record} /></div>
            <ol className="mt-10 max-w-2xl">
              {design.shelf.map((song, index) => (
                <li key={`${song.title}${song.artist}${index}`} className="flex items-center gap-3 border-t border-border py-2">
                  <SleeveFront song={song} className="size-9 shrink-0" />
                  <span className="min-w-0 flex-1 truncate">{song.title}<span className="text-foreground/60">{song.artist && `, ${song.artist}`}</span></span>
                  <MoveButtons first={index === 0} last={index === design.shelf.length - 1} name={song.title} onMove={(by) => set({ shelf: move(design.shelf, index, by) })} onRemove={() => set({ shelf: design.shelf.filter((_, place) => place !== index) })} />
                </li>
              ))}
            </ol>
          </>
        )}
        {full ? <p className="mt-6 text-foreground/75">{text({ en: "The shelf is full.", de: "Das Regal ist voll." })}</p> : (
          <>
            <form onSubmit={add} className="mt-6 flex max-w-2xl flex-wrap gap-3">
              <input name="title" required maxLength={120} aria-label={text({ en: "Title of the song", de: "Titel des Liedes" })} placeholder={text({ en: "Title", de: "Titel" })} className="field min-w-0 flex-1 basis-44" />
              <input name="artist" maxLength={120} aria-label={text({ en: "Artist", de: "Künstler" })} placeholder={text({ en: "Artist", de: "Künstler" })} className="field min-w-0 flex-1 basis-44" />
              <button type="submit" className="btn btn-line">{text({ en: "Put on the shelf", de: "Ins Regal" })}</button>
            </form>
            {left.length > 0 && (
              <div className="mt-6">
                <p className="text-foreground/75">{text({ en: "Or from your favourites on Discord:", de: "Oder aus deinen Favoriten auf Discord:" })}</p>
                <ul className="mt-3 flex flex-wrap gap-2">{left.map((song) => <li key={`${song.title}${song.artist}`}><button type="button" onClick={() => set({ shelf: [...design.shelf, song].slice(0, SHELF_SIZE) })} className="btn btn-sm btn-line max-w-72"><span className="truncate">{song.title}</span></button></li>)}</ul>
              </div>
            )}
          </>
        )}
      </section>

      <section>
        <h2 className={title}>{text({ en: "Order", de: "Reihenfolge" })}</h2>
        <p className="mt-2 text-foreground/70">{text({ en: "Empty parts are left out by themselves.", de: "Leere Abschnitte lassen wir von selbst weg." })}</p>
        <ol className="mt-5 max-w-xl">
          {design.sections.map((id, index) => (
            <li key={id} className="flex items-center gap-3 border-t border-border py-2 text-lg">
              <span className="flex-1">{text(SECTIONS[id])}</span>
              <MoveButtons first={index === 0} last={index === design.sections.length - 1} name={text(SECTIONS[id])} onMove={(by) => set({ sections: move(design.sections, index, by) })} onRemove={() => set({ sections: design.sections.filter((entry) => entry !== id) })} />
            </li>
          ))}
        </ol>
        <div className="mt-4 flex flex-wrap gap-2 empty:hidden">
          {(Object.keys(SECTIONS) as SectionId[]).filter((id) => !design.sections.includes(id)).map((id) => <button key={id} type="button" onClick={() => set({ sections: [...design.sections, id] })} className="btn btn-sm btn-line">+ {text(SECTIONS[id])}</button>)}
        </div>
      </section>

      <div className="sticky bottom-4 z-10 flex w-fit max-w-full flex-wrap items-center gap-4 rounded-xl border border-border bg-background/95 p-3 pr-5">
        <button type="button" disabled={!dirty || state === "busy"} onClick={() => void save()} className="btn btn-flow disabled:opacity-55">{text({ en: "Save", de: "Speichern" })}</button>
        <p role="status" className={failed ? "text-amber-300" : "text-foreground/75"}>{failed ?? (state === "saved" ? text({ en: "Saved.", de: "Gespeichert." }) : dirty ? text({ en: "Not saved yet.", de: "Noch nicht gespeichert." }) : text({ en: "Everything is saved.", de: "Alles ist gespeichert." }))}</p>
      </div>
    </div>
  )
}

function MoveButtons({ first, last, name, onMove, onRemove }: { first: boolean; last: boolean; name: string; onMove: (by: 1 | -1) => void; onRemove: () => void }) {
  const text = useText()
  const look = "grid size-10 place-items-center rounded-lg text-foreground/65 hover:bg-foreground/8 hover:text-foreground disabled:opacity-25"
  return (
    <span className="flex">
      <button type="button" disabled={first} onClick={() => onMove(-1)} aria-label={text({ en: `Move ${name} up`, de: `${name} nach oben` })} className={look}><ArrowUp size={18} /></button>
      <button type="button" disabled={last} onClick={() => onMove(1)} aria-label={text({ en: `Move ${name} down`, de: `${name} nach unten` })} className={look}><ArrowDown size={18} /></button>
      <button type="button" onClick={onRemove} aria-label={text({ en: `Remove ${name}`, de: `${name} entfernen` })} className={look}><X size={18} /></button>
    </span>
  )
}

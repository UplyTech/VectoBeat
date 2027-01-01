"use client"

/** Favourite songs on the profile. */
import type { FormEvent } from "react"
import { SHELF_SIZE, type Design, type ShelfSong } from "@/lib/community/profile-words"
import { useText } from "@/lib/ui-language"
import { Shelf, SleeveFront } from "../shelf"
import { MoveButtons } from "./move-buttons"

export const FavouriteSongs = ({ title, design, set, move, full, add, left }: {
  title: "text-2xl font-extrabold sm:text-3xl"
  design: Design
  set: (part: Partial<Design>) => void
  move: <T>(list: T[], index: number, by: number) => T[]
  full: boolean
  add: (event: FormEvent<HTMLFormElement>) => void
  left: ShelfSong[]
}) => {
  const text = useText()

  return (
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
  )
}

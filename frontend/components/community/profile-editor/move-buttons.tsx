"use client"

/** Moves something up or down. */
import { ArrowDown, ArrowUp, X } from "lucide-react"
import { useText } from "@/lib/ui-language"

export function MoveButtons({ first, last, name, onMove, onRemove }: { first: boolean; last: boolean; name: string; onMove: (by: 1 | -1) => void; onRemove: () => void }) {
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

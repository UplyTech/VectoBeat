"use client"

/** The picture and the arrows to the next one. */
import type { Dispatch, SetStateAction } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import type { Slide } from "../recap-art"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { wordsOf } from "./use-slides"

export const SharePreview = ({ go, at, arrow, setAt, slides, format, width, height, shown, slide, id }: {
  go: (by: number) => void
  at: number
  arrow: "flex size-12 items-center justify-center rounded-full border border-border bg-card text-foreground hover:border-primary hover:text-primary disabled:opacity-35"
  setAt: Dispatch<SetStateAction<number>>
  slides: Slide[]
  format: "story" | "square"
  width: 1080
  height: 1080 | 1920
  shown: { id: string; url: string } | null
  slide: Slide
  id: string
}) => {
  const text = useText()

  return (
    <div
      role="group"
      aria-label={text({ en: "Pictures", de: "Bilder" })}
      tabIndex={0}
      onKeyDown={(event) => (event.key === "ArrowRight" ? go(1) : event.key === "ArrowLeft" ? go(-1) : undefined)}
      className="flex flex-col items-center gap-3 rounded-xl"
    >
      <div className="flex w-full items-center justify-center gap-4">
        <button type="button" disabled={at === 0} onClick={() => go(-1)} aria-label={text({ en: "Previous picture", de: "Voriges Bild" })} className={cn(arrow, "hidden sm:flex")}><ChevronLeft size={22} /></button>
        <button type="button" onClick={() => setAt(at >= slides.length - 1 ? 0 : at + 1)} aria-label={text({ en: "Next picture", de: "Nächstes Bild" })} className={cn("block w-full overflow-hidden rounded-xl border border-border bg-card", format === "story" ? "max-w-[340px]" : "max-w-[480px]")} style={{ aspectRatio: `${width} / ${height}` }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- drawn in the browser */}
          {shown && <img src={shown.url} alt={wordsOf(slide)} className={cn("w-full transition-opacity", shown.id !== id && "opacity-60")} />}
        </button>
        <button type="button" disabled={at >= slides.length - 1} onClick={() => go(1)} aria-label={text({ en: "Next picture", de: "Nächstes Bild" })} className={cn(arrow, "hidden sm:flex")}><ChevronRight size={22} /></button>
      </div>
      <div className="flex">
        {slides.map((entry, i) => (
          <button key={entry.id} type="button" onClick={() => setAt(i)} aria-label={text({ en: `Picture ${i + 1}: ${entry.lead}`, de: `Bild ${i + 1}: ${entry.lead}` })} aria-current={i === at ? "true" : undefined} className="flex h-11 w-8 items-center justify-center">
            <span className={cn("h-1.5 w-6 rounded-full", i === at ? "bg-primary" : "bg-foreground/25")} />
          </button>
        ))}
      </div>
    </div>
  )
}

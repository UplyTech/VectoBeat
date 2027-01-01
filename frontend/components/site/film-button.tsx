"use client"

import { useEffect, useRef, useState } from "react"
import { Play, X } from "lucide-react"
import { useText, useUiLanguage } from "@/lib/ui-language"

/** Opens the product film large and with sound. `lengths` holds the versions that exist, each with its length. */
export function FilmButton({ lengths, className }: { lengths: Partial<Record<string, string>>; className?: string }) {
  const text = useText()
  const language = useUiLanguage()
  const dialog = useRef<HTMLDialogElement>(null)
  const film = useRef<HTMLVideoElement>(null)
  const [open, setOpen] = useState(false)
  const version = lengths[language] ? language : Object.keys(lengths)[0]

  useEffect(() => {
    if (!open) return
    dialog.current?.showModal()
    // Two sounds at once help nobody.
    window.dispatchEvent(new CustomEvent("demo:run", { detail: "/pause" }))
    void film.current?.play().catch(() => undefined)
  }, [open])

  if (!version) return null
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className ?? "btn btn-lg btn-quiet"}>
        <span className="grid size-8 place-items-center rounded-full bg-foreground text-background"><Play size={15} fill="currentColor" className="ml-0.5" /></span>
        {text({ en: "Watch the film", de: "Film ansehen" })}
        <span className="text-foreground/60">{lengths[version]}</span>
      </button>
      {open && (
        <dialog ref={dialog} onClose={() => setOpen(false)} onClick={(event) => event.target === dialog.current && dialog.current?.close()} aria-label={text({ en: "Film about VectoBeat", de: "Film über VectoBeat" })} className="m-auto w-[min(1280px,96vw)] bg-transparent backdrop:bg-black/85">
          <button type="button" onClick={() => dialog.current?.close()} className="btn btn-sm mb-3 ml-auto flex bg-white text-black hover:bg-primary">
            <X size={18} /> {text({ en: "Close", de: "Schließen" })}
          </button>
          {/* biome-ignore lint: captions are part of the picture */}
          <video ref={film} controls playsInline poster="/film/poster.webp" src={`/film/vectobeat-${version}.mp4`} className="aspect-video w-full rounded-xl bg-black" />
        </dialog>
      )}
    </>
  )
}

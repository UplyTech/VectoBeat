"use client"

/** What comes next, the code and the buttons. */
import { useEffect, useState } from "react"
import Link from "next/link"
import { Maximize, Minimize, QrCode, X } from "lucide-react"
import { Cover } from "@/components/panel/cover"
import { keyOf, type Track } from "@/components/panel/use-music"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

export const BUTTONS_STAY = 3500

/** Without lyrics there is room for what comes next. */
export function UpNext({ next }: { next: Track[] }) {
  const text = useText()
  return (
    <div className="min-h-0 flex-1 overflow-hidden landscape:pt-[8vmin]">
      <h2 className="text-[clamp(1.4rem,4vmin,3.6rem)] font-extrabold">{next.length ? text({ en: "Up next", de: "Als Nächstes" }) : text({ en: "After that it gets quiet", de: "Danach wird es still" })}</h2>
      <ol className="mt-[2.5vmin] space-y-[2vmin]">
        {next.slice(0, 5).map((track, i) => (
          <li key={`${keyOf(track)}-${i}`} className="flex items-center gap-[2vmin]">
            <Cover title={track.title} url={track.artworkUrl} className="size-[clamp(2.75rem,7vmin,6rem)]" />
            <span className="min-w-0">
              <span className="block truncate text-[clamp(1.1rem,2.8vmin,2.6rem)] font-semibold">{track.title}</span>
              <span className="block truncate text-[clamp(.95rem,2vmin,1.8rem)] text-white/75">{track.author}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}

export function Code({ src, takePart }: { src: string; takePart: boolean }) {
  const text = useText()
  const words = takePart ? text({ en: "Request a song", de: "Wünsch dir ein Lied" }) : text({ en: "See the queue", de: "Warteschlange ansehen" })
  return (
    <figure className="flex shrink-0 items-center gap-[1.6vmin]">
      <figcaption className="max-w-[9ch] text-right text-[clamp(1rem,2.3vmin,2.2rem)] font-bold leading-tight">{words}</figcaption>
      {/* eslint-disable-next-line @next/next/no-img-element -- drawn in the browser */}
      <img src={src} alt={text({ en: "QR code to the page of this server", de: "QR-Code zur Seite dieses Servers" })} className="size-[clamp(6.5rem,21vmin,17rem)] rounded-[1.2vmin] [image-rendering:pixelated]" />
    </figure>
  )
}

export function Buttons({ visible, back, code, children }: { visible: boolean; back: string; code: { on: boolean; toggle: () => void } | null; children: React.ReactNode }) {
  const text = useText()
  const [full, setFull] = useState(false)
  const [able, setAble] = useState(false)
  useEffect(() => {
    setAble(document.fullscreenEnabled)
    const changed = () => setFull(Boolean(document.fullscreenElement))
    document.addEventListener("fullscreenchange", changed)
    return () => document.removeEventListener("fullscreenchange", changed)
  }, [])
  const toggle = () => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => undefined)
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "f" && !event.ctrlKey && !event.metaKey && !event.altKey && document.fullscreenEnabled) toggle()
    }
    window.addEventListener("keydown", key)
    return () => window.removeEventListener("keydown", key)
  }, [])
  const button = "flex min-h-12 items-center gap-2.5 rounded-lg bg-black/70 px-4 font-semibold text-white hover:bg-white hover:text-black"
  return (
    <div className={cn("absolute inset-x-[3vmin] top-[max(3vmin,env(safe-area-inset-top))] flex flex-wrap items-start justify-end gap-2.5 transition-opacity duration-300", visible ? "opacity-100" : "pointer-events-none opacity-0 focus-within:pointer-events-auto focus-within:opacity-100")}>
      {children && <p role="status" className="mr-auto max-w-[46ch] rounded-lg bg-black/70 px-4 py-3">{children}</p>}
      {code && (
        <button type="button" aria-pressed={code.on} onClick={code.toggle} className={button}>
          <QrCode aria-hidden size={20} /> <span className="max-sm:sr-only">{code.on ? text({ en: "Hide the code", de: "Code ausblenden" }) : text({ en: "Show the code", de: "Code einblenden" })}</span>
        </button>
      )}
      {able && (
        <button type="button" onClick={toggle} className={button}>
          {full ? <Minimize aria-hidden size={20} /> : <Maximize aria-hidden size={20} />} <span className="max-sm:sr-only">{full ? text({ en: "Leave full screen", de: "Vollbild beenden" }) : text({ en: "Full screen", de: "Vollbild" })}</span>
        </button>
      )}
      <Link href={back} className={button}>
        <X aria-hidden size={20} /> <span className="max-sm:sr-only">{text({ en: "Close", de: "Schließen" })}</span>
      </Link>
    </div>
  )
}

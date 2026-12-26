"use client"

import { useState } from "react"
import { Check, Copy } from "lucide-react"
import { useText } from "@/lib/ui-language"

const SONGS = [
  { id: "rooftop", title: "Rooftop Static" },
  { id: "low-tide", title: "Low Tide" },
  { id: "last-train", title: "Last Train Home" },
]

function CopyButton({ value, main }: { value: string; main?: boolean }) {
  const text = useText()
  const [done, setDone] = useState(false)
  return (
    <button
      type="button"
      className={main ? "btn btn-flow" : "btn btn-line"}
      onClick={() =>
        void navigator.clipboard.writeText(value).then(() => {
          setDone(true)
          window.setTimeout(() => setDone(false), 2500)
        })
      }
    >
      {done ? <Check size={18} /> : <Copy size={18} />}
      <span aria-live="polite">{done ? text({ en: "Copied", de: "Kopiert" }) : text({ en: "Copy", de: "Kopieren" })}</span>
    </button>
  )
}

/** Things to paste into Discord: a finished message, and a link that opens the demo with a song. */
export function Spread({ origin }: { origin: string }) {
  const text = useText()
  const [song, setSong] = useState(SONGS[0])
  const link = `${origin}/?song=${song.id}#try`
  const message = text({
    en: `I found a music bot for our server. You can try it in the browser first, without inviting anything: ${link}`,
    de: `Ich hab einen Musikbot für unseren Server gefunden. Man kann ihn vorher im Browser ausprobieren, ohne was einzuladen: ${link}`,
  })
  return (
    <div className="grid gap-x-14 gap-y-10 lg:grid-cols-2">
      <div>
        <h3 className="text-2xl font-semibold">{text({ en: "A message, ready to send", de: "Eine Nachricht, fertig zum Abschicken" })}</h3>
        <p className="mt-4 rounded-xl bg-[#232428] p-5 text-lg text-white/90 [overflow-wrap:anywhere]">{message}</p>
        <div className="mt-4"><CopyButton value={message} main /></div>
      </div>
      <div>
        <h3 className="text-2xl font-semibold">{text({ en: "A link with your song", de: "Ein Link mit deinem Song" })}</h3>
        <p className="mt-2 text-foreground/70">{text({ en: "Whoever opens it finds the song in the box. One press and it plays.", de: "Wer ihn öffnet, findet den Song schon im Feld. Einmal drücken, und er läuft." })}</p>
        <div role="group" aria-label={text({ en: "Song", de: "Song" })} className="mt-4 flex flex-wrap gap-2">
          {SONGS.map((entry) => (
            <button key={entry.id} type="button" aria-pressed={entry === song} onClick={() => setSong(entry)} className="btn btn-line aria-pressed:border-primary aria-pressed:bg-primary/15 aria-pressed:text-primary">
              {entry.title}
            </button>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <code className="min-w-0 flex-1 basis-60 truncate rounded-lg border border-border bg-background px-3.5 py-3 font-mono text-[15px]">{link.replace(/^https?:\/\//, "")}</code>
          <CopyButton value={link} />
        </div>
      </div>
    </div>
  )
}

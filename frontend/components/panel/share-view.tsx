"use client"

import { useEffect, useMemo, useState } from "react"
import { Download, Share2 } from "lucide-react"
import { summarize } from "./stats-view"
import { Empty, ViewHeader } from "./ui"
import { useMusicList, type Track } from "./use-music"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

const FORMATS = { square: [1080, 1080], story: [1080, 1920] } as const

const picture = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = src
  })

/** Draws the card into a canvas. Everything on it comes from the song history of the server. */
const draw = async (format: keyof typeof FORMATS, words: { server: string; heading: string; songs: Array<{ title: string; plays: string }>; line: string }) => {
  const [width, height] = FORMATS[format]
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext("2d")
  if (!context) return null
  const style = getComputedStyle(document.body)
  const display = `800 1px ${style.getPropertyValue("--font-display")}`.replace("1px", "SIZE")
  const sans = style.fontFamily
  await document.fonts.ready
  const [record, logo] = await Promise.all([picture("/3d/record-04.webp"), picture("/logo.png")])

  context.fillStyle = "#150a24"
  context.fillRect(0, 0, width, height)
  const size = format === "story" ? 1150 : 900
  context.drawImage(record, width - size * 0.5, format === "story" ? -180 : -330, size, size)
  const shade = context.createLinearGradient(0, 0, width * 0.9, 0)
  shade.addColorStop(0, "rgba(21,10,36,1)")
  shade.addColorStop(0.45, "rgba(21,10,36,.72)")
  shade.addColorStop(1, "rgba(21,10,36,0)")
  context.fillStyle = shade
  context.fillRect(0, 0, width, height)

  const write = (value: string, x: number, y: number, font: string, colour: string, room: number) => {
    context.font = font
    context.fillStyle = colour
    let shown = value
    while (context.measureText(shown).width > room && shown.length > 1) shown = `${shown.slice(0, -2).trimEnd()}…`
    context.fillText(shown, x, y)
  }
  const face = (px: number) => display.replace("SIZE", `${px}px`)
  let y = format === "story" ? 760 : 250
  write(words.server, 80, y, face(92), "#fff4e2", 800)
  write(words.heading, 80, y + 62, `500 40px ${sans}`, "#ff9a3c", 800)
  y += format === "story" ? 190 : 170
  const step = format === "story" ? 150 : 112
  words.songs.forEach((song, i) => {
    write(String(i + 1), 80, y + i * step, face(64), "#ff8a1e", 80)
    write(song.title, 180, y + i * step, `600 50px ${sans}`, "#ffffff", 620)
    context.textAlign = "right"
    write(song.plays, width - 80, y + i * step, `500 40px ${sans}`, "#c9a7ff", 170)
    context.textAlign = "left"
  })
  context.drawImage(logo, 70, height - 180, 110, 110)
  write(words.line, 200, height - 112, `500 36px ${sans}`, "#fff4e2", width - 280)
  return canvas
}

export function ShareView({ guildId, server }: { guildId: string; server: string }) {
  const text = useText()
  const { value, loading, error } = useMusicList<Track[]>(guildId, "history")
  const [format, setFormat] = useState<keyof typeof FORMATS>("square")
  const [url, setUrl] = useState<string | null>(null)
  const songs = useMemo(() => summarize(value ?? []).songs.slice(0, 5), [value])

  useEffect(() => {
    if (!songs.length) return
    let alive = true
    void draw(format, {
      server,
      heading: text({ en: "This is what we have on repeat", de: "Das läuft bei uns rauf und runter" }),
      songs: songs.map((song) => ({ title: song.title, plays: `${song.plays}×` })),
      line: text({ en: "Music by VectoBeat · vectobeat.uplytech.de", de: "Musik von VectoBeat · vectobeat.uplytech.de" }),
    }).then((canvas) => alive && canvas && setUrl(canvas.toDataURL("image/jpeg", 0.92)))
    return () => {
      alive = false
    }
  }, [songs, format, server, text])

  const share = async () => {
    if (!url) return
    const file = new File([await (await fetch(url)).blob()], "vectobeat.jpg", { type: "image/jpeg" })
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: server }).catch(() => undefined)
    else window.open(url, "_blank")
  }

  return (
    <>
      <ViewHeader title={text({ en: "Share", de: "Teilen" })} intro={text({ en: "A picture with your top songs, drawn from your own history. For your news channel, a story or to brag.", de: "Ein Bild mit euren Top-Songs, gezeichnet aus eurem eigenen Verlauf. Für den News-Kanal, eine Story oder zum Angeben." })} />
      {error && <p role="alert" className="mb-5 text-amber-300">{error}</p>}
      {!loading && songs.length === 0 ? (
        <Empty title={text({ en: "Not enough songs yet", de: "Noch zu wenige Songs" })}>{text({ en: "Play a few, then your picture appears here by itself.", de: "Spielt ein paar, dann erscheint euer Bild hier von selbst." })}</Empty>
      ) : (
        <div className="grid items-start gap-6 md:grid-cols-[minmax(0,460px)_minmax(0,1fr)]">
          {/* eslint-disable-next-line @next/next/no-img-element -- drawn in the browser */}
          {url ? <img src={url} alt={`${text({ en: `Top songs of ${server}`, de: `Top-Songs von ${server}` })}: ${songs.map((song, i) => `${i + 1}. ${song.title}, ${song.plays}×`).join("; ")}`} className="w-full rounded-xl border border-border" /> : <div className="aspect-square rounded-xl border border-border bg-card" />}
          <div className="grid gap-5">
            <div role="group" aria-label={text({ en: "Format", de: "Format" })} className="inline-flex justify-self-start rounded-lg border border-border bg-card p-1">
              {(Object.keys(FORMATS) as Array<keyof typeof FORMATS>).map((key) => (
                <button key={key} type="button" aria-pressed={format === key} onClick={() => setFormat(key)} className={cn("min-h-10 rounded-md px-4 font-semibold", format === key ? "bg-foreground/12" : "text-foreground/60 hover:text-foreground")}>
                  {key === "square" ? text({ en: "Square", de: "Quadrat" }) : text({ en: "Story", de: "Story" })}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2.5">
              <button type="button" disabled={!url} onClick={() => void share()} className="btn btn-flow disabled:opacity-50">
                <Share2 size={18} /> {text({ en: "Share", de: "Teilen" })}
              </button>
              <a href={url ?? undefined} download="vectobeat.jpg" className="btn btn-line">
                <Download size={18} /> {text({ en: "Download", de: "Herunterladen" })}
              </a>
            </div>
            <p className="max-w-[44ch] text-foreground/60">{text({ en: "Only song titles and how often they ran are on it. No names, no picture of anyone.", de: "Darauf stehen nur Songtitel und wie oft sie liefen. Keine Namen, kein Bild von jemandem." })}</p>
          </div>
        </div>
      )}
    </>
  )
}

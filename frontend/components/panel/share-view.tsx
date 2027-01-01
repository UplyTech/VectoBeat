"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { FORMATS, drawSlide, type Format, type Slide } from "./recap-art"
import { canFilm, recordFilm } from "./recap-film"
import { RecapStory } from "./recap-story"
import { Empty, ViewHeader } from "./ui"
import { useBot, useBotAction } from "./use-bot"
import { saveFile } from "./use-panel-request"
import { useLocale, useText } from "@/lib/ui-language"
import { useSlides, dayOf, wordsOf, type Answer } from "./share/use-slides"
import { SharePreview } from "./share/share-preview"
import { ShareChoices } from "./share/share-choices"

export function ShareView({ guildId, server }: { guildId: string; server: string }) {
  const text = useText()
  const locale = useLocale()
  // The message of the bot links to one recap.
  const [key, setKey] = useState(() => (typeof window === "undefined" ? "" : (new URLSearchParams(window.location.search).get("recap") ?? "")))
  const { value: answer, error, loading, reload } = useBot<Answer>(guildId, "recap", { data: { key } })
  const { complain } = useBotAction(guildId)
  const recap = answer?.recap
  const current = answer?.available.find((entry) => entry.key === recap?.key)
  const slides = useSlides(recap, current?.running ?? false)
  const [format, setFormat] = useState<Format>("story")
  const [at, setAt] = useState(0)
  const [shown, setShown] = useState<{ id: string; url: string } | null>(null)
  const [canShare, setCanShare] = useState(false)
  const slide = slides[Math.min(at, slides.length - 1)]
  const id = slide && `${recap?.key}-${slide.id}-${format}-${locale}`

  useEffect(() => setCanShare(Boolean(navigator.canShare?.({ files: [new File([], "a.jpg", { type: "image/jpeg" })] }))), [])
  useEffect(() => {
    if (!slide || !id) return
    let alive = true
    void drawSlide(slide, format, server)
      .then((canvas) => alive && canvas && setShown({ id, url: canvas.toDataURL("image/jpeg", 0.92) }))
      .catch(() => alive && complain(text({ en: "The picture could not be drawn. Please reload the page.", de: "Das Bild ließ sich nicht zeichnen. Bitte lade die Seite neu." })))
    return () => {
      alive = false
    }
  }, [slide, id, format, server, complain, text])

  const go = useCallback((by: number) => setAt((old) => Math.max(0, Math.min(slides.length - 1, old + by))), [slides.length])
  const title = (entry: { key: string; running: boolean }) => {
    const name = entry.key.length === 4 ? text({ en: `The year ${entry.key}`, de: `Das Jahr ${entry.key}` }) : dayOf(`${entry.key}-01`).toLocaleDateString(locale, { month: "long", year: "numeric", timeZone: "UTC" })
    return entry.running ? text({ en: `${name} so far`, de: `${name} bis jetzt` }) : name
  }

  const files = (chosen: Slide[]) =>
    Promise.all(
      chosen.map(async (entry) => {
        const canvas = await drawSlide(entry, format, server)
        const blob = await new Promise<Blob | null>((resolve) => (canvas ? canvas.toBlob(resolve, "image/jpeg", 0.92) : resolve(null)))
        return new File(blob ? [blob] : [], `vectobeat-${recap?.key}-${slides.indexOf(entry) + 1}.jpg`, { type: "image/jpeg" })
      }),
    )
  const download = async (chosen: Slide[]) => {
    for (const file of await files(chosen)) {
      const url = URL.createObjectURL(file)
      const link = document.createElement("a")
      link.href = url
      link.download = file.name
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
      // Browsers drop downloads that begin at the same moment.
      await new Promise((resolve) => window.setTimeout(resolve, 250))
    }
  }
  const share = async (chosen: Slide[]) => {
    const pictures = await files(chosen)
    if (navigator.canShare?.({ files: pictures })) await navigator.share({ files: pictures }).catch(() => undefined)
    else await download(chosen)
  }
  const [story, setStory] = useState<string[] | null>(null)
  const openStory = async () => {
    const drawn = await Promise.all(slides.map((entry) => drawSlide(entry, "story", server)))
    setStory(drawn.map((canvas) => canvas?.toDataURL("image/jpeg", 0.9) ?? ""))
  }
  // A link with &story=1 opens the story at once.
  const wanted = useRef(typeof window !== "undefined" && new URLSearchParams(window.location.search).has("story"))
  useEffect(() => {
    if (!wanted.current || !slides.length) return
    wanted.current = false
    void openStory()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only once, as soon as there are pictures
  }, [slides])

  const [filming, setFilming] = useState<number | null>(null)
  const [filmable, setFilmable] = useState(false)
  const camera = useRef<AbortController | null>(null)
  useEffect(() => {
    setFilmable(canFilm())
    return () => camera.current?.abort()
  }, [])
  const makeFilm = async () => {
    const stop = new AbortController()
    camera.current = stop
    setFilming(0)
    try {
      const drawn = (await Promise.all(slides.map((entry) => drawSlide(entry, "story", server)))).filter((canvas) => canvas !== null)
      const { film, ending } = await recordFilm(drawn, (share) => setFilming(Math.round(share * 100)), stop.signal)
      saveFile(film, `vectobeat-${recap?.key}.${ending}`)
    } catch (failure) {
      if (!stop.signal.aborted) {
        console.error("[VectoBeat] The film was not made:", failure)
        complain(text({ en: "The film tore. Try again, or take the pictures instead.", de: "Der Film ist gerissen. Versuch es noch einmal, oder nimm die Bilder." }))
      }
    }
    setFilming(null)
  }
  const [width, height] = FORMATS[format]
  const arrow = "flex size-12 items-center justify-center rounded-full border border-border bg-card text-foreground hover:border-primary hover:text-primary disabled:opacity-35"

  return (
    <>
      <ViewHeader
        title={text({ en: "Share", de: "Teilen" })}
        intro={text({ en: "Your month in pictures, and the whole year in December. Drawn from your own history, without names.", de: "Euer Monat in Bildern, und im Dezember das ganze Jahr. Gezeichnet aus eurem eigenen Verlauf, ohne Namen." })}
      />
      {error && <p role="alert" className="mb-5 text-amber-300">{error}</p>}
      {answer && !recap && <Empty title={text({ en: "Not enough songs yet", de: "Noch zu wenige Lieder" })}>{text({ en: "Play a few, then your first pictures appear here by themselves.", de: "Spielt ein paar, dann erscheinen eure ersten Bilder hier von selbst." })}</Empty>}
      {!answer && loading && <div className="h-[480px] rounded-xl border border-border bg-card" role="status" aria-label={text({ en: "Loading", de: "Wird geladen" })} />}
      {answer && recap && slide && (
        <div className="grid items-start gap-x-14 gap-y-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <SharePreview go={go} at={at} arrow={arrow} setAt={setAt} slides={slides} format={format} width={width} height={height} shown={shown} slide={slide} id={id} />
          <ShareChoices recap={recap} setKey={setKey} setAt={setAt} answer={answer} title={title} openStory={openStory} filmable={filmable} filming={filming} makeFilm={makeFilm} camera={camera} format={format} setFormat={setFormat} canShare={canShare} share={share} slide={slide} slides={slides} download={download} guildId={guildId} reload={reload} />
        </div>
      )}
      {story && <RecapStory pictures={story} words={slides.map(wordsOf)} title={slides[0]?.big ?? ""} onClose={() => setStory(null)} />}
    </>
  )
}

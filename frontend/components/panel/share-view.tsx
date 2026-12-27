"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ChevronLeft, ChevronRight, Clapperboard, Download, Play, Share2, X } from "lucide-react"
import { FORMATS, drawSlide, type Format, type Slide } from "./recap-art"
import { canFilm, recordFilm } from "./recap-film"
import { RecapStory } from "./recap-story"
import { Segments } from "./sheet"
import { Empty, Switch, ViewHeader } from "./ui"
import { useBot, useBotAction } from "./use-bot"
import { saveFile } from "./use-panel-request"
import { spell, weekdays } from "./when"
import { useLocale, useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

type Recap = {
  key: string
  songs: number
  ms: number
  evenings: number
  first: { title: string; author: string; playedAt: string } | null
  top: Array<{ title: string; author: string; plays: number }>
  artists: Array<{ name: string; plays: number }>
  loudest: { weekday: number; hour: number; songs: number }
  longest: { day: string; songs: number }
  months: number[] | null
}
type Post = { on: boolean; channelId: string | null }
type Answer = {
  available: Array<{ key: string; songs: number; running: boolean }>
  since: string
  recap: Recap | null
  options: Post
  textChannels: Array<{ id: string; name: string }>
}

const dayOf = (value: string) => new Date(`${value}T12:00:00Z`)

/** The pictures of one recap, in the language of the page. */
function useSlides(recap: Recap | null | undefined, running: boolean) {
  const text = useText()
  const locale = useLocale()
  return useMemo<Slide[]>(() => {
    if (!recap) return []
    const year = recap.key.length === 4
    const name = year ? recap.key : dayOf(`${recap.key}-01`).toLocaleDateString(locale, { month: "long", timeZone: "UTC" })
    const date = (value: Date, options: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) => value.toLocaleDateString(locale, options)
    const songs = (count: number) => text({ en: count === 1 ? "1 song" : `${count.toLocaleString(locale)} songs`, de: count === 1 ? "1 Lied" : `${count.toLocaleString(locale)} Lieder` })
    const { loudest, longest, first } = recap
    const slides: Array<Slide | null> = [
      {
        id: "start",
        ground: year ? "orange" : "night",
        lead: running ? text({ en: "So far", de: "Bis jetzt" }) : text({ en: "Looking back", de: "Rückblick" }),
        big: text({ en: `Our ${name} in music`, de: `Unser ${name} in Musik` }),
        under: text({ en: `${songs(recap.songs)} on ${recap.evenings} ${recap.evenings === 1 ? "evening" : "evenings"}`, de: `${songs(recap.songs)} an ${recap.evenings} ${recap.evenings === 1 ? "Abend" : "Abenden"}` }),
      },
      first && { id: "first", ground: "violet", lead: text({ en: "It began with", de: "Los ging es mit" }), big: first.title, under: text({ en: `by ${first.author}, on ${date(new Date(first.playedAt))}`, de: `von ${first.author}, am ${date(new Date(first.playedAt))}` }) },
      { id: "top", ground: "night", lead: text({ en: "On repeat", de: "Rauf und runter" }), big: text({ en: "Our top songs", de: "Unsere Top-Lieder" }), list: recap.top.map((song) => ({ name: song.title, note: text({ en: `${song.plays} times`, de: `${song.plays}-mal` }) })) },
      {
        id: "hour",
        ground: "violet",
        lead: text({ en: "Our loudest hour", de: "Unsere lauteste Stunde" }),
        big: text({ en: `${weekdays(locale, "long")[loudest.weekday]}, ${loudest.hour}:00`, de: `${weekdays(locale, "long")[loudest.weekday]}, ${loudest.hour}\u00a0Uhr` }),
        under: text({ en: `${songs(loudest.songs)} played in it`, de: `Darin liefen ${songs(loudest.songs)}` }),
        hour: loudest.hour,
      },
      recap.months && {
        id: "months",
        ground: "night",
        lead: text({ en: "Our strongest month", de: "Unser stärkster Monat" }),
        big: dayOf(`${recap.key}-${String(recap.months.indexOf(Math.max(...recap.months)) + 1).padStart(2, "0")}-01`).toLocaleDateString(locale, { month: "long", timeZone: "UTC" }),
        bars: recap.months.map((value, month) => ({ name: dayOf(`${recap.key}-${String(month + 1).padStart(2, "0")}-01`).toLocaleDateString(locale, { month: "narrow", timeZone: "UTC" }), value })),
      },
      {
        id: "evenings",
        ground: "orange",
        lead: text({ en: "Together in the channel", de: "Zusammen im Kanal" }),
        big: text({ en: `${recap.evenings} ${recap.evenings === 1 ? "evening" : "evenings"}`, de: `${recap.evenings} ${recap.evenings === 1 ? "Abend" : "Abende"}` }),
        under: text({ en: `Most played on ${date(dayOf(longest.day), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}: ${songs(longest.songs)}`, de: `Am meisten lief am ${date(dayOf(longest.day), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}: ${songs(longest.songs)}` }),
      },
      {
        id: "time",
        ground: "night",
        lead: text({ en: "Music altogether", de: "Musik insgesamt" }),
        big: spell(recap.ms, locale),
        under: recap.artists.length ? text({ en: `Most of ${new Intl.ListFormat(locale).format(recap.artists.map((artist) => artist.name))}`, de: `Am meisten von ${new Intl.ListFormat(locale).format(recap.artists.map((artist) => artist.name))}` }) : undefined,
      },
    ]
    return slides.filter((slide) => slide !== null)
  }, [recap, running, text, locale])
}

const wordsOf = (slide: Slide) => [slide.lead, slide.big, slide.under, ...(slide.list ?? []).map((row, i) => `${i + 1}. ${row.name}, ${row.note}`), ...(slide.bars ?? []).map((bar) => `${bar.name} ${bar.value}`)].filter(Boolean).join(". ")

function MonthlyPost({ guildId, options, channels, onChange }: { guildId: string; options: Post; channels: Answer["textChannels"]; onChange: () => Promise<void> }) {
  const text = useText()
  const { run, say } = useBotAction(guildId)
  const known = channels.some((channel) => channel.id === options.channelId)
  const label = text({ en: "Post a message on the first of every month", de: "Am Ersten jedes Monats eine Nachricht posten" })
  const save = async (next: Post) => {
    if (!(await run("recap-options", next))) return
    await onChange()
    say(text({ en: "Saved", de: "Gespeichert" }), async () => {
      await run("recap-options", options)
      await onChange()
    })
  }
  return (
    <section className="border-t border-border pt-6">
      <div className="flex items-center justify-between gap-5">
        <h2 className="font-sans text-lg font-semibold tracking-normal">{label}</h2>
        <Switch checked={options.on} disabled={!channels.length} onChange={(on) => void save({ on, channelId: known ? options.channelId : (channels[0]?.id ?? null) })} label={label} />
      </div>
      <p className="mt-1.5 text-foreground/70">
        {channels.length
          ? text({ en: "The bot writes one short message at noon with the number of songs and a link to these pictures. In December it is about the whole year.", de: "Der Bot schreibt mittags eine kurze Nachricht mit der Zahl der Lieder und einem Link zu diesen Bildern. Im Dezember geht es ums ganze Jahr." })
          : text({ en: "The bot may not write in any text channel. Give it “Send Messages” first.", de: "Der Bot darf in keinem Textkanal schreiben. Gib ihm zuerst „Nachrichten senden“." })}
      </p>
      {options.on && (
        <label className="mt-3 grid max-w-xs gap-1.5 font-medium">
          {text({ en: "Channel", de: "Kanal" })}
          <select value={known ? options.channelId! : ""} onChange={(event) => void save({ on: true, channelId: event.target.value })} className="field">
            <option value="" disabled>{text({ en: "Please choose", de: "Bitte wählen" })}</option>
            {channels.map((channel) => <option key={channel.id} value={channel.id}># {channel.name}</option>)}
          </select>
        </label>
      )}
    </section>
  )
}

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
          <div className="grid gap-6">
            <label className="grid max-w-xs gap-1.5 font-medium">
              {text({ en: "Recap", de: "Rückblick" })}
              <select value={recap.key} onChange={(event) => { setKey(event.target.value); setAt(0) }} className="field">
                {answer.available.map((entry) => <option key={entry.key} value={entry.key}>{title(entry)}</option>)}
              </select>
            </label>
            <div>
              <div className="flex flex-wrap gap-2.5">
                <button type="button" onClick={() => void openStory()} className="btn btn-lg btn-flow"><Play aria-hidden size={18} fill="currentColor" /> {text({ en: "Play the recap", de: "Rückblick abspielen" })}</button>
                {filmable &&
                  (filming === null ? (
                    <button type="button" onClick={() => void makeFilm()} className="btn btn-lg btn-line"><Clapperboard aria-hidden size={19} /> {text({ en: "Download as a film", de: "Als Film herunterladen" })}</button>
                  ) : (
                    <button type="button" onClick={() => camera.current?.abort()} className="btn btn-lg btn-line"><X aria-hidden size={19} /> {text({ en: "Cancel", de: "Abbrechen" })}</button>
                  ))}
              </div>
              {filming !== null && (
                <div role="progressbar" aria-label={text({ en: "The film is being recorded", de: "Der Film wird aufgenommen" })} aria-valuenow={filming} aria-valuemin={0} aria-valuemax={100} className="mt-4 h-1.5 max-w-md overflow-hidden rounded-full bg-foreground/15">
                  <span className="block h-full origin-left bg-primary" style={{ transform: `scaleX(${filming / 100})` }} />
                </div>
              )}
              {filming !== null && <p className="mt-2 max-w-[48ch] text-foreground/70">{text({ en: "Your browser is recording it, with our own music. Keep this page open that long.", de: "Dein Browser nimmt ihn gerade auf, mit unserer eigenen Musik. Lass die Seite so lange offen." })}</p>}
            </div>
            <Segments
              label={text({ en: "Format", de: "Format" })}
              className="justify-self-start"
              options={[{ value: "story", name: "Story" }, { value: "square", name: text({ en: "Square", de: "Quadrat" }) }]}
              value={format}
              onPick={setFormat}
            />
            <div className="flex flex-wrap gap-2.5">
              {canShare ? (
                <>
                  <button type="button" onClick={() => void share([slide])} className="btn btn-line"><Share2 size={18} /> {text({ en: "Share this picture", de: "Dieses Bild teilen" })}</button>
                  <button type="button" onClick={() => void share(slides)} className="btn btn-line">{text({ en: `Share all ${slides.length}`, de: `Alle ${slides.length} teilen` })}</button>
                </>
              ) : (
                <button type="button" onClick={() => void download([slide])} className="btn btn-line"><Download size={18} /> {text({ en: "Download this picture", de: "Dieses Bild herunterladen" })}</button>
              )}
              <button type="button" onClick={() => void download(slides)} className="btn btn-line"><Download size={18} /> {text({ en: `Download all ${slides.length}`, de: `Alle ${slides.length} herunterladen` })}</button>
            </div>
            <p className="max-w-[48ch] text-foreground/70">
              {text({
                en: `Counted since ${new Date(answer.since).toLocaleDateString(locale, { dateStyle: "long" })}. Only song titles, artists, times and numbers are on the pictures.`,
                de: `Gezählt wird seit dem ${new Date(answer.since).toLocaleDateString(locale, { dateStyle: "long" })}. Auf den Bildern stehen nur Liedtitel, Künstler, Zeiten und Zahlen.`,
              })}
            </p>
            <MonthlyPost guildId={guildId} options={answer.options} channels={answer.textChannels} onChange={reload} />
          </div>
        </div>
      )}
      {story && <RecapStory pictures={story} words={slides.map(wordsOf)} title={slides[0]?.big ?? ""} onClose={() => setStory(null)} />}
    </>
  )
}

"use client"

/** Month, size and what to do with the pictures. */
import type { Dispatch, RefObject, SetStateAction } from "react"
import { Clapperboard, Download, Play, Share2, X } from "lucide-react"
import type { Slide } from "../recap-art"
import { Segments } from "../sheet"
import { useLocale, useText } from "@/lib/ui-language"
import type { Recap, Answer } from "./use-slides"
import { MonthlyPost } from "./monthly-post"

export const ShareChoices = ({
  recap, setKey, setAt, answer, title, openStory, filmable, filming, makeFilm, camera,
  format, setFormat, canShare, share, slide, slides, download, guildId, reload,
}: {
  recap: Recap
  setKey: Dispatch<SetStateAction<string>>
  setAt: Dispatch<SetStateAction<number>>
  answer: Answer
  title: (entry: { key: string; running: boolean }) => string
  openStory: () => Promise<void>
  filmable: boolean
  filming: number | null
  makeFilm: () => Promise<void>
  camera: RefObject<AbortController | null>
  format: "story" | "square"
  setFormat: Dispatch<SetStateAction<"story" | "square">>
  canShare: boolean
  share: (chosen: Slide[]) => Promise<void>
  slide: Slide
  slides: Slide[]
  download: (chosen: Slide[]) => Promise<void>
  guildId: string
  reload: () => Promise<void>
}) => {
  const text = useText()
  const locale = useLocale()

  return (
    <div className="grid gap-6">
      <label className="grid max-w-xs gap-1.5 font-medium">
        {text({ en: "Recap", de: "Rückblick" })}
        <select value={recap.key} onChange={(event) => { setKey(event.target.value); setAt(0) } } className="field">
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
        onPick={setFormat} />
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
  )
}

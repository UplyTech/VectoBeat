"use client"

/** Where a command is typed. */
import { commandLine } from "@/lib/command-names"
import type { Dispatch, RefObject, SetStateAction, FormEvent } from "react"
import { Play } from "lucide-react"
import { useText, useUiLanguage } from "@/lib/ui-language"
import { TUNES } from "@/lib/sound/tunes"

export const DemoInput = ({ run, failed, submit, value, touched, setValue }: {
  run: (raw: string) => void
  failed: boolean
  submit: (event: FormEvent) => void
  value: string
  touched: RefObject<boolean>
  setValue: Dispatch<SetStateAction<string>>
}) => {
  const text = useText()
  const language = useUiLanguage()

  return (
    <div className="space-y-2.5 border-t border-black/40 p-3">
      <div className="flex flex-wrap gap-2">
        {TUNES.map((song) => (
          <button key={song.id} type="button" onClick={() => run(`/play ${song.title}`)} className="rounded-md bg-white/7 px-2.5 py-1.5 text-sm text-white/80 transition-colors hover:bg-white/15 hover:text-white">
            {text(song.style)}
          </button>
        ))}
      </div>
      {failed && <p role="alert" className="text-sm text-amber-300">{text({ en: "Somebody has pulled the cable: this browser does not play the sample. In Discord it works.", de: "Da hat wohl jemand das Kabel gezogen: Dieser Browser spielt die Probe nicht ab. In Discord klappt es." })}</p>}
      <form onSubmit={submit} className="flex gap-2">
        <input
          value={value}
          onFocus={() => {
            touched.current = true
          } }
          onChange={(event) => setValue(event.target.value)}
          aria-label={text({ en: "Command", de: "Befehl" })}
          placeholder={commandLine("/play", language)}
          autoComplete="off"
          spellCheck={false}
          className="min-w-0 flex-1 rounded-lg bg-white/8 px-3.5 py-2.5 text-base text-white placeholder:text-white/65 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary" />
        <button type="submit" className="btn bg-white text-black hover:bg-primary">
          <Play size={17} /> {text({ en: "Play", de: "Abspielen" })}
        </button>
      </form>
    </div>
  )
}

"use client"

import { useState } from "react"
import { Check, Minus } from "lucide-react"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

type Words = { en: string; de: string }
type Row = { question: Words; ours: Words; good: boolean }

const ROWS: Row[] = [
  { question: { en: "Can I use it without paying?", de: "Kann ich ihn nutzen, ohne zu zahlen?" }, ours: { en: "Yes, up to 100 songs in the queue", de: "Ja, bis zu 100 Lieder in der Warteschlange" }, good: true },
  { question: { en: "Is the volume control free?", de: "Ist der Lautstärkeregler kostenlos?" }, ours: { en: "Yes, /volume from 0 to 200", de: "Ja, /volume von 0 bis 200" }, good: true },
  { question: { en: "Is there a control panel in the browser?", de: "Gibt es ein Control Panel im Browser?" }, ours: { en: "Yes, in every plan", de: "Ja, in jedem Plan" }, good: true },
  { question: { en: "Can I decide who skips?", de: "Kann ich bestimmen, wer überspringt?" }, ours: { en: "Yes, with DJ roles", de: "Ja, mit DJ-Rollen" }, good: true },
  { question: { en: "Do I see when it is down?", de: "Sehe ich, wenn er ausfällt?" }, ours: { en: "Yes, on the public status page", de: "Ja, auf der öffentlichen Statusseite" }, good: true },
  { question: { en: "Can I read the source code?", de: "Kann ich den Quellcode lesen?" }, ours: { en: "Yes, on GitHub", de: "Ja, auf GitHub" }, good: true },
  { question: { en: "Can I delete my data myself?", de: "Kann ich meine Daten selbst löschen?" }, ours: { en: "Yes, in the account under Privacy", de: "Ja, im Konto unter Privatsphäre" }, good: true },
  { question: { en: "Does it save playlists for free?", de: "Speichert er Playlists kostenlos?" }, ours: { en: "No, that starts with Starter", de: "Nein, das beginnt mit Starter" }, good: false },
  { question: { en: "Is there a mobile app?", de: "Gibt es eine Handy-App?" }, ours: { en: "No, the panel runs in the phone's browser", de: "Nein, das Panel läuft im Handy-Browser" }, good: false },
]

/** Visitors judge their current bot themselves, so nothing here claims anything about others. */
export function CompareCheck() {
  const text = useText()
  const [other, setOther] = useState<Record<number, boolean>>({})
  const answered = Object.keys(other).length
  const ours = ROWS.filter((row) => row.good).length
  const theirs = Object.values(other).filter(Boolean).length

  return (
    <div>
      <div className="hidden grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_220px] gap-8 border-b border-border pb-3 text-foreground/60 md:grid">
        <span />
        <span className="font-display text-xl font-extrabold text-primary">VectoBeat</span>
        <span className="font-display text-xl font-extrabold text-foreground">{text({ en: "Your current bot", de: "Dein jetziger Bot" })}</span>
      </div>
      <ul>
        {ROWS.map((row, i) => (
          <li key={row.question.en} className="grid gap-x-8 gap-y-2.5 border-b border-border py-5 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_220px] md:items-center">
            <p className="text-xl font-semibold">{text(row.question)}</p>
            <p className="flex items-start gap-2.5 text-lg text-foreground/75">
              {row.good ? <Check size={20} className="mt-1 shrink-0 text-primary" /> : <Minus size={20} className="mt-1 shrink-0 text-foreground/45" />}
              {text(row.ours)}
            </p>
            <div role="group" aria-label={text({ en: `Your current bot: ${row.question.en}`, de: `Dein jetziger Bot: ${row.question.de}` })} className="flex items-center gap-2">
              <span className="mr-1 text-foreground/60 md:hidden">{text({ en: "Yours:", de: "Deiner:" })}</span>
              {[true, false].map((value) => (
                <button
                  key={String(value)}
                  type="button"
                  aria-pressed={other[i] === value}
                  onClick={() => setOther({ ...other, [i]: value })}
                  className={cn("min-h-11 flex-1 rounded-lg border px-4 font-semibold transition-colors md:flex-none", other[i] === value ? "border-foreground bg-foreground text-background" : "border-border text-foreground/70 hover:border-foreground/50 hover:text-foreground")}
                >
                  {value ? text({ en: "Yes", de: "Ja" }) : text({ en: "No", de: "Nein" })}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <p aria-live="polite" className="font-display mt-8 text-2xl font-extrabold sm:text-3xl">
        {answered < ROWS.length
          ? answered === 0
            ? text({ en: "Now answer for the bot you use today.", de: "Jetzt antworte für den Bot, den du heute nutzt." })
            : text({ en: `${ROWS.length - answered} questions to go.`, de: `Noch ${ROWS.length - answered} Fragen.` })
          : theirs > ours
            ? text({ en: `${theirs} to ${ours}. Then stay with yours, honestly.`, de: `${theirs} zu ${ours}. Dann bleib bei deinem, ganz ehrlich.` })
            : theirs === ours
              ? text({ en: `A draw, ${ours} each. Try both on one evening.`, de: `Unentschieden, je ${ours}. Teste beide an einem Abend.` })
              : text({ en: `${ours} to ${theirs}. Worth a try.`, de: `${ours} zu ${theirs}. Einen Versuch ist es wert.` })}
      </p>
    </div>
  )
}

"use client"

/** Languages and how far they are. */
import { useRef, useState } from "react"
import { ONLINE_FROM } from "@/lib/i18n/share"
import type { Progress } from "@/lib/translations"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { State, useTeamAction, useTeamData } from "@/components/team/parts"
import type { List } from "./suggestions"

export function Languages({ mayChange }: { mayChange: boolean }) {
  const text = useText()
  const { data, failed, reload } = useTeamData<List>("/api/team/translations", {})
  const { run, busy } = useTeamAction()
  const [result, setResult] = useState("")
  const share = Math.round(ONLINE_FROM * 100)
  const take = async (language: Progress, more: Record<string, unknown>) => {
    const answer = await run<{ added: number; known: number; refused: number }>("/api/team/translations/import", "POST", { language: language.code, ...more })
    if (!answer) return
    setResult(`${language.name}: ${text({ en: `${answer.added} drafts read in, ${answer.known} skipped because they are translated or no longer needed, ${answer.refused} refused because they break a rule.`, de: `${answer.added} Entwürfe eingelesen, ${answer.known} übersprungen, weil es sie schon gibt oder niemand mehr braucht, ${answer.refused} abgelehnt, weil sie gegen eine Regel verstoßen.` })}`)
    await reload()
  }
  return (
    <State data={data} failed={failed} onRetry={reload}>
      <p className="mb-4 max-w-[70ch] text-foreground/70">{text({ en: `A language goes online for everybody as soon as ${share}% of its texts are accepted. Before that only translators and the team see it. The files hold everything accepted, ready for the next version. A file that you read in becomes drafts, which nobody sees until somebody has accepted them.`, de: `Eine Sprache geht für alle online, sobald ${share} % ihrer Texte angenommen sind. Vorher sehen sie nur die Übersetzer und das Team. Die Dateien enthalten alles Angenommene, fertig für die nächste Version. Aus einer Datei, die du einliest, werden Entwürfe. Die sieht niemand, bis jemand sie angenommen hat.` })}</p>
      <p role="status" className="mb-3 min-h-6">{result}</p>
      <ul>
        {data?.languages.map((entry) => (
          <li key={entry.code} className="grid gap-x-8 gap-y-3 border-t border-border/70 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
            <div>
              <p className="text-lg font-semibold">{entry.name}{entry.online && <span className="ml-3 text-base font-normal text-primary">{text({ en: "online", de: "online" })}</span>}</p>
              <p className={cn("tabular-nums", entry.done >= entry.total ? "text-foreground" : "text-foreground/70")}>
                {text({ en: `${entry.done} of ${entry.total}`, de: `${entry.done} von ${entry.total}` })}
                {entry.waiting > 0 && `, ${text({ en: `${entry.waiting} to check`, de: `${entry.waiting} zu prüfen` })}`}
                {entry.drafts > 0 && `, ${text({ en: `${entry.drafts} drafts`, de: `${entry.drafts} Entwürfe` })}`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              {(["website", "bot"] as const).map((part) => <a key={part} download href={`/api/team/translations/export?language=${entry.code}&part=${part}`} className="text-primary underline underline-offset-4">{part === "bot" ? text({ en: "File for the bot", de: "Datei für den Bot" }) : text({ en: "File for the website", de: "Datei für die Website" })}</a>)}
              {mayChange && entry.done < entry.total && <ReadIn busy={busy} onFile={(texts) => take(entry, { texts })} onProblem={() => setResult(text({ en: "This is not a language file (JSON).", de: "Das ist keine Sprachdatei (JSON)." }))} />}
              {mayChange && entry.prepared > 0 && <button type="button" disabled={busy} onClick={() => void take(entry, { prepared: true })} className="btn btn-sm btn-line disabled:opacity-50">{text({ en: `Take over ${entry.prepared} prepared drafts`, de: `${entry.prepared} vorbereitete Entwürfe übernehmen` })}</button>}
            </div>
          </li>
        ))}
      </ul>
    </State>
  )
}

/** Chooses a file, reads it in the browser and hands its texts on. */
function ReadIn({ busy, onFile, onProblem }: { busy: boolean; onFile: (_texts: Record<string, string>) => Promise<void>; onProblem: () => void }) {
  const text = useText()
  const input = useRef<HTMLInputElement>(null)
  const read = async (file: File | undefined) => {
    if (input.current) input.current.value = ""
    if (!file) return
    try {
      const texts: unknown = JSON.parse(await file.text())
      if (!texts || typeof texts !== "object" || Array.isArray(texts)) throw new Error("not a language file")
      await onFile(texts as Record<string, string>)
    } catch {
      onProblem()
    }
  }
  return (
    <>
      <input ref={input} type="file" accept="application/json,.json" hidden onChange={(event) => void read(event.target.files?.[0])} />
      <button type="button" disabled={busy} onClick={() => input.current?.click()} className="btn btn-sm btn-line disabled:opacity-50">{text({ en: "Read in drafts", de: "Entwürfe einlesen" })}</button>
    </>
  )
}

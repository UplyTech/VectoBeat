"use client"

import { useId, useState, type FormEvent } from "react"
import { Switch } from "@/components/panel/ui"
import type { Words } from "@/lib/i18n/translate"
import { problemOf, type Problem, type Setting } from "@/lib/settings/catalog"
import type { SettingsPage, Shown } from "@/lib/settings/store"
import { useText } from "@/lib/ui-language"

export type EntryState = SettingsPage["values"][number]

const WRONG: Record<Problem, Words> = {
  too_long: { en: "That is too long.", de: "Das ist zu lang." },
  characters: { en: "There is a line break or another invisible character in it.", de: "Darin steckt ein Zeilenumbruch oder ein anderes unsichtbares Zeichen." },
  number: { en: "Please enter a number within the allowed range.", de: "Bitte gib eine Zahl im erlaubten Bereich ein." },
  url: { en: "Please enter a whole address that begins with https://.", de: "Bitte gib eine ganze Adresse ein, die mit https:// beginnt." },
  email: { en: "This is not a mail address.", de: "Das ist keine Mailadresse." },
  choice: { en: "Please choose one of the options.", de: "Bitte such dir eine der Möglichkeiten aus." },
  date: { en: "Please enter date and time like in the example.", de: "Bitte gib Datum und Uhrzeit wie im Beispiel ein." },
  json: { en: "This is not a list in JSON, or a server has no host or no password.", de: "Das ist keine Liste in JSON, oder einem Server fehlt host oder password." },
  form: { en: "This does not look the way it should. Please check it again.", de: "Das sieht nicht so aus, wie es soll. Bitte prüf es noch einmal." },
}

/** What a value is called on the page. A secret says that it is there, and its last characters at most. */
export function useValueWords() {
  const text = useText()
  return (entry: Setting, shown: Shown): string => {
    if (shown.set && shown.unreadable) return text({ en: "stored, but not readable", de: "gespeichert, aber nicht lesbar" })
    if (shown.set && entry.secret) return shown.tail ? text({ en: `stored, ends in ${shown.tail}`, de: `gespeichert, endet auf ${shown.tail}` }) : text({ en: "stored", de: "gespeichert" })
    const value = shown.set ? shown.value : entry.standard
    if (value === undefined) return text({ en: "not entered", de: "nicht eingetragen" })
    const words = entry.type === "switch" ? (value === "true" ? text({ en: "on", de: "an" }) : text({ en: "off", de: "aus" })) : value
    return shown.set ? words : text({ en: `${words} (standard)`, de: `${words} (Standard)` })
  }
}

/** What an entry changes, in the overview and in the history. */
export function ChangeWords({ entry, before, after }: { entry: Setting; before: Shown; after: Shown }) {
  const text = useText()
  const words = useValueWords()
  if (entry.secret) return <>{!after.set ? text({ en: "deleted", de: "gelöscht" }) : before.set ? text({ en: "replaced", de: "ersetzt" }) : text({ en: "entered", de: "eingetragen" })}</>
  return <><span className="text-foreground/60">{words(entry, before)}</span> <span aria-label={text({ en: "becomes", de: "wird zu" })}>→</span> <span className="text-foreground">{words(entry, after)}</span></>
}

export function SettingEntry({ entry, state, renew, busy, onSave, onDrop }: { entry: Setting; state: EntryState; /** The address of this secret changes. */ renew: boolean; busy: boolean; onSave: (_value: string | null) => Promise<boolean>; onDrop: () => void }) {
  const text = useText()
  const words = useValueWords()
  const id = useId()
  const [open, setOpen] = useState(false)
  const [asking, setAsking] = useState(false)
  const [problem, setProblem] = useState<Problem | null>(null)
  const { now, draft } = state
  const counts = draft ?? now
  const isOn = (counts.set ? counts.value : entry.standard) === "true"

  const save = async (value: string | null) => {
    if (await onSave(value)) {
      setOpen(false)
      setAsking(false)
    }
  }
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const value = String(new FormData(event.currentTarget).get("value") ?? "").trim()
    const wrong = value ? problemOf(entry, value) : null
    setProblem(wrong)
    if (!wrong && value) void save(value)
  }
  const flip = (on: boolean) => {
    if (on && entry.ask) return setAsking(true)
    setAsking(false)
    void save(String(on))
  }
  const name = text(entry.name)
  const field = { id, name: "value", "aria-describedby": `${id}-help`, "aria-invalid": Boolean(problem), className: "field" }
  const present = !entry.secret && counts.set ? counts.value : ""

  return (
    <li className="border-t border-border/70 py-4">
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3">
        <div className="min-w-0 flex-1 basis-64">
          <p className="break-words font-semibold">{name}</p>
          <p id={`${id}-help`} className="mt-0.5 max-w-[64ch] text-foreground/65">{text(entry.help)}</p>
          <p className="mt-1 break-all font-mono text-sm text-foreground/50">{entry.key}</p>
          {draft ? (
            <p className="mt-2 break-words text-primary">{text({ en: "Prepared: ", de: "Vorgemerkt: " })}<ChangeWords entry={entry} before={now} after={draft} /></p>
          ) : (
            entry.type !== "switch" && <p className="mt-2 break-words text-foreground/80">{words(entry, now)}</p>
          )}
          {now.set && now.unreadable && !draft && <p className="mt-1 text-amber-300">{text({ en: "The key of the database has changed. Please enter this value again.", de: "Der Schlüssel der Datenbank hat sich geändert. Bitte gib diesen Wert neu ein." })}</p>}
          {now.set && now.wrong && !draft && <p className="mt-1 text-amber-300">{text({ en: "This value does not have the expected form.", de: "Dieser Wert hat nicht die erwartete Form." })}</p>}
          {renew && <p className="mt-1 text-amber-300">{text({ en: "The address changes. Please enter this again, so that it does not go to a stranger.", de: "Die Adresse dazu ändert sich. Bitte gib das hier neu ein, damit es nicht an Fremde geht." })}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {draft && <button type="button" disabled={busy} onClick={onDrop} className="btn btn-sm btn-line disabled:opacity-50">{text({ en: "Drop", de: "Verwerfen" })}</button>}
          {entry.type === "switch" ? (
            <Switch label={name} describedBy={`${id}-help`} checked={isOn} disabled={busy} onChange={flip} />
          ) : (
            !open && <button type="button" onClick={() => { setProblem(null); setOpen(true) }} aria-label={text({ en: `Change ${name}`, de: `${name} ändern` })} className="btn btn-sm btn-line">{entry.secret && now.set ? text({ en: "Replace", de: "Ersetzen" }) : counts.set ? text({ en: "Change", de: "Ändern" }) : text({ en: "Enter", de: "Eintragen" })}</button>
          )}
        </div>
      </div>

      {asking && entry.ask && (
        <div role="alertdialog" aria-label={name} className="mt-4 max-w-2xl border-l-2 border-amber-400 pl-5">
          <p className="text-foreground/85">{text(entry.ask)}</p>
          <div className="mt-3 flex flex-wrap gap-2.5">
            <button type="button" disabled={busy} onClick={() => void save("true")} className="btn btn-sm btn-line disabled:opacity-50">{text({ en: "Switch on anyway", de: "Trotzdem einschalten" })}</button>
            <button type="button" autoFocus onClick={() => setAsking(false)} className="btn btn-sm btn-line">{text({ en: "Leave it off", de: "Lieber aus lassen" })}</button>
          </div>
        </div>
      )}

      {open && (
        <form onSubmit={submit} className="mt-4 grid max-w-2xl gap-3">
          <label htmlFor={id} className="font-medium">{entry.secret ? text({ en: "New value", de: "Neuer Wert" }) : text({ en: "Value", de: "Wert" })}</label>
          {entry.type === "json" ? (
            <textarea {...field} rows={5} required autoFocus autoComplete="off" spellCheck={false} placeholder='[{"name":"main","host":"…","port":2333,"password":"…","https":false,"region":"eu"}]' className="field font-mono" />
          ) : entry.type === "choice" ? (
            <select {...field} autoFocus defaultValue={present || entry.standard}>{entry.options?.map((option) => <option key={option} value={option}>{option}</option>)}</select>
          ) : (
            <input {...field} type={entry.secret ? "password" : "text"} inputMode={entry.type === "number" ? "decimal" : entry.type === "email" ? "email" : entry.type === "url" ? "url" : undefined} required autoFocus autoComplete={entry.secret ? "new-password" : "off"} spellCheck={false} defaultValue={present} />
          )}
          {problem && <p role="alert" className="text-amber-300">{text(WRONG[problem])}</p>}
          {entry.secret && <p className="text-foreground/60">{text({ en: "After saving nobody can see it again, only replace or delete it.", de: "Nach dem Speichern kann es niemand mehr ansehen, nur ersetzen oder löschen." })}</p>}
          <div className="flex flex-wrap gap-2.5">
            <button type="submit" disabled={busy} className="btn btn-sm btn-line disabled:opacity-50">{text({ en: "Prepare", de: "Vormerken" })}</button>
            <button type="button" onClick={() => setOpen(false)} className="btn btn-sm btn-line">{text({ en: "Cancel", de: "Abbrechen" })}</button>
          </div>
        </form>
      )}
      {(open || entry.type === "switch") && counts.set && (
        <button type="button" disabled={busy} onClick={() => void save(null)} className="mt-3 min-h-9 text-foreground/65 underline underline-offset-4 hover:text-primary disabled:opacity-50">
          {entry.secret ? text({ en: "Delete this value", de: "Diesen Wert löschen" }) : text({ en: "Back to the standard", de: "Zurück zum Standard" })}
        </button>
      )}
    </li>
  )
}

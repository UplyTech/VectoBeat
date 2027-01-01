"use client"

/** Notes only the team sees. */
import { useState, type FormEvent } from "react"
import { useText } from "@/lib/ui-language"
import { Ago } from "../parts"
import type { Loaded } from "./shared"

export function Notes({ data, busy, onAdd }: { data: Loaded; busy: boolean; onAdd: (_note: string) => Promise<boolean> }) {
  const text = useText()
  const [note, setNote] = useState("")
  const add = async (event: FormEvent) => {
    event.preventDefault()
    if (await onAdd(note)) setNote("")
  }
  return (
    <section className="mt-10 border-t border-border pt-7">
      <h2 className="font-sans text-lg font-semibold tracking-normal">{text({ en: "Notes for the team", de: "Notizen fürs Team" })}</h2>
      <p className="mt-0.5 text-foreground/65">{text({ en: "Customers never see these.", de: "Kunden sehen sie nie." })}</p>
      <ul className="mt-4 space-y-4">
        {data.notes.map((entry) => (
          <li key={entry.id}>
            <p className="text-foreground/65">{entry.name}, <Ago at={entry.at} /></p>
            <p className="mt-0.5 max-w-[72ch] whitespace-pre-wrap break-words">{entry.body}</p>
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="mt-4 flex flex-wrap items-start gap-3">
        <textarea aria-label={text({ en: "New note", de: "Neue Notiz" })} value={note} onChange={(event) => setNote(event.target.value)} rows={2} maxLength={4000} className="field min-w-0 flex-1 basis-72 resize-y" />
        <button type="submit" disabled={busy || !note.trim()} className="btn btn-line disabled:opacity-50">{text({ en: "Save note", de: "Notiz speichern" })}</button>
      </form>
    </section>
  )
}

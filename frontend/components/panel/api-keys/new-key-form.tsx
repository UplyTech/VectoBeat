"use client"

/** The form for a new key. */
import type { Dispatch, RefObject, SetStateAction, FormEvent } from "react"
import { useText } from "@/lib/ui-language"
import { RIGHTS } from "./key"

export const NewKeyForm = ({ create, field, name, setName, rights, setRights, busy, setCreating }: {
  create: (event: FormEvent) => void
  field: RefObject<HTMLInputElement | null>
  name: string
  setName: Dispatch<SetStateAction<string>>
  rights: string[]
  setRights: Dispatch<SetStateAction<string[]>>
  busy: boolean
  setCreating: Dispatch<SetStateAction<boolean>>
}) => {
  const text = useText()

  return (
    <form onSubmit={create} className="mt-5 grid gap-5 border-t border-border pt-5">
      <label className="grid max-w-md gap-1.5 font-medium">
        {text({ en: "What is it for?", de: "Wofür ist er?" })}
        <input ref={field} value={name} onChange={(event) => setName(event.target.value)} maxLength={48} required className="field" placeholder={text({ en: "For example: website", de: "Zum Beispiel: Website" })} />
      </label>
      <fieldset>
        <legend className="mb-2 font-medium">{text({ en: "What may it do?", de: "Was darf er?" })}</legend>
        {RIGHTS.map((right) => (
          <label key={right.value} className="flex min-h-11 cursor-pointer items-start gap-3 py-1.5">
            <input type="checkbox" checked={rights.includes(right.value)} onChange={(event) => setRights(event.target.checked ? [...rights, right.value] : rights.filter((entry) => entry !== right.value))} className="mt-1 size-4 accent-primary" />
            <span>
              <span className="block font-medium">{text(right.name)}</span>
              <span className="block text-base text-foreground/60">{text(right.hint)}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap gap-2.5">
        <button type="submit" disabled={busy || !name.trim() || !rights.length} className="btn btn-flow disabled:opacity-55">{text({ en: "Create key", de: "Schlüssel erstellen" })}</button>
        <button type="button" onClick={() => setCreating(false)} className="btn btn-quiet">{text({ en: "Cancel", de: "Abbrechen" })}</button>
      </div>
    </form>
  )
}

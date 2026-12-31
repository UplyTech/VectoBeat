"use client"

import { useState } from "react"
import { useText } from "@/lib/ui-language"

/** Asks for the current code from the app on the phone, in the page instead of a window of the browser. */
export function CodeForm({ button, hint, busy, onCode, onCancel }: { button: string; hint?: string; busy: boolean; onCode: (code: string) => void; onCancel: () => void }) {
  const text = useText()
  const [code, setCode] = useState("")
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        onCode(code.trim())
        setCode("")
      }}
      className="flex flex-wrap items-end gap-3 border-b border-border/70 pb-4"
    >
      {hint && <p className="basis-full text-foreground/75">{hint}</p>}
      <label className="grid gap-1.5 font-medium">
        {text({ en: "Current code from your app", de: "Aktueller Code aus deiner App" })}
        <input value={code} onChange={(event) => setCode(event.target.value)} inputMode="numeric" autoComplete="one-time-code" autoFocus required className="field w-44" />
      </label>
      <button type="submit" disabled={busy} className="btn btn-line disabled:opacity-60">{button}</button>
      <button type="button" onClick={onCancel} className="btn btn-line">{text({ en: "Cancel", de: "Abbrechen" })}</button>
    </form>
  )
}

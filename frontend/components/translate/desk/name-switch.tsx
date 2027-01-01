"use client"

/** Whether the own name is shown. */
import { useState } from "react"
import { useCommunity } from "@/components/community/use-community"
import { useText } from "@/lib/ui-language"

/** Whether the own name may stand on the list. Counts for everything the person has written. */
export function NameSwitch({ start, onChange }: { start: boolean; onChange?: (_named: boolean) => void }) {
  const text = useText()
  const { ask, problem } = useCommunity()
  const [named, setNamed] = useState(start)
  const [failed, setFailed] = useState<string | null>(null)
  const change = async (on: boolean) => {
    setNamed(on)
    setFailed(null)
    try {
      await ask("/api/translate", { method: "PATCH", data: { named: on } })
      onChange?.(on)
    } catch (error) {
      setNamed(!on)
      setFailed(problem(error))
    }
  }
  return (
    <label className="flex items-start gap-3">
      <input type="checkbox" checked={named} onChange={(event) => void change(event.target.checked)} className="mt-1 size-5 shrink-0 accent-primary" />
      <span>{text({ en: "Put my name on the list of helpers", de: "Nehmt mich mit Namen in die Mitmachliste auf" })}<span className="mt-0.5 block text-foreground/65">{text({ en: "Your Discord name, visible to everybody on the page Translate. You can take it off again at any time.", de: "Dein Discord-Name, für alle sichtbar auf der Seite Übersetzen. Du kannst ihn jederzeit wieder herausnehmen." })}</span>{failed && <span role="alert" className="mt-1 block text-amber-300">{failed}</span>}</span>
    </label>
  )
}

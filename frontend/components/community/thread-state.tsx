"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useText } from "@/lib/ui-language"
import type { Words } from "@/lib/i18n/translate"
import { useCommunity } from "./use-community"

const STATES: Array<{ value: string; label: Words }> = [
  { value: "open", label: { en: "Open", de: "Offen" } },
  { value: "pinned", label: { en: "Pinned to the top", de: "Oben angeheftet" } },
  { value: "resolved", label: { en: "Solved", de: "Gelöst" } },
  { value: "locked", label: { en: "Closed for answers", de: "Für Antworten geschlossen" } },
  { value: "archived", label: { en: "Archived", de: "Archiviert" } },
]

/** Only the team sees this. It sets the state of a thread. */
export function ThreadState({ threadId, status }: { threadId: string; status: string }) {
  const text = useText()
  const router = useRouter()
  const { ask, problem } = useCommunity()
  const [value, setValue] = useState(STATES.some((state) => state.value === status) ? status : "open")
  const [failed, setFailed] = useState<string | null>(null)
  const change = async (next: string) => {
    const before = value
    setValue(next)
    setFailed(null)
    try {
      await ask("/api/forum/threads", { method: "PATCH", data: { threadId, status: next } })
      router.refresh()
    } catch (error) {
      setValue(before)
      setFailed(problem(error))
    }
  }
  return (
    <label className="mt-6 flex flex-wrap items-center gap-3">
      <span className="text-foreground/70">{text({ en: "State, only for the team", de: "Status, nur fürs Team" })}</span>
      <select value={value} onChange={(event) => void change(event.target.value)} className="field w-auto">
        {STATES.map((state) => <option key={state.value} value={state.value}>{text(state.label)}</option>)}
      </select>
      {failed && <span role="alert" className="text-amber-300">{failed}</span>}
    </label>
  )
}

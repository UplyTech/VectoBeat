"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { apiClient } from "@/lib/api-client"
import { useText } from "@/lib/ui-language"
import type { Words } from "@/lib/i18n/translate"

const STATES: Array<{ value: string; label: Words }> = [
  { value: "open", label: { en: "Open", de: "Offen" } },
  { value: "pinned", label: { en: "Pinned to the top", de: "Oben angeheftet" } },
  { value: "resolved", label: { en: "Answered", de: "Beantwortet" } },
  { value: "locked", label: { en: "Closed for replies", de: "Für Antworten geschlossen" } },
  { value: "archived", label: { en: "Archived", de: "Archiviert" } },
]

/** Only the team sees this. It sets the state of a thread. */
export function ForumStatus({ discordId, threadId, status }: { discordId: string; threadId: string; status: string }) {
  const text = useText()
  const router = useRouter()
  const [value, setValue] = useState(STATES.some((state) => state.value === status) ? status : "open")
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  const change = async (next: string) => {
    const before = value
    setValue(next)
    setBusy(true)
    setFailed(false)
    try {
      await apiClient("/api/forum/threads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ discordId, threadId, status: next }),
      })
      router.refresh()
    } catch {
      setValue(before)
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <label className="mt-6 flex flex-wrap items-center gap-3">
      <span className="text-foreground/70">{text({ en: "State, only for the team", de: "Status, nur fürs Team" })}</span>
      <select value={value} disabled={busy} onChange={(event) => void change(event.target.value)} className="field w-auto">
        {STATES.map((state) => (
          <option key={state.value} value={state.value}>{text(state.label)}</option>
        ))}
      </select>
      {failed && <span role="alert" className="text-destructive">{text({ en: "That was not saved. Try again.", de: "Das wurde nicht gespeichert. Versuch es noch einmal." })}</span>}
    </label>
  )
}

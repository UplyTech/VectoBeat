"use client"

import { useState } from "react"
import { useCommunity } from "./use-community"

/** A decision that is stored at once: mails, ranking, messages. */
export function CheckRow({ step, start, label, hint }: { step: string; start: boolean; label: string; hint?: string }) {
  const { ask, problem } = useCommunity()
  const [on, setOn] = useState(start)
  const [failed, setFailed] = useState<string | null>(null)
  const change = async (next: boolean) => {
    setOn(next)
    setFailed(null)
    try {
      await ask("/api/community/me", { method: "POST", data: { step, on: next } })
    } catch (error) {
      setOn(!next)
      setFailed(problem(error))
    }
  }
  return (
    <div>
      <label className="flex items-start gap-3">
        <input type="checkbox" checked={on} onChange={(event) => void change(event.target.checked)} className="mt-1 size-5 shrink-0 accent-primary" />
        <span>
          {label}
          {hint && <span className="mt-0.5 block text-foreground/65">{hint}</span>}
        </span>
      </label>
      {failed && <p role="alert" className="mt-1 text-amber-300">{failed}</p>}
    </div>
  )
}

"use client"

import { useState } from "react"
import Link from "next/link"
import { useText } from "@/lib/ui-language"
import { useCommunity } from "./use-community"

/** Show or hide the whole profile. */
export function ProfileSwitch({ start, handle }: { start: boolean; handle: string }) {
  const text = useText()
  const { ask, problem } = useCommunity()
  const [open, setOpen] = useState(start)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  const change = async () => {
    setBusy(true)
    setFailed(null)
    try {
      await ask("/api/community/me", { method: "POST", data: { step: "profile", on: !open } })
      setOpen(!open)
    } catch (error) {
      setFailed(problem(error))
    }
    setBusy(false)
  }
  return (
    <div className="mt-5">
      <p role="status" className="max-w-[56ch] text-lg text-foreground/80">{open ? text({ en: "Everybody can see it.", de: "Alle können es sehen." }) : text({ en: "It is hidden. You can still build it in peace.", de: "Es ist versteckt. Einrichten kannst du es trotzdem in Ruhe." })}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" disabled={busy} onClick={() => void change()} className="btn btn-line disabled:opacity-60">{open ? text({ en: "Hide it", de: "Verstecken" }) : text({ en: "Show it", de: "Zeigen" })}</button>
        {open && <Link href={`/profile/${encodeURIComponent(handle)}`} className="btn btn-quiet">{text({ en: "Look at it", de: "Ansehen" })}</Link>}
      </div>
      {failed && <p role="alert" className="mt-3 text-amber-300">{failed}</p>}
    </div>
  )
}
